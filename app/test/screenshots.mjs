/* screenshots.mjs - makes the pictures in docs/screenshots/:  npm run shots
 * All of them show the simulator, or the mock dongle where the name says so. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Bench, serve, sleep, connect, ROOT } from './lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), dir = path.join(ROOT, 'docs/screenshots'); fs.mkdirSync(dir, { recursive: true });
const srv = await serve(), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] }), b = new Bench(browser, 'chromium', srv.url);
const LIST = [
  ['receiver', { w: 1440, h: 900 }, 'receiver', () => sdr.R.setSpan(1024000), 45000], ['spectrum-3d', { w: 1440, h: 900 }, 'receiver', () => document.querySelector('[data-ctl=threeBar]').click(), 9000], ['shortwave-library', { w: 1440, h: 900 }, 'library', () => { sdr.R.tuneTo(7.29e6, 'am'); sdr.R.setSpan(300000); }, 14000],
  ['rtl-sdr-mock', { w: 1440, h: 900, mock: 'rtl' }, 'rtl', () => sdr.R.tuneTo(100e6, 'wfm'), 14000], ['scanner', { w: 1440, h: 900 }, 'scanner', () => { sdr.R.tuneTo(145.5e6, 'fm'); document.querySelector('[data-ctl=scanBand]').click(); }, 9000], ['text-decoders', { w: 1440, h: 900 }, 'text', null, 5000], ['weak-signals', { w: 1440, h: 900 }, 'weak', null, 5000], ['satellites', { w: 1440, h: 900 }, 'sats', null, 5000], ['space-weather', { w: 1440, h: 900 }, 'weather', null, 5000], ['rds', { w: 1440, h: 900 }, 'rds', null, 5000], ['diagnosis', { w: 1440, h: 900 }, 'info', null, 5000],
  ['tablet', { w: 768, h: 1024, touch: true }, 'receiver', null, 12000], ['phone', { w: 390, h: 844, touch: true }, 'receiver', null, 12000], ['phone-controls', { w: 390, h: 844, touch: true }, 'deck', null, 6000]
];
const one = async ([name, o, panel, fn, ms]) => { const p = await b.page({ ...o, scale: 2 }); if (o.mock) await connect(p); else await p.click('[data-ctl=power]'); await p.evaluate(x => sdr.show(x, true), panel); if (fn) await p.evaluate(fn); await sleep(ms); await p.evaluate(() => { document.querySelector('#toast').hidden = true; }); await p.screenshot({ path: path.join(dir, name + '.png') }); await p.context().close(); console.log(name, p.errors); };
for (let i = 0; i < LIST.length; i += 2) await Promise.all(LIST.slice(i, i + 2).map(one));
await browser.close(); srv.close();
