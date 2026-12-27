/* run.mjs - tests of the radio service and of the dashboard that uses it, with a simulated dongle:  npm run test:pi
 *   node pi/test/run.mjs [--browser chromium,firefox,webkit] [--only text] [--part service|browser] [--port N] */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fake } from './fake-rtl-tcp.mjs';
import { ok, same, near, sleep, tone, ROOT } from '../../app/test/lib.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PI = path.join(ROOT, 'pi'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdr-pi-')), sock = path.join(dir, 'c.sock'), PORT = +arg('port', 18443), URL_ = 'https://localhost:' + PORT + '/';
const dongle = await fake(); let service, said = '', password = '';
const cli = (...w) => { const r = spawnSync('bash', [path.join(PI, 'server-cli.sh'), ...w], { env: { ...process.env, SDR_SOCKET: sock }, encoding: 'utf8' }); return { code: r.status, out: (r.stdout + r.stderr).trim() }; };
const until = async (f, what, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return; await sleep(100); } throw new Error('never: ' + what); };
async function up() {
  service = spawn('python3', [path.join(PI, 'sdr-pi.py'), '--data', path.join(dir, 'data'), '--socket', sock, '--port', PORT, '--rtl-tcp', '127.0.0.1:' + dongle.port, '--max-clients', '3']);
  service.stdout.on('data', d => { said += d; }); service.stderr.on('data', d => { said += d; }); await until(() => /tuner R820T/.test(cli('status').out) && !/no reception/.test(cli('status').out), 'reception');
}
const down = () => new Promise(r => { service.on('close', r); service.kill('SIGTERM'); });
/* a request without a browser */
function req(p, { method = 'GET', body, cookie, headers = {}, mod = https, stream } = {}) {
  return new Promise((res, rej) => {
    const r = mod.request({ host: '127.0.0.1', port: PORT, path: p, method, rejectUnauthorized: false, agent: false, headers: { Host: 'localhost:' + PORT, ...(cookie ? { Cookie: cookie } : {}), ...(body != null ? { 'Content-Length': Buffer.byteLength(body) } : {}), ...headers } }, m => {
      if (stream && m.statusCode === 200) { res({ code: 200, m, stop: () => r.destroy() }); return; }
      const all = []; m.on('data', d => all.push(d)); m.on('end', () => res({ code: m.statusCode, headers: m.headers, text: Buffer.concat(all).toString() }));
    }); r.on('error', rej); if (body != null) r.write(body); r.end();
  });
}
const login = async (pw = password) => { const r = await req('/login', { method: 'POST', body: 'password=' + encodeURIComponent(pw) }); return { ...r, cookie: (r.headers['set-cookie'] || [''])[0].split(';')[0], raw: (r.headers['set-cookie'] || [''])[0] }; };
const X = { 'X-SDR': '1' }, order = (cookie, line, headers = X) => req('/api/command', { method: 'POST', cookie, headers, body: JSON.stringify({ line }) });

