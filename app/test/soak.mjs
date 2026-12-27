/* soak.mjs - D, the long run:  npm run soak  [-- --minutes 10]
 * The simulator plays while the checks tune, zoom and switch modes now and then. Passes when nothing grows and the sound never
 * stops. A second page does the same with the mock dongle and counts dropped samples. Writes app/test/out/soak.json. */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { Bench, serve, sleep, connect, OUT } from './lib.mjs';
const i = process.argv.indexOf('--minutes'), minutes = i < 0 ? 10 : +process.argv[i + 1], { chromium } = createRequire(import.meta.url)('playwright');
const srv = await serve(), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc'] }), bench = new Bench(browser, 'chromium', srv.url);
/* memory of all processes of this browser, with the workers in it (Linux and macOS) */
const rss = () => { try { return Math.round(execSync('ps -eo rss=,args=', { maxBuffer: 1e8 }).toString().split('\n').filter(l => /chrom/i.test(l) && /--type=renderer/.test(l)).reduce((a, l) => a + parseInt(l), 0) / 1024); } catch (e) { return 0; } };
async function run(kind) {
  const p = await bench.page({ mock: 'rtl' }); if (kind === 'rtl') await connect(p); else await p.click('[data-ctl=power]');
  await sleep(4000); const cdp = await p.context().newCDPSession(p);
  const get = async () => { await cdp.send('HeapProfiler.collectGarbage'); const x = await p.evaluate(() => ({ t: performance.now(), under: sdr.M.under, dropped: sdr.M.rtl?.dropped ?? 0, specs: sdr.M.specs, frames: sdr.SC.frames, fps: sdr.FPS.now, long: sdr.FPS.long, fill: sdr.M.fill, restarts: sdr.DSP.restarts, rows: sdr.SC.rows.length, heap: performance.memory.usedJSHeapSize, nodes: document.querySelectorAll('*').length })); x.jsHeap = (await cdp.send('Runtime.getHeapUsage')).usedSize; x.rss = rss(); return x; };
  const list = [await get()], end = Date.now() + minutes * 60000; let n = 0;
  while (Date.now() < end) {
    await sleep(Math.min(15000, Math.max(0, end - Date.now()))); list.push(await get()); n++;
    await p.evaluate(n => { const f = [100e6, 125e6, 145.5e6, 100.3e6][n % 4]; sdr.R.tuneTo(f, ['wfm', 'am', 'fm', 'wfm'][n % 4]); sdr.R.setSpan([2e6, 200e3, 50e3][n % 3]); sdr.show(['receiver', 'display', 'scanner'][n % 3], true); }, n);
  }
  const a = list[0], z = list.at(-1), at = s => list.find(x => (x.t - a.t) / 1000 >= s) || z, warm = at(90), s = (z.t - a.t) / 1000, half = list.filter(x => x.t > warm.t);
  return { kind, seconds: Math.round(s), interruptions: z.under - a.under, dropped: z.dropped - a.dropped, blocksOf32ms: kind === 'rtl' ? Math.round(s / 0.032) : 0, specsPerSecond: +((z.specs - a.specs) / s).toFixed(1), drawnPerSecond: +((z.frames - a.frames) / s).toFixed(1), fpsMin: Math.min(...list.map(x => x.fps)), longFrames: z.long - a.long, bufferMin: +Math.min(...list.map(x => x.fill)).toFixed(3), bufferMax: +Math.max(...list.map(x => x.fill)).toFixed(3),
    heapWarmMB: +(warm.jsHeap / 1e6).toFixed(1), heapEndMB: +(z.jsHeap / 1e6).toFixed(1), heapMaxMB: +(Math.max(warm.jsHeap, ...half.map(x => x.jsHeap)) / 1e6).toFixed(1), allRenderersWarmMB: warm.rss, allRenderersEndMB: z.rss, rowsEnd: z.rows, nodesStart: a.nodes, nodesEnd: z.nodes, memoryEveryMinuteMB: list.filter((x, i) => i % 4 === 0).map(x => x.rss), restarts: z.restarts, errors: p.errors };
}
const out = await Promise.all([run('sim'), run('rtl')]); await browser.close(); srv.close(); const bad = [];
for (const r of out) { const t = (v, s) => { if (!v) bad.push(r.kind + ': ' + s); }; if (r.kind === 'sim') t(r.interruptions === 0, 'the sound was interrupted ' + r.interruptions + ' times'); t(r.bufferMax < 0.5, 'the delay grows'); t(r.heapEndMB < r.heapWarmMB + 8, 'memory grows'); t(r.allRenderersEndMB < r.allRenderersWarmMB * 1.2 + 40, 'memory of the browser grows'); t(!r.errors.length, 'errors'); t(!r.restarts, 'the DSP worker was restarted'); t(r.specsPerSecond > 12, 'too few spectra'); t(r.dropped <= r.blocksOf32ms * 0.001, 'dropped samples'); }
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'soak.json'), JSON.stringify({ date: new Date().toISOString(), browser: 'chromium', minutes, passed: !bad.length, bad, out }, null, 1)); console.log(JSON.stringify(out, null, 1)); console.log(bad.length ? 'FAIL ' + bad.join('; ') : 'ok   ' + minutes + ' minutes'); process.exit(bad.length ? 1 : 0);
