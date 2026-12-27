/* usb.js - connecting to the RTL-SDR: permission, one tab at a time, reconnecting after a hiccup, and what to do when it
 * fails. From SOURCE (v3/js/app.js "connect flow" and the end of v3/js/source-rtl.js); the texts are in text/<lang>.js. */
/* global RtlSource, RTL_FILTERS, RTL_RATE_SAFE, withTimeout, PI, PI_DEV */
import { S, saveState } from './state.js';
import { M, DSP, SIM, RTL, SRC, switchSource, windowFor, rtlSetRate, dirty, emit } from './receiver.js';
import { audioStart } from './audio.js';
import { LOG } from './log.js';
import { t, has, steps as stepText, fmtRate } from './i18n.js';

/* what the connection card shows. error: { kind, title, text, steps, cmd, url }; lost: { text, take } */
export const USB = { busy: false, status: '', error: null, lost: null, last: '' };
const show = () => { dirty.ui = true; emit('usb'); };
const status = s => { USB.status = s || ''; show(); };
export const isRtl = d => !!d && RTL_FILTERS.some(f => f.vendorId === d.vendorId && f.productId === d.productId);
export const unsupported = () => PI ? '' : RtlSource.unsupportedReason();
/* the dongles this page may use; on a page of a Raspberry Pi that is the one over there */
const devices = () => PI ? Promise.resolve([PI_DEV]) : withTimeout(navigator.usb.getDevices(), 3000, 'getDevices');

/* ---------- explanations ---------- */
/* the system (not the browser): only used to choose the steps that belong to it */
function platform() {
  const ua = navigator.userAgent || '', p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  if (/Android/i.test(ua)) return 'android';
  if (/Win/i.test(p) || /Windows/i.test(ua)) return 'windows';
  if (/CrOS/i.test(ua)) return 'chromeos';
  if (/Linux/i.test(p) || /Linux/i.test(ua)) return 'linux';
  return /Mac/i.test(p) ? 'mac' : 'other';
}
const START = { cmd: 'python3 app/tools/sdr-server.py --open', url: 'http://localhost:8765/index.html' };
export function unsupportedInfo(why) { return { kind: why, title: t('usb_' + why), text: t('usb_' + why + '_text'), steps: [], ...(why === 'file' || why === 'insecure' ? START : {}) }; }
/* -> { kind, title, text, steps } or null when the user cancelled */
export function explain(e, stage) {
  const name = e && e.name || '', msg = String(e && (e.message || e) || ''), cause = e && e.cause, cmsg = String(cause && (cause.message || cause) || ''), all = msg + ' ' + cmsg, plat = platform(), steps = [];
  if (e && e.pi) return { kind: 'pi-' + e.pi, title: t('pi_' + e.pi), text: t('piText_' + e.pi, { msg }), steps };
  if (name === 'NotFoundError' && stage === 'request') return null;
  if (name === 'SecurityError' && /permissions policy|disallowed/i.test(all)) return unsupportedInfo('policy');
  if (e && e.type === 2 /* UnsupportedDevice */ || /unsupported tuner/i.test(all)) return { kind: 'tuner', title: t('usb_tuner'), text: t('usb_tuner_text'), steps };
  if (name === 'TimeoutError') steps.push(t('usb_step_timeout', { msg }));
  const denied = /access denied|unable to claim|claim interface|another application|in use|busy/i.test(all) || ['SecurityError', 'NetworkError', 'InvalidStateError'].includes(name);
  if (denied || stage === 'open' || stage === 'claim') {
    const busy = /claim interface|another application|in use|busy/i.test(all);      // mostly: something else holds the dongle
    if (busy) steps.push(t('usb_step_close'), t('usb_step_again'));
    steps.push(...stepText('usb_' + plat)); if (!busy) steps.push(t('usb_step_close'));
    return { kind: busy ? 'busy' : 'access', title: t(busy ? 'usb_busy' : 'usb_access'), text: t('usb_access_text', { msg: (name || 'Error') + ': ' + (cmsg || msg) }), steps };
  }
  steps.push(...(plat === 'android' ? stepText('usb_android') : []), t('usb_step_replug'));
  return { kind: name === 'TimeoutError' ? 'timeout' : 'other', title: t(name === 'TimeoutError' ? 'usb_timeout' : 'usb_other'), text: (name ? name + ': ' : '') + (cmsg || msg), steps };
}
function failed(e, stage) {
  USB.busy = false; USB.status = '';
  const info = explain(e, stage);
  if (info) { USB.last = stage + ': ' + (e && e.message || e) + (e && e.cause ? ' (' + (e.cause.message || e.cause) + ')' : ''); console.error('RTL-SDR', USB.last); USB.error = info; emit('usb-error', info); }
  show();
}

