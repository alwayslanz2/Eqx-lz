/* ============================================================
   NindyAudio PRO v3.3 — g3d-programs.js  (SESUAI MENTAHAN)
   TEMPLATE GERAKAN lighting GAME 3D — pola diambil dari
   video mentahan: pargoy HKL, 14 beam, semua lighting bersama
   beam & strobo, gerakan lighting, konsep ontran karnaval.

   Pola referensi nyata (analisis VT mentahan):
   • 14 BEAM — koreografi loop: GERBANG (/\) → SILANG X →
     MAHKOTA (crown menyebar) → LEDAK BEAT (tusuk rendah ke
     penonton) — mirror simetris kiri-kanan sempurna.
   • Kipas radial buka-tutup (fan open/close).
   • Pargoy — pendulum kiri-kanan serempak mengikuti ketukan.
   • Sweep cepat + ledak tiap beat + strobo di drop.

   PERBAIKAN v3.3: SEMUA basis tilt dinaikkan (lebih condong
   ke DEPAN-PENONTON, tidak lagi menghadap ke atas):
   konvensi 0°=tegak atas, 90°=horizontal ke penonton.

   ATURAN (dipertahankan): template HANYA mengatur GERAKAN
   (pan, tilt, dinamika dim). Warna, strobo, panjang & lebar
   beam 100% milik player.

   SEMUA gerakan kontinu berbasis sinus + offset fase per
   fixture — dipadu filter motor di g3d-fixtures → hasilnya
   selalu mulus, tidak patah-patah saat ganti template.
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.g3dPrograms = {
  key: 'fullhoreg',

  list: {
    /* ---------- dasar ---------- */
    manual: {
      name: 'MANUAL', dot: '#8a91a0',
      desc: 'Tanpa gerakan otomatis — fader DMX penuh',
      tick: null
    },
    sound: {
      name: 'SOUND ACTIVE', dot: '#3ddc84',
      desc: 'Gerak mengikuti musik: bass, mid, high',
      tick(fx, out, i, n, ctx) {
        out.dim = 0.35 + ctx.bands.low * 0.75 + ctx.beatEnv * 0.3;
        out.pan = Math.sin(ctx.t * ctx.speed * 1.7 + i * 1.15) * 95;
        out.tilt = 46 + ctx.bands.high * 60;   /* menyapu rendah ke penonton */
      }
    },
    chase: {
      name: 'CHASE RUN', dot: '#ffc107',
      desc: 'Nyala berurutan jalan ke beat (ramp halus)',
      tick(fx, out, i, n, ctx) {
        /* gelombang berjalan mulus, bukan kotak keras */
        const pos = (ctx.t * ctx.speed * 2.6) % n;
        let d = Math.abs(i - pos);
        d = Math.min(d, n - d);
        out.dim = Math.max(0.06, Math.exp(-d * d * 0.9));
        out.tilt = 56 + Math.sin(i * 0.9 + ctx.t * 0.8) * 8;
        out.pan = Math.sin(i * 2.4 + ctx.t * 0.6) * 30;
      }
    },
    scanner: {
      name: 'SCANNER SWEEP', dot: '#40c4ff',
      desc: 'Beam menyapu kiri-kanan cepat saling silang',
      tick(fx, out, i, n, ctx) {
        const ph = (i % 2) * Math.PI;                     /* sayap cermin */
        out.pan = Math.sin(ctx.t * ctx.speed * 2.0 + ph + (i >> 1) * 0.5) * 128;
        out.tilt = 52 + Math.sin(ctx.t * 0.8 + i * 0.7) * 24;
        out.dim = 0.8 + ctx.beatEnv * 0.25;
      }
    },
    wave: {
      name: 'WAVE', dot: '#00d9ff',
      desc: 'Gelombang naik-turun berurutan (kipas laut)',
      tick(fx, out, i, n, ctx) {
        const w = Math.sin(ctx.t * ctx.speed * 2.1 - i * (Math.PI * 2 / Math.max(n, 4)));
        out.dim = 0.18 + Math.max(0, w) * 0.82;
        out.tilt = 32 + (w + 1) / 2 * 46;                 /* 32°..78° condong ke depan */
        out.pan = Math.sin(ctx.t + i * 0.55) * 40;
      }
    },
    police: {
      name: 'POLICE', dot: '#2962ff',
      desc: 'Kiri-kanan bergantian + kedip tegas',
      tick(fx, out, i, n, ctx) {
        const ph = Math.floor(ctx.t * ctx.speed * 3.2) % 2;
        out.dim = i % 2 === ph ? 1 : 0.1;
        out.pan = i % 2 ? 34 : -34;
        out.tilt = 60;
      }
    },
    fire: {
      name: 'FIRE FLICKER', dot: '#ff6d00',
      desc: 'Kedip organik tak beraturan (api panggung)',
      tick(fx, out, i, n, ctx) {
        const n1 = Math.sin(ctx.t * 8.5 + i * 3) * 0.5 + 0.5;
        const n2 = Math.sin(ctx.t * 21 + i * 7) * 0.5 + 0.5;
        out.dim = 0.3 + n2 * 0.5 + ctx.bands.low * 0.22;
        out.tilt = 50 + n1 * 24;
        out.pan = Math.sin(ctx.t * 1.2 + i) * 40;
      }
    },
    breathe: {
      name: 'BREATHE', dot: '#80d8ff',
      desc: 'Nafas pelan naik-turun serempak',
      tick(fx, out, i, n, ctx) {
        out.dim = 0.4 + Math.sin(ctx.t * 1.1 + i * 0.7) * 0.2 + 0.22;
        out.tilt = 46 + Math.sin(ctx.t * 0.9 + i) * 16;
        out.pan = Math.sin(ctx.t * 0.8 + i * 1.4) * 55;
      }
    },
    jedag: {
      name: 'JEDAG JEDUG', dot: '#ff1744',
      desc: 'Pump tiap beat + sapu kiri-kanan (fast)',
      tick(fx, out, i, n, ctx) {
        out.fast = true;
        const b = ctx.beatEnv;
        out.dim = 0.14 + b * 0.95;
        out.tilt = 36 + b * 52;                           /* condong depan, makin rebah tiap hentakan */
        out.pan = (i % 2 ? 1 : -1) * 58 + Math.sin(ctx.t * 4 + i) * 18;
      }
    },
    strobo: {
      name: 'GERAK STROBO', dot: '#ffffff',
      desc: 'Gerakan patah cepat khas strobo (fast)',
      tick(fx, out, i, n, ctx) {
        out.fast = true;
        const flash = ctx.beatEnv > 0.5;
        out.dim = flash ? 1 : 0.06;
        const snap = Math.floor(ctx.t * ctx.speed * 5) * 1.3;
        out.pan = Math.sin(snap + i) * 95;
        out.tilt = 44 + (Math.floor(snap) % 4) * 14;
      }
    },

    /* ---------- khas VT TikTok horeg ---------- */
    pargoy: {
      name: 'PARGOY HKL', dot: '#ffd23e',
      desc: 'VT pargoy: pendulum serempak + beam silang',
      tick(fx, out, i, n, ctx) {
        const side = i % 2 ? 1 : -1;
        /* pendulum 1-2 ayunan per detik, serempak (khas pargoy) */
        const swing = Math.sin(ctx.t * 1.9 * ctx.speed);
        out.pan = side * 32 + swing * side * 56;
        out.tilt = fx.key === 'beam' ? 54 : 66;           /* condong depan, silang di area penonton */
        out.dim = 0.75 + ctx.bands.low * 0.35;
      }
    },
    beam14: {
      name: '14 BEAM', dot: '#8c9eff',
      desc: 'VT 14 beam: gerbang → silang X → mahkota → ledak beat',
      tick(fx, out, i, n, ctx) {
        const side = i % 2 ? 1 : -1;                     /* sayap cermin kiri/kanan */
        const t = ctx.t * ctx.speed;
        const segF = t * 0.42;
        const seg = Math.floor(segF) % 4;                /* 4 fase koreografi mentahan */
        const mix = 0.5 - 0.5 * Math.cos((segF % 1) * Math.PI * 2); /* transisi halus antar fase */
        let pan, tilt, dim = 0.62 + ctx.bands.low * 0.45;
        if (!fx.hang) {
          /* beam darat: kipas naik ke depan-atas menyapu — dari tanah
             menyorot ke langit arah penonton (khas horeg), tidak menyilang
             ke belakang penonton */
          const f3 = (i % 3) / 2;
          out.pan = side * (22 + Math.sin(t * 1.3 + i) * 30);
          out.tilt = 36 + f3 * 26 + Math.sin(t * 1.7 + i * 0.9) * 7;
          out.dim = dim;
          return;
        }
        if (seg === 0) {
          /* GERBANG /\ — beam condong ke dalam membentuk lengkung gerbang */
          pan = side * (20 + mix * 26);
          tilt = 58 + Math.sin(t * 1.4 + i * 0.5) * 6;
        } else if (seg === 1) {
          /* SILANG X — sayap konvergen-divergen bertemu di tengah penonton */
          pan = side * (30 + Math.sin(t * 1.15) * 36);
          tilt = 60 + Math.sin(t * 1.1 + i * 0.8) * 14;
        } else if (seg === 2) {
          /* MAHKOTA/crown — beam naik menyebar seperti tajuk */
          pan = side * (12 + Math.sin(t * 0.9) * 14);
          tilt = 42 + mix * 10 + Math.sin(t * 1.3 + i) * 8;
        } else {
          /* LEDAK — tusuk rendah serempak ke penonton tiap beat + strobo */
          out.fast = true;
          pan = Math.sin(t * 2.2 + i * 1.9) * 58;
          tilt = 82 + ctx.beatEnv * 32 + Math.sin(i * 2.1) * 8;
          dim = 0.5 + ctx.beatEnv * 0.6 + ctx.bands.low * 0.3;
        }
        out.pan = pan; out.tilt = tilt; out.dim = dim;
      }
    },
    ontran: {
      name: 'ONTRAN KARNAVAL', dot: '#3ddc84',
      desc: 'VT ontran: chase rame sapu penuh karnaval',
      tick(fx, out, i, n, ctx) {
        const pos = (ctx.t * ctx.speed * 3.4) % n;
        let d = Math.abs(i - pos);
        d = Math.min(d, n - d);
        out.dim = d < 1.2 ? 1 : 0.32 + ctx.bands.mid * 0.25;
        out.pan = -110 + (i / Math.max(n - 1, 1)) * 220;  /* kipas penuh kiri → kanan */
        out.tilt = 46 + ctx.beatEnv * 30;
      }
    },
    fullhoreg: {
      name: 'FULL HOREG', dot: '#ff4d94',
      desc: 'VT semua lighting: sayap cermin + pump beat',
      tick(fx, out, i, n, ctx) {
        const b = ctx.beatEnv, t = ctx.t;
        const side = i % 2 ? 1 : -1;                       /* sayap kiri/kanan cermin */
        switch (fx.key) {
          case 'beam': {
            if (fx.hang) {
              /* kipas besar di truss: buka-tutup + sweep, offset fase per unit.
                 Rentang tilt 48..106° — beam menyapu rendah ke penonton */
              const fan = Math.sin(t * 1.35 * ctx.speed);
              out.pan = side * (30 + fan * 62) + Math.sin(t * 2.2 + i * 0.9) * 26;
              out.tilt = 48 + (Math.sin(t * 1.7 + i * 1.1) * 0.5 + 0.5) * 58 + b * 8;
            } else {
              /* beam darat: menyapu RENDAH ke penonton (pool lantai terlihat) */
              out.pan = Math.sin(t * 1.1 * ctx.speed + i * 1.4) * 105;
              out.tilt = 92 + (Math.sin(t * 0.9 + i * 0.8) * 0.5 + 0.5) * 16;   /* 92..108° */
            }
            out.dim = 0.72 + b * 0.4;
            break;
          }
          case 'pargoy': case 'parled': {
            const sway = Math.sin(t * 1.9 * ctx.speed);
            out.pan = side * 26 + sway * side * 40;
            out.tilt = 58 + b * 18;
            out.dim = 0.7 + Math.sin(t * 2.2 + i * 1.3) * 0.2 + b * 0.25;
            break;
          }
          case 'martin': {
            out.dim = 0.55 + b * 0.55;
            out.tilt = 44 + b * 22;
            break;
          }
          case 'liner': case 'laser': {
            out.dim = 0.95;
            out.pan = Math.sin(t * 1.2 + i) * 66;
            out.tilt = 46 + Math.sin(t * 0.7) * 12;
            break;
          }
          case 'prism': {
            out.dim = 0.9;
            out.tilt = 46 + b * 18;
            out.pan = Math.sin(t * 0.9 + i) * 45;
            break;
          }
          default: {
            out.dim = 0.7 + b * 0.3;
            out.pan = Math.sin(t * 1.6 + i) * 66;
            out.tilt = 52;
          }
        }
      }
    },
    konvoi: {
      name: 'KONVOI TRUK', dot: '#ffb300',
      desc: 'Chase muter berputar seperti ontran jalan',
      tick(fx, out, i, n, ctx) {
        const ph = ctx.t * ctx.speed * 1.9;
        out.pan = Math.sin(ph + i * (Math.PI * 2 / Math.max(n, 3))) * 112;
        out.dim = 0.65 + Math.cos(ph * 2 + i) * 0.3;
        out.tilt = 50 + Math.sin(ph + i) * 12;
      }
    },
    malang: {
      name: 'MALANG NIGHT', dot: '#40c4ff',
      desc: 'Sapu kalem ala malam Malang',
      tick(fx, out, i, n, ctx) {
        out.dim = 0.42 + ctx.bands.mid * 0.35 + Math.sin(ctx.t * 1.3 + i * 0.8) * 0.12;
        out.pan = Math.sin(ctx.t * 0.75 + i * 1.2) * 52;
        out.tilt = 54 + Math.sin(ctx.t * 0.5 + i) * 12;
      }
    }
  },

  current() {
    const p = this.list[this.key];
    return p && p.tick ? p : null;   /* manual → null */
  },

  set(key) {
    if (!this.list[key]) return;
    this.key = key;
    NA.store && NA.store.set('g3d_program', key);
  }
};
