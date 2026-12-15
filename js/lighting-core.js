/* ============================================================
   NindyAudio PRO — lighting-core.js
   Simulator lighting DMX-style: moving head, par can, LED bar,
   strobe, laser. Fixture bisa di-drag bebas, warna custom,
   program otomatis sync musik.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.light = {
  fixtures: [],
  selected: null,
  program: 'sound',
  speed: 1, sens: 1.4, dimmer: 0.85,
  blackout: false,
  syncMode: 'auto', simBPM: 120, simRunning: false,
  _taps: [], _counts: {}, _hintTimer: null,
  _drag: null,

  palette: ['#FFFFFF', '#FF1744', '#FF5252', '#FF6D00', '#FFC107', '#FFEA00', '#64DD17', '#00E676',
            '#00E5FF', '#00B0FF', '#2962FF', '#3D5AFE', '#8C9EFF', '#D500F9', '#FF4081', '#FF80AB'],

  typeNames: { movingHead: 'MOVING HEAD', par: 'PAR CAN', pargoy: 'PARGOY (PAR GOYANG)', bar: 'LED BAR', strobe: 'STROBE', laser: 'LASER', prism: 'PRISM DERBY', liner: 'LINER LASER' },
  typePrefix: { movingHead: 'MH', par: 'PAR', pargoy: 'PGY', bar: 'BAR', strobe: 'STR', laser: 'LSR', prism: 'PRZ', liner: 'LNR' },

  init() {
    /* v3.1: halaman LIGHTING lama digabung ke GAME 3D —
       kalau canvas 2D-nya tidak ada, modul ini mati total */
    if (!document.getElementById('light-canvas')) { this._disabled = true; return; }
    /* default rig 12 fixture
    this.addFixture('movingHead', { x: 0.16, y: 0.15, color: '#8C9EFF', silent: true });
    this.addFixture('movingHead', { x: 0.38, y: 0.15, color: '#FFFFFF', silent: true });
    this.addFixture('movingHead', { x: 0.62, y: 0.15, color: '#40C4FF', silent: true });
    this.addFixture('movingHead', { x: 0.84, y: 0.15, color: '#FF80AB', silent: true });
    this.addFixture('bar', { x: 0.5, y: 0.115, color: '#2962FF', silent: true });
    this.addFixture('prism', { x: 0.26, y: 0.15, color: '#FFC107', silent: true });
    this.addFixture('prism', { x: 0.74, y: 0.15, color: '#FF4081', silent: true });
    this.addFixture('strobe', { x: 0.06, y: 0.15, silent: true });
    this.addFixture('strobe', { x: 0.94, y: 0.15, silent: true });
    this.addFixture('par', { x: 0.12, y: 0.88, color: '#FF1744', silent: true });
    this.addFixture('par', { x: 0.36, y: 0.9, color: '#00E676', silent: true });
    this.addFixture('par', { x: 0.64, y: 0.9, color: '#2962FF', silent: true });
    this.addFixture('par', { x: 0.88, y: 0.88, color: '#FFC107', silent: true });
    this.addFixture('laser', { x: 0.5, y: 0.92, color: '#00E5FF', silent: true });
    this.addFixture('liner', { x: 0.06, y: 0.9, color: '#00E676', silent: true });
    this.addFixture('liner', { x: 0.94, y: 0.9, color: '#64DD17', silent: true });
    /* baris pargoy lantai — VT pargoy hkl */
    this.addFixture('pargoy', { x: 0.2, y: 0.9, color: '#FF1744', silent: true });
    this.addFixture('pargoy', { x: 0.33, y: 0.92, color: '#FFC107', silent: true });
    this.addFixture('pargoy', { x: 0.46, y: 0.9, color: '#64DD17', silent: true });
    this.addFixture('pargoy', { x: 0.59, y: 0.92, color: '#00E5FF', silent: true });
    this.addFixture('pargoy', { x: 0.72, y: 0.9, color: '#D500F9', silent: true });
    this.addFixture('pargoy', { x: 0.85, y: 0.92, color: '#FF4081', silent: true });

    /* toolbar */
    document.querySelectorAll('.add-fx').forEach(b => {
      b.addEventListener('click', () => {
        this.addFixture(b.dataset.type);
        NA.toast(this.typeNames[b.dataset.type] + ' ditambahkan ke stage');
      });
    });
    document.getElementById('btn-blackout').addEventListener('click', e => {
      this.blackout = !this.blackout;
      e.currentTarget.classList.toggle('on', this.blackout);
    });
    document.getElementById('light-dimmer').addEventListener('input', e => this.dimmer = e.target.value / 100);
    document.getElementById('light-speed').addEventListener('input', e => this.speed = e.target.value / 100);
    document.getElementById('light-sens').addEventListener('input', e => this.sens = e.target.value / 100);
    document.getElementById('sync-select').addEventListener('change', e => { this.syncMode = e.target.value; });
    document.getElementById('btn-tap').addEventListener('click', () => this.tap());
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      const el = document.getElementById('stage-wrap');
      if (document.fullscreenElement) document.exitFullscreen();
      else el.requestFullscreen && el.requestFullscreen().catch(() => NA.toast('Fullscreen ditolak browser', 'warn'));
    });

    /* program cards */
    const grid = document.getElementById('program-grid');
    Object.entries(NA.programs).forEach(([key, p]) => {
      const card = document.createElement('button');
      card.className = 'program-card' + (key === this.program ? ' active' : '');
      card.dataset.prog = key;
      card.title = p.desc || '';
      card.innerHTML = `<span class="pc-dot" style="--pc:${p.dot}"></span>${p.name}`;
      card.addEventListener('click', () => {
        this.program = key;
        document.querySelectorAll('.program-card').forEach(c => c.classList.toggle('active', c === card));
        NA.toast('Lighting program: ' + p.name);
      });
      grid.appendChild(card);
    });

    /* props panel */
    const pal = document.getElementById('fx-colors');
    this.palette.forEach(c => {
      const d = document.createElement('button');
      d.className = 'fp-color';
      d.style.setProperty('--c', c);
      d.title = c;
      d.addEventListener('click', () => {
        if (this.selected) { this.selected.color = c; this.syncProps(); }
      });
      pal.appendChild(d);
    });
    const bindSlider = (id, fn) => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => { if (this.selected) fn(+el.value, this.selected); });
    };
    bindSlider('fx-color-custom', (v, fx) => { fx.color = v; });
    bindSlider('fx-dimmer', (v, fx) => { fx.dim = v / 100; });
    bindSlider('fx-pan', (v, fx) => { fx.pan = v; });
    bindSlider('fx-tilt', (v, fx) => { fx.tilt = v / 100; });
    bindSlider('fx-strobe', (v, fx) => { fx.strobe = v; });
    bindSlider('fx-size', (v, fx) => { fx.size = v / 100; });
    document.getElementById('btn-fx-del').addEventListener('click', () => {
      if (!this.selected) return;
      this.removeFixture(this.selected.id);
    });
    document.getElementById('btn-fx-dup').addEventListener('click', () => {
      if (!this.selected) return;
      this.duplicateFixture(this.selected.id);
    });

    /* pointer stage */
    const cv = document.getElementById('light-canvas');
    cv.addEventListener('pointerdown', e => this.pDown(e));
    cv.addEventListener('pointermove', e => this.pMove(e));
    cv.addEventListener('pointerup', e => this.pUp(e));
    cv.addEventListener('pointercancel', e => this.pUp(e));
    cv.addEventListener('dblclick', e => this.pDbl(e));
    cv.addEventListener('contextmenu', e => e.preventDefault());

    this.syncProps();
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => {
      const hint = document.getElementById('stage-hint');
      if (hint) hint.style.opacity = '0';
    }, 9000);
  },

  /* ---------------- fixtures ---------------- */
  addFixture(type, opt = {}) {
    const n = (this._counts[type] = (this._counts[type] || 0) + 1);
    const rand = () => 0.12 + Math.random() * 0.1;
    const fx = {
      id: 'fx' + (++this._uidSeq || (this._uidSeq = 1)),
      type,
      name: (this.typePrefix[type] || 'FX') + '-' + String(n).padStart(2, '0'),
      x: opt.x !== undefined ? opt.x : 0.1 + Math.random() * 0.8,
      y: opt.y !== undefined ? opt.y : (type === 'par' || type === 'laser' || type === 'liner' || type === 'pargoy' ? 0.86 : 0.15),
      color: opt.color || { movingHead: '#FFFFFF', par: '#FF1744', pargoy: '#FFC107', bar: '#2962FF', strobe: '#FFFFFF', laser: '#00E5FF', prism: '#FFC107', liner: '#00E676' }[type],
      dim: 0.9, pan: 0, tilt: 0.55, strobe: 0, size: 1,
      _ps: null
    };
    this.fixtures.push(fx);
    this.refreshCount();
    if (!opt.silent) this.select(fx);
    return fx;
  },

  removeFixture(id) {
    const i = this.fixtures.findIndex(f => f.id === id);
    if (i >= 0) {
      NA.toast(this.fixtures[i].name + ' dihapus');
      this.fixtures.splice(i, 1);
      if (this.selected && this.selected.id === id) this.select(null);
      this.refreshCount();
    }
  },

  duplicateFixture(id) {
    const src = this.fixtures.find(f => f.id === id);
    if (!src) return;
    const fx = this.addFixture(src.type, { x: NA.clamp(src.x + 0.06, 0.03, 0.97), y: src.y, color: src.color });
    Object.assign(fx, { dim: src.dim, pan: src.pan, tilt: src.tilt, strobe: src.strobe, size: src.size });
    this.select(fx);
  },

  refreshCount() {
    document.getElementById('fx-count').textContent = this.fixtures.length + ' fixture';
  },

  /* ---------------- sim / tap ---------------- */
  updateSim() {
    const d = NA.sources && NA.sources.decks;
    let need = this.syncMode === 'sim';
    if (this.syncMode === 'auto' && d) {
      const dd = d[NA.sources.activeDeck];
      /* deck embed/direct sedang main → sinkronisasi simulasi */
      need = !!(dd && dd.kind && dd.mode !== 'graph' && NA.sources.isPlaying(dd));
    }
    this.simRunning = need;
  },

  tap() {
    const now = performance.now();
    if (this._taps.length && now - this._taps[this._taps.length - 1] > 2400) this._taps = [];
    this._taps.push(now);
    if (this._taps.length > 8) this._taps.shift();
    if (this._taps.length >= 2) {
      const iv = [];
      for (let i = 1; i < this._taps.length; i++) iv.push(this._taps[i] - this._taps[i - 1]);
      const med = iv.sort((a, b) => a - b)[Math.floor(iv.length / 2)];
      this.simBPM = NA.clamp(Math.round(60000 / med), 60, 220);
      NA.toast('BPM simulasi: ' + this.simBPM);
    }
  },

  /* ---------------- pointer interactions ---------------- */
  _pos(e) {
    const cv = e.target, r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  },
  hitTest(px, py) {
    for (let i = this.fixtures.length - 1; i >= 0; i--) {
      const f = this.fixtures[i];
      if (Math.hypot(f.x * this._cw - px, f.y * this._ch - py) < 22) return f;
    }
    return null;
  },
  pDown(e) {
    const p = this._pos(e);
    this._cw = p.w; this._ch = p.h;
    const f = this.hitTest(p.x, p.y);
    if (f) {
      this.select(f);
      this._drag = { fx: f, ox: f.x * p.w - p.x, oy: f.y * p.h - p.y };
      e.target.setPointerCapture(e.pointerId);
      const hint = document.getElementById('stage-hint');
      if (hint) hint.style.opacity = '0';
    } else this.select(null);
  },
  pMove(e) {
    if (!this._drag) return;
    const p = this._pos(e);
    const f = this._drag.fx;
    f.x = NA.clamp((p.x + this._drag.ox) / p.w, 0.03, 0.97);
    f.y = NA.clamp((p.y + this._drag.oy) / p.h, 0.06, 0.95);
  },
  pUp() { this._drag = null; },
  pDbl(e) {
    const p = this._pos(e);
    this._cw = p.w; this._ch = p.h;
    const f = this.hitTest(p.x, p.y);
    if (f) {
      f.pan = 0; f.tilt = 0.55;
      this.syncProps();
      NA.toast(f.name + ' arah direset');
    }
  },

  select(fx) {
    this.selected = fx;
    this.syncProps();
  },

  syncProps() {
    const panel = document.getElementById('fixture-props');
    const fx = this.selected;
    panel.classList.toggle('disabled', !fx);
    document.getElementById('fx-name-display').textContent = fx ? (fx.name + ' · ' + this.typeNames[fx.type]) : 'PILIH FIXTURE DI STAGE';
    if (!fx) return;
    const set = (id, v) => {
      const el = document.getElementById(id);
      el.value = v;
      el.dispatchEvent(new Event('input'));
    };
    document.getElementById('fx-color-custom').value = fx.color.startsWith('#') ? fx.color : '#ffffff';
    document.querySelectorAll('.fp-color').forEach(c => c.classList.toggle('sel', c.title === fx.color));
    set('fx-dimmer', Math.round(fx.dim * 100));
    set('fx-pan', fx.pan);
    set('fx-tilt', Math.round(fx.tilt * 100));
    set('fx-strobe', fx.strobe);
    set('fx-size', Math.round(fx.size * 100));
  },

  /* ============================================================
     RENDER
     ============================================================ */
  tick(now, dt) {
    if (this._disabled) return;
    this.updateSim();
    this.draw(now);
  },

  colOf(fx, out) {
    if (out.hue != null) {
      const h = ((out.hue % 360) + 360) % 360;
      return this.hsl2rgb(h, 90, 58);
    }
    return this.hex2rgb(fx.color);
  },
  hex2rgb(hex) {
    const n = parseInt(hex.slice(1), 16) || 0xffffff;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  },
  hsl2rgb(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(Math.min(k(n) - 3, 9 - k(n)), 1));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  },
  rgba(c, a) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; },

  draw(nowMs) {
    const cv = document.getElementById('light-canvas');
    if (!cv) return;
    const { ctx, w, h } = NA.fitCanvas(cv);
    this._cw = w; this._ch = h;
    const now = nowMs / 1000;

    const st = NA.audio.state;
    const masterDim = this.blackout ? 0 : this.dimmer;
    const ctxInfo = {
      t: now, dt: 1 / 60, beatEnv: st.beatEnv, beat: st.beat,
      bands: st.bands, speed: this.speed, rnd: Math.random
    };

    this.drawBg(ctx, w, h);

    /* pre-compute out per fixture */
    const outs = this.fixtures.map(fx => {
      const out = { color: fx.color, hue: null, dim: fx.dim, pan: fx.pan, tilt: fx.tilt, strobe: fx.strobe, size: fx.size };
      const prog = NA.programs[this.program];
      if (prog) prog.tick(fx, out, this.fixtures.indexOf(fx), this.fixtures.length, ctxInfo);
      return out;
    });

    /* pass 1: beams & glow (additive) */
    ctx.globalCompositeOperation = 'lighter';
    this.fixtures.forEach((fx, i) => this.drawBeam(ctx, fx, outs[i], now, w, h, masterDim, st));
    ctx.globalCompositeOperation = 'source-over';

    /* pass 2: bodies */
    this.fixtures.forEach((fx, i) => this.drawBody(ctx, fx, outs[i], now, w, h, masterDim));

    /* selection */
    if (this.selected) {
      const fx = this.selected;
      const x = fx.x * w, y = fx.y * h;
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.font = '700 10px Chakra Petch';
      ctx.textAlign = 'center';
      ctx.fillText(fx.name, x, y - 30);
    }
  },

  drawBg(ctx, w, h) {
    const floorY = h * 0.55;
    /* dinding */
    let g = ctx.createLinearGradient(0, 0, 0, floorY);
    g.addColorStop(0, '#0d1322'); g.addColorStop(1, '#070a12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, floorY);
    /* lantai */
    g = ctx.createLinearGradient(0, floorY, 0, h);
    g.addColorStop(0, '#0e1626'); g.addColorStop(1, '#04060b');
    ctx.fillStyle = g;
    ctx.fillRect(0, floorY, w, h - floorY);

    /* grid lantai perspektif */
    ctx.strokeStyle = 'rgba(108,99,255,.12)';
    ctx.lineWidth = 1;
    for (let k = -5; k <= 5; k++) {
      const x0 = w / 2 + k * (w / 16), x1 = w / 2 + k * (w / 4.6);
      ctx.beginPath(); ctx.moveTo(x0, floorY); ctx.lineTo(x1, h); ctx.stroke();
    }
    for (let j = 1; j <= 6; j++) {
      const y = floorY + (h - floorY) * Math.pow(j / 6, 1.6);
      ctx.strokeStyle = `rgba(108,99,255,${0.04 + j * 0.014})`;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    /* horizon */
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(w, floorY); ctx.stroke();

    /* truss atas */
    const ty = h * 0.13;
    ctx.strokeStyle = '#2a3350';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(w, ty); ctx.stroke();
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, ty - 5); ctx.lineTo(x + 9, ty + 5);
      ctx.moveTo(x + 9, ty - 5); ctx.lineTo(x, ty + 5);
      ctx.stroke();
    }
    /* menara truss samping */
    [w * 0.035, w * 0.965].forEach(x => {
      ctx.strokeStyle = '#1d2540';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, h * 0.88); ctx.stroke();
    });
    /* label stage */
    ctx.fillStyle = 'rgba(139,148,171,.35)';
    ctx.font = '700 10px Chakra Petch';
    ctx.textAlign = 'left';
    ctx.fillText('STAGE — LIGHTING SIMULATOR', 14, h - 12);
  },

  drawBeam(ctx, fx, out, now, w, h, masterDim, st) {
    const px = fx.x * w, py = fx.y * h;
    let b = NA.clamp(out.dim * masterDim, 0, 1.15);
    /* strobe gate */
    if (out.strobe > 0.5) {
      const gate = Math.sin(now * Math.PI * 2 * out.strobe + fx.x * 13);
      b *= gate > -0.15 ? 1 : 0.03;
    }
    b = NA.clamp(b * (1 + st.beatEnv * 0.28), 0, 1.2);
    if (b < 0.02) return;

    const rgb = this.colOf(fx, out);
    const up = fx.y >= 0.5;                /* fixture lantai menembak ke atas */
    const baseA = up ? -90 : 90;
    /* PARGOY: kaki sinar ikut goyang kiri-kanan otomatis (VT pargoy) */
    let panUse = out.pan;
    if (fx.type === 'pargoy') panUse += Math.sin(now * 1.65 * this.speed) * 58;
    const ang = (baseA + panUse) * Math.PI / 180;
    const maxLen = h * 1.05;
    const len = (50 + out.tilt * maxLen * 0.85) * (0.55 + out.size * 0.45);
    const spread = (fx.type === 'par' || fx.type === 'pargoy' ? 9 + out.size * 8 : 2.2 + out.size * 4.5) * Math.PI / 180;

    const ex = px + Math.cos(ang) * len, ey = py + Math.sin(ang) * len;

    /* --- PRISM DERBY: kipas 6 beam pelangi berputar (khas karnaval sound horeg) --- */
    if (fx.type === 'prism') {
      const nB = 6;
      const hot = NA.clamp(b * (0.6 + st.beatEnv * 0.55), 0, 1.1);
      for (let k = 0; k < nB; k++) {
        const hueK = (k * 60 + now * 50) % 360;
        const rk = this.hsl2rgb(hueK, 95, 55);
        /* tiap cermin derby menyapu dgn kecepatan & fasa beda → efek bunga prisma */
        const aK = ang + Math.sin(now * (1.3 + k * 0.45) * this.speed + k * 1.25) * (0.42 + k * 0.055);
        const L = len * (0.7 + 0.3 * ((k % 3) / 3 + 0.35) * (0.6 + st.beatEnv * 0.5));
        const sp = 0.028 + out.size * 0.03;
        const g2 = ctx.createLinearGradient(px, py, px + Math.cos(aK) * L, py + Math.sin(aK) * L);
        g2.addColorStop(0, this.rgba(rk, Math.min(0.9, hot * 0.8)));
        g2.addColorStop(1, this.rgba(rk, 0));
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(aK - sp) * L, py + Math.sin(aK - sp) * L);
        ctx.lineTo(px + Math.cos(aK + sp) * L, py + Math.sin(aK + sp) * L);
        ctx.closePath();
        ctx.fill();
      }
      /* hotspot putih di kepala */
      const hg = ctx.createRadialGradient(px, py, 0, px, py, 12 + hot * 14);
      hg.addColorStop(0, `rgba(255,255,255,${Math.min(0.85, hot * 0.6)})`);
      hg.addColorStop(0.4, this.rgba(rgb, hot * 0.4));
      hg.addColorStop(1, this.rgba(rgb, 0));
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(px, py, 12 + hot * 14, 0, Math.PI * 2); ctx.fill();
      return;
    }

    /* --- LINER LASER: kipas garis laser sejajar (efek 'liner' horeg jalanan) --- */
    if (fx.type === 'liner') {
      const nL = 11;
      const spreadW = (0.06 + out.tilt * 0.42) * (0.65 + out.size * 0.35);
      const wob = Math.sin(now * 2.1) * 0.03;
      for (let k = 0; k < nL; k++) {
        const f = nL > 1 ? k / (nL - 1) - 0.5 : 0;
        const aK = ang + f * spreadW * 2 + wob;
        const col = (k % 2 === 0) ? rgb : [255, 255, 255];
        ctx.strokeStyle = this.rgba(col, Math.min(0.95, b * 0.85));
        ctx.lineWidth = 1.6 * out.size;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(aK) * len * 1.18, py + Math.sin(aK) * len * 1.18);
        ctx.stroke();
      }
      /* slit glow */
      const sg = ctx.createRadialGradient(px, py, 0, px, py, 14 + b * 10);
      sg.addColorStop(0, `rgba(255,255,255,${Math.min(0.8, b * 0.5)})`);
      sg.addColorStop(0.5, this.rgba(rgb, b * 0.45));
      sg.addColorStop(1, this.rgba(rgb, 0));
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(px, py, 14 + b * 10, 0, Math.PI * 2); ctx.fill();
      return;
    }

    const a1 = ang - spread, a2 = ang + spread;
    const x1 = px + Math.cos(a1) * len, y1 = py + Math.sin(a1) * len;
    const x2 = px + Math.cos(a2) * len, y2 = py + Math.sin(a2) * len;

    /* --- beam cone --- */
    const grd = ctx.createLinearGradient(px, py, ex, ey);
    grd.addColorStop(0, this.rgba(rgb, Math.min(0.85, b * 0.8)));
    grd.addColorStop(1, this.rgba(rgb, 0));
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();

    /* core beam line utk ketajaman */
    ctx.strokeStyle = this.rgba(rgb, Math.min(1, b * 0.5));
    ctx.lineWidth = Math.max(1.2, 2.4 * out.size * b);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(ang) * len * 0.96, py + Math.sin(ang) * len * 0.96);
    ctx.stroke();

    /* --- hotspot di kepala fixture --- */
    const hg = ctx.createRadialGradient(px, py, 0, px, py, 10 + b * 16);
    hg.addColorStop(0, this.rgba([255, 255, 255], Math.min(0.9, b * 0.7)));
    hg.addColorStop(0.35, this.rgba(rgb, b * 0.55));
    hg.addColorStop(1, this.rgba(rgb, 0));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(px, py, 10 + b * 16, 0, Math.PI * 2); ctx.fill();

    /* --- kolam cahaya di lantai (beam dari truss) --- */
    const floorY = h * 0.55;
    if (!up && ey > floorY && ey < h + 40) {
      const pyy = Math.min(ey, h - 4);
      const rx = (26 + out.size * 34) * (0.5 + b);
      const pool = ctx.createRadialGradient(ex, pyy, 0, ex, pyy, rx);
      pool.addColorStop(0, this.rgba(rgb, Math.min(0.55, b * 0.5)));
      pool.addColorStop(1, this.rgba(rgb, 0));
      ctx.fillStyle = pool;
      ctx.save();
      ctx.translate(ex, pyy);
      ctx.scale(1, 0.38);
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* --- laser: kipas garis --- */
    if (fx.type === 'laser') {
      const n = 7;
      ctx.lineWidth = 1.4;
      for (let k = 0; k < n; k++) {
        const aa = ang + (k - (n - 1) / 2) * 0.075 + Math.sin(now * 1.7 + k) * 0.02;
        ctx.strokeStyle = this.rgba(k % 2 ? rgb : [255, 255, 255], Math.min(0.9, b * 0.7));
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(aa) * len, py + Math.sin(aa) * len);
        ctx.stroke();
      }
    }
  },

  drawBody(ctx, fx, out, now, w, h, masterDim) {
    const px = fx.x * w, py = fx.y * h;
    let b = NA.clamp(out.dim * masterDim, 0, 1);
    if (out.strobe > 0.5) b *= (Math.sin(now * Math.PI * 2 * out.strobe) > -0.15 ? 1 : 0.05);
    const rgb = this.colOf(fx, out);
    const lens = this.rgba(rgb, Math.min(1, 0.35 + b * 0.75));

    ctx.save();
    if (fx.type === 'movingHead') {
      /* yoke */
      ctx.fillStyle = '#232b40';
      ctx.fillRect(px - 10, py - 4, 20, 8);
      ctx.strokeStyle = '#141a2b';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 10, py - 4, 20, 8);
      /* head */
      ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#1a2133'; ctx.fill();
      ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = lens; ctx.fill();
    } else if (fx.type === 'par') {
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#1a2133'; ctx.fill();
      ctx.strokeStyle = '#141a2b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = lens; ctx.fill();
    } else if (fx.type === 'pargoy') {
      /* par goyang: dudukan + lengan berputar */
      ctx.fillStyle = '#232b40';
      ctx.fillRect(px - 9, py + 5, 18, 6);
      const sw = Math.sin(now * 1.65 * this.speed) * 0.6;
      ctx.save();
      ctx.translate(px, py + 4);
      ctx.rotate(sw);
      ctx.fillStyle = '#1a2133';
      ctx.fillRect(-2.5, -13, 5, 13);
      ctx.beginPath(); ctx.arc(0, -13, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#1a2133'; ctx.fill();
      ctx.strokeStyle = '#141a2b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -13, 4, 0, Math.PI * 2);
      ctx.fillStyle = lens; ctx.fill();
      ctx.restore();
    } else if (fx.type === 'bar') {
      const bw = 66, bh = 13;
      ctx.fillStyle = '#161d2e';
      ctx.strokeStyle = '#141a2b';
      this.roundRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 3);
      ctx.fill(); ctx.stroke();
      const segs = 8;
      for (let s = 0; s < segs; s++) {
        const sr = out.hue != null
          ? this.hsl2rgb((out.hue + s * 24) % 360, 90, 58)
          : rgb;
        ctx.fillStyle = this.rgba(sr, Math.min(1, 0.25 + b * 0.8));
        ctx.fillRect(px - bw / 2 + 3 + s * ((bw - 6) / segs), py - bh / 2 + 3, (bw - 6) / segs - 1.5, bh - 6);
      }
    } else if (fx.type === 'strobe') {
      const bw = 50, bh = 11;
      ctx.fillStyle = b > 0.4 ? `rgba(255,255,255,${0.65 + b * 0.35})` : '#3a4257';
      this.roundRect(ctx, px - bw / 2, py - bh / 2, bw, bh, 3);
      ctx.fill();
      if (b > 0.4) {
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(px, py, 0, px, py, 34);
        gg.addColorStop(0, `rgba(255,255,255,${b * 0.5})`);
        gg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(px, py, 34, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (fx.type === 'laser') {
      ctx.fillStyle = '#232b40';
      ctx.beginPath();
      ctx.moveTo(px, py - 7); ctx.lineTo(px + 8, py + 6); ctx.lineTo(px - 8, py + 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#141a2b'; ctx.stroke();
      ctx.fillStyle = lens;
      ctx.beginPath(); ctx.arc(px, py + 1, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (fx.type === 'prism') {
      /* kepala derby heksagonal berputar + lensa warna */
      ctx.fillStyle = '#1a2133';
      ctx.strokeStyle = '#141a2b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + now * 0.8 * this.speed;
        const X = px + Math.cos(a) * 9, Y = py + Math.sin(a) * 9;
        k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + now * 0.8 * this.speed;
        const rk = this.hsl2rgb((k * 60 + now * 40) % 360, 95, 60);
        ctx.fillStyle = this.rgba(rk, Math.min(1, 0.3 + b * 0.7));
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * 5, py + Math.sin(a) * 5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = lens;
      ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (fx.type === 'liner') {
      /* proyektor laser garis: kotak + slit horizontal menyala */
      ctx.fillStyle = '#232b40';
      ctx.strokeStyle = '#141a2b';
      ctx.lineWidth = 2;
      this.roundRect(ctx, px - 11, py - 7, 22, 14, 3);
      ctx.fill(); ctx.stroke();
      const on = b > 0.25;
      ctx.fillStyle = on ? this.rgba(rgb, Math.min(1, 0.55 + b * 0.45)) : '#2a3350';
      ctx.fillRect(px - 8, py - 2, 16, 4);
      if (on) {
        ctx.globalCompositeOperation = 'lighter';
        const gg = ctx.createRadialGradient(px, py, 0, px, py, 24);
        gg.addColorStop(0, this.rgba(rgb, b * 0.4));
        gg.addColorStop(1, this.rgba(rgb, 0));
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(px, py, 24, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.restore();
  },

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
};
