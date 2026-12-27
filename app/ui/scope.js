/* scope.js - spectrum and waterfall. Every picture from the DSP worker ('spec': 1024 values in dBm) is kept for 60 seconds
 * with the frequencies it belongs to, so the waterfall can be redrawn after zooming and can be played back. Drawing is
 * done in main.js, once per screen refresh and only when something changed. */
/* global buildScene */
import { S, clamp, passband, setWidth, isCW, isEven, SPAN_MIN } from './state.js';
import { V, SRC, SIM, on, setFreq, snap, tuneBy, zoom, setSpan, panTo, changed, spanNow } from './receiver.js';
import { lut } from './palettes.js';
import { bandSegments, MARK_COL } from './bands.js';
import { PRESETS } from './presets.js';
import { t, num, fmtFreq, td } from './i18n.js';
import { Surface } from './scope3d.js';

const N = 1024, HIST_MS = 60000, Q0 = -170, QK = 1.4;      // stored as 1 byte: 1 + (dB - Q0) * QK; 0 = outside the window
const toQ = db => db <= -199 ? 0 : clamp(1 + Math.round((db - Q0) * QK), 1, 255);
export const toDb = q => Q0 + (q - 1) / QK;

export const SC = {
  rows: [], seq: 0, last: null, peak: null, replay: null, dirty: true, wfDirty: true, floor: -120, top: -40, frames: 0, hover: null, drawMs: 0,
  el: null, spec: null, wf: null, gl: null, surf: null
};
/* rows on the screen: every nth picture. 1 = slow, 3 = fast */
const every = () => [4, 4, 2, 1][S.wfSpeed] || 2;
let med = null;
function onSpec(m) {
  const db = m.db, q = new Uint8Array(N); let any = false;
  for (let i = 0; i < N; i++) { q[i] = toQ(db[i]); if (q[i]) any = true; }
  if (!any) { SC.last = null; SC.dirty = true; return; }
  const now = performance.now(), row = { t: now, seq: SC.seq++, mid: m.mid, span: m.span, q };
  SC.rows.push(row); SC.last = row;
  let old = 0; while (old < SC.rows.length && now - SC.rows[old].t > HIST_MS) old++;
  if (old > 60) SC.rows.splice(0, old);      // in portions, not one by one
  // the noise floor (a fifth of the picture lies below it) and the strongest value, for the automatic level
  const h = new Uint32Array(256); for (const v of q) h[v]++;
  let n = 0; const tot = N - h[0]; let mq = 1; for (let i = 1; i < 256; i++) { n += h[i]; if (n >= tot * 0.2) { mq = i; break; } }
  let mx = 255; while (mx > 1 && !h[mx]) mx--;
  const d = toDb(mq); med = med == null || Math.abs(d - med) > 15 ? d : med + (d - med) * 0.08;
  const top = Math.max(med + 45, toDb(mx) + 8);
  if (S.auto) {
    const f0 = Math.round(med - 10), f = Math.abs(f0 - SC.floor) > 1.5 ? f0 : SC.floor; SC.topA = SC.topA == null || top > SC.topA ? top : SC.topA + (top - SC.topA) * 0.01;
    const tp = Math.ceil(SC.topA / 5) * 5; if (f !== SC.floor || tp !== SC.top) { SC.floor = f; SC.top = tp; SC.wfDirty = true; }
  }
  if (S.peak) {
    if (!SC.peak || SC.peak.mid !== m.mid || SC.peak.span !== m.span) SC.peak = { mid: m.mid, span: m.span, db: Float32Array.from(db) };
    else for (let i = 0; i < N; i++) SC.peak.db[i] = Math.max(db[i], SC.peak.db[i] - 0.15);
  } else SC.peak = null;
  SC.dirty = true;
  if (SC.replay == null && row.seq % every() === 0) SC.newRow = (SC.newRow || 0) + 1;
}
export function scopeClear() { SC.rows = []; SC.last = SC.peak = null; SC.replay = null; SC.topA = null; med = null; SC.dirty = SC.wfDirty = true; }
on('spec', onSpec); on('source', scopeClear); on('window', scopeClear);

