/* B. the RTL-SDR over WebUSB, with the mock dongle. Chromium only: other browsers have no WebUSB */
import { ok, same, near, clean, sleep, connect, REF } from '../lib.mjs';
const usb = p => p.evaluate(() => ({ src: sdr.SRC.kind, state: sdr.RTL.state, mode: sdr.RTL.mode, tuner: sdr.RTL.tunerName, busy: sdr.USB.busy, kind: sdr.USB.error?.kind }));
const mock = async (p, main) => main ? p.evaluate(() => __mockUsb.state()) : (await p.evaluate(() => __mockUsb.ask())).state;
const drag = (p, ctl, v) => p.evaluate(([c, v]) => { const e = document.querySelector('#left [data-ctl=' + c + ']'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [ctl, v]);
const pick = (p, ctl, i) => p.locator('#left [data-ctl=' + ctl + ']').selectOption({ index: i });
const errKind = async (b, m, allow = /RTL-SDR/) => { const p = await b.page({ mock: m, allow }); await p.click('[data-ctl=connectTop]'); await p.waitForFunction(() => sdr.USB.error, null, { timeout: 45000 }); ok(await p.locator('dialog.usb[open]').isVisible(), 'the explanation is on the screen'); const r = { kind: await p.evaluate(() => sdr.USB.error.kind), text: await p.textContent('dialog.usb'), p }; same((await usb(p)).src, 'sim', 'the simulator goes on'); clean(p); return r; };

export default [
  ...[['rtl', 0x2838, 'R820T/R820T2'], ['rtl,pid:2832', 0x2832, 'R820T/R820T2'], ['r828d', 0x2838, 'R828D'], ['v4', 0x2838, 'R828D (RTL-SDR Blog V4)'], ['v4,pid:2832', 0x2832, 'R828D (RTL-SDR Blog V4)']].map(([m, pid, tuner]) => [`connects with ${m} (0bda:${pid.toString(16)})`, async b => {
    const p = await b.rtl(m); const u = await usb(p); same([u.src, u.state, u.mode, u.tuner], ['rtl', 'open', 'worker', tuner], 'connected'); same(await p.evaluate(() => sdr.RTL.dev.productId), pid, 'USB id');
    await p.waitForFunction(() => sdr.A.peak > 0.01, null, { timeout: 8000 }); ok(/RTL-SDR/.test(await p.textContent('[data-ctl=sourcePill]')), 'status in the top bar'); const s = await mock(p); near(s.center, await p.evaluate(() => sdr.RTL.center), 200, 'the dongle is tuned to the window'); clean(p);
  }]),
  ['disconnect goes back to the simulator, connect works again', async b => { const p = await b.rtl(); await p.click('[data-ctl=disconnect]'); await p.waitForFunction(() => sdr.SRC === sdr.SIM && sdr.RTL.state === 'idle'); await sleep(400); same((await p.evaluate(() => __mockUsb.ask())).opened, false, 'the device is closed'); same(await p.textContent('[data-ctl=sourcePill]'), 'SIMULATIE', 'label'); await connect(p); same((await usb(p)).src, 'rtl', 'again'); clean(p); }],
  ['unplugged during reception: simulator, message, and it comes back by itself', async b => {
    const p = await b.rtl('rtl', { allow: /RTL-SDR|transferIn/ }); await p.evaluate(() => __mockUsb.unplug()); await p.waitForFunction(() => sdr.SRC === sdr.SIM); ok(/losgekoppeld/.test(await p.evaluate(() => sdr.USB.lost.text)), 'message');
    const n = await p.evaluate(() => sdr.M.specs); await sleep(800); ok(await p.evaluate(() => sdr.M.specs) > n, 'the simulator runs'); await p.evaluate(() => __mockUsb.replug()); await p.waitForFunction(() => sdr.SRC === sdr.RTL && sdr.M.rtl, null, { timeout: 15000 }); clean(p);
  }],
  ['no more samples: noticed within seconds, connects again', async b => { const p = await b.rtl('rtl', { allow: /RTL-SDR/ }); await p.evaluate(() => { const c = new BroadcastChannel('mock-usb'); c.postMessage('hang'); setTimeout(() => c.postMessage('unhang'), 2500); }); await p.waitForFunction(() => sdr.SRC === sdr.SIM, null, { timeout: 8000 }); await p.waitForFunction(() => sdr.SRC === sdr.RTL, null, { timeout: 20000 }); clean(p); }],
  ['permission denied by the system: explains the driver', async b => { const r = await errKind(b, 'denied'); same(r.kind, 'access', 'reason'); ok(/<?li/.test(r.text) || r.text.length > 200, 'steps', r.text); }],
  ['the user cancels the choice: no error', async b => { const p = await b.page({ mock: 'cancel' }); await p.click('[data-ctl=connectTop]'); await sleep(500); const u = await usb(p); same([u.src, u.busy, u.kind ?? null], ['sim', false, null], 'state'); clean(p); }],
  ['in use by another program: says so', async b => { const r = await errKind(b, 'busy'); same(r.kind, 'busy', 'reason'); ok(/SDR#/.test(r.text) && /tabbladen/.test(r.text), 'what to close'); await r.p.click('dialog [data-ctl=errorClose]'); ok(!await r.p.locator('dialog[open]').count(), 'can be closed'); }],
  ['the dongle does not answer: timeout with steps', async b => { const r = await errKind(b, 'slowctl'); ok(['timeout', 'access'].includes(r.kind), 'reason', r.kind); ok(/antwoordde niet op tijd/.test(r.text), 'text', r.text); }],
  ['a tuner that is not supported: says which are', async b => { const r = await errKind(b, 'e4000'); same(r.kind, 'tuner', 'reason'); ok(/R820T/.test(r.text) && /E4000/.test(r.text), 'text'); }],
  ['no USB in a worker: works on the page', async b => { const p = await b.rtl('noworker', { allow: /USB-worker/ }); same((await usb(p)).mode, 'main', 'mode'); await p.waitForFunction(() => sdr.A.peak > 0.01, null, { timeout: 8000 }); clean(p); }],
  ['stalls and babble are repaired', async b => { const p = await b.rtl('stall:40', { allow: /transferIn/ }); await sleep(3500); same((await usb(p)).src, 'rtl', 'still connected'); ok(await p.evaluate(() => sdr.M.rtl.stalls) > 0, 'counted'); clean(p); }],
  ['a second tab takes the dongle, the first one says so', async b => { const p = await b.rtl('paired', { allow: /RTL-SDR/ }), q = await b.page({ mock: 'paired', context: p.context(), allow: /RTL-SDR/ }); await sleep(1200); same((await usb(q)).src, 'sim', 'a new tab leaves it alone'); await connect(q); await p.waitForFunction(() => sdr.SRC === sdr.SIM); ok(/ander tabblad/.test(await p.evaluate(() => sdr.USB.lost.text)), 'message'); clean(p); clean(q); }],
  ['connects by itself on the next visit', async b => { const p = await b.rtl(); await sleep(600); await p.reload(); await p.waitForFunction(() => window.sdr && sdr.SRC === sdr.RTL && sdr.M.rtl, null, { timeout: 15000 }); clean(p); }],
  ['outside the range of the tuner: refused with an explanation, also for the dongle', async b => {
    const p = await b.rtl(); const n0 = (await mock(p)).center; await p.evaluate(() => { __mockUsb.log.length = 0; sdr.setFreq(7.29e6); }); await sleep(500);
    ok(/buiten het bereik/.test(await p.textContent('[data-out=oor]')) && /direct sampling/.test(await p.textContent('[data-out=oor]')), 'explanation', await p.textContent('[data-out=oor]')); same((await mock(p)).center, n0, 'the dongle stays where it was'); same(await p.evaluate(() => __mockUsb.log.length), 0, 'no commands');
    await p.evaluate(() => sdr.setFreq(1800e6)); await sleep(300); same(await p.evaluate(() => [sdr.S.oor, __mockUsb.log.length]), [true, 0], 'above the range'); await p.evaluate(() => sdr.setFreq(145.5e6)); await sleep(500); same(await p.evaluate(() => sdr.S.oor), false, 'back in range'); ok(await p.locator('[data-out=oor]').isHidden(), 'message gone'); clean(p);
  }],
  ['V4: short wave without direct sampling', async b => { const p = await b.rtl('v4'); same(await p.evaluate(() => sdr.RTL.ranges()), [[500e3, 1766e6]], 'range'); await p.evaluate(() => { sdr.setFreq(7.2e6); }); await sleep(600); same(await p.evaluate(() => sdr.S.oor), false, 'in range'); clean(p); }],
  ...[['rtl', 'R820T/R820T2'], ['r828d', 'R828D'], ['v4', 'RTL-SDR Blog V4']].map(([m, tuner]) => [`every setting sends the same commands as SOURCE: ${tuner}`, async b => {
    /* both programs with the same mock; after every setting all writes to the device are compared */
    const p = await b.rtl(m, { storage: { srcPref: 'sim', rtlRate: 2048000 } }), r = await b.page({ mock: m, ref: REF + '/index.html', allow: /favicon|404|401|stations|log/ }); await r.waitForFunction(() => typeof RTL !== 'undefined' && M.at > 0);
    await r.evaluate(() => cardOpen()); await r.click('#ccRtl'); await r.waitForFunction(() => SRC === RTL && M.rtlStats, null, { timeout: 15000 }); await sleep(1200);
    const quiet = async x => { let n = -1; for (let i = 0; i < 40; i++) { const m = await x.evaluate(() => __mockUsb.log.length); if (m === n) return x.evaluate(() => __mockUsb.log.splice(0)); n = m; await sleep(150); } throw new Error('never quiet'); };
    const a0 = await quiet(p), b0 = await quiet(r); ok(a0.length > 100, 'commands of connecting', a0.length); same(a0, b0, 'connecting'); let n = 0;
    const both = async (what, f, g) => { await f(); await r.evaluate(g[0], g[1]); await sleep(120); const [x, y] = await Promise.all([quiet(p), quiet(r)]); if (what !== 'no change') ok(x.length > 0, what + ' sends commands'); same(x, y, what); n++; };
    const rates = await p.evaluate(() => RTL_RATES), gains = await p.evaluate(() => RTL_GAINS);
    for (const [i, x] of rates.entries()) if (x !== 2048000) await both('rate ' + x, () => pick(p, 'rate', i), [v => rtlSetRate(v), x]);
    await both('rate back', () => pick(p, 'rate', rates.indexOf(2048000)), [() => rtlSetRate(2048000)]);
    for (const [i, x] of gains.entries()) await both('gain ' + x, () => drag(p, 'gain', i), [v => rtlSetGain(v), x]);
    await both('gain auto', () => drag(p, 'gain', -1), [() => rtlSetGain(null)]);
    for (const x of [1, -1, 35, -150, 150, 0]) await both('ppm ' + x, () => drag(p, 'ppm', x).then(() => sleep(300)), [v => rtlSetPpm(v), x]);
    for (const x of [true, false]) await both('bias tee ' + x, () => p.click('#left [data-ctl=biasTee]'), [v => rtlSetBias(v), x]);
    for (const x of [433.92e6, 1090e6, 24.5e6, 100e6]) await both('tune ' + x, () => p.evaluate(f => { sdr.setFreq(f); }, x), [f => { setFreq(f / 1000); }, x]);      // SOURCE tunes in kHz
    for (const x of [true, false]) await both('direct sampling ' + x, () => p.click('#left [data-ctl=direct]'), [v => rtlSetDirect(v), x]);
    ok(n === rates.length + gains.length + 1 + 6 + 2 + 4 + 2, 'number compared', n); clean(p); clean(r);
  }, { alone: true }])      /* on a busy computer both programs lower the sample rate by themselves */,
  ['settings arrive in the dongle', async b => {
    const p = await b.rtl(); /* the driver raises two amplifier stages in turn until the wanted gain is reached, so it ends up to one step (4 dB) above it */
    for (const [i, db] of [[0, 0], [15, 28], [28, 49.6]]) { await drag(p, 'gain', i); await sleep(400); near((await mock(p)).gainDb, db + 1.25, 2.75, 'gain'); } await pick(p, 'rate', 1); await sleep(500); near((await mock(p)).rate, 1024000, 5, 'rate'); await p.click('#left [data-ctl=biasTee]'); await sleep(300); same((await mock(p)).bias, true, 'bias tee');
    await p.click('#left [data-ctl=direct]'); await sleep(300); await p.evaluate(() => { sdr.setFreq(7.29e6); }); await sleep(600); const s = await mock(p); same([s.direct, s.center], [true, s.center], 'direct sampling'); near(s.center, 7.29e6, 512000, 'tuned'); await p.reload(); await p.waitForFunction(() => window.sdr && sdr.SRC === sdr.RTL && sdr.M.rtl, null, { timeout: 15000 }); same((await mock(p)).bias, false, 'the bias tee is off after a restart'); clean(p);
  }]
];
