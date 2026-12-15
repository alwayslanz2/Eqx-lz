/* ============================================================
   NindyAudio PRO — poweramp.js
   Simulasi power amplifier: input gain, clip limiter, watt meter analog
   L/R, dBFS, thermal + fan, proteksi otomatis
   ============================================================ */
'use strict';
window.NA = window.NA || {};

NA.amp = {
  rated: 1000,   // watt per channel
  load: 8,       // ohm
  inDb: 0, outDb: 0,
  limiter: true, protectOn: true,
  _heat: 0, _overCount: 0, _protected: false,
  _clipHoldL: 0, _clipHoldR: 0,
  _wattL: 0, _wattR: 0, _t: 0,

  init() {
    document.getElementById('amp-power').addEventListener('change', e => {
      this.rated = +e.target.value;
      NA.toast('Amplifier: ' + this.rated + ' W / channel @ ' + this.load + ' Ω');
    });
    document.getElementById('amp-load').addEventListener('change', e => { this.load = +e.target.value; });

    NA.mkKnob(document.getElementById('amp-in-knob'), {
      label: 'INPUT GAIN', min: -12, max: 12, value: 0, def: 0,
      fmt: v => NA.fmtDb(v), onChange: v => { this.inDb = v; NA.audio.refreshToneChain(); }
    });
    NA.mkKnob(document.getElementById('amp-out-knob'), {
      label: 'OUTPUT LEVEL', min: -24, max: 6, value: 0, def: 0,
      fmt: v => NA.fmtDb(v), onChange: v => { this.outDb = v; NA.audio.refreshToneChain(); }
    });

    document.getElementById('amp-limiter').addEventListener('click', e => {
      this.limiter = !this.limiter;
      e.currentTarget.classList.toggle('on', this.limiter);
      NA.audio.refreshToneChain();
    });
    document.getElementById('amp-protect').addEventListener('click', e => {
      this.protectOn = !this.protectOn;
      e.currentTarget.classList.toggle('on', this.protectOn);
      if (!this.protectOn) this._protected = false;
    });
    window.addEventListener('resize', () => { /* canvas menyesuaikan sendiri tiap frame */ });
  },

  getParams() { return { in: this.inDb, out: this.outDb, limiter: this.limiter }; },

  tick(dt, now) {
    const st = NA.audio.state;
    const dtc = NA.clamp(dt, 0.01, 0.2);

    /* watts = P_rated × rms² (0 dBFS sine ≈ ½ rated — realistis utk simulasi) */
    const wL = this.rated * st.levelL * st.levelL;
    const wR = this.rated * st.levelR * st.levelR;
    this._wattL = NA.lerp(this._wattL, wL, 0.35);
    this._wattR = NA.lerp(this._wattR, wR, 0.35);

    /* thermal sim: panas naik sebanding daya, turun saat pendinginan */
    const avgW = (this._wattL + this._wattR) / 2;
    this._heat += (avgW / this.rated) * dtc * 0.085 - 0.011 * dtc;
    this._heat = NA.clamp(this._heat, 0, 1.25);

    /* proteksi over-power & thermal */
    if (!this._protected && this.protectOn) {
      if (avgW > this.rated * 0.96) this._overCount += dtc; else this._overCount = Math.max(0, this._overCount - dtc * 0.5);
      if (this._overCount > 0.9 || this._heat >= 1) this._protected = true;
    }
    if (this._protected && this._heat < 0.55) this._protected = false;

    /* fan % */
    const fan = NA.clamp(Math.round(this._heat * 130), 0, 100);

    /* dom */
    document.getElementById('thermal-fill').style.width = (this._heat * 100) + '%';
    document.getElementById('fan-label').textContent = 'FAN ' + fan + '%';
    document.getElementById('clip-l').classList.toggle('on', st.peakL > 0.985);
    document.getElementById('clip-r').classList.toggle('on', st.peakR > 0.985);
    this.setDbfs('dbfs-l', st.peakL);
    this.setDbfs('dbfs-r', st.peakR);

    const status = document.getElementById('amp-status');
    if (this._protected) {
      status.className = 'amp-status err';
      status.textContent = 'PROTECT! Output diturunkan — sinyal/panas berlebih. Tunggu pendinginan...';
    } else if (this._heat > 0.8) {
      status.className = 'amp-status warn';
      status.textContent = 'Panas tinggi — ' + Math.round(avgW) + ' W rata-rata. Fan bekerja maksimal.';
    } else {
      status.className = 'amp-status';
      status.textContent = 'READY — ' + Math.round(avgW) + ' W rata-rata · limiter ' + (this.limiter ? 'ON' : 'OFF');
    }

    this.drawMeters();
  },

  _dbfs: {},
  setDbfs(id, peak) {
    const el = document.getElementById(id);
    if (!el) return;
    let fill = el.querySelector('.meter-fill');
    if (!fill) { fill = document.createElement('div'); fill.className = 'meter-fill'; el.appendChild(fill); }
    const db = 20 * Math.log10(Math.max(peak, 1e-4)); // -80..0
    const n = NA.clamp((db + 60) / 60, 0, 1);
    fill.style.width = (n * 100) + '%';
    fill.style.background = db > -1.2 ? '#FF5252' : db > -6 ? '#FFC400' : '#3DDC84';
  },

  drawMeters() {
    const cv = document.getElementById('watt-canvas');
    if (!cv) return;
    const { ctx, w, h } = NA.fitCanvas(cv);
    ctx.clearRect(0, 0, w, h);
    const W = this.rated;
    const gauge = (cx, cy, r, watt, label, hue) => {
      const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; // 270° sweep
      /* skala: square-law placement agar area rendah terbaca */
      const fracOf = wv => Math.pow(NA.clamp(wv / W, 0, 1.05), 0.6);

      /* arc dasar */
      ctx.lineWidth = 9; ctx.strokeStyle = '#1a2133';
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();

      /* zona merah > 70% */
      ctx.strokeStyle = 'rgba(255,82,82,.35)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0 + (a1 - a0) * fracOf(W * 0.72), a1);
      ctx.stroke();

      /* arc nilai */
      const grad = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
      grad.addColorStop(0, hue); grad.addColorStop(1, '#FF5252');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      const fv = fracOf(watt);
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * fv);
      ctx.stroke();

      /* ticks tiap 10% */
      for (let i = 0; i <= 10; i++) {
        const fr = Math.pow(i / 10, 0.6);
        const a = a0 + (a1 - a0) * fr;
        const tickOut = i % 5 === 0 ? 12 : 7;
        ctx.strokeStyle = i >= 8 ? 'rgba(255,82,82,.7)' : 'rgba(139,148,171,.55)';
        ctx.lineWidth = i % 5 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
        ctx.lineTo(cx + Math.cos(a) * (r - 8 + tickOut), cy + Math.sin(a) * (r - 8 + tickOut));
        ctx.stroke();
      }

      /* jarum */
      const aN = a0 + (a1 - a0) * fv;
      ctx.save();
      ctx.shadowColor = hue; ctx.shadowBlur = 10;
      ctx.strokeStyle = hue; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(aN) * r * 0.15, cy + Math.sin(aN) * r * 0.15);
      ctx.lineTo(cx + Math.cos(aN) * (r - 14), cy + Math.sin(aN) * (r - 14));
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#0a0e18';
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hue; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.stroke();

      /* teks */
      ctx.fillStyle = '#e8ecf6';
      ctx.font = '700 20px Chakra Petch';
      ctx.textAlign = 'center';
      const shown = Math.round(watt);
      ctx.fillText(shown >= 1000 ? (shown / 1000).toFixed(1) + 'k' : shown, cx, cy + r * 0.62);
      ctx.font = '600 9px Chakra Petch';
      ctx.fillStyle = '#8b94ab';
      ctx.fillText('WATT', cx, cy + r * 0.62 + 14);
      ctx.fillStyle = hue;
      ctx.font = '700 10px Chakra Petch';
      ctx.fillText(label, cx, cy - r * 0.42);
      ctx.fillStyle = '#8b94ab';
      ctx.font = '500 9px Barlow';
      ctx.fillText('MAX ' + (W >= 1000 ? (W / 1000) + 'kW' : W + 'W') + ' @ ' + this.load + 'Ω', cx, cy - r * 0.42 + 12);
    };
    const r = Math.min(w / 4.4, h / 2.55);
    gauge(w * 0.27, h * 0.52, r, this._wattL, 'CHANNEL L', '#6C63FF');
    gauge(w * 0.73, h * 0.52, r, this._wattR, 'CHANNEL R', '#FF4D94');
  }
};
