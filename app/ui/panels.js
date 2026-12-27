/* panels.js - the receiver controls (right) and the panels on the left. Each panel is made the first time it is opened. */
/* global RTL_RATES, RTL_GAINS, RTL_RATE_WARN, SIM_RATES, PI */
import { S, WIDTH, STEP_LIST, bwHz, isCW, cwUpdate } from './state.js';
import { M, V, SRC, RTL, on, emit, changed, dirty, setMode, setFil, changeWidth, setStep, tuneBy, tuneTo, vfoToggle, vfoCopy, autoFilter, AF, zoom, setSpan, spanMax,
  rtlSetRate, rtlSetGain, rtlSetPpm, rtlSetBias, rtlSetDirect, rtlSetOffset, rtlSetInflight, simSetRate } from './receiver.js';
import { h, bind, button, choice, slider, select, check, group, note, na, setText, toast } from './ui.js';
import { knob } from './dial.js';
import { A, soundProblem, soundFix, soundTest } from './audio.js';
import { USB, connect, reconnect, useSim, unsupported } from './usb.js';
import { SC, view3d } from './scope.js';
import { CAN } from './capabilities.js';
import { PALETTE_NAMES } from './palettes.js';
import { PRESETS } from './presets.js';
import { bandSegments, MARK_COL } from './bands.js';
import { memStore, memRecall, memStep, memRemove, memRename, recall } from './memories.js';
import { SCN, AS, scanBand, scanMem, scanNext, scanStop, prioToggle, autoToggle, scansClear } from './scanner.js';
import { report, copyReport } from './diagnose.js';
import { TEXT_MODES, WEAK_MODES, SATELLITES } from './catalog.js';
import { library } from './library.js';
import { cliPanel, logout } from './cli.js';
import { t, td, num, fmtShort, fmtHz, fmtRate } from './i18n.js';

const set = (k, v) => { S[k] = v; changed(); };
const bw = w => fmtHz(w);

