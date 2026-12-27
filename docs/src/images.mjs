/* images.mjs - makes the pictures of the GUI for the manual in docs/images/:  npm run docs:images
 * They show the simulator, or the mock dongle where the name says "dongle". marks.json holds where the numbers go, in percent. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Bench, serve, sleep, connect, ROOT } from '../../app/test/lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), dir = path.join(ROOT, 'docs/images'), only = process.argv.slice(2);      // names: only those
const FULL = { w: 1440, h: 900 }, TALL = { w: 1440, h: 1160 }, marksFile = path.join(ROOT, 'docs/src/marks.json');
fs.mkdirSync(dir, { recursive: true });
const memories = [['Omroep', 100e6, 'wfm', 90000], ['Toren', 118.3e6, 'am', 3000], ['Repeater', 145.5e6, 'fm', 6000], ['Marifoon 16', 156.8e6, 'fm', 6000]].map(([name, f, mode, hi]) => ({ name, f, mode, fil: 1, lo: 50, hi, cwW: 500, shift: 0 }));
/* the explanation of the app for another system: the browser says that it runs there */
const denied = system => ({ page: { ...FULL, mock: 'rtl,denied', init: `for (const k of ['userAgent', 'platform']) Object.defineProperty(navigator, k, { value: '${system}' }); Object.defineProperty(navigator, 'userAgentData', { value: undefined })` }, run: async p => { await p.click('[data-ctl=connectTop]'); await p.waitForSelector('dialog.usb[open]'); }, wait: 500, el: 'dialog.usb' });
/* name: { page: options, panel, run(page), wait: ms, el: only this element, marks: [selector, ...] } */
const SHOTS = {
  ontvanger: { page: FULL, run: p => p.evaluate(() => sdr.R.setSpan(1024000)), wait: 27000, marks: ['.brand', '[data-ctl=power]', '[data-ctl=freq]', '.smeter', '#top .vol', '#top .pill', '#top .con', '#bands', '#rail', '#scope', '#scope canvas:last-child', '#right', '#replay', '#status'] },
  bediening: { page: { w: 1440, h: 1660 }, wait: 5000, el: '#right' },
  dongle: { page: { ...TALL, mock: 'rtl' }, panel: 'rtl', run: p => p.evaluate(() => sdr.R.tuneTo(100e6, 'wfm')), wait: 5000, el: '#panel-rtl' },
  'dongle-ontvangst': { page: { ...FULL, mock: 'rtl' }, panel: 'rtl', run: p => p.evaluate(() => sdr.R.tuneTo(100e6, 'wfm')), wait: 27000 },
  'dongle-geen-toegang': denied('Linux'),
  'dongle-geen-toegang-windows': denied('Windows'),
  'dongle-geen-toegang-mac': denied('Macintosh'),
  frequentie: { page: FULL, run: async p => { await p.keyboard.press('f'); await p.keyboard.type('7135 lsb'); }, wait: 300, el: 'dialog[open]' },
  sneltoetsen: { page: FULL, run: p => p.keyboard.press('?'), wait: 300, el: 'dialog[open]' },
  presets: { page: FULL, panel: 'presets', wait: 1000, el: '#left' },
  geheugens: { page: { ...FULL, storage: { mems: memories } }, panel: 'memories', wait: 1000, el: '#left' },
  bandplan: { page: FULL, panel: 'bands', wait: 1000, el: '#left' },
  scanner: { page: FULL, panel: 'scanner', run: async p => { await p.evaluate(() => sdr.R.tuneTo(145.5e6, 'fm')); await p.click('[data-ctl=scanBand]'); }, wait: 9000, el: '#left' },
  beeld: { page: { w: 1440, h: 1000 }, panel: 'display', wait: 3000, el: '#left' },
  zenders: { page: FULL, panel: 'library', run: p => p.evaluate(() => { sdr.R.tuneTo(7.29e6, 'am'); sdr.R.setSpan(300000); }), wait: 27000 },
  '3d-spectrum': { page: FULL, run: p => p.click('[data-ctl=threeBar]'), wait: 27000 },
  terugkijken: { page: FULL, wait: 38000, after: p => p.click('[data-ctl=back10]') },
  diagnose: { page: { w: 1440, h: 1000 }, panel: 'info', wait: 4000, el: '#left' },
  rds: { page: FULL, panel: 'rds', wait: 1000, el: '#left' },
  tekstdecoders: { page: FULL, panel: 'text', wait: 27000 },
  'zwakke-signalen': { page: FULL, panel: 'weak', wait: 27000 },
  satellieten: { page: FULL, panel: 'sats', wait: 27000 },
  ruimteweer: { page: FULL, panel: 'weather', wait: 27000 },
  tablet: { page: { w: 768, h: 1024, touch: true }, wait: 27000 },
  telefoon: { page: { w: 390, h: 844, touch: true }, wait: 27000 },
  'telefoon-bediening': { page: { w: 390, h: 844, touch: true }, panel: 'deck', wait: 3000 },
  'telefoon-meer': { page: { w: 390, h: 844, touch: true }, panel: 'more', wait: 1000 }
};
const srv = await serve(), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] }), bench = new Bench(browser, 'chromium', srv.url);
const marks = fs.existsSync(marksFile) ? JSON.parse(fs.readFileSync(marksFile, 'utf8')) : {};
async function shot(name, s) {
  // a fast waterfall fills the picture in 25 seconds
  const p = await bench.page({ ...s.page, storage: { wfSpeed: 3, ...s.page.storage }, scale: 2, allow: /access denied|SecurityError/i });
  if (s.page.mock && !/denied/.test(s.page.mock)) await connect(p); else if (!s.page.mock) await p.click('[data-ctl=power]');
  if (s.panel) await p.evaluate(x => sdr.show(x, true), s.panel); else if (s.page.mock) await p.evaluate(() => sdr.show('receiver', true));
  if (s.run) await s.run(p);
  await sleep(s.wait); if (s.after) { await s.after(p); await sleep(400); }
  await p.evaluate(() => { document.querySelector('#toast').hidden = true; });
  if (s.marks) marks[name] = await p.evaluate(l => l.map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left / innerWidth * 100, r.top / innerHeight * 100, r.width / innerWidth * 100, r.height / innerHeight * 100].map(v => +v.toFixed(2)); }), s.marks);
  // a panel: only as high as what is in it
  const clip = s.el === '#left' ? await p.evaluate(() => { const r = document.querySelector('#left').getBoundingClientRect(), b = [...document.querySelectorAll('.panel:not([hidden]) .pbody *')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0); return { x: r.left, y: r.top, width: r.width, height: Math.min(r.height, b - r.top + 4) }; }) : undefined;
  await (s.el && !clip ? p.locator(s.el).first() : p).screenshot({ path: path.join(dir, name + '.jpg'), type: 'jpeg', quality: 85, clip });
  await p.context().close(); console.log(name, p.errors.length ? p.errors : '');
}
const list = Object.entries(SHOTS).filter(([n]) => !only.length || only.includes(n));
for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(([n, s]) => shot(n, s)));
fs.writeFileSync(marksFile, JSON.stringify(marks, null, 1) + '\n');
await browser.close(); srv.close();