/* ---------- connect ---------- */
/* call this inside a click or key handler: requestDevice needs one */
export function connect() {
  const why = unsupported();
  if (why) { USB.error = unsupportedInfo(why); emit('usb-error', USB.error); show(); return; }
  if (USB.busy || SRC === RTL) return;
  if (!S.power) audioStart();
  USB.error = null; let p;
  if (PI) { open(PI_DEV); return; }
  try { p = navigator.usb.requestDevice({ filters: RTL_FILTERS }); } catch (e) { failed(e, 'request'); return; }
  USB.busy = true; status(t('usbChoose'));
  p.then(d => { USB.busy = false; return open(d); }, e => failed(e, 'request'));
}
/* one tab at a time can use the dongle. A click takes it from the other tab ('take'); a tab that connects by itself first
 * asks ('who') and leaves it where it is in use ('mine') */
const TABS = PI || typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('sdr-advanced-usb');
let onMine = null, opening = false, takeAsked = false;
if (TABS) TABS.onmessage = e => {
  if (e.data === 'take') { if (SRC === RTL) RTL.lost('taken'); else if (opening) takeAsked = true; }
  else if (e.data === 'who' && (SRC === RTL || opening)) TABS.postMessage('mine');
  else if (e.data === 'mine' && onMine) onMine();
};
const usedElsewhere = () => !TABS ? Promise.resolve(false) : new Promise(res => {
  const end = v => { clearTimeout(timer); onMine = null; res(v); }, timer = setTimeout(end, 400, false);
  onMine = () => end(true); TABS.postMessage('who');
});
/* n: tries; had: this tab was the last to use the dongle; want: connect as soon as the tab is visible */
export const REC = { n: 0, timer: 0, okAt: -Infinity, had: false, want: false, keep: () => false };
const REC_WAIT = [1500, 5000, 15000, 60000];

export async function open(dev, auto, quiet) {
  if (USB.busy || SRC === RTL) return false;
  USB.busy = true; show();
  const elsewhere = () => { USB.busy = opening = REC.want = REC.had = false; LOG.add('usb', 'in use in another tab'); USB.lost = { text: t('usbElsewhere'), take: true }; status(''); return false; };
  if (auto && await usedElsewhere()) return elsewhere();
  opening = true; takeAsked = false; if (TABS) TABS.postMessage('take');
  status(t(auto ? 'usbReconnecting' : 'usbConnecting'));
  if (PI) RTL.offsetTune = S.rtlOffset;
  else Object.assign(RTL, { rate: S.rtlRate, gain: S.rtlGain, ppm: S.rtlPpm, biasTee: S.rtlBias, direct: S.rtlDirect, offsetTune: S.rtlOffset, inflight: S.rtlInflight });
  if (!PI) RTL.want = RTL.inRange(S.f) ? windowFor(RTL) : null;
  try { await RTL.open(dev); }
  catch (e) {
    if (takeAsked) return elsewhere();
    opening = false;
    if (quiet) { USB.busy = false; USB.last = (e.stage || 'open') + ': ' + e.message; console.warn('RTL-SDR: connecting failed, trying again', USB.last); status(''); } else failed(e, e.stage || 'open');
    return false;
  }
  USB.busy = opening = false; REC.had = true; REC.want = false; REC.okAt = performance.now(); S.rtlRate = RTL.rate;
  LOG.add('usb', 'connected: ' + RTL.tunerName + ', ' + RTL.rate + ' S/s, ' + RTL.mode);      // never the serial number
  USB.error = USB.lost = null; USB.status = '';
  switchSource(RTL); S.srcPref = 'rtl'; saveState();
  if (takeAsked) { RTL.lost('taken'); return false; }
  // connected without a click: browsers allow sound only after one, so the first click anywhere starts it
  if (auto && !S.power) window.addEventListener('click', () => { if (!S.power && SRC === RTL) audioStart(); }, { once: true });
  emit('toast', ['usbConnected', { tuner: RTL.tunerName, rate: fmtRate(RTL.rate) }]);
  if (!RTL.inRange(S.f)) emit('out-of-range', S.f);
  show(); return true;
}
export function useSim() {
  REC.had = REC.want = false; clearTimeout(REC.timer); REC.timer = 0; S.srcPref = 'sim'; USB.lost = null;
  if (SRC === RTL || RTL.state !== 'idle') RTL.close().catch(e => console.warn('close', e));
  switchSource(SIM); saveState(); show();
}
/* after a lost connection: the device that was allowed before, or else ask again */
export async function reconnect() {
  if (unsupported()) { connect(); return; }
  if (!S.power) audioStart();
  try { const d = (await devices()).find(isRtl); if (d) { await open(d); return; } } catch (e) { console.warn('getDevices', e); }
  connect();
}
/* a USB hiccup (not a pulled plug): connect again by itself, with longer pauses; after the last try the button remains */
export function autoReconnect() {
  if (REC.timer || USB.busy || SRC === RTL) return;
  const keep = PI || REC.keep(); if (REC.n >= REC_WAIT.length && !keep) return;
  const last = REC.n >= REC_WAIT.length - 1, wait = REC_WAIT[Math.min(REC.n, PI ? 1 : REC_WAIT.length - 1)]; REC.n++;
  REC.timer = setTimeout(async () => {
    REC.timer = 0; let again = false;
    try {
      if (SRC !== SIM || S.srcPref !== 'rtl' || USB.busy) return;
      const d = (await devices()).find(isRtl);
      if (!d) return;      // unplugged: the 'connect' event takes over
      again = !await open(d, true, !last || keep) && (REC.had || PI);
    } catch (e) { console.warn('auto reconnect', e); again = true; }
    if (again) autoReconnect();
  }, wait);
}