/* ---------- playing back (the picture only; the sound stays live) ---------- */
export const replayRange = () => SC.rows.length ? Math.min(HIST_MS, performance.now() - SC.rows[0].t) / 1000 : 0;
export const replayAgo = () => SC.replay == null ? 0 : (performance.now() - SC.replay) / 1000;
export function replayAt(ago) { SC.replay = ago <= 0.05 || !SC.rows.length ? null : performance.now() - Math.min(ago, replayRange()) * 1000; SC.dirty = SC.wfDirty = true; }
/* the last row at or before the chosen moment */
function current() {
  if (SC.replay == null) return SC.last;
  if (SC.rows.length && SC.replay < SC.rows[0].t) { SC.replay = SC.rows[0].t; SC.wfDirty = true; }
  let lo = 0, hi = SC.rows.length - 1; if (hi < 0) return null;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (SC.rows[m].t <= SC.replay) lo = m; else hi = m - 1; }
  return SC.rows[lo];
}

/* ---------- drawing ---------- */
export const AXIS = 24;      // height of the frequency scale, CSS pixels
const W = () => SC.w, view = () => ({ lo: (V.mid ?? S.f) - V.span / 2, span: V.span });
export const xOf = f => { const v = view(); return (f - v.lo) / v.span * W(); };
export const fOf = x => { const v = view(); return v.lo + x / W() * v.span; };
let img = null, buf = null, off = null, offG = null, key = '';
function paintRow(y, row, table) {
  const v = view(), o = y * N, same = row.mid - row.span / 2 === v.lo && row.span === v.span, q = row.q, k = v.span / row.span, b0 = (v.lo - (row.mid - row.span / 2)) / row.span * N;
  for (let i = 0; i < N; i++) { let j = i; if (!same) { j = Math.floor(b0 + (i + 0.5) * k); if (j < 0 || j >= N) { buf[o + i] = 0xff0c0806; continue; } } const c = q[j]; buf[o + i] = c ? table[c] : 0xff0c0806; }
}
/* quantised value -> colour for the present levels */
function levels() {
  const l = lut(S.palette), out = new Uint32Array(256), a = SC.floor, r = Math.max(10, SC.top - SC.floor);
  for (let q = 1; q < 256; q++) out[q] = l[clamp(Math.round((toDb(q) - a) / r * 255), 0, 255)];
  return out;
}
let table = null;
function drawWaterfall() {
  const c = SC.wf, H = Math.max(1, Math.round(SC.hw)), g = c.g;
  if (!img || img.height !== H) { img = new ImageData(N, H); buf = new Uint32Array(img.data.buffer); off = document.createElement('canvas'); off.width = N; off.height = H; offG = off.getContext('2d'); SC.wfDirty = true; }
  const k = V.mid + '|' + V.span + '|' + S.palette + '|' + S.wfSpeed; if (k !== key) { key = k; SC.wfDirty = true; }
  if (SC.wfDirty) {
    table = levels(); buf.fill(0xff0c0806); const e = every(), cur = current(); let y = 0;
    if (cur) for (let i = SC.rows.indexOf(cur); i >= 0 && y < H; i--) if (SC.rows[i].seq % e === 0) paintRow(y++, SC.rows[i], table);
    SC.wfDirty = false;
  } else if (SC.newRow) {
    const e = every(), add = []; for (let i = SC.rows.length - 1; i >= 0 && add.length < Math.min(SC.newRow, H); i--) if (SC.rows[i].seq % e === 0) add.push(SC.rows[i]);
    buf.copyWithin(N * add.length, 0); add.forEach((r, i) => paintRow(i, r, table));
  }
  SC.newRow = 0;
  offG.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, 0, 0, SC.w, SC.hw);
  const [a, b] = passband(); g.fillStyle = 'rgba(255,184,77,.13)'; g.fillRect(xOf(a), 0, Math.max(1, xOf(b) - xOf(a)), SC.hw);
  g.fillStyle = 'rgba(255,184,77,.75)'; g.fillRect(Math.round(xOf(S.f)), 0, 1, SC.hw);
}
function niceStep(span, w, px) { const raw = span / Math.max(1, w / px), p = Math.pow(10, Math.floor(Math.log10(raw))); for (const m of [1, 2, 5, 10]) if (m * p >= raw) return m * p; return 10 * p; }
const FONT = '11px system-ui, sans-serif';
/* names in the spectrum: own memories, the presets and, in the simulation, its invented stations */
let points = null, scene = null;
function labels(lo, hi) {
  if (!points) points = PRESETS.flatMap(g => g.c.map(c => ({ f: c[1] * 1000, n: td(c[0]), c: '#9fb4c9' })));
  const out = S.mems.filter(m => m.name).map(m => ({ f: m.f, n: m.name, c: '#ffb84d' }));
  if (SRC === SIM) { scene = scene || buildScene().filter(s => s.lab && !s.dig).map(s => ({ f: s.f * 1000, n: td(s.lab), p: s.p, c: '#8fd3ff' })).sort((a, b) => b.p - a.p); let n = 0; for (const s of scene) if (s.f >= lo && s.f <= hi && n++ < 24) out.push(s); }
  else out.push(...points);
  return out.filter(p => p.f >= lo && p.f <= hi);
}
function drawSpectrum() {
  const g = SC.spec.g, w = SC.w, H = SC.hs, h = H - AXIS, v = view(), row = current(), tilt = S.view3d && SC.surf;
  g.clearRect(0, 0, w, H);
  if (!tilt) { g.fillStyle = '#0a0f18'; g.fillRect(0, 0, w, h); }
  const lo = SC.floor, r = Math.max(10, SC.top - lo), y = db => h - clamp((db - lo) / r, -0.02, 1.05) * h;
  g.font = FONT; g.textBaseline = 'middle'; g.lineWidth = 1;
  if (!tilt) {      // level lines
    const st = r > 90 ? 20 : 10; g.fillStyle = '#6f8096'; g.strokeStyle = 'rgba(140,165,195,.13)'; g.textAlign = 'left';
    for (let d = Math.ceil(lo / st) * st; d < lo + r; d += st) { const p = Math.round(y(d)) + 0.5; g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); if (p > 8 && p < h - 8) g.fillText(String(d), 4, p - 7); }
  }
  // frequency scale
  const st = niceStep(v.span, w, 72), dig = Math.max(0, -Math.floor(Math.log10(st / 1e6) + 1e-9)); g.textAlign = 'center';
  g.fillStyle = '#101723'; g.fillRect(0, h, w, AXIS);
  for (let f = Math.ceil(v.lo / st) * st; f <= v.lo + v.span; f += st) {
    const x = Math.round(xOf(f)) + 0.5; g.strokeStyle = 'rgba(140,165,195,.13)'; g.beginPath(); g.moveTo(x, tilt ? h - 5 : 0); g.lineTo(x, h + 4); g.stroke();
    if (x > 32 && x < w - 32) { g.fillStyle = '#b4c2d3'; g.fillText(num(f / 1e6, Math.max(1, Math.min(6, dig))), x, h + 14); }
  }
  if (S.marks) for (const s of bandSegments()) { const a = Math.max(0, xOf(s.a * 1000)), b = Math.min(w, xOf(s.b * 1000)); if (b > a) { g.fillStyle = MARK_COL[s.band.c]; g.globalAlpha = 0.75; g.fillRect(a, h, Math.max(1, b - a), 3); g.globalAlpha = 1; } }
  // filter
  const [pa, pb] = passband(), xa = xOf(pa), xb = Math.max(xa + 1, xOf(pb)); g.fillStyle = 'rgba(255,184,77,.16)'; g.fillRect(xa, 0, xb - xa, h);
  g.fillStyle = 'rgba(255,184,77,.6)'; g.fillRect(xa - 1, 0, 1.5, h); g.fillRect(xb, 0, 1.5, h);
  if (row && !tilt) {
    const k = N / row.span, x0 = row.mid - row.span / 2, path = new Path2D(), per = w / N * (row.span / v.span); let first = -1, last = 0;
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, 'rgba(120,205,255,.5)'); grad.addColorStop(1, 'rgba(38,98,170,.10)');
    const a = clamp(Math.floor((v.lo - x0) * k) - 1, 0, N - 1), b = clamp(Math.ceil((v.lo + v.span - x0) * k) + 1, 0, N - 1), left = xOf(x0);
    for (let i = a; i <= b; i++) { if (!row.q[i]) continue; const x = left + (i + 0.5) * per, p = y(toDb(row.q[i])); if (first < 0) { path.moveTo(x, p); first = x; } else path.lineTo(x, p); last = x; }
    if (first >= 0) { g.strokeStyle = '#7fd0ff'; g.lineWidth = 1.2; g.stroke(path); path.lineTo(last, h); path.lineTo(first, h); path.closePath(); g.fillStyle = grad; g.fill(path); }
    if (SC.peak && SC.replay == null && SC.peak.span === row.span) { g.beginPath(); const l = xOf(SC.peak.mid - SC.peak.span / 2); for (let i = 0; i < N; i++) if (SC.peak.db[i] > -199) g.lineTo(l + (i + 0.5) * per, y(SC.peak.db[i])); g.strokeStyle = 'rgba(255,214,140,.6)'; g.lineWidth = 1; g.stroke(); }
  }
  g.fillStyle = '#ffb84d'; const xf = Math.round(xOf(S.f)); g.fillRect(xf, 0, 1.5, h); g.beginPath(); g.moveTo(xf - 5, 0); g.lineTo(xf + 6.5, 0); g.lineTo(xf + 0.75, 7); g.fill();
  if (S.labels) {
    const used = [[], [], []]; g.textAlign = 'left';
    for (const p of labels(v.lo, v.lo + v.span)) {
      const tw = g.measureText(p.n).width + 8, x = clamp(xOf(p.f) - tw / 2, 24, Math.max(24, w - tw)), k = used.findIndex(u => u.every(([a, b]) => x > b + 4 || x + tw < a - 4)); if (k < 0) continue;
      used[k].push([x, x + tw]); const top = 14 + k * 17; g.fillStyle = 'rgba(8,13,22,.78)'; g.fillRect(x, top, tw, 15); g.fillStyle = p.c; g.fillText(p.n, x + 4, top + 8); g.globalAlpha = 0.4; g.fillRect(Math.round(xOf(p.f)), top + 15, 1, 6); g.globalAlpha = 1;
    }
  }
  if (SC.hover != null) {
    const f = snap(fOf(SC.hover)), d = row ? row.q[Math.floor((f - (row.mid - row.span / 2)) / row.span * N)] : 0, s = fmtFreq(f) + (d ? '  ' + Math.round(toDb(d)) + ' dBm' : ''), tw = g.measureText(s).width + 12, x = clamp(SC.hover + 10, 0, w - tw);
    g.fillStyle = 'rgba(200,220,240,.35)'; g.fillRect(SC.hover, 0, 1, h); g.fillStyle = 'rgba(8,13,22,.9)'; g.fillRect(x, h - 24, tw, 18); g.textAlign = 'left'; g.fillStyle = '#dce7f3'; g.fillText(s, x + 6, h - 15);
  }
  if (!row) { g.textAlign = 'center'; g.fillStyle = '#93a3b6'; g.fillText(t(S.oor ? 'scopeOutOfRange' : 'scopeWaiting'), w / 2, h / 2); }
}
let sized = '';
function size() {
  const b = SC.el.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1); SC.w = b.width; SC.h = b.height; SC.hs = Math.round(b.height * (S.view3d && SC.surf ? 0.6 : 0.42)); SC.hw = b.height - SC.hs;
  const k = [b.width, b.height, SC.hs, d].join(); if (k === sized) return; sized = k; SC.dirty = SC.wfDirty = true;
  for (const [c, h] of [[SC.spec, SC.hs], [SC.wf, SC.hw]]) { c.width = Math.max(1, Math.round(b.width * d)); c.height = Math.max(1, Math.round(h * d)); c.style.height = h + 'px'; c.g = c.getContext('2d'); c.g.setTransform(d, 0, 0, d, 0, 0); }
  SC.gl.width = SC.spec.width; SC.gl.height = Math.max(1, Math.round((SC.hs - AXIS) * d)); SC.gl.style.height = (SC.hs - AXIS) + 'px';
}
export function scopeDraw() {
  if (!SC.el || document.hidden) return; size(); if (SC.w < 2 || SC.h < 2) return;
  const k = V.mid + '|' + V.span; if (k !== SC.vk) { SC.vk = k; SC.dirty = true; }
  if (!SC.dirty && !SC.wfDirty && !SC.newRow) return;
  const t0 = performance.now(); SC.dirty = false;
  if (S.view3d && SC.surf) SC.surf.draw(SC, current(), view(), lut(S.palette));
  drawWaterfall(); drawSpectrum(); SC.frames++; SC.drawMs += (performance.now() - t0 - SC.drawMs) * 0.05;
}
export function view3d(on) {
  if (on && !SC.surf) { SC.surf = Surface.create(SC.gl, () => { SC.surf = null; S.view3d = false; SC.gl.hidden = true; changed(); }); if (!SC.surf) { S.view3d = false; return false; } }
  S.view3d = !!on; SC.gl.hidden = !on; SC.dirty = SC.wfDirty = true; changed(); return true;
}

