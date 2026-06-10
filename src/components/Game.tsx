import React, { useEffect, useRef, useState, useCallback } from 'react';

// --- Constants & Config ---
const SHIP_SPEED = 300;
const NOS_SPEED = 500;
const SHIP_TURN_SPEED = 4.2;
const MISSILE_SPEED = 340;
const MISSILE_TURN_SPEED = 2.0;
const MISSILE_LIFETIME = 9.0;

const SHIP_RADIUS = 30; // Scaled up
const MISSILE_RADIUS = 20; // Scaled up
const POWERUP_RADIUS = 35; // Scaled up

// --- Colors & Sprites ---
const C: Record<string, string> = {
  'T': 'transparent',
  '1': '#bae6fd', // Cloud shadow
  '2': '#ffffff', // White
  '3': '#38bdf8', // Plane light blue
  '4': '#0284c7', // Plane dark blue (wings)
  '5': '#ef4444', // Red
  '6': '#f97316', // Orange
  '7': '#94a3b8', // Grey
  '8': '#e2e8f0', // Light grey
  '9': '#22c55e', // Green flag
  'A': '#475569', // Dark grey stick
  'B': '#facc15', // Yellow 
  'C': '#b45309', // Dark yellow / brown
  'D': '#000000', // Black
};

const planePattern = [
  "TTTTTTTDDDTTTTTTT",
  "TTTTTTD555DTTTTTT",
  "TTTTTTD535DTTTTTT",
  "TTTTTTD333DTTTTTT",
  "TTTTTD33333DTTTTT",
  "TTTTD4333334DTTTT",
  "TTTD443333344DTTT",
  "TTD44433333444DTT",
  "TD4442233322444DT",
  "D444422333224444D",
  "DDTTTD43334DTTTDD",
  "TTTTTD43334DTTTTT",
  "TTTTD4443444DTTTT",
  "TTTD444444444DTTT",
  "TTD44DD444DD44DTT",
  "TTDDDDTTTTTDDDDTT"
];

const missilePattern = [
  "TTDTT",
  "TD5DT",
  "D555D",
  "D555D",
  "D888D",
  "D777D",
  "D777D",
  "D777D",
  "D575D",
  "TD6DT",
  "TTDTT"
];

const cloudPattern = [
  "TTTTTTT22222222TTTTTTT",
  "TTTTT2222222222222TTTT",
  "TTT22222222222222222TT",
  "TT2222222222222222222T",
  "T222222222222222222222",
  "2222222222222222222222",
  "1122222222222222222222",
  "T11111222222222222111T",
  "TTTTT1111111111111TTTT"
];

const flagPattern = [
  "DDDDDD",
  "DA999D",
  "DA999D",
  "DA99DT",
  "DADDTT",
  "DDTTTT",
  "DDTTTT",
  "DDTTTT"
];

const shieldPattern = [
  "TTDDDDDDDDTT",
  "TDCCCCCCCCDT",
  "DCCBBBBBBCCD",
  "DCCB2222BCCD",
  "DCCB2BB2BCCD",
  "DCCBBBBBBCCD",
  "DCCBBBBBBCCD",
  "TDCCBBBBCCDT",
  "TTDCCBBCCDTT",
  "TTTDCCCCDTTT",
  "TTTTDDDDTTTT",
  "TTTTTTTTTTTT"
];

const nosPattern = [
  "TTTDDDDTTT",
  "TTTD77DTTT",
  "TTDD77DDTT",
  "TDD8888DDT",
  "TD888888DT",
  "TD883388DT",
  "TD883388DT",
  "TD883388DT",
  "TD883388DT",
  "TDD8888DDT",
  "TTDDDDDDTT",
  "TTTTTTTTTT"
];

const pointerPattern = [
  "TTTTTTDTTTTTT",
  "TTTTTDBDTTTTT",
  "TTTTDBBBDTTTT",
  "TTTDBBBBBDTTT",
  "TTDBB555BBDTT",
  "TDBB55255BBDT",
  "DDBB52225BBDD",
  "DDDB52225BDDD",
  "TTDDB555BDDTT",
  "TTTDD555DDTTT",
  "TTTTDD5DDTTTT",
  "TTTTTDDDTTTTT",
  "TTTTTTDTTTTTT"
];