/* ---------- receiver controls ---------- */
export function deck() {
  const af = h('canvas.af', { width: 512, height: 88, 'aria-hidden': 'true' });
  const width = slider('width', t('width'), { min: 0, max: 100, step: 0.5, get: () => { const [a, b] = WIDTH[S.mode]; return Math.round(200 * Math.log(bwHz() / a) / Math.log(b / a)) / 2; }, set: p => { const [a, b] = WIDTH[S.mode], w = a * Math.pow(b / a, p / 100), r = w > 20000 ? 1000 : w > 2000 ? 100 : 10; changeWidth(Math.round(w / r) * r); }, fmt: () => bw(bwHz()) });
  const el = h('div.deck',
    group(t('gTune'), h('div.tune', knob(), h('div.tside',
      select('step', t('step'), STEP_LIST.map(s => [s, fmtHz(s)]), () => S.step, setStep, { bare: true }),
      h('div.seg', button('stepDown', '−', () => tuneBy(-1), { title: t('stepDown') }), button('stepUp', '+', () => tuneBy(1), { title: t('stepUp') })),
      h('div.seg', button('vfo', 'VFO A', vfoToggle, { title: t('vfoHelp') }), button('vfoCopy', 'A=B', vfoCopy, { title: t('vfoCopy') })),
      button('lock', t('lock'), () => set('lock', !S.lock), { on: () => S.lock, title: t('lockHelp') })))),
    group(t('gMode'), choice('mode', t('gMode'), ['lsb', 'usb', 'cw', 'cwr', 'am', 'fm', 'wfm'].map(m => [m, t('mode_' + m), t('modeName_' + m)]), () => S.mode, setMode, '.wrap'),
      h('div.moremodes', h('span.tag', t('na')), ['SAM', 'DSB', 'ISB', 'DMR', 'DAB+', 'DRM'].map(m => h('button.btn', { type: 'button', disabled: true, 'data-na': m, title: m + ': ' + t('na') }, m)))),
    group(t('gFilter'), choice('fil', t('gFilter'), [0, 1, 2].map(i => [i, t('fil' + i)]), () => S.fil, setFil), width,
      button('autoWidth', t('autoWidth'), () => autoFilter({ done: r => { if (r !== 'ok') toast(t('autoWidth_' + r)); } }), { on: () => !!AF.req && !S.scan, title: t('autoWidthHelp') }),
      h('div.cw', slider('shift', t('cwShift'), { min: -500, max: 500, step: 10, get: () => S.shift, set: v => { S.shift = v; cwUpdate(); changed(); }, fmt: v => v + ' Hz' }),
        slider('pitch', t('cwPitch'), { min: 300, max: 900, step: 10, get: () => S.pitch, set: v => { S.pitch = v; if (isCW()) cwUpdate(); changed(); }, fmt: v => v + ' Hz' }))),
    group(t('gSound'), slider('volume', t('volume'), { min: -40, max: 6, get: () => S.vol, set: v => set('vol', v), fmt: v => v <= -40 ? t('off') : v + ' dB' }), af,
      check('squelch', t('squelch'), () => S.sql, v => set('sql', v)), slider('squelchLevel', t('squelchLevel'), { min: 0, max: 40, get: () => S.sqlDb, set: v => { S.sqlDb = v; S.sql = true; changed(); }, fmt: v => v + ' dB SNR' }),
      choice('stereo', t('output'), [['L', t('outL')], ['B', t('outB')], ['R', t('outR')]], () => S.stereo, v => set('stereo', v))),
    group(t('gGain'),
      h('div', { 'data-src': 'rtl' }, gain()),
      h('div', { 'data-src': 'sim' }, slider('rf', t('rfSim'), { min: 0, max: 100, get: () => Math.round(S.rf * 100), set: v => set('rf', v / 100), fmt: v => v + ' %' }), note(t('rfSimNote'))),
      h('div.lab', 'AGC'), choice('agc', 'AGC', [['F', t('agcF')], ['M', t('agcM')], ['S', t('agcS')], ['OFF', t('off')]], () => S.agc, v => set('agc', v))),
    group(t('gNoise'), check('nr', t('nr'), () => S.nr, v => set('nr', v)), slider('nrLevel', t('nrLevel'), { min: 0, max: 100, step: 5, get: () => Math.round(S.nrLevel * 100), set: v => { S.nrLevel = v / 100; S.nr = true; changed(); }, fmt: v => v + ' %' }),
      h('div.lab', t('nb')), choice('nb', t('nb'), [[0, t('off')], [1, '1'], [2, '2']], () => S.nb, v => set('nb', v)),
      check('autoNotch', t('autoNotch'), () => S.bc, v => set('bc', v)), check('notch', t('notch'), () => S.notch, v => set('notch', v)),
      slider('notchHz', t('notchHz'), { min: 100, max: 4000, step: 10, get: () => S.notchHz, set: v => { S.notchHz = v; S.notch = true; changed(); }, fmt: v => v + ' Hz' }),
      choice('deemph', t('deemph'), [[50, '50 µs'], [75, '75 µs']], () => S.deemph, v => set('deemph', v))),
    na(t('gMore'), ['NR2', 'NR AI', 'EQ', t('recAudio'), t('recIq')]));
  const v = el.querySelector('[data-ctl=vfo] span'), cw = el.querySelector('.cw');
  bind(() => { setText(v, 'VFO ' + S.act); cw.hidden = !isCW(); el.querySelectorAll('[data-src]').forEach(d => { d.hidden = d.dataset.src !== SRC.kind; }); });
  const g = af.getContext('2d');
  el.draw = () => {      // the spectrum of the sound, 0 - 5 kHz (15 kHz for broadcast FM)
    if (!af.offsetParent) return; g.fillStyle = '#0a0f18'; g.fillRect(0, 0, 512, 88);
    const top = S.mode === 'wfm' ? 15000 : 5000; g.fillStyle = '#7d8ea3'; g.font = '16px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('0', 4, 82); g.textAlign = 'right'; g.fillText(top / 1000 + ' kHz', 508, 82);
    if (!S.power || !A.an) return; A.an.getFloatFrequencyData(A.fbuf); const n = top / (A.ctx.sampleRate / 2) * A.fbuf.length; g.fillStyle = '#ffb84d';
    for (let i = 0; i < 128; i++) { let m = -200; for (let j = Math.floor(i / 128 * n); j <= (i + 1) / 128 * n; j++) m = Math.max(m, A.fbuf[j]); const p = Math.max(0, Math.min(1, (m + 100) / 80)) * 66; g.fillRect(i * 4, 68 - p, 3, p); }
  };
  return el;
}
function gain() {
  return slider('gain', t('gain'), { min: -1, max: RTL_GAINS.length - 1, get: () => S.rtlGain == null ? -1 : RTL_GAINS.indexOf(S.rtlGain), set: i => rtlSetGain(i < 0 ? null : RTL_GAINS[i]), fmt: i => i < 0 ? t('gainAuto') : num(RTL_GAINS[i], 1) + ' dB' });
}

