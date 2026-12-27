/* C. every control calls a function that exists, with valid values and units */
import { ok, same, near, clean, sleep } from '../lib.mjs';
const S = p => p.evaluate(() => JSON.parse(JSON.stringify(sdr.S)));
const click = (p, c) => p.click(`#right [data-ctl=${c}], #top [data-ctl=${c}], #replay [data-ctl=${c}]`);
/* what the DSP worker really gets */
const spy = p => p.evaluate(() => { const w = sdr.DSP.w, old = w.postMessage; window.sent = []; w.postMessage = function (m, t) { if (m.type === 'params') window.sent.push(m.p); return old.call(this, m, t); }; });
const last = async p => { await sleep(120); return p.evaluate(() => sent.at(-1)); };
const slide = (p, c, v) => p.evaluate(([c, v]) => { const e = document.querySelector(`#right [data-ctl=${c}], #left [data-ctl=${c}]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [c, v]);

export default [
  ['modes and filters send the filter edges of SOURCE in Hz', async b => {
    const p = await b.page(); await spy(p); const want = { lsb: [300, 2700], usb: [300, 2700], cw: [350, 850], cwr: [350, 850], am: [50, 3000], fm: [100, 6000], wfm: [50, 90000] };
    for (const [m, [lo, hi]] of Object.entries(want)) { await p.click(`#right [data-ctl=mode] [data-v=${m}]`); const x = await last(p); same([x.mode, x.lo, x.hi, x.f], [m, lo, hi, 100e6], m); }
    await p.click('[data-ctl=mode] [data-v=am]'); await p.click('[data-ctl=fil] [data-v="0"]'); same((await last(p)).hi, 4500, 'wide AM'); await p.click('[data-ctl=fil] [data-v="2"]'); same((await last(p)).hi, 1500, 'narrow AM'); clean(p);
  }],
  ['all sound settings arrive in the DSP worker with the right unit', async b => {
    const p = await b.page(); await spy(p); const sl = [['volume', -20, 'vol', -20], ['squelchLevel', 12, 'sqlDb', 12], ['rf', 40, 'rf', 0.4], ['nrLevel', 70, 'nrLevel', 0.7], ['notchHz', 1500, 'notchHz', 1500]]; for (const [c, v, k, x] of sl) { await slide(p, c, v); near((await last(p))[k], x, 1e-9, c); }
    let x = await last(p); same([x.sql, x.nr, x.notch], [true, true, true], 'moving the level switches it on');
    for (const [c, k] of [['squelch', 'sql'], ['nr', 'nr'], ['notch', 'notch'], ['autoNotch', 'bc']]) { const a = (await last(p))[k]; await click(p, c); same((await last(p))[k], !a, c); }
    for (const [c, k, l] of [['agc', 'agc', ['F', 'M', 'S', 'OFF']], ['nb', 'nb', [1, 2, 0]], ['stereo', 'stereo', ['L', 'R', 'B']], ['deemph', 'deemph', [75, 50]]]) for (const v of l) { await p.click(`#right [data-ctl=${c}] [data-v="${v}"]`); same((await last(p))[k], v, c); }
    await click(p, 'mute'); same((await last(p)).mute, true, 'mute'); await p.click('#right [data-ctl=mode] [data-v=cw]'); await slide(p, 'pitch', 700); x = await last(p); same([x.pitch, x.lo, x.hi], [700, 450, 950], 'pitch moves the filter'); await slide(p, 'shift', 100); same((await last(p)).lo, 550, 'shift'); clean(p);
  }],
  ['tuning: steps, VFO, lock, bands, frequency entry', async b => {
    const p = await b.page(); await click(p, 'stepUp'); same((await S(p)).f, 100.1e6, 'step up'); await click(p, 'stepDown'); same((await S(p)).f, 100e6, 'step down');
    await click(p, 'vfo'); await p.evaluate(() => sdr.setFreq(145.5e6)); await click(p, 'vfo'); same((await S(p)).f, 100e6, 'VFO A'); await click(p, 'vfo'); same((await S(p)).f, 145.5e6, 'VFO B'); await click(p, 'vfoCopy'); await click(p, 'vfo'); same((await S(p)).f, 145.5e6, 'A = B');
    await click(p, 'lock'); await click(p, 'stepUp'); same((await S(p)).f, 145.5e6, 'locked'); await click(p, 'lock');
    for (const [s, f, m] of [['98,7', 98.7e6], ['7135khz', 7.135e6], ['14074 usb', 14.074e6, 'usb'], ['1,2ghz', 1.2e9]]) { await p.focus('[data-ctl=freq]'); await p.keyboard.press('Enter'); await p.fill('[data-ctl=freqInput]', s); await p.click('[data-ctl=freqGo]'); const x = await S(p); same(x.f, f, s); if (m) same(x.mode, m, s); }
    await p.keyboard.press('f'); await p.fill('[data-ctl=freqInput]', 'abc'); await p.click('[data-ctl=freqGo]'); ok(/Vul een frequentie/.test(await p.textContent('dialog[open]')), 'explains'); await p.keyboard.press('Escape');
    await p.click('[data-ctl=bandGroup] [data-v=ham]'); await p.locator('[data-ctl=band]', { hasText: '20m' }).click(); const x = await S(p); same([x.f, x.mode], [14.2e6, 'usb'], 'band 20m'); clean(p);
  }],
  ['the view: zoom, span, levels, palette, following', async b => {
    const p = await b.page(); await p.evaluate(() => sdr.show('display', true)); await click(p, 'zoomInBar'); await sleep(200); same(await p.evaluate(() => sdr.V.span), 512000, 'zoomed in'); await click(p, 'zoomOutBar'); await sleep(200); same(await p.evaluate(() => sdr.V.span), 1024000, 'zoomed out');
    await p.locator('#left [data-ctl=span]').selectOption('100 kHz'); await sleep(400); same(await p.evaluate(() => sdr.SC.last.span), 100000, 'the DSP follows');
    await slide(p, 'dbMin', -110); await sleep(100); let x = await S(p); same([x.auto, x.dbMin], [false, -110], 'level by hand'); for (const n of ['ember', 'gray']) { await p.locator('#left [data-ctl=palette]').selectOption({ index: n === 'ember' ? 1 : 3 }); same((await S(p)).palette, n, 'palette'); }
    for (const c of ['auto', 'peak', 'marks', 'labels', 'follow']) { const a = (await S(p))[c]; await p.click(`#left [data-ctl=${c}]`); same((await S(p))[c], !a, c); } await p.evaluate(() => sdr.setFreq(100.03e6)); await sleep(200); same(await p.evaluate(() => sdr.V.mid), 100.03e6, 'following'); clean(p);
  }],
  ['every control that is on, works without an error', async b => {
    /* presses everything, in every panel, with the simulator; the connection buttons have their own checks */
    const p = await b.page({ allow: /RTL-SDR/ }), skip = /^(connect|connectTop|reconnect|libFile|libLoad|power|errorClose|barLostClose|barReconnect)$/; let n = 0; const all = new Set();
    for (const panel of ['receiver', ...await p.evaluate(() => [...document.querySelectorAll('#rail [data-panel-btn]')].map(b => b.dataset.panelBtn))]) {
      await p.evaluate(x => sdr.show(x, true), panel); if (panel === 'library') await sleep(1500);
      const r = await p.evaluate(async skip => {
        const re = new RegExp(skip.slice(1, -1)), root = sdr.S.panel === 'receiver' ? document : document.querySelector('#left .panel:not([hidden])'), done = [], wait = ms => new Promise(r => setTimeout(r, ms));
        /* a control can replace others (a group replaces its list), so look again after each one; of a list at most 12 rows */
        const seen = new Set(), next = () => [...root.querySelectorAll('[data-ctl]')].find(e => !seen.has(e) && !re.test(e.dataset.ctl) && e.dataset.ctl !== 'panelClose' && !e.disabled && e.offsetParent && done.filter(x => x === e.dataset.ctl).length < 12);
        for (let e; (e = next());) {
          seen.add(e); done.push(e.dataset.ctl);
          if (e.type === 'range') for (const v of [e.min, e.max, (+e.min + +e.max) / 2]) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }
          else if (e.tagName === 'SELECT') for (let i = 0; i < Math.min(e.length, 6); i++) { e.selectedIndex = i; e.dispatchEvent(new Event('change', { bubbles: true })); await wait(5); }
          else if (e.matches('.seg')) for (const b of e.querySelectorAll('button:not(:disabled)')) b.click(); else e.click();
          await wait(15); document.querySelectorAll('dialog[open]').forEach(d => d.close());
          for (const k of ['f', 'lo', 'hi', 'vol', 'span', 'step', 'pitch', 'sqlDb']) if (!Number.isFinite(sdr.S[k])) throw new Error(e.dataset.ctl + ' made ' + k + ' invalid');
        }
        return done;
      }, skip.toString()); n += r.length; r.forEach(x => all.add(x));
    }
    for (const x of ['mode', 'step', 'width', 'agc', 'nb', 'gain', 'rate', 'ppm', 'biasTee', 'direct', 'band', 'preset', 'memStore', 'libQuery', 'bandplan', 'scanBand', 'palette', 'three', 'catalog', 'copyReport', 'replay']) ok(all.has(x), x + ' is among the controls'); ok(n > 120, 'number of controls', n); await sleep(500); clean(p); ok(await p.evaluate(() => performance.now() - sdr.M.at < 1000), 'still running'); return n + ' controls';
  }],
  ['what does not work yet is disabled and says so', async b => {
    const p = await b.page(); let n = 0; for (const panel of ['receiver', 'rtl', 'scanner', 'rds', 'text', 'weak', 'sats', 'weather']) {
      await p.evaluate(x => sdr.show(x, true), panel); const r = await p.evaluate(() => [...document.querySelectorAll('[data-na]')].filter(e => e.offsetParent).map(e => ({ n: e.dataset.na, off: e.disabled, tag: [...(e.closest('.group').querySelectorAll('.tag'))].some(t => t.textContent === 'Nog niet beschikbaar' && t.offsetParent), title: /Nog niet beschikbaar/.test(e.title) })));
      for (const x of r) { n++; ok(x.off && x.tag && x.title, 'disabled with the label', x); } if (panel !== 'receiver') ok(await p.locator('#left .tag:visible').count(), 'label in ' + panel);
    } ok(n > 60, 'number', n); clean(p);
  }],
  ['settings are kept, and mute and power are not', async b => {
    const p = await b.page(); await p.click('#right [data-ctl=mode] [data-v=usb]'); await p.evaluate(() => { sdr.setFreq(14.2e6); }); await slide(p, 'volume', -12); await click(p, 'mute'); await sleep(700); await p.reload(); await p.waitForFunction(() => window.sdrStarted); const x = await S(p); same([x.f, x.mode, x.vol, x.mute, x.power], [14.2e6, 'usb', -12, false, false], 'after a reload'); clean(p);
  }],
  ['damaged settings do not stop the app', async b => { for (const s of [{ f: 'x', mode: 'zz', mems: [1, {}], span: -5, vfoA: 3, hi: null }, { panel: 'nothing', rtlGain: 'a', palette: 'q', bandGroup: 'q', step: 0 }]) { const p = await b.page({ storage: s }); await sleep(300); clean(p); await p.click('#right [data-ctl=stepUp]'); ok(Number.isFinite((await S(p)).f), 'frequency'); clean(p); } }],
  ['Diagnose kopiëren: browser, tuner, settings and errors, without the serial number', async b => {
    const p = await b.rtl('rtl', { allow: /test error/ }); await p.evaluate(() => { console.error('test error for the report ' + sdr.RTL.dev.serialNumber); sdr.show('info', true); }); await p.click('[data-ctl=copyReport]'); await p.waitForFunction(() => /Gekopieerd/.test(document.querySelector('#panel-info').textContent)); const s = await p.evaluate(() => navigator.clipboard.readText());
    for (const w of ['Chrome', 'R820T', 'rtlRate=2048000', 'test error for the report', 'tuned: 100000000 Hz']) ok(s.includes(w), 'contains ' + w, s); ok(!/MOCKSERIAL77/.test(s), 'no serial number'); clean(p);
  }],
  ['sound check: names what stops the sound, and repairs it', async b => { const p = await b.page(); await p.evaluate(() => sdr.show('info', true)); const s = p.locator('[data-out=sound]'); await sleep(300); ok(/uit/.test(await s.textContent()), 'off'); await p.click('[data-ctl=soundFix]'); await p.waitForFunction(() => sdr.A.peak > 0.01); await p.evaluate(() => { sdr.S.mute = true; sdr.R.changed(); }); await sleep(1200); ok(/gedempt/.test(await s.textContent()), 'muted'); await p.click('[data-ctl=soundFix]'); same((await S(p)).mute, false, 'repaired'); await p.click('[data-ctl=soundTest]'); await sleep(1800); ok(/Hoorde je/.test(await p.textContent('#panel-info')), 'test tone'); clean(p); }]
];
