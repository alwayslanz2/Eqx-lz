/* ============================================================
   NindyAudio PRO — equalizer.js
   10-band graphic EQ + tone macro + preset (built-in & custom localStorage)
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.eq = {
  freqs: [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  bands: new Array(10).fill(0),
  macro: { low: 0, mid: 0, high: 0 },
  faders: [], knobs: {},

  builtin: {
    'FLAT': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    'BASS BOOST': [7, 6, 4.5, 2.5, 0.5, 0, 0, 0, 0, 0],
    'SUB KICK': [9, 7, 3, 0, -1, -1.5, 0, 0.5, 1, 1],
    'TREBLE BOOST': [0, 0, 0, 0, 0, 0.5, 1.5, 3.5, 5.5, 6.5],
    'VOKAL': [-2, -1.5, 0, 2, 4, 4.5, 3, 1.5, 0, -1],
    'ROCK': [4.5, 3, 1, -1, -1.5, 0, 2, 3.5, 4.5, 4.5],
    'EDM / DANCE': [6.5, 5.5, 2, 0, -1.5, -1, 1, 2.5, 5, 6],
    'AKUSTIK': [3, 2, 0.5, 0.5, 1.5, 1, 1.5, 2.5, 3, 2],
    'PODCAST': [-6, -4, -1, 1, 3, 3.5, 2.5, 1, -1, -3],
    'SINEMATIK': [5, 4, 1.5, 0, -0.5, -0.5, 0, 2, 4, 5.5],
    'LOUDNESS': [7, 5, 0, -1.5, -2, -1, 0, 0, 4.5, 6.5]
  },

  init() {
    /* fader per band */
    const wrap = document.getElementById('eq-faders');
    this.freqs.forEach((f, i) => {
      const cell = document.createElement('div');
      wrap.appendChild(cell);
      this.faders[i] = NA.mkFader(cell, {
        label: NA.fmtHz(f),
        min: -12, max: 12, value: 0, def: 0, bipolar: true, height: 190,
        fmt: v => (v > 0 ? '+' : '') + v.toFixed(1),
        onChange: () => this.apply()
      });
    });

    /* macro knobs */
    const m = document.getElementById('eq-macro');
    this.knobs.low = NA.mkKnob(m, {
      label: 'BASS', min: -12, max: 12, value: 0, def: 0,
      fmt: v => NA.fmtDb(v), onChange: v => { this.macro.low = v; this.apply(); }
    });
    const slot = document.createElement('div');
    m.appendChild(slot);
    this.knobs.mid = NA.mkKnob(slot, {
      label: 'MID', min: -12, max: 12, value: 0, def: 0,
      fmt: v => NA.fmtDb(v), onChange: v => { this.macro.mid = v; this.apply(); }
    });
    const slot2 = document.createElement('div');
    m.appendChild(slot2);
    this.knobs.high = NA.mkKnob(slot2, {
      label: 'TREBLE', min: -12, max: 12, value: 0, def: 0,
      fmt: v => NA.fmtDb(v), onChange: v => { this.macro.high = v; this.apply(); }
    });

    /* preset UI */
    this.refreshPresetSelect();
    document.getElementById('eq-preset-select').addEventListener('change', e => {
      const name = e.target.value;
      if (!name) return;
      const v = this.builtin[name] || NA.store.get('presets', {})[name];
      if (v) this.setAll(v);
      NA.toast('Preset: ' + name);
    });
    document.getElementById('eq-preset-save').addEventListener('click', () => {
      const name = document.getElementById('eq-preset-name').value.trim();
      if (!name) { NA.toast('Isi nama preset dulu', 'warn'); return; }
      const ps = NA.store.get('presets', {});
      ps[name] = [...this.bands];
      NA.store.set('presets', ps);
      this.refreshPresetSelect(name);
      NA.toast('Preset "' + name + '" tersimpan', 'ok');
    });
    document.getElementById('eq-preset-delete').addEventListener('click', () => {
      const name = document.getElementById('eq-preset-name').value.trim() || document.getElementById('eq-preset-select').value;
      if (!name) return;
      const ps = NA.store.get('presets', {});
      if (!ps[name]) { NA.toast('Preset built-in tidak bisa dihapus', 'warn'); return; }
      delete ps[name];
      NA.store.set('presets', ps);
      this.refreshPresetSelect();
      NA.toast('Preset dihapus');
    });
    document.getElementById('eq-reset').addEventListener('click', () => {
      this.setAll(new Array(10).fill(0));
      this.macro = { low: 0, mid: 0, high: 0 };
      Object.values(this.knobs).forEach(k => k.set(0, true));
      this.apply();
      NA.toast('EQ di-reset flat');
    });

    this.apply();
  },

  setAll(vals) {
    this.bands = vals.map(v => NA.clamp(v, -12, 12));
    this.faders.forEach((fd, i) => fd.set(this.bands[i], true));
    this.apply();
  },

  apply() {
    this.faders.forEach((fd, i) => { this.bands[i] = fd.get(); });
    NA.audio.refreshToneChain();
  },

  getParams() {
    return { macro: { ...this.macro }, bands: [...this.bands] };
  },

  refreshPresetSelect(sel) {
    const el = document.getElementById('eq-preset-select');
    const custom = NA.store.get('presets', {});
    el.innerHTML = '<option value="">— pilih preset —</option>'
      + '<optgroup label="Built-in">' + Object.keys(this.builtin).map(k => `<option>${k}</option>`).join('') + '</optgroup>'
      + (Object.keys(custom).length ? '<optgroup label="Custom">' + Object.keys(custom).map(k => `<option>${k}</option>`).join('') + '</optgroup>' : '');
    if (sel) el.value = sel;
  }
};
