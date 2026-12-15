/* ============================================================
   NindyAudio PRO — sources.js
   Source player: FILE (mp3/mp4/...), URL langsung, YouTube embed, TikTok embed
   + transport, media screen, visualizer (bars / wave / circle)
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.sources = {
  activeDeck: 'A',
  visMode: 'bars',
  decks: null,
  _seekDrag: false,

  init() {
    const mkDeck = id => ({
      id, kind: null, mode: null, provider: null,
      elGraph: document.getElementById('video-' + id.toLowerCase()),
      elDirect: document.getElementById('vdirect-' + id.toLowerCase()),
      el: null, attached: false,
      api: null, embedMount: null,
      buffer: null, fileObj: null,
      title: '— tidak ada sumber —',
      loop: false, srcTab: 'file',
      loading: false
    });
    this.decks = { A: mkDeck('A'), B: mkDeck('B') };

    /* events kedua elemen per deck */
    ['A', 'B'].forEach(id => {
      const d = this.decks[id];
      [d.elGraph, d.elDirect].forEach(el => {
        el.addEventListener('loadedmetadata', () => this.applyScreen());
        el.addEventListener('ended', () => { this.updateTransport(); });
        el.addEventListener('play', () => this.updateTransport());
        el.addEventListener('pause', () => this.updateTransport());
        el.addEventListener('emptied', () => this.applyScreen());
      });
    });

    this.wireTabs();
    this.wireTransport();
    this.wireVisualizer();
    this.updateNowPlaying();
    this.applyScreen();
  },

  /* ---------------- UI wiring ---------------- */
  wireTabs() {
    document.querySelectorAll('.src-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.src;
        this.decks[this.activeDeck].srcTab = src;
        this.showSrcPanel(src);
      });
    });

    document.getElementById('deck-a').addEventListener('click', () => this.setDeck('A'));
    document.getElementById('deck-b').addEventListener('click', () => this.setDeck('B'));

    document.getElementById('btn-browse').addEventListener('click', () => document.getElementById('file-input').click());
    const fi = document.getElementById('file-input');
    fi.addEventListener('change', () => { if (fi.files[0]) this.loadFile(this.activeDeck, fi.files[0]); fi.value = ''; });

    const dz = document.getElementById('drop-zone');
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag'); }));
    dz.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) this.loadFile(this.activeDeck, f); });

    document.getElementById('url-load').addEventListener('click', () => this.loadUrl(this.activeDeck, document.getElementById('url-input').value.trim()));
    document.getElementById('url-input').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('url-load').click(); });

    document.getElementById('yt-load').addEventListener('click', () => this.loadYT(this.activeDeck, document.getElementById('yt-input').value.trim()));
    document.getElementById('yt-input').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('yt-load').click(); });

    document.getElementById('tt-load').addEventListener('click', () => this.loadTT(this.activeDeck, document.getElementById('tt-input').value.trim()));
    document.getElementById('tt-input').addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('tt-load').click(); });
  },

  showSrcPanel(src) {
    document.querySelectorAll('.src-tab').forEach(b => b.classList.toggle('active', b.dataset.src === src));
    ['file', 'url', 'yt', 'tt'].forEach(s => {
      const p = document.getElementById('src-panel-' + s);
      if (p) p.hidden = s !== src;
    });
  },

  setDeck(id) {
    this.activeDeck = id;
    document.getElementById('deck-a').classList.toggle('active', id === 'A');
    document.getElementById('deck-b').classList.toggle('active', id === 'B');
    document.getElementById('screen-tag').textContent = 'DECK ' + id;
    this.showSrcPanel(this.decks[id].srcTab);
    this.updateNowPlaying();
    this.updateTransport();
    this.applyScreen();
  },

  /* ---------------- transport ---------------- */
  wireTransport() {
    document.getElementById('btn-play').addEventListener('click', () => this.play());
    document.getElementById('btn-pause').addEventListener('click', () => this.pause());
    document.getElementById('btn-stop').addEventListener('click', () => this.stop());
    document.getElementById('btn-loop').addEventListener('click', () => this.toggleLoop());
    document.getElementById('btn-rec').addEventListener('click', () => this.toggleRec());

    const seek = document.getElementById('seek-bar');
    seek.addEventListener('pointerdown', () => this._seekDrag = true);
    seek.addEventListener('pointerup', () => this._seekDrag = false);
    seek.addEventListener('input', () => this.seekTo(seek.value / 1000));
  },

  play() {
    NA.audio.ensureRun();
    const d = this.decks[this.activeDeck];
    if (!d.kind) { NA.toast('Muat sumber dulu (FILE / URL / YouTube / TikTok)', 'warn'); return; }
    if (d.mode === 'embed' && d.provider === 'yt' && d.api) { d.api.playVideo(); }
    else if (d.el) d.el.play().catch(() => NA.toast('Klik sekali lagi untuk izinkan autoplay', 'warn'));
  },
  pause() {
    const d = this.decks[this.activeDeck];
    if (d.mode === 'embed' && d.provider === 'yt' && d.api) d.api.pauseVideo();
    else if (d.el) d.el.pause();
  },
  stop() {
    const d = this.decks[this.activeDeck];
    if (d.mode === 'embed' && d.provider === 'yt' && d.api) { try { d.api.stopVideo(); } catch (e) {} }
    else if (d.el) { d.el.pause(); d.el.currentTime = 0; }
  },
  toggleLoop() {
    const d = this.decks[this.activeDeck];
    d.loop = !d.loop;
    if (d.el) d.el.loop = d.loop;
    document.getElementById('btn-loop').classList.toggle('on', d.loop);
    NA.toast('Loop DECK ' + this.activeDeck + (d.loop ? ' ON' : ' OFF'));
  },
  seekTo(frac) {
    const d = this.decks[this.activeDeck];
    if (d.mode === 'embed' && d.provider === 'yt' && d.api) {
      try { d.api.seekTo(frac * d.api.getDuration(), true); } catch (e) {}
    } else if (d.el && isFinite(d.el.duration) && d.el.duration > 0) {
      d.el.currentTime = frac * d.el.duration;
    }
  },

  _recT0: 0, _recTimer: null,
  toggleRec() {
    const btn = document.getElementById('btn-rec');
    if (NA.audio._rec) {
      NA.audio.stopRec();
      btn.classList.remove('on');
      clearInterval(this._recTimer);
      document.getElementById('rec-time').textContent = '';
      return;
    }
    NA.audio.ensureRun();
    if (NA.audio.startRec()) {
      btn.classList.add('on');
      this._recT0 = Date.now();
      this._recTimer = setInterval(() => {
        const s = Math.floor((Date.now() - this._recT0) / 1000);
        document.getElementById('rec-time').textContent = NA.fmtTime(s);
      }, 500);
    }
  },

  isPlaying(d) {
    d = d || this.decks[this.activeDeck];
    if (d.mode === 'embed') {
      if (d.provider === 'yt' && d.api) { try { return d.api.getPlayerState() === 1; } catch (e) { return false; } }
      return true; /* tt: tidak bisa dipantau */
    }
    return d.el ? (!d.el.paused && !d.el.ended) : false;
  },

  updateTransport() {
    const d = this.decks[this.activeDeck];
    const cur = document.getElementById('time-cur'), dur = document.getElementById('time-dur');
    let t = 0, T = 0;
    if (d.mode === 'embed' && d.provider === 'yt' && d.api) {
      try { t = d.api.getCurrentTime() || 0; T = d.api.getDuration() || 0; } catch (e) {}
    } else if (d.el) {
      t = d.el.currentTime || 0; T = d.el.duration || 0;
    }
    cur.textContent = NA.fmtTime(t);
    dur.textContent = isFinite(T) ? NA.fmtTime(T) : 'LIVE';
    if (!this._seekDrag && T > 0) {
      const seek = document.getElementById('seek-bar');
      seek.value = Math.round(t / T * 1000);
      NA.rangeFill(seek);
    }
    const canCtl = !!d.kind && !(d.mode === 'embed' && d.provider === 'tt');
    ['btn-play', 'btn-pause', 'btn-stop', 'btn-loop'].forEach(id => document.getElementById(id).disabled = !canCtl);
  },

  tick(now) { /* dipanggil RAF — ringan saja */
    this.updateTransport();
  },

  /* ---------------- loaders ---------------- */
  async loadFile(deckId, file) {
    const d = this.decks[deckId];
    NA.audio.ensureRun();
    d.kind = 'file'; d.mode = 'graph'; d.provider = null; d.fileObj = file; d.buffer = null;
    d.title = file.name;
    this._resetEmbed(d);

    const el = d.elGraph;
    if (d.el && d.el !== el) { try { d.el.pause(); d.el.removeAttribute('src'); d.el.load(); } catch (e) {} }
    d.el = el;
    el.src = URL.createObjectURL(file);
    el.loop = d.loop;
    if (!d.attached) { NA.audio.attachDeck(deckId, el); d.attached = true; }

    document.getElementById('file-name').innerHTML = 'DECK ' + deckId + ': <b>' + file.name + '</b> (' + (file.size / 1048576).toFixed(1) + ' MB)';
    this.updateNowPlaying();
    this.applyScreen();
    el.play().catch(() => {});
    NA.toast('DECK ' + deckId + ' memuat: ' + file.name, 'ok');

    /* decode audio untuk fitur render (async, file < 150MB) */
    if (file.size < 150 * 1048576) {
      try {
        const ab = await file.arrayBuffer();
        if (NA.audio.ctx) d.buffer = await NA.audio.ctx.decodeAudioData(ab);
      } catch (e) { d.buffer = null; /* video codec yg tak ter-decode: render off */ }
    }
  },

  async loadUrl(deckId, url) {
    if (!url) return;
    const d = this.decks[deckId];
    NA.audio.ensureRun();
    NA.toast('Mengambil URL...');
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const ab = await res.arrayBuffer();
      let buffer = null;
      try { buffer = NA.audio.ctx.decodeAudioData(ab.slice(0)); } catch (e) {}

      d.kind = 'url'; d.mode = 'graph'; d.provider = null; d.fileObj = null;
      d.buffer = buffer; d.title = url.split('/').pop() || url;
      this._resetEmbed(d);
      const el = d.elGraph;
      if (d.el && d.el !== el) { try { d.el.pause(); d.el.removeAttribute('src'); d.el.load(); } catch (e) {} }
      d.el = el;
      el.src = URL.createObjectURL(new Blob([ab]));
      el.loop = d.loop;
      if (!d.attached) { NA.audio.attachDeck(deckId, el); d.attached = true; }
      this.updateNowPlaying(); this.applyScreen();
      el.play().catch(() => {});
      NA.toast('DECK ' + deckId + ' siap — mode GRAPH (efek penuh)', 'ok');
    } catch (e) {
      /* CORS gagal → mode DIRECT via elemen terpisah (tanpa efek) */
      d.kind = 'url'; d.mode = 'direct'; d.provider = null; d.buffer = null; d.fileObj = null;
      d.title = url.split('/').pop() || url;
      this._resetEmbed(d);
      const el = d.elDirect;
      if (d.el && d.el !== el) { try { d.el.pause(); d.el.removeAttribute('src'); d.el.load(); } catch (err) {} }
      d.el = el;
      el.crossOrigin = null;
      el.src = url;
      el.loop = d.loop;
      this.updateNowPlaying(); this.applyScreen();
      el.play().catch(() => NA.toast('Browser menolak memutar URL ini', 'err'));
      NA.toast('Mode DIRECT — URL tanpa CORS: putar tanpa efek EQ', 'warn', 5000);
    }
  },

  async loadYT(deckId, url) {
    if (!url) return;
    const id = this.parseYT(url);
    if (!id) { NA.toast('URL YouTube tidak dikenali', 'err'); return; }
    const d = this.decks[deckId];
    NA.audio.ensureRun();
    const YT = await this.ytApi();
    if (!YT) { NA.toast('YouTube API gagal dimuat (cek koneksi internet)', 'err'); return; }

    d.kind = 'yt'; d.mode = 'embed'; d.provider = 'yt'; d.buffer = null; d.fileObj = null;
    d.title = 'YouTube · ' + id;
    if (d.el) { try { d.el.pause(); } catch (e) {} }

    const mount = document.getElementById('yt-mount-' + deckId.toLowerCase());
    this._resetEmbed(d);
    mount.innerHTML = '';
    const host = document.createElement('div');
    host.id = 'yt-host-' + deckId;
    mount.appendChild(host);
    d.embedMount = mount;

    d.api = new YT.Player(host.id, {
      videoId: id,
      playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3 },
      events: {
        onReady: () => {
          try {
            const vd = d.api.getVideoData();
            if (vd && vd.title) { d.title = vd.title; this.updateNowPlaying(); }
            if (NA.mixer) NA.mixer.applyGains();
            d.api.playVideo();
          } catch (e) {}
          this.applyScreen();
        },
        onStateChange: ev => {
          if (ev.data === 0 && d.loop) { d.api.seekTo(0); d.api.playVideo(); }
          this.updateTransport();
        },
        onError: () => NA.toast('Video YouTube tidak bisa diputar', 'err')
      }
    });
    this.updateNowPlaying();
    this.applyScreen();
    NA.toast('DECK ' + deckId + ' mode EMBED — lighting pakai simulasi BPM', 'warn', 4200);
  },

  async loadTT(deckId, url) {
    if (!url) return;
    let id = this.parseTT(url);
    if (!id) {
      /* coba resolve lewat oEmbed (untuk link pendek vt./vm.) */
      try {
        const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url));
        if (r.ok) {
          const j = await r.json();
          const m = (j.embed_html || '').match(/embed\/v2\/(\d+)/) || (j.embed_product_id ? [0, j.embed_product_id] : null);
          if (m) id = m[1];
          if (j.title) { this.decks[deckId]._ttTitle = j.title; }
        }
      } catch (e) {}
    }
    if (!id) { NA.toast('URL TikTok tidak dikenali — pakai URL lengkap berisi /video/<angka>', 'err', 5000); return; }

    const d = this.decks[deckId];
    d.kind = 'tt'; d.mode = 'embed'; d.provider = 'tt'; d.buffer = null; d.fileObj = null;
    d.title = d._ttTitle || ('TikTok · ' + id);
    if (d.el) { try { d.el.pause(); } catch (e) {} }
    const mount = document.getElementById('tt-mount-' + deckId.toLowerCase());
    this._resetEmbed(d);
    mount.innerHTML = '';
    const ifr = document.createElement('iframe');
    ifr.src = 'https://www.tiktok.com/embed/v2/' + id + '?lang=id';
    ifr.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
    ifr.setAttribute('allowfullscreen', '');
    mount.appendChild(ifr);
    d.embedMount = mount;
    this.updateNowPlaying();
    this.applyScreen();
    NA.toast('DECK ' + deckId + ' mode EMBED — kontrol di pemutar TikTok', 'warn', 4200);
  },

  parseYT(s) {
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  },
  parseTT(s) {
    let m = s.match(/tiktok\.com\/(?:@[^\/?#]+\/)?(?:video|photo)\/(\d+)/);
    if (m) return m[1];
    m = s.match(/embed\/v2\/(\d+)/);
    if (m) return m[1];
    return null;
  },

  _ytPromise: null,
  ytApi() {
    if (this._ytPromise) return this._ytPromise;
    this._ytPromise = new Promise(res => {
      if (window.YT && window.YT.Player) return res(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => res(null);
      document.head.appendChild(s);
      setTimeout(() => res(window.YT && window.YT.Player ? window.YT : null), 9000);
    });
    return this._ytPromise;
  },

  _resetEmbed(d) {
    if (d.provider === 'yt' && d.api) { try { d.api.destroy(); } catch (e) {} }
    d.api = null; d.provider = d.kind === 'yt' ? 'yt' : (d.kind === 'tt' ? 'tt' : null);
    if (d.embedMount && d.embedMount !== document.getElementById((d.provider === 'tt' ? 'tt' : 'yt') + '-mount-' + d.id.toLowerCase())) d.embedMount = null;
    if (d.kind !== 'yt' && d.kind !== 'tt') {
      ['yt', 'tt'].forEach(p => {
        const m = document.getElementById(p + '-mount-' + d.id.toLowerCase());
        if (m) m.innerHTML = '';
      });
      d.embedMount = null;
    }
  },

  /* ---------------- info & screen ---------------- */
  updateNowPlaying() {
    const d = this.decks[this.activeDeck];
    const badge = document.getElementById('deck-badge');
    badge.textContent = d.mode === 'embed' ? 'EMBED' : (d.mode === 'direct' ? 'DIRECT' : 'GRAPH');
    badge.className = 'np-deck ' + (d.mode === 'embed' ? 'embed' : (d.mode === 'direct' ? 'direct' : ''));
    document.getElementById('deck-title').textContent = d.kind ? (d.title || '—') : '— tidak ada sumber —';
    document.getElementById('btn-loop').classList.toggle('on', d.loop);
    NA.app && NA.app.updateEngineChip();
  },

  applyScreen() {
    const d = this.decks[this.activeDeck];
    const right = document.querySelector('.player-right');
    const ns = document.getElementById('no-signal');
    /* sembunyikan semua media */
    document.querySelectorAll('.screen video, .embed-mount').forEach(el => el.classList.remove('show'));
    ns.classList.remove('show');
    right.classList.remove('audio-mode');

    if (!d || !d.kind) { ns.classList.add('show'); ns.lastChild.textContent = 'NO SIGNAL'; return; }

    if (d.mode === 'embed') {
      if (d.embedMount) d.embedMount.classList.add('show');
      return;
    }
    if (d.el) {
      if (d.el.readyState >= 2 && d.el.videoWidth > 0) d.el.classList.add('show');
      else {
        /* audio-only → layar diganti visualizer besar */
        right.classList.add('audio-mode');
        ns.lastChild.textContent = 'AUDIO MODE — VISUALIZER';
        ns.classList.add('show');
      }
    }
  },

  /* ---------------- visualizer ---------------- */
  wireVisualizer() {
    document.querySelectorAll('.vis-mode').forEach(b => {
      b.addEventListener('click', () => {
        this.visMode = b.dataset.mode;
        document.querySelectorAll('.vis-mode').forEach(x => x.classList.toggle('active', x === b));
      });
    });
  },

  simSpectrum(now) {
    /* pola musik palsu untuk deck embed/direct */
    const st = NA.audio.state;
    const n = 64, out = new Uint8Array(n);
    const beat = st.beatEnv;
    for (let i = 0; i < n; i++) {
      const f = i / n;
      const env = Math.pow(1 - f, 1.6) * 0.75 + 0.08;
      const wob = Math.abs(Math.sin(now / 300 + i * 0.45) * Math.sin(now / 77 + i * 0.12));
      out[i] = Math.min(255, 255 * env * (0.45 + wob * 0.55) * (0.55 + beat * 0.6) * (st.rawBands.high > 0 && f > 0.75 ? 1.25 : 1));
    }
    return out;
  },

  drawVis(now) {
    const cv = document.getElementById('visualizer');
    if (!cv || cv.offsetParent === null) return; /* hidden? tetap gambar kalau terlihat saja */
    const { ctx, w, h } = NA.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);

    const d = this.decks[this.activeDeck];
    const useReal = NA.audio.ctx && d.mode !== 'embed' && d.mode !== 'direct' && d.attached;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#6C63FF';

    if (this.visMode === 'bars') {
      let data;
      if (useReal) {
        data = new Uint8Array(NA.audio.ana.vis.frequencyBinCount);
        NA.audio.ana.vis.getByteFrequencyData(data);
      } else data = this.simSpectrum(now);
      const n = 56, step = Math.floor(data.length / n) || 1;
      const bw = w / n;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (let j = 0; j < step; j++) v = Math.max(v, data[i * step + j] || 0);
        const bh = (v / 255) * (h - 8);
        const g = ctx.createLinearGradient(0, h, 0, h - bh);
        g.addColorStop(0, accent); g.addColorStop(0.7, NA.hexA(accent.length === 7 ? accent : '#6C63FF', 0.55)); g.addColorStop(1, 'rgba(255,255,255,.9)');
        ctx.fillStyle = g;
        ctx.fillRect(i * bw + 1, h - bh, bw - 2, bh);
      }
      /* garis dasar */
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.fillRect(0, h - 1, w, 1);
    } else if (this.visMode === 'wave') {
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = accent;
      ctx.beginPath();
      const N = 256;
      if (useReal) {
        const td = new Uint8Array(NA.audio.ana.vis.fftSize);
        NA.audio.ana.vis.getByteTimeDomainData(td);
        for (let i = 0; i < N; i++) {
          const v = td[Math.floor(i * td.length / N)] / 255;
          const y = h / 2 + (v - 0.5) * h * 0.9;
          i === 0 ? ctx.moveTo(0, y) : ctx.lineTo(i / N * w, y);
        }
      } else {
        const st = NA.audio.state;
        for (let i = 0; i < N; i++) {
          const t = i / N * Math.PI * 2;
          const y = h / 2 + Math.sin(t * 3 + now / 180) * h * 0.3 * (0.4 + st.beatEnv * 0.6);
          i === 0 ? ctx.moveTo(0, y) : ctx.lineTo(i / N * w, y);
        }
      }
      ctx.stroke();
    } else { /* circle */
      let data;
      if (useReal) {
        data = new Uint8Array(NA.audio.ana.vis.frequencyBinCount);
        NA.audio.ana.vis.getByteFrequencyData(data);
      } else data = this.simSpectrum(now);
      const cx = w / 2, cy = h / 2, r0 = Math.min(w, h) * 0.24;
      const n = 90;
      for (let i = 0; i < n; i++) {
        const v = data[Math.floor(i * data.length / n)] / 255;
        const a = (i / n) * Math.PI * 2 + now / 5000;
        const r1 = r0 + 2, r2 = r0 + 2 + v * (Math.min(w, h) * 0.22);
        ctx.strokeStyle = `hsla(${260 - v * 80}, 80%, ${45 + v * 25}%, ${0.35 + v * 0.65})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, r0 + (NA.audio.state.beatEnv * 4), 0, Math.PI * 2); ctx.stroke();
    }
  }
};
