/* ============================================================
   NindyAudio PRO — utils.js
   Namespace global, helper, komponen UI (Knob, Fader, Meter), toast
   ============================================================ */
'use strict';
window.NA = window.NA || {};

/* ---------- helper ---------- */
NA.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
NA.lerp = (a, b, t) => a + (b - a) * t;
NA.db2g = db => Math.pow(10, db / 20);
NA.g2db = g => 20 * Math.log10(Math.max(g, 1e-6));
NA.fmtDb = (v, dec) => (v > 0 ? '+' : '') + v.toFixed(dec === undefined ? 1 : dec) + ' dB';
NA.fmtHz = v => (v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + ' kHz' : Math.round(v) + ' Hz');
NA.fmtTime = s => {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return m + ':' + String(ss).padStart(2, '0');
};
NA.hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
NA.hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

/* localStorage wrapper */
NA.store = {
  get(k, d) { try { const v = localStorage.getItem('nindypro.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('nindypro.' + k, JSON.stringify(v)); } catch (e) {} }
};

/* ---------- toast ---------- */
NA.toast = (msg, type = 'info', ms = 3200) => {
  const box = document.getElementById('toasts');
  if (!box) return;
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'info' ? '' : type);
  t.textContent = msg;
  box.appendChild(t);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, ms);
};

NA.setStatus = msg => { const el = document.getElementById('status-text'); if (el) el.textContent = msg; };

/* ---------- canvas DPR helper ---------- */
NA.fitCanvas = cv => {
  const dpr = window.devicePixelRatio || 1;
  const r = cv.getBoundingClientRect();
  const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height };
};

/* ============================================================
   KNOB — knob rotary drag vertikal, dobel-klik reset, wheel halus
   NA.mkKnob(mount, {label,min,max,value,def,map:'lin'|'log',fmt,onChange})
   ============================================================ */
NA.mkKnob = (mount, opt) => {
  const el = typeof mount === 'string' ? document.querySelector(mount) : mount;
  if (!el) return null;
  const o = Object.assign({ label: '', min: 0, max: 100, value: 0, def: opt.value, map: 'lin', fmt: v => v.toFixed(0), onChange: null, size: 58 }, opt);

  el.classList.add('knob');
  el.innerHTML =
    `<div class="knob-ring" tabindex="0"><div class="knob-cap"><div class="knob-ind"></div></div></div>` +
    `<div class="knob-label">${o.label}</div><div class="knob-val"></div>`;

  const ring = el.querySelector('.knob-ring'), ind = el.querySelector('.knob-ind'), valEl = el.querySelector('.knob-val');
  let norm = 0; // 0..1
  const toVal = n => o.map === 'log' ? o.min * Math.pow(o.max / o.min, n) : o.min + (o.max - o.min) * n;
  const toNorm = v => o.map === 'log' ? Math.log(v / o.min) / Math.log(o.max / o.min) : (v - o.min) / (o.max - o.min);
  const K = o.map === 'log' ? Math.sqrt(o.min * o.max) : (o.min + o.max) / 2; // titik tengah tampilan

  const paint = () => {
    ring.style.setProperty('--val', norm.toFixed(4));
    const deg = -135 + norm * 270;
    ring.querySelector('.knob-cap').style.transform = `rotate(${deg}deg)`;
    valEl.textContent = o.fmt(state.v);
  };
  const state = { v: o.value };
  norm = NA.clamp(toNorm(o.value), 0, 1);
  const api = {
    el,
    get() { return state.v; },
    set(v, silent) {
      v = NA.clamp(v, o.min, o.max);
      state.v = v; norm = NA.clamp(toNorm(v), 0, 1);
      paint();
      if (!silent && o.onChange) o.onChange(v);
    },
    setNorm(n, silent) { norm = NA.clamp(n, 0, 1); state.v = toVal(norm); paint(); if (!silent && o.onChange) o.onChange(state.v); }
  };

  /* drag */
  let dragging = false, lastY = 0, n0 = 0;
  ring.addEventListener('pointerdown', e => {
    dragging = true; lastY = e.clientY; n0 = norm;
    ring.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  ring.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dy = e.clientY - lastY;
    const fine = e.shiftKey ? 0.22 : 1;
    api.setNorm(n0 + (-dy / 170) * fine);
  });
  const end = () => { dragging = false; };
  ring.addEventListener('pointerup', end);
  ring.addEventListener('pointercancel', end);
  ring.addEventListener('dblclick', () => api.set(o.def));
  ring.addEventListener('wheel', e => {
    e.preventDefault();
    api.setNorm(norm + (e.deltaY < 0 ? 0.015 : -0.015) * (e.shiftKey ? 0.25 : 1));
  }, { passive: false });
  ring.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); api.setNorm(norm + 0.02); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); api.setNorm(norm - 0.02); }
  });

  paint();
  return api;
};

/* ============================================================
   VERTICAL FADER — drag, dblclick reset, wheel
   NA.mkFader(mount,{label,min,max,value,def,fmt,bipolar,onChange,height})
   ============================================================ */
