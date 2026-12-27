/* images-pi.mjs - makes the pictures for the Raspberry Pi manual in docs/images/:  node docs/src/images-pi.mjs
 * The real service runs here, with a simulated dongle. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { fake } from '../../pi/test/fake-rtl-tcp.mjs';
import { ROOT, sleep } from '../../app/test/lib.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdr-img-')), sock = path.join(tmp, 's'), out = n => ({ path: path.join(ROOT, 'docs/images', n + '.jpg'), type: 'jpeg', quality: 85 });
const dongle = await fake(), service = spawn('python3', [path.join(ROOT, 'pi/sdr-pi.py'), '--data', path.join(tmp, 'data'), '--socket', sock, '--port', '18477', '--rtl-tcp', '127.0.0.1:' + dongle.port], { stdio: 'ignore' });
const cli = (...a) => spawnSync('bash', [path.join(ROOT, 'pi/server-cli.sh'), ...a], { env: { ...process.env, SDR_SOCKET: sock }, encoding: 'utf8' }).stdout;
await sleep(3000); const password = /New password: (\S+)/.exec(cli('password'))[1]; cli('tune', '100', 'wfm');
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(width, height, login) {
  const p = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width, height }, deviceScaleFactor: 2, hasTouch: width < 500, isMobile: width < 500 })).newPage();
  await p.goto('https://localhost:18477/'); if (login) { await p.fill('#p', 'voorbeeld'); await p.screenshot(out(login)); }
  await p.fill('#p', password); await p.click('button'); await p.waitForFunction(() => window.sdr && sdr.SRC === sdr.RTL && sdr.M.rtl); await p.click('[data-ctl=power]'); return p;
}
const desk = await open(1440, 900), phone = await open(390, 700, 'pi-inloggen');
await sleep(27000);
for (const [p, n] of [[desk, 'pi-ontvanger'], [phone, 'pi-telefoon']]) { await p.evaluate(() => { document.querySelector('#toast').hidden = true; }); await p.screenshot(out(n)); }
await browser.close(); service.kill(); dongle.close(); fs.rmSync(tmp, { recursive: true, force: true }); process.exit();