const SERVICE = [
  ['nobody gets in without a password', async () => {
    same((await login('')).code, 401, 'empty'); same((await login('x')).code, 401, 'no password was made yet');
    for (const p of ['/js/engine.js', '/api/state', '/api/stream', '/ui/main.js']) same((await req(p)).code, 401, p);
    same((await order('', 'status')).code, 401, 'command'); ok(/Wachtwoord/.test((await req('/')).text), 'login page');
  }],
  ['password over SSH, login, cookie', async () => {
    const r = cli('password'); password = /New password: (\S+)/.exec(r.out)?.[1]; ok(/^\w{5}-\w{5}-\w{5}$/.test(password), 'password', r.out);
    ok(!fs.readFileSync(path.join(dir, 'data/login.json'), 'utf8').includes(password) && !said.includes(password), 'not on the disk or in the log'); same(fs.statSync(path.join(dir, 'data/login.json')).mode & 0o77, 0, 'rights of the login file'); same(fs.statSync(path.join(dir, 'data/key.pem')).mode & 0o77, 0, 'rights of the key');
    const l = await login(); same(l.code, 303, 'login'); ok(/HttpOnly; Secure; SameSite=Strict/.test(l.raw), 'cookie', l.raw); const p = await req('/', { cookie: l.cookie }); ok(p.text.includes('data-server="pi"'), 'the dashboard'); ok(!fs.readFileSync(path.join(dir, 'data/login.json'), 'utf8').includes(l.cookie.slice(4)), 'only a hash of the session is kept');
  }],
  ['other web sites, the password and files outside the app are refused', async () => {
    const { cookie } = await login(); same((await order(cookie, 'status', {})).code, 403, 'without the header'); same((await order(cookie, 'status', { ...X, Origin: 'https://evil.example' })).code, 403, 'other origin');
    const r = await order(cookie, 'password'); same(r.code, 400, 'password in the browser'); for (const p of ['/../pi/sdr-pi.py', '/%2e%2e/pi/sdr-pi.py', '/tools/sdr-server.py', '/test/run.mjs', '/.run/x.js', '/ui']) same((await req(p, { cookie })).code, 404, p);
    same((await req('/api/set', { method: 'POST', cookie, headers: X, body: 'x'.repeat(5000) })).code, 413, 'too large'); same((await req('/api/set', { method: 'POST', cookie, headers: X, body: '[1]' })).code, 400, 'not an object');
    for (const set of [{ f: 'x' }, { f: 1e99 }, { mode: '__class__' }, { mode: [] }, { width: 1 }, { lock: 1 }, { rate: 5 }, { bias: 1 }, null]) same((await req('/api/set', { method: 'POST', cookie, headers: X, body: JSON.stringify({ set }) })).code, 400, JSON.stringify(set));
  }],
  ['http goes to https', async () => { const r = await req('/', { mod: http }); same([r.code, r.headers.location], [301, 'https://localhost:' + PORT + '/'], 'redirect'); }],
  ['commands reach the dongle', async () => {
    const { log } = dongle.st; log.length = 0; const run = (l, want) => { const r = cli(...l.split(' ')); ok(r.code === 0 && want.test(r.out), l, r); };
    run('tune 125 am', /^125 MHz AM, width 6000/); await sleep(200); near(dongle.st.center, 125e6, 921600, 'tuned near'); ok(Math.abs(dongle.st.center - 125e6) > 4000, 'beside the middle'); const c = dongle.st.center; run('up 2', /^125.01 MHz/); await sleep(100); same(dongle.st.center, c, 'stays inside the window');
    run('145,5', /^145.5 MHz/); run('mode nfm', /FM, width 12000/); run('width 7k', /7000/); run('gain 29.7', /29.7 dB/); run('ppm -3', /-3/); run('squelch 12', /12 dB/); run('squelch off', /off/); run('bias on', /voltage/); run('bias off', /off/); run('rate 1.024', /1.024/); run('gain auto', /auto/); run('rate 2.048', /2.048/); run('ppm 0', /0/); await sleep(200);
    for (const x of [['gain', 297], ['ppm', -3], ['bias', 1], ['bias', 0], ['rate', 1024000], ['manual', 0]]) ok(log.some(l => l[0] === x[0] && l[1] === x[1]), 'sent ' + x, log);
    for (const l of ['tune 5', 'tune 7135k', 'tune x', 'mode xyz', 'gain 99', 'gain nan', 'width 1', 'nonsense', 'do_status', 'set 1', 'run x', 'tune']) same(cli(...l.split(' ')).code, 1, l); ok(/direct on/.test(cli('tune', '7135k').out), 'says how to get short wave'); ok(/open it in a browser/.test(cli('scan').out), 'scan needs a dashboard'); run('help', /password/); run('tune 100 wfm', /100 MHz WFM/);
  }],
  ['the stream has the signal in real time, with room for a fixed number of listeners', async () => {
    const { cookie } = await login(), s = await req('/api/stream?id=a', { cookie, stream: true }); let n = 0; s.m.on('data', d => { n += d.length; }); await sleep(1000); n = 0; await sleep(4000); near(n / 4 / 4096000, 1, 0.08, 'bytes a second');
    const more = [await req('/api/stream', { cookie, stream: true }), await req('/api/stream', { cookie, stream: true })]; for (const x of more) x.m.on('data', () => {}); same((await req('/api/stream', { cookie, stream: true })).code, 503, 'one too many'); ok(/listening: 3 of at most 3/.test(cli('status').out), 'status');
    for (const x of [s, ...more]) x.stop(); await until(() => /listening: 0/.test(cli('status').out), 'gone');
  }],
  ['a listener that is too slow misses blocks, others do not', async () => {
    const { cookie } = await login(), slow = await req('/api/stream?id=slow', { cookie, stream: true }), fast = await req('/api/stream?id=fast', { cookie, stream: true }); slow.m.pause(); fast.m.on('data', () => {}); await sleep(5000); const l = cli('clients').out.split('\n').map(x => +/(\d+) blocks/.exec(x)[1]); slow.stop(); fast.stop(); ok(l[0] > 20 && l[1] === 0, 'missed', l);
  }],
  ['guessing the password is slowed down', async () => { let r; for (let i = 0; i < 6; i++) r = await login('wrong' + i); same(r.code, 429, 'after some tries'); same((await login()).code, 429, 'also for the right one, for a while'); }],
  ['settings and logins survive a restart; a new password ends every login', async () => {
    await down(); await up(); ok(/^100 MHz WFM/.test(cli('status').out), 'frequency', cli('status').out); const { cookie } = await login(); same((await req('/api/state', { cookie })).code, 200, 'in'); await down(); await up(); same((await req('/api/state', { cookie })).code, 200, 'still in');
    const s = await req('/api/stream', { cookie, stream: true }); let end = false; s.m.on('data', () => {}); s.m.on('close', () => { end = true; }); s.m.on('error', () => {}); password = /New password: (\S+)/.exec(cli('password').out)[1]; same((await req('/api/state', { cookie })).code, 401, 'out'); await until(() => end, 'the stream ends');
  }],
  ['the command line works without a terminal service and keeps going after Ctrl+C in tmux', async () => {
    if (spawnSync('tmux', ['-V']).error) return 'tmux is not installed: skipped';
    const env = { ...process.env, SDR_SOCKET: sock, TMUX: '', TMUX_TMPDIR: dir, TERM: 'xterm' }, tm = (...a) => spawnSync('tmux', a, { env, encoding: 'utf8' }), screen = () => tm('capture-pane', '-p', '-t', 'sdr').stdout;
    // two terminals, one after the other, as with two SSH connections
    const term = () => spawn('script', ['-qec', 'bash ' + path.join(PI, 'server-cli.sh'), '/dev/null'], { env, stdio: ['pipe', 'ignore', 'ignore'] });
    const a = term(); await until(() => /sdr>/.test(screen()), 'the prompt'); tm('send-keys', '-t', 'sdr', 'gain 20', 'Enter'); await until(() => /gain 20 dB/.test(screen()), 'answer'); tm('send-keys', '-t', 'sdr', 'C-c'); a.kill('SIGHUP'); await sleep(500); ok(/gain 20 dB/.test(screen()), 'still there after the connection ended');
    const b = term(); await until(() => tm('list-clients').stdout.trim(), 'connected again'); ok(/gain 20 dB/.test(screen()), 'the same screen'); tm('send-keys', '-t', 'sdr', 'exit', 'Enter'); await until(() => !tm('list-clients').stdout.trim(), 'exit leaves'); await until(() => /sdr>/.test(screen()), 'and it keeps running'); b.kill(); tm('kill-server');
  }]
];