/* ---------- RTL-SDR ---------- */
function rtlPanel() {
  const st = h('p.big', { 'data-out': 'usbState' }), stat = h('dl.stat'), err = h('div.error', { role: 'alert', 'data-out': 'usbError', hidden: true }), lost = h('div.warn', { hidden: true });
  const con = button('connect', t('connect'), () => connect(), { cls: '.primary' }), dis = button('disconnect', t('disconnect'), useSim);
  bind(() => {
    const rtl = SRC === RTL; setText(st, USB.busy ? USB.status || t('usbConnecting') : rtl ? t('usbOn', { tuner: RTL.tunerName }) : USB.status || t('usbOff')); con.hidden = rtl; dis.hidden = !rtl; con.disabled = USB.busy;
    err.hidden = !USB.error; if (USB.error && err.info !== USB.error) { err.info = USB.error; err.dataset.kind = USB.error.kind; err.replaceChildren(...errorBox(USB.error)); }
    lost.hidden = !USB.lost; if (USB.lost && lost.info !== USB.lost) { lost.info = USB.lost; lost.replaceChildren(h('p', USB.lost.text), button('reconnect', t(USB.lost.take ? 'useHere' : 'reconnect'), reconnect)); }
    const s = M.rtl, rows = rtl ? [[t('tuner'), RTL.tunerName], [t('range'), rangeText()], [t('rateMeasured'), fmtRate(s ? s.rate : 0)], [t('dropped'), String(s ? s.dropped : 0)], [t('stalls'), String(s ? s.stalls : 0)], [t('overload'), num(M.ovf * 100, 1) + ' %'], [t('usbMode'), t('usbMode_' + RTL.mode)]] : [];
    const k = JSON.stringify(rows); if (stat.k !== k) { stat.k = k; stat.replaceChildren(...rows.flatMap(([a, b]) => [h('dt', a), h('dd', b)])); }
  });
  const v4 = note(t('directV4')), hot = note('', '.warn');
  bind(() => { v4.hidden = !(SRC === RTL && RTL.v4); hot.hidden = S.rtlRate <= RTL_RATE_WARN; setText(hot, t('rateWarn')); });
  return h('div', group(t('connection'), st, h('div.seg', con, dis), lost, err, stat, note(t(PI ? 'piNeed' : 'usbNeed')), PI ? button('logout', t('logout'), logout) : ''),
    group(t('settings'), select('rate', t('rate'), RTL_RATES.filter(r => !PI || r > 1e6).map(r => [r, fmtRate(r)]), () => S.rtlRate, rtlSetRate), PI ? note(t('piRate')) : '', hot, gain(),
      slider('ppm', t('ppm'), { min: -150, max: 150, get: () => S.rtlPpm, set: rtlSetPpm, fmt: v => (v > 0 ? '+' : '') + v + ' ppm' }), note(t('ppmNote')),
      check('biasTee', t('biasTee'), () => S.rtlBias, rtlSetBias), note(t('biasNote'), '.warn'), check('direct', t('direct'), () => S.rtlDirect, rtlSetDirect), note(t('directNote')), v4,
      check('offset', t('offsetTune'), () => S.rtlOffset, rtlSetOffset, { title: t('offsetNote') }), PI ? '' : select('inflight', t('inflight'), [4, 8, 12, 16].map(n => [n, String(n)]), () => S.rtlInflight, rtlSetInflight)),
    group(t('simulation'), note(t('simNote')), select('simRate', t('rate'), SIM_RATES.map(r => [r, fmtRate(r)]), () => S.simRate, simSetRate)),
    na(t('otherSdr'), ['Airspy', 'HackRF', 'SDRplay', 'rtl_tcp', 'KiwiSDR']));
}
export const rangeText = () => RTL.ranges().map(([a, b]) => num(a / 1e6, a % 1e6 ? 1 : 0) + '–' + num(b / 1e6, b % 1e6 ? 1 : 0) + ' MHz').join(', ');
export function errorBox(i) {
  return [h('h4', i.title), h('p', i.text), i.steps && i.steps.length ? h('ol', i.steps.map(s => h('li', s))) : '', i.cmd ? h('pre', i.cmd + '\n' + i.url) : '', button('errorClose', t('close'), () => { USB.error = null; dirty.ui = true; })];
}

