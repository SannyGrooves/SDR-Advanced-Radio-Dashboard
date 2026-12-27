/* scanner.js - band scan, memory scan, priority watch and autoscan. From SOURCE (v3/js/app.js tickScan and autoscan.js);
 * frequencies are in Hz here. A scan stops on a signal, fits the filter to it and goes to its middle. */
import { S, snapshot, restore, isCW, isEven, saveNow } from './state.js';
import { SRC, RTL, M, AF, autoFilter, manualBand, setMode, setFreq, usualMode, changed, flush, dirty, emit, on } from './receiver.js';
import { BANDS, bandOf } from './bands.js';
import { memRecall, MEM } from './memories.js';
import { autoReconnect, REC } from './usb.js';
import { LOG } from './log.js';

/* S.scan: 0 off, 1 band, 2 memories */
export const SCN = { t: 0, hold: 0, lo: 0, hi: 0, idx: 0, step: 0, prioNext: 0, prioPhase: 0, prioUntil: 0, ret: null, prio: null, tries: 0, fitted: false, from: null, go: false };
export const busyNow = () => !S.oor && M.snr > 9 && M.at - SCN.step > 90;
/* the usual modulation of the frequency; CW-R stays when chosen by hand */
function usual(f) { const m = usualMode(f); if (!S.scanMode || m === S.mode || (m === 'cw' && S.mode === 'cwr')) return; setMode(m); SCN.from = null; }
export function scanStop() { if (AS.on) { autoStop(); return; } S.scan = 0; changed(); }
/* start; on a signal: go to the next one; while searching: stop */
export function scanKey() {
  if (AS.on) autoStop();
  else if (!S.scan) scanBand();
  else scanNext() || scanStop();
}
export function scanNext() { if (!S.scan || performance.now() >= SCN.hold) return false; if (S.scan === 1) SCN.from = S.f; SCN.go = true; return true; }
export function scanBand() {
  if (S.lock) { emit('toast', ['locked']); return false; }
  if (S.oor) { emit('out-of-range', S.f); return false; }
  const b = bandOf(S.f / 1000, null); SCN.lo = b ? b.a * 1000 : S.f - 500e3; SCN.hi = b ? b.b * 1000 : S.f + 500e3;
  usual(S.f);
  Object.assign(SCN, { t: 0, hold: 0, tries: 0, from: S.f, go: true, fitted: false }); S.scan = 1; Object.assign(S, manualBand()); changed(); return true;
}
export function scanMem() {
  if (S.lock) { emit('toast', ['locked']); return false; }
  if (S.mems.length < 2) { emit('toast', ['scanMem2']); S.scan = 0; return false; }
  Object.assign(SCN, { from: null, go: true, hold: 0, t: 0, fitted: false, tries: 0, idx: Math.max(0, MEM.idx) }); S.scan = 2; changed(); return true;
}
export function prioToggle() {
  if (!SCN.prio) { SCN.prio = snapshot(); SCN.prioNext = performance.now() + 5000; SCN.prioPhase = 0; }
  else { if (SCN.prioPhase && SCN.ret) { restore(SCN.ret); } SCN.prioPhase = 0; SCN.prio = null; }
  changed();
}
/* SSB and CW: the automatic tuning step is much smaller than a signal, so search with larger ones */
const scanStep = () => S.stepAuto ? { usb: 2000, lsb: 2000, cw: 400, cwr: 400 }[S.mode] || S.step : Math.max(S.step, 10);
/* Hz around the signal just left (SCN.from) in which the scan can still hear it */
const ZONE = { wfm: 200e3, fm: 15e3, am: 10e3, usb: 5e3, lsb: 5e3, cw: 600, cwr: 600 };
const nearOld = () => SCN.from != null && Math.abs(S.f - SCN.from) <= ZONE[S.mode];

