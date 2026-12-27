/* main.js - starts everything: the shell (top bar, bands, side panels, status), the keyboard and the drawing loop. */
/* global PI */
import { S, DEF, loadState, saveNow } from './state.js';
import { CAN } from './capabilities.js';
import { LOG } from './log.js';
import * as R from './receiver.js';
import { M, V, DSP, SIM, RTL, SRC, on, emit, dirty, changed, flush, initReceiver, startSim, setFreq, setMode, tuneBy, tuneTo, zoom, vfoToggle, changeWidth } from './receiver.js';
import { A, audioStart, audioStop, soundProblem, soundFix, soundLevel } from './audio.js';
import { USB, connect, initUsb, unsupported } from './usb.js';
import { $, h, svg, bind, refresh, button, choice, slider, setText, toast } from './ui.js';
import { freqDisplay, freqDialog, sMeter } from './dial.js';
import { SC, scopeInit, scopeDraw, view3d, replayAt, replayAgo, replayRange } from './scope.js';
import { deck, PANELS, rangeText, errorBox } from './panels.js';
import { SCN, AS, scanTick, scanKey, scanStop, scanBand, scanNext } from './scanner.js';
import { BANDS } from './bands.js';
import { bwHz } from './state.js';
import { report } from './diagnose.js';
import { t, td, lang, num, fmtShort, fmtRate, fmtHz } from './i18n.js';

