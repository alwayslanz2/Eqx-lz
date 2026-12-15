/* ============================================================
   NindyAudio PRO — lighting-programs.js
   Template program otomatis lighting.
   Setiap program: tick(fx, out, i, n, ctx) meng-override nilai visual
   fixture. ctx = { t, dt, beatEnv, beat, bands:{low,mid,high}, speed, rnd }
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.programs = {
  manual: {
    name: 'MANUAL', dot: '#8b94ab',
    desc: 'Kontrol penuh per fixture',
    tick() { /* nilai manual dipakai apa adanya */ }
  },

  sound: {
    name: 'SOUND ACTIVE', dot: '#3DDC84',
    desc: 'Mengikuti musik: bass, mid, high',
    tick(fx, out, i, n, ctx) {
      out.hue = (ctx.t * 20 + i * 36) % 360;
      out.dim = NA.clamp(0.2 + ctx.bands.low * 0.95 + ctx.beatEnv * 0.4, 0, 1);
      out.pan = Math.sin(ctx.t * ctx.speed * 1.6 + i * 1.1) * 95;
      out.tilt = NA.clamp(0.35 + ctx.bands.high * 0.55, 0, 1);
      if (fx.type === 'strobe') out.strobe = ctx.bands.high > 0.5 ? 6 + ctx.bands.high * 10 : 0;
      if (fx.type === 'laser') out.hue = (ctx.t * 90 + i * 60) % 360;
    }
  },

  chase: {
    name: 'CHASE', dot: '#FFC107',
    desc: 'Nyala berurutan ke beat',
    tick(fx, out, i, n, ctx) {
      const step = Math.floor(ctx.t * ctx.speed * 2.4) % n;
      out.dim = i === step ? 1 : 0.05;
      out.pan = n > 1 ? -70 + (i / (n - 1)) * 140 : 0;
      out.tilt = 0.55;
      if (fx.type === 'bar') out.dim = i === step ? 1 : 0.15;
    }
  },

  rainbow: {
    name: 'RAINBOW FLOW', dot: '#FF4D94',
    desc: 'Pelangi mengalir',
    tick(fx, out, i, n, ctx) {
      out.hue = (ctx.t * ctx.speed * 70 + i * 360 / n) % 360;
      out.dim = 0.45 + ctx.bands.mid * 0.5;
      out.pan = Math.sin(ctx.t * ctx.speed + i * 0.8) * 75;
      out.tilt = 0.45 + Math.sin(ctx.t * 0.9 + i) * 0.2;
    }
  },

  strobe: {
    name: 'STROBE PARTY', dot: '#FFFFFF',
    desc: 'Strobe mengikuti beat',
    tick(fx, out, i, n, ctx) {
      const flash = ctx.beatEnv > 0.5;
      out.dim = flash ? 1 : 0.07;
      out.hue = (Math.floor(ctx.t * ctx.speed * 4) * 47) % 360;
      out.strobe = flash ? 11 : 2.5;
      out.pan = Math.sin(ctx.t * 1.3 + i) * 50;
      out.tilt = 0.6;
    }
  },

  scanner: {
    name: 'SCANNER SWEEP', dot: '#40C4FF',
    desc: 'Beam menyapu kiri-kanan',
    tick(fx, out, i, n, ctx) {
      out.pan = Math.sin(ctx.t * ctx.speed * 2.4 + (i % 2) * Math.PI) * 135;
      out.tilt = 0.5 + Math.sin(ctx.t * 0.8 + i) * 0.15;
      out.dim = 0.75 + ctx.beatEnv * 0.25;
      out.hue = (200 + ctx.t * 30 + i * 20) % 360;
    }
  },

  wave: {
    name: 'WAVE', dot: '#00D9FF',
    desc: 'Gelombang naik-turun',
    tick(fx, out, i, n, ctx) {
      const w = Math.sin(ctx.t * ctx.speed * 2.2 - i * (Math.PI * 2 / Math.max(n, 3)));
      out.dim = 0.22 + Math.max(0, w) * 0.78;
      out.hue = (i * 360 / Math.max(n, 3) + ctx.t * 40) % 360;
      out.tilt = 0.3 + 0.5 * (w + 1) / 2;
      out.pan = Math.sin(ctx.t + i * 0.6) * 40;
    }
  },

  police: {
    name: 'POLICE', dot: '#2962FF',
    desc: 'Merah-biru bergantian',
    tick(fx, out, i, n, ctx) {
      const phase = Math.floor(ctx.t * ctx.speed * 3) % 2;
      out.hue = (i % 2 === phase) ? 0 : 215;
      out.dim = 1;
      out.strobe = 3;
      out.pan = i % 2 ? 28 : -28;
      out.tilt = 0.6;
    }
  },

  fire: {
    name: 'FIRE / API', dot: '#FF6D00',
    desc: 'Kedip merah oranye hangat',
    tick(fx, out, i, n, ctx) {
      const n1 = Math.sin(ctx.t * 9 + i * 3) * 0.5 + 0.5;
      const n2 = Math.sin(ctx.t * 23 + i * 7) * 0.5 + 0.5;
      out.hue = 6 + n1 * 34;
      out.dim = 0.3 + n2 * 0.5 + ctx.bands.low * 0.25;
      out.tilt = 0.45 + n1 * 0.3;
      out.pan = Math.sin(ctx.t * 1.2 + i) * 40;
    }
  },

  ice: {
    name: 'ICE / BIRU', dot: '#80D8FF',
    desc: 'Biru tenang ber denyut',
    tick(fx, out, i, n, ctx) {
      out.hue = 195 + Math.sin(ctx.t * 0.7 + i) * 18;
      out.dim = NA.clamp(0.3 + Math.sin(ctx.t * 1.1 + i * 0.7) * 0.2 + 0.25, 0, 1);
      out.pan = Math.sin(ctx.t * 0.6 + i * 0.5) * 45;
      out.tilt = 0.5 + Math.sin(ctx.t * 0.5 + i) * 0.15;
    }
  },

  club: {
    name: 'CLUB MIX', dot: '#B388FF',
    desc: 'Random per beat — seperti live DJ',
    tick(fx, out, i, n, ctx) {
      if (!fx._ps || ctx.beat) {
        fx._ps = {
          pan: (Math.random() * 2 - 1) * 120,
          hue: Math.random() * 360,
          tilt: 0.3 + Math.random() * 0.6
        };
      }
      out.hue = fx._ps.hue;
      out.pan = fx._ps.pan;
      out.tilt = fx._ps.tilt;
      out.dim = 0.5 + ctx.beatEnv * 0.5;
      if (fx.type === 'strobe') out.strobe = ctx.beat && Math.random() < 0.5 ? 7 : 0;
    }
  },

  moon: {
    name: 'MOONFLOWER', dot: '#FFAB40',
    desc: 'Gerak lambat elegan',
    tick(fx, out, i, n, ctx) {
      out.hue = (ctx.t * ctx.speed * 25 + i * 30) % 360;
      out.dim = 0.5 + 0.3 * Math.sin(ctx.t * 1.4 + i);
      out.tilt = 0.5 + 0.35 * Math.sin(ctx.t * 0.9 + i * 1.3);
      out.pan = Math.sin(ctx.t * 0.45 + i * 0.9) * 110;
    }
  },

  /* ==== TEMPLATE KARNAVAL SOUND HOREG JAWA TIMUR ==== */

  horeg: {
    name: 'SOUND HOREG', dot: '#FF1744',
    desc: 'Khas karnaval Jatim: reaksi bass keras, strobe & laser ngabrak',
    tick(fx, out, i, n, ctx) {
      out.hue = (ctx.t * 60 + i * 40) % 360;
      out.dim = NA.clamp(0.18 + ctx.bands.low * 1.1 + ctx.beatEnv * 0.35, 0, 1);
      out.pan = Math.sin(ctx.t * ctx.speed * 3 + i * 0.9) * 125;
      out.tilt = NA.clamp(0.3 + ctx.bands.mid * 0.3 + ctx.beatEnv * 0.25, 0, 1);
      if (fx.type === 'strobe') {
        out.strobe = ctx.beatEnv > 0.45 ? 12 : 0;
        out.dim = ctx.beatEnv > 0.45 ? 1 : 0.06;
      }
      if (fx.type === 'laser' || fx.type === 'liner') {
        out.hue = (ctx.t * 220) % 360;
        out.dim = NA.clamp(0.4 + ctx.beatEnv * 0.7, 0, 1);
      }
      if (fx.type === 'prism') out.dim = NA.clamp(0.5 + ctx.bands.low * 0.8, 0, 1);
    }
  },

  prismfx: {
    name: 'PRISM + LINER', dot: '#D500F9',
    desc: 'Kombinasi ciri khas horeg: prism derby berputar + liner laser',
    tick(fx, out, i, n, ctx) {
      if (fx.type === 'prism') {
        out.dim = NA.clamp(0.55 + ctx.beatEnv * 0.45, 0, 1);
        out.pan = Math.sin(ctx.t * ctx.speed * 1.1 + i) * 40;
        out.tilt = 0.6;
      } else if (fx.type === 'liner') {
        out.dim = NA.clamp(0.5 + ctx.bands.high * 0.6, 0, 1);
        out.pan = Math.sin(ctx.t * ctx.speed * 1.6 + i * 2) * 55;
        out.tilt = 0.35 + 0.3 * Math.sin(ctx.t * ctx.speed * 0.8 + i);
      } else {
        out.hue = (ctx.t * 30 + i * 25) % 360;
        out.dim = 0.35 + ctx.bands.mid * 0.4;
        out.pan = Math.sin(ctx.t * ctx.speed + i * 0.7) * 70;
        out.tilt = 0.5;
        if (fx.type === 'strobe') out.strobe = ctx.beat ? 8 : 0;
      }
    }
  },

  jedug: {
    name: 'JEDAG JEDUG', dot: '#FFEA00',
    desc: 'Gelap lalu ledakan tiap beat — drop bass horeg',
    tick(fx, out, i, n, ctx) {
      const hit = ctx.beatEnv;
      if (ctx.beat) fx._jd = { pan: (Math.random() * 2 - 1) * 110, hue: Math.floor(Math.random() * 6) * 60 };
      const ps = fx._jd || { pan: 0, hue: 40 };
      out.dim = NA.clamp(0.06 + hit * hit * 1.1, 0, 1);
      out.hue = ps.hue;
      out.pan = ps.pan;
      out.tilt = NA.clamp(0.35 + hit * 0.5, 0, 1);
      if (fx.type === 'strobe' && hit > 0.7) { out.strobe = 12; out.dim = 1; }
    }
  },

  karnaval: {
    name: 'KARNAVAL JATIM', dot: '#00E676',
    desc: 'Pesta warna keliling: sapuan pan berurutan meriah',
    tick(fx, out, i, n, ctx) {
      out.hue = (ctx.t * 55 * ctx.speed + i * 300 / Math.max(n, 1)) % 360;
      out.dim = NA.clamp(0.5 + 0.35 * Math.sin(ctx.t * 2 * ctx.speed + i * 0.5), 0, 1);
      out.pan = Math.sin(ctx.t * ctx.speed * 1.4 + (i / Math.max(n, 1)) * Math.PI * 2) * 130;
      out.tilt = 0.42 + 0.18 * Math.sin(ctx.t * 1.3 + i);
    }
  },

  adusound: {
    name: 'ADU SOUND', dot: '#FF6D00',
    desc: 'Battle sound kiri vs kanan bergantian dominan',
    tick(fx, out, i, n, ctx) {
      const side = fx.x < 0.5 ? 0 : 1;
      const phase = Math.floor(ctx.t * ctx.speed * 1.6) % 2;
      const dom = side === phase;
      out.dim = dom ? NA.clamp(0.7 + ctx.bands.low * 0.5, 0, 1) : 0.12;
      out.hue = dom ? (side ? 12 : 210) : 220;
      out.pan = dom ? Math.sin(ctx.t * 6 + i) * 60 : 0;
      out.tilt = 0.55;
      if (fx.type === 'strobe') out.strobe = dom && ctx.beat ? 9 : 0;
    }
  },

  derby: {
    name: 'DERBY WARNA', dot: '#FF4081',
    desc: 'Bunga sinar derby berputar — pelangi penuh',
    tick(fx, out, i, n, ctx) {
      out.dim = 0.5 + ctx.beatEnv * 0.5;
      out.pan = Math.sin(ctx.t * ctx.speed * 1.8 + i * 1.2) * 90;
      out.tilt = 0.5 + 0.2 * Math.sin(ctx.t * 1.1 + i);
      if (fx.type === 'prism') out.tilt = 0.65 + 0.2 * Math.sin(ctx.t * ctx.speed + i);
    }
  },

  konvoi: {
    name: 'KONVOI TRUK', dot: '#40C4FF',
    desc: 'Gelombang sapu kiri-kanan seperti rombongan truk lewat',
    tick(fx, out, i, n, ctx) {
      const ph = ((ctx.t * ctx.speed * 0.55) % 1.2) - 0.1;
      const d = 1 - Math.min(Math.abs(fx.x - ph) / 0.28, 1);
      out.dim = 0.08 + d * d * (0.7 + ctx.bands.low * 0.5);
      out.hue = (200 + ctx.t * 40) % 360;
      out.pan = -60 + ph * 120;
      out.tilt = 0.5 + d * 0.3;
      if (fx.type === 'strobe') out.strobe = d > 0.8 ? 8 : 0;
    }
  },

  basshoreg: {
    name: 'BASS HOREG', dot: '#D500F9',
    desc: 'Senyap lalu kaget tiap hentakan bass',
    tick(fx, out, i, n, ctx) {
      const kick = ctx.bands.low;
      out.dim = NA.clamp(kick * kick * 1.4, 0.02, 1);
      out.hue = (280 + ctx.t * 25 + i * 15) % 360;
      out.tilt = NA.clamp(0.25 + kick * 0.6, 0, 1);
      out.pan = Math.sin(ctx.t * 0.9 + i * 1.4) * 100 * (0.3 + kick);
    }
  },

  strobehx: {
    name: 'HOREG EXTREME', dot: '#FFFFFF',
    desc: 'Dinding strobe penuh + laser paling liar',
    tick(fx, out, i, n, ctx) {
      out.strobe = 8 + ctx.beatEnv * 8;
      out.dim = NA.clamp(0.35 + ctx.beatEnv * 0.65, 0, 1);
      out.hue = (ctx.t * 160 + i * 45) % 360;
      out.pan = Math.sin(ctx.t * ctx.speed * 4 + i) * 135;
      out.tilt = 0.4 + 0.25 * Math.sin(ctx.t * 2.5 + i * 0.8);
      if (fx.type === 'laser' || fx.type === 'liner') {
        out.strobe = 0;
        out.pan = Math.sin(ctx.t * ctx.speed * 6 + i) * 135;
      }
    }
  },

  malang: {
    name: 'MALANG NIGHT', dot: '#00E5FF',
    desc: 'Nuansa kota malam: cyan-magenta berganti perlahan',
    tick(fx, out, i, n, ctx) {
      out.hue = 252 + Math.sin(ctx.t * 0.35) * 68;
      out.dim = 0.45 + ctx.beatEnv * 0.3;
      out.pan = Math.sin(ctx.t * ctx.speed * 0.8 + i * 0.9) * 80;
      out.tilt = 0.45 + Math.sin(ctx.t * 0.6 + i * 0.5) * 0.18;
    }
  },

  blitz: {
    name: 'BLITZ KOCAK', dot: '#FFC107',
    desc: 'Acak penuh tiap beat — chaos pesta jalanan',
    tick(fx, out, i, n, ctx) {
      if (!fx._bz || ctx.beat) {
        fx._bz = {
          pan: (Math.random() * 2 - 1) * 135,
          tilt: 0.15 + Math.random() * 0.8,
          hue: Math.random() * 360,
          hold: Math.random() < 0.5 ? 1 : 0.08
        };
      }
      const z = fx._bz;
      out.hue = z.hue; out.pan = z.pan; out.tilt = z.tilt;
      out.dim = z.hold * (0.5 + ctx.beatEnv * 0.5);
    }
  },

  linerfx: {
    name: 'LINER SWEEP', dot: '#00E676',
    desc: 'Laser garis sapu halus — liner khas horeg jalanan',
    tick(fx, out, i, n, ctx) {
      if (fx.type === 'liner') {
        out.dim = NA.clamp(0.45 + ctx.bands.high * 0.55 + ctx.beatEnv * 0.2, 0, 1);
        out.pan = Math.sin(ctx.t * ctx.speed * 2) * 70;
        out.tilt = 0.3 + 0.35 * (1 + Math.sin(ctx.t * ctx.speed * 0.9)) / 2;
      } else if (fx.type === 'laser') {
        out.hue = 120;
        out.dim = 0.4 + ctx.beatEnv * 0.5;
        out.pan = Math.sin(ctx.t * ctx.speed * 2.5) * 60;
        out.tilt = 0.5;
      } else {
        out.hue = 130;
        out.dim = 0.22 + ctx.bands.low * 0.5;
        out.pan = Math.sin(ctx.t + i) * 30;
        out.tilt = 0.4;
      }
    }
  },

  /* ====== template baru v3.0 — dari VT TikTok ====== */

  pargoyhkl: {
    name: 'PARGOY HKL', dot: '#FFD23E',
    desc: 'VT pargoy: semua par goyang serempak + silang',
    tick(fx, out, i, n, ctx) {
      const side = i % 2 ? 1 : -1;
      const swing = Math.sin(ctx.t * 1.9 * ctx.speed);
      out.pan = side * 30 + swing * side * 52;
      out.tilt = 0.52;
      out.dim = 0.75 + ctx.bands.low * 0.35;
      out.hue = (Math.floor(ctx.t * 1.9) * 60 + (i % 3) * 120) % 360;
      if (fx.type === 'strobe') out.strobe = ctx.beatEnv > 0.6 ? 9 : 0;
    }
  },

  beam14: {
    name: '14 BEAM', dot: '#8C9EFF',
    desc: 'VT 14 beam: formasi silang X + ledak ke atas tiap beat',
    tick(fx, out, i, n, ctx) {
      const burst = ctx.beatEnv > 0.72;
      const spread = (i % 2 ? -1 : 1);
      out.pan = spread * 48 + Math.sin(ctx.t * 1.15 * ctx.speed) * 36;
      out.tilt = burst ? 0.04 : 0.35 + Math.sin(ctx.t * 1.1 + i * 0.8) * 0.2;
      out.dim = 0.55 + ctx.bands.low * 0.5 + (burst ? 0.4 : 0);
      out.hue = (i * 26 + ctx.t * 40) % 360;
    }
  },

  ontran: {
    name: 'ONTRAN KARNAVAL', dot: '#3DDC84',
    desc: 'VT ontran: full rig chase pelangi rame-rame',
    tick(fx, out, i, n, ctx) {
      const step = Math.floor(ctx.t * ctx.speed * 3.4) % Math.max(n, 4);
      out.hue = (i * 360 / Math.max(n, 6) + ctx.t * 46) % 360;
      out.dim = (i === step || i === (step + 1) % n) ? 1 : 0.3 + ctx.bands.mid * 0.25;
      out.pan = -105 + (i / Math.max(n - 1, 1)) * 210;
      out.tilt = 0.3 + ctx.beatEnv * 0.3;
      if (fx.type === 'strobe') out.strobe = (i === step) ? 12 : 1.4;
    }
  },

  fullhoreg: {
    name: 'FULL HOREG', dot: '#FF4D94',
    desc: 'VT semua lighting: beam + par + strobo + laser bareng',
    tick(fx, out, i, n, ctx) {
      const b = ctx.beatEnv, t = ctx.t;
      if (fx.type === 'movingHead') {
        out.pan = Math.sin(t * 2.6 * ctx.speed + i * 0.9) * 120;
        out.tilt = 0.3 + Math.sin(t * 2.2 + i * 1.3) * 0.2 + b * 0.1;
        out.hue = (i * 30 + t * 55) % 360;
        out.dim = 0.7 + b * 0.4;
      } else if (fx.type === 'pargoy' || fx.type === 'par') {
        const rowOn = Math.floor(t * 2.2 * ctx.speed) % 3;
        out.dim = (i % 3 === rowOn) ? 1 : 0.3;
        out.hue = (t * 36 + i * 44) % 360;
        out.tilt = 0.44 + b * 0.14;
      } else if (fx.type === 'strobe') {
        out.strobe = b > 0.5 ? 7 + b * 7 : 1.2;
        out.dim = 0.8 + b * 0.4;
      } else if (fx.type === 'liner' || fx.type === 'laser') {
        out.hue = (t * 90 + i * 60) % 360;
        out.dim = 0.95;
        out.pan = Math.sin(t * 1.2 + i) * 70;
      } else {
        out.hue = (t * 40 + i * 40) % 360;
        out.dim = 0.7 + b * 0.3;
        out.pan = Math.sin(t * 1.6 + i) * 70;
      }
    }
  }
};
