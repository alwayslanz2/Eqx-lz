/* ============================================================
   NindyAudio PRO — audio-engine.js
   Web Audio graph: decks → mixer channels → EQ → crossover → power amp → master
   + analysers, beat/BPM detector, render offline WAV, live recorder
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.audio = {
  ctx: null,
  ready: false,
  mixBus: null,
  chainInput: null, chainOutput: null, chain: null,   // tone chain (eq+xover+amp)
  masterGain: null, splitter: null, recDest: null,
  ana: {},            // {vis, beat, L, R}
  channels: {},       // A / B / MIC
  micStream: null,
  state: {
    bands: { low: 0, mid: 0, high: 0 },       // 0..1 smoothed
    rawBands: { low: 0, mid: 0, high: 0 },
    levelL: 0, levelR: 0, peakL: 0, peakR: 0,
    beat: false, beatEnv: 0, bpm: 0,
    running: false
  },
  _beatHist: [], _beatTimes: [], _lastBeat: 0, _simBeat: 0, _simTimer: null,

  /* ---------------- init ---------------- */
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { NA.toast('Browser tidak mendukung Web Audio API', 'err'); return; }
    this.ctx = new AC();

    this.mixBus = this.ctx.createGain();

    /* tone chain (macro+EQ → crossover → power amp) dibangun dengan parameter awal */
    this.chain = this.buildToneChain(this.ctx, this.currentToneParams());
    this.chainInput = this.chain.input;
    this.chainOutput = this.chain.output;
    this.mixBus.connect(this.chainInput);

    /* master */
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = NA.db2g(-1.4); // ~85%
    this.chainOutput.connect(this.masterGain);

    /* analysers */
    const mk = (fft, smooth) => {
      const a = this.ctx.createAnalyser();
      a.fftSize = fft; a.smoothingTimeConstant = smooth;
      return a;
    };
    this.ana.vis = mk(2048, 0.8);
    this.ana.beat = mk(2048, 0.0);
    this.ana.L = mk(1024, 0.1);
    this.ana.R = mk(1024, 0.1);

    this.splitter = this.ctx.createChannelSplitter(2);
    this.merger = this.ctx.createChannelMerger(2);
    this.masterGain.connect(this.splitter);
    this.splitter.connect(this.merger, 0, 0);
    this.splitter.connect(this.merger, 1, 1);
    this.merger.connect(this.ctx.destination);
    this.masterGain.connect(this.ana.vis);
    this.masterGain.connect(this.ana.beat);
    this.splitter.connect(this.ana.L, 0);
    this.splitter.connect(this.ana.R, 1);

    /* live recorder destination */
    try {
      this.recDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recDest);
    } catch (e) { this.recDest = null; }

    /* channels */
    ['A', 'B', 'MIC'].forEach(id => this.createChannel(id));
    this.channels.MIC.muteG.gain.value = 0; // mic default mute (feedback safety)

    this.ready = true;
    NA.setStatus('Engine audio siap. Muat sumber lalu tekan PLAY.');
  },

  ensureRun() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    this.state.running = this.ctx && this.ctx.state === 'running';
  },

  /* ---------------- channel strips ---------------- */
  createChannel(id) {
    if (!this.ctx || this.channels[id]) return this.channels[id];
    const c = this.ctx;
    const ch = {
      id,
      input: c.createGain(),
      trim: c.createGain(),
      hi: c.createBiquadFilter(),
      mid: c.createBiquadFilter(),
      lo: c.createBiquadFilter(),
      pan: c.createStereoPanner ? c.createStereoPanner() : c.createPanner(),
      faderG: c.createGain(),
      muteG: c.createGain(),
      xfG: c.createGain(),
      analyser: (() => { const a = c.createAnalyser(); a.fftSize = 512; a.smoothingTimeConstant = 0.4; return a; })(),
      srcNode: null // untuk deck
    };
    ch.hi.type = 'highshelf'; ch.hi.frequency.value = 8000;
    ch.mid.type = 'peaking'; ch.mid.frequency.value = 1000; ch.mid.Q.value = 0.8;
    ch.lo.type = 'lowshelf'; ch.lo.frequency.value = 200;

    ch.input.connect(ch.trim);
    ch.trim.connect(ch.hi); ch.hi.connect(ch.mid); ch.mid.connect(ch.lo);
    ch.lo.connect(ch.pan); ch.pan.connect(ch.faderG);
    ch.faderG.connect(ch.muteG); ch.muteG.connect(ch.xfG);
    ch.xfG.connect(ch.analyser); ch.analyser.connect(this.mixBus);
    this.channels[id] = ch;
    return ch;
  },

  attachDeck(id, el) {
    const ch = this.channels[id];
    if (!ch || !this.ctx) return null;
    if (ch.srcNode) { try { ch.srcNode.disconnect(); } catch (e) {} }
    ch.srcNode = this.ctx.createMediaElementSource(el);
    ch.srcNode.connect(ch.input);
    return ch.srcNode;
  },

  attachMic() {
    return navigator.mediaDevices ? navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true }
    }) : Promise.reject(new Error('tidak didukung'));
  },

  setMicStream(stream) {
    this.micStream = stream;
    const ch = this.channels.MIC;
    if (ch.micNode) { try { ch.micNode.disconnect(); } catch (e) {} }
    ch.micNode = this.ctx.createMediaStreamSource(stream);
    ch.micNode.connect(ch.input);
  },

  /* dipanggil mixer saat gain channel berubah — teruskan ke deck embed/direct */
  applyChannelGain(id, linearGain) {
    const d = NA.sources && NA.sources.decks ? NA.sources.decks[id] : null;
    if (!d) return;
    const g = NA.clamp(linearGain, 0, 1);
    if (d.mode === 'direct' && d.el) d.el.volume = g;
    else if (d.mode === 'direct' && d.el) d.el.volume = g;
    if (d.mode === 'embed' && d.provider === 'yt' && d.api && d.api.setVolume) {
      try { d.api.setVolume(Math.round(g * 100)); } catch (e) {}
    }
  },

  /* ============================================================
     TONE CHAIN — eq macro + 10 band + crossover + power amp
     dipakai live maupun offline render
     ============================================================ */
  buildToneChain(ctx, params) {
    const p = params;
    const nodes = { macro: [], eq: [] };

    const input = ctx.createGain();
    const output = ctx.createGain();

    /* macro tone */
    const mLo = ctx.createBiquadFilter(); mLo.type = 'lowshelf'; mLo.frequency.value = 120;
    const mMid = ctx.createBiquadFilter(); mMid.type = 'peaking'; mMid.frequency.value = 1000; mMid.Q.value = 0.7;
    const mHi = ctx.createBiquadFilter(); mHi.type = 'highshelf'; mHi.frequency.value = 8000;
    nodes.macro = [mLo, mMid, mHi];

    /* 10-band graphic EQ */
    const freqs = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    const eqF = freqs.map(f => {
      const b = ctx.createBiquadFilter();
      b.type = 'peaking'; b.frequency.value = f; b.Q.value = 1.1;
      return b;
    });
    nodes.eq = eqF;

    /* crossover — node tetap, koneksi diatur ulang oleh update() */
    const xIn = ctx.createGain();
    const xSum = ctx.createGain();
    const direct = ctx.createGain(); direct.gain.value = 1;
    const mkBq = () => ctx.createBiquadFilter();
    const bands = {
      low:  { hp: mkBq(), hp2: mkBq(), lp: mkBq(), lp2: mkBq(), out: ctx.createGain(), ana: null, inv: false },
      mid:  { hp: mkBq(), hp2: mkBq(), lp: mkBq(), lp2: mkBq(), out: ctx.createGain(), ana: null, inv: false },
      high: { hp: mkBq(), hp2: mkBq(), lp: mkBq(), lp2: mkBq(), out: ctx.createGain(), ana: null, inv: false }
    };
    ['low', 'mid', 'high'].forEach(k => {
      const b = bands[k];
      b.out.gain.value = 1;
    });

    /* power amp */
    const ampIn = ctx.createGain();
    const limiter = ctx.createWaveShaper();
    const ampOut = ctx.createGain();
    nodes.limiter = limiter;

    /* wiring tetap */
    input.connect(mLo); mLo.connect(mMid); mMid.connect(mHi); mHi.connect(eqF[0]);
    for (let i = 0; i < eqF.length - 1; i++) eqF[i].connect(eqF[i + 1]);
    eqF[eqF.length - 1].connect(xIn);
    xIn.connect(direct); direct.connect(xSum);
    xSum.connect(ampIn); ampIn.connect(limiter); limiter.connect(ampOut);
    ampOut.connect(output);

    const setLimCurve = (shaper, on) => {
      const n = 1024, curve = new Float32Array(n);
      const drive = 2.2;
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1) * 2 - 1;
        curve[i] = on ? Math.tanh(drive * x) / Math.tanh(drive) : x;
      }
      shaper.curve = curve;
      shaper.oversample = '2x';
    };

    const chain = {
      input, output, nodes, bands, ctx,
      update(p) {
        /* macro + eq */
        mLo.gain.value = p.eq.macro.low;
        mMid.gain.value = p.eq.macro.mid;
        mHi.gain.value = p.eq.macro.high;
        p.eq.bands.forEach((g, i) => eqF[i].gain.value = g);
        /* crossover */
        const x = p.xover;
        const fLM = x.fLM, fMH = x.fMH, n = x.slope >= 24 ? 2 : 1;
        const setBq = (b, type, f) => { b.type = type; b.frequency.value = f; b.Q.value = 0.707; };
        // low: lowpass @fLM
        setBq(bands.low.lp, 'lowpass', fLM); setBq(bands.low.lp2, 'lowpass', fLM);
        // mid: highpass @fLM + lowpass @fMH
        setBq(bands.mid.hp, 'highpass', fLM); setBq(bands.mid.hp2, 'highpass', fLM);
        setBq(bands.mid.lp, 'lowpass', fMH); setBq(bands.mid.lp2, 'lowpass', fMH);
        // high: highpass @fMH
        setBq(bands.high.hp, 'highpass', fMH); setBq(bands.high.hp2, 'highpass', fMH);

        const reconnect = () => {
          try { xIn.disconnect(); } catch (e) {}
          ['low', 'mid', 'high'].forEach(k => { try { bands[k].out.disconnect(); } catch (e) {} });
          ['low', 'mid', 'high'].forEach(k => {
            const b = bands[k];
            ['lp', 'lp2', 'hp', 'hp2'].forEach(f => { try { b[f].disconnect(); } catch (e) {} });
          });
          if (x.mode === 'full') {
            xIn.connect(direct); direct.connect(xSum);
            ['low','mid','high'].forEach(k=>{ if (bands[k].ana) bands[k].out.connect(bands[k].ana); });
            return;
          }
          direct.disconnect();
          const wireBand = (k, filters) => {
            const b = bands[k];
            xIn.connect(filters[0]);
            for (let i = 0; i < filters.length - 1; i++) filters[i].connect(filters[i + 1]);
            filters[filters.length - 1].connect(b.out);
            b.out.connect(xSum);
            if (b.ana) b.out.connect(b.ana); /* jaga tap analyser utk meter */
          };
          if (x.mode === '2way') {
            wireBand('low', n === 2 ? [bands.low.lp, bands.low.lp2] : [bands.low.lp]);
            wireBand('high', n === 2 ? [bands.high.hp, bands.high.hp2] : [bands.high.hp]);
          } else {
            wireBand('low', n === 2 ? [bands.low.lp, bands.low.lp2] : [bands.low.lp]);
            wireBand('mid', n === 2 ? [bands.mid.hp, bands.mid.hp2, bands.mid.lp, bands.mid.lp2] : [bands.mid.hp, bands.mid.lp]);
            wireBand('high', n === 2 ? [bands.high.hp, bands.high.hp2] : [bands.high.hp]);
          }
        };
        /* gain / mute / invert tiap band */
        ['low', 'mid', 'high'].forEach(k => {
          const bp = x.bands[k];
          const g = bp.mute ? 0 : (bp.inv ? -1 : 1) * NA.db2g(bp.gain);
          bands[k].out.gain.value = g;
        });
        reconnect();
        /* amp */
        ampIn.gain.value = NA.db2g(p.amp.in);
        ampOut.gain.value = NA.db2g(p.amp.out);
        setLimCurve(limiter, p.amp.limiter);
      },
      /* frequency response utk gambar kurva crossover */
      response(freqArray) {
        const magOf = b => {
          const m = new Float32Array(freqArray.length), ph = new Float32Array(freqArray.length);
          b.getFrequencyResponse(freqArray, m, ph);
          return m;
        };
        const prod = (arrs) => {
          const out = new Float32Array(freqArray.length);
          for (let i = 0; i < freqArray.length; i++) {
            let v = 1;
            for (const a of arrs) v *= a[i];
            out[i] = v;
          }
          return out;
        };
        const dB = m => { const o = new Float32Array(m.length); for (let i = 0; i < m.length; i++) o[i] = 20 * Math.log10(Math.max(m[i], 1e-6)); return o; };
        const p = this._params ? this._params.xover : { mode: '2way', bands: { low: { gain: 0, mute: false }, mid: { gain: 0, mute: false }, high: { gain: 0, mute: false } } };
        const res = {};
        res.low = dB(prod([magOf(bands.low.lp), magOf(bands.low.lp2)]));
        res.high = dB(prod([magOf(bands.high.hp), magOf(bands.high.hp2)]));
        res.mid = dB(prod([magOf(bands.mid.hp), magOf(bands.mid.hp2), magOf(bands.mid.lp), magOf(bands.mid.lp2)]));
        const gOf = k => p.bands[k].mute ? -90 : p.bands[k].gain;
        const sum = new Float32Array(freqArray.length);
        for (let i = 0; i < freqArray.length; i++) {
          let acc = 0;
          if (p.mode === 'full') acc = 1;
          else {
            acc += Math.pow(10, (res.low[i] + gOf('low')) / 20);
            if (p.mode === '3way') acc += Math.pow(10, (res.mid[i] + gOf('mid')) / 20);
            acc += Math.pow(10, (res.high[i] + gOf('high')) / 20);
          }
          sum[i] = 20 * Math.log10(Math.max(acc, 1e-6));
        }
        res.sum = sum;
        return res;
      },
      _params: null
    };
    chain.update(p);
    chain._params = p;
    return chain;
  },

  currentToneParams() {
    return {
      eq: NA.eq ? NA.eq.getParams() : { macro: { low: 0, mid: 0, high: 0 }, bands: new Array(10).fill(0) },
      xover: NA.xover ? NA.xover.getParams() : { mode: '2way', fLM: 100, fMH: 3500, slope: 24, bands: { low: { gain: 0, mute: false, inv: false }, mid: { gain: 0, mute: false, inv: false }, high: { gain: 0, mute: false, inv: false } } },
      amp: NA.amp ? NA.amp.getParams() : { in: 0, out: 0, limiter: true }
    };
  },

  refreshToneChain() {
    if (!this.chain) return;
    const p = this.currentToneParams();
    this.chain.update(p);
    this.chain._params = p;
    if (NA.xover && NA.xover.drawCurve) NA.xover.drawCurve();
  },

  /* ============================================================
     TICK — dipanggil tiap frame dari app.js
     ============================================================ */
  tick(now) {
    const st = this.state;
    st.running = this.ctx && this.ctx.state === 'running';
    st.beat = false;
    if (!this.ctx) { st.beatEnv *= 0.92; return; }

    /* --- bands dari vis analyser --- */
    const sr = this.ctx.sampleRate, binHz = sr / this.ana.vis.fftSize;
    const fd = new Uint8Array(this.ana.vis.frequencyBinCount);
    this.ana.vis.getByteFrequencyData(fd);
    const avgRange = (f1, f2) => {
      let a = 0, b = 0;
      const i1 = Math.max(1, Math.floor(f1 / binHz)), i2 = Math.min(fd.length - 1, Math.ceil(f2 / binHz));
      for (let i = i1; i <= i2; i++) { a += fd[i]; b++; }
      return b ? a / b / 255 : 0;
    };
    const raw = {
      low: avgRange(25, 150),
      mid: avgRange(150, 2000),
      high: avgRange(2000, 16000)
    };
    st.rawBands = raw;
    st.bands.low = NA.lerp(st.bands.low, raw.low, 0.5);
    st.bands.mid = NA.lerp(st.bands.mid, raw.mid, 0.5);
    st.bands.high = NA.lerp(st.bands.high, raw.high, 0.5);

    /* --- beat detection dari beat analyser --- */
    const bd = new Uint8Array(this.ana.beat.frequencyBinCount);
    this.ana.beat.getByteFrequencyData(bd);
    const binHzB = sr / this.ana.beat.fftSize;
    const i1 = Math.max(1, Math.floor(30 / binHzB)), i2 = Math.min(bd.length - 1, Math.ceil(150 / binHzB));
    let e = 0, cnt = 0;
    for (let i = i1; i <= i2; i++) { e += bd[i]; cnt++; }
    e = cnt ? (e / cnt / 255) : 0;

    this._beatHist.push(e);
    if (this._beatHist.length > 60) this._beatHist.shift();
    const hAvg = this._beatHist.reduce((a, b) => a + b, 0) / this._beatHist.length;
    const sens = (NA.light && NA.light.sens ? NA.light.sens : 1.4);
    if (e > 0.015 && e > hAvg * sens && now - this._lastBeat > 240) {
      st.beat = true;
      st.beatEnv = 1;
      const iv = now - this._lastBeat;
      this._lastBeat = now;
      if (iv > 260 && iv < 1500) {
        this._beatTimes.push(iv);
        if (this._beatTimes.length > 12) this._beatTimes.shift();
        const sorted = [...this._beatTimes].sort((a, b) => a - b);
        const med = sorted[Math.floor(sorted.length / 2)];
        let bpm = 60000 / med;
        if (bpm >= 60 && bpm <= 220) st.bpm = Math.round(NA.lerp(st.bpm || bpm, bpm, 0.3));
      }
    }
    st.beatEnv *= 0.9;

    /* --- sim beat (untuk mode embed / tanpa sumber) --- */
    const simActive = NA.light && NA.light.syncMode !== 'audio' && NA.light.simRunning;
    if (simActive) {
      const period = 60000 / (NA.light.simBPM || 120);
      if (now - this._simBeat > period) {
        this._simBeat = now;
        if (NA.light.syncMode !== 'audio') { st.beat = true; st.beatEnv = 1; }
        /* fake bands utk visualizer/visual embed */
        st.rawBands = {
          low: 0.35 + Math.random() * 0.5,
          mid: 0.25 + Math.random() * 0.45,
          high: 0.2 + Math.random() * 0.4
        };
      }
    }

    /* --- level L/R utk meter & watt --- */
    const tdL = new Float32Array(this.ana.L.fftSize);
    const tdR = new Float32Array(this.ana.R.fftSize);
    this.ana.L.getFloatTimeDomainData(tdL);
    this.ana.R.getFloatTimeDomainData(tdR);
    const rms = arr => { let s = 0; for (let i = 0; i < arr.length; i++) s += arr[i] * arr[i]; return Math.sqrt(s / arr.length); };
    st.levelL = rms(tdL); st.levelR = rms(tdR);
    let pL = 0, pR = 0;
    for (let i = 0; i < tdL.length; i++) { const a = Math.abs(tdL[i]); if (a > pL) pL = a; const b = Math.abs(tdR[i]); if (b > pR) pR = b; }
    st.peakL = pL; st.peakR = pR;
  },

  /* ============================================================
     OFFLINE RENDER → WAV
     ============================================================ */
  async renderMixdown(deckId) {
    const d = NA.sources && NA.sources.decks[deckId];
    if (!d || !d.buffer) throw new Error('Sumber tidak punya buffer audio (perlu file / URL CORS).');
    const buf = d.buffer;
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new OC(2, Math.ceil(buf.duration * buf.sampleRate) + 3000, buf.sampleRate);
    const src = off.createBufferSource();
    src.buffer = buf;

    /* channel strip deck (trim, hi/mid/lo, pan, fader, crossfade) */
    const mp = NA.mixer ? NA.mixer.getParams() : null;
    const chp = mp ? mp.channels[deckId] : { trim: 0, hi: 0, mid: 0, lo: 0, pan: 0, fader: 0 };
    const xfp = mp ? mp.xf : 0.5;
    const xf = deckId === 'A' ? 1 - xfp : xfp; /* posisi crossfader utk deck ini */
    const trim = off.createGain(); trim.gain.value = NA.db2g(chp.trim);
    const hi = off.createBiquadFilter(); hi.type = 'highshelf'; hi.frequency.value = 8000; hi.gain.value = chp.hi;
    const mid = off.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.8; mid.gain.value = chp.mid;
    const lo = off.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 200; lo.gain.value = chp.lo;
    const pan = off.createStereoPanner ? off.createStereoPanner() : null;
    if (pan) pan.pan.value = chp.pan;
    const fad = off.createGain(); fad.gain.value = NA.db2g(chp.fader) * xf;

    const chain = this.buildToneChain(off, this.currentToneParams());
    const mg = off.createGain(); mg.gain.value = NA.db2g(mp ? mp.master : 0);

    src.connect(trim); trim.connect(hi); hi.connect(mid); mid.connect(lo);
    if (pan) { lo.connect(pan); pan.connect(fad); } else lo.connect(fad);
    fad.connect(chain.input); chain.output.connect(mg); mg.connect(off.destination);
    src.start();

    const rendered = await off.startRendering();
    return this.encodeWav(rendered);
  },

  encodeWav(buffer) {
    const nCh = buffer.numberOfChannels, len = buffer.length, sr = buffer.sampleRate;
    const bytes = 44 + len * nCh * 2;
    const ab = new ArrayBuffer(bytes), dv = new DataView(ab);
    const wstr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    wstr(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
    wstr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nCh, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * nCh * 2, true); dv.setUint16(32, nCh * 2, true); dv.setUint16(34, 16, true);
    wstr(36, 'data'); dv.setUint32(40, len * nCh * 2, true);
    const chans = [];
    for (let c = 0; c < nCh; c++) chans.push(buffer.getChannelData(c));
    let o = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < nCh; c++) {
        let v = Math.max(-1, Math.min(1, chans[c][i]));
        dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7FFF, true);
        o += 2;
      }
    }
    return new Blob([ab], { type: 'audio/wav' });
  },

  /* ============================================================
     LIVE RECORDER (master out → webm)
     ============================================================ */
  _rec: null,
  startRec() {
    if (!this.ctx || !this.recDest) return null;
    if (!window.MediaRecorder) { NA.toast('Browser tidak mendukung MediaRecorder', 'err'); return null; }
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
    const rec = new MediaRecorder(this.recDest.stream, { mimeType: mime, audioBitsPerSecond: 192000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nindyaudio-live-' + Date.now() + '.webm';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      NA.toast('Rekaman master tersimpan (webm)', 'ok');
    };
    rec.start(500);
    this._rec = rec;
    return rec;
  },
  stopRec() { if (this._rec && this._rec.state !== 'inactive') this._rec.stop(); this._rec = null; }
};
