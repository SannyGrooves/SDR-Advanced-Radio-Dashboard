/* receiver.js - connects the user interface to the radio code of SOURCE (js/): the DSP worker, the simulator and the
 * RTL-SDR. It keeps the IQ window around the tuned frequency, turns the settings S into DSP parameters and receives
 * the measurements. The policy comes from SOURCE (v3/js/app.js); see docs/analysis.md for the messages. */
/* global SimSource, RtlUsb, RtlPi, PI */
import { S, FMIN, FMAX, MODES, STEP_DEF, SPAN_MIN, clamp, applyFilter, bwHz, passband, saveState, snapshot, restore, isCW, setWidth } from './state.js';
import { autoMode } from './bands.js';

/* ---------- events between the modules ---------- */
const handlers = {};
export const on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
export const emit = (ev, a) => { for (const fn of handlers[ev] || []) fn(a); };

/* measurements from the DSP worker */
export const M = { dbm: -140, raw: -140, snr: 0, noise: -140, sqlOpen: true, ovf: 0, under: 0, fill: 0, at: 0, rateMeas: 0, lateAt: -1e9, rtl: null, specs: 0, simLag: 0 };

/* ---------- the DSP worker; a worker that does not answer is replaced and every link is made again ---------- */
const DEAD_MS = 4000, TRIES = 6;
export const DSP = {
  w: null, born: 0, pong: 0, booted: false, tries: 0, restarts: 0, okSince: 0, tick: 0, failed: '', srcAt: 0,
  postMessage(m, tr) { this.w.postMessage(m, tr || []); },
  spawn() {
    const w = this.w = new Worker('js/dsp-worker.js'); this.born = this.pong = performance.now(); this.booted = false; this.failed = '';
    w.onmessage = e => { if (w === this.w) onDsp(e.data); };
    w.onerror = e => { if (w !== this.w) return; this.failed = e.message || 'load failed'; console.error('DSP worker', this.failed); };
  },
  /* samples come in but nothing comes out? */
  stale(ms) {
    const now = performance.now(), st = M.rtl;
    return now - this.pong > ms || (now - Math.max(M.at, this.born, this.srcAt) > ms && (SRC === SIM || !!(st && st.rate > 0 && now - st.at < 2500)));
  },
  watch() {
    const now = performance.now(), late = now - this.tick; this.tick = now;
    if (late > 3000) this.pong = this.srcAt = now;      // the page itself was asleep: start counting again
    this.postMessage({ type: 'ping' });
    const dead = this.booted ? !!this.failed || this.stale(DEAD_MS) : !!this.failed && now - this.born > 1000 || now - this.born > 2 * DEAD_MS;
    if (!dead) { if (!this.stale(1500) && this.booted) { this.okSince = this.okSince || now; if (now - this.okSince > 30000) this.tries = 0; } else this.okSince = 0; return; }
    this.okSince = 0; if (this.tries >= TRIES) return;
    this.tries++; this.restarts++;
    console.warn('DSP worker restarted (' + (this.failed || (this.booted ? 'no answer' : 'not started')) + '), try ' + this.tries);
    this.w.terminate(); this.spawn(); SIM.attach(this); RTL.reattach(); emit('dsp-new');
    this.postMessage({ type: 'visible', on: !document.hidden }); this.postMessage({ type: 'reset', src: SRC.kind }); flush();
    if (this.tries === TRIES) emit('dsp-dead');
  }
};