/* ---------- mouse, touch and pen ---------- */
/* what is under the pointer: an edge of the filter, the filter or the rest */
function hit(x, touch) { const [a, b] = passband(), xa = xOf(a), xb = xOf(b), m = touch ? 14 : 6; if (Math.abs(x - xb) <= m && x >= (xa + xb) / 2) return 'hi'; if (Math.abs(x - xa) <= m && x < (xa + xb) / 2) return 'lo'; return x > xa && x < xb ? 'filter' : 'rest'; }
function edge(which, f) {      // drag an edge of the filter: the width follows
  if (isEven()) setWidth(2 * Math.abs(f - S.f));
  else if (isCW()) { const c = S.mode === 'cw' ? S.f + S.shift : S.f - S.shift; setWidth(2 * Math.abs(f - c)); }
  else {      // SSB: both edges move by themselves
    const d = clamp(Math.round(Math.abs(f - S.f) / 10) * 10, 0, 5300), outer = (S.mode === 'usb') === (which === 'hi');
    if (outer) S.hi = clamp(d, S.lo + 200, 5000 + S.lo); else S.lo = clamp(d, 0, S.hi - 200);
  }
  changed();
}
export function scopeInit(el) {
  SC.el = el; [SC.gl, SC.spec, SC.wf] = el.querySelectorAll('canvas'); SC.gl.hidden = true;
  const ptr = new Map(); let mode = '', x0 = 0, f0 = 0, m0 = 0, moved = false, pinch = null;
  const X = e => e.clientX - el.getBoundingClientRect().left;
  el.addEventListener('pointerdown', e => {
    if (e.button || !e.target.matches('canvas')) return;
    ptr.set(e.pointerId, X(e)); try { el.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic event */ }
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.max(10, Math.abs(a - b)), span: spanNow(), at: fOf((a + b) / 2) }; mode = 'pinch'; moved = true; return; }
    mode = hit(X(e), e.pointerType === 'touch'); x0 = X(e); f0 = S.f; m0 = V.mid; moved = false;
  });
  el.addEventListener('pointermove', e => {
    const x = X(e);
    if (!ptr.has(e.pointerId)) { SC.hover = e.pointerType === 'mouse' ? x : null; SC.dirty = true; const h = hit(x); el.style.cursor = h === 'lo' || h === 'hi' ? 'ew-resize' : h === 'filter' ? 'grab' : 'crosshair'; return; }
    ptr.set(e.pointerId, x);
    if (mode === 'pinch') { if (ptr.size < 2) return; const [a, b] = [...ptr.values()]; setSpan(Math.max(SPAN_MIN, pinch.span * pinch.d / Math.max(10, Math.abs(a - b))), pinch.at); return; }
    if (!moved && Math.abs(x - x0) < (e.pointerType === 'touch' ? 8 : 4)) return;
    moved = true; SC.hover = null; const df = (x - x0) / SC.w * V.span;
    if (mode === 'lo' || mode === 'hi') edge(mode, fOf(x));
    else if (mode === 'filter') { if (snap(f0 + df) !== S.f) setFreq(snap(f0 + df)); }
    else if (!panTo(m0 - df)) { if (snap(f0 - df) !== S.f) setFreq(snap(f0 - df)); }      // the window is shown whole: dragging tunes
  });
  const up = e => {
    if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId);
    if (!moved && e.type === 'pointerup') setFreq(snap(fOf(X(e))));
    if (!ptr.size) mode = '';
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', () => { SC.hover = null; SC.dirty = true; });
  let acc = 0;
  el.addEventListener('wheel', e => {
    e.preventDefault(); const d = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if (e.ctrlKey || e.shiftKey || e.metaKey) { zoom(Math.pow(1.0018, d), fOf(X(e))); return; }
    acc += d; const n = Math.trunc(acc / 50); if (n) { acc -= n * 50; tuneBy(-clamp(n, -8, 8)); }
  }, { passive: false });
}