const coinPattern = [
  "TTTTDDDDTTTT",
  "TTDD6666DDTT",
  "TD66BBBB66DT",
  "DD6BBBBBB6DD",
  "D6BB2222BB6D",
  "D6BB2BB2BB6D",
  "D6BB2BB2BB6D",
  "D6BB2222BB6D",
  "DD6BBBBBB6DD",
  "TD66BBBB66DT",
  "TTDD6666DDTT",
  "TTTTDDDDTTTT",
];

function createSprite(pattern: string[], scale: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = pattern[0].length * scale;
  canvas.height = pattern.length * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  
  for (let y = 0; y < pattern.length; y++) {
    for (let x = 0; x < pattern[y].length; x++) {
      const char = pattern[y][x];
      const color = C[char];
      if (color && char !== 'T') {
        ctx.fillStyle = color;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }
  return canvas;
}

// Global cached sprites to avoiding recreating
let planeCanvas: HTMLCanvasElement;
let missileCanvas: HTMLCanvasElement;
let cloudCanvas: HTMLCanvasElement;
let shieldCanvas: HTMLCanvasElement;
let nosCanvas: HTMLCanvasElement;
let pointerCanvas: HTMLCanvasElement;
let coinCanvas: HTMLCanvasElement;
let flagDataUrl: string = '';

type GameState = {
  ship: { x: number; y: number; angle: number; distCounter: number };
  missiles: { id: number; x: number; y: number; angle: number; lifetime: number; distCounter: number }[];
  powerups: { id: number; x: number; y: number; type: 'shield' | 'nos' }[];
  coins: { id: number; x: number; y: number; value: number }[];
  floatingTexts: { id: number; x: number; y: number; text: string; life: number; maxLife: number; color: string }[];
  trails: { x: number; y: number; size: number; life: number; maxLife: number; color: string }[];
  clouds: { x: number; y: number; scale: number; speed: number }[];
  score: number;
  missilesDodged: number;
  coinsCollected: number;
  missileTimer: number;
  powerupTimer: number;
  coinTimer: number;
  shieldCharges: number;
  nosTime: number;
  keys: { a: boolean; d: boolean };
  isGameOver: boolean;
  gameOverScheduled: boolean;
  camera: { x: number; y: number };
  timePassed: number;
  idCounter: number;
};

const createInitialState = (): GameState => ({
  ship: { x: 0, y: 0, angle: -Math.PI / 4, distCounter: 0 },
  missiles: [],
  powerups: [],
  coins: [],
  floatingTexts: [],
  trails: [],
  clouds: [], // Populated on first frame
  score: 0,
  missilesDodged: 0,
  coinsCollected: 0,
  missileTimer: 3.0,
  powerupTimer: 5.0, // spawn first powerup soon
  coinTimer: 10.0 + Math.random() * 10.0,
  shieldCharges: 0,
  nosTime: 0,
  keys: { a: false, d: false },
  isGameOver: false,
  gameOverScheduled: false,
  camera: { x: 0, y: 0 },
  timePassed: 0,
  idCounter: 0,
});

export function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [appStatus, setAppStatus] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [uiState, setUiState] = useState({ score: 0, shieldCharges: 0, nos: false, missilesDodged: 0 });
  const [highScore, setHighScore] = useState(0);

  const gameState = useRef<GameState>(createInitialState());
  const uiStateRef = useRef(uiState);

  // Sync state reference to use inside the game loop safely
  useEffect(() => {
    uiStateRef.current = uiState;
  }, [uiState]);

  // Initialize sprites & High score
  useEffect(() => {
    // Increased scale for all sprites!
    planeCanvas = createSprite(planePattern, 6);
    missileCanvas = createSprite(missilePattern, 5);
    cloudCanvas = createSprite(cloudPattern, 7);
    shieldCanvas = createSprite(shieldPattern, 6);
    nosCanvas = createSprite(nosPattern, 6);
    pointerCanvas = createSprite(pointerPattern, 5);
    coinCanvas = createSprite(coinPattern, 5);
    
    const flagCvs = createSprite(flagPattern, 5);
    flagDataUrl = flagCvs.toDataURL();

    const storedScore = localStorage.getItem('missile-dodge-high');
    if (storedScore) setHighScore(parseInt(storedScore, 10));
  }, []);

  const handleGameOver = useCallback((finalScore: number) => {
    setAppStatus('gameover');
    setHighScore(prev => {
      const newHigh = Math.max(prev, finalScore);
      localStorage.setItem('missile-dodge-high', newHigh.toString());
      return newHigh;
    });
  }, []);

  const startNewGame = useCallback(() => {
    const state = createInitialState();
    
    // Generate initial clouds
    for(let i=0; i<15; i++) {
        state.clouds.push({
            x: (Math.random() - 0.5) * 4000,
            y: (Math.random() - 0.5) * 4000,
            scale: 0.5 + Math.random() * 1.5,
            speed: 10 + Math.random() * 30
        });
    }

    gameState.current = state;
    setUiState({ score: 0, shieldCharges: 0, nos: false, missilesDodged: 0 });
    setAppStatus('playing');
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'arrowleft') gameState.current.keys.a = true;
      if (key === 'd' || key === 'arrowright') gameState.current.keys.d = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'arrowleft') gameState.current.keys.a = false;
      if (key === 'd' || key === 'arrowright') gameState.current.keys.d = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animationId: number;
    let lastTime = performance.now();

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize);
    resize();

    // Disable image smoothing for crisp pixel art!
    ctx.imageSmoothingEnabled = false;

    // To handle explosion fragments easily without changing types, let's just use square particles
    let explosionParticles: {x:number, y:number, vx:number, vy:number, life:number, maxLife:number, color:string, size:number}[] = [];

    const spawnExplosion = (px: number, py: number, color: string, count: number) => {
        for(let i=0; i<count; i++){
            const angle = Math.random() * Math.PI * 2;
            const speed = 50 + Math.random() * 200;
            explosionParticles.push({
                x: px, y: py,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0,
                maxLife: 0.5 + Math.random() * 0.8,
                color,
                size: 4 + Math.random() * 6
            });
        }
    };

    const update = (dt: number) => {
      const state = gameState.current;
      state.timePassed += dt;

      if (!state.isGameOver && appStatus === 'playing') {
        // --- Ship Movement ---
        if (state.keys.a) state.ship.angle -= SHIP_TURN_SPEED * dt;
        if (state.keys.d) state.ship.angle += SHIP_TURN_SPEED * dt;

        if (state.nosTime > 0) state.nosTime -= dt;
        const currentSpeed = state.nosTime > 0 ? NOS_SPEED : SHIP_SPEED;
        const moveDist = currentSpeed * dt;
        
        state.ship.x += Math.cos(state.ship.angle) * moveDist;
        state.ship.y += Math.sin(state.ship.angle) * moveDist;
        state.ship.distCounter += moveDist;

        // Dotted Trail
        if (state.ship.distCounter > 30) {
            state.ship.distCounter = 0;
            state.trails.push({
                x: state.ship.x - Math.cos(state.ship.angle) * 35,
                y: state.ship.y - Math.sin(state.ship.angle) * 35,
                size: 8,
                life: 0,
                maxLife: 3.0,
                color: state.nosTime > 0 ? '#38bdf8' : '#ffffff'
            });
        }

        // Camera smoothing
        state.camera.x += (state.ship.x - state.camera.x) * 4 * dt;
        state.camera.y += (state.ship.y - state.camera.y) * 4 * dt;

        // Cloud movement (slow wind)
        state.clouds.forEach(c => c.x -= c.speed * dt);

        // --- Powerups ---
        state.powerupTimer -= dt;
        if (state.powerupTimer <= 0 && state.powerups.length < 2) {
          state.powerupTimer = 10.0 + Math.random() * 5.0; 
          const pAngle = state.ship.angle + (Math.random() - 0.5) * 1.5;
          const pDist = 800 + Math.random() * 400; // further out
          state.powerups.push({
            id: state.idCounter++,
            x: state.ship.x + Math.cos(pAngle) * pDist,
            y: state.ship.y + Math.sin(pAngle) * pDist,
            type: Math.random() > 0.5 ? 'shield' : 'nos'
          });
        }

        for (let i = state.powerups.length - 1; i >= 0; i--) {
            const p = state.powerups[i];
            const distSq = (state.ship.x - p.x)**2 + (state.ship.y - p.y)**2;
            if (distSq < (SHIP_RADIUS + POWERUP_RADIUS)**2) {
                if (p.type === 'shield') {
                    state.shieldCharges = 2; // 2 charges
                } else {
                    state.nosTime = 6.0; // 6 seconds
                }
                spawnExplosion(p.x, p.y, p.type === 'shield' ? '#facc15' : '#38bdf8', 20);
                state.powerups.splice(i, 1);
            }
        }

        // --- Coins ---
        state.coinTimer -= dt;
        if (state.coinTimer <= 0) {
          state.coinTimer = 15.0 + Math.random() * 15.0; 
          const cAngle = state.ship.angle + (Math.random() - 0.5) * 2.0;
          const cDist = 500 + Math.random() * 400; // closer than powerups
          state.coins.push({
            id: state.idCounter++,
            x: state.ship.x + Math.cos(cAngle) * cDist,
            y: state.ship.y + Math.sin(cAngle) * cDist,
            value: 500 + Math.floor(Math.random() * 501)
          });
        }

        for (let i = state.coins.length - 1; i >= 0; i--) {
            const c = state.coins[i];
            const distSq = (state.ship.x - c.x)**2 + (state.ship.y - c.y)**2;
            if (distSq < (SHIP_RADIUS + POWERUP_RADIUS)**2) {
                state.score += c.value;
                state.coinsCollected += 1;
                spawnExplosion(c.x, c.y, '#facc15', 10);
                
                state.floatingTexts.push({
                    id: state.idCounter++,
                    x: c.x,
                    y: c.y,
                    text: `+${c.value}`,
                    life: 0,
                    maxLife: 2.0,
                    color: '#facc15'
                });
                
                state.coins.splice(i, 1);
            }
        }

        // --- Missile Spawning ---
        state.missileTimer -= dt;
        if (state.missileTimer <= 0) {
          const rate = Math.max(0.6, 2.5 - state.score * 0.05); // Ramp difficulty
          state.missileTimer = rate;

          const spawnDist = Math.max(window.innerWidth, window.innerHeight);
          const spawnAngle = Math.random() * Math.PI * 2;
          const mx = state.ship.x + Math.cos(spawnAngle) * spawnDist;
          const my = state.ship.y + Math.sin(spawnAngle) * spawnDist;
          
          state.missiles.push({
            id: state.idCounter++,
            x: mx,
            y: my,
            angle: spawnAngle + Math.PI, // Pointing roughly at center
            lifetime: MISSILE_LIFETIME,
            distCounter: 0
          });
        }

        // --- Missile Update & Collision ---
        for (let i = state.missiles.length - 1; i >= 0; i--) {
          const m = state.missiles[i];
          
          // Tracking
          const targetAngle = Math.atan2(state.ship.y - m.y, state.ship.x - m.x);
          let diff = targetAngle - m.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          
          // If the missile misses the turn radius and is facing away from the ship (diff > 100 degrees)
          // we blow it up!
          if (Math.abs(diff) > Math.PI * 0.55) {
             m.lifetime = 0; // Trigger explosion
          }

          m.angle += Math.sign(diff) * Math.min(Math.abs(diff), MISSILE_TURN_SPEED * dt);
          
          const mDist = MISSILE_SPEED * dt;
          m.x += Math.cos(m.angle) * mDist;
          m.y += Math.sin(m.angle) * mDist;
          m.lifetime -= dt;
          m.distCounter += mDist;

          // Missile dotted trail
          if (m.distCounter > 20) {
              m.distCounter = 0;
              state.trails.push({
                  x: m.x - Math.cos(m.angle) * 20,
                  y: m.y - Math.sin(m.angle) * 20,
                  size: 4,
                  life: 0,
                  maxLife: 1.5,
                  color: '#f87171'
              });
          }

          // Check lifetime (dodged successfully!)
          if (m.lifetime <= 0) {
            spawnExplosion(m.x, m.y, '#ef4444', 25);
            state.score += 1;
            state.missilesDodged += 1;
            
            state.floatingTexts.push({
                id: state.idCounter++,
                x: m.x,
                y: m.y,
                text: "DODGED!",
                life: 0,
                maxLife: 1.5,
                color: '#38bdf8'
            });

            state.missiles.splice(i, 1);
            continue;
          }

          // Check ship collision
          const distSq = (state.ship.x - m.x) ** 2 + (state.ship.y - m.y) ** 2;
          if (distSq < (SHIP_RADIUS + MISSILE_RADIUS) ** 2) {
             if (state.shieldCharges > 0) {
                 state.shieldCharges -= 1;
                 spawnExplosion(m.x, m.y, '#facc15', 30);
                 state.missiles.splice(i, 1);
                 state.score += 1; 
                 state.missilesDodged += 1;
                 continue;
             } else {
                 state.isGameOver = true;
                 spawnExplosion(state.ship.x, state.ship.y, '#38bdf8', 60);
                 spawnExplosion(state.ship.x, state.ship.y, '#ef4444', 40);
                 spawnExplosion(state.ship.x, state.ship.y, '#ffffff', 30);
             }
          }
        }
        
        // UI Sync
        const currentNosBool = state.nosTime > 0;
        if (
            uiStateRef.current.score !== state.score ||
            uiStateRef.current.shieldCharges !== state.shieldCharges ||
            uiStateRef.current.nos !== currentNosBool ||
            uiStateRef.current.missilesDodged !== state.missilesDodged
        ) {
            setUiState({
                score: state.score,
                shieldCharges: state.shieldCharges,
                nos: currentNosBool,
                missilesDodged: state.missilesDodged
            });
        }
      }

      // Update Trails
      for (let i = state.trails.length - 1; i >= 0; i--) {
          const t = state.trails[i];
          t.life += dt;
          if (t.life >= t.maxLife) {
              state.trails.splice(i, 1);
          }
      }

      // Update Floating Texts
      for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
          const ft = state.floatingTexts[i];
          ft.y -= 30 * dt; // float up
          ft.life += dt;
          if (ft.life >= ft.maxLife) {
              state.floatingTexts.splice(i, 1);
          }
      }

      // Update Explosions
      for (let i = explosionParticles.length - 1; i >= 0; i--) {
          const p = explosionParticles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life += dt;
          if (p.life >= p.maxLife) explosionParticles.splice(i, 1);
      }

      // Trigger standard React state for Game Over
      if (state.isGameOver && appStatus === 'playing' && !state.gameOverScheduled) {
         state.gameOverScheduled = true;
         setTimeout(() => handleGameOver(state.score), 1000);
      }
    };

    const draw = () => {
      const state = gameState.current;
      const width = canvas.width;
      const height = canvas.height;

      // Ensure crisp pixel rendering every frame
      ctx.imageSmoothingEnabled = false;

      // Solid Sky Background
      ctx.fillStyle = '#2eb7f6';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      const cx = width / 2;
      const cy = height / 2;
      
      // Camera Transform
      if (appStatus === 'menu') {
         ctx.translate(cx - Math.cos(state.timePassed * 0.1) * 300, cy - Math.sin(state.timePassed * 0.1) * 300);
      } else {
         ctx.translate(cx - state.camera.x, cy - state.camera.y);
      }

      // Clouds Parallax
      if (cloudCanvas) {
          state.clouds.forEach(c => {
              // Wrap clouds infinitely centered around camera
              let relativeX = (c.x - state.camera.x) % 4000;
              let relativeY = (c.y - state.camera.y) % 4000;
              if (relativeX < -2000) relativeX += 4000;
              if (relativeX > 2000) relativeX -= 4000;
              if (relativeY < -2000) relativeY += 4000;
              if (relativeY > 2000) relativeY -= 4000;

              ctx.save();
              ctx.translate(state.camera.x + relativeX, state.camera.y + relativeY);
              ctx.scale(c.scale, c.scale);
              ctx.drawImage(cloudCanvas, -cloudCanvas.width/2, -cloudCanvas.height/2);
              ctx.restore();
          });
      }

      // Trails
      state.trails.forEach(t => {
          ctx.fillStyle = t.color;
          // Fade alpha slightly at end of life
          ctx.globalAlpha = Math.max(0, 1 - (t.life / t.maxLife));
          const s = t.size;
          ctx.fillRect(t.x - s/2, t.y - s/2, s, s);
      });
      ctx.globalAlpha = 1.0;

      // Coins
      if (coinCanvas) {
          state.coins.forEach(c => {
              ctx.save();
              ctx.translate(c.x, c.y);
              ctx.translate(0, Math.sin(state.timePassed * 4 + c.id) * 8);
              ctx.drawImage(coinCanvas, -coinCanvas.width/2, -coinCanvas.height/2);
              ctx.restore();
          });
      }

      // Powerups
      if (shieldCanvas && nosCanvas) {
          state.powerups.forEach(p => {
              ctx.save();
              ctx.translate(p.x, p.y);
              // Bob animation
              ctx.translate(0, Math.sin(state.timePassed * 4) * 5);
              const cvs = p.type === 'shield' ? shieldCanvas : nosCanvas;
              ctx.drawImage(cvs, -cvs.width/2, -cvs.height/2);
              ctx.restore();
          });
      }

      // Pointers to powerups and coins
      if (pointerCanvas && !state.isGameOver && appStatus === 'playing') {
          const interactables: {x:number, y:number}[] = [...state.powerups, ...state.coins];
          interactables.forEach(ent => {
              const dx = ent.x - state.ship.x;
              const dy = ent.y - state.ship.y;
              const dist = Math.sqrt(dx*dx + dy*dy);
              
              // Only draw indicator if it's relatively far away
              if (dist > 350) {
                  const angle = Math.atan2(dy, dx);
                  const indicatorDist = 200; // Distance from ship to draw indicator
                  
                  ctx.save();
                  ctx.translate(state.ship.x + Math.cos(angle) * indicatorDist, state.ship.y + Math.sin(angle) * indicatorDist);
                  ctx.rotate(angle + Math.PI / 2);
                  
                  // Bob pointer
                  ctx.translate(0, -Math.sin(state.timePassed * 8) * 4);
                  
                  ctx.drawImage(pointerCanvas, -pointerCanvas.width/2, -pointerCanvas.height/2);
                  ctx.restore();
              }
          });
      }

      // Missiles
      if (missileCanvas) {
          state.missiles.forEach(m => {
              ctx.save();
              ctx.translate(m.x, m.y);
              ctx.rotate(m.angle + Math.PI / 2); // Sprite points UP originally
              ctx.drawImage(missileCanvas, -missileCanvas.width/2, -missileCanvas.height/2);
              ctx.restore();
          });
      }

      // Ship
      if (!state.isGameOver && planeCanvas) {
          ctx.save();
          ctx.translate(state.ship.x, state.ship.y);
          ctx.rotate(state.ship.angle + Math.PI / 2); // Sprite points UP originally
          
          if (state.shieldCharges > 0) {
              // Draw a shield outline around ship
              ctx.beginPath();
              ctx.arc(0, 0, SHIP_RADIUS + 12, 0, Math.PI * 2);
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 4 + (state.shieldCharges === 2 ? 4 : 0);
              ctx.stroke();
              ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
              ctx.fill();
          }

          ctx.drawImage(planeCanvas, -planeCanvas.width/2, -planeCanvas.height/2);
          ctx.restore();
      }

      // Explosion Particles
      explosionParticles.forEach(p => {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, 1 - (p.life / p.maxLife));
          ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
      });
      ctx.globalAlpha = 1.0;

      // Floating texts
      ctx.font = '24px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#000000';
      state.floatingTexts.forEach(ft => {
          ctx.fillStyle = ft.color;
          ctx.globalAlpha = Math.max(0, 1 - (ft.life / ft.maxLife));
          ctx.strokeText(ft.text, ft.x, ft.y);
          ctx.fillText(ft.text, ft.x, ft.y);
      });
      ctx.globalAlpha = 1.0;

      ctx.restore(); // End world space rendering
    };

    const loop = (time: number) => {
      const dt = Math.min((time - lastTime) / 1000, 0.1); 
      lastTime = time;
      
      update(dt);
      draw();
      
      animationId = requestAnimationFrame(loop);
    };

    animationId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, [appStatus, handleGameOver]);

  return (
    <div className="relative w-full h-full select-none bg-[#2eb7f6]">
      <canvas ref={canvasRef} className="absolute inset-0 block w-full h-full cursor-none" />

      {/* Main UI Overlay - Always visible during gameplay */}
      {appStatus !== 'menu' && (
        <div className="absolute top-0 left-0 right-0 p-6 flex flex-col gap-4 pointer-events-none z-10 font-press-start">
            <div className="flex justify-center items-center gap-6 sm:gap-16 text-white text-lg sm:text-2xl drop-shadow-[2px_2px_0px_#000]">
                <span>SCORE: {uiState.score}</span>
                {flagDataUrl && <img src={flagDataUrl} alt="flag" className="w-[30px] h-auto drop-shadow-[2px_2px_0px_#000]" />}
                <span>HIGH: {highScore}</span>
            </div>
            
            {/* Buffs UI */}
            <div className="flex justify-center items-center gap-6 text-sm text-yellow-300 drop-shadow-[2px_2px_0px_#000]">
                {uiState.shieldCharges > 0 && (
                    <div className="animate-pulse">SHIELD HITS: {uiState.shieldCharges}</div>
                )}
                {uiState.nos && (
                    <div className="animate-pulse text-sky-300">NOS BOOST ACTIVE</div>
                )}
            </div>
        </div>
      )}

      {/* Main Menu Overlay */}
      {appStatus === 'menu' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm z-20 font-press-start">
          <h1 className="text-4xl sm:text-7xl text-white mb-6 uppercase text-center drop-shadow-[4px_4px_0px_#000] leading-tight">
            Missile <br/> Dodge
          </h1>
          <p className="text-white mb-10 max-w-sm text-center text-xs sm:text-sm leading-8 drop-shadow-[2px_2px_0px_#000]">
            Your ship is constantly moving.<br/>
            Avoid incoming missiles.<br/><br/>
            Steer with: <br/>
            <kbd className="inline-block bg-white text-black px-2 py-1 mx-2">A</kbd> 
            <kbd className="inline-block bg-white text-black px-2 py-1 mx-2">D</kbd>
          </p>
          <button
            onClick={startNewGame}
            className="group relative px-6 py-4 bg-white text-black text-xl hover:bg-yellow-400 hover:text-black transition-colors cursor-pointer drop-shadow-[4px_4px_0px_#000]"
          >
            START GAME
          </button>
        </div>
      )}

      {/* Game Over Overlay */}
      {appStatus === 'gameover' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-950/60 backdrop-blur-md z-20 font-press-start animate-in fade-in duration-500">
          <h2 className="text-5xl sm:text-7xl text-white mb-4 text-center drop-shadow-[4px_4px_0px_#000] leading-tight">
            GAME OVER
          </h2>
          <p className="text-white text-lg mb-2 text-center drop-shadow-[2px_2px_0px_#000]">
            Dodged: <span className="text-yellow-400">{uiState.missilesDodged}</span>
          </p>
          <p className="text-white text-2xl mb-10 text-center drop-shadow-[2px_2px_0px_#000]">
            Final Score: <span className="text-yellow-400">{uiState.score}</span>
          </p>
          <button
            onClick={startNewGame}
            className="px-6 py-4 bg-white text-black text-xl hover:bg-yellow-400 transition-colors cursor-pointer drop-shadow-[4px_4px_0px_#000]"
          >
            TRY AGAIN
          </button>
        </div>
      )}
    </div>
  );
}