/* ---------- picture ---------- */
function displayPanel() {
  const lin = (k, a, b, lab) => slider(k, lab, { min: a, max: b, get: () => Math.round(S.auto ? (k === 'dbMin' ? SC.floor : SC.top) : S[k]), set: v => { if (S.auto) { S.dbMin = SC.floor; S.dbMax = SC.top; S.auto = false; } S[k] = v; if (S.dbMax < S.dbMin + 10) { if (k === 'dbMin') S.dbMax = v + 10; else S.dbMin = v - 10; } levels(); }, fmt: v => v + ' dBm' });
  const levels = () => { if (!S.auto) { SC.floor = S.dbMin; SC.top = S.dbMax; } SC.wfDirty = SC.dirty = true; changed(); };
  const spans = [20e3, 50e3, 100e3, 250e3, 500e3, 1e6, 2e6, 3.2e6];
  return h('div', group(t('view'), h('div.seg', button('zoomIn', t('zoomIn'), () => zoom(0.5)), button('zoomOut', t('zoomOut'), () => zoom(2))),
    select('span', t('span'), () => spans.filter(s => s < spanMax()).concat([spanMax()]).map(s => [s, fmtHz(s)]).concat(spans.includes(V.span) || V.span === spanMax() ? [] : [[V.span, fmtHz(V.span)]]), () => V.span, setSpan),
    check('follow', t('follow'), () => S.follow, v => set('follow', v)), check('three', t('view3d'), () => S.view3d, v => { if (!view3d(v)) toast(t('no3d')); }, { off: () => !CAN.webgl2 }), CAN.webgl2 ? '' : note(t('no3d'))),
  group(t('levels'), check('auto', t('autoLevel'), () => S.auto, v => { if (!v) { S.dbMin = SC.floor; S.dbMax = SC.top; } S.auto = v; SC.topA = null; levels(); }), lin('dbMin', -160, -20, t('dbMin')), lin('dbMax', -140, 20, t('dbMax')),
    slider('avg', t('avg'), { min: 1, max: 8, get: () => S.avg, set: v => set('avg', v) }), check('peak', t('peak'), () => S.peak, v => set('peak', v))),
  group(t('waterfall'), choice('wfSpeed', t('wfSpeed'), [[1, t('slow')], [2, t('medium')], [3, t('fast')]], () => S.wfSpeed, v => { S.wfSpeed = v; SC.wfDirty = true; changed(); }), select('palette', t('palette'), PALETTE_NAMES.map(p => [p, t('pal_' + p)]), () => S.palette, v => { S.palette = v; SC.wfDirty = SC.dirty = true; changed(); }),
    check('marks', t('marks'), () => S.marks, v => { S.marks = v; SC.dirty = true; changed(); }), check('labels', t('labels'), () => S.labels, v => { S.labels = v; SC.dirty = true; changed(); })));
}

