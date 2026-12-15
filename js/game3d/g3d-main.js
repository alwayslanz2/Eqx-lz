/* ============================================================
   NindyAudio PRO v3.3 — g3d-main.js
   Perekat GAME 3D: start/stop, mode JALAN & BANGUN, HUD,
   katalog build, rig preset (PANGGUNG HOREG / GERBANG 12 SUB /
   K5 MAXMINI), simpan-muat layout, help shortcut, TAP BPM,
   integrasi audio engine workstation.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dMain = {
  mode: 'play',           /* 'play' | 'build' */
  simBPM: 128,
  _taps: [],
  _tipTimer: null,
  _lastBPMtxt: '',
  cat: 'light',

  /* ================= START ================= */
  start(rig) {
    if (NA.g3d.started) return;
    if (!NA.g3d.init('g3d-canvas')) return;
    NA.g3dWorld.build();
    NA.g3d.buildSky();
    NA.g3dFixtures.init();
    NA.g3dChar.build(0, 13);
    NA.g3dInput.init();
    NA.g3dOperator.init();

    NA.g3d.started = true;

    /* muat program tersimpan */
    const pk = NA.store.get('g3d_program', null);
    if (pk && NA.g3dPrograms.list[pk]) NA.g3dPrograms.key = pk;

    /* muat master lalu sinkronkan slider panel operator dengannya */
    try {
      const m = JSON.parse(NA.store.get('g3d_master_v33', 'null'));
      if (m) Object.assign(NA.g3dFixtures.master, m);
    } catch (e) { /* abaikan */ }
    if (NA.g3dOperator.syncMasterUI) NA.g3dOperator.syncMasterUI();

    /* layout tersimpan / rig */
    if (rig) this.loadRig(rig, true);
    else {
      const saved = NA.store.get('g3d_layout_v33', null);
      if (saved) {
        NA.g3dFixtures.restore(saved);
        NA.toast('Layout tersimpan dimuat');
      } else this.loadRig('horeg', true);
    }

    document.getElementById('g3d-start').style.display = 'none';
    /* game aktif kalau tab-nya sedang tampil */
    NA.g3d.active = document.getElementById('tab-game').classList.contains('active');
    if (NA.g3d.active) NA.g3d.resize();
    this.tip('Selamat datang di DESA MERIAH! ' + (NA.g3dInput.isCoarse ? 'Gunakan joystick kiri untuk jalan.' : 'Jalan pakai WASD, tekan H untuk bantuan.'), 5200);
    this.updateModeChip();
    this.buildCatalog();
    this.buildHelp();
  },

  /* simpan master (dipanggil dari panel operator) */
  saveMaster() {
    try { NA.store.set('g3d_master_v33', JSON.stringify(NA.g3dFixtures.master)); } catch (e) { }
  },

  /* ================= TAB AKTIF ================= */
  setActive(on) {
    NA.g3d.active = !!on && NA.g3d.started;
    if (on && NA.g3d.started) NA.g3d.resize();
  },

  /* ================= UI (dipasang sekali saat halaman siap) ================= */
  initUI() {
    document.getElementById('g3d-btn-help').addEventListener('click', () => this.toggleHelp());
    document.getElementById('g3d-btn-cam').addEventListener('click', () => NA.g3d.cycleCamera());
    document.getElementById('g3d-btn-qual').addEventListener('click', () => NA.g3d.applyQuality((NA.g3d.quality + 1) % 3));

    /* tombol aksi (fab) — desktop & mobile */
    const fab = id => document.getElementById(id);
    fab('g3d-fab-jump').addEventListener('click', () => { NA.g3dInput.jumpReq = true; });
    fab('g3d-fab-run').addEventListener('click', () => {
      NA.g3dInput.runToggle = !NA.g3dInput.runToggle;
      fab('g3d-fab-run').classList.toggle('active', NA.g3dInput.runToggle);
    });
    fab('g3d-fab-build').addEventListener('click', () => this.toggleBuild());
    fab('g3d-fab-op').addEventListener('click', () => this.toggleOperator());

    /* splash */
    document.getElementById('g3d-go').addEventListener('click', () => {
      NA.audio && NA.audio.ensureRun && NA.audio.ensureRun();
      this.start();
    });
    document.getElementById('g3d-bb-close').addEventListener('click', () => this.toggleBuild());

    /* tombol status build (ghost) — v3.4: NAIK+/TURUN benar-benar
       mengangkat ghost (dulu tidak berefek) */
    document.getElementById('g3d-bs-place').addEventListener('click', () => NA.g3dFixtures.placeGhost());
    document.getElementById('g3d-bs-cancel').addEventListener('click', () => this.esc());
    document.getElementById('g3d-bs-rl').addEventListener('click', () => NA.g3dFixtures.rotateGhost(-1));
    document.getElementById('g3d-bs-rr').addEventListener('click', () => NA.g3dFixtures.rotateGhost(1));
    document.getElementById('g3d-bs-up').addEventListener('click', () => NA.g3dFixtures.liftGhost(0.35));
    document.getElementById('g3d-bs-dn').addEventListener('click', () => NA.g3dFixtures.liftGhost(-0.35));

    /* layar penuh (V) */
    document.getElementById('g3d-btn-fs').addEventListener('click', () => this.toggleFullscreen());
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(ev =>
      document.addEventListener(ev, () => this.onFsChange()));
  },

  updateModeChip() {
    const el = document.getElementById('g3d-mode-chip');
    if (!el) return;
    el.innerHTML = `<span class="led"></span>MODE: ${this.mode === 'build' ? 'BANGUN' : 'JALAN'}`;
    document.getElementById('g3d-fab-build').classList.toggle('active', this.mode === 'build');
    const bb = document.getElementById('g3d-buildbar');
    bb.hidden = this.mode !== 'build';
    /* v3.4: keluar mode BANGUN → bar TARUH/BATAL juga hilang */
    const bs = document.getElementById('g3d-buildstatus');
    if (bs) bs.hidden = this.mode !== 'build';
  },

  tip(msg, ms) {
    const el = document.getElementById('g3d-tip');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._tipTimer);
    this._tipTimer = setTimeout(() => el.classList.remove('show'), ms || 2600);
  },

  /* per-frame HUD ringan */
  tickHUD() {
    const c = NA.g3d.ctx;
    const txt = (c.sim ? 'SIM ' : 'LIVE ') + Math.round(c.bpm) + ' BPM';
    if (txt !== this._lastBPMtxt) {
      this._lastBPMtxt = txt;
      document.getElementById('g3d-bpm').textContent = txt;
      const tpl = document.getElementById('g3d-tpl-chip');
      const p = NA.g3dPrograms.list[NA.g3dPrograms.key];
      tpl.textContent = p ? p.name : 'MANUAL';
    }
  },

  /* ================= MODE BANGUN ================= */
  toggleBuild() {
    this.mode = this.mode === 'build' ? 'play' : 'build';
    if (this.mode !== 'build') NA.g3dFixtures.cancelGhost();
    this.updateModeChip();
    if (this.mode === 'build') this.tip('Pilih alat di katalog bawah, klik tanah untuk menaruh. Geser objek = pindah, Q/E putar.', 4200);
    else NA.g3dFixtures.deselect();
  },

  /* ================= LAYAR PENUH (V) ================= */
  isFs() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  },
  toggleFullscreen() {
    const el = document.getElementById('game-shell');
    if (!el) return;
    try {
      if (!this.isFs()) {
        const p = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen && el.webkitRequestFullscreen());
        if (p && p.catch) p.catch(() => NA.toast('Layar penuh ditolak browser', 'err'));
      } else {
        const p = document.exitFullscreen ? document.exitFullscreen() : (document.webkitExitFullscreen && document.webkitExitFullscreen());
        if (p && p.catch) p.catch(() => { });
      }
    } catch (e) { NA.toast('Layar penuh tidak didukung browser ini', 'err'); }
  },
  onFsChange() {
    const on = this.isFs();
    const btn = document.getElementById('g3d-btn-fs');
    if (btn) {
      btn.textContent = on ? 'KELUAR LAYAR' : 'LAYAR PENUH';
      btn.classList.toggle('accent', on);
    }
    if (NA.g3d && NA.g3d.resize) NA.g3d.resize();
    NA.toast(on ? 'Layar penuh aktif — tekan V untuk keluar' : 'Kembali ke jendela biasa');
  },

  toggleSnap() {
    NA.g3dFixtures.snap = !NA.g3dFixtures.snap;
    this.tip('Snap grid 0.5 m: ' + (NA.g3dFixtures.snap ? 'AKTIF' : 'MATI'));
  },

  /* ================= KATALOG ================= */
  buildCatalog() {
    const tabs = document.getElementById('g3d-buildtabs');
    tabs.querySelectorAll('.g3d-cattab').forEach(b => {
      b.addEventListener('click', () => {
        this.cat = b.dataset.cat;
        tabs.querySelectorAll('.g3d-cattab').forEach(x => x.classList.toggle('active', x === b));
        this.fillCatalog();
      });
    });
    this.fillCatalog();
    /* warna jaket */
    const host = document.getElementById('g3d-jacket');
    ['#6C63FF', '#00D9FF', '#3DDC84', '#FFB300', '#FF4D94', '#FF6D00'].forEach(c => {
      const b = document.createElement('button');
      b.className = 'g3d-swatch';
      b.style.background = c;
      b.title = 'Warna jaket karakter';
      b.addEventListener('click', () => { NA.g3dChar.setJacket(c); NA.toast('Jaket diganti'); });
      host.appendChild(b);
    });
  },

  fillCatalog() {
    const grid = document.getElementById('g3d-catgrid');
    grid.innerHTML = '';
    Object.entries(NA.g3dFixtures.CATALOG).filter(([, d]) => d.cat === this.cat).forEach(([key, d]) => {
      const b = document.createElement('button');
      b.className = 'g3d-cat-item';
      b.innerHTML = `<span class="ci-name">${d.name}</span><span class="ci-desc">${d.desc}</span>`;
      b.addEventListener('click', () => {
        NA.g3dFixtures.startGhost(key);
        this.showBuildStatus();
        this.tip(d.name + ' — arahkan ke tanah lalu TARUH' + (NA.g3dInput.isCoarse ? ' (klik TARUH)' : ' (klik kiri)'));
      });
      grid.appendChild(b);
    });
  },

  showBuildStatus() {
    const el = document.getElementById('g3d-buildstatus');
    /* hanya tampil saat ada ghost DAN masih di mode BANGUN — begitu
       beam/box sudah ditaruh (ghost habis) bar TARUH/BATAL lenyap */
    el.hidden = !NA.g3dFixtures.ghost || this.mode !== 'build';
  },

  /* ================= PANEL OPERATOR ================= */
  toggleOperator() { NA.g3dOperator.toggle(); },
  openOperator() {
    NA.g3dOperator.open();
    this.tip('Panel operator terbuka — atur DMX atau template gerakan');
  },
  closeOperator() { NA.g3dOperator.close(); },

  /* ================= INFO FIXTURE TERPILIH ================= */
  showSelInfo() {
    const fx = NA.g3dFixtures.selected;
    if (!fx) return;
    const el = document.getElementById('g3d-selinfo');
    if (!el) return;
    el.hidden = false;
    el.querySelector('.si-name').textContent = fx.def.name + ' · #' + fx.id;
    el.querySelector('.si-sub').textContent = fx.def.desc;
    const opBtn = document.getElementById('si-op');
    if (opBtn) {
      opBtn.textContent = NA.g3dOperator.isOpen() ? 'TUTUP OPERATOR (O)' : 'BUKA OPERATOR (O)';
      opBtn.onclick = () => this.toggleOperator();
    }
    const bind = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = fn; };
    bind('si-close', () => NA.g3dFixtures.deselect());
    bind('si-rl', () => NA.g3dFixtures.rotateSel(-1));
    bind('si-rr', () => NA.g3dFixtures.rotateSel(1));
    bind('si-up', () => NA.g3dFixtures.liftSel(0.35));
    bind('si-dn', () => NA.g3dFixtures.liftSel(-0.35));
    bind('si-dup', () => NA.g3dFixtures.duplicateSel());
    bind('si-del', () => NA.g3dFixtures.removeSel());
  },
  hideSelInfo() {
    document.getElementById('g3d-selinfo').hidden = true;
  },

  /* ================= BLACKOUT / TAP / TEMPLATE ================= */
  blackoutToggle() {
    const m = NA.g3dFixtures.master;
    m.blackout = !m.blackout;
    this.saveMaster();
    this.tip(m.blackout ? 'BLACKOUT — semua gelap' : 'Lampu menyala kembali');
    const btn = document.getElementById('g3d-m-blackout');
    if (btn) btn.classList.toggle('accent', m.blackout);
  },

  tapBPM() {
    const now = performance.now();
    this._taps = this._taps.filter(t => now - t < 2400);
    this._taps.push(now);
    if (this._taps.length >= 2) {
      const iv = [];
      for (let i = 1; i < this._taps.length; i++) iv.push(this._taps[i] - this._taps[i - 1]);
      const avg = iv.reduce((a, b) => a + b, 0) / iv.length;
      this.simBPM = Math.max(60, Math.min(200, Math.round(60000 / avg)));
    }
    this.tip('TAP — simulasi ' + this.simBPM + ' BPM');
  },

  cycleTemplate(dir) {
    const keys = Object.keys(NA.g3dPrograms.list);
    let i = keys.indexOf(NA.g3dPrograms.key);
    i = (i + dir + keys.length) % keys.length;
    NA.g3dPrograms.set(keys[i]);
    NA.g3dOperator.setTemplate(keys[i]);
    this._lastBPMtxt = '';
  },

  /* ================= ESC ================= */
  esc() {
    const F = NA.g3dFixtures;
    const h = document.getElementById('g3d-help');
    if (h && !h.hidden) { this.closeHelp(); return; }
    if (F.ghost) { F.cancelGhost(); this.showBuildStatus(); return; }
    if (NA.g3dOperator.isOpen()) { this.closeOperator(); return; }
    if (F.selected) { F.deselect(); return; }
    if (this.mode === 'build') this.toggleBuild();
  },

  /* ================= HELP ================= */
  toggleHelp() {
    const h = document.getElementById('g3d-help');
    h.hidden = !h.hidden;
  },

  closeHelp() {
    document.getElementById('g3d-help').hidden = true;
  },

  buildHelp() {
    const h = document.getElementById('g3d-help');
    /* klik area gelap di luar kartu = tutup */
    h.onclick = e => { if (e.target === h) this.closeHelp(); };
    h.innerHTML = `
      <div class="g3d-help-card">
        <button class="g3d-help-close" id="g3d-help-close" title="Tutup (Esc)">✕</button>
        <h3>GAME 3D — HOREG VILLAGE</h3>
        <p style="font-size:12px;color:#9aa6c6;margin:2px 0 0">Karakter operator sound di perayaan desa. Atur panggung, taruh beam &amp; box sound, dan mainkan lighting-nya!</p>
        <h4>KARAKTER — PC / WINDOWS</h4>
        <div class="g3d-kbd-grid">
          <div class="g3d-kbd-row"><kbd>W A S D</kbd><span>jalan (atau panah)</span></div>
          <div class="g3d-kbd-row"><kbd>Shift</kbd><span>lari</span></div>
          <div class="g3d-kbd-row"><kbd>Spasi</kbd><span>lompat</span></div>
          <div class="g3d-kbd-row"><kbd>Drag mouse</kbd><span>putar kamera</span></div>
          <div class="g3d-kbd-row"><kbd>Scroll</kbd><span>zoom kamera</span></div>
          <div class="g3d-kbd-row"><kbd>C</kbd><span>ganti kamera (dekat → drone)</span></div>
          <div class="g3d-kbd-row"><kbd>V</kbd><span>layar penuh ON/OFF</span></div>
        </div>
        <h4>LIGHTING &amp; BANGUN</h4>
        <div class="g3d-kbd-grid">
          <div class="g3d-kbd-row"><kbd>B</kbd><span>mode BANGUN (taruh / geser alat)</span></div>
          <div class="g3d-kbd-row"><kbd>O</kbd><span>panel operator (dekat meja: E)</span></div>
          <div class="g3d-kbd-row"><kbd>K</kbd><span>blackout</span></div>
          <div class="g3d-kbd-row"><kbd>, / .</kbd><span>template sebelum / berikut</span></div>
          <div class="g3d-kbd-row"><kbd>T</kbd><span>TAP BPM (tempo manual)</span></div>
          <div class="g3d-kbd-row"><kbd>X</kbd><span>snap grid 0.5 m</span></div>
          <div class="g3d-kbd-row"><kbd>Q / E</kbd><span>putar fixture / ghost</span></div>
          <div class="g3d-kbd-row"><kbd>R / F</kbd><span>naik / turun fixture (tumpuk)</span></div>
          <div class="g3d-kbd-row"><kbd>PgUp / PgDn</kbd><span>naik / turun (alternatif)</span></div>
          <div class="g3d-kbd-row"><kbd>Ctrl+D</kbd><span>duplikat fixture</span></div>
          <div class="g3d-kbd-row"><kbd>Delete</kbd><span>hapus fixture</span></div>
          <div class="g3d-kbd-row"><kbd>← → ↑ ↓</kbd><span>PAN/TILT fixture (mixer DMX)</span></div>
        </div>
        <h4>SENTUH / HP</h4>
        <div class="g3d-kbd-grid">
          <div class="g3d-kbd-row"><kbd>Joystick kiri</kbd><span>gerak karakter</span></div>
          <div class="g3d-kbd-row"><kbd>Usap kanan</kbd><span>putar kamera</span></div>
          <div class="g3d-kbd-row"><kbd>LOMPAT / LARI</kbd><span>tombol kanan bawah</span></div>
          <div class="g3d-kbd-row"><kbd>BANGUN / OP</kbd><span>akses katalog &amp; operator</span></div>
          <div class="g3d-kbd-row"><kbd>Ketuk tanah</kbd><span>pindahkan ghost alat</span></div>
        </div>
        <h4>TIPS</h4>
        <p style="font-size:11.5px;color:#9aa6c6;line-height:1.6;margin:0">
          • Putar musik di SOURCE PLAYER (atas) — lighting otomatis ikut musik (LIVE). Tanpa musik jalan mode SIM.<br>
          • TEMPLATE hanya mengatur <b>gerakan</b> (pan/tilt/dinamika cahaya). Warna, STROBO, dan panjang/lebar beam selalu <b>pilihanmu sendiri</b> lewat MIXER DMX — tetap berlaku saat template jalan.<br>
          • Rig preset lengkap ada di panel operator bagian RIG (PANGGUNG HOREG, ONTRAN KARNAVAL, K5 MAXMINI).<br>
          • Layout otomatis tersimpan di browser.
        </p>
        <div style="text-align:center;margin-top:14px"><button class="g3d-obtn" id="g3d-help-close2" style="min-width:170px">TUTUP (Esc)</button></div>
      </div>`;
    document.getElementById('g3d-help-close').addEventListener('click', () => this.closeHelp());
    document.getElementById('g3d-help-close2').addEventListener('click', () => this.closeHelp());
  },

  /* ================= RIG PRESET ================= */
  loadRig(key, silent) {
    const F = NA.g3dFixtures;
    F.clearAll(true);
    const add = (k, x, z, y, rot, props) => F.add(k, x, z, y, rot, props, true);
    const SUBH = 1.62;   /* tinggi box SUB CLA v3.3 */
    const TOPH = 1.36;   /* tinggi box TOP SOUND */

    /* helper: dinding sub 3 sisi ala render mentahan "konsep 12 sub"
       — 2 kolom tengah tegak + 2 kolom samping dimiringkan keluar ±32° */
    const subWall = (zMid, zFlank) => {
      [-2.9, 2.9].forEach(x => { for (let s = 0; s < 3; s++) add('subcla', x, zMid, s * SUBH, 0); });
      [[-7.3, 0.56], [7.3, -0.56]].forEach(([x, r]) => {
        for (let s = 0; s < 3; s++) add('subcla', x, zFlank, s * SUBH, r);
      });
    };
    /* helper: blok TOP SOUND 3 tumpuk menggantung di truss (mentahan) */
    const topBlocks = (xB, zB) => {
      [-xB, xB].forEach(x => {
        for (let s = 0; s < 3; s++) add('tops', x, zB, 6.16 - s * TOPH, x > 0 ? -0.1 : 0.1);
      });
    };
    /* helper: TOP SOUND di sisi menara line-array */
    const topTowers = () => {
      [[-11.8, 0.35], [11.8, -0.35]].forEach(([x, r]) => {
        add('tops', x, -16, 4.7, r);
        add('tops', x, -16, 4.7 + TOPH, r);
      });
    };

    if (key === 'horeg') {
      /* ---- RIG PANGGUNG HOREG — struktur gerbang sesuai MENTAHAN:
         dinding sub 3 sisi (12 sub) + top sound menara + ring mandala
         pusat + 14 beam (8 truss + 6 darat) ala VT 14 beam ---- */
      subWall(-10.5, -9.7);
      add('subparatel', -11.1, -9.4, 0, 0.5);
      add('subparatel', 11.1, -9.4, 0, -0.5);
      topBlocks(7.6, -12.9);
      topTowers();
      /* 8 beam truss depan — keluarga putih-cyan (palet VT 14 beam) */
      for (let i = 0; i < 8; i++) add('beam', -8.4 + i * 2.4, -12.2, 7.38, 0, { tilt: 58, color: ['#FFFFFF', '#40E5FF', '#7FDBFF'][i % 3] });
      /* 4 beam truss belakang — aksen hangat */
      for (let i = 0; i < 4; i++) add('beam', -4.2 + i * 2.8, -19.8, 7.38, 0, { tilt: 66, color: '#FFD23E' });
      /* 6 beam darat mengapit jalur tengah (3 kiri 3 kanan — VT 14 beam) */
      [-5.2, -9.4, -13, 5.2, 9.4, 13].forEach(x => add('beam', x, -8.4, 0, 0, { tilt: 50, color: '#00E5FF' }));
      /* ring mandala pusat panggung (mentahan "semua lighting") */
      add('ringhoreg', 0, -19.7, 4.4, 0, { color: '#40E5FF' });
      /* pargoy baris depan panggung */
      for (let i = 0; i < 8; i++) add('pargoy', -7 + i * 2, -11.35, 1.3, 0, { tilt: 62, color: ['#FF1744', '#FFC107', '#64DD17', '#00E5FF'][i % 4] });
      /* martin strobe: 2 truss + 2 darat (VT 14 beam) */
      [-3.2, 3.2].forEach(x => add('martin', x, -12.4, 7.38, 0, { tilt: 52, strobe: 0 }));
      [-2.9, 2.9].forEach(x => add('martin', x, -9.3, 0, 0, { tilt: 44, strobe: 0 }));
      /* stik panggung */
      [-8.6, -7.7, 7.7, 8.6].forEach((x, i) => add('stik', x, -14.5 - (i % 2) * 2.2, 1.3, 0, { color: i < 2 ? '#3DDC84' : '#FF4081' }));
      /* liner + prism + par led (gantung truss belakang) */
      add('liner', 0, -19.8, 7.38, 0, { tilt: 54, color: '#3DDCFF' });
      add('prism', -8.4, -19.8, 7.38, 0, { tilt: 48 });
      add('parled', 8.4, -19.8, 7.38, 0, { tilt: 68, color: '#FF5252' });
      /* tasso dekat menara */
      [-10.4, 10.4].forEach(x => add('tasso', x, -13.2, 0, 0));
      /* vidiotron belakang panggung */
      add('vidiotron', -3.4, -20.1, 1.3, 0);
      add('vidiotron', 3.4, -20.1, 1.3, 0);
    } else if (key === 'ontran') {
      /* ---- RIG GERBANG 12 SUB — render mentahan "konsep 12 sub full
         lighting": dinding sub 3 sisi, top sound blok & menara, ring
         mandala pusat gerbang, 12 beam, strobo, tasso, vidiotron ---- */
      subWall(-10.5, -9.7);
      add('subparatel', -11.1, -9.4, 0, 0.5);
      add('subparatel', 11.1, -9.4, 0, -0.5);
      topBlocks(7.6, -12.9);
      topTowers();
      /* ring mandala di pusat gerbang (fokus utama mentahan) */
      add('ringhoreg', 0, -12.5, 4.4, 0, { color: '#40E5FF' });
      /* 12 beam: 8 truss depan + 4 darat */
      for (let i = 0; i < 8; i++) add('beam', -8.4 + i * 2.4, -12.2, 7.38, 0, { tilt: 58, color: ['#FFFFFF', '#40E5FF', '#7FDBFF'][i % 3] });
      [-6.4, -11.2, 6.4, 11.2].forEach(x => add('beam', x, -8.6, 0, 0, { tilt: 50, color: '#00E5FF' }));
      /* 6 martin: 4 truss + 2 darat */
      [-7.6, -2.6, 2.6, 7.6].forEach(x => add('martin', x, -12.45, 7.38, 0, { tilt: 52, strobe: 0 }));
      [-3.0, 3.0].forEach(x => add('martin', x, -9.3, 0, 0, { tilt: 44, strobe: 0 }));
      /* 8 stik: 4 per sisi */
      for (let i = 0; i < 4; i++) {
        add('stik', -13.5 - i * 1.6, -5.6 + i * 1.4, 0, 0, { color: '#3DDC84' });
        add('stik', 13.5 + i * 1.6, -5.6 + i * 1.4, 0, 0, { color: '#3DDCFF' });
      }
      /* 4 tasso: 2 per sisi */
      [[-10.6, 0], [10.6, 0]].forEach(([x]) => {
        add('tasso', x, -13.4, 0, 0);
        add('tasso', x * 1.16, -11.2, 0, 0);
      });
      /* 3 vidiotron belakang panggung */
      add('vidiotron', 0, -20.0, 1.3, 0);
      add('vidiotron', -5.2, -20.0, 1.3, 0);
      add('vidiotron', 5.2, -20.0, 1.3, 0);
      /* 2 par led sisi luar */
      add('parled', -14.5, -9.5, 0, 0, { tilt: 68, color: '#FF5252' });
      add('parled', 14.5, -9.5, 0, 0, { tilt: 68, color: '#FF5252' });
    } else if (key === 'k5') {
      /* ---- rig VT K5 MAXMINI BETAVO: mini line array ---- */
      [-6.5, -3.2, 3.2, 6.5].forEach(x => add('linearray', x, -15, 0, 0));
      [-4.9, -1.6, 1.6, 4.9].forEach(x => add('subcla', x, -10.5, 0, 0));
      [-8.2, 8.2].forEach(x => add('tasso', x, -12.6, 0, 0));
      for (let i = 0; i < 6; i++) add('beam', -5 + i * 2, -9.6, 1.62, 0, { tilt: 48, color: '#8C9EFF' });
      [-6.5, 0, 6.5].forEach(x => add('martin', x, -8.4, 0, 0, { tilt: 52, strobe: 0 }));
      [-7.8, 7.8].forEach((x, i) => add('stik', x, -12.4, 0, 0, { color: i ? '#FF4081' : '#3DDC84' }));
      add('vidiotron', 0, -18.6, 0, 0);
      add('pargoy', -4, -8.9, 0, 0, { tilt: 62, color: '#FFC107' });
      add('pargoy', 4, -8.9, 0, 0, { tilt: 62, color: '#FFC107' });
    }

    F.save();
    if (!silent) {
      const names = { horeg: 'RIG PANGGUNG HOREG', ontran: 'RIG GERBANG 12 SUB (mentahan full lighting)', k5: 'RIG K5 MAXMINI BETAVO', clear: 'RIG KOSONG' };
      NA.toast(names[key] || key);
    }
  }
};

/* pasang UI game begitu DOM siap (sebelum game start) */
document.addEventListener("DOMContentLoaded", () => NA.g3dMain.initUI());
