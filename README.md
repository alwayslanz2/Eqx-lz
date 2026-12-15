# NindyAudio PRO v3.4 — GAME 3D HOREG VILLAGE (SESUAI MENTAHAN)

Game 3D operator sound & lighting di perayaan desa malam hari — murni HTML/CSS/JS (tanpa build step) + Three.js r147 (bundel di `lib/`, offline). Semua fitur lighting melebur **di dalam GAME 3D**.

## APA YANG BERUBAH DI v3.4 (revisi feedback player)

1. **FIX: bar TARUH / BATAL (Esc) kini hilang otomatis** — begitu beam/box sudah ditaruh (ghost habis) atau saat keluar mode BANGUN, bar status build lenyap. Dulu bar ini terus tampil (tombol TARUH jadi mati & mengganggu).
2. **FIX: objek yang sudah ditaruh bisa diubah lagi** — klik objek di mode JALAN maupun BANGUN lalu **geser (drag)** untuk memindahkan; tombol **NAIK + / TURUN −** saat menaruh kini benar-benar mengangkat ghost (dulu tidak berefek — tinggi selalu ditimpa tanah); panel info objek dapat tombol **TUTUP ✕**.
3. **BEAM LEBIH TERANG & REALISTIS DI SEMUA FIXTURE** — opasitas inti & selubung beam dinaikkan (×2), gradasi tekstur beam diterangkan, lensa lebih pekat, glow kepala + kolam cahaya lantai lebih kuat, bloom & exposure dinaikkan, dan kepadatan beam kini ikut kadar HAZE (kabut tebal = beam makin terlihat, seperti asap sungguhan). Grand dim default 100%.
4. **FITUR BARU: SIMPAN BEAM SENDIRI** — panel operator seksi **BEAM SENDIRI**: atur beam lewat MIXER DMX (warna, panjang, lebar, strobo…) lalu **SIMPAN BEAM** beri nama; beam tersimpan bisa diterapkan lagi ke fixture mana pun, atau ditaruh sebagai objek baru di mode BANGUN. Ada pula **EKSPOR RIG / IMPOR RIG** (file JSON) untuk membackup seluruh panggung buatanmu.
5. **FITUR BARU: LAYAR PENUH (V)** — tombol **LAYAR PENUH** di HUD atas game (atau tekan **V**) untuk masuk/keluar fullscreen; game + seluruh HUD memenuhi layar — tidak lagi terganggu tampilan jendela kecil.

## APA YANG BERUBAH DI v3.3 (revisi feedback — "SESUAI MENTAHAN")

1. **BEAM DITURUNKAN LAGI KE DEPAN** — semua default tilt dinaikkan (konvensi 0° = tegak atas, 90° = horizontal ke penonton): BEAM 230 kini 58°, pargoy 62°, par led 68°, martin 52°. SEMUA pola template gerakan juga digeser condong ke depan (mis. SOUND ACTIVE 46°..106°, scanner basis 52°). Beam tidak lagi "menghadap ke atas" — kini menyapu ke arah penonton seperti video mentahan.
2. **BENTUK BEAM SESUAI MENTAHAN** — tekstur beam dirombak: terang hampir sepanjang panjangnya lalu **ujung TERPOTONG TEGAS** (bukan memudar seperti komet), inti lebih pekat, panjang bertambah (BEAM 230 kini ±30 m, tipis ≈3.5°). Persis karakter beam 230W di VT "14 beam".
3. **BOX SOUND DISAMAKAN DENGAN RENDER MENTAHAN**:
   - **TOP SOUND (BARU)** — sesuai foto mentahan: kabinet trapesium hitam duco, **2 woofer 15" bertumpuk vertikal + horn waveguide terpusat di antara keduanya**, bumper sudut silver, handle samping, port bawah; cone-nya memompa mengikuti mid, horn menyala di high.
   - **SUB CLA 18" BESAR** — kabinet scoop lebih besar (1.42 × 1.62 × 1.18 m), woofer 18" exposed r 0.5 m, **2 port pipa** di muka bawah (potongan mentahan), corner protector silver besar, logo "CLA 18".
   - **LINE ARRAY** — kabinet trapesium + driver lebih besar terbaca + horn S100.
4. **RING HOREG (BARU)** — ornamen mandala dari mentahan "semua lighting bersama beam & strobo": **3 ring konsentris + segmen LED cyan denyut musik + bintang shuriken 6 lengan berputar + 12 moving head mini memancar RADIAL** mengelilingi ring.
5. **RIG PANGGUNG & RIG GERBANG 12 SUB DIBANGUN ULANG SESAI MENTAHAN**:
   - **Dinding sub 3 sisi** ("konsep 12 sub full lighting"): 2 kolom tengah × 3 tumpuk tegak + 2 kolom samping × 3 tumpuk dimiringkan keluar ±32° = 12 sub.
   - **Top sound menara**: 2 blok 3 tumpuk menggantung di truss depan + 2 per sisi menara line-array.
   - **Ring mandala** pusat (panggung: belakang; gerbang: tengah).
   - **14 beam** (8 truss depan putih-cyan + 6 darat mengapit jalur penonton) + 4 martin (2 truss + 2 darat) persis formasi VT "14 beam".