/* ---------- icons: drawn here, 24 x 24 ---------- */
const ICON = {
  receiver: 'M3 17h18M5 17V9M9 17V5M13 17v-6M17 17V8', usb: 'M12 3v14M12 17l-5-4V9M12 14l5-3V8M10 5l2-2 2 2M12 21a2 2 0 100-4 2 2 0 000 4', star: 'M12 4l2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', bands: 'M4 5h16M4 5v4M9 5v4M14 5v4M20 5v4M4 14h6v5H4zM12 14h8v5h-8z', scan: 'M11 18a7 7 0 100-14 7 7 0 000 14M16 16l5 5M8 11h6',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12M12 15a3 3 0 100-6 3 3 0 000 6', rds: 'M4 5h16v14H4zM7 9h10M7 13h6M7 16h8', text: 'M4 6h16M4 10h10M4 14h16M4 18h8', wave: 'M2 12h3l2-6 3 12 3-9 2 5 2-2h5',
  sat: 'M9 9l6 6M7 11l-4-4 3-3 4 4zM17 21l-4-4 4-4 4 4zM4 15a6 6 0 005 5', sun: 'M12 16a4 4 0 100-8 4 4 0 000 8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2', info: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 11v5M12 8h.01', cli: 'M3 5h18v14H3zM6 9l3 3-3 3M11 15h5', deck: 'M5 4v16M12 4v16M19 4v16M3 9h4M10 15h4M17 7h4', more: 'M5 12h.01M12 12h.01M19 12h.01', power: 'M12 3v8M7 6a8 8 0 1010 0'
};
const icon = n => svg('svg', { viewBox: '0 0 24 24', class: 'ico', 'aria-hidden': 'true' }, svg('path', { d: ICON[n], fill: 'none', stroke: 'currentColor', 'stroke-width': n === 'more' ? 3 : 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

/* ---------- side panels ---------- */
/* S.panel: the open panel, or 'receiver' for none, or 'deck' (receiver controls, on a phone) */
const made = {}; let left, phone, narrow;
export function show(id, keep) {
  if (!keep && id === S.panel && id !== 'receiver') id = 'receiver';
  if (id !== 'receiver' && id !== 'deck' && id !== 'more' && !PANELS[id]) id = 'receiver';
  S.panel = id; const p = PANELS[id];
  if (p && !made[id]) { const el = h('div.panel', { id: 'panel-' + id, 'data-panel': id }, h('header.phead', h('h2', t('p_' + id)), h('button.btn.sq', { type: 'button', 'data-ctl': 'panelClose', 'aria-label': t('close'), title: t('close'), onclick: () => show('receiver') }, '×')), h('div.pbody', p[1]())); made[id] = el; left.append(el); }
  for (const [k, el] of Object.entries(made)) el.hidden = k !== id;
  document.body.dataset.panel = id; left.hidden = !p && id !== 'more'; made.more.hidden = id !== 'more'; document.body.classList.toggle('wide', !!(p && p[2])); changed(); if (made[id] && status) refresh();      // fill it now, not at the next picture
}

/* ---------- the shell ---------- */
let freqDlg, helpDlg, usbDlg, meter, deckEl, status;
function build() {
  const power = h('button.btn.power', { type: 'button', 'data-ctl': 'power', title: t('power') + ' (O)', 'aria-label': t('power'), onclick: powerKey }, icon('power')); bind(() => { power.classList.toggle('on', S.power); power.setAttribute('aria-pressed', S.power); });
  const pill = h('button.pill', { type: 'button', 'data-ctl': 'sourcePill', title: t('sourceHelp'), onclick: () => show('rtl', true) }, h('i'), h('span')), con = button('connectTop', t('connectShort'), () => connect(), { cls: '.primary.con' });
  bind(() => { const rtl = SRC === RTL, s = USB.busy ? 'busy' : rtl ? 'rtl' : 'sim'; pill.dataset.state = s; setText(pill.children[1], t('pill_' + s, { tuner: RTL.tunerName.split(' ')[0] })); con.hidden = rtl; con.disabled = USB.busy; });
  meter = sMeter();
  const mute = button('mute', t('mute'), () => { S.mute = !S.mute; changed(); }, { on: () => S.mute, title: t('mute') + ' (M)' });
  $('#top').append(h('div.brand', { 'aria-hidden': 'true' }, h('b', 'SDR'), h('span', 'Advanced')), power, freqDisplay(), meter, h('div.vol', slider('volumeTop', t('volume'), { min: -40, max: 6, get: () => S.vol, set: v => { S.vol = v; changed(); }, fmt: v => v <= -40 ? t('off') : v + ' dB' }), mute), h('div.src', pill, con));

  const bar = h('div.blist'), grp = choice('bandGroup', t('bands'), [['bc', t('bg_bc')], ['ham', t('bg_ham')], ['svc', t('bg_svc')]], () => S.bandGroup, v => { S.bandGroup = v; drawBands(); changed(); });
  const drawBands = () => { bar.replaceChildren(...BANDS.filter(b => b.t === S.bandGroup).map(b => { const el = h('button.btn', { type: 'button', 'data-ctl': 'band', title: fmtShort(b.a * 1000) + ' – ' + fmtShort(b.b * 1000), onclick: () => tuneTo(b.f * 1000, b.m) }, td(b.n)); el.b = b; return el; })); dirty.ui = true; };
  bind(() => { const k = S.f / 1000; for (const el of bar.children) { el.classList.toggle('on', k >= el.b.a && k <= el.b.b); el.classList.toggle('oor', !SRC.inRange(el.b.f * 1000)); } });
  drawBands(); $('#bands').append(grp, bar);

  const tab = (id, ic) => { const b = h('button.rbtn', { type: 'button', 'data-panel-btn': id, title: t('p_' + id), onclick: () => show(id) }, icon(ic), h('span', t('ps_' + id))); bind(() => { const v = S.panel === id; b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); }); return b; };
  const ids = Object.keys(PANELS); $('#rail').append(...ids.map(id => tab(id, PANELS[id][0])));
  $('#tabs').append(tab('receiver', 'receiver'), tab('deck', 'deck'), tab('library', 'list'), tab('rtl', 'usb'), tab('more', 'more'));
  left = $('#left'); made.more = h('div.panel', { hidden: true }, h('header.phead', h('h2', t('p_more'))), h('div.pbody.grid', ids.filter(i => i !== 'library' && i !== 'rtl').map(id => tab(id, PANELS[id][0])))); left.append(made.more);
  $('#right').append(deckEl = deck());

  // below the picture: playing back and the picture itself
  const live = button('live', t('live'), () => { replayAt(0); dirty.ui = true; }, { on: () => SC.replay == null, title: t('liveHelp') }), back = h('input', { type: 'range', min: -60, max: 0, step: 0.1, 'data-ctl': 'replay', 'aria-label': t('replay'), title: t('replayHelp'), oninput: () => { replayAt(-back.value); dirty.ui = true; } }), ago = h('output', { 'data-out': 'replay' });
  back.draw = () => { const r = replayRange(), a = replayAgo(); back.min = -Math.max(1, r).toFixed(1); if (document.activeElement !== back || SC.replay != null) back.value = -a; else back.value = 0; old.hidden = SC.replay == null; if (!old.hidden) setText(old.firstChild, t('replayNow', { s: num(a, 1) })); setText(ago, SC.replay == null ? t('replayRoom', { s: Math.round(r) }) : t('replayNow', { s: num(a, 1) })); };
  replayDraw = back.draw;
  $('#replay').append(live, ...[3, 10, 30].map(s => button('back' + s, '−' + s + ' s', () => { replayAt(replayAgo() + s); dirty.ui = true; }, { title: t('backHelp', { s }) })), back, ago, h('span.sep'),
    button('zoomOutBar', '−', () => zoom(2), { title: t('zoomOut'), cls: '.sq' }), h('output.span'), button('zoomInBar', '+', () => zoom(0.5), { title: t('zoomIn'), cls: '.sq' }), button('threeBar', '3D', () => { if (!view3d(!S.view3d)) toast(t('no3d')); }, { on: () => S.view3d, off: () => !CAN.webgl2, title: CAN.webgl2 ? t('view3d') : t('no3d') }));
  const sp = $('#replay').querySelector('.span'); bind(() => setText(sp, fmtHz(Math.round(V.span))));
  status = $('#status'); for (const k of ['src', 'rate', 'bw', 'buf', 'msg']) status.append(status[k] = h('span', { 'data-out': 'st_' + k }));

  const bars = $('#bars'), scan = h('div.bar', { hidden: true }, h('span'), button('barScanNext', t('scanNext'), () => scanKey()), button('barScanStop', t('stop'), scanStop, { cls: '.primary' }));
  const lost = h('div.bar.bad', { hidden: true, role: 'alert' }, h('span'), button('barReconnect', '', () => import('./usb.js').then(m => m.reconnect()), { cls: '.primary' }), button('barLostClose', t('close'), () => { USB.lost = null; dirty.ui = true; }));
  const snd = h('div.bar', { hidden: true, role: 'alert', 'data-out': 'soundBar' }, h('span'), button('barSound', '', () => { const p = soundProblem(); if (p) soundFix(p.id); }, { cls: '.primary' })), oor = h('div.bar.bad', { hidden: true, role: 'alert', 'data-out': 'oor' }, h('span'));
  const old = h('div.bar', { hidden: true, 'data-out': 'replayBar' }, h('span'), button('barLive', t('live'), () => { replayAt(0); dirty.ui = true; }, { cls: '.primary' }));
  bars.append(lost, oor, scan, old, snd);
  bind(() => {
    scan.hidden = !S.scan || S.panel === 'scanner'; if (!scan.hidden) setText(scan.firstChild, AS.on ? t(AS.wait ? 'autoWait' : 'autoOn', { n: AS.n }) : performance.now() < SCN.hold ? t('scanOn', { f: fmtShort(S.f) }) : t('scanning'));
    lost.hidden = !USB.lost; if (USB.lost) { setText(lost.firstChild, USB.lost.text); setText(lost.children[1].firstChild, t(USB.lost.take ? 'useHere' : 'reconnect')); }
    oor.hidden = !S.oor; if (S.oor) setText(oor.firstChild, t('oor', { f: fmtShort(S.f), r: rangeText() }) + (S.f < 28.8e6 && !RTL.v4 && !RTL.direct ? ' ' + t('oorDirect') : ''));
  });
  let badId = '', badAt = 0;
  setInterval(() => { soundLevel(); const p = soundProblem(), id = p ? p.id : '', now = performance.now(); if (id !== badId) { badId = id; badAt = now; } const sh = !!(p && p.bar && now - badAt > 1200) && S.panel !== 'info'; if (snd.hidden === sh) snd.hidden = !sh; if (sh) { setText(snd.firstChild, p.text); snd.children[1].hidden = !p.fix; setText(snd.children[1].firstChild, p.fix); } document.body.dataset.sound = id || 'ok'; }, 200);

  document.body.append(freqDlg = freqDialog(), usbDlg = h('dialog.usb', { 'aria-label': t('p_rtl') }), helpDlg = help());
  usbDlg.addEventListener('close', () => { USB.error = null; dirty.ui = true; });
}
let replayDraw = () => {};
function help() {
  const d = h('dialog', { 'aria-label': t('keys') }, h('h2', t('keys')), h('dl.keys', KEYS.flatMap(([k, , s]) => [h('dt', h('kbd', k)), h('dd', t(s))])), h('div.acts', h('button.btn.primary', { type: 'button', onclick: () => d.close() }, t('close')))); return d;
}
/* inside a click or key: sound on or off; with the RTL-SDR as chosen source also connect */
function powerKey() { if (S.power) { audioStop(); return; } audioStart(); if (S.srcPref === 'rtl' && SRC !== RTL && !USB.busy && !unsupported()) connect(); }

/* ---------- keyboard ---------- */
const width = k => changeWidth(bwHz() * k);
/* [key on the help screen, keys, text, action] */
const KEYS = [
  ['← →', ['ArrowLeft', 'ArrowRight'], 'k_tune', e => tuneBy(e.key === 'ArrowRight' ? 1 : -1)], ['↓ ↑', ['ArrowDown', 'ArrowUp'], 'k_tune10', e => tuneBy(e.key === 'ArrowUp' ? 10 : -10)],
  ['F', ['f'], 'k_freq', () => freqDlg.ask()], ['1 – 7', ['1', '2', '3', '4', '5', '6', '7'], 'k_mode', e => setMode(['lsb', 'usb', 'cw', 'cwr', 'am', 'fm', 'wfm'][e.key - 1])], ['[ ]', ['[', ']'], 'k_width', e => width(e.key === ']' ? 1.1 : 1 / 1.1)],
  ['+ −', ['+', '=', '-'], 'k_zoom', e => zoom(e.key === '-' ? 2 : 0.5)], ['O', ['o'], 'k_power', powerKey], ['M', ['m'], 'k_mute', () => { S.mute = !S.mute; changed(); }], ['S', ['s'], 'k_sql', () => { S.sql = !S.sql; changed(); }],
  [', .', [',', '.'], 'k_vol', e => { S.vol = Math.max(-40, Math.min(6, S.vol + (e.key === '.' ? 1 : -1))); changed(); }], ['V', ['v'], 'k_vfo', vfoToggle], ['L', ['l'], 'k_lock', () => { S.lock = !S.lock; changed(); }], ['C', ['c'], 'k_scan', scanKey],
  ['D', ['d'], 'k_3d', () => { if (!view3d(!S.view3d)) toast(t('no3d')); }], ['R', ['r'], 'k_replay', () => { replayAt(SC.replay == null ? 3 : 0); dirty.ui = true; }], ['Esc', ['Escape'], 'k_esc', () => { if (S.scan) scanStop(); else if (SC.replay != null) replayAt(0); else if (S.panel !== 'receiver') show('receiver'); dirty.ui = true; }], ['?', ['?'], 'k_help', () => helpDlg.showModal()]
];
function onKey(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  const el = e.target.closest && e.target.closest('dialog:not([open])') ? document.body : e.target /* a window that just closed keeps the focus until the next picture */, k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (el.matches && (el.matches('input:not([type=range]):not([type=checkbox]), textarea, select') || (el.matches('input[type=range]') && /^(Arrow|Page|Home|End)/.test(k)))) return;
  const x = KEYS.find(x => x[1].includes(k)); if (!x) return; e.preventDefault(); x[3](e);
}

/* ---------- drawing ---------- */
let lastStatus = 0; export const FPS = { n: 0, t: 0, now: 0, long: 0 }; let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  if (lastTs && ts - lastTs > 100) FPS.long++; lastTs = ts;
  FPS.n++; if (ts - FPS.t >= 1000) { FPS.now = Math.round(FPS.n * 1000 / (ts - FPS.t)); FPS.n = 0; FPS.t = ts; }
  scanTick(ts); if (dirty.par) { flush(); SC.dirty = true; } if (dirty.ui) refresh();
  scopeDraw(); meter.draw(ts);
  if (ts - lastStatus > 200) {
    lastStatus = ts; deckEl.draw(); replayDraw(); if (S.scan || SCN.prio) dirty.ui = true;
    const st = status, rtl = SRC === RTL; setText(st.src, rtl ? RTL.tunerName : t('simulatedSignals')); setText(st.rate, fmtRate(SRC.rate)); setText(st.bw, t('mode_' + S.mode) + ' ' + fmtHz(bwHz())); setText(st.buf, S.power && A.ctx ? t('buffer', { ms: Math.round(M.fill * 1000), n: M.under }) : t('soundOff')); setText(st.msg, ts - M.lateAt < 3000 ? t('late') : FPS.now + ' fps');
  }
}

/* ---------- start ---------- */
function start() {
  document.title = t('title'); document.documentElement.lang = lang; loadState();
  narrow = matchMedia('(max-width: 1099px)'); phone = matchMedia('(max-width: 767px)');
  initReceiver(); build(); scopeInit($('#scope'));
  if (S.view3d && !view3d(true)) S.view3d = false; if (!S.auto) { SC.floor = S.dbMin; SC.top = S.dbMax; }
  show(narrow.matches || S.panel === 'deck' || S.panel === 'more' ? 'receiver' : S.panel, true);
  phone.addEventListener('change', () => { if (S.panel === 'deck' || S.panel === 'more') show('receiver', true); });
  on('toast', ([k, v]) => toast(t('toast_' + k, v))); on('out-of-range', f => toast(t('oor', { f: fmtShort(f), r: rangeText() }), 6000)); on('enter-freq', s => freqDlg.ask(s)); on('show', id => { if (narrow.matches || PANELS[S.panel]?.[2]) show(id, true); });
  on('usb-error', i => { if (S.panel === 'rtl') return; const box = errorBox(i); box.at(-1).addEventListener('click', () => usbDlg.close()); usbDlg.replaceChildren(...box); if (!usbDlg.open) usbDlg.showModal(); });
  on('dsp-dead', () => toast(t('snd_dsp'), 10000)); on('dsp-error', m => toast(t('toast_dspError', { msg: m })));
  window.addEventListener('keydown', onKey); window.addEventListener('pagehide', saveNow);
  if (PI) RTL.on('act', a => { if (a === 'scan') scanBand(); else if (a === 'next') scanNext(); else if (a === 'stop' && S.scan) scanStop(); });
  else if (S.srcPref !== 'rtl') toast(CAN.webusb ? t('welcome') : t('welcomeNoUsb'), 7000);
  startSim(); initUsb(); requestAnimationFrame(frame); $('#boot').hidden = true;
  /* for the checks and for finding problems in the console of the browser */
  window.sdr = { S, DEF, M, V, DSP, A, SC, USB, SCN, AS, FPS, CAN, LOG, R, get SRC() { return SRC; }, SIM, RTL, show, report, emit, setFreq };
  window.sdrStarted = true; LOG.add('app', 'started');
}
if (!window.bootRefused) try { start(); } catch (e) { console.error(e); window.bootFailed(e); }
