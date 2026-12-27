/* build.mjs - prints the manual, the Raspberry Pi manual and the architecture document to PDF in docs/:  npm run docs
 * The pictures are made separately with npm run docs:images. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), src = path.dirname(fileURLToPath(import.meta.url)), marks = JSON.parse(fs.readFileSync(path.join(src, 'marks.json'), 'utf8'));
const browser = await chromium.launch();
for (const [from, to, page] of [['manual.html', 'manual.pdf', 'Pagina'], ['raspberry-pi-manual.html', 'raspberry-pi-manual.pdf', 'Pagina'], ['architecture.html', 'advanced-sdr-radio-architecture.pdf', 'Page']]) {
  const p = await browser.newPage(); await p.goto(pathToFileURL(path.join(src, from)).href);
  const missing = await p.evaluate(marks => {
    // the numbers on the pictures: <div class="ann" data-marks="name">
    for (const el of document.querySelectorAll('[data-marks]')) marks[el.dataset.marks].forEach(([x, y], i) => { const b = document.createElement('b'); b.textContent = i + 1; b.style.left = Math.max(x, 1) + '%'; b.style.top = Math.max(y, 1.5) + '%'; el.append(b); });
    // a tall picture in pieces next to each other: <div class="split" data-cut="0,0.5,1">
    for (const el of document.querySelectorAll('.split')) { const img = el.querySelector('img'), cut = el.dataset.cut.split(',').map(Number), w = el.clientWidth / 2 - 6, h = w * img.naturalHeight / img.naturalWidth; img.remove(); cut.slice(1).forEach((to, i) => { const d = document.createElement('div'), im = img.cloneNode(); d.style.height = (to - cut[i]) * h + 'px'; im.style.marginTop = -cut[i] * h + 'px'; im.style.borderRadius = 0; d.append(im); el.append(d); }); }
    return [...[...document.images].filter(i => !i.naturalWidth).map(i => i.src), ...[...document.querySelectorAll('a[href^="#"]')].filter(a => !document.querySelector(a.getAttribute('href'))).map(a => a.href)];
  }, marks);
  if (missing.length) throw new Error(from + ': missing ' + missing.join(', '));
  await p.pdf({ path: path.join(src, '..', to), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;margin:0 15mm;font:8px Arial;color:#5b6875;display:flex;justify-content:space-between"><span class="title"></span><span>${page} <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
  console.log('docs/' + to, Math.round(fs.statSync(path.join(src, '..', to)).size / 1024) + ' kB');
}
await browser.close();