export let SIM, RTL, SRC;
export function initReceiver() {
  DSP.spawn();
  if (!SIM_RATES.includes(S.simRate)) S.simRate = 1024000;
  SIM = new SimSource(DSP, { rate: S.simRate, center: Math.round(S.f / 1000) * 1000 });
  RTL = new (PI ? RtlPi : RtlUsb)(() => { const ch = new MessageChannel(); DSP.postMessage({ type: 'iqPort', port: ch.port1 }, [ch.port1]); return ch.port2; });
  SRC = SIM;
  SIM.on('stats', s => { if (s.lag) { M.simLag = s.lag; if (SRC === SIM) M.lateAt = performance.now(); } });
  SIM.on('tuned', changed); RTL.on('tuned', changed);
  if (PI) { RTL.on('shared', followShared); RTL.on('rated', () => { DSP.postMessage({ type: 'reset' }); S.rtlRate = RTL.rate; V.mid = null; emit('window'); changed(); }); }
  document.addEventListener('visibilitychange', () => DSP.postMessage({ type: 'visible', on: !document.hidden }));
  DSP.tick = performance.now(); setInterval(() => DSP.watch(), 1000);
}
export function startSim() { SIM.start(); }
export function switchSource(src) {
  if (SRC === src) return;
  const old = SRC; SRC = src; DSP.srcAt = performance.now(); M.under0 = M.under; M.rateMeas = 0;
  if (old === SIM) SIM.stop(); if (src === SIM) SIM.start();
  DSP.postMessage({ type: 'reset', src: src.kind }); V.mid = null;
  emit('source'); changed(); if (PI && src === RTL) quietly(); else flush();
}

/* ---------- settings -> DSP ---------- */
export const dirty = { par: true, ui: true };
/* call after every change of S */
export function changed() { dirty.par = dirty.ui = true; saveState(); }
let lastFocus = 0;
export function flush() {
  dirty.par = false;
  S.oor = !SRC.inRange(S.f);
  if (!S.oor) ensureWindow(); else follow();
  DSP.postMessage({ type: 'params', p: dspParams() });
  if (SRC === SIM && Math.abs(S.f - lastFocus) > 500) { lastFocus = S.f; SIM.focus(S.f); }
  if (PI && SRC === RTL && !RTL.hold) share();
}

/* ---------- a dongle on another computer (js/source-pi.js): every device shares what the radio does ---------- */
let sent = '';
const radio = () => ({ f: S.f, mode: S.mode, width: bwHz(), shift: S.shift, sql: S.sql, sqlDb: S.sqlDb });
function share() { const r = radio(), k = JSON.stringify(r); if (k !== sent) { sent = k; RTL.push(r).catch(fail('set')); } }
/* another device or the command line changed something: take it over and send nothing back */
function followShared(st) {
  if (S.scan && st.f !== S.f) S.scan = 0;
  if (S.mode !== st.mode) { S.mode = st.mode; if (S.stepAuto) S.step = STEP_DEF[S.mode]; applyFilter(); }
  Object.assign(S, { f: st.f, shift: st.shift, sql: st.sql, sqlDb: st.sqlDb, rtlRate: st.rate, rtlGain: st.gain, rtlPpm: st.ppm, rtlDirect: st.direct, rtlBias: st.bias });
  setWidth(st.width); changed(); if (SRC === RTL) quietly();
}
function quietly() {
  V.span = spanNow(); const room = RTL.halfUsable() - V.span / 2;      // a view inside the window of the dongle, so that it can stay there
  V.mid = room > 0 ? clamp(S.f, RTL.center - room, RTL.center + room) : RTL.center;
  RTL.hold = true; flush(); RTL.hold = false; sent = JSON.stringify(radio());
}
export function dspParams() {
  return {
    f: S.f, mode: S.mode, lo: S.lo, hi: S.hi, pitch: S.pitch, agc: S.agc, rf: S.rf, sql: S.sql, sqlDb: S.sqlDb, vol: S.vol, mute: S.mute,
    nb: S.nb, nr: S.nr, nrLevel: S.nrLevel, notch: S.notch, notchHz: S.notchHz, bc: S.bc, deemph: S.deemph, stereo: S.stereo,
    scMid: V.mid, scSpan: V.span, avg: S.avg, audio: S.power, oor: S.oor, rtlGain: S.rtlGain, simDb: 0, dcBlock: true
  };
}

