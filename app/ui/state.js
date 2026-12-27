/* state.js - the settings of the receiver and the tables that belong to them. All frequencies are in Hz, levels in dB.
 * The defaults and filter widths are those of SOURCE (v3/js/app.js). Kept in localStorage of this browser only. */
import { CAN } from './capabilities.js';

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const FMIN = 10e3, FMAX = 3000e6;
/* order: as on the mode buttons. 'fm' is narrow FM. SOURCE also has a simulated digital voice mode; it does not decode
 * anything, so it is not offered here. */
export const MODES = ['lsb', 'usb', 'cw', 'cwr', 'am', 'fm', 'wfm'];
export const STEP_LIST = [1, 10, 100, 500, 1000, 2500, 5000, 6250, 8333, 9000, 10000, 12500, 25000, 50000, 100000, 200000, 1000000];
export const STEP_DEF = { usb: 100, lsb: 100, cw: 10, cwr: 10, am: 5000, fm: 12500, wfm: 100000 };
export const SPAN_MIN = 5000;

export const DEF = {
  f: 100e6, mode: 'wfm', fil: 1, lo: 50, hi: 90000, cwW: 500, shift: 0, pitch: 600,
  act: 'A', vfoA: null, vfoB: null, lock: false, step: 100000, stepAuto: true,
  vol: -6, rf: 1, sql: false, sqlDb: 8, notch: false, notchHz: 1000, bc: false, nr: false, nrLevel: 0.5, nb: 0, agc: 'M', deemph: 50, stereo: 'B',
  span: 2048000, follow: false, avg: 2, wfSpeed: 2, palette: 'dusk', auto: true, dbMin: -120, dbMax: -40, peak: false, view3d: false, marks: true, labels: true,
  scanMode: true, autoAll: false, mems: [], scans: [], srcPref: '', simRate: 1024000,
  rtlRate: 2048000, rtlGain: null, rtlPpm: 0, rtlDirect: false, rtlOffset: true, rtlInflight: 8,
  panel: 'receiver', bandGroup: 'svc', keys: true
};
export const S = JSON.parse(JSON.stringify(DEF));
/* not kept: a mute, the bias tee and the power state end with the page */
Object.assign(S, { mute: false, power: false, oor: false, scan: 0, rtlBias: false });
const KEY = 'sdr-advanced-v1', KEEP = Object.keys(DEF);

export function loadState() {
  if (!CAN.storage) return;
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k of KEEP) if (o[k] !== undefined && (DEF[k] === null || typeof o[k] === typeof DEF[k])) S[k] = o[k];
  } catch (e) { console.warn('settings', e); }
  if (!MODES.includes(S.mode)) S.mode = 'wfm';
  if (!(S.f >= FMIN && S.f <= FMAX)) S.f = DEF.f;
  if (!(S.hi > 0)) applyFilter();
  S.span = clamp(S.span, SPAN_MIN, 3.2e6);
  const good = m => m && Number.isFinite(m.f) && MODES.includes(m.mode) && Number.isFinite(m.lo) && Number.isFinite(m.hi);
  S.mems = S.mems.filter(good); S.scans = S.scans.filter(good);
  if (!good(S.vfoA)) S.vfoA = snapshot(); if (!good(S.vfoB)) S.vfoB = snapshot();
}
let timer = 0;
export function saveNow() {
  if (!CAN.storage) return false;
  try { const o = {}; for (const k of KEEP) o[k] = S[k]; localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; }
}
export function saveState() { clearTimeout(timer); timer = setTimeout(saveNow, 400); }

/* ---------- filter ---------- */
export const isCW = () => S.mode === 'cw' || S.mode === 'cwr';
/* the filter lies evenly on both sides of the frequency */
export const isEven = () => S.mode === 'am' || S.mode === 'fm' || S.mode === 'wfm';
export const FILTERS = { usb: [3000, 2400, 1800], lsb: [3000, 2400, 1800], cw: [1200, 500, 250], cwr: [1200, 500, 250], am: [9000, 6000, 3000], fm: [15000, 12000, 7000], wfm: [220000, 180000, 150000] };
/* smallest and largest width in Hz, as in SOURCE */
export const WIDTH = { usb: [200, 5000], lsb: [200, 5000], cw: [50, 2400], cwr: [50, 2400], am: [1600, 24000], fm: [4000, 24000], wfm: [80000, 260000] };
export function cwUpdate() { S.lo = S.pitch + S.shift - S.cwW / 2; S.hi = S.pitch + S.shift + S.cwW / 2; }
export function bwHz() { return isEven() ? 2 * S.hi : S.hi - S.lo; }
/* set the filter width in Hz; the DSP parameters lo and hi follow from it */
export function setWidth(w) {
  const [a, b] = WIDTH[S.mode]; w = clamp(Math.round(w), a, b);
  if (isCW()) { S.cwW = w; cwUpdate(); } else if (isEven()) S.hi = Math.round(w / 2); else S.hi = S.lo + w;
}
export function applyFilter() {
  S.shift = 0;
  S.lo = S.mode === 'usb' || S.mode === 'lsb' ? 300 : S.mode === 'fm' ? 100 : 50;
  setWidth(FILTERS[S.mode][S.fil] || FILTERS[S.mode][1]);
}
/* the filter on the air: [lowest, highest frequency] in Hz */
export function passband() {
  const { f, lo, hi, pitch: p } = S;
  switch (S.mode) {
    case 'usb': return [f + lo, f + hi];
    case 'lsb': return [f - hi, f - lo];
    case 'cw': return [f + lo - p, f + hi - p];
    case 'cwr': return [f + p - hi, f + p - lo];
    default: return [f - hi, f + hi];
  }
}
export function snapshot() { return { f: S.f, mode: S.mode, fil: S.fil, lo: S.lo, hi: S.hi, cwW: S.cwW, shift: S.shift }; }
export function restore(o) { Object.assign(S, { f: o.f, mode: o.mode, fil: o.fil ?? 1, lo: o.lo, hi: o.hi, cwW: o.cwW || 500, shift: o.shift || 0 }); }
