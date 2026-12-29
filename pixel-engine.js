/* ==========================================================================
   PIXEL ENGINE — 8-Bit / 16-Bit Canvas Sprites, Dither Shader & WebAudio SFX
   ========================================================================== */
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ──────────────────────────────────────────────────────────
     1. 8-BIT WEB AUDIO CHIPTUNE SYNTH (off by default, toggleable)
     ────────────────────────────────────────────────────────── */
  const PixelSFX = {
    enabled: false,
    ctx: null,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, dur = 0.06, type = 'square', vol = 0.04, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    },
    blip()    { this.tone(660, 0.045, 'square', 0.03); },
    confirm() { this.tone(523.25, 0.06, 'square', 0.04, 0); this.tone(783.99, 0.09, 'square', 0.04, 0.065); },
    success() {
      this.tone(523.25, 0.07, 'square', 0.04, 0);
      this.tone(659.25, 0.07, 'square', 0.04, 0.08);
      this.tone(783.99, 0.07, 'square', 0.04, 0.16);
      this.tone(1046.5, 0.16, 'square', 0.045, 0.24);
    }
  };
  window.PixelSFX = PixelSFX;

  /* ──────────────────────────────────────────────────────────
     2. BACKGROUND PIXEL GRID + STARFIELD
     ────────────────────────────────────────────────────────── */
  const bgCanvas = document.getElementById('bg-pixel-canvas');
  if (bgCanvas) {
    const ctx = bgCanvas.getContext('2d');
    let w = 0, h = 0, particles = [];
    const GRID = 44;

    const resizeBg = () => {
      w = bgCanvas.width = window.innerWidth;
      h = bgCanvas.height = window.innerHeight;
      const count = Math.min(48, Math.floor((w * h) / 28000));
      particles = Array.from({ length: count }, (_, i) => ({
        x: Math.floor(Math.random() * (w / 4)) * 4,
        y: Math.floor(Math.random() * (h / 4)) * 4,
        vx: (Math.random() > 0.5 ? 1 : -1) * (0.15 + Math.random() * 0.25),
        vy: -(0.12 + Math.random() * 0.25),
        size: i % 4 === 0 ? 4 : 2,
        color: i % 5 === 0 ? '#ff4d00' : i % 7 === 0 ? '#00ff85' : '#2a2a38',
        phase: Math.random() * Math.PI * 2
      }));
    };
    resizeBg();
    window.addEventListener('resize', resizeBg, { passive: true });

    let t = 0;
    const drawBg = () => {
      t += 0.03;
      ctx.clearRect(0, 0, w, h);

      // Subtle blueprint pixel grid
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      for (let gx = 0; gx < w; gx += GRID) {
        for (let gy = 0; gy < h; gy += GRID) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      // Drifting 16-bit pixels
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -8) p.y = h + 4;
          if (p.x < -8) p.x = w + 4;
          if (p.x > w + 8) p.x = -4;
        }
        const snapX = Math.round(p.x / 2) * 2;
        const snapY = Math.round(p.y / 2) * 2;
        const pulse = 0.55 + 0.45 * Math.sin(t + p.phase);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = p.color;
        ctx.fillRect(snapX, snapY, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      if (!reducedMotion) requestAnimationFrame(drawBg);
    };
    drawBg();
  }

  /* ──────────────────────────────────────────────────────────
     3. HERO PORTRAIT 16-BIT BAYER DITHER SHADER
     ────────────────────────────────────────────────────────── */
  const portraitImg = document.getElementById('hero-portrait-img');
  const ditherCanvas = document.getElementById('portrait-dither-canvas');
  const ditherToggle = document.getElementById('dither-toggle');
  const portraitFrame = document.getElementById('hero-portrait-frame');

  const renderBayerDither = () => {
    if (!portraitImg || !ditherCanvas || !portraitImg.naturalWidth) return;
    const w = 128;
    const h = Math.max(48, Math.round(w * (portraitImg.naturalHeight / portraitImg.naturalWidth)));
    ditherCanvas.width = w;
    ditherCanvas.height = h;
    const ctx = ditherCanvas.getContext('2d');
    ctx.drawImage(portraitImg, 0, 0, w, h);

    try {
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const bayer4 = [
        [0,  8,  2, 10],
        [12, 4, 14,  6],
        [3, 11,  1,  9],
        [15, 7, 13,  5]
      ];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
          const threshold = (bayer4[y & 3][x & 3] + 0.5) / 16;
          if (lum > threshold + 0.12) {
            // Highlight: warm amber/white pixel
            data[i] = 255; data[i + 1] = 212; data[i + 2] = 178;
          } else if (lum > threshold - 0.14) {
            // Midtone: signal orange
            data[i] = 255; data[i + 1] = 77; data[i + 2] = 0;
          } else {
            // Shadow: obsidian
            data[i] = 10; data[i + 1] = 10; data[i + 2] = 14;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } catch {
      // Fallback if local file:// CORS prevents getImageData
      ctx.fillStyle = 'rgba(255, 77, 0, 0.25)';
      for (let y = 0; y < h; y += 2) {
        ctx.fillRect(0, y, w, 1);
      }
    }
  };

  if (portraitImg) {
    if (portraitImg.complete) renderBayerDither();
    else portraitImg.addEventListener('load', renderBayerDither);
  }
  if (ditherToggle && portraitFrame) {
    ditherToggle.addEventListener('click', () => {
      portraitFrame.classList.toggle('is-dithered');
      PixelSFX.blip();
    });
  }

  /* ──────────────────────────────────────────────────────────
     5. HERO 16-BIT ROVER & DRONE SPRITE STRIP
     ────────────────────────────────────────────────────────── */
  const spriteCanvas = document.getElementById('hero-sprite-canvas');
  if (spriteCanvas) {
    const ctx = spriteCanvas.getContext('2d');
    let rx = 16, rDir = 1, tick = 0;

    const drawRover = (x, y, step) => {
      // Chassis
      ctx.fillStyle = '#ff4d00';
      ctx.fillRect(x, y + 4, 20, 7);
      ctx.fillStyle = '#ffb000';
      ctx.fillRect(x + 4, y, 10, 4);
      // LiDAR turret
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(x + 7 + (step % 4), y - 3, 4, 3);
      // Wheels (animated treads)
      ctx.fillStyle = '#f4f4f6';
      const wOff = step % 2;
      ctx.fillRect(x + 2 + wOff, y + 11, 5, 4);
      ctx.fillRect(x + 13 - wOff, y + 11, 5, 4);
    };

    const drawDrone = (x, y, prop) => {
      ctx.fillStyle = '#00ff85';
      ctx.fillRect(x + 4, y + 3, 8, 4);
      ctx.fillStyle = '#9494a8';
      ctx.fillRect(x + 1, y + 2, 14, 2);
      // Spinning rotors
      ctx.fillStyle = '#f4f4f6';
      if (prop % 2 === 0) {
        ctx.fillRect(x - 1, y, 5, 1);
        ctx.fillRect(x + 12, y, 5, 1);
      } else {
        ctx.fillRect(x + 1, y, 2, 1);
        ctx.fillRect(x + 13, y, 2, 1);
      }
    };

    const loopStrip = () => {
      tick++;
      ctx.clearRect(0, 0, 240, 36);
      // Ground track
      ctx.fillStyle = '#262632';
      ctx.fillRect(0, 31, 240, 2);
      for (let gx = (tick * -2) % 16; gx < 240; gx += 16) {
        ctx.fillStyle = '#ff4d00';
        ctx.fillRect(gx, 31, 4, 2);
      }

      if (tick % 3 === 0 && !reducedMotion) {
        rx += rDir * 2;
        if (rx > 205) rDir = -1;
        if (rx < 10) rDir = 1;
      }
      drawRover(rx, 16, Math.floor(tick / 6));
      const dx = 180 - Math.round(Math.sin(tick * 0.04) * 40);
      const dy = 4 + Math.round(Math.cos(tick * 0.08) * 2);
      drawDrone(dx, dy, Math.floor(tick / 3));

      if (!reducedMotion) requestAnimationFrame(loopStrip);
    };
    loopStrip();
  }

  /* ──────────────────────────────────────────────────────────
     6. PROJECT CARD 16-BIT ANIMATED SCHEMATIC CANVASES
     ────────────────────────────────────────────────────────── */
  const projCanvases = document.querySelectorAll('.proj-pixel-canvas');
  const visibleMap = new WeakMap();

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => visibleMap.set(entry.target, entry.isIntersecting));
  }, { threshold: 0.05 });

  projCanvases.forEach(c => io.observe(c));

  const renderProjectScenes = (() => {
    let t = 0;

    const drawGrid = (ctx, w, h) => {
      ctx.fillStyle = '#08080c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    };

    const scenes = {
      twinkle(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // 1D CNN Respiratory Waveform + Sensor Matrix
        ctx.fillStyle = '#00ff85';
        for (let x = 16; x < w - 16; x += 4) {
          const phase = (x + tick * 3) * 0.09;
          const spike = Math.abs(Math.sin(phase * 0.5)) > 0.94 ? -28 : 0;
          const y = Math.round((70 + Math.sin(phase) * 16 + spike) / 4) * 4;
          ctx.fillRect(x, y, 4, 4);
        }
        // Arduino UNO Q chip box
        ctx.strokeStyle = '#ff4d00';
        ctx.lineWidth = 2;
        ctx.strokeRect(22, 18, 56, 30);
        ctx.fillStyle = '#ff4d00';
        ctx.fillRect(28, 24, 10, 10);
        ctx.fillStyle = '#f4f4f6';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('1D-CNN OK', 210, 28);
      },

      sonoguard(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // BLE Mesh Helmet Nodes
        const pts = [[70, 50], [160, 34], [245, 58], [130, 102], [220, 104]];
        ctx.strokeStyle = 'rgba(255, 176, 0, 0.35)';
        ctx.lineWidth = 2;
        pts.forEach(([x1, y1], i) => {
          const [x2, y2] = pts[(i + 1) % pts.length];
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        });
        // Acoustic pulse ring
        const r = (tick * 2) % 44;
        ctx.strokeStyle = '#ff4d00';
        ctx.strokeRect(70 - r / 2, 50 - r / 2, r, r);
        pts.forEach(([px, py], i) => {
          ctx.fillStyle = i === 0 ? '#ff4d00' : '#ffb000';
          ctx.fillRect(px - 6, py - 6, 12, 12);
        });
        // Mini FFT bars
        for (let b = 0; b < 8; b++) {
          const bh = 8 + Math.round((Math.sin(tick * 0.15 + b) + 1) * 14);
          ctx.fillStyle = bh > 28 ? '#ff4d00' : '#00e5ff';
          ctx.fillRect(262 + b * 6, 118 - bh, 4, bh);
        }
      },

      baja(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // OpenDRIVE perspective lane lines
        ctx.fillStyle = '#ff4d00';
        for (let i = 0; i < 6; i++) {
          const dy = ((i * 24 + tick * 3) % 130);
          const spread = 22 + dy * 0.75;
          ctx.fillRect(160 - spread, dy, 6, 12);
          ctx.fillRect(160 + spread - 6, dy, 6, 12);
        }
        // Ego vehicle pixel sprite + radar cone
        ctx.fillStyle = 'rgba(0, 229, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(160, 96); ctx.lineTo(110, 28); ctx.lineTo(210, 28); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f4f4f6';
        ctx.fillRect(148, 92, 24, 30);
        ctx.fillStyle = '#ff4d00';
        ctx.fillRect(152, 98, 16, 12);
        ctx.fillStyle = '#00ff85';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('LKA:LOCKED', 16, 24);
        ctx.fillText('CAN:500K', 246, 24);
      },

      clara(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // 3D Isometric Cube Wireframe (Three.js rig motif)
        const cx = 104, cy = 68;
        const a = tick * 0.04;
        const s = 26;
        const pts = [];
        for (let i = 0; i < 8; i++) {
          const x = (i & 1 ? 1 : -1) * s;
          const y = (i & 2 ? 1 : -1) * s;
          const z = (i & 4 ? 1 : -1) * s;
          const rx = x * Math.cos(a) - z * Math.sin(a);
          const rz = x * Math.sin(a) + z * Math.cos(a);
          pts.push([Math.round(cx + rx), Math.round(cy + y * 0.8 + rz * 0.3)]);
        }
        const edges = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2;
        edges.forEach(([i, j]) => {
          ctx.beginPath(); ctx.moveTo(...pts[i]); ctx.lineTo(...pts[j]); ctx.stroke();
        });
        // Voice waveform bars
        for (let i = 0; i < 12; i++) {
          const vh = 6 + Math.round((Math.sin(tick * 0.2 + i * 0.7) + 1) * 18);
          ctx.fillStyle = i % 3 === 0 ? '#ff4d00' : '#00e5ff';
          ctx.fillRect(178 + i * 9, 70 - Math.round(vh / 2), 6, vh);
        }
      },

      vaccine(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // Thermal pixel matrix 2°C - 8°C
        for (let y = 18; y < 114; y += 12) {
          for (let x = 24; x < 180; x += 12) {
            const val = Math.sin((x + tick * 2) * 0.04) + Math.cos(y * 0.08);
            ctx.fillStyle = val > 1.1 ? '#ff4d00' : val > 0 ? '#00e5ff' : '#0b4f6c';
            ctx.fillRect(x, y, 10, 10);
          }
        }
        // MQTT packet stream
        const px = 194 + ((tick * 3) % 95);
        ctx.fillStyle = '#00ff85';
        ctx.fillRect(px, 64, 12, 8);
        ctx.fillStyle = '#f4f4f6';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('CORE: 4.2C', 206, 36);
        ctx.fillStyle = '#00ff85';
        ctx.fillText('MQTT: SYNC', 206, 102);
      },

      crop(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // Pixel Leaf Sprite + YOLOv11-seg Mask
        const lx = 128, ly = 26;
        ctx.fillStyle = '#00ff85';
        ctx.fillRect(lx, ly + 16, 64, 48);
        ctx.fillRect(lx + 16, ly + 4, 32, 72);
        ctx.fillRect(lx + 28, ly + 76, 8, 18);
        // Diseased patch highlighted
        ctx.fillStyle = '#ff4d00';
        ctx.fillRect(lx + 36, ly + 28, 16, 16);
        // Scanning laser line
        const sy = 20 + ((tick * 2) % 96);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.8)';
        ctx.fillRect(lx - 14, sy, 92, 2);
        ctx.strokeStyle = '#ff4d00';
        ctx.lineWidth = 2;
        ctx.strokeRect(lx - 8, ly, 80, 96);
        ctx.fillStyle = '#ff4d00';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('SEG 0.96', lx - 8, ly - 5);
      },

      chess(ctx, w, h, tick) {
        drawGrid(ctx, w, h);
        // 8x4 Mini Pixel Chessboard
        const ox = 80, oy = 18, sq = 20;
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 8; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#232330' : '#0f0f16';
            ctx.fillRect(ox + c * sq, oy + r * sq, sq, sq);
          }
        }
        // Animated Knight piece moving across squares
        const step = Math.floor(tick / 35) % 4;
        const pos = [[2, 3], [3, 1], [5, 2], [4, 4]][step];
        const kx = ox + pos[0] * sq + 4;
        const ky = oy + pos[1] * sq + 4;
        ctx.fillStyle = '#ff4d00';
        ctx.fillRect(kx, ky, 12, 12);
        ctx.fillStyle = '#ffb000';
        ctx.fillRect(kx + 2, ky - 2, 8, 4);
      }
    };

    return () => {
      t++;
      projCanvases.forEach(c => {
        if (visibleMap.get(c) === false && t > 2) return;
        const fn = scenes[c.dataset.scene];
        if (fn) {
          const ctx = c.getContext('2d');
          fn(ctx, c.width, c.height, t);
        }
      });
      if (!reducedMotion) requestAnimationFrame(renderProjectScenes);
    };
  })();
  renderProjectScenes();

  /* ──────────────────────────────────────────────────────────
     7. INTERACTIVE 16-BIT PIXEL LAB SANDBOX (About Section)
     ────────────────────────────────────────────────────────── */
  const labCanvas = document.getElementById('pixel-lab-canvas');
  const labTelemetry = document.getElementById('lab-telemetry');
  const labModeBtns = document.querySelectorAll('.lab-mode-btn');

  if (labCanvas) {
    const ctx = labCanvas.getContext('2d');
    const W = labCanvas.width, H = labCanvas.height;
    let mode = 'rover';
    let actor = { x: 110, y: 120, tx: 340, ty: 120 };
    let tick = 0;

    labModeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        labModeBtns.forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        mode = btn.dataset.mode;
        PixelSFX.confirm();
        if (labTelemetry) {
          const msg = {
            rover:   'MODE: AUTONOMOUS ROVER · CLICK CANVAS TO SET WAYPOINT',
            drone:   'MODE: UAV TRACKER (YOLOv12m) · CLICK TO REDIRECT FLIGHT',
            quantum: 'MODE: QUANTUM LATTICE · CLICK TO INJECT PHASE PULSE'
          }[mode];
          labTelemetry.textContent = msg;
        }
      });
    });

    labCanvas.addEventListener('click', e => {
      const rect = labCanvas.getBoundingClientRect();
      actor.tx = Math.round(((e.clientX - rect.left) / rect.width) * W);
      actor.ty = Math.round(((e.clientY - rect.top) / rect.height) * H);
      PixelSFX.blip();
    });

    const stepLab = () => {
      tick++;
      ctx.fillStyle = '#07070b';
      ctx.fillRect(0, 0, W, H);

      // 16-bit grid
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let x = 0; x < W; x += 20) ctx.fillRect(x, 0, 1, H);
      for (let y = 0; y < H; y += 20) ctx.fillRect(0, y, W, 1);

      if (mode === 'rover') {
        // Terrain floor
        ctx.fillStyle = '#1b1b26';
        ctx.fillRect(0, 134, W, 36);
        actor.x += (actor.tx - actor.x) * 0.05;
        const rx = Math.round(actor.x / 2) * 2;
        const ry = 114;

        // Target beacon
        ctx.fillStyle = '#00ff85';
        ctx.fillRect(actor.tx - 2, 120, 4, 14);
        if (tick % 20 < 10) ctx.fillRect(actor.tx - 5, 117, 10, 4);

        // LiDAR rays
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
        for (let a = -2; a <= 2; a++) {
          ctx.beginPath();
          ctx.moveTo(rx + 12, ry);
          ctx.lineTo(rx + 12 + a * 28, ry - 48);
          ctx.stroke();
        }
        // Rover body
        ctx.fillStyle = '#ff4d00';
        ctx.fillRect(rx, ry, 26, 12);
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(rx + 8, ry - 6, 10, 6);
        ctx.fillStyle = '#f4f4f6';
        ctx.fillRect(rx + 2, ry + 12, 7, 6);
        ctx.fillRect(rx + 17, ry + 12, 7, 6);
      } else if (mode === 'drone') {
        actor.x += (actor.tx - actor.x) * 0.06;
        actor.y += (Math.min(130, Math.max(24, actor.ty)) - actor.y) * 0.06;
        const dx = Math.round(actor.x / 2) * 2;
        const dy = Math.round(actor.y / 2) * 2;

        // Target ground vehicle
        const carX = (tick * 2) % (W - 40) + 20;
        ctx.fillStyle = '#ffb000';
        ctx.fillRect(carX, 134, 24, 10);
        // BoT-SORT bounding box
        ctx.strokeStyle = '#00ff85';
        ctx.strokeRect(carX - 4, 128, 32, 20);

        // Drone cone
        ctx.fillStyle = 'rgba(255, 77, 0, 0.12)';
        ctx.beginPath(); ctx.moveTo(dx, dy + 8); ctx.lineTo(dx - 35, 146); ctx.lineTo(dx + 35, 146); ctx.closePath(); ctx.fill();

        // Drone pixel sprite
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(dx - 10, dy, 20, 6);
        ctx.fillStyle = '#f4f4f6';
        if (tick % 4 < 2) {
          ctx.fillRect(dx - 16, dy - 3, 10, 2);
          ctx.fillRect(dx + 6, dy - 3, 10, 2);
        }
      } else {
        // Quantum interference lattice
        for (let y = 16; y < H - 16; y += 14) {
          for (let x = 16; x < W - 16; x += 14) {
            const d = Math.hypot(x - actor.tx, y - actor.ty);
            const wave = Math.sin(d * 0.08 - tick * 0.14);
            const sz = wave > 0.3 ? 8 : wave > -0.2 ? 5 : 2;
            ctx.fillStyle = wave > 0.4 ? '#ff4d00' : wave > 0 ? '#00e5ff' : '#353548';
            ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
          }
        }
      }

      if (!reducedMotion) requestAnimationFrame(stepLab);
    };
    stepLab();
  }
})();
