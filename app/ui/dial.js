/* dial.js - the frequency display with a wheel per digit, the big tuning knob and the S-meter */
import { S, FMIN, FMAX, clamp } from './state.js';
import { M, setFreq, tuneBy, parseFreq, tuneTo, emit } from './receiver.js';
import { h, svg, bind, setText } from './ui.js';
import { t, fmtFreq, num } from './i18n.js';

export function freqDisplay() {
  const dig = []; const el = h('div.freq', { role: 'spinbutton', tabIndex: 0, 'data-ctl': 'freq', 'aria-label': t('frequency'), 'aria-valuemin': FMIN, 'aria-valuemax': FMAX, title: t('freqHelp') });
  for (let i = 9; i >= 0; i--) {
    const p = Math.pow(10, i), d = h('span.d', { 'data-p': p }); dig.push(d); el.append(d); if (i && i % 3 === 0) el.append(h('span.dot', '.'));
  }
  el.append(h('small', 'MHz'));
  const step = (p, up) => setFreq(clamp(S.f + (up ? p : -p), FMIN, FMAX));
  let acc = 0;
  el.addEventListener('wheel', e => { const p = +e.target.dataset?.p; if (!p) return; e.preventDefault(); acc += e.deltaY * (e.deltaMode ? 33 : 1); if (Math.abs(acc) >= 40) { step(p, acc < 0); acc = 0; } }, { passive: false });
  let timer = 0;      // a double click opens the entry window instead of tuning twice
  el.addEventListener('click', e => { const p = +e.target.dataset?.p; if (!p) return; const r = e.target.getBoundingClientRect(), up = e.clientY < r.top + r.height / 2; if (e.detail > 1) { clearTimeout(timer); emit('enter-freq'); return; } clearTimeout(timer); timer = setTimeout(step, e.pointerType === 'mouse' ? 220 : 0, p, up); });
  el.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowUp') tuneBy(1); else if (e.key === 'ArrowDown') tuneBy(-1); else if (e.key === 'Enter' || /^[0-9]$/.test(e.key)) emit('enter-freq', e.key === 'Enter' ? '' : e.key); else return;
    e.preventDefault(); e.stopPropagation();
  });
  bind(() => {
    const s = String(S.f).padStart(10, '0'); let lead = true;
    dig.forEach((d, i) => { if (s[i] !== '0' || i > 6) lead = false; setText(d, s[i]); d.classList.toggle('z', lead); });
    el.setAttribute('aria-valuenow', S.f); el.setAttribute('aria-valuetext', fmtFreq(S.f) + ' MHz'); el.classList.toggle('oor', S.oor); el.classList.toggle('lock', S.lock);
  });
  return el;
}
export function freqDialog() {
  const inp = h('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', 'data-ctl': 'freqInput', 'aria-label': t('frequency'), placeholder: '100,3' }), err = h('p.err', { role: 'alert' });
  const dlg = h('dialog', { 'aria-label': t('freqEnter') }, h('form', { method: 'dialog', onsubmit: e => {
    const r = parseFreq(inp.value); if (!r) { e.preventDefault(); err.textContent = t('freqBad'); return; }
    tuneTo(r.f, r.mode);
  } }, h('h2', t('freqEnter')), inp, h('p.note', t('freqFormat')), err, h('div.acts', h('button.btn', { type: 'button', onclick: () => dlg.close() }, t('cancel')), h('button.btn.primary', { type: 'submit', 'data-ctl': 'freqGo' }, t('tune')))));
  dlg.ask = (first = '') => { err.textContent = ''; inp.value = first; if (!dlg.open) dlg.showModal(); inp.focus(); inp.setSelectionRange(first.length, first.length); };
  return dlg;
}