export function initUsb() {
  RTL.on('lost', reason => {
    if (SRC !== RTL) return;
    if (performance.now() - REC.okAt > 60000) REC.n = 0;      // it worked for a while: a new problem
    if (reason === 'taken') REC.had = false;
    switchSource(SIM);
    USB.last = 'lost: ' + reason; USB.lost = { text: t('usbLost', { why: t(has('usbLost_' + reason) ? 'usbLost_' + reason : 'usbLost_fail') }), take: reason === 'taken' };
    emit('usb-lost', reason); show();
    if (reason !== 'unplug' && reason !== 'taken') autoReconnect();
  });
  RTL.on('error', e => { USB.last = String(e && e.message || e); emit('toast', ['usbError', { msg: USB.last }]); });
  let warned = false, bad = 0, seen = 0;
  RTL.on('stats', s => {
    s.at = performance.now(); M.rtl = s;
    if (DSP.stale(1500)) { seen = s.dropped; bad = 0; dirty.ui = true; return; }      // not too slow but stopped: DSP.watch() repairs it
    const slow = s.rate < s.nominal * 0.93 || s.dropped > seen; seen = s.dropped; bad = slow ? bad + 1 : 0;
    if (bad >= 5 && RTL.rate > RTL_RATE_SAFE && !PI) { bad = 0; emit('toast', ['usbTooSlow', { from: fmtRate(RTL.rate), to: fmtRate(RTL_RATE_SAFE) }]); rtlSetRate(RTL_RATE_SAFE); return; }
    if (slow) { M.lateAt = performance.now(); if (!warned && bad >= 2) { warned = true; emit('toast', ['usbBehind', { got: fmtRate(s.rate), want: fmtRate(s.nominal) }]); } }
    dirty.ui = true;
  });
  if (unsupported()) return;
  if (PI) { if (S.srcPref !== 'sim') { S.srcPref = 'rtl'; open(PI_DEV, true).then(ok => { if (!ok) autoReconnect(); }); } return; }
  navigator.usb.addEventListener('connect', e => {
    if (!isRtl(e.device) || S.srcPref !== 'rtl' || SRC !== SIM) return;
    if (document.hidden && !REC.had) { REC.want = true; return; }      // the tab that used it goes on, also in the background
    setTimeout(async () => { if (!await open(e.device, true, REC.had) && REC.had) autoReconnect(); }, 400);
  });
  navigator.usb.addEventListener('disconnect', e => { if (RTL.dev && e.device === RTL.dev) RTL.lost('unplug'); });
  const auto = () => {      // an earlier visit used the dongle: connect without asking
    REC.want = false;
    devices().then(l => { const d = l.find(isRtl); if (d) open(d, true); else status(t('usbNotFound')); }).catch(e => console.warn('getDevices', e));
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && REC.want && S.srcPref === 'rtl' && SRC === SIM && !USB.busy) auto(); });
  if (S.srcPref === 'rtl') { if (document.hidden) REC.want = true; else auto(); }
}