/* ---------- the view (what the spectrum shows) and the IQ window (what the source delivers) ---------- */
export const V = { mid: null, span: S.span };
/* the RTL-SDR rolls off at the edges of its window; the DSP leaves out the outer 8 % (js/dsp-worker.js, Scope.take) */
export const spanMax = () => SRC.rate * (SRC.kind === 'rtl' ? 0.92 : 1);
export const spanNow = () => clamp(S.span, SPAN_MIN, spanMax());
/* does the view fit in the window beside the offset of the RTL-SDR? Then it can move freely; if not, it shows the window */
const fits = src => spanNow() <= 2 * (src.halfUsable() - src.offset());
function follow() {
  V.span = spanNow(); const [a, b] = passband(), m = V.span * 0.04;
  if (V.mid == null || S.follow || a < V.mid - V.span / 2 + m && a < S.f || b > V.mid + V.span / 2 - m || S.f < V.mid - V.span / 2 + m) V.mid = S.f;
}
/* The tuned frequency must lie in the window together with the view and the filter. Inside the window the DSP shifts
 * digitally; only outside it is the source tuned again. RTL-SDR: the oscillator sits offset() beside the signal, so
 * that the spike in the middle stays out of the filter. */
export function windowFor(src) {
  const f = S.f, pb = passband(), free = fits(src) && V.mid != null;
  const lo = free ? Math.min(V.mid - V.span / 2, pb[0]) : pb[0], hi = free ? Math.max(V.mid + V.span / 2, pb[1]) : pb[1];
  const hu = src.halfUsable(), off = src.offset(), guard = off ? Math.max(4000, bwHz() / 2 + 2000) : 0;
  const ok = c => lo >= c - hu && hi <= c + hu && (!guard || Math.abs(f - c) >= guard) && src.inRange(c);
  const cur = src.pending != null ? src.pending : src.center;
  if (ok(cur)) return cur;
  const mid = (lo + hi) / 2;
  for (const c0 of [mid - off, mid + off, f - off, f + off, mid]) { const c = Math.round(c0 / 1000) * 1000; if (ok(c)) return c; }
  return Math.round((f - off) / 1000) * 1000;
}
function ensureWindow() {
  follow();
  const c = windowFor(SRC), cur = SRC.pending != null ? SRC.pending : SRC.center;
  if (c !== cur && SRC.inRange(c)) SRC.tune(c);
  if (!fits(SRC)) V.mid = SRC.pending != null ? SRC.pending : SRC.center;
}
/* zoom around frequency at (default: the tuned frequency); at stays in the same place */
export function setSpan(span, at) {
  const old = V.span, mid = V.mid != null && Math.abs(S.f - V.mid) <= old / 2 ? V.mid : S.f; S.span = clamp(Math.round(span), SPAN_MIN, 3.2e6); V.span = spanNow();
  const k = at == null ? S.f : at; V.mid = k + (mid - k) * V.span / old; keepInView(); changed();
}
export const zoom = (fac, at) => setSpan(spanNow() * fac, at);
/* move the view without tuning; the filter stays in sight */
export function panTo(mid) { if (S.follow || !fits(SRC)) return false; V.mid = mid; keepInView(); changed(); return true; }
function keepInView() {
  const [a, b] = passband(), lo = Math.min(a, S.f), hi = Math.max(b, S.f), h = V.span / 2 - V.span * 0.05;
  if (hi - lo > 2 * h) V.mid = S.f; else V.mid = clamp(V.mid, hi - h, lo + h);
}

/* ---------- tuning ---------- */
/* o.force: also when the dial is locked; o.scan: by the scanner */
export function setFreq(hz, o = {}) {
  if (S.lock && !o.force) { emit('toast', ['locked']); return false; }
  if (S.scan && !o.scan) S.scan = 0;
  const f = clamp(Math.round(hz), FMIN, FMAX);
  if (!o.scan && SRC && !SRC.inRange(f) && (SRC.inRange(S.f) || f !== S.f)) emit('out-of-range', f);
  S.f = f; changed(); return true;
}
export function setMode(m) {
  if (!MODES.includes(m)) return;
  S.mode = m; if (S.stepAuto) S.step = STEP_DEF[m];
  applyFilter(); changed();
}
export function setFil(k) { S.fil = clamp(k, 0, 2); applyFilter(); changed(); }
export function changeWidth(w) { setWidth(w); changed(); }
export function setStep(s) { S.step = s; S.stepAuto = false; changed(); }
export const snap = hz => Math.round(Math.round(hz / S.step) * S.step);
/* n steps up or down. From between two steps the first one goes to the nearest, so that no channel is skipped; steps
 * below 1 kHz keep the offset. */
