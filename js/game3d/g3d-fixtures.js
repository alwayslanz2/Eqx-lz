/* ============================================================
   NindyAudio PRO v3.3 — g3d-fixtures.js  (REMAKE SESUAI MENTAHAN)
   Katalog fixture 3D + box sound — model detail nyata
   (bukan kotak polos), dibangun dari banyak komponen kecil
   lalu di-BAKE jadi mesh gabungan (hemat draw call):

   • Moving head BEAM 230 : base + vent + yoke U + barrel
     lens + clamp truss — menggantung atau berdiri.
   • PARGOY, PAR LED, LED MARTIN (matrix LED), LED STIK,
     LED BAR, LINER LASER, PRISM DERBY, LASER.
   • RING HOREG (v3.3): mandala mentahan "semua lighting" —
     3 ring LED konsentris + shuriken 6 lengan putar +
     12 moving head mini memancar radial.
   • BOX SOUND SESUAI FOTO MENTAHAN: TOP SOUND (trapesium,
     2 woofer 15" bertumpuk + horn tengah), SUB CLA 18"
     scoop besar (woofer 0.5 m exposed + port pipa), LINE
     ARRAY BETAVO trapesium, SUB PARATEL, TASSO, VIDIOTRON.

   PERBAIKAN v3.3 (-feedback player):
   1. Beam DICENDERUNKAN LEBIH KE DEPAN — default tilt semua
      fixture dinaikkan (0°=atas, 90°=horizontal ke penonton):
      beam 58°, pargoy 62°, parled 68°, martin 52°, dst.
   2. BENTUK BEAM sesuai mentahan: terang hampir sepanjang
      panjang + ujung TERPOTONG TEGAS, lebih panjang & tipis.
   3. Model sound & lighting disamakan dengan foto mentahan.

   Konvensi arah (dipertahankan dari v3.2):
     tilt 0°  = beam tegak ke ATAS
     tilt 90° = beam horizontal ke DEPAN (arah penonton)
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dFixtures = {
  T: null, S: null,
  fixtures: [],
  selected: null,
  ghost: null,
  nextId: 1,
  snap: false,
  SNAP: 0.5,
  master: {
    dimmer: 1.0, speed: 1, sens: 1.3, blackout: false,
    lenMult: 1,
    smooth: 0.72,              /* 0 lambat lembut .. 1 respons cepat */
    vioMode: 'spektrum'
  },
  _vioT: 0, _vioHist: [],

  /* util warna */
  hueColor(h, s, l) {
    const c = new this.T.Color(); c.setHSL(((h % 360) + 360) % 360 / 360, s, l);
    return c;
  },

  /* ============================================================
     BAKE SYSTEM — gabung banyak komponen kecil jadi 1-2 mesh
     (vertex color) supaya realistis TAPI tetap ringan.
     ============================================================ */
  MATS: null,
  initMats() {
    if (this.MATS) return;
    const T = this.T;
    this.MATS = {
      matte: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.12 }),
      metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.85 }),
      emis: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    };
    /* cache geometri */
    this._geoCache = {};
  },
  GEO: {
    box(w, h, d) { const k = 'b' + w + ',' + h + ',' + d; const F = NA.g3dFixtures; return F._geoCache[k] || (F._geoCache[k] = new F.T.BoxGeometry(w, h, d)); },
    cyl(rt, rb, h, s) { const k = 'c' + rt + ',' + rb + ',' + h + ',' + (s || 12); const F = NA.g3dFixtures; return F._geoCache[k] || (F._geoCache[k] = new F.T.CylinderGeometry(rt, rb, h, s || 12)); },
    sph(r, a, b) { const k = 's' + r + ',' + (a || 12) + ',' + (b || 9); const F = NA.g3dFixtures; return F._geoCache[k] || (F._geoCache[k] = new F.T.SphereGeometry(r, a || 12, b || 9)); },
    tor(r, t, seg) { const k = 't' + r + ',' + t + ',' + (seg || 22); const F = NA.g3dFixtures; return F._geoCache[k] || (F._geoCache[k] = new F.T.TorusGeometry(r, t, 9, seg || 22)); }
  },

  /* prisma trapesium — kabinet speaker ala MENTAHAN box sound
     (muka depan lebar di bawah, menyempit ke atas — stack melengkung) */
  trapGeo(wT, wB, h, d) {
    const T = this.T;
    const k = 'tr' + wT + ',' + wB + ',' + h + ',' + d;
    if (this._geoCache[k]) return this._geoCache[k];
    const xT = wT / 2, xB = wB / 2, hh = h / 2, dd = d / 2;
    const V = new Float32Array([
      -xT, hh, dd, xT, hh, dd, xB, -hh, dd, -xB, -hh, dd,      /* depan 0-3 */
      xT, hh, -dd, -xT, hh, -dd, -xB, -hh, -dd, xB, -hh, -dd  /* belakang 4-7 */
    ]);
    const I = [
      0, 3, 2, 0, 2, 1,   /* depan +Z */
      5, 7, 6, 5, 4, 7,   /* belakang -Z */
      0, 1, 4, 0, 4, 5,   /* atas +Y */
      2, 3, 6, 2, 6, 7,   /* bawah -Y */
      0, 6, 3, 0, 5, 6,   /* kiri -X */
      1, 2, 7, 1, 7, 4    /* kanan +X */
    ];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(V, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    this._geoCache[k] = g;
    return g;
  },

  /* baker baru: kumpulkan komponen lalu bake(parent) */
  newBake() {
    const F = NA.g3dFixtures, T = F.T;
    const bk = {
      matte: [], metal: [], emis: [],
      _push(geo, x, y, z, o) {
        o = o || {};
        const m = new T.Matrix4();
        const q = new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
        m.compose(new T.Vector3(x || 0, y || 0, z || 0), q, new T.Vector3(o.sx || 1, o.sy || (o.sx || 1), o.sz || (o.sx || 1)));
        (o.emis ? this.emis : o.metal ? this.metal : this.matte).push({ geo, m, color: o.color || 0x161920 });
      },
      box(w, h, d, x, y, z, o) { this._push(F.GEO.box(w, h, d), x, y, z, o); },
      cyl(rt, rb, h, x, y, z, o, seg) { this._push(F.GEO.cyl(rt, rb, h, seg), x, y, z, o); },
      sph(r, x, y, z, o) { this._push(F.GEO.sph(r), x, y, z, o); },
      tor(r, t, x, y, z, o) { this._push(F.GEO.tor(r, t), x, y, z, o); },
      trap(wT, wB, h, d, x, y, z, o) { this._push(F.trapGeo(wT, wB, h, d), x, y, z, o); },
      geo(g, x, y, z, o) { this._push(g, x, y, z, o); },
      bake(parent, name) {
        const out = [];
        [['matte', F.MATS.matte], ['metal', F.MATS.metal], ['emis', F.MATS.emis]].forEach(([k, mat]) => {
          if (!this[k].length) return;
          const g = F.mergeItems(this[k]);
          const mesh = new T.Mesh(g, mat);
          mesh.name = name || 'baked';
          mesh.castShadow = false; mesh.receiveShadow = false;
          parent.add(mesh);
          out.push(mesh);
        });
        return out;
      }
    };
    return bk;
  },

  /* gabung daftar {geo, m, color} → satu BufferGeometry (pos+normal+color) */
  mergeItems(items) {
    const T = this.T;
    const geos = items.map(it => {
      let g = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone();
      g.applyMatrix4(it.m);
      return g;
    });
    let total = 0;
    geos.forEach(g => total += g.attributes.position.count);
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
    const c = new T.Color();
    let off = 0;
    geos.forEach((g, i) => {
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      pos.set(p, off * 3); nor.set(n, off * 3);
      c.set(items[i].color);
      for (let v = 0; v < p.length / 3; v++) {
        col[(off + v) * 3] = c.r; col[(off + v) * 3 + 1] = c.g; col[(off + v) * 3 + 2] = c.b;
      }
      off += p.length / 3;
      g.dispose();
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    return geo;
  },

  /* tekstur grill speaker bersama */
  _grilleTex: null,
  grilleTex() {
    if (this._grilleTex) return this._grilleTex;
    const T = this.T;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#101318'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#1d222b';
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      g.beginPath(); g.arc(x * 8 + 4, y * 8 + 4, 2.6, 0, 7); g.fill();
    }
    this._grilleTex = new T.CanvasTexture(cv);
    this._grilleTex.wrapS = this._grilleTex.wrapT = T.RepeatWrapping;
    return this._grilleTex;
  },
  grilleMat() {
    if (this._grilleMat) return this._grilleMat;
    const T = this.T;
    this._grilleMat = new T.MeshStandardMaterial({ map: this.grilleTex(), color: 0xbfc4cc, roughness: 0.85, metalness: 0.25 });
    return this._grilleMat;
  },
  /* material strip LED box sound bersama — warnanya di-pulse bass
     dari tick() utama (semah box sound horeg denyut serempak) */
  stripMat() {
    if (!this._stripMat) this._stripMat = new this.T.MeshBasicMaterial({ color: 0x2fd6ff, toneMapped: false });
    return this._stripMat;
  },
  _logoTex: {},
  logoTex(txt, bg, fg) {
    const key = txt + bg + fg;
    if (this._logoTex[key]) return this._logoTex[key];
    const T = this.T;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = bg || '#101318'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = fg || '#e8ecf4';
    g.font = '700 34px Barlow, Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, 128, 34);
    const t = new T.CanvasTexture(cv);
    this._logoTex[key] = t;
    return t;
  },

  /* ============================================================
     KOMPONEN LAMPU BERSAMA
     ============================================================ */

  /* woofer exposed (menghadap +Z): trim ring + surround + cone + dustcap */
  addWoofer(bk, x, y, z, r) {
    bk.tor(r, r * 0.09, x, y, z, { color: 0x0b0d11 });                       /* ring trim */
    bk.tor(r * 0.82, r * 0.13, x, y, z, { color: 0x14171d });               /* surround karet */
    const coneG = new this.T.CylinderGeometry(r * 0.3, r * 0.74, r * 0.28, 22, 1, true);
    bk.geo(coneG, x, y, z, { color: 0x191d26, rx: Math.PI / 2 });           /* kerucut */
    bk.sph(r * 0.24, x, y, z + r * 0.1, { color: 0x2a2f3a, metal: true });  /* dust cap */
  },

  /* clamp truss + safety cable utk fixture gantung */
  addClamp(bk, y) {
    bk.box(0.1, 0.09, 0.1, 0, y, 0, { color: 0x2a2e37, metal: true });
    bk.cyl(0.055, 0.055, 0.05, 0, y + 0.05, 0, { color: 0x3a3f4a, metal: true }, 8);
  },

  /* mount umum: tripod / pipe stand utk fixture berdiri */
  addTripod(bk, hTop, r, col) {
    col = col || 0x262b36;
    bk.cyl(0.035, 0.05, hTop, 0, hTop / 2, 0, { color: col }, 8);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      const leg = this.GEO.cyl(0.02, 0.02, 0.95, 6);
      bk.geo(leg, Math.sin(a) * (r || 0.34), 0.42, Math.cos(a) * (r || 0.34), { color: col, rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5 });
    }
  },

  /* ============================================================
     BEAM (dua kerucut: inti + selubung) — apex di origin,
     memanjang +Y pivot. Pivot diputar -90° agar sejajar lensa.
     ============================================================ */
  makeBeam(parent, baseR, isCore) {
    const T = this.T, G = NA.g3d;
    const mesh = new T.Mesh(G.geo.unitCone, new T.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.42, side: T.FrontSide,
      alphaMap: isCore ? G.tex.beamCore : G.tex.beamAlpha,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false
    }));
    mesh.rotation.x = Math.PI;      /* apex (ujung lensa) di origin */
    mesh.position.y = 0.5;
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    parent.add(mesh);
    return mesh;
  },

  /* sepasang beam (inti + selubung) dalam satu pivot */
  makeBeamPair(parent, baseR) {
    const T = this.T;
    const pivot = new T.Group();
    pivot.rotation.x = Math.PI / 2;    /* beam +Y pivot → +Z parent (arah lensa) */
    parent.add(pivot);
    const outer = this.makeBeam(pivot, baseR);
    const core = this.makeBeam(pivot, baseR * 0.45, true);
    return { pivot, outer, core };
  },

  makeGlow(size) {
    const T = this.T, G = NA.g3d;
    const s = new T.Sprite(new T.SpriteMaterial({
      map: G.tex.glow, color: 0xffffff, transparent: true, opacity: 0.62,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
    }));
    s.scale.set(size, size, 1);
    s.renderOrder = 5;
    return s;
  },

  makePool(scale) {
    const T = this.T, G = NA.g3d;
    const m = new T.Mesh(G.geo.circle, new T.MeshBasicMaterial({
      map: G.tex.pool, color: 0xffffff, transparent: true, opacity: 0.5,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false
    }));
    m.rotation.x = -Math.PI / 2;
    m.scale.setScalar(scale || 1);
    m.visible = false;
    m.renderOrder = 2;
    this.S.add(m);
    return m;
  },

  /* lens emissive (warna runtime) */
  makeLens(r) {
    const T = this.T;
    const m = new T.Mesh(new T.CircleGeometry(r, 20), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    return m;
  },

  /* update visual beam umum — v3.4: beam LEBIH TERANG & realistis
     (kepadatan ikut kadar haze: kabut tebal = beam lebih kelihatan) */
  updateBeams(fx, out, rainbow) {
    const T = this.T;
    const eff = out.dimEff;
    const hz = NA.g3d ? NA.g3d.haze : 0.68;          /* faktor volume haze */
    const vol = 0.78 + hz * 0.52;                     /* 0.78..1.30 */
    const beams = fx.parts.beams || [];
    for (const b of beams) {
      const col = rainbow ? this.hueColor(out.hue + (b.hueOff || 0), 0.95, 0.6) : out.col;
      const len = b.baseLen * out.focus * this.master.lenMult;
      const rad = b.baseR * out.zoom;
      b.pivot.scale.set(rad, len, rad);
      b.outer.material.color.copy(col);
      b.outer.material.opacity = Math.min(0.62, 0.30 * eff * vol);
      if (b.core) {
        b.core.material.color.copy(col).multiplyScalar(1.35);
        b.core.material.opacity = Math.min(0.9, 0.58 * eff * vol);
      }
    }
    /* kolam cahaya lantai */
    const pool = fx.parts.pool;
    if (pool) {
      const beams2 = fx.parts.beams;
      const dir = new T.Vector3();
      const b0 = beams2[0];
      if (!b0) { pool.visible = false; return; }
      const q = new T.Quaternion();
      b0.pivot.getWorldQuaternion(q);
      dir.set(0, 1, 0).applyQuaternion(q);
      const headPos = new T.Vector3();
      b0.pivot.getWorldPosition(headPos);
      const gy = NA.g3dWorld.platformAt(headPos.x, headPos.z);
      if (dir.y < -0.12 && eff > 0.03 && !this.master.blackout) {
        const t = Math.min((headPos.y - gy) / -dir.y, b0.pivot.scale.y);
        const px = headPos.x + dir.x * t, pz = headPos.z + dir.z * t;
        pool.position.set(px, gy + 0.04, pz);
        pool.visible = t < b0.pivot.scale.y * 0.99;
        pool.material.color.copy(out.col);
        pool.material.opacity = Math.min(0.7, 0.42 * eff);
        const sc = (1.6 + b0.pivot.scale.x * 2.4) * Math.min(1, t / 6);
        pool.scale.setScalar(Math.max(0.6, sc));
      } else pool.visible = false;
    }
  },

  /* ============================================================
     KATALOG
     ============================================================ */
  CATALOG: {

    /* ================= LIGHTING ================= */

    /* ---------- BEAM 230 : moving head nyata ---------- */
    beam: {
      name: 'BEAM 230', cat: 'light', ico: '🔦', desc: 'Moving head beam — sinar tajam panjang',
      props: { dim: 1, pan: 0, tilt: 58, color: '#8c9eff', strobe: 0, focus: 1, zoom: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) { mount.rotation.z = Math.PI; }   /* menggantung terbalik dari truss */
        G.add(mount);

        /* ---- base (bake) — bodi silver ala Sharpy (terbaca di malam) ---- */
        const base = F.newBake();
        base.box(0.30, 0.09, 0.26, 0, 0.045, 0, { color: 0x9aa1ab, metal: true });          /* pelat base silver */
        base.box(0.34, 0.035, 0.30, 0, 0.018, 0, { color: 0x70767f, metal: true });         /* flensa bawah */
        /* kaki karet / clamp gantung */
        if (hang) {
          F.addClamp(base, 0.12);
        } else {
          [[-0.13, -0.11], [0.13, -0.11], [-0.13, 0.11], [0.13, 0.11]].forEach(([dx, dz]) =>
            base.cyl(0.026, 0.03, 0.026, dx, 0.013, dz, { color: 0x0a0b0e }, 8));
          /* tripod utk berdiri di tanah */
          const trip = F.newBake();
          F.addTripod(trip, 1.05, 0.36, 0x2b313d);
          trip.bake(G, 'tripod');
        }
        /* ventilasi samping + panel belakang (LCD + soket) */
        [-0.152, 0.152].forEach(sx => {
          for (let i = 0; i < 4; i++) base.box(0.012, 0.014, 0.16, sx, 0.052, -0.06 + i * 0.04, { color: 0x2a2e36 });
        });
        base.box(0.2, 0.05, 0.012, 0, 0.05, -0.132, { color: 0x1d222b });                    /* panel belakang */
        base.box(0.07, 0.03, 0.008, -0.05, 0.05, -0.14, { color: 0x1d5f8a, emis: true });    /* LCD */
        base.cyl(0.016, 0.016, 0.03, 0.04, 0.05, -0.145, { color: 0x3a3f4a, metal: true }, 8);
        base.cyl(0.016, 0.016, 0.03, 0.09, 0.05, -0.145, { color: 0x3a3f4a, metal: true }, 8);
        base.bake(mount, 'base');

        /* ---- yoke U (pan) ---- */
        const yoke = new T.Group();
        yoke.position.y = 0.16;
        mount.add(yoke);
        const yb = F.newBake();
        [-0.19, 0.19].forEach(sx => {
          yb.box(0.062, 0.62, 0.082, sx, 0.28, 0, { color: 0x868d97, metal: true });       /* lengan silver tebal */
          yb.cyl(0.038, 0.038, 0.058, sx * 1.2, 0.55, 0, { color: 0x2e333e, metal: true }, 10); /* knop pivot */
        });
        yb.box(0.42, 0.06, 0.08, 0, 0.585, 0, { color: 0x70767f, metal: true });             /* palang atas */
        yb.cyl(0.012, 0.012, 0.3, 0, 0.615, 0, { color: 0x12151b }, 6);                      /* handel strap */
        yb.bake(yoke, 'yoke');

        /* ---- head barrel (tilt) — model sepanjang +Z ---- */
        const head = new T.Group();       /* pivot di pusat barrel */
        head.position.y = 0.55;
        yoke.add(head);
        const hb = F.newBake();
        hb.cyl(0.105, 0.105, 0.31, 0, 0, 0, { color: 0x949ba5, metal: true, rz: Math.PI / 2 }, 18);  /* barrel silver */
        hb.cyl(0.115, 0.105, 0.05, 0, 0, 0.145, { color: 0x14171d, metal: true, rz: Math.PI / 2 }, 18); /* bezel depan gelap */
        hb.cyl(0.118, 0.112, 0.022, 0, 0, 0.178, { color: 0xd8dce2, metal: true, rz: Math.PI / 2 }, 18); /* ring lensa terang */
        hb.cyl(0.07, 0.075, 0.06, 0, 0, -0.16, { color: 0x14171d, metal: true, rz: Math.PI / 2 }, 14);    /* tutup belakang */
        /* sirip pendingin atas/bawah barrel */
        for (let i = 0; i < 5; i++) {
          hb.box(0.095, 0.014, 0.05, 0, 0.113, -0.12 + i * 0.055, { color: 0x2a2f38, metal: true });
          hb.box(0.095, 0.014, 0.05, 0, -0.113, -0.12 + i * 0.055, { color: 0x2a2f38, metal: true });
        }
        /* logo samping */
        [-0.107, 0.107].forEach(sx => hb.box(0.006, 0.05, 0.14, sx, 0, 0, { color: 0x0e1116 }));
        hb.bake(head, 'head');

        /* lens emissive + glow + beam */
        const lens = F.makeLens(0.085);
        lens.position.z = 0.166;
        head.add(lens);
        const glow = F.makeGlow(1.7);
        glow.position.z = 0.2;
        head.add(glow);
        const bp = F.makeBeamPair(head, 0.5);
        bp.pivot.position.z = 0.17;        /* beam keluar dari lensa */
        const pool = F.makePool();
        fx.parts = { yoke, head, beams: [Object.assign(bp, { baseLen: 30, baseR: 0.5 })], lens, glow, pool };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        /* tilt 0 = ke atas, 90 = horizontal depan; gantung = mirror */
        P.head.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        P.lens.material.color.copy(out.col).multiplyScalar(1.25);
        F.updateBeams(fx, out);
      }
    },

    /* ---------- PARGOY : par goyang khas HKL ---------- */
    pargoy: {
      name: 'PARGOY', cat: 'light', ico: '💡', desc: 'Par goyang — goyang kiri-kanan otomatis (VT pargoy HKL)',
      props: { dim: 1, pan: 0, tilt: 62, color: '#ffd23e', strobe: 0, focus: 0.9, zoom: 1.1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);

        const base = F.newBake();
        if (hang) {
          F.addClamp(base, 0.1);
          base.box(0.22, 0.12, 0.2, 0, 0.06, 0, { color: 0x1b1f28, metal: true });   /* motor box */
        } else {
          /* tiang + motor */
          base.cyl(0.04, 0.055, 1.9, 0, 0.95, 0, { color: 0x2b313d }, 10);
          base.box(0.24, 0.2, 0.26, 0, 1.95, 0, { color: 0x1b1f28, metal: true });
        }
        base.bake(mount, 'base');

        /* lengan goyang (pan) */
        const swing = new T.Group();
        swing.position.y = hang ? -0.02 : 2.02;
        mount.add(swing);
        const sb = F.newBake();
        sb.cyl(0.045, 0.045, 0.52, 0, 0.26, 0, { color: 0x20242e, metal: true }, 10);  /* batang goyang */
        sb.bake(swing, 'swing');

        /* par can (tilt) sepanjang +Z */
        const tiltG = new T.Group();
        tiltG.position.y = 0.52;
        swing.add(tiltG);
        const pb = F.newBake();
        pb.cyl(0.15, 0.125, 0.3, 0, 0, 0, { color: 0x171b23, rx: Math.PI / 2 }, 18);   /* cangkang par */
        pb.cyl(0.155, 0.15, 0.035, 0, 0, 0.15, { color: 0x0f1218, rx: Math.PI / 2 }, 18); /* rim depan */
        pb.tor(0.155, 0.014, 0, 0, 0.14, { color: 0x2c313c, metal: true, rx: Math.PI / 2 });
        /* bracket yoke samping */
        [-0.17, 0.17].forEach(sx => pb.box(0.03, 0.2, 0.05, sx, -0.16, -0.02, { color: 0x20242e, metal: true }));
        pb.cyl(0.03, 0.03, 0.34, 0, -0.24, -0.02, { color: 0x20242e, metal: true, rz: Math.PI / 2 }, 8);
        pb.bake(tiltG, 'par');

        const lens = F.makeLens(0.115);
        lens.position.z = 0.165;
        tiltG.add(lens);
        const glow = F.makeGlow(1.5); glow.position.z = 0.19; tiltG.add(glow);
        const bp = F.makeBeamPair(tiltG, 0.62);
        bp.pivot.position.z = 0.16;
        const pool = F.makePool();
        fx.parts = { swing, tiltG, beams: [Object.assign(bp, { baseLen: 24, baseR: 0.62 })], lens, glow, pool };
        fx.phase = Math.random() * 6;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        const sp = ctx.speed;
        /* goyang khas pargoy: pendulum serempak mengikuti beat */
        const swing = Math.sin(ctx.t * 1.65 * sp + fx.phase * 0.35) * (0.6 + ctx.beatEnv * 0.3);
        P.swing.rotation.y = swing + out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        P.lens.material.color.copy(out.col).multiplyScalar(1.25);
        F.updateBeams(fx, out);
      }
    },

    /* ---------- PAR LED ---------- */
    parled: {
      name: 'PAR LED', cat: 'light', ico: '🔆', desc: 'Par can LED tripod — cahaya lembut warna',
      props: { dim: 1, pan: 0, tilt: 68, color: '#ff5252', strobe: 0, focus: 0.7, zoom: 1.4 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);

        const base = F.newBake();
        if (hang) F.addClamp(base, 0.08);
        else F.addTripod(base, 1.45, 0.32, 0x2b313d);
        base.bake(mount, 'base');

        /* omega bracket + pan */
        const yoke = new T.Group();
        yoke.position.y = hang ? 0.1 : 1.5;
        mount.add(yoke);
        const yb = F.newBake();
        /* bracket omega */
        yb.box(0.035, 0.3, 0.05, -0.16, 0.05, 0, { color: 0x20242e, metal: true });
        yb.box(0.035, 0.3, 0.05, 0.16, 0.05, 0, { color: 0x20242e, metal: true });
        yb.box(0.36, 0.04, 0.05, 0, 0.2, 0, { color: 0x20242e, metal: true });
        yb.bake(yoke, 'yoke');

        /* can sepanjang +Z */
        const tiltG = new T.Group();
        yoke.add(tiltG);
        const pb = F.newBake();
        pb.cyl(0.145, 0.12, 0.27, 0, 0, 0, { color: 0x171b23, rx: Math.PI / 2 }, 18);
        /* sirip pendingin */
        for (let i = 0; i < 4; i++) pb.cyl(0.148 + i * 0.004, 0.148 + i * 0.004, 0.018, 0, 0, -0.1 + i * 0.045, { color: 0x12161e, rx: Math.PI / 2 }, 18);
        pb.cyl(0.15, 0.145, 0.03, 0, 0, 0.135, { color: 0x0f1218, rx: Math.PI / 2 }, 18);
        pb.bake(tiltG, 'par');

        /* lens + cincin LED kecil (emissive merge) */
        const lens = F.makeLens(0.1);
        lens.position.z = 0.15;
        tiltG.add(lens);
        const ledB = F.newBake();
        for (let k = 0; k < 8; k++) {
          const a = k / 8 * Math.PI * 2;
          ledB.cyl(0.02, 0.02, 0.006, Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0.148, { color: 0xffffff, emis: true, rx: Math.PI / 2 }, 8);
        }
        ledB.bake(tiltG, 'ledring');
        const glow = F.makeGlow(1.6); glow.position.z = 0.18; tiltG.add(glow);
        const bp = F.makeBeamPair(tiltG, 0.85);
        bp.pivot.position.z = 0.15;
        const pool = F.makePool(1.2);
        fx.parts = { yoke, tiltG, beams: [Object.assign(bp, { baseLen: 11, baseR: 0.95 })], lens, glow, pool, ledring: tiltG.getObjectByName('ledring') };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        P.lens.material.color.copy(out.col).multiplyScalar(1.25);
        if (P.ledring) P.ledring.material.color.copy(out.col).multiplyScalar(Math.max(0.15, out.dimEff * 1.3));
        F.updateBeams(fx, out);
      }
    },

    /* ---------- LED MARTIN : bar strobe matrix LED ---------- */
    martin: {
      name: 'LED MARTIN', cat: 'light', ico: '⚡', desc: 'Bar strobe deretan LED putih — kilat horeg',
      props: { dim: 1, pan: 0, tilt: 52, color: '#ffffff', strobe: 0, focus: 0.6, zoom: 1.2 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);

        const base = F.newBake();
        if (hang) {
          [-0.4, 0.4].forEach(dx => F.addClamp(base, 0.065));
          base.box(0.9, 0.05, 0.1, 0, 0.03, 0, { color: 0x1b1f28, metal: true });
        } else {
          base.cyl(0.045, 0.06, 1.15, 0, 0.58, 0, { color: 0x2b313d }, 8);
        }
        base.bake(mount, 'base');

        const yoke = new T.Group();
        yoke.position.y = hang ? 0.1 : 1.18;
        mount.add(yoke);
        const yb = F.newBake();
        [-0.56, 0.56].forEach(sx => {
          yb.box(0.045, 0.3, 0.06, sx, 0.12, 0, { color: 0x20242e, metal: true });
          yb.cyl(0.028, 0.028, 0.04, sx * 1.1, 0.26, 0, { color: 0x2e333e, metal: true }, 10);
        });
        yb.bake(yoke, 'yoke');

        /* housing bar sepanjang X, panel LED menghadap +Z */
        const tiltG = new T.Group();
        yoke.add(tiltG);
        const hb = F.newBake();
        hb.box(1.06, 0.21, 0.13, 0, 0, 0, { color: 0x171b23 });                       /* bodi */
        hb.box(1.1, 0.045, 0.14, 0, 0.115, 0, { color: 0x12151c });                   /* lis atas */
        hb.box(1.1, 0.045, 0.14, 0, -0.115, 0, { color: 0x12151c });                  /* lis bawah */
        /* diffuser depan */
        hb.box(1.0, 0.13, 0.015, 0, 0, 0.068, { color: 0x2b3140 });
        hb.bake(tiltG, 'housing');

        /* matrix LED 2×8 (emissive bake) */
        const lb = F.newBake();
        for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) {
          lb.box(0.09, 0.04, 0.008, -0.44 + k * 0.126, r === 0 ? 0.032 : -0.032, 0.082, { color: 0xffffff, emis: true });
        }
        lb.bake(tiltG, 'leds');

        const glow = F.makeGlow(2.7); glow.position.z = 0.12; tiltG.add(glow);
        const bp = F.makeBeamPair(tiltG, 1.5);
        bp.pivot.position.z = 0.05;
        const pool = F.makePool(1.8);
        fx.parts = { yoke, tiltG, beams: [Object.assign(bp, { baseLen: 13, baseR: 1.55 })], glow, pool, ledMesh: tiltG.getObjectByName('leds') };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        const v = out.dimEff;
        if (P.ledMesh) P.ledMesh.material.color.setScalar(Math.max(0.04, v));
        P.glow.material.color.setRGB(v, v, v);
        P.glow.scale.setScalar(1 + v * 1.7);
        F.updateBeams(fx, out);
      }
    },

    /* ---------- LED STIK ---------- */
    stik: {
      name: 'LED STIK', cat: 'light', ico: '🥢', desc: 'Stik LED berdiri — aksen warna sisi panggung',
      props: { dim: 1, pan: 0, tilt: 0, color: '#3ddc84', strobe: 0, focus: 0.4, zoom: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const base = F.newBake();
        base.cyl(0.13, 0.17, 0.1, 0, 0.05, 0, { color: 0x171b23 }, 12);
        base.cyl(0.035, 0.035, 0.5, 0, 0.3, 0, { color: 0x2b313d }, 8);
        base.bake(G, 'base');
        /* tabung LED */
        const tube = new T.Mesh(new T.CylinderGeometry(0.042, 0.042, 2.1, 10),
          new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        tube.position.y = 1.55;
        G.add(tube);
        const glow = F.makeGlow(1.8);
        glow.position.y = 1.55; glow.scale.set(1.1, 3.4, 1);
        G.add(glow);
        fx.parts = { tube, glow };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        const v = out.dimEff;
        P.tube.material.color.copy(out.col).multiplyScalar(Math.max(0.06, v));
        P.glow.material.color.copy(out.col);
        P.glow.material.opacity = Math.min(1, 0.32 + v * 0.78);
      }
    },

    /* ---------- LED BAR 8 ---------- */
    bar: {
      name: 'LED BAR 8', cat: 'light', ico: '📊', desc: 'Bar 8 segmen warna-warni berjalan',
      props: { dim: 1, pan: 0, tilt: 58, color: '#2962ff', strobe: 0, focus: 0.6, zoom: 1.1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);
        const base = F.newBake();
        if (hang) { [-0.55, 0.55].forEach(dx => F.addClamp(base, 0.065)); }
        else base.cyl(0.04, 0.055, 1.3, 0, 0.65, 0, { color: 0x2b313d }, 8);
        base.bake(mount, 'base');

        const yoke = new T.Group();
        yoke.position.y = hang ? 0.1 : 1.33;
        mount.add(yoke);
        const yb = F.newBake();
        [-0.6, 0.6].forEach(sx => yb.box(0.045, 0.28, 0.06, sx, 0.11, 0, { color: 0x20242e, metal: true }));
        yb.bake(yoke, 'yoke');

        const tiltG = new T.Group();
        yoke.add(tiltG);
        const hb = F.newBake();
        hb.box(1.4, 0.17, 0.11, 0, 0, 0, { color: 0x171b23 });
        hb.box(1.44, 0.04, 0.12, 0, 0.095, 0, { color: 0x12151c });
        hb.box(1.44, 0.04, 0.12, 0, -0.095, 0, { color: 0x12151c });
        hb.bake(tiltG, 'housing');
        const segs = [];
        for (let i = 0; i < 8; i++) {
          const s = new T.Mesh(new T.PlaneGeometry(0.155, 0.115), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
          s.position.set(-0.6175 + i * 0.1765, 0, 0.058);
          tiltG.add(s);
          segs.push(s);
        }
        const glow = F.makeGlow(2.2); glow.position.z = 0.1; tiltG.add(glow);
        fx.parts = { yoke, tiltG, segs, glow };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        const v = out.dimEff;
        P.segs.forEach((s, i) => {
          if (out.hue != null) s.material.color.copy(F.hueColor(out.hue + i * 24, 0.95, 0.58));
          else s.material.color.copy(out.col);
          s.material.color.multiplyScalar(Math.max(0.1, v * 1.45));
        });
        P.glow.material.opacity = Math.min(1, 0.24 + v * 0.58);
        P.glow.material.color.copy(out.col);
      }
    },

    /* ---------- LINER LASER ---------- */
    liner: {
      name: 'LINER LASER', cat: 'light', ico: '🪄', desc: 'Kipas garis laser sejajar — liner horeg jalanan',
      props: { dim: 1, pan: 0, tilt: 54, color: '#3ddcff', strobe: 0, focus: 1, zoom: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);
        const base = F.newBake();
        if (hang) F.addClamp(base, 0.07);
        else F.addTripod(base, 1.05, 0.3);
        base.bake(mount, 'base');

        const yoke = new T.Group();
        yoke.position.y = hang ? 0.12 : 1.1;
        mount.add(yoke);
        const yb = F.newBake();
        [-0.14, 0.14].forEach(sx => yb.box(0.04, 0.16, 0.05, sx, 0.06, 0, { color: 0x20242e, metal: true }));
        yb.bake(yoke, 'yoke');

        const tiltG = new T.Group();
        yoke.add(tiltG);
        const hb = F.newBake();
        hb.box(0.34, 0.19, 0.2, 0, 0, 0, { color: 0x171b23 });
        hb.box(0.3, 0.05, 0.02, 0, 0.06, 0.1, { color: 0x12151c });
        hb.cyl(0.03, 0.03, 0.02, 0, -0.03, 0.105, { color: 0x0a2030, rx: Math.PI / 2 }, 10);  /* lubang laser */
        hb.bake(tiltG, 'housing');

        const slit = new T.Mesh(new T.PlaneGeometry(0.26, 0.04), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        slit.position.z = 0.108;
        tiltG.add(slit);
        const n = 11;
        const pos = new Float32Array(n * 2 * 3);
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(pos, 3));
        const lines = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
        lines.frustumCulled = false;
        tiltG.add(lines);
        const glow = F.makeGlow(1.5); glow.position.z = 0.13; tiltG.add(glow);
        fx.parts = { yoke, tiltG, lines, n, slit, glow };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        const L = 17 * out.focus * F.master.lenMult;
        const spread = 0.05 + out.zoom * 0.16;
        const arr = P.lines.geometry.attributes.position.array;
        for (let k = 0; k < P.n; k++) {
          const f = P.n > 1 ? k / (P.n - 1) - 0.5 : 0;
          const a = f * spread * 2;
          const wob = Math.sin(ctx.t * 2 + k * 0.7) * 0.012;
          arr[k * 6 + 0] = 0; arr[k * 6 + 1] = 0; arr[k * 6 + 2] = 0;
          arr[k * 6 + 3] = Math.sin(a + wob) * L;
          arr[k * 6 + 4] = Math.cos(a + wob) * L;
          arr[k * 6 + 5] = 0;
        }
        P.lines.geometry.attributes.position.needsUpdate = true;
        P.lines.material.color.copy(out.col);
        P.lines.material.opacity = Math.min(1, out.dimEff * 1.05);
        P.slit.material.color.copy(out.col).multiplyScalar(Math.max(0.18, out.dimEff * 1.25));
        P.glow.material.color.copy(out.col);
        P.glow.material.opacity = Math.min(1, 0.3 + out.dimEff * 0.62);
      }
    },

    /* ---------- PRISM DERBY ---------- */
    prism: {
      name: 'PRISM DERBY', cat: 'light', ico: '🌸', desc: 'Derby kipas 6 sinar pelangi berputar',
      props: { dim: 1, pan: 0, tilt: 48, color: '#ff4081', strobe: 0, focus: 0.8, zoom: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);
        const base = F.newBake();
        if (hang) F.addClamp(base, 0.08);
        else F.addTripod(base, 1.15, 0.3);
        base.bake(mount, 'base');

        const yoke = new T.Group();
        yoke.position.y = hang ? 0.12 : 1.2;
        mount.add(yoke);
        const yb = F.newBake();
        yb.box(0.2, 0.14, 0.2, 0, 0.05, 0, { color: 0x20242e, metal: true });
        yb.bake(yoke, 'yoke');

        const tiltG = new T.Group();
        yoke.add(tiltG);
        const hb = F.newBake();
        /* kubah facet */
        const dome = new T.SphereGeometry(0.16, 10, 7);
        hb.geo(dome, 0, 0.1, 0, { color: 0x1a1e26 });
        hb.cyl(0.17, 0.15, 0.07, 0, 0.015, 0, { color: 0x171b23 }, 12);
        hb.bake(tiltG, 'housing');

        /* 6 lens derbi menghadap +Z (emissive) */
        const lb = F.newBake();
        for (let k = 0; k < 6; k++) {
          const a = k / 6 * Math.PI * 2;
          lb.cyl(0.026, 0.026, 0.008, Math.cos(a) * 0.085, 0.1 + Math.sin(a) * 0.085, 0.145, { color: 0xffffff, emis: true, rx: Math.PI / 2 }, 8);
        }
        lb.bake(tiltG, 'leds');

        const beams = [];
        const spin = new T.Group();
        spin.position.z = 0.1;
        tiltG.add(spin);
        for (let k = 0; k < 6; k++) {
          const bPivot = new T.Group();
          bPivot.rotation.z = (k / 6) * Math.PI * 2;
          bPivot.rotation.x = 0.22;
          spin.add(bPivot);
          const outer = F.makeBeam(bPivot, 0.3);
          const core = F.makeBeam(bPivot, 0.14, true);
          beams.push({ pivot: bPivot, outer, core, baseLen: 12, baseR: 0.4, hueOff: k * 60 });
        }
        const glow = F.makeGlow(1.7); glow.position.z = 0.14; tiltG.add(glow);
        const pool = F.makePool(1.4);
        fx.parts = { yoke, tiltG, spin, beams, glow, pool, ledMesh: tiltG.getObjectByName('leds') };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        P.spin.rotation.y = ctx.t * (1.2 * ctx.speed);
        if (P.ledMesh) P.ledMesh.material.color.setScalar(Math.max(0.1, out.dimEff));
        F.updateBeams(fx, out, true);
        P.glow.material.color.copy(out.col);
        P.glow.material.opacity = Math.min(1, 0.34 + out.dimEff * 0.64);
      }
    },

    /* ---------- LASER ---------- */
    laser: {
      name: 'LASER', cat: 'light', ico: '🔺', desc: 'Proyektor laser kipas 7 garis',
      props: { dim: 1, pan: 0, tilt: 52, color: '#3ddc84', strobe: 0, focus: 0.9, zoom: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const hang = fx.hang = (fx.y || 0) > 2.2;
        const mount = new T.Group();
        if (hang) mount.rotation.z = Math.PI;
        G.add(mount);
        const base = F.newBake();
        if (hang) F.addClamp(base, 0.09);
        else {
          base.cyl(0.03, 0.05, 0.95, 0, 0.48, 0, { color: 0x2b313d }, 8);
          base.cyl(0.02, 0.2, 0.4, 0, 1.05, 0, { color: 0x1b1f28 }, 3);
        }
        base.bake(mount, 'base');

        const yoke = new T.Group();
        yoke.position.y = hang ? 0.1 : 1.25;
        mount.add(yoke);
        const yb = F.newBake();
        yb.box(0.14, 0.1, 0.14, 0, 0.04, 0, { color: 0x20242e, metal: true });
        yb.bake(yoke, 'yoke');

        const tiltG = new T.Group();
        yoke.add(tiltG);
        const hb = F.newBake();
        hb.box(0.19, 0.15, 0.24, 0, 0.06, 0, { color: 0x171b23 });
        hb.cyl(0.035, 0.035, 0.02, 0, 0.06, 0.125, { color: 0x0a2030, rx: Math.PI / 2 }, 10);
        hb.box(0.2, 0.03, 0.16, 0, 0.145, 0, { color: 0x12151c });
        hb.bake(tiltG, 'housing');

        const lens = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        lens.position.set(0, 0.06, 0.13);
        tiltG.add(lens);
        const n = 7;
        const pos = new Float32Array(n * 2 * 3);
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(pos, 3));
        const lines = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
        lines.frustumCulled = false;
        tiltG.add(lines);
        const glow = F.makeGlow(1.3); glow.position.set(0, 0.06, 0.15); tiltG.add(glow);
        fx.parts = { yoke, tiltG, lines, n, lens, glow };
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        P.yoke.rotation.y = out.panRad;
        P.tiltG.rotation.x = (fx.hang ? Math.PI / 2 : -Math.PI / 2) + (fx.hang ? -1 : 1) * out.tiltRad;
        const L = 15 * out.focus * F.master.lenMult;
        const spread = 0.04 + out.zoom * 0.1;
        const arr = P.lines.geometry.attributes.position.array;
        for (let k = 0; k < P.n; k++) {
          const f = P.n > 1 ? k / (P.n - 1) - 0.5 : 0;
          const a = f * spread * 2 + Math.sin(ctx.t * 1.7 + k) * 0.02;
          arr[k * 6 + 0] = 0; arr[k * 6 + 1] = 0; arr[k * 6 + 2] = 0;
          arr[k * 6 + 3] = Math.sin(a) * L; arr[k * 6 + 4] = Math.cos(a) * L; arr[k * 6 + 5] = 0;
        }
        P.lines.geometry.attributes.position.needsUpdate = true;
        P.lines.material.color.copy(out.col);
        P.lines.material.opacity = Math.min(1, out.dimEff * 1.0);
        P.lens.material.color.copy(out.col).multiplyScalar(1.25);
        P.glow.material.color.copy(out.col);
        P.glow.material.opacity = Math.min(1, 0.28 + out.dimEff * 0.58);
      }
    },

    /* ---------- RING HOREG : ornamen mandala mentahan "semua lighting" ----------
       Sesuai foto mentahan: 3 ring konsentris + segmen LED menyala di celah
       ring + bintang shuriken 6 lengan di pusat + 12 moving head kecil
       tersusun radial mengelilingi ring (2 atas, 2 atas-samping, 2 samping,
       2 bawah-samping, 2 bawah) — beam memancar radial ke segala arah. */
    ringhoreg: {
      name: 'RING HOREG', cat: 'light', ico: '🌀', desc: 'Ring mandala mentahan — 12 beam radial + shuriken putar',
      props: { dim: 1, pan: 0, tilt: 0, color: '#40e0ff', strobe: 0, focus: 1, zoom: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const R1 = 3.0, R2 = 2.3, R3 = 1.6;
        const hang = fx.hang = (fx.y || 0) > 2.2;

        /* ---- rangka statis: 3 ring torus + jari-jari silang X ---- */
        const fr = F.newBake();
        [R1, R2, R3].forEach(r => fr.tor(r, 0.055, 0, 0, 0, { color: 0x9aa2ad, metal: true, rx: 0 }));
        for (let k = 0; k < 4; k++) {
          const a = Math.PI / 4 + k * Math.PI / 2;
          const L = R1 * 2 - 0.3;
          fr.geo(F.GEO.cyl(0.022, 0.022, L, 6), 0, 0, -0.14, { color: 0x7d848f, metal: true, rz: a });
        }
        /* panel oktagonal pusat (belakang bintang) */
        fr.cyl(0.66, 0.66, 0.1, 0, 0, -0.06, { color: 0x14181f, rx: Math.PI / 2 }, 8);
        /* dudukan tiang / kabel gantung */
        if (hang) {
          [-0.9, 0.9].forEach(dx => {
            fr.cyl(0.014, 0.014, 4.5, dx * 0.8, R1 + 2.05, 0, { color: 0x2b313d, metal: true, rz: dx * 0.18 }, 6);
          });
          fr.box(0.1, 0.09, 0.1, 0, R1 + 4.2, 0, { color: 0x2a2e37, metal: true });
        } else {
          fr.cyl(0.05, 0.075, R1 + 0.5, 0, (R1 + 0.5) / 2 - R1, 0, { color: 0x2b313d, metal: true }, 10);
          fr.cyl(0.3, 0.36, 0.1, 0, -R1 - 0.02, 0, { color: 0x1b2029 }, 12);
        }
        fr.bake(G, 'ringframe');

        /* ---- segmen LED di celah antar-ring (menyala cyan, denyut musik) ---- */
        const segItems = [];
        const pushSeg = (m, a) => {
          const mtx = new T.Matrix4();
          const q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, a));
          mtx.compose(new T.Vector3(Math.cos(a) * m, Math.sin(a) * m, 0), q, new T.Vector3(1, 1, 1));
          segItems.push({ geo: F.GEO.box(0.3, 0.09, 0.05), m: mtx, color: 0xffffff });
        };
        for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; pushSeg((R1 + R2) / 2, a); pushSeg((R2 + R3) / 2, a); }
        const ledSeg = new T.Mesh(F.mergeItems(segItems), new T.MeshBasicMaterial({ color: 0x2fd6ff, toneMapped: false }));
        G.add(ledSeg);

        /* ---- bintang shuriken 6 lengan (berputar, putih menyala) ---- */
        const star = new T.Group();
        const starItems = [];
        for (let k = 0; k < 6; k++) {
          const a = k / 6 * Math.PI * 2;
          const mtx = new T.Matrix4();
          const q = new T.Quaternion().setFromEuler(new T.Euler(0, 0, a));
          mtx.compose(new T.Vector3(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0), q, new T.Vector3(1, 1, 1));
          starItems.push({ geo: F.GEO.box(0.78, 0.1, 0.035), m: mtx, color: 0xffffff });
        }
        const starMesh = new T.Mesh(F.mergeItems(starItems), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        star.add(starMesh);
        const hexC = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.05, 6), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        hexC.rotation.x = Math.PI / 2;
        star.add(hexC);
        star.position.z = 0.05;
        G.add(star);

        /* ---- karosel: 12 moving head mini radial (badan + lensa + beam) ---- */
        const carousel = new T.Group();
        const hb = F.newBake();
        const lensItems = [];
        const beams = [];
        for (let k = 0; k < 12; k++) {
          const a = k / 12 * Math.PI * 2 + Math.PI / 12;   /* 1 di paling atas */
          const ca = Math.cos(a), sa = Math.sin(a);
          /* badan head memanjang radial (Y lokal = arah radial) */
          hb.box(0.15, 0.26, 0.15, ca * (R1 + 0.06), sa * (R1 + 0.06), 0, { color: 0x1d222c, metal: true, rz: a - Math.PI / 2 });
          hb.box(0.09, 0.05, 0.09, ca * (R1 + 0.2), sa * (R1 + 0.2), 0, { color: 0x10141b, rz: a - Math.PI / 2 });
          /* lensa (merge, warna runtime) */
          const lq = new T.Quaternion().setFromEuler(new T.Euler(0, 0, a - Math.PI / 2));
          const lm = new T.Matrix4().compose(new T.Vector3(ca * (R1 + 0.2), sa * (R1 + 0.2), 0), lq, new T.Vector3(1, 1, 1));
          lensItems.push({ geo: new T.CircleGeometry(0.05, 10), m: lm, color: 0xffffff });
          /* lengan beam radial keluar */
          const arm = new T.Group();
          arm.position.set(ca * (R1 + 0.18), sa * (R1 + 0.18), 0);
          arm.rotation.z = a - Math.PI / 2;
          const armTilt = new T.Group();
          armTilt.rotation.x = -Math.PI / 2;          /* beam +Z → radial keluar */
          arm.add(armTilt);
          const bp = F.makeBeamPair(armTilt, 0.34);
          carousel.add(arm);
          beams.push(Object.assign(bp, { baseLen: 18, baseR: 0.38 }));
        }
        hb.bake(carousel, 'ringheads');
        const lenses = new T.Mesh(F.mergeItems(lensItems), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
        carousel.add(lenses);
        G.add(carousel);

        const glowC = F.makeGlow(4.6);
        glowC.position.z = 0.12;
        G.add(glowC);

        fx.parts = { star, carousel, ledSeg, lenses, beams, glowC };
        fx.obR = 1.5;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        /* shuriken berputar + karosel berlawanan arah */
        P.star.rotation.z += ctx.dt * (0.22 + ctx.beatEnv * 1.15);
        P.carousel.rotation.z -= ctx.dt * (0.09 + ctx.beatEnv * 0.24);
        /* segmen LED denyut cyan mengikuti mid/beat (basis cerah — tetap
           terlihat jelas bahkan tanpa musik) */
        const pulse = 0.85 + ctx.bands.mid * 0.3 + ctx.beatEnv * 0.3;
        P.ledSeg.material.color.setRGB(0.3 * pulse, 0.92 * pulse, 1.0 * pulse);
        P.lenses.material.color.copy(out.col).multiplyScalar(Math.max(0.16, out.dimEff * 1.3));
        P.glowC.material.color.copy(out.col);
        P.glowC.material.opacity = Math.min(1, 0.3 + out.dimEff * 0.62);
        /* 12 beam radial — panjang ikut beat (ledak). v3.4 lebih terang. */
        const hz = NA.g3d ? NA.g3d.haze : 0.68;
        const vol = 0.78 + hz * 0.52;
        for (const b of P.beams) {
          const len = b.baseLen * out.focus * F.master.lenMult * (0.7 + ctx.beatEnv * 0.42);
          const rad = b.baseR * out.zoom;
          b.pivot.scale.set(rad, len, rad);
          b.outer.material.color.copy(out.col);
          b.outer.material.opacity = Math.min(0.62, 0.32 * out.dimEff * vol);
          if (b.core) {
            b.core.material.color.copy(out.col).multiplyScalar(1.35);
            b.core.material.opacity = Math.min(0.9, 0.62 * out.dimEff * vol);
          }
        }
      }
    },

    /* ================= SOUND ================= */

    /* ---------- LINE ARRAY BETAVO (B5-Z515 + S100-1) ---------- */
    linearray: {
      name: 'LINE ARRAY', cat: 'sound', ico: '🔈', desc: 'Line array BETAVO 5 box (mid B5-Z515 + high S100-1) + tiang',
      props: { dim: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        /* tiang gantung + kaki */
        const mast = F.newBake();
        mast.cyl(0.065, 0.095, 8.4, 0, 4.2, 0, { color: 0x323947, metal: true }, 10);
        for (let i = 0; i < 3; i++) {
          const a = i * 2.094 + 0.5;
          mast.geo(F.GEO.cyl(0.032, 0.032, 1.7, 6), Math.sin(a) * 0.72, 0.78, Math.cos(a) * 0.72, { color: 0x2b313d, metal: true, rx: Math.cos(a) * 0.55, rz: -Math.sin(a) * 0.55 });
        }
        mast.box(1.9, 0.1, 0.26, 0, 8.42, 0.08, { color: 0x232838, metal: true });  /* frame terbang */
        mast.bake(G, 'mast');

        /* 5 box melengkung (J-curve) — tiap box: shell + 2 mid + horn */
        const boxes = [];
        const cones = [];
        const NB = 5;
        for (let i = 0; i < NB; i++) {
          const f = i / (NB - 1) - 0.5;
          const bx = new T.Group();
          const bb = F.newBake();
          /* shell trapesium (atas menyempit — kurva J ala array nyata) */
          bb.trap(0.74, 0.86, 0.6, 0.66, 0, 0, 0, { color: 0x14181f });
          bb.box(0.88, 0.05, 0.68, 0, 0.29, 0, { color: 0x1d222c });
          bb.box(0.88, 0.05, 0.68, 0, -0.29, 0, { color: 0x1d222c });
          /* 2 driver mid + horn high di tengah atas */
          [-0.2, 0.2].forEach(dx => {
            F.addWoofer(bb, dx, -0.07, 0.31, 0.15);
          });
          /* horn S100 */
          bb.cyl(0.115, 0.04, 0.1, 0, 0.16, 0.33, { color: 0x10141b, rx: Math.PI / 2 }, 10);
          bb.cyl(0.118, 0.118, 0.012, 0, 0.16, 0.385, { color: 0x232a38, rx: Math.PI / 2 }, 10);
          /* pin rigging samping */
          [-0.44, 0.44].forEach(sx => bb.cyl(0.014, 0.014, 0.1, sx, 0, 0, { color: 0x6a7280, metal: true, rz: Math.PI / 2 }, 6));
          /* bumper sudut silver */
          [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => {
            bb.box(0.07, 0.07, 0.07, sx * 0.4, sy > 0 ? 0.25 : -0.25, 0.3, { color: 0x9aa2ad, metal: true });
          });
          bb.bake(bx, 'labox');
          /* logo BETAVO di box paling bawah */
          if (i === NB - 1) {
            const logo = new T.Mesh(new T.PlaneGeometry(0.34, 0.085),
              new T.MeshBasicMaterial({ map: F.logoTex('BETAVO', '#0c0f14', '#8ff0ff'), toneMapped: false }));
            logo.position.set(0, -0.5, 0.34);
            bx.add(logo);
          }
          bx.position.set(f * 0.92, 8.06 - i * 0.655, 0.05);
          bx.rotation.z = f * 0.34;
          G.add(bx);
          boxes.push(bx);
          cones.push(bx);
        }
        fx.parts = { boxes };
        fx.sound = true;
        fx.obR = 0.9;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts;
        const pump = 1 + ctx.bands.low * 0.028;
        P.boxes.forEach((b, i) => {
          b.scale.setScalar(pump + ctx.bands.mid * 0.012 * (i % 2));
        });
      }
    },

    /* ---------- TOP SOUND : speaker top sesuai MENTAHAN box sound ----------
       Foto mentahan: box trapesium hitam duco, 2 woofer besar bertumpuk
       vertikal (double 15") + horn waveguide terpusat di antara keduanya,
       bumper sudut, handle samping — ditumpuk 2-3 unit di menara rigging. */
    tops: {
      name: 'TOP SOUND', cat: 'sound', ico: '🎧', desc: 'Speaker top double-15 + horn tengah (mentahan box sound)',
      props: { dim: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const W = 1.1, H = 1.34, D = 0.92;
        const bk = F.newBake();
        /* kabinet trapesium (atas menyempit — stack melengkung ala mentahan) */
        bk.trap(W * 0.88, W, H, D, 0, H / 2, 0, { color: 0x171c24 });
        /* pelat bawah + lis depan */
        bk.box(W + 0.03, 0.05, D + 0.03, 0, 0.025, 0, { color: 0x10141b });
        bk.box(W + 0.02, 0.055, 0.03, 0, H - 0.03, D / 2 - 0.01, { color: 0x222834 });
        /* bumper sudut silver — terbaca jelas di malam (khas box horeg) */
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => {
          bk.box(0.09, 0.09, 0.09, sx * (W / 2 - 0.02), sy > 0 ? H - 0.06 : 0.07, D / 2 - 0.03, { color: 0x9aa2ad, metal: true });
          bk.box(0.09, 0.09, 0.09, sx * (W / 2 - 0.02), sy > 0 ? H - 0.06 : 0.07, -D / 2 + 0.03, { color: 0x6a7280, metal: true });
        });
        /* handle samping */
        [-1, 1].forEach(sx => bk.box(0.05, 0.06, 0.24, sx * (W / 2 + 0.005), H * 0.55, 0, { color: 0x0a0c10 }));
        /* 2 woofer 15" bertumpuk vertikal + horn tengah (posisi driver mentahan) */
        F.addWoofer(bk, 0, H * 0.27, D / 2 - 0.05, 0.27);
        F.addWoofer(bk, 0, H * 0.76, D / 2 - 0.05, 0.27);
        /* horn waveguide S100 terpusat di antara dua woofer */
        bk.cyl(0.155, 0.055, 0.15, 0, H * 0.515, D / 2 - 0.03, { color: 0x0d1015, rx: Math.PI / 2 }, 12);
        bk.cyl(0.158, 0.158, 0.012, 0, H * 0.515, D / 2 + 0.045, { color: 0x232a38, rx: Math.PI / 2 }, 12);
        /* slot port bawah */
        bk.box(W * 0.5, 0.07, 0.04, 0, 0.115, D / 2 - 0.01, { color: 0x07080c });
        bk.bake(G, 'tops');
        /* strip LED bawah depan — mesh terpisah (denyut bass global) */
        const strip = new T.Mesh(F.GEO.box(W * 0.7, 0.055, 0.03), F.stripMat());
        strip.position.set(0, 0.075, D / 2 + 0.012);
        G.add(strip);

        /* logo strip atas */
        const logo = new T.Mesh(new T.PlaneGeometry(0.4, 0.07),
          new T.MeshBasicMaterial({ map: F.logoTex('HOREG SOUND', '#0c0f14', '#ffd76a'), toneMapped: false }));
        logo.position.set(0, H - 0.09, D / 2 + 0.006);
        G.add(logo);

        /* 2 cone woofer dinamis — memompa mengikuti mid (alive) */
        const cones = [], caps = [];
        [H * 0.27, H * 0.76].forEach(y => {
          const cone = new T.Mesh(new T.CylinderGeometry(0.09, 0.235, 0.12, 18, 1, true),
            new T.MeshStandardMaterial({ color: 0x191d26, roughness: 0.85 }));
          cone.rotation.x = Math.PI / 2;
          cone.position.set(0, y, D / 2 - 0.07);
          G.add(cone); cones.push(cone);
          const cap = new T.Mesh(new T.SphereGeometry(0.075, 10, 8),
            new T.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.4, metalness: 0.75 }));
          cap.position.set(0, y, D / 2 - 0.03);
          cap.scale.z = 0.6;
          G.add(cap); caps.push(cap);
        });
        /* mulut horn menyala di high */
        const throat = new T.Mesh(new T.CircleGeometry(0.055, 12), new T.MeshBasicMaterial({ color: 0x2a3242, toneMapped: false }));
        throat.position.set(0, H * 0.515, D / 2 + 0.052);
        G.add(throat);

        fx.parts = { cones, caps, throat };
        fx.sound = true;
        fx.obR = 0.85;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts;
        const pump = ctx.bands.mid;
        P.cones.forEach((c, i) => { c.position.z = 0.92 / 2 - 0.07 + pump * 0.035 * (i ? 1 : 0.8); });
        P.caps.forEach((cp, i) => {
          cp.position.z = 0.92 / 2 - 0.03 + pump * 0.05 * (i ? 1 : 0.8);
          cp.scale.setScalar(1 + pump * 0.05);
          cp.scale.z = 0.6 * (1 + pump * 0.12);
        });
        const v = Math.min(1, ctx.bands.high * 1.4);
        P.throat.material.color.setRGB(0.16 + v * 0.55, 0.2 + v * 0.5, 0.26 + v * 0.55);
      }
    },

    /* ---------- SUB CLA 18" (scoop bin) ---------- */
    subcla: {
      name: 'SUB CLA', cat: 'sound', ico: '🔊', desc: 'Subwoofer CLA 18 inci — bass horeg (driver B10-L103)',
      props: { dim: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const W = 1.42, H = 1.62, D = 1.18;
        const bk = F.newBake();
        bk.box(W, H, D, 0, H / 2, 0, { color: 0x1b2029 });                                  /* kabinet besar (scoop dalam) */
        bk.box(W + 0.03, 0.07, D + 0.03, 0, 0.035, 0, { color: 0x141922 });                  /* pelat bawah */
        /* horn mouth bawah depan (slot scoop lebar) */
        bk.box(W * 0.88, 0.4, 0.07, 0, 0.26, D / 2 - 0.02, { color: 0x07080c });
        /* 2 port pipa terlihat di muka bawah (potongan mentahan: deretan port) */
        [-0.36, 0.36].forEach(dx => {
          bk.cyl(0.095, 0.095, 0.1, dx, 0.26, D / 2 - 0.05, { color: 0x0a0d12, rx: Math.PI / 2 }, 12);
          bk.tor(0.095, 0.016, dx, 0.26, D / 2 + 0.005, { color: 0x3a4250, metal: true, rx: Math.PI / 2 });
        });
        /* corner protector 8 titik silver BESAR — terbaca jelas di malam */
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
          [[-1, 1]].forEach(([sz]) => {
            bk.box(0.14, 0.14, 0.14, sx * (W / 2 - 0.035), sy > 0 ? H - 0.05 : 0.075, sz * (D / 2 - 0.035), { color: 0x9aa2ad, metal: true });
          });
        });
        /* handle samping besar */
        [-1, 1].forEach(sx => {
          bk.box(0.06, 0.09, 0.3, sx * (W / 2 + 0.005), H * 0.6, 0, { color: 0x0a0c10 });
        });
        /* woofer exposed 18" BESAR (ring + surround + dustcap bake) */
        F.addWoofer(bk, 0, H * 0.64, D / 2 - 0.04, 0.5);
        bk.bake(G, 'sub');
        /* strip LED atas — mesh terpisah (denyut bass global, khas box horeg) */
        const strip = new T.Mesh(F.GEO.box(W * 0.9, 0.07, 0.035), F.stripMat());
        strip.position.set(0, H - 0.05, D / 2 + 0.015);
        G.add(strip);
        /* strip LED vertikal di dua sudut depan — frame khas box sound horeg */
        [-1, 1].forEach(sx => {
          const vs = new T.Mesh(F.GEO.box(0.045, H * 0.62, 0.035), F.stripMat());
          vs.position.set(sx * (W / 2 - 0.05), H * 0.5, D / 2 + 0.015);
          G.add(vs);
        });

        /* logo CLA 18 */
        const logo = new T.Mesh(new T.PlaneGeometry(0.72, 0.15),
          new T.MeshBasicMaterial({ map: F.logoTex('C L A 18', '#0c0f14', '#ffb300'), toneMapped: false }));
        logo.position.set(0, 0.13, D / 2 + 0.005);
        G.add(logo);

        /* cone dinamis (pump bass) */
        const cone = new T.Mesh(new T.CylinderGeometry(0.15, 0.43, 0.16, 22, 1, true),
          new T.MeshStandardMaterial({ color: 0x191d26, roughness: 0.85 }));
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, H * 0.64, D / 2 - 0.07);
        G.add(cone);
        const cap = new T.Mesh(new T.SphereGeometry(0.13, 12, 8),
          new T.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.4, metalness: 0.75 }));
        cap.position.set(0, H * 0.64, D / 2 - 0.02);
        cap.scale.z = 0.6;
        G.add(cap);

        fx.parts = { cone, cap, shell: G.children[0] };
        fx.sound = true;
        fx.obR = 1.2;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts;
        const pump = ctx.bands.low;
        P.cone.position.z = (1.18 / 2 - 0.07) + pump * 0.055;
        P.cap.position.z = (1.18 / 2 - 0.02) + pump * 0.08;
        P.cap.scale.setScalar(1 + pump * 0.06);
        P.cap.scale.z = 0.6 * (1 + pump * 0.1);
      }
    },

    /* ---------- SUB PARATEL ---------- */
    subparatel: {
      name: 'SUB PARATEL', cat: 'sound', ico: '📻', desc: 'Sub paratel lebar — dengung jauh',
      props: { dim: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const W = 1.9, H = 1.12, D = 1.0;
        const bk = F.newBake();
        bk.box(W, H, D, 0, H / 2, 0, { color: 0x1b2029 });
        /* 2 port besar + driver tengah */
        [-0.55, 0.55].forEach(dx => {
          bk.cyl(0.17, 0.17, 0.07, dx, H / 2, D / 2 - 0.01, { color: 0x07080c, rx: Math.PI / 2 }, 14);
        });
        F.addWoofer(bk, 0, H / 2, D / 2 - 0.04, 0.34);
        /* handle + sudut */
        [-1, 1].forEach(sx => bk.box(0.05, 0.07, 0.24, sx * (W / 2 + 0.005), H * 0.6, 0, { color: 0x0a0c10 }));
        bk.bake(G, 'sub');
        const logo = new T.Mesh(new T.PlaneGeometry(0.62, 0.12),
          new T.MeshBasicMaterial({ map: F.logoTex('PARATEL', '#0c0f14', '#ff5252'), toneMapped: false }));
        logo.position.set(0, 0.13, D / 2 + 0.005);
        G.add(logo);
        const cap = new T.Mesh(new T.SphereGeometry(0.09, 10, 8),
          new T.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.4, metalness: 0.75 }));
        cap.position.set(0, H / 2, D / 2 - 0.02);
        cap.scale.z = 0.6;
        G.add(cap);
        fx.parts = { cap };
        fx.sound = true;
        fx.obR = 1.35;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts;
        const pump = ctx.bands.low;
        P.cap.position.z = 0.48 + pump * 0.06;
        P.cap.scale.setScalar(1 + pump * 0.05);
        P.cap.scale.z = 0.6;
      }
    },

    /* ---------- TASSO (horn column) ---------- */
    tasso: {
      name: 'TASSO', cat: 'sound', ico: '📢', desc: 'Tasso sepasang — horn high S100-1 nyaring',
      props: { dim: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const bk = F.newBake();
        bk.box(0.38, 1.0, 0.38, 0, 0.5, 0, { color: 0x14181f });   /* dudukan */
        /* 2 kolom horn (kiri kanan) */
        [-0.22, 0.22].forEach(side => {
          const col = F.GEO.cyl(0.05, 0.05, 1.2, 8);
          bk.geo(col, side * 0.6, 1.55, 0, { color: 0x1d222c, rz: side * 0.3 });
          for (let i = 0; i < 4; i++) {
            const y = 1.15 + i * 0.27;
            /* bell horn mengarah depan-atas */
            const bell = F.GEO.cyl(0.13, 0.045, 0.22, 10);
            bk.geo(bell, side * (0.22 + Math.sin(side * 0.3) * (y - 1.0) * 0.35), y, 0.07, { color: 0x10141b, rx: Math.PI / 2 - 0.12 });
            bk.cyl(0.132, 0.132, 0.012, side * (0.22 + Math.sin(side * 0.3) * (y - 1.0) * 0.35), y, 0.18, { color: 0x232a38, rx: Math.PI / 2 - 0.12 }, 10);
          }
        });
        bk.bake(G, 'tasso');
        /* mulut horn menyala mengikuti high band */
        const mouths = [];
        [-1, 1].forEach(side => {
          for (let i = 0; i < 4; i++) {
            const y = 1.15 + i * 0.27;
            const m = new T.Mesh(new T.CircleGeometry(0.115, 10), new T.MeshBasicMaterial({ color: 0x2a3242, toneMapped: false }));
            m.position.set(side * (0.22 + Math.sin(side * 0.3) * (y - 1.0) * 0.35), y, 0.19);
            m.rotation.x = -0.12;
            G.add(m);
            mouths.push(m);
          }
        });
        fx.parts = { mouths };
        fx.sound = true;
        fx.obR = 0.75;
        return G;
      },
      tick(fx, out, ctx) {
        const P = fx.parts, F = NA.g3dFixtures;
        const v = Math.min(1, ctx.bands.high * 1.3);
        const c = F.master.blackout ? 0x0a0e14 : new F.T.Color().setRGB(0.16 + v * 0.5, 0.2 + v * 0.45, 0.26 + v * 0.5);
        P.mouths.forEach(m => m.material.color.copy(c));
      }
    },

    /* ---------- VIDIOTRON (LED wall) ---------- */
    vidiotron: {
      name: 'VIDIOTRON', cat: 'sound', ico: '📺', desc: 'Layar vidiotron — spektrum & animasi horeg live',
      props: { dim: 1 },
      build(fx) {
        const T = NA.g3dFixtures.T, F = NA.g3dFixtures;
        F.initMats();
        const G = new T.Group();
        const W = 3.4, H = 2.3;
        /* kaki penyangga truss mini */
        const bk = F.newBake();
        [-1.4, 1.4].forEach(dx => {
          bk.box(0.12, 1.35, 0.12, dx, 0.7, 0.16, { color: 0x2b313d, metal: true });
          bk.box(0.5, 0.06, 0.4, dx, 0.03, 0.16, { color: 0x232838, metal: true });
        });
        /* bingkai layar + panel bezel */
        bk.box(W + 0.24, H + 0.24, 0.18, 0, 1.42 + H / 2 + 0.05, 0, { color: 0x10141b });
        bk.box(W + 0.08, 0.1, 0.2, 0, 1.42 + 0.05, 0, { color: 0x1d222c });
        bk.bake(G, 'frame');
        /* layar */
        const screen = new T.Mesh(new T.PlaneGeometry(W, H),
          new T.MeshBasicMaterial({ map: F.getVioTexture(), toneMapped: false }));
        screen.position.set(0, 1.42 + H / 2 + 0.05, 0.1);
        G.add(screen);
        fx.parts = { screen };
        fx.sound = true;
        fx.vio = true;
        fx.obR = 1.6;
        return G;
      },
      tick() { /* konten digambar terpusat */ }
    }
  },

  /* ================= VIDIOTRON TERPUSAT ================= */
  getVioTexture() {
    if (this._vioTex) return this._vioTex;
    const T = this.T;
    this._vioCv = document.createElement('canvas');
    this._vioCv.width = 512; this._vioCv.height = 352;
    this._vioCtx = this._vioCv.getContext('2d');
    this._vioTex = new T.CanvasTexture(this._vioCv);
    return this._vioTex;
  },

  drawVidiotron(ctx) {
    this._vioT += ctx.dt;
    if (this._vioT < 0.066) return;   /* ~15 fps */
    this._vioT = 0;
    const g = this._vioCtx, W = 512, H = 352;
    const t = ctx.t;
    const mode = this.master.vioMode;
    const beat = ctx.beatEnv;

    this._vioHist.push([ctx.bands.low, ctx.bands.mid, ctx.bands.high]);
    if (this._vioHist.length > 42) this._vioHist.shift();

    g.fillStyle = '#04060d';
    g.fillRect(0, 0, W, H);

    if (mode === 'spektrum') {
      g.fillStyle = '#0a1224'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < this._vioHist.length; i++) {
        const [lo, mid, hi] = this._vioHist[i];
        const x = W - 8 - i * 12;
        const cols = [['#ff3d6e', lo], ['#ffd23e', mid], ['#3ddcff', hi]];
        cols.forEach(([c, v], k) => {
          const h = (v * 0.9 + 0.04) * (H - 90);
          g.fillStyle = c;
          g.globalAlpha = 0.85 - i * 0.012;
          g.fillRect(x, H - 46 - h * (1 - k * 0.28), 7, h * (1 - k * 0.28) + 4);
        });
      }
      g.globalAlpha = 1;
      const n = 26;
      for (let i = 0; i < n; i++) {
        const v = Math.abs(Math.sin(t * 3.1 + i * 1.7)) * ctx.bands.mid + ctx.bands.low * Math.abs(Math.sin(i * 0.6));
        const h = 18 + v * 130 + beat * 24;
        const hue = (i * 14 + t * 60) % 360;
        g.fillStyle = `hsl(${hue},90%,60%)`;
        g.fillRect(10 + i * 19, H - 40 - h, 13, h);
      }
      g.fillStyle = '#8b94ab'; g.font = '700 26px Chakra Petch';
      g.fillText('AUDIO ENGINE — DESA MERIAH', 14, 32);
    } else if (mode === 'horeg') {
      const gr = g.createLinearGradient(0, 0, W, H);
      const hue = (t * 40) % 360;
      gr.addColorStop(0, `hsl(${hue},70%,12%)`);
      gr.addColorStop(1, `hsl(${(hue + 60) % 360},70%,18%)`);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(255,255,255,.1)';
      for (let i = 0; i < 8; i++) {
        const y = (i * 44 + t * 60) % H;
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y - 30); g.stroke();
      }
      g.font = `900 ${86 + beat * 12}px Chakra Petch`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = `hsl(${(hue + 180) % 360},95%,65%)`;
      g.fillText('HOREG!!', W / 2, H / 2 - 20);
      g.fillStyle = '#fff'; g.font = '700 30px Chakra Petch';
      g.fillText('SAOUND SISTEM DESA MERIAH', W / 2, H / 2 + 58);
      g.textAlign = 'left';
    } else {
      const blocks = 6;
      for (let i = 0; i < blocks; i++) {
        const hue = (i * 60 + t * 90) % 360;
        const on = (Math.floor(t * 4) + i) % 3 !== 0;
        g.fillStyle = on ? `hsl(${hue},85%,${42 + beat * 16}%)` : `hsl(${hue},60%,14%)`;
        g.fillRect((i * W) / blocks, 0, W / blocks, H);
      }
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.fillRect(0, H / 2 - 44, W, 88);
      g.fillStyle = '#fff'; g.font = '900 52px Chakra Petch';
      g.textAlign = 'center';
      g.fillText('DJ DESA MERIAH', W / 2, H / 2 + 8);
      g.textAlign = 'left';
    }
    /* grid pixel LED + scanline (kesan layar LED sungguhan) */
    g.fillStyle = 'rgba(0,0,0,.34)';
    for (let y = 0; y < H; y += 16) g.fillRect(0, y, W, 1.6);
    for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 1.6, H);
    g.fillStyle = 'rgba(0,0,0,.14)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    if (this._vioTex) this._vioTex.needsUpdate = true;
  },

  /* ================= CRUD FIXTURE ================= */
  init() {
    this.T = NA.g3d.T;
    this.S = NA.g3d.scene;
    this.initMats();
    const T = this.T;
    this.ring = new T.Mesh(new T.RingGeometry(0.72, 0.9, 36),
      new T.MeshBasicMaterial({ color: 0x6c63ff, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.S.add(this.ring);
  },

  add(key, x, z, y, rot, props, silent) {
    const def = this.CATALOG[key];
    if (!def) return null;
    const fx = {
      id: this.nextId++, key, def,
      x, z, y: y || 0, rot: rot || 0,
      props: Object.assign({}, def.props, props || {}),
      out: {}, name: def.name + ' ' + this.nextId
    };
    fx.group = def.build(fx);
    fx.group.position.set(fx.x, fx.y, fx.z);
    fx.group.rotation.y = fx.rot;
    fx.group.userData.fxId = fx.id;
    this.S.add(fx.group);
    this.fixtures.push(fx);
    if (fx.obR) NA.g3dWorld.addObstacle('fx' + fx.id, fx.x, fx.z, fx.obR);
    if (!silent) {
      NA.toast(def.name + ' ditaruh');
      this.save();
    }
    return fx;
  },

  remove(fx) {
    if (!fx) return;
    this.S.remove(fx.group);
    if (fx.parts && fx.parts.pool) this.S.remove(fx.parts.pool);
    NA.g3dWorld.removeObstacle('fx' + fx.id);
    this.fixtures = this.fixtures.filter(f => f !== fx);
    if (this.selected === fx) this.deselect();
    this.save();
  },

  select(fx) {
    this.selected = fx;
    this.ring.visible = true;
    this.ring.position.set(fx.x, NA.g3dWorld.platformAt(fx.x, fx.z) + 0.06, fx.z);
    if (NA.g3dOperator) NA.g3dOperator.onSelect(fx);
  },

  deselect() {
    this.selected = null;
    this.ring.visible = false;
    if (NA.g3dOperator) NA.g3dOperator.onSelect(null);
    NA.g3dMain && NA.g3dMain.hideSelInfo();
  },

  /* ---------- ghost / taruh baru ----------
     v3.4: props bisa dibawa (beam preset tersimpan) + offset tinggi dy
     supaya tombol NAIK+/TURUN− benar-benar mengangkat ghost (dulu y
     ditimpa platformAt sehingga tombol tidak berefek). ---------- */
  startGhost(key, props) {
    this.cancelGhost();
    const def = this.CATALOG[key];
    if (!def) return;
    const fx = { id: -1, key, def, x: 0, z: 6, y: 0, rot: 0, props: Object.assign({}, def.props, props || {}), out: {}, name: 'ghost' };
    fx.group = def.build(fx);
    /* ghost: ganti material jadi clone transparan (jangan sentuh material bersama!) */
    fx.group.traverse(o => {
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const cl = mats.map(m => {
          const c = m.clone();
          c.transparent = true;
          c.opacity = Math.min(c.opacity === undefined ? 1 : c.opacity, 0.55);
          return c;
        });
        o.material = Array.isArray(o.material) ? cl : cl[0];
      }
    });
    fx.group.position.set(fx.x, fx.y, fx.z);
    this.S.add(fx.group);
    this.ghost = { key, fx, rot: 0, dy: 0 };
    const c = NA.g3dChar.pos;
    this.setGhostPos(c.x, c.z + 2.5);
    if (NA.g3dMain && NA.g3dMain.showBuildStatus) NA.g3dMain.showBuildStatus();
  },

  setGhostPos(x, z) {
    if (!this.ghost) return;
    if (this.snap) { x = Math.round(x / this.SNAP) * this.SNAP; z = Math.round(z / this.SNAP) * this.SNAP; }
    /* tinggi = permukaan + offset NAIK/TURUN yang dipilih player */
    const y = NA.g3dWorld.platformAt(x, z) + (this.ghost.dy || 0);
    this.ghost.fx.x = x; this.ghost.fx.z = z; this.ghost.fx.y = y;
    this.ghost.fx.group.position.set(x, y, z);
    this.ghost.fx.group.rotation.y = this.ghost.rot;
  },

  /* naik/turunkan ghost (tombol NAIK+/TURUN−, R/F saat ghost) */
  liftGhost(dy) {
    if (!this.ghost) return;
    this.ghost.dy = Math.max(0, (this.ghost.dy || 0) + dy);
    this.setGhostPos(this.ghost.fx.x, this.ghost.fx.z);
  },

  moveGhost(lx, ly) {
    if (!this.ghost) return;
    const p = NA.g3dInput.groundPoint(lx, ly);
    if (p) this.setGhostPos(p.x, p.z);
  },

  moveGhostTo(p) { if (p) this.setGhostPos(p.x, p.z); },

  rotateGhost(dir) {
    if (!this.ghost) return;
    this.ghost.rot += dir * Math.PI / 12;
    this.ghost.fx.group.rotation.y = this.ghost.rot;
  },

  rotateSel(dir) {
    const fx = this.selected;
    if (!fx) return;
    fx.rot += dir * Math.PI / 12;
    fx.group.rotation.y = fx.rot;
    this.save();
  },

  liftSel(dy) {
    const fx = this.selected;
    if (!fx) return;
    const base = NA.g3dWorld.platformAt(fx.x, fx.z);
    fx.y = Math.max(base, fx.y + dy);
    fx.group.position.y = fx.y;
    this.ring.position.y = fx.y + 0.06;
    this.save();
  },

  placeGhost() {
    if (!this.ghost) return;
    const g = this.ghost;
    const fx = this.add(g.key, g.fx.x, g.fx.z, g.fx.y, g.rot, g.fx.props);
    this.cancelGhost();
    if (fx) {
      this.select(fx);
      NA.g3dMain.showSelInfo();
    }
    /* status TARUH/BATAL otomatis hilang setelah objek ditaruh */
    if (NA.g3dMain && NA.g3dMain.showBuildStatus) NA.g3dMain.showBuildStatus();
  },

  cancelGhost() {
    if (this.ghost) {
      this.S.remove(this.ghost.fx.group);
      this.ghost = null;
    }
    /* bar TARUH/BATAL (Esc) ikut hilang begitu ghost tidak ada */
    if (NA.g3dMain && NA.g3dMain.showBuildStatus) NA.g3dMain.showBuildStatus();
  },

  removeSel() {
    const fx = this.selected;
    if (!fx) return;
    NA.toast(fx.def.name + ' dihapus');
    this.remove(fx);
    NA.g3dMain.hideSelInfo();
  },

  duplicateSel() {
    const fx = this.selected;
    if (!fx) return;
    const nfx = this.add(fx.key, fx.x + 1.2, fx.z + 0.4, fx.y, fx.rot, Object.assign({}, fx.props));
    if (nfx) { this.select(nfx); NA.toast(fx.def.name + ' diduplikat'); }
  },

  /* ---------- geser ---------- */
  dragFixture(drag, p) {
    const fx = drag.fixture;
    let x = p.x + drag.offX, z = p.z + drag.offZ;
    if (this.snap) { x = Math.round(x / this.SNAP) * this.SNAP; z = Math.round(z / this.SNAP) * this.SNAP; }
    fx.x = x; fx.z = z;
    fx.y = NA.g3dWorld.platformAt(x, z) + (drag.offY || 0);
    fx.group.position.set(x, fx.y, z);
    this.ring.position.set(x, fx.y + 0.06, z);
  },

  afterDrag() {
    const fx = this.selected;
    if (!fx) return;
    if (fx.obR) NA.g3dWorld.addObstacle('fx' + fx.id, fx.x, fx.z, fx.obR);
    this.ring.position.set(fx.x, NA.g3dWorld.platformAt(fx.x, fx.z) + 0.06, fx.z);
    this.save();
  },

  pickFixture(lx, ly) {
    const ray = NA.g3dInput.ndcRay(lx, ly);
    const groups = this.fixtures.map(f => f.group);
    const hits = ray.intersectObjects(groups, true);
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o && o.userData.fxId === undefined) o = o.parent;
    return this.fixtures.find(f => f.id === (o && o.userData.fxId)) || null;
  },

  /* ================= TICK ================= */
  tick(ctx) {
    this.drawVidiotron(ctx);

    if (this.selected) {
      this.ring.rotation.z += ctx.dt * 0.8;
      this.ring.material.opacity = 0.65 + Math.sin(ctx.t * 4) * 0.3;
    }

    const lights = this.fixtures.filter(f => !f.sound);
    const M = this.master;
    const t = ctx.t;
    ctx.speed = M.speed;

    /* konstanta smoothing: 0.04s (respons) .. 0.26s (sangat halus) */
    const tauBase = 0.26 - M.smooth * 0.22;

    lights.forEach((fx, i) => {
      const out = fx.out;
      /* basis nilai manual */
      out.dim = fx.props.dim;
      out.pan = fx.props.pan;
      out.tilt = fx.props.tilt;
      out.strobe = fx.props.strobe;
      out.focus = fx.props.focus;
      out.zoom = fx.props.zoom;
      out.hue = null;
      out.col = new this.T.Color(fx.props.color || '#ffffff');

      /* jalankan program (kecuali manual).
         Template HANYA gerakan (pan/tilt/dim) — warna & strobo milik player. */
      const prog = NA.g3dPrograms && NA.g3dPrograms.current();
      const hasProg = !!(prog && prog.tick);
      if (hasProg) prog.tick(fx, out, i, lights.length, ctx);

      /* ===== FILTER SMOOTH (motor moving head nyata) =====
         Mode MANUAL (fader DMX) langsung — biar responsif ke slider. */
      if (!fx.mot) fx.mot = { pan: out.pan, tilt: out.tilt, dim: out.dim };
      if (hasProg) {
        const tau = (out.fast ? tauBase * 0.4 : tauBase) / Math.max(0.35, ctx.speed);
        const k = 1 - Math.exp(-Math.max(ctx.dt, 1e-4) / tau);
        fx.mot.pan += (out.pan - fx.mot.pan) * k;
        fx.mot.tilt += (out.tilt - fx.mot.tilt) * k;
        const kd = 1 - Math.exp(-Math.max(ctx.dt, 1e-4) / 0.07);
        fx.mot.dim += (out.dim - fx.mot.dim) * kd;
        out.pan = fx.mot.pan;
        out.tilt = fx.mot.tilt;
        out.dim = fx.mot.dim;
      } else {
        fx.mot.pan = out.pan; fx.mot.tilt = out.tilt; fx.mot.dim = out.dim;
      }

      /* master */
      const dim = out.dim * M.dimmer * (M.blackout ? 0 : 1);
      /* gate strobo */
      let gate = 1;
      if (out.strobe > 0.4) {
        gate = Math.sin(t * Math.PI * 2 * out.strobe + fx.id * 1.7) > -0.1 ? 1 : 0.04;
      }
      out.dimEff = Math.max(0, Math.min(1.25, dim * gate * (1 + (NA.g3d.ctx.sim ? ctx.beatEnv * 0.1 : ctx.beatEnv * 0.22 * M.sens))));
      out.panRad = out.pan * Math.PI / 180;
      out.tiltRad = Math.min(2.4, Math.max(-0.35, out.tilt * Math.PI / 180));

      /* glow kepala */
      if (fx.parts.glow && fx.key !== 'martin') {
        fx.parts.glow.material.color.copy(out.col);
        fx.parts.glow.material.opacity = Math.min(1, 0.26 + out.dimEff * 0.8);
      }
      fx.def.tick(fx, out, ctx);
    });

    /* box sound */
    this.fixtures.filter(f => f.sound).forEach(fx => {
      if (fx.def.tick) fx.def.tick(fx, fx.out, ctx);
    });

    /* strip LED semua box sound denyut mengikuti bass (serempak) */
    if (this._stripMat) {
      const p = 0.85 + Math.min(1, ctx.bands.low * 0.75 + ctx.beatEnv * 0.35);
      const bo = this.master.blackout ? 0.25 : 1;
      this._stripMat.color.setRGB(0.22 * p * bo, 0.9 * p * bo, 1.0 * p * bo);
    }
  },

  /* ================= SIMPAN / MUAT ================= */
  save() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      try {
        const data = this.fixtures.map(f => ({ k: f.key, x: +f.x.toFixed(2), z: +f.z.toFixed(2), y: +f.y.toFixed(2), r: +f.rot.toFixed(3), p: f.props }));
        NA.store.set('g3d_layout_v33', JSON.stringify(data));
      } catch (e) { /* kuota penuh: abaikan */ }
    }, 400);
  },

  restore(json) {
    let data;
    try { data = JSON.parse(json); } catch (e) { return; }
    if (!Array.isArray(data)) return;
    this.clearAll(true);
    data.forEach(d => {
      if (this.CATALOG[d.k]) this.add(d.k, d.x, d.z, d.y, d.r, d.p, true);
    });
  },

  clearAll(silent) {
    [...this.fixtures].forEach(f => this.remove(f));
    if (!silent) NA.toast('Semua fixture dibersihkan');
  }
};
