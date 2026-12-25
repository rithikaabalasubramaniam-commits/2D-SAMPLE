(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD & Overlays
  const hudLevel = document.getElementById('hud-level');
  const hudScore = document.getElementById('hud-score');
  const hudTimer = document.getElementById('hud-timer');
  const hudReceivers = document.getElementById('hud-receivers');
  const hudAlarm = document.getElementById('hud-alarm');
  const alarmPill = document.getElementById('alarm-pill');
  const levelSubtitle = document.getElementById('level-subtitle');

  const overlayStart = document.getElementById('overlay-start');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayFail = document.getElementById('overlay-fail');
  const overlayWin = document.getElementById('overlay-win');
  const failReason = document.getElementById('fail-reason');
  const failLevel = document.getElementById('fail-level');
  const failScore = document.getElementById('fail-score');
  const winTitle = document.getElementById('win-title');
  const winDesc = document.getElementById('win-desc');
  const winSectorScore = document.getElementById('win-sector-score');
  const winTotalScore = document.getElementById('win-total-score');

  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnRetry = document.getElementById('btn-retry');
  const btnNext = document.getElementById('btn-next');
  const btnReset = document.getElementById('btn-reset');
  const btnMute = document.getElementById('btn-mute');
  const levelSelect = document.getElementById('level-select');

  // ==========================================
  // Web Audio Synthesizer
  // ==========================================
  const SoundFX = {
    ctx: null,
    muted: false,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    },
    playTone(freq, duration, type = 'sine', vol = 0.12, slideTo = null) {
      if (this.muted || !this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    },
    rotate() {
      this.playTone(320, 0.08, 'triangle', 0.12, 480);
    },
    nodePower() {
      this.playTone(520, 0.18, 'sine', 0.14, 880);
    },
    alarm() {
      this.playTone(440, 0.25, 'sawtooth', 0.15, 220);
      setTimeout(() => this.playTone(440, 0.25, 'sawtooth', 0.15, 220), 260);
    },
    click() {
      this.playTone(620, 0.04, 'sine', 0.07, 420);
    },
    win() {
      this.playTone(523.25, 0.12, 'sine', 0.14);
      setTimeout(() => this.playTone(659.25, 0.12, 'sine', 0.14), 110);
      setTimeout(() => this.playTone(783.99, 0.25, 'sine', 0.16), 220);
    }
  };

  // ==========================================
  // Level Definitions (900 x 580)
  // ==========================================
  // Angles in degrees: 0 = horizontal mirror (normal 0,1), 45 = / or \ depending on normal
  // We use mirror normal angle: 45 deg reflects (1,0) -> (0,1), 135 deg reflects (1,0) -> (0,-1)
  const LEVELS = [
    {
      name: 'SECTOR 01: TRAINING ROOM',
      training: true,
      playerStart: { x: 260, y: 400 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 }
      ],
      emitters: [
        { x: 60, y: 290, dx: 1, dy: 0 }
      ],
      mirrors: [
        { x: 450, y: 290, angle: 0, type: 'mirror' } // Press E once (to 45°) to aim UP at receiver
      ],
      receivers: [
        { id: 'r1', x: 450, y: 120, radius: 18 }
      ],
      gates: [],
      drones: []
    },
    {
      name: 'SECTOR 02: DUAL CONDUIT',
      playerStart: { x: 110, y: 490 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        // Interior puzzle bulkheads
        { x: 430, y: 20, w: 22, h: 220 },
        { x: 430, y: 340, w: 22, h: 220 },
        { x: 220, y: 250, w: 120, h: 22 },
        { x: 560, y: 250, w: 120, h: 22 }
      ],
      emitters: [
        { x: 60, y: 120, dx: 1, dy: 0 },
        { x: 840, y: 450, dx: -1, dy: 0, cycle: 4.5, onTime: 3.0, phase: 0 }
      ],
      blockers: [
        { w: 20, h: 80, x1: 280, y1: 40, x2: 280, y2: 145, speed: 0.95, phase: 0 },
        { w: 20, h: 80, x1: 600, y1: 350, x2: 600, y2: 460, speed: 1.05, phase: 1.2 }
      ],
      mirrors: [
        { x: 370, y: 120, angle: 0, type: 'mirror' },
        { x: 370, y: 450, angle: 90, type: 'mirror' },
        { x: 510, y: 450, angle: 0, type: 'mirror' },
        { x: 510, y: 120, angle: 90, type: 'mirror' }
      ],
      receivers: [
        { id: 'r1', x: 760, y: 120, radius: 18 },
        { id: 'r2', x: 140, y: 380, radius: 18 }
      ],
      gates: [],
      drones: []
    },
    {
      name: 'SECTOR 03: SECURITY GATEWAY',
      playerStart: { x: 90, y: 290 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        { x: 430, y: 20, w: 24, h: 200 },
        { x: 430, y: 360, w: 24, h: 200 }
      ],
      gates: [
        { x: 434, y: 220, w: 16, h: 140, unlockedBy: 'r1' }
      ],
      emitters: [
        { x: 140, y: 40, dx: 0, dy: 1 },
        { x: 860, y: 120, dx: -1, dy: 0 }
      ],
      mirrors: [
        { x: 140, y: 140, angle: 0, type: 'mirror' },
        { x: 340, y: 140, angle: 45, type: 'mirror' },
        { x: 580, y: 120, angle: 90, type: 'mirror' },
        { x: 580, y: 460, angle: 0, type: 'mirror' }
      ],
      receivers: [
        { id: 'r1', x: 340, y: 480, radius: 18 },
        { id: 'r2', x: 780, y: 460, radius: 18 }
      ],
      drones: []
    },
    {
      name: 'SECTOR 03: PRISM SPLITTER',
      playerStart: { x: 100, y: 290 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        { x: 260, y: 160, w: 24, h: 260 },
        { x: 600, y: 20, w: 24, h: 180 },
        { x: 600, y: 380, w: 24, h: 180 }
      ],
      gates: [],
      emitters: [
        { x: 40, y: 100, dx: 1, dy: 0, cycle: 4.0, onTime: 2.6, phase: 0 }
      ],
      mirrors: [
        { x: 440, y: 100, angle: 0, type: 'mirror' },
        { x: 440, y: 290, angle: 45, type: 'splitter' }, // Splits beam left/right or up/down
        { x: 760, y: 290, angle: 90, type: 'splitter' },
        { x: 760, y: 100, angle: 0, type: 'mirror' }
      ],
      receivers: [
        { id: 'r1', x: 760, y: 480, radius: 18 },
        { id: 'r2', x: 160, y: 480, radius: 18 }
      ],
      drones: []
    },
    {
      name: 'SECTOR 04: SWEEPING SENTINEL',
      playerStart: { x: 90, y: 490 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        { x: 250, y: 180, w: 140, h: 24 },
        { x: 520, y: 350, w: 140, h: 24 }
      ],
      gates: [],
      emitters: [
        { x: 860, y: 90, dx: -1, dy: 0 }
      ],
      blockers: [
        { w: 22, h: 90, x1: 360, y1: 40, x2: 360, y2: 140, speed: 0.9, phase: 0 }
      ],
      mirrors: [
        { x: 160, y: 90, angle: 90, type: 'mirror' },
        { x: 160, y: 300, angle: 0, type: 'mirror' },
        { x: 450, y: 300, angle: 45, type: 'mirror' },
        { x: 450, y: 480, angle: 0, type: 'mirror' }
      ],
      receivers: [
        { id: 'r1', x: 790, y: 480, radius: 18 }
      ],
      drones: [
        {
          waypoints: [{ x: 320, y: 260 }, { x: 640, y: 260 }],
          speed: 95,
          visionRange: 130,
          visionAngle: Math.PI / 3
        }
      ]
    },
    {
      name: 'SECTOR 05: THE MAINFRAME',
      playerStart: { x: 80, y: 500 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        { x: 220, y: 20, w: 24, h: 200 },
        { x: 220, y: 320, w: 24, h: 240 },
        { x: 620, y: 160, w: 24, h: 260 }
      ],
      gates: [
        { x: 224, y: 220, w: 16, h: 100, unlockedBy: 'r1' }
      ],
      emitters: [
        { x: 120, y: 40, dx: 0, dy: 1 },
        { x: 860, y: 290, dx: -1, dy: 0 }
      ],
      mirrors: [
        { x: 120, y: 160, angle: 0, type: 'mirror' },
        { x: 420, y: 160, angle: 90, type: 'mirror' },
        { x: 420, y: 480, angle: 0, type: 'mirror' },
        { x: 740, y: 290, angle: 45, type: 'splitter' },
        { x: 740, y: 100, angle: 90, type: 'mirror' }
      ],
      receivers: [
        { id: 'r1', x: 120, y: 400, radius: 18 },
        { id: 'r2', x: 740, y: 480, radius: 18 },
        { id: 'r3', x: 520, y: 100, radius: 18 }
      ],
      drones: [
        {
          waypoints: [{ x: 320, y: 260 }, { x: 540, y: 260 }],
          speed: 110,
          visionRange: 120,
          visionAngle: Math.PI / 3.2
        }
      ]
    },
    {
      name: 'SECTOR 07: QUANTUM VAULT',
      playerStart: { x: 70, y: 500 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        // Multi-chamber security bulkheads
        { x: 210, y: 20, w: 22, h: 170 },
        { x: 210, y: 290, w: 22, h: 270 },
        { x: 450, y: 150, w: 22, h: 250 },
        { x: 670, y: 20, w: 22, h: 200 },
        { x: 670, y: 340, w: 22, h: 220 },
        { x: 310, y: 400, w: 140, h: 22 },
        { x: 520, y: 120, w: 150, h: 22 }
      ],
      gates: [
        { x: 213, y: 190, w: 16, h: 100, unlockedBy: 'r1' },
        { x: 673, y: 220, w: 16, h: 120, unlockedBy: 'r2' }
      ],
      emitters: [
        { x: 110, y: 40, dx: 0, dy: 1, cycle: 4.2, onTime: 2.8, phase: 0 },
        { x: 860, y: 100, dx: -1, dy: 0 },
        { x: 560, y: 540, dx: 0, dy: -1, cycle: 3.6, onTime: 2.2, phase: 1.4 }
      ],
      blockers: [
        { w: 22, h: 85, x1: 440, y1: 30, x2: 440, y2: 130, speed: 1.1, phase: 0 },
        { w: 90, h: 20, x1: 690, y1: 340, x2: 775, y2: 340, speed: 0.85, phase: 1.5 }
      ],
      mirrors: [
        { x: 110, y: 240, angle: 0, type: 'mirror' },
        { x: 340, y: 240, angle: 45, type: 'splitter' },
        { x: 340, y: 90, angle: 90, type: 'mirror' },
        { x: 560, y: 280, angle: 0, type: 'splitter' },
        { x: 780, y: 100, angle: 90, type: 'mirror' },
        { x: 780, y: 280, angle: 45, type: 'mirror' }
      ],
      receivers: [
        { id: 'r1', x: 110, y: 460, radius: 18 },
        { id: 'r2', x: 340, y: 490, radius: 18 },
        { id: 'r3', x: 560, y: 70, radius: 18 },
        { id: 'r4', x: 780, y: 490, radius: 18 }
      ],
      drones: [
        {
          waypoints: [{ x: 290, y: 160 }, { x: 400, y: 340 }],
          speed: 95,
          visionRange: 115,
          visionAngle: Math.PI / 3.4
        },
        {
          waypoints: [{ x: 540, y: 460 }, { x: 630, y: 200 }],
          speed: 105,
          visionRange: 115,
          visionAngle: Math.PI / 3.4
        }
      ]
    }
  ];

  // ==========================================
  // Game State
  // ==========================================
  let currentLevelIdx = 0;
  let state = 'start'; // 'start' | 'playing' | 'fail' | 'win'
  let level = null;
  let player = { x: 0, y: 0, radius: 13, speed: 210, facing: 0, walkPhase: 0 };
  let keys = {};
  let laserSegments = [];
  let poweredReceivers = new Set();
  let lastPoweredCount = 0;
  let drones = [];
  let animTime = 0;
  let lastTime = performance.now();
  let totalScore = 0;
  let movesThisLevel = 0;
  let levelTimeLeft = null; // null = no time pressure (Level 1)

  function loadLevel(idx) {
    currentLevelIdx = idx;
    const def = LEVELS[idx];
    level = {
      name: def.name,
      training: Boolean(def.training),
      walls: def.walls.map(w => ({ ...w })),
      emitters: def.emitters.map(e => ({ ...e })),
      mirrors: def.mirrors.map(m => ({ ...m })),
      receivers: def.receivers.map(r => ({ ...r })),
      gates: def.gates.map(g => ({ ...g, open: false })),
      blockers: (def.blockers || []).map(b => ({ ...b, x: b.x1, y: b.y1 }))
    };
    player.x = def.playerStart.x;
    player.y = def.playerStart.y;
    drones = def.drones.map(d => ({
      x: d.waypoints[0].x,
      y: d.waypoints[0].y,
      waypoints: d.waypoints,
      targetIdx: 1,
      speed: d.speed,
      visionRange: d.visionRange,
      visionAngle: d.visionAngle,
      facing: 0
    }));

    poweredReceivers.clear();
    lastPoweredCount = 0;
    movesThisLevel = 0;
    levelTimeLeft = def.training ? null : (idx < 3 ? 90 : 120);

    hudLevel.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(LEVELS.length).padStart(2, '0')}`;
    if (levelSelect) levelSelect.value = String(idx);
    levelSubtitle.textContent = def.name;
    hudAlarm.textContent = 'ARMED';
    alarmPill.classList.remove('disarmed');

    overlayPause.classList.remove('active');
    overlayFail.classList.remove('active');
    overlayWin.classList.remove('active');
    updateLasers();
    updateHUD();
  }

  function updateHUD() {
    hudReceivers.textContent = `${poweredReceivers.size} / ${level.receivers.length}`;
    if (hudScore) hudScore.textContent = totalScore;
    if (hudTimer) {
      if (levelTimeLeft === null) {
        hudTimer.textContent = '∞';
        hudTimer.style.color = '#00ff9d';
      } else {
        const secs = Math.max(0, Math.ceil(levelTimeLeft));
        const m = Math.floor(secs / 60);
        const s = String(secs % 60).padStart(2, '0');
        hudTimer.textContent = `${m}:${s}`;
        hudTimer.style.color = secs <= 15 ? '#ff2a55' : secs <= 30 ? '#ffb800' : '#00f0ff';
      }
    }
  }

  // ==========================================
  // Geometry & Raycasting
  // ==========================================
  function rayRectIntersect(ox, oy, dx, dy, rect) {
    let tmin = -Infinity;
    let tmax = Infinity;

    if (Math.abs(dx) > 1e-8) {
      const tx1 = (rect.x - ox) / dx;
      const tx2 = (rect.x + rect.w - ox) / dx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (ox < rect.x || ox > rect.x + rect.w) {
      return null;
    }

    if (Math.abs(dy) > 1e-8) {
      const ty1 = (rect.y - oy) / dy;
      const ty2 = (rect.y + rect.h - oy) / dy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    } else if (oy < rect.y || oy > rect.y + rect.h) {
      return null;
    }

    if (tmax >= Math.max(0, tmin) && tmin > 1e-3) {
      return tmin;
    }
    return null;
  }

  function rayCircleIntersect(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const a = dx * dx + dy * dy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    let disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const t1 = (-b - disc) / (2 * a);
    if (t1 > 1e-3) return t1;
    return null;
  }

  function distPointToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  function castRay(ox, oy, dx, dy, depth) {
    if (depth > 12) return;

    let closestT = 2000;
    let hitType = null;
    let hitObj = null;

    // Walls
    for (const w of level.walls) {
      const t = rayRectIntersect(ox, oy, dx, dy, w);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = 'wall';
        hitObj = w;
      }
    }

    // Closed Gates
    for (const g of level.gates) {
      if (g.open) continue;
      const t = rayRectIntersect(ox, oy, dx, dy, g);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = 'wall';
        hitObj = g;
      }
    }

    // Moving Blockers (interrupt laser paths)
    for (const b of level.blockers) {
      const t = rayRectIntersect(ox, oy, dx, dy, b);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = 'wall';
        hitObj = b;
      }
    }

    // Receivers
    for (const r of level.receivers) {
      const t = rayCircleIntersect(ox, oy, dx, dy, r.x, r.y, r.radius);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = 'receiver';
        hitObj = r;
      }
    }

    // Mirrors & Splitters
    for (const m of level.mirrors) {
      const t = rayCircleIntersect(ox, oy, dx, dy, m.x, m.y, 16);
      if (t !== null && t < closestT) {
        closestT = t;
        hitType = 'mirror';
        hitObj = m;
      }
    }

    const hx = ox + dx * closestT;
    const hy = oy + dy * closestT;
    laserSegments.push({ x1: ox, y1: oy, x2: hx, y2: hy, dx, dy, hitType });

    if (hitType === 'receiver') {
      poweredReceivers.add(hitObj.id);
    } else if (hitType === 'mirror') {
      const rad = (hitObj.angle * Math.PI) / 180;
      const nx = Math.cos(rad);
      const ny = Math.sin(rad);
      const dot = dx * nx + dy * ny;
      const rx = dx - 2 * dot * nx;
      const ry = dy - 2 * dot * ny;
      const len = Math.hypot(rx, ry) || 1;
      castRay(hx, hy, rx / len, ry / len, depth + 1);

      if (hitObj.type === 'splitter') {
        // Also transmit straight through
        castRay(hx + dx * 2, hy + dy * 2, dx, dy, depth + 1);
      }
    }
  }

  function isEmitterActive(e) {
    if (!e.cycle) return true;
    const t = ((animTime + (e.phase || 0)) % e.cycle + e.cycle) % e.cycle;
    return t < e.onTime;
  }

  function updateLasers() {
    laserSegments = [];
    poweredReceivers.clear();

    // Update gate states based on previous/current powered receivers (2-pass for gates)
    for (let pass = 0; pass < 2; pass++) {
      laserSegments = [];
      poweredReceivers.clear();
      for (const e of level.emitters) {
        if (!isEmitterActive(e)) continue;
        castRay(e.x, e.y, e.dx, e.dy, 0);
      }
      for (const g of level.gates) {
        g.open = poweredReceivers.has(g.unlockedBy);
      }
    }

    if (poweredReceivers.size > lastPoweredCount && state === 'playing') {
      SoundFX.nodePower();
    }
    lastPoweredCount = poweredReceivers.size;
    updateHUD();

    if (state === 'playing' && poweredReceivers.size === level.receivers.length) {
      triggerWin();
    }
  }

  // ==========================================
  // Interaction & Controls
  // ==========================================
  function rotateNearestMirror(dir = 1, maxDist = 52) {
    if (state !== 'playing') return;
    let best = null;
    let bestD = maxDist;
    for (const m of level.mirrors) {
      const d = Math.hypot(player.x - m.x, player.y - m.y);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best) {
      best.angle = (best.angle + dir * 45 + 360) % 360;
      best.flash = 1.0;
      movesThisLevel++;
      SoundFX.rotate();
      updateLasers();
    }
  }

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e' || k === ' ') {
      e.preventDefault();
      rotateNearestMirror(1);
    } else if (k === 'q') {
      e.preventDefault();
      rotateNearestMirror(-1);
    } else if (k === 'p' || k === 'escape') {
      togglePause();
    } else if (k === 'r') {
      if (state === 'playing' || state === 'fail') {
        loadLevel(currentLevelIdx);
        state = 'playing';
      }
    } else if (k === 'm') {
      toggleMute();
    }
  });

  window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
  });

  canvas.addEventListener('click', e => {
    if (state !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    for (const m of level.mirrors) {
      if (Math.hypot(mx - m.x, my - m.y) < 26 && Math.hypot(player.x - m.x, player.y - m.y) < 75) {
        m.angle = (m.angle + 45) % 360;
        SoundFX.rotate();
        updateLasers();
        break;
      }
    }
  });

  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (state !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    for (const m of level.mirrors) {
      if (Math.hypot(mx - m.x, my - m.y) < 26 && Math.hypot(player.x - m.x, player.y - m.y) < 75) {
        m.angle = (m.angle - 45 + 360) % 360;
        m.flash = 1.0;
        SoundFX.rotate();
        updateLasers();
        break;
      }
    }
  });

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      overlayPause.classList.add('active');
      if (btnPause) btnPause.textContent = '▶ RESUME';
    } else if (state === 'paused') {
      state = 'playing';
      overlayPause.classList.remove('active');
      if (btnPause) btnPause.textContent = '⏸ PAUSE';
    }
  }

  function toggleMute() {
    SoundFX.muted = !SoundFX.muted;
    btnMute.textContent = SoundFX.muted ? '🔇' : '🔊';
  }

  if (btnPause) btnPause.addEventListener('click', togglePause);
  if (btnResume) btnResume.addEventListener('click', togglePause);
  if (btnPauseRestart) {
    btnPauseRestart.addEventListener('click', () => {
      SoundFX.init();
      loadLevel(currentLevelIdx);
      state = 'playing';
      if (btnPause) btnPause.textContent = '⏸ PAUSE';
    });
  }
  if (levelSelect) {
    levelSelect.addEventListener('change', () => {
      SoundFX.init();
      const idx = parseInt(levelSelect.value, 10);
      overlayStart.classList.remove('active');
      loadLevel(idx);
      state = 'playing';
      if (btnPause) btnPause.textContent = '⏸ PAUSE';
    });
  }

  btnStart.addEventListener('click', () => {
    SoundFX.init();
    overlayStart.classList.remove('active');
    loadLevel(0);
    state = 'playing';
  });

  btnRetry.addEventListener('click', () => {
    SoundFX.init();
    loadLevel(currentLevelIdx);
    state = 'playing';
  });

  btnNext.addEventListener('click', () => {
    SoundFX.init();
    if (currentLevelIdx + 1 < LEVELS.length) {
      loadLevel(currentLevelIdx + 1);
      state = 'playing';
    } else {
      totalScore = 0;
      loadLevel(0);
      state = 'playing';
    }
  });

  btnReset.addEventListener('click', () => {
    SoundFX.init();
    if (state === 'start') overlayStart.classList.remove('active');
    loadLevel(currentLevelIdx);
    state = 'playing';
  });

  btnMute.addEventListener('click', toggleMute);

  function triggerFail(reason) {
    if (state !== 'playing') return;
    state = 'fail';
    SoundFX.alarm();
    failReason.textContent = reason;
    if (failLevel) failLevel.textContent = String(currentLevelIdx + 1).padStart(2, '0');
    if (failScore) failScore.textContent = totalScore;
    overlayFail.classList.add('active');
  }

  function triggerWin() {
    state = 'win';
    SoundFX.win();
    hudAlarm.textContent = 'DISARMED';
    alarmPill.classList.add('disarmed');

    const sectorScore = Math.max(200, 1000 - Math.max(0, movesThisLevel - 1) * 50);
    totalScore += sectorScore;
    if (winSectorScore) winSectorScore.textContent = sectorScore;
    if (winTotalScore) winTotalScore.textContent = totalScore;

    if (currentLevelIdx + 1 >= LEVELS.length) {
      winTitle.textContent = 'SYSTEMS COMPROMISED';
      winDesc.textContent = 'All security sectors infiltrated! The mainframe alarm is completely disabled.';
      btnNext.textContent = 'PLAY AGAIN';
    } else {
      const nextNum = currentLevelIdx + 2;
      winTitle.textContent = 'ALARM DISABLED';
      winDesc.textContent = `Security grid neutralized in ${movesThisLevel} rotation${movesThisLevel === 1 ? '' : 's'}.`;
      btnNext.textContent = `CONTINUE TO LEVEL ${nextNum}`;
    }
    overlayWin.classList.add('active');
  }

  // ==========================================
  // Update Loop
  // ==========================================
  function circleRectCollide(cx, cy, cr, r) {
    const closestX = Math.max(r.x, Math.min(cx, r.x + r.w));
    const closestY = Math.max(r.y, Math.min(cy, r.y + r.h));
    return Math.hypot(cx - closestX, cy - closestY) < cr;
  }

  function update(dt) {
    animTime += dt;
    if (state !== 'playing') return;

    // Sector countdown timer (Level 1 has no time pressure)
    if (levelTimeLeft !== null) {
      levelTimeLeft -= dt;
      if (levelTimeLeft <= 0) {
        levelTimeLeft = 0;
        updateHUD();
        triggerFail('Security lockdown timer expired!');
        return;
      }
      updateHUD();
    }

    // Player movement
    let vx = 0;
    let vy = 0;
    if (keys['w'] || keys['arrowup']) vy -= 1;
    if (keys['s'] || keys['arrowdown']) vy += 1;
    if (keys['a'] || keys['arrowleft']) vx -= 1;
    if (keys['d'] || keys['arrowright']) vx += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      player.facing = Math.atan2(vy, vx);
      player.walkPhase += dt * 10;
      vx = (vx / len) * player.speed * dt;
      vy = (vy / len) * player.speed * dt;

      const obstacles = [...level.walls, ...level.gates.filter(g => !g.open), ...level.blockers];

      const nx = player.x + vx;
      if (!obstacles.some(o => circleRectCollide(nx, player.y, player.radius, o))) {
        player.x = nx;
      }
      const ny = player.y + vy;
      if (!obstacles.some(o => circleRectCollide(player.x, ny, player.radius, o))) {
        player.y = ny;
      }
    }

    // Update Moving Blockers & recalculate lasers in real time (also for timed emitters)
    const hasTimed = level.emitters.some(e => Boolean(e.cycle));
    if (level.blockers.length > 0 || hasTimed) {
      for (const b of level.blockers) {
        const t = 0.5 + 0.5 * Math.sin(animTime * b.speed + b.phase);
        b.x = b.x1 + (b.x2 - b.x1) * t;
        b.y = b.y1 + (b.y2 - b.y1) * t;
      }
      updateLasers();
    }

    // Check laser collision with player
    for (const seg of laserSegments) {
      const d = distPointToSegment(player.x, player.y, seg.x1, seg.y1, seg.x2, seg.y2);
      if (d < player.radius - 2) {
        triggerFail('You stepped into an active high-energy security laser.');
        return;
      }
    }

    // Update Drones & Vision Cones
    for (const d of drones) {
      const target = d.waypoints[d.targetIdx];
      const dx = target.x - d.x;
      const dy = target.y - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        d.targetIdx = (d.targetIdx + 1) % d.waypoints.length;
      } else {
        d.x += (dx / dist) * d.speed * dt;
        d.y += (dy / dist) * d.speed * dt;
        d.facing = Math.atan2(dy, dx);
      }

      // Check player in vision cone
      const pdx = player.x - d.x;
      const pdy = player.y - d.y;
      const pDist = Math.hypot(pdx, pdy);
      if (pDist < d.visionRange) {
        let angleDiff = Math.atan2(pdy, pdx) - d.facing;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        if (Math.abs(angleDiff) < d.visionAngle / 2) {
          triggerFail('A patrolling security drone spotted you!');
          return;
        }
      }
    }
  }

  // ==========================================
  // Render Loop
  // ==========================================
  function drawFloorProps() {
    // Base metallic vault floor
    const floorGrad = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, 80,
      canvas.width / 2, canvas.height / 2, 560
    );
    floorGrad.addColorStop(0, '#0f172a');
    floorGrad.addColorStop(1, '#060a13');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Recessed floor panel grid
    ctx.strokeStyle = 'rgba(38, 56, 94, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 20; x < canvas.width - 20; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x, canvas.height - 20);
      ctx.stroke();
    }
    for (let y = 20; y < canvas.height - 20; y += 40) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(canvas.width - 20, y);
      ctx.stroke();
    }

    // Corner panel cross-markers
    ctx.fillStyle = 'rgba(0, 240, 255, 0.12)';
    for (let x = 60; x < canvas.width - 40; x += 80) {
      for (let y = 60; y < canvas.height - 40; y += 80) {
        ctx.fillRect(x - 1, y - 4, 2, 8);
        ctx.fillRect(x - 4, y - 1, 8, 2);
      }
    }

    // Subtle floor conduit cables from emitters toward receivers
    if (level) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      for (const r of level.receivers) {
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x, canvas.height - 20);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // Hazard zone markings around emitters
      for (const e of level.emitters) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.strokeStyle = 'rgba(255, 42, 85, 0.2)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-22, -22, 44, 44);
        ctx.restore();
      }
    }
  }

  function drawControlPanel(x, y, rotation = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);

    // Console body
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-26, -10, 52, 20);
    ctx.strokeRect(-26, -10, 52, 20);

    // Left mini monitor
    ctx.fillStyle = '#042f2e';
    ctx.fillRect(-21, -6, 18, 12);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1;
    ctx.strokeRect(-21, -6, 18, 12);

    // Animated waveform bars on screen
    ctx.fillStyle = '#00ff9d';
    for (let i = 0; i < 4; i++) {
      const h = 3 + Math.abs(Math.sin(animTime * 4 + i * 1.1)) * 6;
      ctx.fillRect(-19 + i * 4, 4 - h, 2.5, h);
    }

    // Status LEDs
    const colors = ['#00f0ff', '#ffb800', '#ff2a55', '#00ff9d'];
    for (let i = 0; i < 4; i++) {
      const blink = Math.sin(animTime * 3 + i * 2) > 0.2;
      ctx.fillStyle = blink ? colors[i] : '#1e293b';
      ctx.beginPath();
      ctx.arc(4 + i * 6, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Keypad strip
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2, 3, 20, 4);
    ctx.restore();
  }

  function drawSecurityCamera(x, y, baseAngle) {
    const sweep = Math.sin(animTime * 0.9 + x * 0.01) * 0.45;
    const angle = baseAngle + sweep;

    ctx.save();
    ctx.translate(x, y);

    // Soft ambient scan cone (decorative)
    ctx.save();
    ctx.rotate(angle);
    const coneGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 95);
    coneGrad.addColorStop(0, 'rgba(0, 240, 255, 0.12)');
    coneGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 95, -0.28, 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Wall mount bracket
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Camera housing
    ctx.rotate(angle);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-4, -5, 16, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10, -4, 4, 8);

    // Blinking red recording LED
    if (Math.sin(animTime * 5) > 0) {
      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(6, -3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawAlarmBeacon(x, y) {
    const disarmed = state === 'win';
    const triggered = state === 'fail';
    const pulse = triggered
      ? Math.abs(Math.sin(animTime * 14))
      : 0.45 + 0.55 * Math.abs(Math.sin(animTime * 2.5));

    const color = disarmed ? '#00ff9d' : '#ff2a55';
    const glow = disarmed
      ? `rgba(0, 255, 157, ${0.18 * pulse})`
      : `rgba(255, 42, 85, ${(triggered ? 0.5 : 0.25) * pulse})`;

    ctx.save();
    ctx.translate(x, y);

    // Halo glow
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, triggered ? 42 : 26);
    grad.addColorStop(0, glow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, triggered ? 42 : 26, 0, Math.PI * 2);
    ctx.fill();

    // Siren housing
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beacon dome
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Futuristic Vault Floor & Props
    drawFloorProps();

    if (!level) return;

    // On-floor training guide for Sector 01
    if (level.training) {
      ctx.save();
      ctx.font = 'bold 13px Consolas, monospace';
      ctx.fillStyle = 'rgba(0, 240, 255, 0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('TRAINING: WALK TO THE MIRROR & PRESS [E] TO REDIRECT THE LASER UPWARD', canvas.width / 2, 505);
      ctx.textAlign = 'left';

      // Subtle dashed guide arrow from mirror to receiver
      ctx.strokeStyle = 'rgba(0, 255, 157, 0.25)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(450, 260);
      ctx.lineTo(450, 148);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Gates / Reinforced Blast Doors
    for (const g of level.gates) {
      if (g.open) {
        ctx.fillStyle = 'rgba(0, 255, 157, 0.06)';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = 'rgba(0, 255, 157, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.setLineDash([]);
      } else {
        // Closed heavy door frame
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.fillStyle = 'rgba(255, 184, 0, 0.28)';
        ctx.fillRect(g.x + 2, g.y + 2, g.w - 4, g.h - 4);
        ctx.strokeStyle = '#ffb800';
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x, g.y, g.w, g.h);

        // Caution stripes inside door
        ctx.save();
        ctx.beginPath();
        ctx.rect(g.x, g.y, g.w, g.h);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 184, 0, 0.45)';
        ctx.lineWidth = 3;
        for (let sy = g.y - 20; sy < g.y + g.h + 20; sy += 14) {
          ctx.beginPath();
          ctx.moveTo(g.x, sy);
          ctx.lineTo(g.x + g.w, sy + 12);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Door status LED at top & bottom
      const ledColor = g.open ? '#00ff9d' : '#ff2a55';
      ctx.fillStyle = ledColor;
      ctx.beginPath();
      ctx.arc(g.x + g.w / 2, g.y - 6, 3, 0, Math.PI * 2);
      ctx.arc(g.x + g.w / 2, g.y + g.h + 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Walls (Beveled metallic bulkheads with drop shadows)
    for (const w of level.walls) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(w.x + 4, w.y + 4, w.w, w.h);

      const wallGrad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h);
      wallGrad.addColorStop(0, '#1e2b45');
      wallGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(w.x, w.y, w.w, w.h);

      ctx.strokeStyle = '#334b7a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      // Inner accent trim
      if (w.w > 30 && w.h > 14) {
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
        ctx.strokeRect(w.x + 3, w.y + 3, w.w - 6, w.h - 6);
      }
      ctx.restore();
    }

    // Control Panels mounted along perimeter walls
    drawControlPanel(200, 30, 0);
    drawControlPanel(700, 30, 0);
    drawControlPanel(450, canvas.height - 30, Math.PI);

    // Sweeping Security Cameras in room corners
    drawSecurityCamera(34, 34, Math.PI * 0.25);
    drawSecurityCamera(canvas.width - 34, 34, Math.PI * 0.75);
    drawSecurityCamera(canvas.width - 34, canvas.height - 34, -Math.PI * 0.75);

    // Alarm System Beacons along walls
    drawAlarmBeacon(450, 22);
    drawAlarmBeacon(140, canvas.height - 22);
    drawAlarmBeacon(760, canvas.height - 22);

    // Main Security Alarm Core status plate (top-center wall)
    const alarmDisarmed = state === 'win';
    const alarmTriggered = state === 'fail';
    const plateColor = alarmDisarmed ? '#00ff9d' : '#ff2a55';
    const plateText = alarmDisarmed
      ? 'ALARM: DISABLED'
      : alarmTriggered
        ? 'ALARM: TRIGGERED!'
        : `ALARM: ACTIVE  (${poweredReceivers.size}/${level.receivers.length} NODES)`;
    ctx.save();
    ctx.font = 'bold 12px Consolas, monospace';
    const ptw = ctx.measureText(plateText).width;
    const plx = canvas.width / 2 - ptw / 2 - 14;
    const ply = 4;
    ctx.fillStyle = 'rgba(6, 10, 19, 0.92)';
    ctx.strokeStyle = plateColor;
    ctx.lineWidth = 1.5;
    ctx.fillRect(plx, ply, ptw + 28, 22);
    ctx.strokeRect(plx, ply, ptw + 28, 22);
    ctx.fillStyle = plateColor;
    ctx.fillText(plateText, plx + 14, ply + 15);
    ctx.restore();

    // Emergency strobe overlay when alarm is triggered
    if (alarmTriggered) {
      const flash = Math.abs(Math.sin(animTime * 12)) * 0.22;
      ctx.fillStyle = `rgba(255, 42, 85, ${flash})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Moving Blockers & track rails
    for (const b of level.blockers) {
      ctx.save();
      // Track rail line showing full movement range
      ctx.strokeStyle = 'rgba(255, 184, 0, 0.25)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(b.x1 + b.w / 2, b.y1 + b.h / 2);
      ctx.lineTo(b.x2 + b.w / 2, b.y2 + b.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Blocker shield body
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(255, 110, 0, 0.35)';
      ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
      ctx.strokeStyle = '#ff9500';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }

    // Drone Vision Cones
    for (const d of drones) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.arc(d.x, d.y, d.visionRange, d.facing - d.visionAngle / 2, d.facing + d.visionAngle / 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 42, 85, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 42, 85, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Lasers with multi-layer glow, traveling photon pulses & impact flares
    for (const seg of laserSegments) {
      const segLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
      ctx.save();
      ctx.lineCap = 'round';

      // Wide outer bloom with subtle breathing pulse
      const bloomW = 13 + Math.sin(animTime * 9) * 2.5;
      ctx.strokeStyle = 'rgba(255, 42, 85, 0.24)';
      ctx.lineWidth = bloomW;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Mid glow
      ctx.strokeStyle = 'rgba(255, 42, 85, 0.55)';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Main beam
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Hot core
      ctx.strokeStyle = '#ffe4ec';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Animated traveling energy pulses showing beam direction
      const pulseSpacing = 70;
      const pulseSpeed = 140;
      const offset = (animTime * pulseSpeed) % pulseSpacing;
      for (let d = offset; d < segLen; d += pulseSpacing) {
        const px = seg.x1 + seg.dx * d;
        const py = seg.y1 + seg.dy * d;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Subtle directional chevron trailing behind pulse
        if (d > 10) {
          ctx.strokeStyle = 'rgba(255, 220, 230, 0.85)';
          ctx.lineWidth = 1.5;
          const angle = Math.atan2(seg.dy, seg.dx);
          ctx.beginPath();
          ctx.moveTo(px - Math.cos(angle - 0.6) * 6, py - Math.sin(angle - 0.6) * 6);
          ctx.lineTo(px, py);
          ctx.lineTo(px - Math.cos(angle + 0.6) * 6, py - Math.sin(angle + 0.6) * 6);
          ctx.stroke();
        }
      }

      // Impact / reflection flare at endpoint
      if (seg.hitType) {
        const flareColor = seg.hitType === 'receiver'
          ? 'rgba(0, 255, 157, 0.8)'
          : seg.hitType === 'mirror'
            ? 'rgba(0, 240, 255, 0.8)'
            : 'rgba(255, 100, 130, 0.85)';
        const flareRadius = 8 + Math.sin(animTime * 16) * 2.5;
        const fg = ctx.createRadialGradient(seg.x2, seg.y2, 1, seg.x2, seg.y2, flareRadius);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.4, flareColor);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(seg.x2, seg.y2, flareRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Laser Equipment (Emitters)
    for (const e of level.emitters) {
      const ang = Math.atan2(e.dy, e.dx);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(ang);

      // Armored turret base
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Barrel nozzle
      ctx.fillStyle = '#334155';
      ctx.fillRect(6, -6, 12, 12);
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(6, -6, 12, 12);

      // Glowing core lens (dims when timed emitter is charging)
      const active = isEmitterActive(e);
      ctx.fillStyle = active ? '#ff2a55' : '#475569';
      ctx.beginPath();
      ctx.arc(0, 0, active ? 5 + Math.sin(animTime * 8) * 0.8 : 4, 0, Math.PI * 2);
      ctx.fill();

      // Timing charge ring for pulsed/timed emitters
      if (e.cycle) {
        const phaseT = ((animTime + (e.phase || 0)) % e.cycle + e.cycle) % e.cycle;
        const frac = active ? (e.onTime - phaseT) / e.onTime : (phaseT - e.onTime) / (e.cycle - e.onTime);
        ctx.strokeStyle = active ? '#ff2a55' : '#ffb800';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Receivers
    for (const r of level.receivers) {
      const powered = poweredReceivers.has(r.id);
      const pulse = 1 + Math.sin(animTime * 5) * 0.08;
      ctx.save();
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * pulse, 0, Math.PI * 2);
      ctx.fillStyle = powered ? 'rgba(0, 255, 157, 0.28)' : 'rgba(0, 240, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = powered ? '#00ff9d' : '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(r.x, r.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = powered ? '#00ff9d' : '#00f0ff';
      ctx.fill();
      ctx.restore();
    }

    // Mirrors & Splitters
    for (const m of level.mirrors) {
      const distToPlayer = Math.hypot(player.x - m.x, player.y - m.y);
      const near = distToPlayer < 52;

      ctx.save();
      ctx.translate(m.x, m.y);

      if (m.flash > 0) {
        m.flash = Math.max(0, m.flash - 0.06);
        ctx.beginPath();
        ctx.arc(0, 0, 18 + (1 - m.flash) * 16, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 240, 255, ${m.flash * 0.8})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (near && state === 'playing') {
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Base pedestal
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate((m.angle * Math.PI) / 180);

      if (m.type === 'splitter') {
        ctx.fillStyle = 'rgba(180, 120, 255, 0.28)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(14, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Mirror bar perpendicular to normal
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(0, 17);
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-3, -15, 6, 30);
      }
      ctx.restore();
    }

    // Drones
    for (const d of drones) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.facing);
      ctx.fillStyle = '#1f1218';
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eye
      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(7, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Interaction tether & floating prompt for nearest mirror/splitter
    if (state === 'playing') {
      let nearest = null;
      let bestD = 52;
      for (const m of level.mirrors) {
        const d = Math.hypot(player.x - m.x, player.y - m.y);
        if (d < bestD) {
          bestD = d;
          nearest = m;
        }
      }
      if (nearest) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(nearest.x, nearest.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Floating [Q/E] prompt with current angle
        const typeLabel = nearest.type === 'splitter' ? 'PRISM' : 'MIRROR';
        const label = `[Q/E] ${typeLabel} ${nearest.angle}°`;
        ctx.font = 'bold 11px Consolas, monospace';
        const tw = ctx.measureText(label).width;
        const px = nearest.x - tw / 2 - 6;
        const py = nearest.y - 38;
        ctx.fillStyle = 'rgba(6, 10, 19, 0.88)';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1;
        ctx.fillRect(px, py, tw + 12, 18);
        ctx.strokeRect(px, py, tw + 12, 18);
        ctx.fillStyle = '#00f0ff';
        ctx.fillText(label, px + 6, py + 13);
        ctx.restore();
      }
    }

    // Player (Hacker Operative)
    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle stealth field halo
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.12)';
    ctx.fill();

    ctx.rotate(player.facing);

    // Animated shoulders / stride bob
    const swing = Math.sin(player.walkPhase) * 2.5;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-2, -9 + swing * 0.3, 5, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(-2, 9 - swing * 0.3, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cyber-deck backpack
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-12, -6, 7, 12);
    ctx.strokeRect(-12, -6, 7, 12);
    // Blinking uplink LED on backpack
    ctx.fillStyle = Math.sin(animTime * 6) > 0 ? '#00ff9d' : '#064e3b';
    ctx.beginPath();
    ctx.arc(-9, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Tactical hoodie / head
    ctx.fillStyle = '#0b172a';
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing hacker visor / cyber goggles
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(6, -5.5, 4.5, 11);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(8, -4, 1.8, 8);

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  loadLevel(0);
  requestAnimationFrame(loop);
})();