export function tuneBy(n, step = S.step) {
  const x = S.f / step;
  setFreq(step >= 1000 ? ((n > 0 ? Math.floor(x + 1e-6) : Math.ceil(x - 1e-6)) + n) * step : S.f + n * step);
}
export function tuneTo(hz, mode, o) { if (mode) setMode(mode); return setFreq(hz, { force: true, ...o }); }
export const usualMode = hz => autoMode(hz / 1000);
/* "145.5" or "145,5" = MHz, "7135khz", "14074 usb"; without a unit up to 3000 = MHz, above = kHz */
export function parseFreq(str) {
  const m = /^([0-9]*\.?[0-9]+)\s*(khz|mhz|ghz|hz|k|m|g)?\s*(usb|lsb|cwr|cw-r|cw|am|wfm|nfm|fm)?$/.exec(String(str).trim().toLowerCase().replace(',', '.'));
  if (!m) return null;
  const v = parseFloat(m[1]), u = m[2] || (v <= 3000 ? 'm' : 'k'), hz = v * (u[0] === 'g' ? 1e9 : u[0] === 'm' ? 1e6 : u[0] === 'k' ? 1e3 : 1);
  if (hz < FMIN || hz > FMAX) return null;
  return { f: Math.round(hz), mode: m[3] ? m[3].replace('-', '').replace('nfm', 'fm') : null };
}
export function vfoToggle() {
  const cur = snapshot(), other = S.act === 'A' ? S.vfoB : S.vfoA;
  if (S.act === 'A') S.vfoA = cur; else S.vfoB = cur;
  S.act = S.act === 'A' ? 'B' : 'A'; if (other) restore(other); if (S.stepAuto) S.step = STEP_DEF[S.mode]; S.scan = 0; changed();
}
export function vfoCopy() { S.vfoA = snapshot(); S.vfoB = snapshot(); changed(); }

/* ---------- automatic filter width: the DSP worker measures how wide the signal is ---------- */
export const AF = { id: 0, req: null, timer: 0, set: null };      // set: the last automatic width and the one it replaced
const band = () => ({ lo: S.lo, hi: S.hi, cwW: S.cwW, shift: S.shift });
/* the width from before the automatic one, or the current one when it was changed by hand since */
export const manualBand = () => { const a = AF.set; return a && a.mode === S.mode && a.now.lo === S.lo && a.now.hi === S.hi ? a.old : band(); };
/* done(result): 'range', 'none', 'failed' or 'ok'; judge: used by the scanner, see scanner.js */
export function autoFilter({ done = () => {}, judge = null, tries = 3 } = {}) {
  if (AF.req && AF.req.f === S.f && AF.req.mode === S.mode) return;
  if (S.oor) { done('range'); return; }
  if (dirty.par) flush();
  const m = S.mode, id = ++AF.id; AF.req = { id, f: S.f, mode: m, tries: tries - 1, done, judge };
  DSP.postMessage({ type: 'fit', id, kind: isCW() ? 'cw' : m === 'usb' || m === 'lsb' ? 'ssb' : m, f: S.f + (m === 'cw' ? S.shift : m === 'cwr' ? -S.shift : 0), side: m === 'usb' ? 1 : m === 'lsb' ? -1 : 0 });
  clearTimeout(AF.timer); AF.timer = setTimeout(() => { const r = AF.req; AF.req = null; dirty.ui = true; if (r) r.done('failed'); }, 4000);
}
function onFit(m) {
  const r = AF.req; if (!r || m.id !== r.id) return;
  AF.req = null; clearTimeout(AF.timer); dirty.ui = true;
  if (r.f !== S.f || r.mode !== S.mode) return;      // tuned away meanwhile
  if (r.judge && r.judge(m)) return;
  if (!m.ok) { if (!r.judge && r.tries) autoFilter({ done: r.done, tries: r.tries }); else r.done('none'); return; }      // a pause in speech: listen a little longer
  const old = manualBand(), fit = (v, step, a, b) => clamp(Math.round(v / step) * step, a, b);
  // the filter is symmetrical: take the wider side, unless it is so much wider that it must be a neighbouring signal
  const edge = Math.min(Math.max(m.lo, m.hi), 1.5 * Math.min(m.lo, m.hi));
  switch (S.mode) {
    case 'wfm': S.hi = fit(edge, 1000, 60000, 110000); break;
    case 'fm': S.hi = fit(edge, 100, 3500, 8000); break;
    case 'am': S.hi = fit(edge, 100, 2000, 6000); break;
    case 'cw': case 'cwr': setWidth(fit(2.4 * Math.max(m.lo, m.hi), 10, 150, 800)); break;
    default: S.hi = S.lo + fit((S.mode === 'usb' ? m.hi : m.lo) - S.lo, 50, 1500, 3400);
  }
  AF.set = { old, now: band(), mode: S.mode }; changed(); r.done('ok', m);
}

