/* ui.js - the building blocks of the screen: elements, controls and keeping them in step with the settings.
 * Every control has data-ctl="name" (used by the checks). A control for something that does not work yet is made with na():
 * disabled, and with the visible label "Nog niet beschikbaar". */
import { t } from './i18n.js';
import { dirty } from './receiver.js';

export const $ = s => document.querySelector(s);
/* h('button.big', { title, onclick }, ...children); text is always set as text, never as HTML */
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), el = document.createElement(tag || 'div'); if (cls.length) el.className = cls.join(' ');
  if (props && (props instanceof Node || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el && k !== 'list' && !k.startsWith('aria')) el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(c => c != null && c !== false)); return el;
}
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, props, ...kids) { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props || {})) el.setAttribute(k, v); el.append(...kids); return el; }
export const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };      // no layout work when nothing changed

/* ---------- keeping the screen in step ---------- */
const binds = [];
export function bind(fn) { binds.push(fn); dirty.ui = true; return fn; }
export function refresh() { dirty.ui = false; for (const f of binds) f(); }

/* ---------- controls ---------- */
let ids = 0;
export function button(ctl, label, onclick, { on, title, cls = '', off } = {}) {
  const el = h('button.btn' + cls, { type: 'button', 'data-ctl': ctl, title: title || '', onclick }, h('span', label));
  if (on) bind(() => { const v = !!on(); el.classList.toggle('on', v); el.setAttribute('aria-pressed', v); });
  if (off) bind(() => { el.disabled = !!off(); });
  return el;
}
/* a few buttons of which one is on. items: [value, label, title] */
export function choice(ctl, label, items, get, set, cls = '') {
  const el = h('div.seg' + cls, { role: 'group', 'aria-label': label, 'data-ctl': ctl }, items.map(([v, text, title]) => {
    const b = h('button.btn', { type: 'button', title: title || '', 'data-v': String(v), onclick: () => set(v) }, text); return b;
  }));
  bind(() => { const v = String(get()); for (const b of el.children) { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } });
  return el;
}
export function slider(ctl, label, { min, max, step = 1, get, set, fmt = String, off }) {
  const id = 'c' + ++ids, out = h('output', { htmlFor: id }), max1 = typeof max === 'function' ? max : () => max, min1 = typeof min === 'function' ? min : () => min;
  const inp = h('input', { type: 'range', id, step, 'data-ctl': ctl, oninput: () => set(+inp.value) });
  const el = h('div.row.sl', h('label', { htmlFor: id }, label), inp, out);
  bind(() => {
    const a = min1(), b = max1(), v = get(); if (+inp.min !== a || inp.min === '') inp.min = a; if (+inp.max !== b || inp.max === '') inp.max = b;
    if (+inp.value !== v) inp.value = v; const s = fmt(v); setText(out, s); inp.setAttribute('aria-valuetext', s); inp.style.setProperty('--p', (b > a ? (v - a) / (b - a) * 100 : 0) + '%'); if (off) inp.disabled = !!off();
  });
  return el;
}
/* items: array or function -> [value, text] */
export function select(ctl, label, items, get, set, { bare, off } = {}) {
  const id = 'c' + ++ids, sel = h('select', { id, 'data-ctl': ctl, 'aria-label': label, onchange: () => { const l = list(); set(l[sel.selectedIndex][0]); } }), list = () => typeof items === 'function' ? items() : items; let key = '';
  bind(() => {
    const l = list(), k = JSON.stringify(l); if (k !== key) { key = k; sel.replaceChildren(...l.map(([, s]) => new Option(s))); }
    const i = l.findIndex(([v]) => v === get()); if (sel.selectedIndex !== i) sel.selectedIndex = i; if (off) sel.disabled = !!off();
  });
  return bare ? sel : h('div.row', h('label', { htmlFor: id }, label), sel);
}
export function check(ctl, label, get, set, { title, off } = {}) {
  const inp = h('input', { type: 'checkbox', role: 'switch', 'data-ctl': ctl, onchange: () => set(inp.checked) });
  bind(() => { inp.checked = !!get(); if (off) inp.disabled = !!off(); });
  return h('label.row.check', { title: title || '' }, h('span', label), inp);
}
export const group = (title, ...kids) => h('section.group', h('h3', title), ...kids);
export const note = (text, cls = '') => h('p.note' + cls, text);
/* controls for features that do not work yet */
export function na(title, names, why) {
  return h('section.group.na', h('h3', title, h('span.tag', t('na'))), h('div.seg.wrap', names.map(n => h('button.btn', { type: 'button', disabled: true, 'data-na': n, title: n + ': ' + t('na') }, n))), why && note(why));
}
let toastT = 0;
export function toast(text, ms = 4500) { const el = $('#toast'); el.textContent = text; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, ms); }
