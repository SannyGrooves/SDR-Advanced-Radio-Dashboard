/* log.js - the last errors, warnings and events, for "Diagnose kopiëren". Kept in memory only, nothing is sent.
 * The reused USB code (js/source-rtl.js) writes to the global LOG, as in SOURCE. */
const MAX = 200;
export const LOG = {
  lines: [], seen: new Map(),
  text(a) {
    if (a && a.message !== undefined) return (a.name || 'Error') + ': ' + a.message + (a.cause ? ' (' + (a.cause.message || a.cause) + ')' : '');
    if (a && typeof a === 'object') { try { return JSON.stringify(a); } catch (e) { /* circular */ } }
    return String(a);
  },
  /* the same message at most once per 5 s: a stalling dongle can repeat it many times a second */
  add(kind, ...parts) {
    const msg = parts.map(p => this.text(p)).join(' ').replace(/\s+/g, ' ').slice(0, 400), now = performance.now(), key = kind + msg;
    if (now - (this.seen.get(key) ?? -1e9) < 5000) return;
    if (this.seen.size > 200) this.seen.clear();
    this.seen.set(key, now); this.lines.push({ at: new Date(), kind, msg });
    if (this.lines.length > MAX) this.lines.shift();
  },
  recent(n = 25) { return this.lines.slice(-n).map(l => l.at.toISOString().slice(11, 19) + 'Z ' + l.kind + ': ' + l.msg); }
};
globalThis.LOG = LOG;
for (const k of ['error', 'warn']) { const real = console[k]; console[k] = (...a) => { real.apply(console, a); LOG.add(k, ...a); }; }
window.addEventListener('error', e => LOG.add('error', e.error || e.message || 'load failed: ' + (e.target && (e.target.src || e.target.href))), true);
window.addEventListener('unhandledrejection', e => LOG.add('error', 'unhandled:', e.reason));