/* ---------- presets and memories ---------- */
const item = (name, sub, f, mode, go, ctl) => { const b = h('button.item', { type: 'button', 'data-ctl': ctl, title: sub || '', onclick: go }, h('b', name), h('span.f', fmtShort(f) + ' ' + t('mode_' + mode)), sub ? h('small', sub) : ''); b.f = f; return b; };
function marked(box) { bind(() => { for (const b of box.querySelectorAll('.item')) { b.classList.toggle('on', Math.abs(b.f - S.f) < 1); b.classList.toggle('oor', !SRC.inRange(b.f)); } }); }
function presetPanel() {
  let g = 0; const list = h('div.items'), draw = () => { list.replaceChildren(...PRESETS[g].c.map(c => item(td(c[0]), td(c[3]), c[1] * 1000, c[2], () => tuneTo(c[1] * 1000, c[2]), 'preset'))); dirty.ui = true; };
  const el = h('div', group(t('presets'), select('presetGroup', t('group'), PRESETS.map((p, i) => [i, td(p.n) + ' (' + p.c.length + ')']), () => g, v => { g = v; draw(); }), list, note(t('presetNote')))); marked(list); draw(); return el;
}
function memPanel() {
  const list = h('div.items'), name = h('input', { type: 'text', maxLength: 40, 'aria-label': t('name'), placeholder: t('name'), 'data-ctl': 'memName' });
  const draw = () => {
    list.replaceChildren(...S.mems.map((m, i) => { const b = item(m.name || t('memory') + ' ' + (i + 1), '', m.f, m.mode, () => memRecall(i), 'mem'); return h('div.mrow', b, h('button.btn.sq', { type: 'button', title: t('rename'), 'aria-label': t('rename'), 'data-ctl': 'memRename', onclick: () => { const inp = h('input', { type: 'text', maxLength: 40, value: m.name || '', 'aria-label': t('name') }), done = ok => { if (inp.done) return; inp.done = true; if (ok) memRename(i, inp.value); else draw(); }; inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') { e.stopPropagation(); done(false); } }); inp.addEventListener('blur', () => done(true)); b.replaceWith(inp); inp.focus(); } }, '✎'), h('button.btn.sq', { type: 'button', title: t('remove'), 'aria-label': t('remove'), 'data-ctl': 'memRemove', onclick: () => memRemove(i) }, '×')); }));
    if (!S.mems.length) list.append(note(t('memEmpty'))); dirty.ui = true;
  };
  on('mems', draw); marked(list); draw();
  return h('div', group(t('memories'), h('div.row', name, button('memStore', t('store'), () => { memStore(name.value); name.value = ''; }, { cls: '.primary' })), h('div.seg', button('memPrev', t('prev'), () => memStep(-1)), button('memNext', t('next'), () => memStep(1))), list, note(t('memNote'))));
}

/* ---------- band plan ---------- */
function bandPanel() {
  const list = h('div.items', bandSegments().map(({ a, b, band }) => { const el = item(td(band.n), fmtShort(a * 1000) + ' – ' + fmtShort(b * 1000), Math.min(b, Math.max(a, band.f)) * 1000, band.m, () => tuneTo(Math.min(b, Math.max(a, band.f)) * 1000, band.m), 'bandplan'); el.style.setProperty('--c', MARK_COL[band.c]); el.classList.add('band'); return el; }));
  marked(list); return h('div', group(t('bandplan'), h('div.legend', Object.entries(MARK_COL).map(([k, c]) => h('span', { style: '--c:' + c }, t('cat_' + k)))), note(t('bandplanNote')), list));
}

/* ---------- scanner ---------- */
function scanPanel() {
  const st = h('p.big', { 'data-out': 'scanState', role: 'status' }), auto = h('p.note', { 'data-out': 'autoState' }), list = h('div.items');
  const draw = () => { list.replaceChildren(...S.scans.slice().sort((a, b) => a.f - b.f).slice(0, 500).map(m => item(fmtShort(m.f), '', m.f, m.mode, () => recall(m), 'found'))); if (!S.scans.length) list.append(note(t('scansNone'))); dirty.ui = true; };
  on('scans', draw); marked(list); draw();
  const run = () => S.scan === 1 && !AS.on;
  bind(() => {
    setText(st, !S.scan ? SCN.prio ? t('prioOn', { f: fmtShort(SCN.prio.f) }) : t('scanOff') : performance.now() < SCN.hold ? t('scanOn', { f: fmtShort(S.f) }) : S.scan === 1 ? t('scanBandNow', { a: fmtShort(SCN.lo), b: fmtShort(SCN.hi) }) : t('scanMemNow'));
    setText(auto, AS.on ? t(AS.wait ? 'autoWait' : 'autoOn', { n: AS.n }) + (AS.bad ? ' ' + t('memNotKept') : '') : AS.end ? t('autoEnd', AS.end) : t('autoNote'));
  });
  return h('div', group(t('scanner'), st, h('div.seg.wrap', button('scanBand', t('scanBand'), () => run() ? scanStop() : scanBand(), { on: run }), button('scanMem', t('scanMem'), () => S.scan === 2 ? scanStop() : scanMem(), { on: () => S.scan === 2 }),
    button('scanNext', t('scanNext'), scanNext, { off: () => !S.scan }), button('scanStop', t('stop'), scanStop, { off: () => !S.scan })),
  check('scanMode', t('scanMode'), () => S.scanMode, v => set('scanMode', v)), button('prio', t('prio'), prioToggle, { on: () => !!SCN.prio, title: t('prioHelp') }), note(t('scanNote'))),
  group(t('autoscan'), h('div.seg', button('autoscan', t('autoscan'), autoToggle, { on: () => AS.on, off: () => SRC !== RTL && !AS.on })), check('autoAll', t('autoAll'), () => S.autoAll, v => set('autoAll', v)), auto, list, button('scansClear', t('scansClear'), scansClear, { off: () => !S.scans.length })),
  na(t('scanMore'), [t('voiceScan'), t('scheduler'), t('snrGraph')]));
}

/* ---------- screens for what cannot be decoded yet: real frequencies to tune to, and what is missing ---------- */
const freqs = l => h('div.seg.wrap', l.map(([f, m, s]) => { const b = h('button.btn.fq', { type: 'button', 'data-ctl': 'catalog', title: t('tuneTo', { f: fmtShort(f * 1000) }), onclick: () => { tuneTo(f * 1000, m); emit('show', 'receiver'); } }, h('b', fmtShort(f * 1000)), h('small', [t('mode_' + m), s && td(s)].filter(Boolean).join(' · '))); bind(() => { b.disabled = !SRC.inRange(f * 1000); }); return b; }));
const catalog = (title, intro, list, names, why) => h('div.screen', h('div.warn', h('span.tag', t('na')), ' ', intro), na(title, names, why), h('h3', t('tuneHeading')), note(t('tuneNote')), h('div.cards', list.map(m => h('section.card', h('h4', m.id), h('p', t(m.what)), freqs(m.f)))));
const textPanel = () => catalog(t('textDecoders'), t('textIntro'), TEXT_MODES, TEXT_MODES.map(m => m.id).concat(['CW skimmer', 'Olivia', 'LoRa']), t('textWhy'));
const weakPanel = () => catalog(t('weakDecoders'), t('weakIntro'), WEAK_MODES, WEAK_MODES.map(m => m.id).concat(['FST4', 'Q65', t('worldMap'), 'PSK Reporter']), t('weakWhy'));
const satPanel = () => catalog(t('satellites'), t('satIntro'), SATELLITES, [t('satPasses'), t('satDoppler'), t('satMap'), 'TLE', 'Voyager', t('hydrogen')], t('satWhy'));
function weatherPanel() {
  const tile = k => h('section.card.off', h('h4', t('wx_' + k), h('span.tag', t('na'))), h('p.val', '–'), h('p', t('wx_' + k + '_text')));
  return h('div.screen', h('div.warn', h('span.tag', t('na')), ' ', t('wxIntro')), h('div.cards', ['sfi', 'kp', 'xray', 'wind', 'aurora', 'muf', 'bands', 'globe'].map(tile)), na(t('wxSources'), ['NOAA SWPC', 'KC2G', 'GIRO'], t('wxWhy')));
}
function rdsPanel() {
  const st = note(''); bind(() => setText(st, t(S.mode === 'wfm' ? 'rdsWfm' : 'rdsOther')));
  const row = k => h('div.row.offrow', h('span', t('rds_' + k)), h('span', '–'));
  return h('div', group(t('rds'), h('div', h('span.tag', t('na'))), note(t('rdsIntro')), st, ['ps', 'rt', 'pi', 'pty', 'tp', 'af'].map(row)), na(t('rdsMore'), [t('rdsStereo'), 'RT+', t('rdsLogo')]));
}

/* ---------- sound check and diagnosis ---------- */
function infoPanel() {
  const snd = h('p.big', { 'data-out': 'sound' }), fix = button('soundFix', '', () => { const p = soundProblem(); if (p && p.fix) soundFix(p.id); }, { cls: '.primary' }), msg = note('', '.msg'), out = h('textarea', { readOnly: true, rows: 12, 'aria-label': t('diagnose'), 'data-out': 'report' }), done = note('');
  const can = h('ul.can', Object.entries(CAN).map(([k, v]) => h('li' + (v ? '.yes' : '.no'), (v ? '✓ ' : '✕ ') + t('can_' + k))));
  const upd = () => { if (!snd.offsetParent) return; const p = soundProblem(); setText(snd, p ? p.text : t('snd_ok')); fix.hidden = !(p && p.fix); setText(fix.firstChild, p && p.fix || ''); if (document.activeElement !== out) { const s = report(); if (out.value !== s) out.value = s; } };
  setInterval(upd, 1000); bind(upd);
  return h('div', group(t('soundCheck'), snd, fix, button('soundTest', t('soundTest'), async () => { setText(msg, t('soundTesting')); setText(msg, t(await soundTest() ? 'soundTested' : 'soundTestFailed')); }), msg),
    group(t('diagnose'), button('copyReport', t('copyReport'), async () => { out.value = report(); if (await copyReport()) setText(done, t('copied')); else { setText(done, t('copyFailed')); out.focus(); out.select(); } }, { cls: '.primary' }), done, note(t('diagnoseNote')), out),
    group(t('browser'), can, PI ? '' : note(CAN.webusb ? t('browserOk') : t('browserNoUsb'))));
}

/* id: [icon, make, wide] */
export const PANELS = {
  rtl: ['usb', rtlPanel], presets: ['star', presetPanel], memories: ['save', memPanel], library: ['list', library, 1], bands: ['bands', bandPanel], scanner: ['scan', scanPanel], display: ['eye', displayPanel],
  rds: ['rds', rdsPanel], text: ['text', textPanel, 1], weak: ['wave', weakPanel, 1], sats: ['sat', satPanel, 1], weather: ['sun', weatherPanel, 1], info: ['info', infoPanel], ...(PI ? { cli: ['cli', cliPanel] } : {})
};