6. **TEMPLATE 14 BEAM DIPOLAK ULANG** — koreografi loop hasil analisis frame video mentahan: **GERBANG (/\) → SILANG X → MAHKOTA → LEDAK BEAT** dengan transisi mulus & mirror simetris sempurna.
7. Layout tersimpan di-refresh (key baru) — rig baru otomatis terpasang saat pertama buka v3.3.

## GAME 3D (satu-satunya halaman lighting)

- **Karakter 3D** operator horeg — jalan, lari, lompat, kamera third-person (DEKAT / NORMAL / JAUH / DRONE). Tanpa NPC.
- **Map perdesaan malam meriah**: panggung + truss 2 baris + menara, rumah desa, lampu julur, umbul-umbul, warung, palem-pisang, kunang-kunang, bulan + bintang, gunung kebiruan.
- **Mode BANGUN (B)**: taruh, geser, putar, tumpuk, duplikat, hapus, snap 0.5 m. Katalog:
  - *Lighting:* BEAM 230, PARGOY, PAR LED, LED MARTIN, LED STIK, LED BAR, LINER LASER, PRISM DERBY, LASER, **RING HOREG (baru)**.
  - *Box sound:* **TOP SOUND (baru)**, LINE ARRAY BETAVO, SUB CLA 18", SUB PARATEL, TASSO, VIDIOTRON.
- **Operator lighting (O)** — MIXER DMX (10 channel + palet warna) & TEMPLATE gerakan: SOUND ACTIVE, CHASE, SCANNER, WAVE, POLICE, FIRE FLICKER, BREATHE, JEDAG JEDUG, GERAK STROBO, PARGOY HKL, **14 BEAM (gerbang→X→mahkota→ledak)**, ONTRAN KARNAVAL, FULL HOREG, KONVOI TRUK, MALANG NIGHT, MANUAL.
- **Rig preset**: PANGGUNG HOREG (default), **GERBANG 12 SUB (mentahan full lighting)**, K5 MAXMINI BETAVO, KOSONG.
- **Sinkron musik**: lighting & box sound mengikuti audio SOURCE PLAYER (bass/mid/high + beat). Tanpa musik → mode SIM (TAP BPM).
- **Post-processing**: bloom custom (bright-pass → blur → ACES), haze volumetrik + partikel kabut panggung (default 62%), kolam cahaya lantai.
- **Gerakan 100% smooth**: filter motor eksponensial semua pan/tilt/dim + slider KEHALUSAN GERAK.
- **Layar penuh (V)** + **simpan beam sendiri** + **ekspor/impor rig** (v3.4).
- Layout otomatis tersimpan (localStorage), mobile joystick + tombol layar, PC WASD/pointer.

## Workstation audio (fitur pendukung)

- **SOURCE PLAYER** — 2 deck (A/B): FILE (audio + MP4/video), URL, embed YouTube & TikTok.
- **EQUALIZER** — 10 band + macro + preset + render WAV.
- **CROSSOVER** — 2/3-way, kurva live.
- **MIXER** — channel A/B/MIC, crossfader, master.
- **POWER AMP** — simulasi watt meter, clip, thermal.

## Cara pakai

Buka `index.html` di browser modern (Chromium/Edge/Firefox), klik **MASUK GAME**. Server lokal: `python3 -m http.server 8000`. Three.js sudah dibundel — tidak butuh internet.

## Catatan teknis

- Render hanya saat tab GAME 3D aktif; kualitas adaptif (HEMAT / NORMAL / TINGGI).
- Bloom custom (bright-pass + blur ganda + composite ACES) — hanya pakai three.min.js inti.
- Acuan mentahan yang dipakai: VT pargoy HKL, VT 14 beam (formasi 8+6, koreografi 4 fase), render "konsep 12 sub full lighting" (dinding sub 3 sisi + top menara + ring mandala shuriken), sprite sheet layout (menara gerbang, blind 4 mata, bar strobo).
- v3.3: arah beam lebih ke depan, bentuk beam cut-off tegas, model sound & lighting sesuai foto mentahan, ring mandala baru, rig gerbang 12 sub.
- v3.4: fix bar TARUH/BATAL & tombol NAIK/TURUN ghost, objek ditaruh bisa digeser lagi, beam lebih terang realistis, simpan beam sendiri + ekspor/impor rig, layar penuh (V).
