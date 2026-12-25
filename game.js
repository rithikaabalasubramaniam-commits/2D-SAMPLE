(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD & Overlays
  const hudLevel = document.getElementById('hud-level');
  const hudReceivers = document.getElementById('hud-receivers');
  const hudAlarm = document.getElementById('hud-alarm');
  const alarmPill = document.getElementById('alarm-pill');
  const levelSubtitle = document.getElementById('level-subtitle');

  const overlayStart = document.getElementById('overlay-start');
  const overlayFail = document.getElementById('overlay-fail');
  const overlayWin = document.getElementById('overlay-win');
  const failReason = document.getElementById('fail-reason');
  const winTitle = document.getElementById('win-title');
  const winDesc = document.getElementById('win-desc');

  const btnStart = document.getElementById('btn-start');
  const btnRetry = document.getElementById('btn-retry');
  const btnNext = document.getElementById('btn-next');
  const btnReset = document.getElementById('btn-reset');
  const btnMute = document.getElementById('btn-mute');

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
      name: 'SECTOR 01: PERIMETER BREACH',
      playerStart: { x: 100, y: 470 },
      walls: [
        { x: 0, y: 0, w: 900, h: 20 },
        { x: 0, y: 560, w: 900, h: 20 },
        { x: 0, y: 0, w: 20, h: 580 },
        { x: 880, y: 0, w: 20, h: 580 },
        { x: 300, y: 20, w: 24, h: 320 },
        { x: 560, y: 240, w: 24, h: 320 }
      ],
      emitters: [
        { x: 40, y: 120, dx: 1, dy: 0 }
      ],
      mirrors: [
        { x: 200, y: 120, angle: 0, type: 'mirror' },    // Rotate to 45 or 135 to send down
        { x: 200, y: 440, angle: 90, type: 'mirror' },   // Send right
        { x: 740, y: 440, angle: 0, type: 'mirror' }     // Send up to receiver
      ],
      receivers: [
        { id: 'r1', x: 740, y: 120, radius: 18 }
      ],
      gates: [],
      drones: []
    },
    {
      name: 'SECTOR 02: SECURITY GATEWAY',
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
        { x: 40, y: 100, dx: 1, dy: 0 }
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
    }
  ];

  // ==========================================
  // Game State
  // ==========================================
  let currentLevelIdx = 0;
  let state = 'start'; // 'start' | 'playing' | 'fail' | 'win'
  let level = null;
  let player = { x: 0, y: 0, radius: 13, speed: 210 };
  let keys = {};
  let laserSegments = [];
  let poweredReceivers = new Set();
  let lastPoweredCount = 0;
  let drones = [];
  let animTime = 0;
  let lastTime = performance.now();

  function loadLevel(idx) {
    currentLevelIdx = idx;
    const def = LEVELS[idx];
    level = {
      name: def.name,
      walls: def.walls.map(w => ({ ...w })),
      emitters: def.emitters.map(e => ({ ...e })),
      mirrors: def.mirrors.map(m => ({ ...m })),
      receivers: def.receivers.map(r => ({ ...r })),
      gates: def.gates.map(g => ({ ...g, open: false }))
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

    hudLevel.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(LEVELS.length).padStart(2, '0')}`;
    levelSubtitle.textContent = def.name;
    hudAlarm.textContent = 'ARMED';
    alarmPill.classList.remove('disarmed');

    overlayFail.classList.remove('active');
    overlayWin.classList.remove('active');
    updateLasers();
    updateHUD();
  }

  function updateHUD() {
    hudReceivers.textContent = `${poweredReceivers.size} / ${level.receivers.length}`;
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
    laserSegments.push({ x1: ox, y1: oy, x2: hx, y2: hy });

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

  function updateLasers() {
    laserSegments = [];
    poweredReceivers.clear();

    // Update gate states based on previous/current powered receivers (2-pass for gates)
    for (let pass = 0; pass < 2; pass++) {
      laserSegments = [];
      poweredReceivers.clear();
      for (const e of level.emitters) {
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
  function rotateNearestMirror(maxDist = 52) {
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
      best.angle = (best.angle + 45) % 360;
      SoundFX.rotate();
      updateLasers();
    }
  }

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'e' || k === ' ') {
      e.preventDefault();
      rotateNearestMirror();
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

  function toggleMute() {
    SoundFX.muted = !SoundFX.muted;
    btnMute.textContent = SoundFX.muted ? '🔇 MUTED' : '🔊 AUDIO';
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
    overlayFail.classList.add('active');
  }

  function triggerWin() {
    state = 'win';
    SoundFX.win();
    hudAlarm.textContent = 'DISARMED';
    alarmPill.classList.add('disarmed');
    if (currentLevelIdx + 1 >= LEVELS.length) {
      winTitle.textContent = 'SYSTEMS COMPROMISED';
      winDesc.textContent = 'All 5 security sectors infiltrated! The mainframe alarm is completely disabled.';
      btnNext.textContent = 'PLAY AGAIN';
    } else {
      winTitle.textContent = 'ALARM DISABLED';
      winDesc.textContent = 'Security grid neutralized. Proceeding to next sector.';
      btnNext.textContent = 'NEXT SECTOR';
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

    // Player movement
    let vx = 0;
    let vy = 0;
    if (keys['w'] || keys['arrowup']) vy -= 1;
    if (keys['s'] || keys['arrowdown']) vy += 1;
    if (keys['a'] || keys['arrowleft']) vx -= 1;
    if (keys['d'] || keys['arrowright']) vx += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * player.speed * dt;
      vy = (vy / len) * player.speed * dt;

      const obstacles = [...level.walls, ...level.gates.filter(g => !g.open)];

      const nx = player.x + vx;
      if (!obstacles.some(o => circleRectCollide(nx, player.y, player.radius, o))) {
        player.x = nx;
      }
      const ny = player.y + vy;
      if (!obstacles.some(o => circleRectCollide(player.x, ny, player.radius, o))) {
        player.y = ny;
      }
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
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Floor Grid
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(30, 45, 78, 0.35)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    if (!level) return;

    // Gates
    for (const g of level.gates) {
      if (g.open) {
        ctx.strokeStyle = 'rgba(0, 255, 157, 0.3)';
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(g.x, g.y, g.w, g.h);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(255, 184, 0, 0.25)';
        ctx.fillRect(g.x, g.y, g.w, g.h);
        ctx.strokeStyle = '#ffb800';
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x, g.y, g.w, g.h);
      }
    }

    // Walls
    for (const w of level.walls) {
      ctx.fillStyle = '#131c31';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = '#28395e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    // Drone Vision Cones
    for (const d of drones) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.arc(d.x, d.y, d.visionRange, d.facing - d.visionAngle / 2, d.facing + d.visionAngle / 2);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 42, 85, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 42, 85, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Lasers
    for (const seg of laserSegments) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 42, 85, 0.35)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffd1dc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Emitters
    for (const e of level.emitters) {
      ctx.fillStyle = '#2a121b';
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Receivers
    for (const r of level.receivers) {
      const powered = poweredReceivers.has(r.id);
      const pulse = 1 + Math.sin(animTime * 5) * 0.08;
      ctx.save();
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * pulse, 0, Math.PI * 2);
      ctx.fillStyle = powered ? 'rgba(0, 255, 157, 0.25)' : 'rgba(0, 240, 255, 0.12)';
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

      if (near && state === 'playing') {
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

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

    // Player (Stealth Operative)
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.15)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0b172a';
    ctx.fill();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#00f0ff';
    ctx.fill();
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
