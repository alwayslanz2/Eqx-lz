/* ============================================================
   NindyAudio PRO v3.2 — g3d-core.js  (REMAKE REALISTIK)
   Inti engine GAME 3D:
   • Renderer Three.js r147 + post-processing bloom custom
     (bright-pass → gaussian blur → composite ACES + gamma)
   • Volumetrik: partikel haze (kabut panggung) agar beam
     terlihat nyata seperti asap mesin fog.
   • Kamera third-person dengan pegas halus (anti patah-patah).
   • Beat engine (live / simulasi BPM).
   • Tekstur bersama: gradasi beam lembut, glow, pool, blob.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3d = {
  T: null,
  started: false,
  active: false,
  renderer: null, scene: null, camera: null,
  canvas: null, shell: null,
  clockT: 0,

  quality: 1,              /* 0 hemat, 1 normal, 2 tinggi */
  dpr: 1, _fpsAcc: 0, _fpsN: 0, _fps: 60,

  haze: 0.68,              /* kepadatan kabut panggung 0..1 */

  /* kamera */
  cam: { yaw: 0, pitch: 0.30, dist: 9, mode: 1, target: null, cur: null, look: null, _vdist: 0 },
  camModes: [
    { name: 'DEKAT', dist: 5.4, fov: 60 },
    { name: 'NORMAL', dist: 9.5, fov: 58 },
    { name: 'JAUH', dist: 16, fov: 54 },
    { name: 'DRONE', dist: 27, fov: 50 }
  ],

  /* beat / audio konteks utk program */
  ctx: { t: 0, dt: 0, beatEnv: 0, beat: false, bands: { low: 0, mid: 0, high: 0 }, bpm: 128, sim: true, speed: 1 },

  /* tekstur & geometri bersama */
  tex: {}, geo: {},

  /* post-processing */
  post: { on: false, ready: false },

  /* ================= INISIALISASI ================= */
  init(canvasId) {
    const T = this.T = window.THREE;
    if (!T) { NA.toast('Three.js belum termuat (lib/three.min.js)', 'err', 6000); return false; }
    this.canvas = document.getElementById(canvasId);
    this.shell = this.canvas.parentElement;

    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x04060e, 1);
    this.renderer.toneMapping = T.NoToneMapping;   /* tonemap dilakukan di composite */

    this.scene = new T.Scene();
    this.scene.fog = new T.FogExp2(0x070b16, 0.0055);

    this.camera = new T.PerspectiveCamera(58, 1, 0.1, 700);
    this.camera.position.set(0, 6, 26);

    this.buildShared();
    this.initPost();
    this.applyQuality(1, true);
    window.addEventListener('resize', () => this.resize());
    this.resize();
    return true;
  },

  /* ================= TEKSTUR BERSAMA ================= */
  buildShared() {
    const T = this.T;
    const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

    /* alphaMap beam — SESUAI MENTAHAN (v3.3): beam moving head nyata
       terang hampir sepanjang panjangnya lalu TERPOTONG TEGAS di ujung
       (lihat VT 14 beam: ujung beam rata terpotong, bukan memudar komet).
       v3.4: gradasi DIBUAT LEBIH TERANG supaya beam terlihat pekat
       seperti lampu sungguhan (permintaan player: kurang terang). */
    {
      const [c, g] = cv(8, 256);
      const gr = g.createLinearGradient(0, 256, 0, 0);   /* bawah=v0 ujung jauh → atas=v1 lensa */
      gr.addColorStop(0.00, '#000');
      gr.addColorStop(0.05, '#161616');
      gr.addColorStop(0.16, '#8d8d8d');
      gr.addColorStop(0.42, '#c9c9c9');
      gr.addColorStop(0.72, '#f4f4f4');
      gr.addColorStop(1.00, '#ffffff');
      g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
      this.tex.beamAlpha = new T.CanvasTexture(c);
    }
    /* varian inti beam: pekat dekat penuh, cut-off tajam (inti kerucut putih) */
    {
      const [c, g] = cv(8, 256);
      const gr = g.createLinearGradient(0, 256, 0, 0);
      gr.addColorStop(0.00, '#000');
      gr.addColorStop(0.03, '#2c2c2c');
      gr.addColorStop(0.11, '#a8a8a8');
      gr.addColorStop(0.34, '#e8e8e8');
      gr.addColorStop(0.68, '#ffffff');
      gr.addColorStop(1.00, '#ffffff');
      g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
      this.tex.beamCore = new T.CanvasTexture(c);
    }
    /* glow radial putih */
    {
      const [c, g] = cv(128, 128);
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.18, 'rgba(255,255,255,.72)');
      gr.addColorStop(0.42, 'rgba(255,255,255,.26)');
      gr.addColorStop(0.72, 'rgba(255,255,255,.07)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      this.tex.glow = new T.CanvasTexture(c);
    }
    /* blob shadow */
    {
      const [c, g] = cv(128, 128);
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
      gr.addColorStop(0, 'rgba(0,0,0,.55)');
      gr.addColorStop(0.7, 'rgba(0,0,0,.22)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      this.tex.blob = new T.CanvasTexture(c);
    }
    /* kolam cahaya lantai */
    {
      const [c, g] = cv(128, 128);
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);
      gr.addColorStop(0, 'rgba(255,255,255,.9)');
      gr.addColorStop(0.35, 'rgba(255,255,255,.42)');
      gr.addColorStop(0.7, 'rgba(255,255,255,.12)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      this.tex.pool = new T.CanvasTexture(c);
    }
    /* partikel haze lembut */
    {
      const [c, g] = cv(64, 64);
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,.5)');
      gr.addColorStop(0.5, 'rgba(255,255,255,.16)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      this.tex.haze = new T.CanvasTexture(c);
    }

    /* geometri bersama */
    this.geo.unitCone = new T.ConeGeometry(1, 1, 20, 6, true);
    this.geo.cyl = new T.CylinderGeometry(1, 1, 1, 12);
    this.geo.box = new T.BoxGeometry(1, 1, 1);
    this.geo.sphere = new T.SphereGeometry(1, 14, 10);
    this.geo.circle = new T.CircleGeometry(1, 26);
    this.geo.torus = new T.TorusGeometry(1, 0.16, 10, 26);
  },

  /* ================= POST-PROCESSING (BLOOM) ================= */
  initPost() {
    const T = this.T;
    const quadVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

    this.post.quadCam = new T.Camera();
    this.post.quadScene = new T.Scene();
    this.post.quadGeo = new T.PlaneGeometry(2, 2);

    const mkMat = (fs, uniforms) => new T.ShaderMaterial({
      vertexShader: quadVS, fragmentShader: fs, uniforms,
      depthTest: false, depthWrite: false
    });

    /* bright pass */
    this.post.brightMat = mkMat(`
      varying vec2 vUv;
      uniform sampler2D tex; uniform float threshold;
      void main(){
        vec4 c = texture2D(tex, vUv);
        float l = max(c.r, max(c.g, c.b));
        float f = smoothstep(threshold, threshold + 0.55, l);
        gl_FragColor = vec4(c.rgb * f, 1.0);
      }`, { tex: { value: null }, threshold: { value: 0.52 } });

    /* gaussian blur 9-tap */
    const blurFS = `
      varying vec2 vUv;
      uniform sampler2D tex; uniform vec2 dir;
      void main(){
        vec4 s = texture2D(tex, vUv) * 0.227011;
        s += texture2D(tex, vUv + dir * 1.3846) * 0.316051;
        s += texture2D(tex, vUv - dir * 1.3846) * 0.316051;
        s += texture2D(tex, vUv + dir * 3.2308) * 0.070261;
        s += texture2D(tex, vUv - dir * 3.2308) * 0.070261;
        gl_FragColor = s;
      }`;
    this.post.blurMat = mkMat(blurFS, { tex: { value: null }, dir: { value: new T.Vector2(1, 0) } });

    /* composite: scene + bloom → ACES → gamma */
    this.post.compMat = mkMat(`
      varying vec2 vUv;
      uniform sampler2D scene; uniform sampler2D bloom;
      uniform float strength; uniform float exposure;
      vec3 aces(vec3 x){
        return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0);
      }
      void main(){
        vec3 c = texture2D(scene, vUv).rgb;
        vec3 b = texture2D(bloom, vUv).rgb;
        c += b * strength;
        c *= exposure;
        c = aces(c);
        gl_FragColor = vec4(pow(c, vec3(0.4545)), 1.0);
      }`, {
      scene: { value: null }, bloom: { value: null },
      strength: { value: 1.25 }, exposure: { value: 1.24 }
    });

    this.post.quad = new T.Mesh(this.post.quadGeo, this.post.brightMat);
    this.post.quadScene.add(this.post.quad);
    this.post.ready = true;
  },

  allocTargets() {
    const T = this.T;
    const w = Math.max(2, Math.floor(this.shell.clientWidth * this.dpr));
    const h = Math.max(2, Math.floor(this.shell.clientHeight * this.dpr));
    const p = this.post;
    if (p.rtScene) { p.rtScene.dispose(); p.rtA.dispose(); p.rtB.dispose(); }
    const type = (this.renderer.capabilities.isWebGL2 && T.HalfFloatType) ? T.HalfFloatType : T.UnsignedByteType;
    const samples = this.renderer.capabilities.isWebGL2 && this.quality >= 2 ? 4 : 0;
    p.rtScene = new T.WebGLRenderTarget(w, h, {
      minFilter: T.LinearFilter, magFilter: T.LinearFilter, type, samples,
      depthBuffer: true, stencilBuffer: false
    });
    const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);   /* 1/4 res utk blur */
    const bo = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, type, depthBuffer: false, stencilBuffer: false };
    p.rtA = new T.WebGLRenderTarget(bw, bh, bo);
    p.rtB = new T.WebGLRenderTarget(bw, bh, bo);
    p.w = w; p.h = h; p.bw = bw; p.bh = bh;
  },

  /* render satu frame (dengan / tanpa bloom sesuai kualitas) */
  render() {
    const R = this.renderer, p = this.post;
    if (!p.on || !p.ready) {
      R.toneMapping = this.T.ACESFilmicToneMapping;
      R.outputEncoding = this.T.sRGBEncoding;
      R.toneMappingExposure = 1.18;
      R.setRenderTarget(null);
      R.render(this.scene, this.camera);
      return;
    }
    R.toneMapping = this.T.NoToneMapping;
    R.outputEncoding = this.T.LinearEncoding;
    /* 1. scene → rtScene */
    R.setRenderTarget(p.rtScene);
    R.clear();
    R.render(this.scene, this.camera);
    /* 2. bright pass → rtA */
    p.quad.material = p.brightMat;
    p.brightMat.uniforms.tex.value = p.rtScene.texture;
    R.setRenderTarget(p.rtA);
    R.render(p.quadScene, p.quadCam);
    /* 3. blur ping-pong 2 iterasi */
    p.quad.material = p.blurMat;
    for (let i = 0; i < 2; i++) {
      p.blurMat.uniforms.tex.value = p.rtA.texture;
      p.blurMat.uniforms.dir.value.set(1.35 / p.bw, 0);
      R.setRenderTarget(p.rtB); R.render(p.quadScene, p.quadCam);
      p.blurMat.uniforms.tex.value = p.rtB.texture;
      p.blurMat.uniforms.dir.value.set(0, 1.35 / p.bh);
      R.setRenderTarget(p.rtA); R.render(p.quadScene, p.quadCam);
    }
    /* 4. composite → layar */
    p.quad.material = p.compMat;
    p.compMat.uniforms.scene.value = p.rtScene.texture;
    p.compMat.uniforms.bloom.value = p.rtA.texture;
    p.compMat.uniforms.strength.value = 0.82 + this.haze * 0.72;
    R.setRenderTarget(null);
    R.render(p.quadScene, p.quadCam);
  },

  /* ================= KUALITAS & RESIZE ================= */
  applyQuality(q, silent) {
    this.quality = q;
    const cap = q === 0 ? 1 : q === 1 ? 1.5 : 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, cap);
    if (this.renderer) {
      this.renderer.setPixelRatio(1);   /* ukuran diatur manual via RT */
      this.post.on = q > 0 && this.post.ready;
      if (this.post.on) this.allocTargets();
      this.resize();
    }
    if (NA.g3dWorld && NA.g3dWorld.setQuality) NA.g3dWorld.setQuality(q);
    if (!silent) NA.toast('Kualitas: ' + ['HEMAT', 'NORMAL', 'TINGGI'][q]);
  },

  setHaze(v) {
    this.haze = Math.max(0, Math.min(1, v));
    if (this.scene && this.scene.fog) this.scene.fog.density = 0.0032 + this.haze * 0.0075;
    if (this.hazePts) {
      this.hazePts.material.opacity = 0.04 + this.haze * 0.16;
      this.hazePts.visible = this.haze > 0.02;
    }
    if (NA.g3dWorld && NA.g3dWorld.setHaze) NA.g3dWorld.setHaze(this.haze);
  },

  resize() {
    if (!this.renderer || !this.shell) return;
    const w = this.shell.clientWidth, h = this.shell.clientHeight;
    if (w < 4 || h < 4) return;
    this.renderer.setSize(w, h, false);
    if (this.post.on && this.post.ready) {
      const nw = Math.floor(w * this.dpr), nh = Math.floor(h * this.dpr);
      if (!this.post.rtScene || this.post.w !== nw || this.post.h !== nh) this.allocTargets();
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  },

  /* ================= BEAT ENGINE ================= */
  tickAudio(now, dt) {
    const c = this.ctx;
    const st = NA.audio && NA.audio.state ? NA.audio.state : { bands: { low: 0, mid: 0, high: 0 }, beatEnv: 0, running: false, bpm: 0 };
    const live = st.running && (st.levelL === undefined || st.levelL > 0.0004 || st.levelR > 0.0004);
    c.sim = !live;
    if (live) {
      c.bands.low = st.bands.low; c.bands.mid = st.bands.mid; c.bands.high = st.bands.high;
      c.bpm = st.bpm || c.bpm || 128;
      c.beatEnv = st.beatEnv;
    } else {
      c.bpm = NA.g3dMain && NA.g3dMain.simBPM ? NA.g3dMain.simBPM : 128;
      const spb = 60 / Math.max(c.bpm, 40);
      this._beatT = (this._beatT || 0) + dt;
      if (this._beatT >= spb) { this._beatT -= spb; c.beat = true; } else c.beat = false;
      c.beatEnv *= Math.pow(0.045, dt);
      if (c.beat) c.beatEnv = 1;
      const t = c.t;
      c.bands.low = Math.max(0, c.beatEnv * 0.85 + Math.sin(t * 2.3) * 0.08);
      c.bands.mid = 0.3 + Math.sin(t * 1.7) * 0.22 + c.beatEnv * 0.18;
      c.bands.high = 0.22 + Math.sin(t * 6.2) * 0.16 + c.beatEnv * 0.32;
    }
  },

  /* ================= KAMERA ================= */
  updateCamera(dt) {
    const T = this.T, cam = this.cam, target = cam.target;
    if (!target) return;
    const m = this.camModes[cam.mode];
    /* pegas halus utk jarak & sudut (anti patah) */
    cam.dist += (m.dist - cam.dist) * Math.min(1, dt * 5);
    const py = cam.pitch, yaw = cam.yaw;
    const cx = target.x + Math.sin(yaw) * Math.cos(py) * cam.dist;
    const cz = target.z + Math.cos(yaw) * Math.cos(py) * cam.dist;
    const cy = target.y + 1.55 + Math.sin(py) * cam.dist;
    if (!cam.cur) cam.cur = new T.Vector3(cx, Math.max(cy, 0.6), cz);
    if (!cam.look) cam.look = new T.Vector3(target.x, target.y + 1.35, target.z);
    /* critically-damped follow */
    const k = Math.min(1, dt * 9);
    cam.cur.x += (cx - cam.cur.x) * k;
    cam.cur.y += (Math.max(cy, 0.55) - cam.cur.y) * k;
    cam.cur.z += (cz - cam.cur.z) * k;
    cam.cur.y = Math.max(cam.cur.y, 0.45);
    const k2 = Math.min(1, dt * 11);
    cam.look.x += (target.x - cam.look.x) * k2;
    cam.look.y += (target.y + 1.35 - cam.look.y) * k2;
    cam.look.z += (target.z - cam.look.z) * k2;
    this.camera.position.copy(cam.cur);
    if (this.camera.fov !== m.fov) { this.camera.fov = m.fov; this.camera.updateProjectionMatrix(); }
    this.camera.lookAt(cam.look);
  },

  cycleCamera() {
    this.cam.mode = (this.cam.mode + 1) % this.camModes.length;
    NA.toast('Kamera: ' + this.camModes[this.cam.mode].name);
  },

  /* ================= LOOP UTAMA ================= */
  tick(now, dt) {
    if (!this.started || !this.active) return;
    const c = this.ctx;
    c.dt = dt; c.t += dt;
    this.tickAudio(now, dt);

    if (NA.g3dWorld) NA.g3dWorld.tick(c);
    if (NA.g3dChar) NA.g3dChar.tick(c);
    if (NA.g3dFixtures) NA.g3dFixtures.tick(c);
    if (NA.g3dInput) NA.g3dInput.tick(c);
    this.tickHaze(c.t);

    this.updateCamera(dt);
    this.render();

    /* FPS guard adaptif */
    this._fpsAcc += dt; this._fpsN++;
    if (this._fpsAcc >= 2) {
      this._fps = this._fpsN / this._fpsAcc;
      this._fpsAcc = 0; this._fpsN = 0;
      if (this._fps < 24 && this.quality > 0) this.applyQuality(this.quality - 1, true);
    }
  },

  /* ================= HAZE (KABUT PANGGUNG) ================= */
  buildHaze() {
    const T = this.T, S = this.scene;
    const n = this.quality === 0 ? 140 : 360;
    const pos = new Float32Array(n * 3);
    this._hazeSeed = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 58;
      pos[i * 3 + 1] = 0.25 + Math.random() * 8;
      pos[i * 3 + 2] = -26 + Math.random() * 34;
      this._hazeSeed.push({ x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2], p: Math.random() * 9, s: 0.2 + Math.random() * 0.5 });
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.hazePts = new T.Points(geo, new T.PointsMaterial({
      map: this.tex.haze, color: 0x9fb2d8, size: 0.42, transparent: true, opacity: 0.11,
      depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false
    }));
    this.hazePts.renderOrder = 4;
    S.add(this.hazePts);
  },

  tickHaze(t) {
    if (!this.hazePts) return;
    const arr = this.hazePts.geometry.attributes.position.array;
    const sd = this._hazeSeed;
    for (let i = 0; i < sd.length; i++) {
      const s = sd[i];
      arr[i * 3] = s.x + Math.sin(t * 0.11 * s.s + s.p) * 3.2;
      arr[i * 3 + 1] = s.y + Math.sin(t * 0.07 * s.s + s.p * 2) * 1.4;
      arr[i * 3 + 2] = s.z + Math.cos(t * 0.09 * s.s + s.p) * 2.6;
    }
    this.hazePts.geometry.attributes.position.needsUpdate = true;
  },

  /* ================= LANGIT MALAM ================= */
  buildSky() {
    const T = this.T, S = this.scene;
    /* kubah gradasi malam */
    const skyCv = document.createElement('canvas'); skyCv.width = 16; skyCv.height = 256;
    const sg = skyCv.getContext('2d');
    const gr = sg.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#020308');
    gr.addColorStop(0.42, '#0a1026');
    gr.addColorStop(0.62, '#141c3e');
    gr.addColorStop(0.78, '#28305c');
    gr.addColorStop(1, '#3a2f52');
    sg.fillStyle = gr; sg.fillRect(0, 0, 16, 256);
    const skyTex = new T.CanvasTexture(skyCv);
    const sky = new T.Mesh(
      new T.SphereGeometry(430, 24, 18),
      new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false, depthWrite: false })
    );
    sky.renderOrder = -10;
    S.add(sky);

    /* bintang */
    const nS = this.quality === 0 ? 320 : 700;
    const pos = new Float32Array(nS * 3);
    for (let i = 0; i < nS; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.48;
      const r = 400;
      pos[i * 3] = Math.cos(th) * Math.sin(ph + 0.05) * r;
      pos[i * 3 + 1] = Math.cos(ph) * r * 0.86 + 30;
      pos[i * 3 + 2] = Math.sin(th) * Math.sin(ph + 0.05) * r;
    }
    const sgGeo = new T.BufferGeometry();
    sgGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const stars = new T.Points(sgGeo, new T.PointsMaterial({ color: 0xbfd0ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    S.add(stars);

    /* bulan + halo */
    const moon = new T.Mesh(new T.SphereGeometry(13, 16, 14), new T.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
    moon.position.set(-150, 175, -240);
    S.add(moon);
    const halo = new T.Sprite(new T.SpriteMaterial({ map: this.tex.glow, color: 0xcfd8ff, transparent: true, opacity: 0.5, fog: false, depthWrite: false, blending: T.AdditiveBlending }));
    halo.scale.set(90, 90, 1);
    halo.position.copy(moon.position);
    S.add(halo);

    /* cahaya dasar: hemisfer + bulan lembut */
    S.add(new T.HemisphereLight(0x1b2340, 0x0a0c14, 0.85));
    const moonL = new T.DirectionalLight(0x8fa3d8, 0.5);
    moonL.position.set(-60, 80, -90);
    S.add(moonL);
    /* ambience hangat panggung */
    this.stageGlow = new T.PointLight(0xffa040, 0.0, 46, 2);
    this.stageGlow.position.set(0, 7.5, -14);
    S.add(this.stageGlow);

    this.buildHaze();
    this.setHaze(this.haze);
  }
};
