/* A. browsers: starts, simulator, features that are missing */
import { ok, same, clean, sleep, APP } from '../lib.mjs';
export default [
  ['the app starts, the simulator runs and the sound plays', async b => {
    const p = await b.page(); await p.click('[data-ctl=power]'); await p.waitForFunction(() => sdr.S.power && sdr.A.ctx?.state === 'running' && sdr.A.peak > 0.01, null, { timeout: 15000 });
    const a = await p.evaluate(() => sdr.M.specs); await sleep(2000); const r = await p.evaluate(() => ({ specs: sdr.M.specs, kind: sdr.A.kind, pill: document.querySelector('[data-ctl=sourcePill]').textContent, rate: sdr.M.rateMeas }));
    ok(r.specs - a > 20, 'pictures keep coming', r.specs - a); same(r.pill, 'SIMULATIE', 'the simulation is labelled'); ok(r.rate > 0.9 * 1024000, 'rate', r.rate); clean(p);
  }],
  ['everything the page loads comes from app/ on its own server', async b => { const p = await b.page(); await p.evaluate(() => sdr.show('library', true)); await sleep(1500); const bad = p.loaded.filter(u => !u.startsWith(b.base + 'app/') && !u.startsWith('data:') && !u.startsWith('blob:')); same(bad, [], 'other addresses'); clean(p); }],
  ['without WebUSB: a clear message, and the simulator goes on', async b => {
    const p = await b.page({ init: () => { if ('usb' in Navigator.prototype) delete Navigator.prototype.usb; } }); await sleep(300);
    ok(/Chrome of Edge/.test(await p.textContent('#toast')), 'message at the start', await p.textContent('#toast')); await p.click('[data-ctl=sourcePill]'); await p.click('[data-ctl=connect]');
    const e = p.locator('[data-out=usbError]'); await e.waitFor(); same(await e.getAttribute('data-kind'), 'nousb', 'reason'); ok(/Chrome of Edge/.test(await e.textContent()), 'names Chrome and Edge'); const n = await p.evaluate(() => sdr.M.specs); await sleep(700); ok(await p.evaluate(() => sdr.M.specs) > n, 'the simulator goes on'); clean(p);
  }],
  ['not a secure context: explains https and localhost', async b => { const p = await b.page({ init: () => { Object.defineProperty(window, 'isSecureContext', { value: false }); } }); await p.evaluate(() => sdr.show('rtl', true)); await p.click('[data-ctl=connect]'); const e = p.locator('[data-out=usbError]'); await e.waitFor(); same(await e.getAttribute('data-kind'), 'insecure', 'reason'); ok(/localhost/.test(await e.textContent()), 'how to start'); clean(p); }],
  ['without AudioWorklet: the fallback plays', async b => { const p = await b.page({ init: () => { delete window.AudioWorkletNode; } }); await p.click('[data-ctl=power]'); await p.waitForFunction(() => sdr.A.kind === 'ScriptProcessor' && sdr.A.peak > 0.01, null, { timeout: 15000 }); clean(p); }],
  ['without WebGL 2: 3D is off with the reason, the rest works', async b => { const p = await b.page({ init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; } }); const x = p.locator('[data-ctl=threeBar]'); ok(await x.isDisabled(), '3D button is disabled'); ok(/WebGL 2/.test(await x.getAttribute('title')), 'reason'); await p.keyboard.press('d'); ok(/WebGL 2/.test(await p.textContent('#toast')), 'message'); clean(p); }],
  ['without Web Audio: a message, the picture works', async b => { const p = await b.page({ init: () => { delete window.AudioContext; delete window.webkitAudioContext; } }); await p.click('[data-ctl=power]'); ok(/Web Audio/.test(await p.textContent('#toast')), 'message'); clean(p); }],
  ['without Web Workers: a message instead of an empty screen', async b => { const p = await b.page({ start: false, allow: /./, init: () => { delete window.Worker; } }); await p.waitForSelector('#boot:not([hidden]) h1'); ok(/te oud/.test(await p.textContent('#boot')), 'message', await p.textContent('#boot')); }],
  ['without localStorage: works, and says that nothing is kept', async b => { const p = await b.page({ init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } }); } }); await p.evaluate(() => sdr.show('memories', true)); await p.click('[data-ctl=memStore]'); ok(/Bewaren lukt niet/.test(await p.textContent('#toast')), 'message'); clean(p); }],
  ['opened as a file: explains how to start', async b => {
    const p = await (await b.browser.newContext()).newPage(); await p.goto('file://' + APP + '/index.html'); await p.waitForSelector('#boot:not([hidden]) h1', { timeout: 10000 }); const s = await p.textContent('#boot'); await p.context().close(); ok(/bestand/.test(s) && /sdr-server\.py/.test(s), 'message', s);
  }],
  ['the DSP worker is replaced when it stops', async b => { const p = await b.page({ allow: /DSP worker/ }); await p.click('[data-ctl=power]'); await sleep(1000); await p.evaluate(() => sdr.DSP.w.terminate()); await p.waitForFunction(() => sdr.DSP.restarts > 0 && performance.now() - sdr.M.at < 300 && sdr.A.peak > 0.01, null, { timeout: 20000 }); clean(p); }]
];
