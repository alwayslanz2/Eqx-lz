/* ============================================================
   NindyAudio PRO v3.0 — g3d-world.js
   Map perdesaan malam yang meriah: tanah lapang, panggung + truss,
   rumah desa, lampu julur, umbul-umbul, warung,
   kunang-kunang, gunung, bulan. Semua low-poly prosedural.
   v3.1: tanpa NPC — hanya karakter pemain.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dWorld = {
  T: null, S: null,
  obstacles: [],            /* {x, z, r} utk collision karakter */
  platforms: [],             /* {x, z, hw, hd, y} area bisa dinaiki */
  flags: [], bulbsA: null, bulbsB: null, fireflies: null, ffData: [],
  built: false,

  /* ---------- util ---------- */
  addObstacle(id, x, z, r) { this.removeObstacle(id); this.obstacles.push({ id, x, z, r }); },
  removeObstacle(id) { this.obstacles = this.obstacles.filter(o => o.id !== id); },
  platformAt(x, z) {
    let y = 0;
    for (const p of this.platforms) {
      if (Math.abs(x - p.x) <= p.hw && Math.abs(z - p.z) <= p.hd && p.y > y) y = p.y;
    }
    return y;
  },
  mesh(geo, color, opts) {
    const T = this.T;
    const m = new T.Mesh(geo, new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.86, metalness: 0.08 }, opts || {})));
    return m;
  },

  /* ================= BUILD ================= */
  build() {
    if (this.built) return;
    const G = NA.g3d;
    this.T = G.T; this.S = G.scene;
    const T = this.T, S = this.S;

    this.buildGround();
    this.buildMountains();
    this.buildStage();
    this.buildHouses();
    this.buildStringLights();
    this.buildFlags();
    this.buildTrees();
    this.buildWarung();
    this.buildFireflies();
    this.buildOperatorBooth();
    this.built = true;
  },

  /* ---------- tanah ---------- */
  buildGround() {
    const T = this.T, S = this.S;
    /* dasar luas */
    const base = new T.Mesh(
      new T.PlaneGeometry(320, 320),
      new T.MeshStandardMaterial({ color: 0x151a10, roughness: 1, metalness: 0 })
    );
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.03;
    S.add(base);

    /* lapangan tanah padat (area pesta) — tekstur kanvas */
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    g.fillStyle = '#241d13'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${20 + Math.random() * 34 | 0},${16 + Math.random() * 26 | 0},${10 + Math.random() * 18 | 0},${0.25 + Math.random() * 0.3})`;
      const r = 2 + Math.random() * 9;
      g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, r, 0, 7); g.fill();
    }
    /* jejak rumput di tepi */
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(${30 + Math.random() * 22 | 0},${44 + Math.random() * 30 | 0},${20 + Math.random() * 14 | 0},.5)`;
      const x = Math.random() * 512, y = Math.random() * 512;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() * 4 - 2), y - 4 - Math.random() * 6); g.stroke();
    }
    const tex = new T.CanvasTexture(cv);
    const field = new T.Mesh(new T.PlaneGeometry(74, 74), new T.MeshStandardMaterial({ map: tex, roughness: 1 }));
    field.rotation.x = -Math.PI / 2;
    S.add(field);
    this.pickables = [field, base];

    /* titik lampu pantul lembut dari panggung di tanah */
    const pool = new T.Mesh(new T.PlaneGeometry(46, 30),
      new T.MeshBasicMaterial({ map: NA.g3d.tex.pool, color: 0xff9040, transparent: true, opacity: 0.1, blending: T.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02, -4);
    S.add(pool);
    this._stagePool = pool;
  },

  buildMountains() {
    const T = this.T, S = this.S;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.35;
      const r = 185 + Math.sin(i * 7.3) * 45;
      const h = 42 + ((i * 37) % 5) * 11;
      const m = new T.Mesh(new T.ConeGeometry(48 + (i % 3) * 14, h, 7),
        new T.MeshStandardMaterial({ color: 0x0b101f, roughness: 1, flatShading: true }));
      m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r);
      S.add(m);
    }
  },

  /* ---------- panggung + truss ---------- */
  buildStage() {
    const T = this.T, S = this.S, G = NA.g3d;

    /* platform panggung: pusat (0, -16), 18 × 10, tinggi 1.3 */
    const plat = this.mesh(new T.BoxGeometry(18, 1.3, 10), 0x2a2320);
    plat.position.set(0, 0.65, -16);
    S.add(plat);
    /* lis depan kayu */
    const skirt = this.mesh(new T.BoxGeometry(18, 0.5, 0.14), 0x3a2f1e);
    skirt.position.set(0, 0.55, -10.95);
    S.add(skirt);
    /* karpet panggung merah marun */
    const carpet = new T.Mesh(new T.PlaneGeometry(17.4, 9.4), new T.MeshStandardMaterial({ color: 0x571616, roughness: 1 }));
    carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 1.315, -16);
    S.add(carpet);
    (this.pickables = this.pickables || []).push(plat, carpet);
    /* tangga depan */
    for (let i = 0; i < 3; i++) {
      const st = this.mesh(new T.BoxGeometry(3.4, 0.34, 0.62), 0x33291c);
      st.position.set(0, 0.17 + i * 0.44, -10.6 + i * 0.62 - 0.6);
      S.add(st);
    }
    this.platforms.push(
      { x: 0, z: -16, hw: 9, hd: 5, y: 1.3 },
      { x: 0, z: -10.36, hw: 1.7, hd: 0.4, y: 0.44 },
      { x: 0, z: -9.97, hw: 1.7, hd: 0.4, y: 0.88 },
      { x: 0, z: -9.58, hw: 1.7, hd: 0.4, y: 1.3 }
    );

    /* dinding backdrop + spanduk */
    const back = this.mesh(new T.BoxGeometry(18, 5.6, 0.3), 0x1c1c26);
    back.position.set(0, 4.1, -20.7);
    S.add(back);
    const spanduk = this.makeTextBanner('SELAMAT DATANG DI DESA MERIAH — PANGGUNG HOREG', 17.4, 1.5, '#101426', '#ffd76a');
    spanduk.position.set(0, 6.2, -20.5);
    S.add(spanduk);

    /* menara & balok truss (depan & belakang) */
    this.trussTower(-9.6, -12.2); this.trussTower(9.6, -12.2);
    this.trussTower(-9.6, -19.8); this.trussTower(9.6, -19.8);
    this.trussBeam(-9.6, 7.6, -12.2, 9.6, -12.2);
    this.trussBeam(-9.6, 7.6, -19.8, 9.6, -19.8);
    /* tower line array */
    this.trussTower(-11.8, -16, 9.4); this.trussTower(11.8, -16, 9.4);
    this.addObstacle('tower1', -9.6, -12.2, 0.7); this.addObstacle('tower2', 9.6, -12.2, 0.7);
    this.addObstacle('tower3', -9.6, -19.8, 0.7); this.addObstacle('tower4', 9.6, -19.8, 0.7);
    this.addObstacle('laTowerL', -11.8, -16, 0.8); this.addObstacle('laTowerR', 11.8, -16, 0.8);

    /* v3.2: panggung open-air (tanpa plafon solid) — beam dari truss belakang
       tidak lagi terpotong atap tenda, sesuai panggung horeg asli */
  },

  trussTower(x, z, h) {
    const T = this.T, S = this.S;
    h = h || 7.8;
    const g = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: 0x39404f, roughness: 0.5, metalness: 0.55 });
    [-0.22, 0.22].forEach(dx => [-0.22, 0.22].forEach(dz => {
      const leg = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, h, 6), mat);
      leg.position.set(dx, h / 2, dz);
      g.add(leg);
    }));
    for (let y = 0.6; y < h; y += 0.62) {
      const d1 = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.62, 4), mat);
      d1.rotation.x = Math.PI / 2; d1.position.set(0.22, y, 0);
      g.add(d1);
      const d2 = d1.clone(); d2.position.set(-0.22, y, 0); g.add(d2);
      const d3 = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.62, 4), mat);
      d3.rotation.z = Math.PI / 2; d3.position.set(0, y, 0.22); g.add(d3);
      const d4 = d3.clone(); d4.position.set(0, y, -0.22); g.add(d4);
      /* diagonal */
      const dg = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.72, 4), mat);
      dg.rotation.set(Math.PI / 2, 0, Math.PI / 4); dg.position.set(0, y + 0.31, 0); g.add(dg);
    }
    g.position.set(x, 0, z);
    S.add(g);
    return g;
  },

  trussBeam(x1, y, z1, x2, z2) {
    const T = this.T, S = this.S;
    const len = Math.hypot(x2 - x1, z2 - z1);
    const g = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: 0x39404f, roughness: 0.5, metalness: 0.55 });
    [-0.22, 0.22].forEach(dy => [-0.22, 0.22].forEach(dz => {
      const leg = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, len, 6), mat);
      leg.rotation.z = Math.PI / 2;
      leg.position.set(0, dy, dz);
      g.add(leg);
    }));
    for (let d = -len / 2 + 0.35; d < len / 2; d += 0.68) {
      const dg = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.6, 4), mat);
      dg.rotation.set(Math.PI / 2, 0, Math.PI / 4);
      dg.position.set(d, 0, 0.22); g.add(dg);
      const dg2 = dg.clone(); dg2.position.z = -0.22; dg2.rotation.y = Math.PI / 2; g.add(dg2);
    }
    g.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    S.add(g);
    return g;
  },

  makeTextBanner(txt, w, h, bg, fg) {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = Math.round(1024 * h / w);
    const g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = fg; g.lineWidth = 10;
    g.strokeRect(14, 14, cv.width - 28, cv.height - 28);
    g.fillStyle = fg;
    g.font = `700 ${Math.round(cv.height * 0.34)}px Chakra Petch, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, cv.width / 2, cv.height / 2, cv.width - 90);
    const tex = new this.T.CanvasTexture(cv);
    const m = new this.T.Mesh(new this.T.PlaneGeometry(w, h),
      new this.T.MeshBasicMaterial({ map: tex, side: this.T.DoubleSide }));
    return m;
  },

  /* ---------- rumah desa ---------- */
  buildHouses() {
    const T = this.T, S = this.S;
    const spots = [
      [-32, -28, 0.4], [-42, -8, 1.2], [-36, 16, 0.8], [34, -26, -0.5], [44, -6, -1.1],
      [38, 18, -0.7], [-22, 34, 0.1], [24, 36, -0.2], [8, 46, 0.25], [-45, 40, 1.5]
    ];
    spots.forEach(([x, z, rot], idx) => {
      const g = new T.Group();
      const wallC = [0x8a7a5e, 0x9c8a6a, 0x7d7360, 0x94866c][idx % 4];
      const w = 6 + (idx % 3), d = 5 + (idx % 2);
      /* dinding papan/joglo sederhana */
      const body = this.mesh(new T.BoxGeometry(w, 2.7, d), wallC);
      body.position.y = 1.35;
      g.add(body);
      /* atap pelana genteng */
      const roofM = this.mesh(new T.ConeGeometry(w * 0.82, 2.2, 4), 0x7a3b26, { flatShading: true });
      roofM.rotation.y = Math.PI / 4;
      roofM.position.y = 3.8;
      roofM.scale.z = d / w;
      g.add(roofM);
      /* pintu + jendela menyala hangat */
      const door = this.mesh(new T.BoxGeometry(0.9, 1.7, 0.08), 0x3a2b18);
      door.position.set(0, 0.85, d / 2 + 0.05);
      g.add(door);
      [-1.6, 1.6].forEach(wx => {
        const win = new T.Mesh(new T.BoxGeometry(1.1, 1.0, 0.06),
          new T.MeshBasicMaterial({ color: 0xffb54a }));
        win.position.set(wx, 1.6, d / 2 + 0.05);
        g.add(win);
        const halo = new T.Sprite(new T.SpriteMaterial({ map: NA.g3d.tex.glow, color: 0xffb54a, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false }));
        halo.scale.set(4.2, 4.2, 1);
        halo.position.set(wx, 1.6, d / 2 + 0.2);
        g.add(halo);
      });
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      S.add(g);
      this.addObstacle('house' + idx, x, z, Math.max(w, d) * 0.62);
    });
  },

  /* ---------- lampu julur (string lights) ---------- */
  buildStringLights() {
    const T = this.T, S = this.S;
    const poles = [];
    const R = 21;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.31;
      const x = Math.cos(a) * R, z = Math.sin(a) * R - 2;
      if (z < -14 && Math.abs(x) < 12) continue; /* jangan tabrak area panggung */
      if (Math.abs(x) < 3.4 && z > 2) continue;  /* v3.2: koridor tengah bebas tiang — view panggung terbuka */
      poles.push({ x, z });
    }
    const colors = [0xff4040, 0xffd23e, 0x3edd70, 0x3db8ff, 0xff9a3d];
    const posA = [], colA = [], posB = [], colB = [];
    const wireMat = new T.LineBasicMaterial({ color: 0x232a38, transparent: true, opacity: 0.9 });
    const c = new T.Color();
    poles.forEach((p, i) => {
      const q = poles[(i + 1) % poles.length];
      const n = 22;
      const wire = [];
      for (let k = 0; k <= n; k++) {
        const f = k / n;
        const x = p.x + (q.x - p.x) * f;
        const z = p.z + (q.z - p.z) * f;
        const sag = Math.sin(f * Math.PI) * 0.85;
        const y = 4.6 - sag;
        wire.push(x, y - 0.03, z);
        c.setHex(colors[(i + k) % colors.length]);
        const arr = (k % 2 === 0) ? posA : posB;
        const carr = (k % 2 === 0) ? colA : colB;
        arr.push(x, y, z); carr.push(c.r, c.g, c.b);
      }
      /* kabel lampu julur — supaya bohlam terbaca sebagai untaian, bukan titik melayang */
      const wgeo = new T.BufferGeometry();
      wgeo.setAttribute('position', new T.Float32BufferAttribute(wire, 3));
      S.add(new T.Line(wgeo, wireMat));
      /* tiang bambu */
      const pole = this.mesh(new T.CylinderGeometry(0.05, 0.07, 5, 6), 0x4a3b26);
      pole.position.set(p.x, 2.5, p.z);
      S.add(pole);
      this.addObstacle('spole' + i, p.x, p.z, 0.22);
    });
    const mk = (pos, col) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      return new T.Points(geo, new T.PointsMaterial({
        size: 0.34, vertexColors: true, map: NA.g3d.tex.glow, transparent: true,
        depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true
      }));
    };
    this.bulbsA = mk(posA, colA); this.bulbsB = mk(posB, colB);
    S.add(this.bulbsA); S.add(this.bulbsB);
  },

  /* ---------- umbul-umbul ---------- */
  buildFlags() {
    const T = this.T, S = this.S;
    const spots = [[-15, -6], [-17, 2], [15, -6], [17, 2], [-13, 8], [13, 8]];
    const cols = [0xff3d6e, 0x3ddcff, 0xffd23e, 0x8cff5a, 0xff8a3d, 0xb96bff];
    spots.forEach(([x, z], i) => {
      const g = new T.Group();
      const pole = this.mesh(new T.CylinderGeometry(0.03, 0.045, 6.4, 6), 0x666e80);
      pole.position.y = 3.2;
      g.add(pole);
      const flag = new T.Mesh(
        new T.PlaneGeometry(1.6, 0.95, 6, 1),
        new T.MeshStandardMaterial({ color: cols[i], side: T.DoubleSide, roughness: 0.9, emissive: cols[i], emissiveIntensity: 0.25 })
      );
      flag.position.set(0.82, 5.75, 0);
      g.add(flag);
      g.position.set(x, 0, z);
      S.add(g);
      this.flags.push({ group: g, flag, phase: i * 1.3 });
      this.addObstacle('flag' + i, x, z, 0.2);
    });
  },

  /* ---------- pohon & pisang ---------- */
  buildTrees() {
    const T = this.T, S = this.S;
    const spots = [
      [-26, -14], [-14, -30], [20, -30], [28, -12], [-30, 6], [30, 8], [-20, 22], [20, 24],
      [36, 30], [-38, 28], [-50, 12], [50, 14], [10, 38], [-8, 40]
    ];
    spots.forEach(([x, z], i) => {
      const g = new T.Group();
      const h = 2.6 + (i % 3) * 0.7;
      const trunk = this.mesh(new T.CylinderGeometry(0.16, 0.26, h, 6), 0x3d2c1a);
      trunk.position.y = h / 2;
      g.add(trunk);
      const fol = this.mesh(new T.IcosahedronGeometry(1.5 + (i % 3) * 0.35, 0), 0x1d3a1c, { flatShading: true });
      fol.position.y = h + 1.1;
      fol.scale.y = 0.85;
      g.add(fol);
      const fol2 = this.mesh(new T.IcosahedronGeometry(1.0 + (i % 2) * 0.3, 0), 0x23481f, { flatShading: true });
      fol2.position.set(0.7, h + 0.55, 0.3);
      g.add(fol2);
      g.position.set(x, 0, z);
      S.add(g);
      this.addObstacle('tree' + i, x, z, 0.55);
    });
    /* palem */
    [[-24, 12], [24, 14], [-40, -20], [42, -22]].forEach(([x, z], i) => {
      const g = new T.Group();
      const trunk = this.mesh(new T.CylinderGeometry(0.13, 0.22, 5.4, 6), 0x4a3826);
      trunk.position.y = 2.7; g.add(trunk);
      for (let k = 0; k < 7; k++) {
        const leaf = this.mesh(new T.BoxGeometry(2.3, 0.05, 0.55), 0x1b4a1e);
        leaf.position.y = 5.4;
        leaf.rotation.y = (k / 7) * Math.PI * 2;
        leaf.rotation.z = -0.5;
        leaf.geometry.translate(1.05, 0, 0);
        g.add(leaf);
      }
      g.position.set(x, 0, z);
      S.add(g);
      this.addObstacle('palm' + i, x, z, 0.5);
    });
    /* pisang */
    [[-12, 20], [11, 19], [-26, 28]].forEach(([x, z], i) => {
      const g = new T.Group();
      for (let k = 0; k < 5; k++) {
        const leaf = this.mesh(new T.SphereGeometry(0.9, 6, 4), 0x2c5a22, { flatShading: true });
        leaf.scale.set(1, 0.12, 0.42);
        leaf.position.y = 1.7;
        leaf.rotation.y = (k / 5) * Math.PI * 2;
        leaf.geometry.rotateX(0.5);
        leaf.position.x = Math.cos(leaf.rotation.y) * 0.5;
        leaf.position.z = Math.sin(leaf.rotation.y) * 0.5;
        g.add(leaf);
      }
      const stem = this.mesh(new T.CylinderGeometry(0.08, 0.12, 1.6, 5), 0x4a6a2a);
      stem.position.y = 0.8; g.add(stem);
      g.position.set(x, 0, z); S.add(g);
      this.addObstacle('banana' + i, x, z, 0.4);
    });
  },

  /* ---------- warung ---------- */
  buildWarung() {
    const T = this.T, S = this.S;
    const spots = [[-14, 14, 'ES TEH', 0x3ddcff], [15, 13, 'BAKSO', 0xffd23e], [-18, -2, 'RUJAK', 0xff6a8a]];
    spots.forEach(([x, z, label, col], i) => {
      const g = new T.Group();
      /* gerobak */
      const cart = this.mesh(new T.BoxGeometry(2.6, 1.7, 1.4), 0x5d4a34);
      cart.position.y = 0.95; g.add(cart);
      const top = this.mesh(new T.BoxGeometry(2.8, 0.1, 1.5), 0x77603f);
      top.position.y = 1.85; g.add(top);
      /* terpal warna */
      const tarp = this.mesh(new T.BoxGeometry(3.2, 0.06, 1.8), col);
      tarp.position.y = 3.0; g.add(tarp);
      [-1.45, 1.45].forEach(dx => [-0.8, 0.8].forEach(dz => {
        const p = this.mesh(new T.CylinderGeometry(0.03, 0.03, 3.0, 5), 0x8a8f9c);
        p.position.set(dx, 1.5, dz); g.add(p);
      }));
      /* papan nama */
      const sign = this.makeTextBanner(label, 2.2, 0.55, '#141824', '#fff');
      sign.position.set(0, 2.5, 0.78);
      g.add(sign);
      /* bohlam hangat */
      const bulb = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), new T.MeshBasicMaterial({ color: 0xffd9a0 }));
      bulb.position.set(0, 2.62, 0.7); g.add(bulb);
      const halo = new T.Sprite(new T.SpriteMaterial({ map: NA.g3d.tex.glow, color: 0xffc06a, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false }));
      halo.scale.set(3.4, 3.4, 1); halo.position.set(0, 2.62, 0.7); g.add(halo);
      g.position.set(x, 0, z);
      S.add(g);
      this.addObstacle('warung' + i, x, z, 1.5);
    });
  },

  /* ---------- kunang-kunang ---------- */
  buildFireflies() {
    const T = this.T, S = this.S;
    const n = NA.g3d.quality === 0 ? 26 : 60;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = 0.5 + Math.random() * 4;
      pos[i * 3 + 2] = -26 + Math.random() * 50;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.fireflies = new T.Points(geo, new T.PointsMaterial({
      color: 0xd8ff9a, size: 0.14, map: NA.g3d.tex.glow, transparent: true,
      opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending
    }));
    S.add(this.fireflies);
  },

  /* ---------- meja operator ---------- */
  buildOperatorBooth() {
    const T = this.T, S = this.S;
    const g = new T.Group();
    /* meja */
    const top = this.mesh(new T.BoxGeometry(2.2, 0.08, 0.9), 0x3a3f52);
    top.position.y = 1.02; g.add(top);
    [-1, 1].forEach(dx => [-0.35, 0.35].forEach(dz => {
      const leg = this.mesh(new T.CylinderGeometry(0.035, 0.035, 1.0, 6), 0x2c3145);
      leg.position.set(dx * 1.0, 0.5, dz); g.add(leg);
    }));
    /* mixer kecil */
    const mixer = this.mesh(new T.BoxGeometry(1.0, 0.16, 0.55), 0x14171f);
    mixer.position.y = 1.14; mixer.rotation.x = -0.12; g.add(mixer);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) {
      const fader = new T.Mesh(new T.BoxGeometry(0.05, 0.03, 0.3),
        new T.MeshBasicMaterial({ color: [0x6c63ff, 0x3ddc84, 0xffd23e][(r + k) % 3] }));
      fader.position.set(-0.38 + k * 0.11, 1.235, -0.12 + r * 0.2);
      fader.rotation.x = -0.12;
      g.add(fader);
    }
    /* laptop */
    const lb = this.mesh(new T.BoxGeometry(0.62, 0.03, 0.42), 0x22262f);
    lb.position.set(0.62, 1.09, 0.05); g.add(lb);
    const lscreen = new T.Mesh(new T.BoxGeometry(0.6, 0.4, 0.02), new T.MeshBasicMaterial({ color: 0x1b2f5e }));
    lscreen.position.set(0.62, 1.31, -0.16); lscreen.rotation.x = -0.2; g.add(lscreen);
    /* markir mengambang */
    const halo = new T.Sprite(new T.SpriteMaterial({ map: NA.g3d.tex.glow, color: 0x6c63ff, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false }));
    halo.scale.set(2.6, 2.6, 1); halo.position.y = 2.4; g.add(halo);
    g.position.set(7.6, 0, -8.6);
    g.rotation.y = -2.3;
    S.add(g);
    this.booth = g;
    this.addObstacle('booth', 7.6, -8.6, 1.0);
  },

  /* ================= TICK ================= */
  tick(ctx) {
    const t = ctx.t, beat = ctx.beatEnv;

    /* lampu julur bergantian mengikuti beat */
    const sw = Math.sin(t * (this._swSpd || 3)) > 0;
    if (this.bulbsA) this.bulbsA.material.opacity = 0.45 + beat * 0.55;
    if (this.bulbsB) this.bulbsB.material.opacity = 0.5 + (sw ? 0.5 : 0) * (0.4 + beat * 0.6);

    /* umbul-umbun bergoyang */
    for (const f of this.flags) {
      f.flag.rotation.y = Math.sin(t * 1.6 + f.phase) * 0.35;
      f.flag.rotation.z = Math.sin(t * 2.3 + f.phase) * 0.08;
    }

    /* kunang-kunang melayang */
    if (this.fireflies) {
      const arr = this.fireflies.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(t * 0.7 + i) * 0.0035;
        arr[i + 1] += Math.sin(t * 1.3 + i * 0.7) * 0.004;
        arr[i + 2] += Math.cos(t * 0.9 + i * 0.5) * 0.0035;
      }
      this.fireflies.geometry.attributes.position.needsUpdate = true;
      this.fireflies.material.opacity = 0.55 + Math.sin(t * 2.2) * 0.3;
    }

    /* pantulan panggung */
    if (this._stagePool) {
      const lit = NA.g3dFixtures ? NA.g3dFixtures.master : { dimmer: 1, blackout: false };
      this._stagePool.material.opacity = lit.blackout ? 0.02 : 0.05 + ctx.bands.low * 0.16 * lit.dimmer;
    }
    if (NA.g3d.stageGlow) {
      const lit = NA.g3dFixtures ? NA.g3dFixtures.master : { dimmer: 1, blackout: false };
      NA.g3d.stageGlow.intensity = lit.blackout ? 0.05 : (1.2 + ctx.bands.low * 2.4) * lit.dimmer;
    }
  },

  setQuality() { /* dunia dibangun sekali; kualitas runtime via DPR */ },

  /* dipanggil g3d-core saat slider HAZE berubah */
  setHaze(v) {
    /* pantulan lantai makin terlihat saat berkabut */
    if (this._stagePool) this._stagePool.material.opacity = 0.06 + v * 0.1;
  }
};
