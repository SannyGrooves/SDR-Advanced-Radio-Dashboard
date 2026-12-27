/* i18n.js - every text of the user interface comes from text/<language>.js (loaded by index.html as a classic script, so
 * that ui/boot.js can also show a message when modules do not work). To add a language: copy text/nl.js, translate it,
 * and load that file in index.html. */
const L = globalThis.APP_TEXT;

export const lang = L.lang;
/* text with {names} filled in; a missing key shows itself, so the checks find it */
export function t(key, vars) {
  let s = L.ui[key];
  if (s === undefined) { console.error('missing text: ' + key); return key; }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => vars[k] === undefined ? m : vars[k]);
  return s;
}
export const has = key => L.ui[key] !== undefined;
export const steps = key => L.steps[key] || [];
/* names in the data tables (bands, presets, simulated stations): translated when the language file has them */
export const td = s => (L.data && L.data[s]) || s;

export const num = (v, digits = 0) => v.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
/* Hz -> 100.000.000 */
export function fmtFreq(hz) {
  hz = Math.round(hz); const m = Math.floor(hz / 1e6), r = hz % 1e6;
  return m + '.' + String(Math.floor(r / 1000)).padStart(3, '0') + '.' + String(r % 1000).padStart(3, '0');
}
/* a frequency for in a list: kHz below 30 MHz, MHz above */
export const fmtShort = hz => hz < 30e6 ? (hz / 1000).toLocaleString(lang, { maximumFractionDigits: 3, useGrouping: false }) + ' kHz'
  : (hz / 1e6).toLocaleString(lang, { minimumFractionDigits: 3, maximumFractionDigits: 6, useGrouping: false }) + ' MHz';
export const fmtHz = hz => hz >= 1e6 ? num(hz / 1e6, hz % 1e6 ? 2 : 0) + ' MHz' : hz >= 1000 ? num(hz / 1000, hz % 1000 ? (hz % 100 ? 2 : 1) : 0) + ' kHz' : Math.round(hz) + ' Hz';
export const fmtRate = r => r >= 1e6 ? num(r / 1e6, 3) + ' MS/s' : Math.round(r / 1000) + ' kS/s';
