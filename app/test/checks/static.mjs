/* C, without a browser: files, imports, texts and the rules of the project */
import fs from 'node:fs';
import path from 'node:path';
import { APP, ROOT, REF, ok, same } from '../lib.mjs';

const read = p => fs.readFileSync(p, 'utf8'), walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') || e.name === 'out' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(APP), ui = files.filter(f => /[\\/](ui|text|css)[\\/]|index\.html$/.test(f)), src = ui.filter(f => f.endsWith('.js') && !/[\\/]text[\\/]/.test(f));
function texts() { const window = {}; new Function('window', read(path.join(APP, 'text/nl.js')))(window); return window.APP_TEXT; }

/* a classic script: run it with an own 'module' */
function engine() { const module = {}; new Function('module', read(path.join(APP, 'js/engine.js')))(module); return module.exports; }

export default [
  ['every import exists and has the name that is asked for', async () => {
    const names = {}; for (const f of src) { const s = read(f), n = new Set(); for (const m of s.matchAll(/export (?:async )?(?:function|class|const|let)\s+([\w$]+)/g)) n.add(m[1]); for (const m of s.matchAll(/export (?:const|let) ([^;=]+=[^;]*);/g)) for (const x of m[1].matchAll(/(?:^|,\s*)(\w+)\s*=/g)) n.add(x[1]); for (const m of s.matchAll(/export (?:let|const) ([\w, ]+);/g)) m[1].split(',').forEach(x => n.add(x.trim())); for (const m of s.matchAll(/export \{([^}]*)\}/g)) m[1].split(',').forEach(x => n.add(x.trim().split(' as ').pop())); names[f] = n; }
    const bad = []; let n = 0;
    for (const f of src) for (const m of read(f).matchAll(/import\s+(?:\{([^}]*)\}|\* as \w+)\s+from '([^']+)'/g)) { const to = path.resolve(path.dirname(f), m[2]); n++; if (!names[to]) { bad.push(f + ' -> ' + m[2]); continue; } for (const x of (m[1] || '').split(',').map(x => x.trim().split(' as ')[0]).filter(Boolean)) if (!names[to].has(x)) bad.push(path.basename(f) + ': ' + x + ' not in ' + m[2]); }
    ok(n > 40, 'found the imports', n); same(bad, [], 'broken imports');
  }],
  ['every text exists in Dutch and none is left over', async () => {
    const T = texts(), used = new Set(), start = []; const all = src.map(read).join('\n') + read(path.join(APP, 'js/stations-worker.js'));
    for (const m of all.matchAll(/\b(?:t|has)\('(\w+)'(\s*\+)?/g)) (m[2] ? start : { push: x => used.add(x) }).push(m[1]);
    same([...used].filter(k => !(k in T.ui)), [], 'missing texts');
    const words = new Set([...all.matchAll(/\w+/g)].map(m => m[0])); same(Object.keys(T.ui).filter(k => !words.has(k) && !start.some(s => s && k.startsWith(s))), [], 'texts that are never used');
    for (const m of all.matchAll(/emit\('toast', \['(\w+)'/g)) ok('toast_' + m[1] in T.ui, 'toast text', m[1]);
    ok(!Object.values(T.ui).some(s => /—|TODO/.test(s)), 'no unfinished texts');
  }],
  ['the interface has no text outside the language file', async () => {
    const bad = []; for (const f of src.filter(f => !/(presets|bands|catalog|log|diagnose)\.js$/.test(f))) read(f).split('\n').forEach((l, i) => { const c = l.replace(/\/\*.*?\*\/|\/\/ .*$/g, ''); if (/^\s*(\*|\/\*)/.test(l)) return; for (const m of c.matchAll(/'([^']*)'/g)) if (/\b(de|het|een|niet|voor|naar|zenders?|geluid|kies|wordt)\b/i.test(m[1]) && !/^[a-zA-Z0-9_.#[\]=-]+$/.test(m[1])) bad.push(path.basename(f) + ':' + (i + 1) + ' ' + m[1]); });
    same(bad, [], 'Dutch text in the program');
  }],
  ['the app does not use reference/, a CDN or the name or pictures of SkySDR', async () => {
    const bad = []; for (const f of files) { const s = f.includes(path.sep + 'test' + path.sep) || /\.(webp|png)$/.test(f) ? '' : read(f); if (/reference\/|skysdr/i.test(s)) bad.push(f); if (/\.(html|js|css)$/.test(f) && !/vendor/.test(f) && /(src|href|import|url)\s*[=(]?\s*["'(]https?:\/\//.test(s)) bad.push('external: ' + f); if (/\.(webp|png|jpe?g|gif|mp4)$/.test(f)) bad.push('picture: ' + f); }
    same(bad, [], 'forbidden');
  }],
  ['reused files are those of SOURCE, except the ones named in docs/analysis.md', async () => {
    const ref = path.join(ROOT, REF), changed = []; let n = 0;
    for (const f of files.filter(f => /[\\/](js|tools|data)[\\/]/.test(f))) { const r = path.join(ref, path.relative(APP, f)); if (!fs.existsSync(r)) { changed.push(path.relative(APP, f).replaceAll(path.sep, '/')); continue; } n++; if (!fs.readFileSync(f).equals(fs.readFileSync(r))) changed.push(path.relative(APP, f).replaceAll(path.sep, '/')); }
    ok(n >= 12, 'number of reused files', n); const doc = read(path.join(ROOT, 'docs/analysis.md')); for (const f of changed) ok(doc.includes('`' + f + '`'), 'change is not described in docs/analysis.md', f);
    ok(files.some(f => f.endsWith('LICENSE-webrtlsdr.txt')) && files.some(f => f.endsWith('NOTICE-webrtlsdr.txt')), 'licence and notice of webrtlsdr are there');
  }],
  ['reference/ is the commit named in its README', async () => {
    const s = read(path.join(ROOT, 'reference/README.md')); ok(/[0-9a-f]{40}/.test(s), 'commit hash in reference/README.md'); ok(!fs.existsSync(path.join(ROOT, 'reference/sdr-radio-dashboard/.git')), 'no .git');
  }],
  ['presets, bands and frequency lists have valid values', async () => {
    const m = async f => import('file://' + path.join(APP, 'ui', f)), { PRESETS } = await m('presets.js'), { BANDS, autoMode, bandSegments } = await m('bands.js'), C = await m('catalog.js'), modes = ['lsb', 'usb', 'cw', 'cwr', 'am', 'fm', 'wfm']; let n = 0;
    for (const [f, mode] of [...PRESETS.flatMap(g => g.c.map(c => [c[1], c[2]])), ...BANDS.map(b => [b.f, b.m]), ...[C.TEXT_MODES, C.WEAK_MODES, C.SATELLITES].flat().flatMap(x => x.f)]) { n++; ok(f >= 10 && f <= 3e6 && modes.includes(mode), 'frequency and mode', [f, mode]); }
    ok(n > 280, 'number', n); for (const b of BANDS) ok(b.a < b.b && b.f >= b.a && b.f <= b.b, 'band', b); const s = bandSegments(); s.forEach((x, i) => ok(!i || x.a >= s[i - 1].b, 'no overlap in the band plan', x)); same([100000, 125000, 145500, 7135, 14200].map(autoMode), ['wfm', 'am', 'fm', 'lsb', 'usb'], 'usual mode');
  }],
  ['the DSP code finds a tone at the right frequency (FFT, without a browser)', async () => {
    const { getFFT, blackmanHarris } = engine(), n = 4096, w = blackmanHarris(n), re = new Float64Array(n), im = new Float64Array(n), k = 517; for (let i = 0; i < n; i++) { re[i] = w[i] * Math.cos(2 * Math.PI * k * i / n); im[i] = w[i] * Math.sin(2 * Math.PI * k * i / n); }
    getFFT(n).run(re, im, false); let b = 0; for (let i = 0; i < n; i++) if (re[i] ** 2 + im[i] ** 2 > re[b] ** 2 + im[b] ** 2) b = i; same(b, k, 'bin of the peak');
  }]
];
