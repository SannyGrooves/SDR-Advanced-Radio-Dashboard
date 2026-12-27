/* lib.mjs - what the checks share: a web server, pages with the simulator or the mock dongle, and expectations. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TEST = path.dirname(fileURLToPath(import.meta.url)), APP = path.dirname(TEST), ROOT = path.dirname(APP), OUT = path.join(TEST, 'out');
export const REF = 'reference/sdr-radio-dashboard/v3';
export const MOCK = fs.readFileSync(path.join(TEST, 'mock-usb.js'), 'utf8');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json' };

/* the whole project, so that the reference program can be compared with; the app itself may ask only for files in app/ */
export function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!p.startsWith(ROOT + path.sep) || p.includes(path.sep + '.')) { res.writeHead(403).end(); return; }
    fs.readFile(p, (e, d) => { if (e) { res.writeHead(404).end(); return; } res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ url: 'http://localhost:' + srv.address().port + '/', close: () => srv.close() })));
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export class Fail extends Error {}
export function ok(v, what, got) { if (!v) throw new Fail(what + (got === undefined ? '' : ': ' + JSON.stringify(got))); }
export const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what, { got: a, expected: b });
export const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, what, { got: a, expected: b, tol });

/* one browser with the address of the project and that of the app; every check gets fresh pages with an own storage */
export class Bench {
  constructor(browser, name, base, appUrl) { this.browser = browser; this.name = name; this.base = base; this.app = appUrl || base + 'app/'; this.open_ = []; }
  get chromium() { return this.name === 'chromium' || this.name === 'msedge'; }
  /* ref: a page of the reference program instead of the app; mock: options of mock-usb.js; allow: errors that belong to the check; storage: settings from an earlier visit */
  async page({ mock, w = 1280, h = 800, touch = false, allow = null, storage, init, ref = '', start = true, search = '', context, scale = 1 } = {}) {
    const ctx = context || await this.browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: scale, ...(this.chromium ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
    if (!context) this.open_.push(ctx);
    const p = await ctx.newPage(); p.errors = []; p.loaded = []; const bad = s => { if (!allow || !allow.test(s)) p.errors.push(s); };
    p.on('console', m => { if (m.type() === 'error') bad('console: ' + m.text() + (m.location().url ? ' (' + m.location().url + ')' : '')); });
    p.on('pageerror', e => bad('page: ' + (e.stack || e.message || e)));
    p.on('response', r => { p.loaded.push(r.url()); if (r.status() >= 400) bad('HTTP ' + r.status() + ' ' + r.url()); });
    p.on('requestfailed', r => { if (!/ERR_ABORTED|cancel|NS_BINDING_ABORTED/i.test(r.failure()?.errorText || '')) bad('request failed: ' + r.url()); });
    if (storage) await p.addInitScript(s => { if (!sessionStorage.getItem('put')) { sessionStorage.setItem('put', '1'); localStorage.setItem('sdr-advanced-v1', JSON.stringify(s)); } }, storage);
    if (init) await p.addInitScript(init);
    if (mock) {
      if (!ref) await p.addInitScript({ content: MOCK });
      await ctx.route('**/test/mock-usb.js', r => r.fulfill({ contentType: 'text/javascript', body: MOCK }));      // the reference gets the version with the log
    }
    const q = [mock && 'mock=' + mock, search].filter(Boolean).join('&');
    await p.goto((ref ? this.base + ref : this.app + 'index.html') + (q ? '?' + q : ''));
    if (start && !ref) await p.waitForFunction(() => window.sdrStarted && sdr.M.specs > 2, null, { timeout: 20000 });
    return p;
  }
  /* a page with the mock dongle connected, sound on */
  async rtl(mock = 'rtl', o = {}) { const p = await this.page({ mock, ...o }); await connect(p); return p; }
  async done() { for (const c of this.open_.splice(0)) await c.close().catch(() => {}); }
}
export async function connect(p) {
  await p.evaluate(() => sdr.show('rtl', true)); await p.click('[data-ctl=connect]');
  await p.waitForFunction(() => sdr.SRC === sdr.RTL && sdr.M.rtl, null, { timeout: 15000 });
}
export const clean = p => same(p.errors, [], 'errors in the browser');
/* what leaves the page: strongest tone (Hz), its share of the sound, and the peak */
export const tone = (p, ms = 700) => p.evaluate(async ms => {
  const { A } = sdr, n = A.fbuf.length, sum = new Float64Array(n), end = performance.now() + ms; let pk = 0, c = 0; const t = new Float32Array(A.an.fftSize), f = new Float32Array(n), old = A.an.smoothingTimeConstant; A.an.smoothingTimeConstant = 0;
  while (performance.now() < end) { A.an.getFloatFrequencyData(f); A.an.getFloatTimeDomainData(t); for (let i = 0; i < n; i++) sum[i] += 10 ** (f[i] / 10); for (const x of t) pk = Math.max(pk, Math.abs(x)); c++; await new Promise(r => setTimeout(r, 50)); }
  A.an.smoothingTimeConstant = old; let k = 3, all = 0; for (let i = 3; i < n; i++) { all += sum[i]; if (sum[i] > sum[k]) k = i; }
  let m = 0, w = 0; for (let i = k - 3; i <= k + 3; i++) { m += sum[i] || 0; w += (sum[i] || 0) * i; }
  return { hz: w / m * A.ctx.sampleRate / A.an.fftSize, share: m / all, peak: pk };
}, ms);
/* strongest signal in the newest picture, Hz */
export const strongest = p => p.evaluate(() => { const r = sdr.SC.last, q = r.q; let k = 0; q.forEach((v, i) => { if (v > q[k]) k = i; }); let a = k, b = k; while (q[a - 1] === q[k]) a--; while (q[b + 1] === q[k]) b++; return { f: r.mid - r.span / 2 + ((a + b) / 2 + 0.5) / 1024 * r.span, bin: r.span / 1024 }; });