export function knob() {
  const dim = svg('g', {}), ring = svg('g', { stroke: '#54677d', 'stroke-width': 1.5 });
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, r = i % 5 ? 92 : 89; ring.append(svg('line', { x1: 100 + r * Math.sin(a), y1: 100 - r * Math.cos(a), x2: 100 + 96 * Math.sin(a), y2: 100 - 96 * Math.cos(a) })); }
  const s = svg('svg', { viewBox: '0 0 200 200', 'aria-hidden': 'true' },
    svg('defs', {}, svg('radialGradient', { id: 'kg', cx: '38%', cy: '30%', r: '80%' }, svg('stop', { offset: '0', 'stop-color': '#4a5a6d' }), svg('stop', { offset: '.55', 'stop-color': '#232d3a' }), svg('stop', { offset: '1', 'stop-color': '#10161f' }))),
    ring, svg('circle', { cx: 100, cy: 100, r: 82, fill: 'url(#kg)', stroke: '#0a0e14', 'stroke-width': 3 }), dim);
  dim.append(svg('circle', { cx: 100, cy: 44, r: 13, fill: '#0c1219', stroke: '#ffb84d', 'stroke-width': 1.5 }));
  const el = h('div.knob', { role: 'slider', tabIndex: 0, 'data-ctl': 'knob', 'aria-label': t('knob'), 'aria-valuemin': FMIN, 'aria-valuemax': FMAX, title: t('knobHelp') }, s);
  let ang = 0, last = null, acc = 0; const PER = 2 * Math.PI / 60;      // 60 steps in one turn
  const at = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); };
  const turn = n => { tuneBy(n); ang += n * PER; dim.setAttribute('transform', `rotate(${ang * 180 / Math.PI} 100 100)`); };
  el.addEventListener('pointerdown', e => { if (e.button) return; last = at(e); acc = 0; try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } });
  el.addEventListener('pointermove', e => { if (last == null) return; const a = at(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; last = a; acc += d; const n = Math.trunc(acc / PER); if (n) { acc -= n * PER; turn(n); } });
  for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, () => { last = null; });
  let w = 0; el.addEventListener('wheel', e => { e.preventDefault(); w += e.deltaY * (e.deltaMode ? 33 : 1); const n = Math.trunc(w / 50); if (n) { w -= n * 50; turn(-clamp(n, -8, 8)); } }, { passive: false });
  el.addEventListener('keydown', e => { const n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (!n || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); turn(n); });
  bind(() => { el.setAttribute('aria-valuenow', S.f); el.setAttribute('aria-valuetext', fmtFreq(S.f) + ' MHz'); });
  return el;
}

/* S9 = -73 dBm below 30 MHz and -93 dBm above (IARU Region 1). The RTL-SDR is not calibrated: an indication */
export function sUnits(dbm, f) { const s9 = f < 30e6 ? -73 : -93, d = dbm - s9; return { over: d, text: d > 0.5 ? 'S9+' + Math.round(d) : 'S' + clamp(Math.floor(9 + d / 6), 0, 9), pos: clamp(d <= 0 ? (d + 54) / 54 * 0.6 : 0.6 + d / 60 * 0.4, 0, 1) }; }
export function sMeter() {
  const bar = h('i'), pk = h('b'), text = h('span.sv'), db = h('span.db'), el = h('div.smeter', { role: 'meter', 'aria-label': t('smeter'), 'aria-valuemin': 0, 'aria-valuemax': 100, title: t('smeterHelp') },
    h('div.sbar', bar, pk), h('div.stick', ['1', '3', '5', '7', '9', '+20', '+40', '+60'].map((s, i) => h('span', { style: 'left:' + [6.7, 20, 33.3, 46.7, 60, 73.3, 86.7, 100][i] + '%' }, s))), h('div.sval', text, db));
  let shown = 0, peak = 0, peakAt = 0;
  el.draw = ts => {
    const dead = ts - M.at > 1000 || S.oor, u = sUnits(M.raw, S.f), p = dead ? 0 : u.pos; shown += (p - shown) * (p > shown ? 0.5 : 0.15);
    if (p >= peak || ts - peakAt > 1500) { peak = Math.max(p, peak - 0.01); if (p >= peak) peakAt = ts; }
    bar.style.transform = 'scaleX(' + shown.toFixed(3) + ')'; pk.style.left = (peak * 100).toFixed(1) + '%';
    if (ts - (el.at || 0) < 120) return; el.at = ts;
    setText(text, dead ? '–' : u.text); setText(db, dead ? '' : num(Math.round(M.raw)) + ' dBm · SNR ' + num(Math.max(0, Math.round(M.snr))) + ' dB');
    el.setAttribute('aria-valuenow', Math.round(p * 100)); el.setAttribute('aria-valuetext', dead ? '–' : u.text); el.classList.toggle('closed', S.sql && !M.sqlOpen);
  };
  return el;
}
