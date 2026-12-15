/* ============================================================
   NindyAudio PRO — app.js
   Init semua modul, tab navigasi, tema aksen, keyboard shortcut,
   render/download WAV, RAF loop utama
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.app = {
  _renderURL: null,
  _lastChip: {},

  init() {
    NA.audio.init();
    NA.eq.init();
    NA.mixer.init();
    NA.xover.init();
    NA.amp.init();
    NA.sources.init();
    /* halaman LIGHTING lama sudah digabung ke GAME 3D — jangan init kalau canvasnya tak ada */
    if (document.getElementById('light-canvas')) NA.light.init();
    NA.xover.installBandMeters();

    this.wireTabs();
    this.wireTheme();
    this.wireKeyboard();
    this.wireRender();
    this.updateEngineChip();
    this.restoreAccent();

    /* resume audio saat gesture pertama */
    const kick = () => { NA.audio.ensureRun(); this.updateEngineChip(); };
    window.addEventListener('pointerdown', kick, { once: false });
    window.addEventListener('keydown', kick, { once: false });

    let last = performance.now();
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      NA.audio.tick(now);
      NA.sources.tick(now);
      NA.mixer.tick();
      NA.xover.tick();
      NA.amp.tick(dt, now);
      if (NA.light.tick) NA.light.tick(now, dt);
      if (NA.g3d) NA.g3d.tick(now, dt);
      if (NA.g3dMain) NA.g3dMain.tickHUD();
      NA.sources.drawVis(now);
      this.tickChips();
      this.tickLeds();
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    NA.setStatus('NindyAudio PRO siap — muat file / URL / YouTube / TikTok, lalu tekan PLAY.');
  },

  /* ---------------- tabs ---------------- */
  wireTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + btn.dataset.tab));
        if (btn.dataset.tab === 'xover') NA.xover.drawCurve();
        /* game 3D hanya render saat tab-nya aktif */
        if (NA.g3dMain) NA.g3dMain.setActive(btn.dataset.tab === 'game');
      });
    });
    /* tab awal = GAME 3D */
    if (NA.g3dMain) NA.g3dMain.setActive(true);
  },

  /* ---------------- tema aksen ---------------- */
  wireTheme() {
    document.querySelectorAll('.accent-dot').forEach(d => {
      d.addEventListener('click', () => this.setAccent(d.dataset.c, d));
    });
  },
  restoreAccent() {
    const c = NA.store.get('accent', null);
    if (c) {
      const dot = document.querySelector(`.accent-dot[data-c="${c}"]`);
      if (dot) { this.setAccent(c, dot); return; }
    }
    const def = document.querySelector('.accent-dot');
    if (def) def.classList.add('sel');
  },
  setAccent(hex, dot) {
    const r = document.documentElement;
    const n = parseInt(hex.slice(1), 16);
    const R = (n >> 16) & 255, G = (n >> 8) & 255, B = n & 255;
    r.style.setProperty('--accent', hex);
    r.style.setProperty('--accent-soft', `rgba(${R},${G},${B},.16)`);
    r.style.setProperty('--accent-glow', `rgba(${R},${G},${B},.55)`);
    document.querySelectorAll('.accent-dot').forEach(d => d.classList.toggle('sel', d === dot));
    NA.store.set('accent', hex);
  },

  /* ---------------- keyboard ---------------- */
  wireKeyboard() {
    window.addEventListener('keydown', e => {
      const tag = (e.target.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      /* saat tab GAME 3D aktif, shortcut game yang berlaku (WASD, B, O, dst.) */
      const gameActive = document.getElementById('tab-game').classList.contains('active');
      if (gameActive) return;
      if (e.code === 'Space') {
        e.preventDefault();
        const d = NA.sources.decks[NA.sources.activeDeck];
        if (NA.sources.isPlaying(d)) NA.sources.pause();
        else NA.sources.play();
      } else if (e.key >= '1' && e.key <= '5') {
        const order = ['eq', 'xover', 'mixer', 'amp', 'game'];
        const btn = document.querySelector(`.tab-btn[data-tab="${order[+e.key - 1]}"]`);
        if (btn) btn.click();
      }
    });
  },

  /* ---------------- render & download WAV ---------------- */
  wireRender() {
    document.getElementById('render-btn').addEventListener('click', async () => {
      const btn = document.getElementById('render-btn');
      const id = NA.sources.activeDeck;
      const d = NA.sources.decks[id];
      if (!d.kind || d.mode === 'embed' || (!d.buffer && !d.fileObj)) {
        NA.toast('Render perlu sumber FILE / URL (CORS) di DECK ' + id, 'warn');
        return;
      }
      btn.disabled = true;
      btn.textContent = 'RENDERING...';
      NA.setStatus('Merender audio offline (EQ + crossover + power amp)...');
      try {
        /* jika belum ada buffer (file besar), decode dulu */
        if (!d.buffer && d.fileObj) {
          const ab = await d.fileObj.arrayBuffer();
          d.buffer = await NA.audio.ctx.decodeAudioData(ab);
        }
        const blob = await NA.audio.renderMixdown(id);
        if (this._renderURL) URL.revokeObjectURL(this._renderURL);
        this._renderURL = URL.createObjectURL(blob);
        document.getElementById('download-btn').disabled = false;
        NA.toast('Render selesai — ' + (blob.size / 1048576).toFixed(1) + ' MB siap diunduh', 'ok');
        NA.setStatus('Render WAV DECK ' + id + ' selesai.');
      } catch (err) {
        NA.toast('Render gagal: ' + (err.message || 'format tidak didukung'), 'err', 5000);
      } finally {
        btn.disabled = false;
        btn.textContent = 'RENDER AUDIO (WAV)';
      }
    });
    document.getElementById('download-btn').addEventListener('click', () => {
      if (!this._renderURL) return;
      const a = document.createElement('a');
      a.href = this._renderURL;
      a.download = 'nindyaudio-render-deck' + NA.sources.activeDeck + '.wav';
      a.click();
    });
  },

  /* ---------------- chips & leds ---------------- */
  updateEngineChip() {
    const el = document.getElementById('engine-chip');
    let txt = 'ENGINE · STANDBY', on = false;
    if (NA.audio.ctx) {
      const live = NA.audio.ctx.state === 'running';
      txt = 'ENGINE · ' + (live ? 'LIVE' : 'READY');
      on = live;
    }
    if (this._lastChip.eng !== txt) {
      el.textContent = txt;
      el.classList.toggle('on', on);
      this._lastChip.eng = txt;
    }
  },

  tickChips() {
    this.updateEngineChip();
    const st = NA.audio.state;
    const bpmEl = document.getElementById('bpm-chip');
    const useSim = NA.light.simRunning;
    const bpmTxt = 'BPM · ' + (useSim ? NA.light.simBPM + ' SIM' : (st.bpm || '--'));
    if (this._lastChip.bpm !== bpmTxt) {
      bpmEl.textContent = bpmTxt;
      this._lastChip.bpm = bpmTxt;
    }
    bpmEl.classList.toggle('beat', st.beatEnv > 0.55 && !NA.light.blackout);
    const clk = document.getElementById('clock-chip');
    const t = new Date();
    const ct = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    if (this._lastChip.clk !== ct) { clk.textContent = ct; this._lastChip.clk = ct; }
    /* LED player rack */
    document.getElementById('player-led').classList.toggle('on', st.running && (st.levelL > 0.001 || st.levelR > 0.001));
  },

  tickLeds() {
    ['A', 'B'].forEach(id => {
      const led = document.getElementById('led-' + id);
      if (!led) return;
      const d = NA.sources.decks[id];
      led.classList.toggle('on', NA.sources.isPlaying(d));
    });
  }
};

document.addEventListener('DOMContentLoaded', () => NA.app.init());
