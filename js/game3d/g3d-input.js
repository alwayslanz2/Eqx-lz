/* ============================================================
   NindyAudio PRO v3.0 — g3d-input.js
   Kontrol: keyboard Windows/PC (WASD, shortcut lengkap),
   mouse orbit + wheel zoom, sentuh: analog joystick kiri,
   drag kamera kanan, tombol aksi. Raycast untuk build/pilih.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dInput = {
  T: null,
  keys: {},
  joy: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0, mag: 0 },
  camPtr: { id: null, x: 0, y: 0 },
  dragFx: null,            /* { fixture, offX, offZ } saat geser fixture */
  lastTap: 0,
  isCoarse: false,
  _wheelDist: 0,

  init() {
    this.T = NA.g3d.T;
    this.isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const sh = NA.g3d.shell;
    sh.addEventListener('pointerdown', e => this.onDown(e), { passive: false });
    sh.addEventListener('pointermove', e => this.onMove(e), { passive: false });
    sh.addEventListener('pointerup', e => this.onUp(e), { passive: false });
    sh.addEventListener('pointercancel', e => this.onUp(e), { passive: false });
    sh.addEventListener('wheel', e => {
      e.preventDefault();
      NA.g3d.cam.dist = Math.max(3, Math.min(34, NA.g3d.cam.dist + Math.sign(e.deltaY) * 1.6));
    }, { passive: false });
    sh.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => this.onKey(e, true));
    window.addEventListener('keyup', e => this.onKey(e, false));
    this.buildJoystick();
  },

  /* ---------- joystick DOM ---------- */
  buildJoystick() {
    const joy = document.getElementById('g3d-joy');
    if (!joy) return;
    this.joyEl = joy;
    this.knobEl = joy.querySelector('.g3d-joy-knob');
    joy.classList.toggle('show', this.isCoarse);
  },

  /* ================= KEYBOARD ================= */
  onKey(e, down) {
    if (!NA.g3d.started || !NA.g3d.active) return;
    const tag = (e.target && e.target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.key;
    this.keys[k.toLowerCase()] = down;

    if (!down) return;
    const M = NA.g3dMain;
    const F = NA.g3dFixtures;

    /* --- global game --- */
    if (k === 'Escape') { M.esc(); return; }
    if (k === ' ' || e.code === 'Space') { e.preventDefault(); this.jumpReq = true; return; }
    if (k === 'h' || k === 'H' || k === 'F1') { e.preventDefault(); M.toggleHelp(); return; }
    if (k === 'c' || k === 'C') { NA.g3d.cycleCamera(); return; }
    if (k === 'o' || k === 'O') { M.toggleOperator(); return; }
    if (k === 'b' || k === 'B') { M.toggleBuild(); return; }
    if (k === 'x' || k === 'X') { M.toggleSnap(); return; }
    if (k === 'v' || k === 'V') { M.toggleFullscreen(); return; }
    if (k === 'k' || k === 'K') { M.blackoutToggle(); return; }
    if (k === 't' || k === 'T') { M.tapBPM(); return; }
    if (k === ',') { M.cycleTemplate(-1); return; }
    if (k === '.') { M.cycleTemplate(1); return; }

    /* --- build / fixture terpilih --- */
    const sel = F && F.selected;
    if (k === 'q' || k === 'Q') { if (F) { if (F.ghost) F.rotateGhost(-1); else if (sel) F.rotateSel(-1); } return; }
    if (k === 'e' || k === 'E') {
      if (F && F.ghost) { F.rotateGhost(1); return; }
      if (sel) { F.rotateSel(1); return; }
      /* interaksi: dekat meja operator → buka panel */
      if (NA.g3dChar.distanceTo(7.6, -8.6) < 2.6) M.openOperator();
      return;
    }
    if (k === 'r' || k === 'R') { if (F && sel) F.liftSel(+0.35); return; }
    if (k === 'f' || k === 'F') { if (F && sel) F.liftSel(-0.35); return; }
    if (k === 'PageUp') { if (F && sel) F.liftSel(+0.35); return; }
    if (k === 'PageDown') { if (F && sel) F.liftSel(-0.35); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (sel) { e.preventDefault(); F.removeSel(); }
      return;
    }
    if ((k === 'd' || k === 'D') && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (sel) F.duplicateSel();
      return;
    }
  },

  /* ================= POINTER ================= */
  onDown(e) {
    if (!NA.g3d.started) return;
    const sh = NA.g3d.shell;
    /* pointer di atas elemen UI (tombol, panel) → biarkan DOM yang urus */
    if (e.target !== NA.g3d.canvas) return;
    e.preventDefault();
    NA.audio && NA.audio.ensureRun && NA.audio.ensureRun();
    const rect = sh.getBoundingClientRect();
    const lx = e.clientX - rect.left, ly = e.clientY - rect.top;
    const M = NA.g3dMain, F = NA.g3dFixtures;

    /* klik/tap pada UI overlay (tombol) tak sampai sini (stopPropagation di tombol) */
    if (e.pointerType === 'touch') {
      /* zona kiri-bawah = joystick */
      if (lx < rect.width * 0.46 && ly > rect.height * 0.42) {
        this.joy.active = true; this.joy.id = e.pointerId;
        this.joy.ox = lx; this.joy.oy = ly; this.joy.dx = 0; this.joy.dy = 0; this.joy.mag = 0;
        this.updateJoyUI();
        return;
      }
      /* dua jari kanan → kamera */
      this.camPtr.id = e.pointerId; this.camPtr.x = lx; this.camPtr.y = ly;
      this.handleTap(lx, ly, e.pointerType);
      return;
    }

    /* mouse: kalau kena fixture → pilih & geser (boleh di mode BANGUN
       MAUPUN JALAN — v3.4: objek yang sudah ditaruh tetap bisa diubah
       posisinya tanpa harus masuk mode bangun lagi) */
    const fx = F && F.pickFixture(lx, ly);
    if (fx) {
      F.select(fx);
      if (M.mode === 'play') M.showSelInfo();
      const p = this.groundPoint(lx, ly);
      if (p) this.dragFx = {
        fixture: fx,
        offX: fx.x - p.x, offZ: fx.z - p.z,
        offY: fx.y - NA.g3dWorld.platformAt(fx.x, fx.z)
      };
      return;
    }
    /* klik kiri tanpa fixture: taruh ghost / tutup pilihan */
    if (M.mode === 'build' && F && F.ghost) {
      if (e.button === 0 && !this.isCoarse) { F.moveGhost(lx, ly); F.placeGhost(); return; }
    }

    /* selain itu: orbit kamera */
    this.camPtr.id = e.pointerId; this.camPtr.x = lx; this.camPtr.y = ly;
    if (M.mode === 'build' && F && F.selected && !fx) F.deselect();
  },

  onMove(e) {
    if (!NA.g3d.started) return;
    const sh = NA.g3d.shell;
    const rect = sh.getBoundingClientRect();
    const lx = e.clientX - rect.left, ly = e.clientY - rect.top;

    /* joystick */
    if (this.joy.active && e.pointerId === this.joy.id) {
      let dx = lx - this.joy.ox, dy = ly - this.joy.oy;
      const max = 52;
      const d = Math.hypot(dx, dy);
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      this.joy.dx = dx / max; this.joy.dy = dy / max;
      this.joy.mag = Math.min(1, d / max);
      this.updateJoyUI();
      return;
    }
    /* geser fixture */
    if (this.dragFx) {
      const p = this.groundPoint(lx, ly);
      if (p) NA.g3dFixtures.dragFixture(this.dragFx, p);
      return;
    }
    /* ghost ikut kursor */
    if (NA.g3dMain.mode === 'build' && NA.g3dFixtures && NA.g3dFixtures.ghost && e.pointerType !== 'touch') {
      NA.g3dFixtures.moveGhost(lx, ly);
      return;
    }
    /* kamera orbit */
    if (this.camPtr.id === e.pointerId) {
      const dx = lx - this.camPtr.x, dy = ly - this.camPtr.y;
      this.camPtr.x = lx; this.camPtr.y = ly;
      NA.g3d.cam.yaw -= dx * 0.0052;
      NA.g3d.cam.pitch = Math.max(0.06, Math.min(1.2, NA.g3d.cam.pitch + dy * 0.004));
    }
  },

  onUp(e) {
    if (this.joy.active && e.pointerId === this.joy.id) {
      this.joy.active = false; this.joy.id = null;
      this.joy.dx = 0; this.joy.dy = 0; this.joy.mag = 0;
      this.updateJoyUI();
      return;
    }
    if (this.dragFx) { this.dragFx = null; NA.g3dFixtures.afterDrag(); return; }
    if (this.camPtr.id === e.pointerId) this.camPtr.id = null;
  },

  /* tap layar sentuh: pilih fixture / taruh ghost */
  handleTap(lx, ly) {
    const F = NA.g3dFixtures, M = NA.g3dMain;
    const now = performance.now();
    const fx = F && F.pickFixture(lx, ly);
    if (fx) {
      F.select(fx);
      if (M.mode === 'play') M.showSelInfo();
      return;
    }
    const p = this.groundPoint(lx, ly);
    if (M.mode === 'build' && F) {
      if (F.ghost) { F.moveGhostTo(p); return; } /* sentuh = pindahkan ghost; tombol TARUH utk konfirmasi */
      if (F.selected) F.deselect();
    }
    this.lastTap = now;
  },

  updateJoyUI() {
    if (!this.knobEl) return;
    const j = this.joy;
    this.knobEl.style.transform = `translate(calc(-50% + ${j.dx * 38}px), calc(-50% + ${j.dy * 38}px))`;
  },

  /* ---------- raycast ---------- */
  raycaster: null,
  ndcRay(lx, ly) {
    const T = this.T;
    const rect = NA.g3d.shell.getBoundingClientRect();
    const ndc = new T.Vector2((lx / rect.width) * 2 - 1, -(ly / rect.height) * 2 + 1);
    if (!this.raycaster) this.raycaster = new T.Raycaster();
    this.raycaster.setFromCamera(ndc, NA.g3d.camera);
    return this.raycaster;
  },

  groundPoint(lx, ly) {
    const ray = this.ndcRay(lx, ly);
    const targets = (NA.g3dWorld && NA.g3dWorld.pickables) || [];
    const hits = ray.intersectObjects(targets, false);
    if (hits.length) return hits[0].point;
    /* fallback: bidang y=0 */
    const p = new this.T.Vector3();
    return ray.ray.intersectPlane(new this.T.Plane(new this.T.Vector3(0, 1, 0), 0), p) ? p : null;
  },

  /* ================= PER FRAME ================= */
  tick() {
    /* arah gerak dari keyboard */
    const k = this.keys;
    let ix = 0, iy = 0, run = false;
    if (k['w'] || k['arrowup']) iy += 1;
    if (k['s'] || k['arrowdown']) iy -= 1;
    if (k['a'] || k['arrowleft']) ix -= 1;
    if (k['d'] || k['arrowright']) ix += 1;
    run = !!(k['shift']);

    /* joystick menimpa keyboard */
    let jx = 0, jy = 0;
    if (this.joy.active && this.joy.mag > 0.14) {
      jx = this.joy.dx; jy = -this.joy.dy;
    }

    /* gabungkan input (kanan=+x, maju=+z lokal), clamp panjang ≤ 1 */
    let ux = ix + jx, uz = iy + jy;
    const len = Math.hypot(ux, uz);
    if (len > 1) { ux /= len; uz /= len; }

    /* konversi ke arah dunia relatif kamera */
    let mx = 0, mz = 0;
    if (len > 0.02) {
      const yaw = NA.g3d.cam.yaw;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);   /* maju */
      const rx = -fz, rz = fx;                           /* kanan */
      mx = fx * uz + rx * ux;
      mz = fz * uz + rz * ux;
    }
    const runNow = run || !!this.runToggle;
    NA.g3dChar.applyMove(mx, mz, runNow, this.jumpReq);
    this.jumpReq = false;
  }
};