/* the signal it stopped on is measured; true = this is not the place to stay */
function judge(m) {
  const mid = m.mid || 0;
  if (isEven() || isCW()) {      // it stops as soon as the edge of a signal is in the filter: go to the middle of it
    const st = isCW() ? 10 : S.mode === 'am' ? 500 : scanStep(), n = isCW() && Math.abs(mid) < 30 ? 0 : Math.abs(mid) > 0.3 * st ? Math.round(mid / st) || Math.sign(mid) : 0, f = Math.round((Math.round(S.f / st) + n) * st);
    if (n < 0 && nearOld()) { SCN.from = S.f; SCN.go = true; return true; }
    if (n && f >= SCN.lo && f <= SCN.hi && SCN.tries < 3) { SCN.step = performance.now(); setFreq(f, { scan: true, force: true }); return true; }
    if (n) m.ok = false;      // beside a signal, but its middle cannot be reached
  }
  if (m.ok || (!nearOld() && SCN.tries < 3)) return false;
  SCN.from = S.f; SCN.go = true; return true;      // nothing to receive here
}
function measured(res, m) {
  if (!S.scan || res !== 'ok') return;
  SCN.fitted = true;
  if (AS.on) found(m);
}
const back = ts => { restore(SCN.ret); SCN.prioPhase = 0; SCN.prioNext = ts + 5000; SCN.step = performance.now(); changed(); };
/* call often: on every picture and, when the page is hidden, on every measurement */
export function scanTick(ts = performance.now()) {
  if (S.lock && S.scan) scanStop();
  const busy = busyNow();
  if (AS.on && !autoTick(ts, busy)) return;
  if (SCN.prio) {
    if (SCN.prioPhase === 0 && ts > SCN.prioNext && !(S.scan && busy) && Math.abs(S.f - SCN.prio.f) > 10) { SCN.ret = snapshot(); restore(SCN.prio); SCN.prioPhase = 1; SCN.prioUntil = ts + 450; SCN.step = performance.now(); changed(); }
    else if (SCN.prioPhase === 1 && ts > SCN.prioUntil) { if (busy) { SCN.prioPhase = 2; SCN.hold = ts + 3500; } else back(ts); }
    else if (SCN.prioPhase === 2) { if (busy) SCN.hold = ts + 3500; else if (ts > SCN.hold) back(ts); }
    if (SCN.prioPhase) return;
  }
  if (!S.scan) return;
  if (SCN.from != null && !nearOld()) SCN.from = null;
  if (busy && !SCN.go && !(nearOld() && !isEven())) {      // on a signal: fit the filter to it (a fading signal gets a few tries)
    SCN.hold = ts + 3500;
    if (S.scan === 1 && !SCN.fitted && !AF.req && SCN.tries < 3) { SCN.tries++; autoFilter({ judge: m => S.scan === 1 && judge(m), done: measured }); }
    return;
  }
  if ((!SCN.go && ts < SCN.hold) || ts - SCN.t < 140) return;
  if (!SCN.go && M.at - SCN.step <= 90 && ts - SCN.t < 1500) return;      // no measurement here yet: the dongle is still tuning
  SCN.go = false; SCN.hold = 0; SCN.t = ts; SCN.step = performance.now(); SCN.tries = 0;
  if (SCN.fitted) { SCN.fitted = false; Object.assign(S, manualBand()); }      // search on with the width from before this signal
  if (S.scan === 1) {
    let st = scanStep(), f = S.f + st; if (f > SCN.hi) { if (AS.on) nextBand(); f = SCN.lo; }
    usual(f); st = scanStep(); setFreq(Math.round(f / st) * st, { scan: true, force: true });
  } else { SCN.idx = (SCN.idx + 1) % S.mems.length; memRecall(SCN.idx); S.scan = 2; }
}

/* ---------- autoscan: searches for as long as you like and stores every station it finds ---------- */
export const AS = { on: false, t0: 0, n: 0, bad: false, wait: false, wake: null, end: null };
const SAME = { wfm: 60e3, fm: 5e3, am: 3500, usb: 2500, lsb: 2500, cw: 300, cwr: 300 };      // a stored station this close is the same one
const MIN = { wfm: 25000, fm: 1000, am: 250 };      // narrower than this is not a station
const STUCK_MS = 12000, MAX = 3000, DIGITAL = ['DAB', 'GSM-900', 'GSM-1800', 'Wi-Fi 2,4G'];
const known = () => S.scans.some(m => Math.abs(m.f - S.f) <= SAME[S.mode]);
const leave = () => { SCN.from = S.f; SCN.go = true; };
const bands = () => BANDS.filter(b => !DIGITAL.includes(b.n) && SRC.inRange(b.a * 1000) && SRC.inRange(b.b * 1000)).sort((a, b) => a.a - b.a);
REC.keep = () => AS.on;
export const autoToggle = () => AS.on ? autoStop() : autoStart();
export function autoStart() {
  if (SRC !== RTL) { emit('toast', ['autoNeedsRtl']); return false; }
  if (!scanBand()) return false;
  Object.assign(AS, { on: true, t0: Date.now(), n: 0, bad: false, wait: false, end: null }); wake(); return true;
}
export function autoStop() {
  if (!AS.on) return;
  AS.on = AS.wait = false; if (S.scan === 1) S.scan = 0; AS.end = { n: AS.n, min: Math.floor((Date.now() - AS.t0) / 60000) }; changed();
  if (AS.wake) { AS.wake.release().catch(() => {}); AS.wake = null; }
  LOG.add('autoscan', 'stopped, ' + AS.n + ' new');
}
function autoTick(ts, busy) {
  if (S.scan !== 1) { autoStop(); return false; }      // stopped or tuned by hand
  if (SRC !== RTL) {      // never store the stations of the simulation: wait until the dongle is back
    if (S.srcPref !== 'rtl') { autoStop(); return false; }
    if (!AS.wait) { AS.wait = true; dirty.ui = true; } autoReconnect(); return false;
  }
  AS.wait = false;
  if (busy && !SCN.go && !SCN.prioPhase && (known() || ts - SCN.step > STUCK_MS)) leave();
  return true;
}
function found(m) {
  if (Math.max(m.lo, m.hi) >= (MIN[S.mode] || 0) && !known()) {
    S.scans.push({ ...snapshot(), at: Date.now() }); AS.n++; AS.bad = !saveNow(); emit('scans');
    if (S.scans.length >= MAX) { autoStop(); return; }
  }
  leave();
}
function nextBand() {
  if (!S.autoAll) return;
  const l = bands(), b = l.find(b => b.a * 1000 > SCN.lo) || l[0]; if (!b) return;
  SCN.lo = b.a * 1000; SCN.hi = b.b * 1000; if (!S.scanMode && S.mode !== b.m) setMode(b.m);
}
export function scansClear() { S.scans = []; changed(); saveNow(); emit('scans'); }
/* keep the computer awake; the browser ends this when the page is hidden */
async function wake() {
  if (!AS.on || document.hidden || !navigator.wakeLock) return;
  try { const w = await navigator.wakeLock.request('screen'); if (AS.on) AS.wake = w; else w.release(); } catch (e) { /* not allowed, for example on battery */ }
}
document.addEventListener('visibilitychange', wake);
/* no pictures while the page is hidden: the measurements keep the scan going */
on('meter', () => { if (document.hidden && (S.scan || SCN.prio)) { if (dirty.par) flush(); scanTick(); } });
