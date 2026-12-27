/* library.js - the station library: presets, stations found by the autoscan, data/library.csv and a list read in by the user.
 * Searching is done in js/stations-worker.js; only the rows in sight exist as elements. From SOURCE (v3/js/stations.js). */
import { S, clamp } from './state.js';
import { SRC, tuneTo, usualMode, on } from './receiver.js';
import { h, bind, button, setText, note, toast } from './ui.js';
import { recall } from './memories.js';
import { PRESETS } from './presets.js';
import { BANDS } from './bands.js';
import { t, has, td, fmtShort, num } from './i18n.js';

const PAGE = 100, ROW = 44;
export const LIB = { w: null, calls: new Map(), id: 0, up: false, tries: 0, seq: 0, pages: new Map(), count: 0, total: 0, sel: -1, sort: 'f', desc: false, ready: false };
const errText = e => has(e.message) ? t(e.message) : t('importFailed');
/* a worker that does not start is replaced */
function spawn(say) {
  const w = LIB.w = new Worker('js/stations-worker.js');
  w.onmessage = ({ data: m }) => { if (w !== LIB.w) return; LIB.up = true; if (m.progress) { say(t('libReading', { n: num(m.progress) })); return; } const c = LIB.calls.get(m.id); LIB.calls.delete(m.id); if (c) m.error ? c.rej(new Error(m.error)) : c.res(m.ok); };
  w.onerror = e => console.error('stations worker', e.message);
  setTimeout(() => { if (LIB.up || w !== LIB.w) return; w.terminate(); if (++LIB.tries > 5) { say(t('libDead')); return; } spawn(say); for (const [id, c] of LIB.calls) LIB.w.postMessage({ id, call: c.call, arg: c.arg }); }, 4000);
}
const call = (name, arg) => { const id = ++LIB.id; return new Promise((res, rej) => { LIB.calls.set(id, { call: name, arg, res, rej }); LIB.w.postMessage({ id, call: name, arg }); }); };
const row = (g, c, x) => ({ f: c[1], n: (g.s ? g.s + ' ' : '') + td(c[0]), m: c[2], mod: t('mode_' + c[2]), t0: -1, t1: -1, d: 0, a: 0, b: 0, st: '', lang: '', tgt: '', loc: '', cty: '', adm: '', pw: 0, call: '', rem: td(c[3]), g: td(g.n), ...x });
const found = () => S.scans.slice().sort((a, b) => a.f - b.f).map(m => row({ n: t('autoscan') }, [fmtShort(m.f), m.f / 1000, m.mode, t('foundBy')], { scan: true }));
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

