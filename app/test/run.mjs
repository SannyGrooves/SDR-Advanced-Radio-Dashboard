/* run.mjs - all checks with one command:  npm test
 *   node app/test/run.mjs [--browser chromium,firefox,webkit,msedge] [--only text] [--base http://localhost:8765/] [--strict]
 * Without --browser: every browser that is installed. --strict: a browser that is missing is a failure (used in CI).
 * --base: test a server that is running already and serves the project folder. Results are written to app/test/out/. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Bench, serve, OUT, Fail } from './lib.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, flag = n => process.argv.includes('--' + n);
const pw = createRequire(import.meta.url)('playwright');
const SUITES = [['static', 'C', 'node'], ['browser', 'A', 'all'], ['controls', 'C', 'chromium'], ['layout', 'E', 'all'], ['stations', 'C', 'all'], ['screens', 'C', 'chromium'], ['usb', 'B', 'chromium'], ['signal', 'D', 'chromium']];
const want = arg('browser', 'chromium,firefox,webkit,msedge').split(','), only = arg('only', ''), results = [];
const suites = []; for (const [n, part, where] of SUITES) { const f = new URL('./checks/' + n + '.mjs', import.meta.url); if (fs.existsSync(f)) suites.push({ n, part, where, list: (await import(f)).default }); }
fs.mkdirSync(OUT, { recursive: true });
const srv = arg('base') ? { url: arg('base'), close() {} } : await serve();

async function one(env, s, [name, fn, o], bench) {
  if (only && !(s.n + ' ' + name).includes(only)) return;
  const t = Date.now(), r = { browser: env, part: s.part, suite: s.n, name }; let timer;
  try { const limit = new Promise((_, no) => { timer = setTimeout(no, o?.ms || 150000, new Fail('took too long')); }); const v = await Promise.race([fn(bench), limit]); r.ok = true; if (typeof v === 'string') r.note = v; }
  catch (e) { r.ok = false; r.error = (e instanceof Fail ? '' : e.name + ': ') + e.message; if (!(e instanceof Fail)) r.stack = e.stack; }
  clearTimeout(timer); if (bench) await bench.done(); r.ms = Date.now() - t; results.push(r); console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${env.padEnd(8)} ${s.part} ${s.n}: ${name}${r.note ? '  (' + r.note + ')' : ''}${r.ok ? '' : '\n       ' + r.error.slice(0, 3000)}`);
}
for (const s of suites.filter(s => s.where === 'node')) for (const c of s.list) await one('node', s, c);
const versions = {};
for (const env of want) {
  const engine = env === 'msedge' ? 'chromium' : env; let make;
  try {
    make = () => pw[engine].launch(engine === 'chromium' ? { channel: env === 'msedge' ? 'msedge' : undefined, args: ['--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] } : env === 'firefox' ? { firefoxUserPrefs: { 'media.autoplay.default': 0 } } : {});
    const b = await make(); versions[env] = b.version(); await b.close();
  } catch (e) {
    const miss = /Executable doesn't exist|is not found|not installed|distribution/i.test(e.message); console.log(`${flag('strict') ? 'FAIL' : 'skip'} ${env}: ${miss ? 'not installed here' : e.message.split('\n')[0]}`); versions[env] = 'not available here'; if (flag('strict') || !miss) results.push({ browser: env, part: 'A', suite: 'browser', name: 'starts', ok: false, error: e.message.split('\n')[0] }); continue;
  }
  /* a few checks at the same time, each in its own browser; the ones about timing alone */
  const jobs = suites.filter(s => s.where === 'all' || (s.where === 'chromium' && engine === 'chromium')).flatMap(s => s.list.filter(c => !c[2]?.only || c[2].only.includes(engine)).map(c => [s, c])), par = jobs.filter(j => !j[1][2]?.alone), alone = jobs.filter(j => j[1][2]?.alone);
  const work = async list => { const b = await make(); for (let j; (j = list.shift());) await one(env, j[0], j[1], new Bench(b, env, srv.url)); await b.close(); };
  await Promise.all(Array.from({ length: +arg('jobs', process.env.CI ? 1 : 2) }, () => work(par))); await work(alone);
}
srv.close();
const bad = results.filter(r => !r.ok); fs.writeFileSync(path.join(OUT, 'results-' + (want.length === 1 ? want[0] : 'all') + '.json'), JSON.stringify({ date: new Date().toISOString(), versions, results }, null, 1));
console.log(`\n${results.length - bad.length} of ${results.length} checks passed. Browsers: ${Object.entries(versions).map(([k, v]) => k + ' ' + v).join(', ')}`); for (const r of bad) console.log(`FAIL ${r.browser} ${r.suite}: ${r.name}`);
process.exit(bad.length ? 1 : 0);
