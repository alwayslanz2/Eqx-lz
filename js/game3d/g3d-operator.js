/* ============================================================
   NindyAudio PRO v3.1 — g3d-operator.js
   Panel OPERATOR LIGHTING — 2 mode:
   • MIXER DMX  : fader per-channel ala konsol sungguhan
     (CH01 DIM, CH02 STROBE, CH03-05 RGB, CH06 PAN, CH07 TILT,
      CH08 FOCUS=panjang beam, CH09 ZOOM=lebar beam)
     per-fixture atau ALL.
   • TEMPLATE   : khusus GERAKAN (pan/tilt/dinamika dim).
     Warna, strobo, panjang & lebar beam tetap milik player —
     diatur dari fader DMX atau seksi cepat di pane template.
   Master: dimmer, speed, sens, blackout, TAP BPM. Vidiotron, RIG.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dOperator = {
  el: null,
  mode: 'tpl',            /* 'dmx' | 'tpl' */
  selKey: 'all',          /* 'all' | fixture id */
  _supp: false,

  init() {
    this.el = document.getElementById('g3d-opdrawer');
    this.build();
    this.setMode(this.mode, true);
  },

  build() {
    const el = this.el;
    el.innerHTML = `
      <div class="g3d-op-head">
        <div class="g3d-op-title"><span class="led"></span>OPERATOR LIGHTING</div>
        <button class="g3d-icon-btn g3d-op-close" id="g3d-op-close" title="Tutup (Esc)">✕</button>
        <div class="g3d-modes">
          <button class="g3d-mode-btn" data-m="dmx">MIXER DMX<small>fader warna &amp; efek</small></button>
          <button class="g3d-mode-btn" data-m="tpl">TEMPLATE<small>khusus gerakan</small></button>
        </div>
        <div class="g3d-fxchips" id="g3d-fxchips"></div>
        <div class="g3d-note" id="g3d-addr" style="margin:0"></div>
      </div>
      <div class="g3d-op-body">
        <!-- ============ MODE DMX ============ -->
        <div id="g3d-pane-dmx" hidden>
          <div class="g3d-sec">CHANNEL DMX</div>
          <div class="g3d-dmx" id="g3d-dmx-bank"></div>
          <div class="g3d-rgbfaders" id="g3d-rgb-bank"></div>
          <div class="g3d-note">Fader ditulis seperti profil fixture 10-channel. Pilih fixture di daftar atas (atau klik objek saat mode BANGUN), atau ALL untuk semua. Panah ←→ = PAN, ↑↓ = TILT fixture terpilih.</div>
          <div class="g3d-sec">WARNA CEPAT</div>
          <div class="g3d-swatches" id="g3d-dmx-swatches"></div>
          <div class="g3d-colorrow"><label>CUSTOM</label><input type="color" class="g3d-custom-color" id="g3d-dmx-custom" value="#8c9eff"></div>
        </div>
        <!-- ============ MODE TEMPLATE ============ -->
        <div id="g3d-pane-tpl" hidden>
          <div class="g3d-sec">PROGRAM GERAKAN</div>
          <div class="g3d-tpl-grid" id="g3d-tpl-grid"></div>
          <div class="g3d-note">Template di atas HANYA menggerakkan lampu (pan, tilt, buka-tutup). Warna, strobo, panjang &amp; lebar beam adalah pilihanmu — atur di bawah (berlaku ke semua) atau di tab MIXER DMX.</div>
          <div class="g3d-sec">WARNA (SEMUA FIXTURE)</div>
          <div class="g3d-swatches" id="g3d-tpl-swatches"></div>
          <div class="g3d-colorrow"><label>CUSTOM</label><input type="color" class="g3d-custom-color" id="g3d-tpl-custom" value="#ff4d94"></div>
          <div class="g3d-sec">STROBO &amp; BEAM (SEMUA FIXTURE)</div>
          <div class="g3d-hrow"><label>STROBO Hz</label><input type="range" class="g3d-hslider" id="g3d-q-strobe" min="0" max="20" step="0.5" value="0"><span class="val" id="g3d-q-strobe-v">OFF</span></div>
          <div class="g3d-hrow"><label>PANJANG BEAM</label><input type="range" class="g3d-hslider" id="g3d-q-len" min="30" max="150" value="100"><span class="val" id="g3d-q-len-v">1.00×</span></div>
          <div class="g3d-hrow"><label>LEBAR BEAM</label><input type="range" class="g3d-hslider" id="g3d-q-size" min="30" max="150" value="100"><span class="val" id="g3d-q-size-v">1.00×</span></div>
          <div class="g3d-opbtns">
            <button class="g3d-obtn" id="g3d-q-strobeoff">STROBO MATI</button>
            <button class="g3d-obtn" id="g3d-q-random">WARNA RANDOM</button>
          </div>
        </div>
        <!-- ============ MASTER ============ -->
        <div class="g3d-sec">MASTER</div>
        <div class="g3d-hrow"><label>GRAND DIM</label><input type="range" class="g3d-hslider" id="g3d-m-dim" min="0" max="100" value="100"><span class="val" id="g3d-m-dim-v">100%</span></div>
        <div class="g3d-hrow"><label>SPEED GERAK</label><input type="range" class="g3d-hslider" id="g3d-m-spd" min="10" max="300" value="100"><span class="val" id="g3d-m-spd-v">1.00×</span></div>
        <div class="g3d-hrow"><label>SENS AUDIO</label><input type="range" class="g3d-hslider" id="g3d-m-sens" min="50" max="300" value="130"><span class="val" id="g3d-m-sens-v">1.3×</span></div>
        <div class="g3d-hrow"><label>PANJANG GLOBAL</label><input type="range" class="g3d-hslider" id="g3d-m-len" min="40" max="160" value="100"><span class="val" id="g3d-m-len-v">1.00×</span></div>
        <div class="g3d-hrow"><label>KEHALUSAN GERAK</label><input type="range" class="g3d-hslider" id="g3d-m-smooth" min="0" max="100" value="72"><span class="val" id="g3d-m-smooth-v">HALUS</span></div>
        <div class="g3d-hrow"><label>KABUT PANGGUNG (HAZE)</label><input type="range" class="g3d-hslider" id="g3d-m-haze" min="0" max="100" value="68"><span class="val" id="g3d-m-haze-v">68%</span></div>
        <div class="g3d-opbtns">
          <button class="g3d-obtn danger" id="g3d-m-blackout">BLACKOUT (K)</button>
          <button class="g3d-obtn" id="g3d-m-tap">TAP BPM (T)</button>
        </div>
        <div class="g3d-sec">VIDIOTRON</div>
        <div class="g3d-opbtns" id="g3d-vio-modes">
          <button class="g3d-obtn" data-v="spektrum">SPEKTRUM</button>
          <button class="g3d-obtn" data-v="horeg">HOREG!!</button>
          <button class="g3d-obtn" data-v="party">PARTY</button>
        </div>
        <div class="g3d-sec">RIG &amp; SIMPAN</div>
        <div class="g3d-opbtns">
          <button class="g3d-obtn" id="g3d-rig-horeg">RIG PANGGUNG</button>
          <button class="g3d-obtn" id="g3d-rig-ontran">RIG GERBANG 12 SUB</button>
          <button class="g3d-obtn" id="g3d-rig-k5">RIG K5 MINI</button>
          <button class="g3d-obtn danger" id="g3d-rig-clear">KOSONG</button>
        </div>
        <div class="g3d-opbtns" style="margin-top:6px">
          <button class="g3d-obtn" id="g3d-rig-export">EKSPOR RIG (FILE)</button>
          <button class="g3d-obtn" id="g3d-rig-import">IMPOR RIG (FILE)</button>
        </div>
        <input type="file" id="g3d-rig-file" accept=".json,application/json" hidden>
        <div class="g3d-sec">BEAM SENDIRI (SIMPAN)</div>
        <div class="g3d-saverow">
          <input type="text" id="g3d-beam-name" maxlength="26" placeholder="Nama beam buatanmu…" autocomplete="off">
          <button class="g3d-obtn accent" id="g3d-beam-save" style="flex:none">SIMPAN BEAM</button>
        </div>
        <div class="g3d-beamlist" id="g3d-beam-list"></div>
        <div class="g3d-note">SIMPAN BEAM menyimpan fixture yang SEDANG DIPILIH: jenis, warna, panjang/lebar &amp; semua fader DMX-nya. Klik item = terapkan ke fixture terpilih; saat mode BANGUN klik item = siap ditaruh jadi objek baru. Tanda ✕ menghapus item.</div>
      </div>`;

    /* ---------- fader DMX ---------- */
    const bank = el.querySelector('#g3d-dmx-bank');
    const chans = [
      { k: 'dim', l: 'CH01<br>DIM', min: 0, max: 100, def: 100 },
      { k: 'strobe', l: 'CH02<br>STROBE', min: 0, max: 20, def: 0, step: 0.5 },
      { k: 'pan', l: 'CH06<br>PAN', min: -135, max: 135, def: 0 },
      { k: 'tilt', l: 'CH07<br>TILT', min: 0, max: 130, def: 58 }
    ];
    chans.forEach(c => {
      const d = document.createElement('div');
      d.className = 'g3d-dmx-ch';
      d.innerHTML = `<label>${c.l}</label><div class="g3d-fader-wrap"><input type="range" class="g3d-fader" id="g3d-fx-${c.k}" min="${c.min}" max="${c.max}" value="${c.def}" step="${c.step || 1}"></div><span class="val" id="g3d-fx-${c.k}-v"></span>`;
      bank.appendChild(d);
    });
    const rgbBank = el.querySelector('#g3d-rgb-bank');
    [['r', 'CH03<br>RED', '#ff4d4d'], ['g', 'CH04<br>GREEN', '#3ddc84'], ['b', 'CH05<br>BLUE', '#4d8cff']].forEach(([k, l, c]) => {
      const d = document.createElement('div');
      d.className = 'g3d-dmx-ch';
      d.style.color = c;
      d.innerHTML = `<label>${l}</label><div class="g3d-fader-wrap"><input type="range" class="g3d-fader rgb" id="g3d-fx-${k}" min="0" max="100" value="100" style="accent-color:${c}"></div><span class="val" id="g3d-fx-${k}-v"></span>`;
      rgbBank.appendChild(d);
    });
    const moreBank = document.createElement('div');
    moreBank.className = 'g3d-dmx';
    moreBank.style.marginTop = '4px';
    [['focus', 'CH08<br>FOCUS · PANJANG', 30, 150, 100], ['zoom', 'CH09<br>ZOOM · LEBAR', 30, 150, 100]].forEach(([k, l, mn, mx, def]) => {
      const d = document.createElement('div');
      d.className = 'g3d-dmx-ch';
      d.innerHTML = `<label>${l}</label><div class="g3d-fader-wrap"><input type="range" class="g3d-fader" id="g3d-fx-${k}" min="${mn}" max="${mx}" value="${def}"></div><span class="val" id="g3d-fx-${k}-v"></span>`;
      moreBank.appendChild(d);
    });
    rgbBank.after(moreBank);

    /* ---------- swatch ---------- */
    const swRow = (host, onPick) => {
      ['#FFFFFF', '#FF1744', '#FF5252', '#FF6D00', '#FFC107', '#FFEA00', '#64DD17', '#00E676',
        '#00E5FF', '#00B0FF', '#2962FF', '#8C9EFF', '#D500F9', '#FF4081', '#FF80AB', '#B388FF'].forEach(c => {
        const b = document.createElement('button');
        b.className = 'g3d-swatch';
        b.style.setProperty('--c', c);
        b.style.background = c;
        b.title = c;
        b.addEventListener('click', () => onPick(c));
        host.appendChild(b);
      });
    };
    swRow(el.querySelector('#g3d-dmx-swatches'), c => this.applyColor(c));
    swRow(el.querySelector('#g3d-tpl-swatches'), c => this.applyAll(c));

    /* ---------- template grid ---------- */
    const grid = el.querySelector('#g3d-tpl-grid');
    Object.entries(NA.g3dPrograms.list).forEach(([key, p]) => {
      const b = document.createElement('button');
      b.className = 'g3d-tpl' + (key === NA.g3dPrograms.key ? ' active' : '');
      b.dataset.key = key;
      b.innerHTML = `<span class="tp-name"><span class="tp-dot" style="background:${p.dot}"></span>${p.name}</span><span class="tp-desc">${p.desc}</span>`;
      b.addEventListener('click', () => this.setTemplate(key));
      grid.appendChild(b);
    });

    this.wire();
  },

  wire() {
    const el = this.el;
    const $ = s => el.querySelector(s);
    el.querySelectorAll('.g3d-mode-btn').forEach(b => b.addEventListener('click', () => this.setMode(b.dataset.m)));
    $('#g3d-op-close').addEventListener('click', () => NA.g3dMain.closeOperator());

    /* fader per-channel: input → apply */
    ['dim', 'pan', 'tilt', 'strobe', 'focus', 'zoom'].forEach(k => {
      $('#g3d-fx-' + k).addEventListener('input', e => {
        let v = +e.target.value;
        if (k === 'dim') v /= 100;
        if (k === 'focus' || k === 'zoom') v /= 100;
        this.applyChannel(k, v);
        this.refreshVals();
      });
    });
    ['r', 'g', 'b'].forEach(k => {
      $('#g3d-fx-' + k).addEventListener('input', () => {
        const r = +$('#g3d-fx-r').value, g = +$('#g3d-fx-g').value, b = +$('#g3d-fx-b').value;
        this.applyChannel('color', '#' + [r, g, b].map(v => Math.round(v * 2.55).toString(16).padStart(2, '0')).join(''));
      });
    });
    $('#g3d-dmx-custom').addEventListener('input', e => this.applyColor(e.target.value));

    /* kontrol cepat pane template (semua fixture) */
    $('#g3d-tpl-custom').addEventListener('input', e => this.applyAll(e.target.value));
    $('#g3d-q-strobe').addEventListener('input', e => {
      const v = +e.target.value;
      NA.g3dFixtures.fixtures.filter(f => !f.sound).forEach(fx => { fx.props.strobe = v; });
      NA.g3dFixtures.save();
      $('#g3d-q-strobe-v').textContent = v > 0 ? v + ' Hz' : 'OFF';
      this.refreshVals();
    });
    $('#g3d-q-len').addEventListener('input', e => {
      const v = +e.target.value;
      NA.g3dFixtures.fixtures.filter(f => !f.sound).forEach(fx => { fx.props.focus = v / 100; });
      NA.g3dFixtures.save();
      $('#g3d-q-len-v').textContent = (v / 100).toFixed(2) + '×';
      this.refreshVals();
    });
    $('#g3d-q-size').addEventListener('input', e => {
      const v = +e.target.value;
      NA.g3dFixtures.fixtures.filter(f => !f.sound).forEach(fx => { fx.props.zoom = v / 100; });
      NA.g3dFixtures.save();
      $('#g3d-q-size-v').textContent = (v / 100).toFixed(2) + '×';
      this.refreshVals();
    });
    $('#g3d-q-strobeoff').addEventListener('click', () => {
      $('#g3d-q-strobe').value = 0;
      $('#g3d-q-strobe').dispatchEvent(new Event('input'));
    });
    $('#g3d-q-random').addEventListener('click', () => {
      const pal = ['#FF1744', '#FF6D00', '#FFC107', '#FFEA00', '#64DD17', '#00E676', '#00E5FF', '#2962FF', '#8C9EFF', '#D500F9', '#FF4081'];
      NA.g3dFixtures.fixtures.filter(f => !f.sound).forEach((fx, i) => { fx.props.color = pal[(i + Math.floor(Math.random() * 3)) % pal.length]; });
      NA.g3dFixtures.save();
      NA.toast('Warna random diterapkan ke semua');
      this.refreshVals();
    });

    /* master */
    $('#g3d-m-dim').addEventListener('input', e => {
      NA.g3dFixtures.master.dimmer = e.target.value / 100;
      $('#g3d-m-dim-v').textContent = e.target.value + '%';
      NA.g3dMain.saveMaster();
    });
    $('#g3d-m-spd').addEventListener('input', e => {
      NA.g3dFixtures.master.speed = e.target.value / 100;
      $('#g3d-m-spd-v').textContent = (e.target.value / 100).toFixed(2) + '×';
      NA.g3dMain.saveMaster();
    });
    $('#g3d-m-sens').addEventListener('input', e => {
      NA.g3dFixtures.master.sens = e.target.value / 100;
      $('#g3d-m-sens-v').textContent = (e.target.value / 100).toFixed(1) + '×';
      NA.g3dMain.saveMaster();
    });
    $('#g3d-m-len').addEventListener('input', e => {
      NA.g3dFixtures.master.lenMult = e.target.value / 100;
      $('#g3d-m-len-v').textContent = (e.target.value / 100).toFixed(2) + '×';
      NA.g3dMain.saveMaster();
    });
    $('#g3d-m-smooth').addEventListener('input', e => {
      const v = e.target.value / 100;
      NA.g3dFixtures.master.smooth = v;
      $('#g3d-m-smooth-v').textContent = v > 0.66 ? 'HALUS' : (v > 0.33 ? 'SEDANG' : 'CEPAT');
      NA.g3dMain.saveMaster();
    });
    $('#g3d-m-haze').addEventListener('input', e => {
      NA.g3d.setHaze(e.target.value / 100);
      $('#g3d-m-haze-v').textContent = e.target.value + '%';
    });
    $('#g3d-m-blackout').addEventListener('click', () => NA.g3dMain.blackoutToggle());
    $('#g3d-m-tap').addEventListener('click', () => NA.g3dMain.tapBPM());

    /* vidiotron */
    el.querySelectorAll('#g3d-vio-modes .g3d-obtn').forEach(b => {
      b.addEventListener('click', () => {
        NA.g3dFixtures.master.vioMode = b.dataset.v;
        el.querySelectorAll('#g3d-vio-modes .g3d-obtn').forEach(x => x.classList.toggle('accent', x === b));
      });
    });

    /* rig presets */
    $('#g3d-rig-horeg').addEventListener('click', () => NA.g3dMain.loadRig('horeg'));
    $('#g3d-rig-ontran').addEventListener('click', () => NA.g3dMain.loadRig('ontran'));
    $('#g3d-rig-k5').addEventListener('click', () => NA.g3dMain.loadRig('k5'));
    $('#g3d-rig-clear').addEventListener('click', () => NA.g3dMain.loadRig('clear'));

    /* ekspor / impor rig (v3.4) */
    $('#g3d-rig-export').addEventListener('click', () => this.rigExport());
    $('#g3d-rig-import').addEventListener('click', () => $('#g3d-rig-file').click());
    $('#g3d-rig-file').addEventListener('change', e => this.rigImportFile(e));

    /* simpan beam sendiri (v3.4) */
    $('#g3d-beam-save').addEventListener('click', () => this.beamSave());
    this.rebuildBeamList();

    /* keyboard pan/tilt saat panel terbuka */
    window.addEventListener('keydown', e => {
      if (!this.isOpen() || this.mode !== 'dmx') return;
      const fx = NA.g3dFixtures.selected;
      if (!fx || fx.sound) return;
      const st = 4;
      if (e.key === 'ArrowLeft') { fx.props.pan = Math.max(-135, fx.props.pan - st); this.syncFromFixture(); e.preventDefault(); }
      if (e.key === 'ArrowRight') { fx.props.pan = Math.min(135, fx.props.pan + st); this.syncFromFixture(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { fx.props.tilt = Math.min(130, fx.props.tilt + st); this.syncFromFixture(); e.preventDefault(); }
      if (e.key === 'ArrowDown') { fx.props.tilt = Math.max(0, fx.props.tilt - st); this.syncFromFixture(); e.preventDefault(); }
    });
  },

  /* ================= MODE ================= */
  setMode(m, silent) {
    this.mode = m;
    this.el.querySelectorAll('.g3d-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.m === m));
    this.el.querySelector('#g3d-pane-dmx').hidden = m !== 'dmx';
    this.el.querySelector('#g3d-pane-tpl').hidden = m !== 'tpl';
    if (m === 'dmx') NA.g3dPrograms.set('manual');
    else if (!silent) NA.g3dPrograms.set(NA.g3dPrograms.key === 'manual' ? 'fullhoreg' : NA.g3dPrograms.key);
    this.syncFromFixture();
  },

  setTemplate(key) {
    NA.g3dPrograms.set(key);
    this.el.querySelectorAll('.g3d-tpl').forEach(t => t.classList.toggle('active', t.dataset.key === key));
    this.el.querySelector('#g3d-pane-tpl').hidden = false;
    this.el.querySelector('#g3d-pane-dmx').hidden = true;
    this.el.querySelectorAll('.g3d-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.m === 'tpl'));
    this.mode = 'tpl';
    NA.toast('Template gerakan: ' + NA.g3dPrograms.list[key].name);
  },

  /* ================= APPLY DMX ================= */
  targets() {
    const F = NA.g3dFixtures;
    const sel = F.selected;
    if (this.selKey === 'all' || !sel || sel.sound) return F.fixtures.filter(f => !f.sound);
    const fx = F.fixtures.find(f => f.id === this.selKey);
    return fx ? [fx] : F.fixtures.filter(f => !f.sound);
  },

  applyChannel(k, v) {
    this.targets().forEach(fx => {
      if (k === 'color') fx.props.color = v;
      else fx.props[k] = v;
    });
    NA.g3dFixtures.save();
    this.syncFromFixture();
  },

  /* warna ke SEMUA fixture (seksi cepat mode template) */
  applyAll(hex) {
    NA.g3dFixtures.fixtures.filter(f => !f.sound).forEach(fx => { fx.props.color = hex; });
    NA.g3dFixtures.save();
    this.el.querySelector('#g3d-dmx-custom').value = hex;
    this.refreshVals();
  },

  applyColor(hex) {
    this.applyChannel('color', hex);
    this.el.querySelector('#g3d-dmx-custom').value = hex;
  },

  /* ================= SYNC UI ================= */
  refreshVals() {
    const el = this.el, $ = s => el.querySelector(s);
    const fx = this.selKey === 'all' ? null : NA.g3dFixtures.fixtures.find(f => f.id === this.selKey);
    const p = fx ? fx.props : (this.targets()[0] ? this.targets()[0].props : null);
    if (!p) return;
    const hex = p.color || '#ffffff';
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    const vals = {
      dim: Math.round(p.dim * 100), pan: Math.round(p.pan), tilt: Math.round(p.tilt),
      strobe: p.strobe, focus: Math.round(p.focus * 100), zoom: Math.round(p.zoom * 100),
      r: Math.round(r / 2.55), g: Math.round(g / 2.55), b: Math.round(b / 2.55)
    };
    Object.entries(vals).forEach(([k, v]) => {
      const inp = $('#g3d-fx-' + k);
      if (inp && document.activeElement !== inp) inp.value = v;
      const lab = $('#g3d-fx-' + k + '-v');
      if (lab) lab.textContent = (k === 'focus' || k === 'zoom') ? (v / 100).toFixed(2) + '×' : (k === 'strobe' ? (v > 0 ? v + 'Hz' : 'OFF') : v);
    });
    /* alamat DMX tampilan */
    const addr = $('#g3d-addr');
    if (addr) {
      if (this.selKey === 'all') addr.textContent = 'TARGET: SEMUA FIXTURE LIGHTING';
      else {
        const idx = NA.g3dFixtures.fixtures.filter(f => !f.sound).findIndex(f => f.id === this.selKey);
        addr.textContent = fx ? `TARGET: ${fx.def.name} · DMX ADDR ${String(1 + idx * 10).padStart(3, '0')} · PROFIL 10CH` : '';
      }
    }
  },

  syncFromFixture() {
    this.buildChips();
    this.refreshVals();
  },

  buildChips() {
    const host = this.el.querySelector('#g3d-fxchips');
    if (this._chipsFor === NA.g3dFixtures.fixtures.length + '|' + (NA.g3dFixtures.selected ? NA.g3dFixtures.selected.id : '')) { this.markChips(); return; }
    this._chipsFor = NA.g3dFixtures.fixtures.length + '|' + (NA.g3dFixtures.selected ? NA.g3dFixtures.selected.id : '');
    host.innerHTML = '';
    const all = document.createElement('button');
    all.className = 'g3d-fxchip all';
    all.textContent = 'ALL';
    all.addEventListener('click', () => { this.selKey = 'all'; this.markChips(); this.refreshVals(); });
    host.appendChild(all);
    NA.g3dFixtures.fixtures.filter(f => !f.sound).forEach(f => {
      const c = document.createElement('button');
      c.className = 'g3d-fxchip';
      c.dataset.id = f.id;
      c.textContent = f.def.name.split(' ')[0] + '·' + f.id;
      c.addEventListener('click', () => {
        this.selKey = f.id;
        NA.g3dFixtures.select(f);
        this.markChips(); this.refreshVals();
      });
      host.appendChild(c);
    });
    this.markChips();
  },

  markChips() {
    this.el.querySelectorAll('.g3d-fxchip').forEach(c => {
      c.classList.toggle('active', c.classList.contains('all') ? this.selKey === 'all' : +c.dataset.id === this.selKey);
    });
  },

  onSelect(fx) {
    if (fx && !fx.sound) { this.selKey = fx.id; }
    this._chipsFor = null;
    this.buildChips();
    this.refreshVals();
  },

  /* ================= BEAM SENDIRI (SIMPAN) ================= */
  esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },

  beamList() {
    const l = NA.store.get('g3d_beams_v34', []);
    return Array.isArray(l) ? l : [];
  },

  beamSave() {
    const F = NA.g3dFixtures;
    const sel = F.selected;
    if (!sel || sel.sound) {
      NA.toast('Pilih fixture LIGHTING dulu — klik objeknya di dunia atau di daftar fixture', 'err');
      return;
    }
    const nameIn = this.el.querySelector('#g3d-beam-name');
    let name = (nameIn.value || '').trim();
    if (!name) {
      const d = new Date();
      name = sel.def.name + ' ' + d.getHours() + String(d.getMinutes()).padStart(2, '0');
    }
    const list = this.beamList();
    list.push({ n: name, k: sel.key, p: Object.assign({}, sel.props) });
    while (list.length > 24) list.shift();
    NA.store.set('g3d_beams_v34', list);
    nameIn.value = '';
    this.rebuildBeamList();
    NA.toast('Beam "' + name + '" tersimpan — bisa dipakai lagi kapan pun');
  },

  rebuildBeamList() {
    const host = this.el.querySelector('#g3d-beam-list');
    if (!host) return;
    const list = this.beamList();
    host.innerHTML = '';
    if (!list.length) {
      host.innerHTML = '<div class="g3d-beamempty">Belum ada beam tersimpan — atur beam lewat MIXER DMX lalu tekan SIMPAN BEAM.</div>';
      return;
    }
    list.forEach((it, i) => {
      const def = NA.g3dFixtures.CATALOG[it.k];
      const cname = def ? def.name : it.k;
      const col = String((it.p && it.p.color) || '#ffffff').replace(/[^#a-fA-F0-9(),. ]/g, '');
      const d = document.createElement('button');
      d.className = 'g3d-beamitem';
      d.innerHTML = '<span class="bi-dot" style="background:' + col + '"></span>' +
        '<span class="bn">' + this.esc(it.n) + '</span>' +
        '<span class="bk">' + this.esc(cname) + '</span>' +
        '<span class="bd" data-i="' + i + '" title="Hapus">✕</span>';
      d.addEventListener('click', e => {
        if (e.target.classList.contains('bd')) { this.beamDelete(+e.target.dataset.i); return; }
        this.beamApply(it);
      });
      host.appendChild(d);
    });
  },

  beamDelete(i) {
    const list = this.beamList();
    if (i < 0 || i >= list.length) return;
    NA.toast('Beam "' + list[i].n + '" dihapus');
    list.splice(i, 1);
    NA.store.set('g3d_beams_v34', list);
    this.rebuildBeamList();
  },

  beamApply(it) {
    const F = NA.g3dFixtures;
    const sel = F.selected;
    if (sel && !sel.sound) {
      Object.assign(sel.props, it.p || {});
      F.save();
      this.syncFromFixture();
      NA.toast('Beam "' + it.n + '" diterapkan ke ' + sel.def.name);
      return;
    }
    if (NA.g3dMain.mode === 'build') {
      F.startGhost(it.k, it.p);
      NA.g3dMain.showBuildStatus();
      NA.g3dMain.tip(it.n + ' — arahkan ke tanah lalu TARUH');
      return;
    }
    NA.toast('Klik fixture dulu (untuk menerapkan) atau masuk mode BANGUN (B) untuk menaruh baru');
  },

  /* ================= EKSPOR / IMPOR RIG (FILE) ================= */
  rigExport() {
    const data = NA.g3dFixtures.fixtures.map(f => ({ k: f.key, x: +f.x.toFixed(2), z: +f.z.toFixed(2), y: +f.y.toFixed(2), r: +f.rot.toFixed(3), p: f.props }));
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nindy-rig-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    NA.toast('Rig diekspor ke file JSON (' + data.length + ' objek)');
  },

  rigImportFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const json = JSON.parse(rd.result);
        if (!Array.isArray(json)) throw 0;
        NA.g3dFixtures.restore(JSON.stringify(json));
        NA.g3dFixtures.save();
        this._chipsFor = null;
        this.buildChips();
        NA.toast('Rig dimuat: ' + json.length + ' objek');
      } catch (err) {
        NA.toast('File tidak valid — gagal impor rig', 'err');
      }
    };
    rd.readAsText(file);
  },

  /* ================= SYNC SLIDER MASTER ================= */
  syncMasterUI() {
    const m = NA.g3dFixtures.master;
    const $ = s => this.el.querySelector(s);
    const set = (id, v, lab, txt) => {
      const inp = $(id);
      if (inp) { inp.value = v; if (NA.rangeFill) NA.rangeFill(inp); }
      if (lab) { const el = $(lab); if (el) el.textContent = txt; }
    };
    set('#g3d-m-dim', Math.round(m.dimmer * 100), '#g3d-m-dim-v', Math.round(m.dimmer * 100) + '%');
    set('#g3d-m-spd', Math.round(m.speed * 100), '#g3d-m-spd-v', m.speed.toFixed(2) + '×');
    set('#g3d-m-sens', Math.round(m.sens * 100), '#g3d-m-sens-v', m.sens.toFixed(1) + '×');
    set('#g3d-m-len', Math.round(m.lenMult * 100), '#g3d-m-len-v', m.lenMult.toFixed(2) + '×');
    set('#g3d-m-smooth', Math.round(m.smooth * 100), '#g3d-m-smooth-v', m.smooth > 0.66 ? 'HALUS' : (m.smooth > 0.33 ? 'SEDANG' : 'CEPAT'));
    const hz = NA.g3d ? NA.g3d.haze : 0.68;
    set('#g3d-m-haze', Math.round(hz * 100), '#g3d-m-haze-v', Math.round(hz * 100) + '%');
  },

  /* ================= BUKA/TUTUP ================= */
  isOpen() { return this.el.classList.contains('open'); },
  open() { this.el.classList.add('open'); this.syncFromFixture(); },
  close() { this.el.classList.remove('open'); },
  toggle() { this.isOpen() ? this.close() : this.open(); }
};
