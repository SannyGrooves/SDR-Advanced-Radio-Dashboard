/* D. known test signals through the DSP code: the picture and the sound. The mock dongle sends them (mock-usb.js) */
import { ok, near, clean, sleep, tone, strongest } from '../lib.mjs';
const at = (p, f, mode, x = {}) => p.evaluate(([f, mode, x]) => { sdr.R.tuneTo(f, mode); Object.assign(sdr.S, x); sdr.R.changed(); }, [f, mode, x]);
/* SSB and CW hear the tuning steps of the R820T: 57.6 MHz / 65536 / 16 = 55 Hz here, so at most 27.5 Hz beside it, plus
 * the 12 Hz of this measurement. SOURCE has the same limit (see missingfeatures.md) */
const TOL = { usb: 40, lsb: 40, cw: 40, cwr: 40 };
export default [
  ['the peak is at the right frequency, at every zoom', async b => { const p = await b.rtl(); await at(p, 125e6, 'am', { avg: 1 }); for (const span of [2e6, 500e3, 50e3, 10e3]) { await p.evaluate(s => sdr.R.setSpan(s), span); await sleep(900); const r = await strongest(p); near(r.f, 125e6, Math.max(r.bin * 1.5, 1), 'peak with a span of ' + span); } clean(p); }],
  ...[['wfm', 100e6, 1000], ['wfm', 100.3e6, 440], ['am', 125e6, 400], ['fm', 145.5e6, 800], ['usb', 124.999e6, 1000], ['lsb', 125.001e6, 1000], ['cw', 125e6, 600], ['cwr', 125e6, 600]].map(([m, f, hz]) => [`${m} at ${f / 1e6} MHz gives a tone of ${hz} Hz`, async b => {
    const p = await b.rtl(); await at(p, f, m); await sleep(1200); const r = await tone(p); near(r.hz, hz, TOL[m] || 12, 'tone'); ok(r.share > 0.5, 'the tone dominates', r); ok(r.peak > 0.02 && r.peak <= 1, 'level', r); clean(p);
  }]),
  ['am at 7.29 MHz with direct sampling gives a tone of 600 Hz', async b => { const p = await b.rtl(); await p.click('#left [data-ctl=direct]'); await at(p, 7.29e6, 'am'); await sleep(1400); const r = await tone(p); near(r.hz, 600, 12, 'tone'); clean(p); }],
  ['squelch, mute, notch and volume change the sound', async b => {
    const p = await b.rtl(); await at(p, 125e6, 'am'); await sleep(1000); const a = await tone(p, 400); await at(p, 125e6, 'am', { vol: -26 }); await sleep(600); const v = await tone(p, 400); near(20 * Math.log10(v.peak / a.peak), -20, 3, 'volume 20 dB lower');
    await at(p, 125e6, 'am', { vol: -6, mute: true }); await sleep(700); ok((await tone(p, 300)).peak < 1e-3, 'muted'); await at(p, 125.3e6, 'am', { mute: false, sql: true, sqlDb: 15 }); await sleep(1200); ok((await tone(p, 300)).peak < 1e-3, 'squelch closed on noise'); await at(p, 125e6, 'am'); await sleep(1000); ok((await tone(p, 300)).peak > 0.02, 'squelch opens on the signal');
    await at(p, 125e6, 'am', { sql: false, notch: true, notchHz: 400 }); await sleep(900); const n = await tone(p, 400); ok(Math.abs(n.hz - 400) > 20 || n.peak < a.peak / 4, 'notch removes the tone', n); clean(p);
  }],
  ['the meter follows the signal and the simulator has the same messages as the dongle', async b => {
    const grab = p => p.evaluate(() => new Promise(r => { const g = {}, w = sdr.DSP.w, f = e => { if (['meter', 'spec', 'wide'].includes(e.data.type)) g[e.data.type] = Object.entries(e.data).map(([k, v]) => k + ':' + (v && v.constructor ? v.constructor.name : typeof v) + (v && v.length && typeof v !== 'string' ? v.length : '')).sort(); if (Object.keys(g).length === 3) { w.removeEventListener('message', f); r([g.meter, g.spec, g.wide]); } }; w.addEventListener('message', f); }));
    const p = await b.page({ mock: 'rtl' }), s = await grab(p); await p.click('[data-ctl=connectTop]'); await p.waitForFunction(() => sdr.SRC === sdr.RTL && sdr.M.rtl); await sleep(500); const r = await grab(p); ok(JSON.stringify(s) === JSON.stringify(r), 'same messages', { s, r });
    await at(p, 125e6, 'am'); await sleep(1000); const x = await p.evaluate(() => sdr.M.raw); await at(p, 125.4e6, 'am'); await sleep(1000); const y = await p.evaluate(() => sdr.M.raw); ok(x - y > 20, 'signal is well above noise', [x, y]); clean(p);
  }],
  ['30 seconds of simulator: no drop-outs, a steady buffer, enough pictures', async b => {
    const p = await b.page(); await p.click('[data-ctl=power]'); await sleep(2500); const g = () => p.evaluate(() => ({ under: sdr.M.under, specs: sdr.M.specs, frames: sdr.SC.frames, fill: sdr.M.fill, t: performance.now(), fps: sdr.FPS.now })); const a = await g(), fills = []; for (let i = 0; i < 30; i++) { await sleep(1000); fills.push((await g()).fill); } const z = await g(), s = (z.t - a.t) / 1000;
    ok(z.under === a.under, 'interruptions', z.under - a.under); ok(Math.max(...fills) < 0.5 && Math.min(...fills) > 0.05, 'buffer', fills); ok((z.specs - a.specs) / s > 15, 'pictures per second', (z.specs - a.specs) / s); clean(p); return `${((z.specs - a.specs) / s).toFixed(1)} spectra/s, ${z.fps} fps, buffer ${Math.min(...fills).toFixed(2)}-${Math.max(...fills).toFixed(2)} s`;
  }, { alone: true }]
];