/* ---------- messages from the DSP worker ---------- */
function onDsp(m) {
  switch (m.type) {
    case 'boot': DSP.booted = true; DSP.pong = performance.now(); break;
    case 'pong': DSP.pong = performance.now(); break;
    case 'fit': onFit(m); break;
    case 'meter':
      M.raw = m.dbm; M.snr = m.snr; M.noise = m.noise; M.sqlOpen = m.sql; M.ovf = m.ovf; M.rateMeas = m.rateMeas; M.fill = m.fill; M.at = performance.now();
      if (m.under !== M.under) { if (m.under > M.under && S.power) M.lateAt = performance.now(); M.under = m.under; }
      emit('meter', m); break;
    case 'spec': M.specs++; emit('spec', m); break;
    case 'wide': emit('wide', m); break;
    case 'error': console.error('DSP:', m.msg); emit('dsp-error', m.msg); break;
  }
}

/* ---------- settings of the sources ---------- */
export function simSetRate(r) { S.simRate = r; SIM.setRate(r); DSP.postMessage({ type: 'reset' }); V.mid = null; emit('window'); changed(); }
const fail = what => e => { console.error(what, e); emit('toast', ['settingFailed', { what, msg: e.message }]); };
export async function rtlSetRate(r) {
  S.rtlRate = r;
  if (SRC !== RTL) { RTL.rate = r; changed(); return; }
  try { S.rtlRate = r; await RTL.setRate(r); DSP.postMessage({ type: 'reset' }); V.mid = null; emit('window'); changed(); } catch (e) { fail('setSampleRate')(e); }
}
export function rtlSetGain(g) { S.rtlGain = g; changed(); if (SRC === RTL) RTL.setGain(g).catch(fail('setGain')); else RTL.gain = g; }
let ppmT = 0;
export function rtlSetPpm(v) {
  S.rtlPpm = clamp(Math.round(v) || 0, -150, 150); RTL.ppm = S.rtlPpm; changed();
  clearTimeout(ppmT); ppmT = setTimeout(() => { if (SRC === RTL) RTL.setPpm(S.rtlPpm).catch(fail('setFrequencyCorrection')); }, 250);
}
export function rtlSetBias(v) { S.rtlBias = !!v; dirty.ui = true; if (SRC === RTL) RTL.setBiasTee(S.rtlBias).catch(fail('biasTee')); else RTL.biasTee = S.rtlBias; }
export function rtlSetDirect(v) { S.rtlDirect = !!v; changed(); if (SRC === RTL) RTL.setDirect(S.rtlDirect).then(changed, fail('directSampling')); else RTL.direct = S.rtlDirect; }
export function rtlSetOffset(v) { S.rtlOffset = !!v; RTL.offsetTune = S.rtlOffset; changed(); }
export function rtlSetInflight(n) { S.rtlInflight = n; RTL.setInflight(n); changed(); }
