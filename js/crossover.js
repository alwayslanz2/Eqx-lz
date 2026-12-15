/* ============================================================
   NindyAudio PRO — crossover.js
   2-WAY / 3-WAY digital crossover + kurva respon frekuensi live
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.xover = {
  mode: '2way',
  fLM: 100, fMH: 3500,
  slope: 24,
  bands: {
    low: { gain: 0, mute: false, inv: false },
    mid: { gain: 0, mute: false, inv: false },
    high: { gain: 0, mute: false, inv: false }
  },
  ui: {},

  init() {
    document.getElementById('xover-mode').addEventListener('change', e => { this.mode = e.target.value; this.rebuildUI(); NA.audio.refreshToneChain(); });
    document.getElementById('xover-slope').addEventListener('change', e => { this.slope = +e.target.value; NA.audio.refreshToneChain(); });

    NA.mkKnob(document.getElementById('xover-freq-lm'), {
      label: 'FREQ LOW-MID', min: 40, max: 900, value: this.fLM, def: 100, map: 'log',
      fmt: v => NA.fmtHz(v),
      onChange: v => { this.fLM = Math.min(v, this.fMH - 400); NA.audio.refreshToneChain(); }
    });
    NA.mkKnob(document.getElementById('xover-freq-mh'), {
      label: 'FREQ MID-HIGH', min: 600, max: 8000, value: this.fMH, def: 3500, map: 'log',
      fmt: v => NA.fmtHz(v),
      onChange: v => { this.fMH = Math.max(v, this.fLM + 400); NA.audio.refreshToneChain(); }
    });

    this.rebuildUI();
    window.addEventListener('resize', () => this.drawCurve());
  },

  rebuildUI() {
    const wrap = document.getElementById('xover-bands');
    wrap.innerHTML = '';
    this.ui = {};
    const defs = {
      '2way': [
        ['low', 'SUB / LOW', 'var(--lo)', () => `20 Hz — ${NA.fmtHz(this.fLM)}`],
        ['high', 'TOP / HIGH', 'var(--hi)', () => `${NA.fmtHz(this.fLM)} — 20 kHz`]
      ],
      '3way': [
        ['low', 'SUB / LOW', 'var(--lo)', () => `20 Hz — ${NA.fmtHz(this.fLM)}`],
        ['mid', 'MID', 'var(--mid)', () => `${NA.fmtHz(this.fLM)} — ${NA.fmtHz(this.fMH)}`],
        ['high', 'HIGH', 'var(--hi)', () => `${NA.fmtHz(this.fMH)} — 20 kHz`]
      ]
    };

    if (this.mode === 'full') {
      wrap.innerHTML = `<div class="band-card" style="justify-content:center;color:var(--txt-dim);font-size:13px">
        Mode <b style="color:var(--accent);margin:0 6px">FULLRANGE</b> — sinyal lewat tanpa filter crossover.
        Pilih 2-WAY atau 3-WAY untuk membagi band.</div>`;
      this.drawCurve();
      return;
    }

    defs[this.mode].forEach(([key, name, color, rangeFn]) => {
      const card = document.createElement('div');
      card.className = 'band-card';
      card.innerHTML = `
        <div class="band-ctl">
          <div class="band-info">
            <div class="band-name"><span class="band-dot" style="color:${color};background:${color}"></span>${name}</div>
            <div class="band-range"></div>
            <div class="band-btns">
              <button class="band-btn inv">INVERT</button>
              <button class="band-btn mute">MUTE</button>
            </div>
          </div>
        </div>`;
      const ctlWrap = card.querySelector('.band-ctl');
      const rangeEl = card.querySelector('.band-range');
      const fHost = document.createElement('div');
      ctlWrap.appendChild(fHost);
      const mHost = document.createElement('div');
      ctlWrap.appendChild(mHost);

      const b = this.bands[key];
      const fader = NA.mkFader(fHost, {
        label: 'GAIN', min: -24, max: 6, value: b.gain, def: 0,
        fmt: v => NA.fmtDb(v, 0), height: 120,
        onChange: v => { b.gain = v; NA.audio.refreshToneChain(); }
      });
      const meter = NA.mkMeter(mHost, { height: 120 });
      const updRange = () => rangeEl.textContent = rangeFn();
      updRange();

      card.querySelector('.inv').addEventListener('click', e => {
        b.inv = !b.inv; e.target.classList.toggle('on', b.inv);
        NA.audio.refreshToneChain();
      });
      card.querySelector('.mute').addEventListener('click', e => {
        b.mute = !b.mute;
        e.target.classList.toggle('on', b.mute);
        card.classList.toggle('muted', b.mute);
        NA.audio.refreshToneChain();
      });

      this.ui[key] = { card, meter, updRange };
      wrap.appendChild(card);
    });
    this.drawCurve();
  },

  getParams() {
    return { mode: this.mode, fLM: this.fLM, fMH: this.fMH, slope: this.slope, bands: JSON.parse(JSON.stringify(this.bands)) };
  },

  /* meter band: naikkan level dari analyser band live chain */
  tick() {
    if (!NA.audio.ready || this.mode === 'full' || !NA.audio.chain) return;
    const chain = NA.audio.chain, anas = chain._bandAnas;
    if (!anas) return;
    const tmp = chain._tmp || (chain._tmp = new Float32Array(anas.low.fftSize));
    Object.keys(this.ui).forEach(k => {
      const a = anas[k], m = this.ui[k] && this.ui[k].meter;
      if (!a || !m) return;
      a.getFloatTimeDomainData(tmp);
      let s = 0;
      for (let i = 0; i < tmp.length; i++) s += tmp[i] * tmp[i];
      m.set(Math.sqrt(s / tmp.length) * 2.4);
    });
  },

  drawCurve() {
    const cv = document.getElementById('xover-canvas');
    if (!cv) return;
    const { ctx, w, h } = NA.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);

    const N = 220, fmin = 20, fmax = 20000;
    const freqs = new Float32Array(N);
    for (let i = 0; i < N; i++) freqs[i] = fmin * Math.pow(fmax / fmin, i / (N - 1));

    const colors = { low: '#FF5252', mid: '#FFC107', high: '#40C4FF' };

    /* grid */
    ctx.strokeStyle = 'rgba(255,255,255,.06)';
    ctx.fillStyle = 'rgba(139,148,171,.75)';
    ctx.font = '9px Barlow';
    ctx.lineWidth = 1;
    [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach(f => {
      const x = (Math.log(f / fmin) / Math.log(fmax / fmin)) * w;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      ctx.fillText(NA.fmtHz(f), x + 3, h - 4);
    });
    const dBs = [12, 6, 0, -6, -12, -24, -36];
    const yOf = db => ((15 - db) / 50) * h; /* +15 dB di atas, -35 dB di bawah */
    dBs.forEach(db => {
      const y = yOf(db);
      ctx.strokeStyle = db === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.05)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      ctx.fillText((db > 0 ? '+' : '') + db, 3, y - 2);
    });

    const plot = (data, color, dash) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash || []);
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const x = (i / (N - 1)) * w, y = NA.clamp(yOf(data[i]), -10, h + 10);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };

    if (!NA.audio.chain) return;
    const res = NA.audio.chain.response(freqs);
    if (this.mode === 'full') { plot(res.sum, 'var(--accent)'); return; }

    plot(res.low, colors.low);
    if (this.mode === '3way') plot(res.mid, colors.mid);
    plot(res.high, colors.high);
    plot(res.sum, getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#6C63FF', [5, 4]);
  },

  /* dipasang oleh app.js setelah chain siap: analyser per band utk meter */
  installBandMeters() {
    const chain = NA.audio.chain;
    if (!chain || !NA.audio.ctx) return;
    const mk = () => { const a = NA.audio.ctx.createAnalyser(); a.fftSize = 512; a.smoothingTimeConstant = 0.4; return a; };
    ['low', 'mid', 'high'].forEach(k => {
      const b = chain.bands[k];
      if (b.ana) return; /* sudah ada */
      b.ana = mk();
      try { b.out.connect(b.ana); } catch (e) {}
    });
    chain._bandAnas = { low: chain.bands.low.ana, mid: chain.bands.mid.ana, high: chain.bands.high.ana };
  }
};
