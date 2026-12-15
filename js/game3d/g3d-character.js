/* ============================================================
   NindyAudio PRO v3.0 — g3d-character.js
   Karakter 3D operator horeg: model low-poly (jaket, topi, headphone),
   animasi prosedural jalan/lari/lompat/diam, physics sederhana
   (gravitasi, platform panggung, collision obstacle).
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dChar = {
  T: null, S: null,
  group: null, pos: null,
  parts: {},
  yaw: 0, vy: 0, onGround: true,
  walkPhase: 0, moving: 0, speedNow: 0,
  WALK: 3.7, RUN: 7.4, GRAV: -19, JUMP: 7.0,
  BOUNDS: 92,
  jacket: '#6C63FF',

  build(x, z) {
    const T = this.T = NA.g3d.T;
    const S = this.S = NA.g3d.scene;
    const G = new T.Group();

    const skin = 0xc9a27a;
    const mk = (geo, color, opts) => {
      const m = new T.Mesh(geo, new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0.05 }, opts || {})));
      return m;
    };

    /* ---------- kaki (pivot pinggul) ---------- */
    const mkLeg = side => {
      const leg = new T.Group();
      const upper = mk(new T.BoxGeometry(0.21, 0.52, 0.24), 0x27303f);
      upper.position.y = -0.26;
      leg.add(upper);
      const lower = mk(new T.BoxGeometry(0.18, 0.5, 0.21), 0x1d2530);
      lower.position.y = -0.75;
      leg.add(lower);
      const shoe = mk(new T.BoxGeometry(0.2, 0.12, 0.34), 0xd8dce8);
      shoe.position.set(0, -1.03, 0.05);
      leg.add(shoe);
      leg.position.set(side * 0.14, 0.98, 0);
      return leg;
    };
    const legL = mkLeg(-1), legR = mkLeg(1);
    G.add(legL, legR);

    /* ---------- badan ---------- */
    const hips = mk(new T.BoxGeometry(0.44, 0.24, 0.3), 0x27303f);
    hips.position.y = 1.06; G.add(hips);
    const torso = mk(new T.BoxGeometry(0.52, 0.62, 0.34), new T.Color(this.jacket).getHex());
    torso.position.y = 1.48; G.add(torso);
    /* resleting + garis jaket */
    const zip = mk(new T.BoxGeometry(0.035, 0.6, 0.02), 0x14181f);
    zip.position.set(0, 1.48, 0.176); G.add(zip);
    /* reflektor strip (khas regu horeg malam) */
    const stripe = mk(new T.BoxGeometry(0.53, 0.06, 0.355), 0xf4f7ff, { emissive: 0xbfc8ff, emissiveIntensity: 0.35 });
    stripe.position.y = 1.36; G.add(stripe);

    /* ---------- lengan (pivot bahu) ---------- */
    const mkArm = side => {
      const arm = new T.Group();
      const upper = mk(new T.BoxGeometry(0.15, 0.5, 0.16), new T.Color(this.jacket).getHex());
      upper.position.y = -0.25; arm.add(upper);
      const lower = mk(new T.BoxGeometry(0.13, 0.46, 0.14), 0x1d2530);
      lower.position.y = -0.71; arm.add(lower);
      const hand = mk(new T.SphereGeometry(0.08, 8, 6), skin);
      hand.position.y = -0.98; arm.add(hand);
      arm.position.set(side * 0.33, 1.74, 0);
      return arm;
    };
    const armL = mkArm(-1), armR = mkArm(1);
    G.add(armL, armR);

    /* ---------- kepala ---------- */
    const neck = mk(new T.CylinderGeometry(0.07, 0.08, 0.1, 8), skin);
    neck.position.y = 1.86; G.add(neck);
    const head = mk(new T.SphereGeometry(0.21, 14, 12), skin);
    head.position.y = 2.08; G.add(head);
    const hair = mk(new T.SphereGeometry(0.215, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), 0x18120c);
    hair.position.y = 2.09; G.add(hair);
    /* topi (belakang) — khas anak sound */
    const cap = mk(new T.SphereGeometry(0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x14181f);
    cap.position.y = 2.12; G.add(cap);
    const brim = mk(new T.BoxGeometry(0.24, 0.03, 0.2), 0x14181f);
    brim.position.set(0, 2.1, 0.26); G.add(brim);
    /* headphone di leher */
    const hp = new T.Mesh(new T.TorusGeometry(0.14, 0.03, 6, 14, Math.PI), new T.MeshStandardMaterial({ color: 0x101319, roughness: 0.6 }));
    hp.position.y = 1.9; hp.rotation.set(Math.PI / 2.2, 0, 0); G.add(hp);
    [-0.14, 0.14].forEach(dx => {
      const cup = mk(new T.CylinderGeometry(0.055, 0.055, 0.04, 8), 0x101319);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(dx, 1.87, 0.05);
      G.add(cup);
    });

    /* ---------- bayangan blob ---------- */
    const blob = new T.Mesh(new T.PlaneGeometry(1.5, 1.5),
      new T.MeshBasicMaterial({ map: NA.g3d.tex.blob, transparent: true, opacity: 0.5, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    G.add(blob);

    this.group = G;
    this.pos = new T.Vector3(x || 0, 0, z || 12);
    G.position.copy(this.pos);
    G.rotation.y = this.yaw;
    S.add(G);
    this.parts = { legL, legR, armL, armR, head, torso, blob, cap };

    /* target kamera mengikuti karakter */
    NA.g3d.cam.target = this.pos;
    NA.g3d.cam.yaw = 0; /* v3.3: kamera di belakang karakter, menghadap PANGGUNG (-Z) */
  },

  /* ganti warna jaket/topi */
  setJacket(hex) {
    this.jacket = hex;
    if (!this.group) return;
    const c = new this.T.Color(hex).getHex();
    this.parts.torso.material.color.setHex(c);
    this.group.children.forEach(ch => {
      if (ch !== this.parts.torso && ch.geometry && ch.geometry.type === 'BoxGeometry' &&
        ch.material && ch.material.color && ch.material.color.getHex() === this._lastJacket) {
        ch.material.color.setHex(c);
      }
    });
    this._lastJacket = c;
  },

  /* dipanggil input: dir {x,z} dunia, run, jumpFlag */
  applyMove(dirX, dirZ, run, jumpReq) {
    this._mx = dirX; this._mz = dirZ;
    this._run = run;
    if (jumpReq && this.onGround) { this.vy = this.JUMP; this.onGround = false; }
  },

  tick(ctx) {
    const dt = Math.min(ctx.dt, 0.05);
    const G = this.group, T = this.T;
    const mx = this._mx || 0, mz = this._mz || 0;
    const moving = (Math.abs(mx) + Math.abs(mz)) > 0.01;
    const spd = (this._run ? this.RUN : this.WALK) * Math.min(1, Math.hypot(mx, mz));

    /* maju */
    if (moving) {
      this.pos.x += mx * spd * dt;
      this.pos.z += mz * spd * dt;
      const targetYaw = Math.atan2(mx, mz);
      let d = targetYaw - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 12);
    }
    this.speedNow += ((moving ? spd : 0) - this.speedNow) * Math.min(1, dt * 10);
    this.moving = moving ? (this._run ? 2 : 1) : 0;

    /* batas desa */
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > this.BOUNDS) {
      this.pos.x *= this.BOUNDS / r;
      this.pos.z *= this.BOUNDS / r;
    }
    /* obstacle */
    for (const o of NA.g3dWorld.obstacles) {
      const dx = this.pos.x - o.x, dz = this.pos.z - o.z;
      const d = Math.hypot(dx, dz), min = o.r + 0.34;
      if (d < min && d > 0.0001) {
        this.pos.x = o.x + dx / d * min;
        this.pos.z = o.z + dz / d * min;
      }
    }

    /* gravitasi + platform */
    const ground = NA.g3dWorld.platformAt(this.pos.x, this.pos.z);
    this.vy += this.GRAV * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= ground) {
      this.pos.y = ground;
      this.vy = 0;
      this.onGround = true;
    }

    /* ---------- animasi ---------- */
    const P = this.parts;
    if (!this.onGround) {
      /* lompat: kaki tekuk, tangan naik */
      const tuck = 0.55;
      P.legL.rotation.x = -tuck; P.legR.rotation.x = -tuck * 0.4;
      P.armL.rotation.x = -2.4; P.armR.rotation.x = -2.4;
      P.armL.rotation.z = 0.5; P.armR.rotation.z = -0.5;
    } else if (this.moving) {
      const f = this.speedNow / this.WALK;
      this.walkPhase += dt * (5 + f * 4.5);
      const sw = Math.sin(this.walkPhase);
      const amp = Math.min(1, f * 0.62) * 0.85;
      P.legL.rotation.x = sw * amp;
      P.legR.rotation.x = -sw * amp;
      P.armL.rotation.x = -sw * amp * 0.8;
      P.armR.rotation.x = sw * amp * 0.8;
      P.armL.rotation.z = 0.12; P.armR.rotation.z = -0.12;
      /* badan naik-turun + maju condong */
      P.torso.rotation.x = 0.05 + f * 0.12;
      P.head.position.y = 2.08 + Math.abs(Math.cos(this.walkPhase)) * 0.035 * f;
      P.blob.scale.setScalar(1 - Math.abs(Math.sin(this.walkPhase)) * 0.12);
    } else {
      /* idle: napas + tengok */
      const t = ctx.t;
      this.walkPhase += dt * 1.1;
      P.legL.rotation.x *= 0.8; P.legR.rotation.x *= 0.8;
      P.armL.rotation.x = Math.sin(t * 1.4) * 0.05;
      P.armR.rotation.x = Math.sin(t * 1.4 + 1) * 0.05;
      P.armL.rotation.z = 0.14 + Math.sin(t * 1.2) * 0.02;
      P.armR.rotation.z = -0.14 - Math.sin(t * 1.1) * 0.02;
      P.torso.rotation.x = Math.sin(t * 1.6) * 0.015;
      P.head.position.y = 2.08 + Math.sin(t * 1.9) * 0.012;
      P.head.rotation.y = Math.sin(t * 0.5) * 0.22;
      P.blob.scale.setScalar(1);
    }

    G.position.copy(this.pos);
    G.rotation.y = this.yaw;

    /* bayangan blob: menempel lantai di bawah karakter (relatif group) */
    const baseY = NA.g3dWorld.platformAt(this.pos.x, this.pos.z);
    P.blob.position.y = 0.025;
    if (Math.abs(this.pos.y - baseY) > 0.12) P.blob.visible = false;
    else P.blob.visible = true;
  },

  distanceTo(x, z) {
    return Math.hypot(this.pos.x - x, this.pos.z - z);
  }
};
