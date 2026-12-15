/* ============================================================
   NindyAudio PRO — mixer.js
   3 channel strip (DECK A, DECK B, MIC) + master + crossfader
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.mixer = {
  ch: {
    A: { trim: 0, hi: 0, mid: 0, lo: 0, pan: 0, fader: 0, mute: false, solo: false },
    B: { trim: 0, hi: 0, mid: 0, lo: 0, pan: 0, fader: 0, mute: false, solo: false },
    MIC: { trim: 0, hi: 0, mid: 0, lo: 0, pan: 0, fader: 0, mute: true, solo: false }
  },
  xf: 0.5,
  master: 0,
  meters: {}, knobs: {}, faders: {}, btns: {},

  init() {
    const wrap = document.getElementById('mixer-strips');
    wrap.appendChild(this.buildStrip('A', 'DECK A', '#6C63FF'));
    wrap.appendChild(this.buildStrip('B', 'DECK B', '#FF4D94'));
    wrap.appendChild(this.buildStrip('MIC', 'MIC', '#3DDC84'));
    wrap.appendChild(this.buildMaster());

    const xf = document.getElementById('xfader');
    xf.addEventListener('input', () => {
      this.xf = xf.value / 100;
      this.applyGains();
    });
    document.getElementById('master-vol').addEventListener('input', e => {
      this.master = NA.g2db(e.target.value / 100);
      this.applyGains();
      const mf = this.faders.MASTER;
      if (mf) mf.set(this.master, true);
    });
    this.applyGains();
  },

  buildStrip(id, name, color) {
    const s = document.createElement('div');
    s.className = 'strip' + (id === 'A' || id === 'B' ? '' : ' mic-strip');
    s.innerHTML = `<div class="strip-name"><span class="strip-led" id="led-${id}"></span>${name}</div>`;

    const ch = this.ch[id];
    const kdefs = [
      ['TRIM', 'trim', -12, 12], ['HI', 'hi', -12, 12],
      ['MID', 'mid', -12, 12], ['LO', 'lo', -12, 12], ['PAN', 'pan', -1, 1]
    ];
    const knobBox = document.createElement('div');
    knobBox.className = 'strip-knobs';
    s.appendChild(knobBox);
    kdefs.forEach(([lbl, key, mn, mx]) => {
      const host = document.createElement('div');
      knobBox.appendChild(host);
      this.knobs[id + key] = NA.mkKnob(host, {
        label: lbl, min: mn, max: mx, value: ch[key], def: key === 'pan' ? 0 : 0,
        map: 'lin',
        fmt: v => key === 'pan'
          ? (v === 0 ? 'C' : (v < 0 ? 'L' + Math.abs(Math.round(v * 100)) : 'R' + Math.round(v * 100)))
          : NA.fmtDb(v, 0),
        onChange: v => { ch[key] = v; this.applyGains(); }
      });
    });

    /* meter + fader */
    const mid = document.createElement('div');
    mid.className = 'strip-mid';
    const meter = document.createElement('div');
    mid.appendChild(meter);
    const fHost = document.createElement('div');
    mid.appendChild(fHost);
    s.appendChild(mid);
    this.meters[id] = NA.mkMeter(meter, { height: 130 });
    this.faders[id] = NA.mkFader(fHost, {
      label: 'FADER', min: -40, max: 10, value: ch.fader, def: 0,
      fmt: v => v <= -39.5 ? '-∞' : NA.fmtDb(v, 0),
      onChange: v => { ch.fader = v; this.applyGains(); }
    });

    /* mute / solo */
    const bRow = document.createElement('div');
    bRow.className = 'strip-btns';
    const mkBtn = (lbl, key, cls) => {
      const b = document.createElement('button');
      b.className = 'sbtn ' + cls;
      b.textContent = lbl;
      b.addEventListener('click', () => {
        if (key === 'mute') ch.mute = !ch.mute;
        else ch.solo = !ch.solo;
        b.classList.toggle('on', key === 'mute' ? ch.mute : ch.solo);
        this.applyGains();
      });
      if (key === 'mute' && ch.mute) b.classList.add('on');
      this.btns[id + key] = b;
      return b;
    };
    bRow.appendChild(mkBtn('MUTE', 'mute', 'mute'));
    bRow.appendChild(mkBtn('SOLO', 'solo', 'solo'));
    s.appendChild(bRow);

    /* mic: tombol aktifkan */
    if (id === 'MIC') {
      const mb = document.createElement('button');
      mb.className = 'btn mic-btn';
      mb.textContent = 'AKTIFKAN MIKROFON';
      mb.addEventListener('click', () => this.micOn());
      s.appendChild(mb);
    }
    return s;
  },

  async micOn() {
    NA.audio.ensureRun();
    try {
      const stream = await NA.audio.attachMic();
      NA.audio.setMicStream(stream);
      this.ch.MIC.mute = false;
      this.btns.MICmute.classList.remove('on');
      document.getElementById('led-MIC').classList.add('on');
      NA.toast('Mikrofon aktif — hati-hati feedback, awas volume!', 'warn', 4200);
      this.applyGains();
    } catch (e) {
      NA.toast('Gagal akses mikrofon: ' + e.message, 'err');
    }
  },

  buildMaster() {
    const s = document.createElement('div');
    s.className = 'strip master';
    s.innerHTML = '<div class="strip-name"><span class="strip-led on"></span>MASTER</div>';
    const l = document.createElement('div');
    l.className = 'master-lr';
    s.appendChild(l);
    this.meters.ML = NA.mkMeter(l, { height: 130 });
    const r = document.createElement('div');
    r.className = 'master-lr';
    s.appendChild(r);
    this.meters.MR = NA.mkMeter(r, { height: 130 });
    const fh = document.createElement('div');
    fh.style.display = 'flex';
    fh.style.alignItems = 'center';
    fh.style.justifyContent = 'center';
    fh.style.flexDirection = 'column';
    fh.style.width = '100%';
    s.appendChild(fh);
    this.faders.MASTER = NA.mkFader(fh, {
      label: 'MASTER', min: -40, max: 10, value: 0, def: 0,
      fmt: v => v <= -39.5 ? '-∞' : NA.fmtDb(v, 0),
      onChange: v => { this.master = v; this.applyGains(); }
    });
    return s;
  },

  anySolo() {
    return ['A', 'B', 'MIC'].some(id => this.ch[id].solo);
  },

  applyGains() {
    if (!NA.audio.ready) return;
    const solo = this.anySolo();
    const xfG = { A: Math.cos(this.xf * Math.PI / 2), B: Math.cos((1 -this.xf) * Math.PI / 2) };
    /* curve crossfade: xfG= 1 → 0 halus mulus */

    ['A', 'B', 'MIC'].forEach(id => {
      const ch = NA.audio.channels[id], p = this.ch[id];
      if (!ch) return;
      const g = (p.mute || (solo && !p.solo)) ? 0 : 1;
      ch.trim.gain.value = NA.db2g(p.trim);
      ch.hi.gain.value = p.hi;
      ch.mid.gain.value = p.mid;
      ch.lo.gain.value = p.lo;
      if (ch.pan.pan) ch.pan.pan.value = p.pan;
      ch.faderG.gain.value = NA.db2g(p.fader);
      ch.muteG.gain.value = g;
      ch.xfG.gain.value = id === 'MIC' ? 1 : xfG[id];
      NA.audio.applyChannelGain(id, NA.db2g(p.fader) * g * (id === 'MIC' ? 1 : xfG[id]));
    });
    NA.audio.masterGain.gain.value = NA.db2g(this.master);
  },

  getParams() {
    return {
      channels: {
        A: { ...this.ch.A }, B: { ...this.ch.B }, MIC: { ...this.ch.MIC }
      },
      xf: this.xf, master: this.master
    };
  },

  tick() {
    /* meter per channel dari analyser */
    if (!NA.audio.ready) return;
    const tdl = new Float32Array(NA.audio.ana.L.fftSize);
    ['A', 'B', 'MIC'].forEach(id => {
      const ch = NA.audio.channels[id];
      const m = this.meters[id];
      if (!ch || !m) return;
      ch.analyser.getFloatTimeDomainData(tdl);
      let sum = 0;
      for (let i = 0; i < tdl.length; i++) sum += tdl[i] * tdl[i];
      m.set(Math.sqrt(sum / tdl.length) * 2.4);
    });
    this.meters.ML && this.meters.ML.set(NA.audio.state.levelL * 1.4, NA.audio.state.peakL);
    this.meters.MR && this.meters.MR.set(NA.audio.state.levelR * 1.4, NA.audio.state.peakR);
  }
};