let browser; const pages = [];
async function page({ allow = null, w = 1280, h = 800 } = {}) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: w, height: h } }), p = await ctx.newPage(); pages.push(ctx); p.errors = [];
  p.on('console', m => { if (m.type() === 'error' && !(allow && allow.test(m.text()))) p.errors.push(m.text()); }); p.on('pageerror', e => p.errors.push(String(e.stack || e)));
  await p.goto(URL_); await p.fill('#p', password); await p.click('button'); await p.waitForFunction(() => window.sdrStarted && sdr.SRC === sdr.RTL && sdr.M.rtl, null, { timeout: 12000 }); return p;
}
const clean = p => same(p.errors, [], 'errors in the browser'), get = (p, f) => p.evaluate(f);
const BROWSER = [
  ['login, connects by itself, and the sound is right', async () => {
    cli('tune', '100', 'wfm'); const p = await page(); await p.click('[data-ctl=power]'); await p.waitForFunction(() => sdr.A.peak > 0.01, null, { timeout: 10000 }); await sleep(1500); const t = await tone(p); near(t.hz, 1000, 15, 'tone'); ok(t.share > 0.8, 'clean', t);
    const u = await get(p, () => sdr.M.under); await sleep(5000); ok(await get(p, () => sdr.M.under) - u <= 0, 'no interruptions in 5 seconds', await get(p, () => [sdr.M.under, sdr.M.rtl])); same(await get(p, () => sdr.RTL.mode), 'net', 'mode'); ok(await get(p, () => sdr.A.kind) === 'AudioWorklet', 'sound method'); clean(p); return 'tone ' + t.hz.toFixed(0) + ' Hz';
  }],
  ['every device shows the same station, without tuning against each other', async () => {
    const a = await page(), b = await page({ w: 390, h: 800 }); await get(a, () => sdr.R.tuneTo(125e6, 'am')); await b.waitForFunction(() => sdr.S.f === 125e6 && sdr.S.mode === 'am'); await b.waitForFunction(() => sdr.M.snr > 15, null, { timeout: 8000 });
    await get(b, () => { sdr.R.changeWidth(8000); }); await a.waitForFunction(() => sdr.S.hi === 4000); cli('tune', '100.3', 'wfm'); for (const p of [a, b]) await p.waitForFunction(() => sdr.S.f === 100.3e6 && sdr.S.mode === 'wfm'); await get(a, () => { sdr.R.zoom(0.25); }); await get(b, () => { sdr.R.zoom(0.1); sdr.S.vol = -20; sdr.R.changed(); }); await sleep(1000);
    dongle.st.log.length = 0; const rev = JSON.stringify(await get(a, () => sdr.RTL.now.rev)); await sleep(2000); same([dongle.st.log, JSON.stringify(await get(a, () => sdr.RTL.now.rev))], [[], rev], 'quiet when nobody does anything'); ok(await get(a, () => sdr.S.vol) !== -20, 'volume is of each device');
    await get(a, () => { for (let i = 0; i < 40; i++) setTimeout(() => sdr.R.tuneBy(1), i * 15); }); await sleep(2500); same(await get(a, () => sdr.S.f), 104.3e6, 'fast tuning'); same(await get(b, () => sdr.S.f), 104.3e6, 'the other follows'); ok(/^104.3 MHz/.test(cli('status').out), 'and the service'); clean(a); clean(b);
  }],
  ['settings of the dongle', async () => {
    const p = await page(); dongle.st.log.length = 0; await get(p, () => { sdr.R.rtlSetGain(28); sdr.R.rtlSetPpm(4); sdr.R.rtlSetRate(1024000); }); await until(() => ['gain:280', 'ppm:4', 'rate:1024000'].every(x => dongle.st.log.some(l => l.join(':') === x)), 'sent'); await p.waitForFunction(() => sdr.RTL.rate === 1024000 && sdr.S.rtlRate === 1024000); await sleep(2500); near(await get(p, () => sdr.M.rtl.rate), 1024000, 90000, 'measured rate'); cli('rate', '2.048'); await p.waitForFunction(() => sdr.S.rtlRate === 2048000); cli('ppm', '0'); cli('gain', 'auto'); clean(p);
  }],
  ['command line in the browser', async () => {
    const p = await page(); await get(p, () => sdr.show('cli', true)); const run = async s => { await p.fill('[data-ctl=cliInput]', s); await p.press('[data-ctl=cliInput]', 'Enter'); }, out = re => p.waitForFunction(r => new RegExp(r).test(document.querySelector('[data-out=cli]').textContent), re, { timeout: 5000 });
    await run('125 am'); await out('125 MHz AM'); await p.waitForFunction(() => sdr.S.f === 125e6); await run('<b>x'); await out('unknown command: <b>x'); await run('password'); await out('only over SSH'); await run('100 wfm'); await run('scan'); await out('sent to the dashboard'); await p.waitForFunction(() => sdr.S.scan === 1); await run('stop'); await p.waitForFunction(() => sdr.S.scan === 0); await p.press('[data-ctl=cliInput]', 'ArrowUp'); same(await p.inputValue('[data-ctl=cliInput]'), 'stop', 'previous command');
    fs.mkdirSync(path.join(ROOT, 'app/test/out'), { recursive: true }); await p.screenshot({ path: path.join(ROOT, 'app/test/out/pi-cli.png') }); const rest = p.errors.filter(e => !/400/.test(e)); same(rest, [], 'errors');
  }],
  ['the scanner finds the stations over the network', async () => { const p = await page(); await get(p, () => { sdr.R.tuneTo(99.5e6, 'wfm'); }); await sleep(600); await get(p, () => { document.querySelector('[data-panel-btn=scanner]').click(); document.querySelector('[data-ctl=scanBand]').click(); }); await p.waitForFunction(() => sdr.S.scan === 1 && Math.abs(sdr.S.f - 100e6) < 1000 && performance.now() < sdr.SCN.hold, null, { timeout: 20000 }); await get(p, () => { document.querySelector('[data-ctl=scanStop]').click(); }); clean(p); }],
  ['the dongle stops: a message, and it comes back by itself', async () => { const p = await page({ allow: /RTL-SDR/ }); dongle.st.quiet = true; await p.waitForFunction(() => sdr.SRC === sdr.SIM && sdr.USB.lost, null, { timeout: 15000 }); ok(/Raspberry Pi/.test(await get(p, () => sdr.USB.lost.text)), 'message'); ok(/no reception/.test(cli('status').out), 'status'); dongle.st.quiet = false; await p.waitForFunction(() => sdr.SRC === sdr.RTL, null, { timeout: 40000 }); clean(p); }],
  ['the service restarts: the page connects again without a new login', async () => { const p = await page({ allow: /RTL-SDR|ERR_|NetworkError|Could not connect|Load failed|Failed to load/i }); await down(); await p.waitForFunction(() => sdr.SRC === sdr.SIM, null, { timeout: 15000 }); await up(); await p.waitForFunction(() => sdr.SRC === sdr.RTL && sdr.M.rtl, null, { timeout: 30000 }); clean(p); }]
];