NA.mkFader = (mount, opt) => {
  const el = typeof mount === 'string' ? document.querySelector(mount) : mount;
  if (!el) return null;
  const o = Object.assign({ label: '', min: 0, max: 1, value: 0, def: opt.value, fmt: v => v.toFixed(1), bipolar: false, onChange: null, height: 180 }, opt);

  el.classList.add('vfader');
  el.innerHTML =
    `<div class="vf-track" style="--fh:${o.height}px" tabindex="0">` +
    (o.bipolar ? '<div class="vf-zero"></div>' : '') +
    `<div class="vf-fill"></div><div class="vf-handle"></div></div>` +
    `<div class="vf-label">${o.label}</div><div class="vf-val"></div>`;

  const track = el.querySelector('.vf-track'), fill = el.querySelector('.vf-fill'),
        handle = el.querySelector('.vf-handle'), valEl = el.querySelector('.vf-val'), zero = el.querySelector('.vf-zero');
  const state = { v: o.value };
  const norm = () => (state.v - o.min) / (o.max - o.min);

  const paint = () => {
    const n = NA.clamp(norm(), 0, 1);
    const H = track.clientHeight;
    handle.style.top = ((1 - n) * (H - 15)) + 'px';
    if (o.bipolar) {
      const zn = (0 - o.min) / (o.max - o.min);
      const zy = (1 - NA.clamp(zn, 0, 1)) * H;
      const hy = (1 - n) * (H - 15) + 7.5;
      fill.style.top = Math.min(zy, hy) + 'px';
      fill.style.height = Math.abs(zy - hy) + 'px';
    } else {
      fill.style.top = ((1 - n) * H) + 'px';
      fill.style.height = (n * H) + 'px';
    }
    if (zero) zero.style.top = ((1 - (0 - o.min) / (o.max - o.min)) * (H) - 0.5) + 'px';
    valEl.textContent = o.fmt(state.v);
  };
  const api = {
    el,
    get() { return state.v; },
    set(v, silent) {
      state.v = NA.clamp(v, o.min, o.max);
      paint();
      if (!silent && o.onChange) o.onChange(state.v);
    }
  };

  let dragging = false;
  const fromEvent = e => {
    const r = track.getBoundingClientRect();
    const n = 1 - NA.clamp((e.clientY - r.top) / r.height, 0, 1);
    api.setNorm(n);
  };
  api.setNorm = (n, silent) => { api.set(o.min + NA.clamp(n, 0, 1) * (o.max - o.min), silent); };
  track.addEventListener('pointerdown', e => { dragging = true; track.setPointerCapture(e.pointerId); fromEvent(e); e.preventDefault(); });
  track.addEventListener('pointermove', e => { if (dragging) fromEvent(e); });
  const end = () => dragging = false;
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
  track.addEventListener('dblclick', () => api.set(o.def));
  track.addEventListener('wheel', e => { e.preventDefault(); api.setNorm(norm() + (e.deltaY < 0 ? 0.02 : -0.02)); }, { passive: false });
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') { e.preventDefault(); api.setNorm(norm() + 0.02); }
    if (e.key === 'ArrowDown') { e.preventDefault(); api.setNorm(norm() - 0.02); }
  });

  requestAnimationFrame(paint); // setelah layout siap
  return api;
};

/* ============================================================
   LED METER vertikal
   NA.mkMeter(mount,{height}) -> {set(level 0..1, peak)}
   ============================================================ */
NA.mkMeter = (mount, opt) => {
  const el = typeof mount === 'string' ? document.querySelector(mount) : mount;
  if (!el) return null;
  const o = Object.assign({ height: 170 }, opt);
  el.classList.add('meter');
  el.style.setProperty('--mh', o.height + 'px');
  el.innerHTML = '<div class="meter-fill"></div><div class="meter-peak"></div>';
  const fill = el.querySelector('.meter-fill'), peakEl = el.querySelector('.meter-peak');
  let peak = 0, showPeak = 0;
  const api = {
    el,
    set(level, pk) {
      level = NA.clamp(level, 0, 1);
      fill.style.height = (level * 100) + '%';
      if (pk !== undefined) peak = NA.clamp(pk, 0, 1);
      if (level >= showPeak) { showPeak = level; }
      else { showPeak = Math.max(peak, showPeak - 0.012); }
      peakEl.style.bottom = (showPeak * 100) + '%';
    },
    reset() { showPeak = 0; peak = 0; }
  };
  return api;
};

/* ---------- range input: isi visual progress ---------- */
NA.rangeFill = input => {
  const n = (input.value - input.min) / ((+input.max - +input.min) || 1);
  input.style.setProperty('--fill', (NA.clamp(n, 0, 1) * 100) + '%');
};
NA.bindRangeFill = input => {
  const upd = () => NA.rangeFill(input);
  input.addEventListener('input', upd);
  upd();
};
document.querySelectorAll && document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('input[type=range]').forEach(NA.bindRangeFill);
});