export function library() {
  const inp = h('input', { type: 'search', 'data-ctl': 'libQuery', placeholder: t('libSearch'), 'aria-label': t('libSearch') }), sel = ctl => h('select', { 'data-ctl': ctl, 'aria-label': t(ctl), onchange: () => search() }), src = sel('libSrc'), band = sel('libBand'), lng = sel('libLang'), cty = sel('libCty');
  const now = h('input', { type: 'checkbox', role: 'switch', 'data-ctl': 'libNow', onchange: () => search() }), count = h('span.count', { role: 'status', 'data-out': 'libCount' }), msg = note('');
  const space = h('div.space'), box = h('div.vlist', { role: 'listbox', tabIndex: 0, 'data-ctl': 'libList', 'aria-label': t('p_library') }, space), file = h('input', { type: 'file', hidden: true, accept: '.csv,.txt,.zip,.dbf,.xlsx', 'data-ctl': 'libFile' });
  const say = s => setText(msg, s), opt = (el, first, l) => { const was = el.value; el.replaceChildren(new Option(first, ''), ...l.map(([v, s]) => new Option(s, v))); el.value = was; if (el.selectedIndex < 0) el.value = ''; };
  const del = button('libDelete', t('libDelete'), async () => { try { info(await call('remove')); search(); } catch (e) { say(errText(e)); } }); del.hidden = true;
  function info(i) { const l = i.list, f = v => v.map(([n, k]) => [n, n + ' (' + k + ')']); opt(src, t('libAll'), [['own', t('libOwn')], ['scan', t('libScan') + ' (' + i.scans + ')'], ['lib', t('libLib')], ...(l ? [['list', l.name]] : [])]); opt(lng, t('libAnyLang'), f(i.lang)); opt(cty, t('libAnyCty'), f(i.cty)); del.hidden = !l; if (l) say(t('libList', { name: l.name, n: num(l.count) }) + (l.bad ? ' ' + t('libBad', { n: num(l.bad) }) : '')); }
  let timer = 0, raf = 0; const soon = () => { clearTimeout(timer); timer = setTimeout(search, 150); };
  async function search(keep) {
    const seq = ++LIB.seq, b = BANDS[band.value]; let r;
    try { r = await call('query', { q: inp.value, src: src.value, lang: lng.value, cty: cty.value, now: now.checked, lo: b ? b.a : 0, hi: b ? b.b : 0, sort: LIB.sort, desc: LIB.desc, time: Date.now() }); } catch (e) { say(errText(e)); return; }
    if (seq !== LIB.seq) return;
    LIB.pages.clear(); LIB.count = r.count; LIB.total = r.total; if (keep !== true) { LIB.sel = -1; box.scrollTop = 0; }
    setText(count, t('libCount', { n: num(r.count), of: num(r.total) })); draw();
  }
  function page(p) { if (LIB.pages.has(p)) return; LIB.pages.set(p, null); const seq = LIB.seq; call('rows', { from: p * PAGE, n: PAGE, time: Date.now() }).then(r => { if (seq !== LIB.seq) return; LIB.pages.set(p, r); draw(); }, e => say(errText(e))); }
  const rows = [];
  function draw() {
    space.style.height = LIB.count * ROW + 'px'; const first = Math.max(0, Math.floor(box.scrollTop / ROW) - 2), n = Math.ceil(box.clientHeight / ROW) + 4;
    while (rows.length < n) { const el = h('div.lrow', { role: 'option' }, h('span.f'), h('b'), h('small'), h('span.air')); rows.push(el); space.append(el); }
    rows.forEach((el, k) => {
      const i = first + k; el.hidden = k >= n || i >= LIB.count; if (el.hidden) { el.r = null; return; }
      const p = LIB.pages.get(Math.floor(i / PAGE)); if (p === undefined) page(Math.floor(i / PAGE)); const r = p && p[i % PAGE]; el.i = i; el.r = r; el.id = 'lib' + i; el.style.transform = `translateY(${i * ROW}px)`; el.setAttribute('aria-posinset', i + 1); el.setAttribute('aria-setsize', LIB.count); el.setAttribute('aria-selected', i === LIB.sel);
      const c = el.children, sub = r ? [r.mod || t('mode_' + (r.m || usualMode(r.f * 1000))), r.t0 >= 0 && hm(r.t0) + '–' + hm(r.t1) + ' UTC', r.lang, r.cty, r.g, r.rem].filter(Boolean).join(' · ') : '';
      setText(c[0], r ? fmtShort(r.f * 1000) : '…'); setText(c[1], r ? r.n : ''); setText(c[2], sub); setText(c[3], r && r.on === true ? t('onAir') : ''); el.title = r ? r.n + '\n' + sub : '';
      el.classList.toggle('dim', !!r && r.on === false); el.classList.toggle('on', !!r && Math.abs(r.f * 1000 - S.f) < 1); el.classList.toggle('oor', !!r && !SRC.inRange(r.f * 1000));
    });
    if (LIB.sel >= 0) box.setAttribute('aria-activedescendant', 'lib' + LIB.sel); else box.removeAttribute('aria-activedescendant');
  }
  async function tune(i) {
    if (!LIB.count) return; select(i); const r = (await call('rows', { from: LIB.sel, n: 1, time: Date.now() }))[0]; if (!r) return;
    const m = r.scan && S.scans.find(m => Math.abs(m.f - r.f * 1000) < 1 && m.mode === r.m); if (m) recall(m); else tuneTo(r.f * 1000, r.m || usualMode(r.f * 1000));
  }
  function select(i) { if (!LIB.count) return; LIB.sel = i = clamp(i, 0, LIB.count - 1); const y = i * ROW; if (y < box.scrollTop) box.scrollTop = y; else if (y + ROW > box.scrollTop + box.clientHeight) box.scrollTop = y + ROW - box.clientHeight; draw(); }
  async function step(d) { if (!LIB.count) return; let i = LIB.sel; if (i < 0) { i = await call('near', S.f / 1000); const r = (await call('rows', { from: i, n: 1, time: Date.now() }))[0]; if (r && (r.f * 1000 - S.f) * d > 1) { tune(i); return; } } tune(i + d); }
  inp.addEventListener('input', soon); inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); box.focus(); select(Math.max(0, LIB.sel)); if (e.key === 'Enter') tune(LIB.sel); } });
  box.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }, { passive: true });
  box.addEventListener('click', e => { const el = e.target.closest('.lrow'); if (el && el.r) tune(el.i); });
  box.addEventListener('keydown', e => { const n = Math.max(1, Math.floor(box.clientHeight / ROW) - 1), to = { ArrowDown: LIB.sel + 1, ArrowUp: LIB.sel - 1, PageDown: LIB.sel + n, PageUp: LIB.sel - n, Home: 0, End: LIB.count - 1 }[e.key]; if (e.ctrlKey || e.metaKey || e.altKey) return; if (to !== undefined) select(to); else if (e.key === 'Enter' && LIB.sel >= 0) tune(LIB.sel); else return; e.preventDefault(); e.stopPropagation(); });
  async function read(f) { if (!f) return; say(t('libReading', { n: '' })); load.disabled = true; try { const i = await call('load', f); info(i); await search(); if (!i.kept) say(t('libNotKept')); toast(t('libLoaded', { n: num(i.list.count) })); } catch (e) { say(errText(e)); } load.disabled = false; }
  const load = button('libLoad', t('libLoad'), () => file.click()); file.addEventListener('change', () => { read(file.files[0]); file.value = ''; });
  const sorts = h('div.seg', { role: 'group', 'aria-label': t('sortBy') }, [['f', 'sortF'], ['n', 'sortN'], ['t', 'sortT']].map(([k, s]) => button('sort_' + k, t(s), () => { LIB.desc = LIB.sort === k && !LIB.desc; LIB.sort = k; search(); }, { on: () => LIB.sort === k })));
  new ResizeObserver(draw).observe(box); bind(draw); spawn(say);
  opt(band, t('libAnyBand'), BANDS.map((b, i) => [i, b]).sort((x, y) => x[1].a - y[1].a).map(([i, b]) => [i, td(b.n)])); opt(src, t('libAll'), []);
  call('init', PRESETS.flatMap(g => g.c.map(c => row(g, c)))).then(async i => { if (S.scans.length) i = await call('scans', found()); info(i); LIB.ready = true; await search(); }).catch(e => say(errText(e)));
  let scT = 0; on('scans', () => { if (!scT) scT = setTimeout(async () => { scT = 0; try { info(await call('scans', found())); search(true); } catch (e) { say(errText(e)); } }, 1000); });
  setInterval(() => { if (LIB.ready && box.offsetParent) search(true); }, 60000);      // what is on the air changes
  return h('div.lib', h('div.lfilter', inp, src, band, lng, cty, h('label.row.check', h('span', t('libNow')), now)), h('div.lbar', count, sorts, button('libPrev', t('prev'), () => step(-1)), button('libNext', t('next'), () => step(1))), box, h('div.lbar', load, del, file, msg), note(t('libSource')));
}