const only = arg('only', ''), results = [];
async function test(env, [name, fn]) {
  if (only && !name.includes(only) && !/password over/.test(name)) return; const t = Date.now(); let bad = '', note = '';
  try { note = await fn() || ''; } catch (e) { bad = e.message; if (process.argv.includes('--stack')) bad += e.stack; }
  for (const c of pages.splice(0)) await c.close().catch(() => {}); dongle.st.quiet = false; results.push(!bad); console.log(`${bad ? 'FAIL' : 'ok  '} ${env.padEnd(8)} ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)${note ? ' ' + note : ''}${bad ? '\n       ' + bad.slice(0, 2000) : ''}`);
}
await up();
const part = arg('part', '');      // service or browser: they can run next to each other with another --port
if (part === 'browser') password = /New password: (\S+)/.exec(cli('password').out)[1]; else for (const x of SERVICE) await test('service', x);
const pw = createRequire(import.meta.url)('playwright');
for (const env of arg('browser', 'chromium').split(',').filter(() => part !== 'service')) {
  browser = await pw[env].launch(env === 'chromium' ? { args: ['--autoplay-policy=no-user-gesture-required'] } : env === 'firefox' ? { firefoxUserPrefs: { 'media.autoplay.default': 0 } } : {}); for (const x of BROWSER) await test(env, x); await browser.close();
}
await down(); dongle.close(); const n = results.filter(x => !x).length;
if (n) console.log('--- messages of the service\n' + said.split('\n').slice(-40).join('\n')); fs.rmSync(dir, { recursive: true, force: true }); console.log(`${results.length - n} of ${results.length} passed`); process.exit(n ? 1 : 0);
