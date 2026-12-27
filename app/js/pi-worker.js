'use strict';
/* ===========================================================================
 * pi-worker.js - receives the signal of a dongle on another computer (pi/sdr-pi.py) in its own thread.
 * One request gives an endless answer with frames: 2 letters, 2 zero bytes, uint32 length, content.
 *   IQ   float64 centre (Hz), uint32 rate, uint32 blocks missed by the server for us, then 8-bit I and Q
 *   ST   the settings that all devices share, as JSON      DO   'scan', 'next' or 'stop'      HI   still here
 * The blocks go straight to dsp-worker.js over a MessagePort, as in usb-worker.js.
 *   in:   { open: id } | { port } | { want: Hz } | { close: 1 }
 *   out:  { state } | { act } | { stats } | { opened } | { failed: status } | { lost }
 * ========================================================================= */
const MAX_QUEUE = 8, SILENT_MS = 6000, WANT_MS = 1500;
let port = null, queued = 0, dropped = 0, ctl = null, gen = 0, want = 0, wantAt = 0, last = 0;
let bytes = 0, missed = 0, rate = 0, t0 = 0;

self.onmessage = e => {
  const m = e.data;
  if (m.port) { const p = port = m.port; queued = 0; p.onmessage = ev => { if (p === port && ev.data && ev.data.ack) queued = Math.max(0, queued - 1); }; }
  else if (m.open) run(m.open);
  else if (m.want) { want = m.want; wantAt = performance.now(); }
  else if (m.close) { gen++; if (ctl) ctl.abort(); ctl = null; }
};

function iq(b) {
  const v = new DataView(b.buffer, b.byteOffset, 16), center = v.getFloat64(0, true), now = performance.now();
  rate = v.getUint32(8, true); missed = v.getUint32(12, true); bytes += b.length - 16;
  // just tuned: what is still on its way has the old frequency, and a scan must not measure that
  if (want) { if (center === want || now - wantAt > WANT_MS) want = 0; else return; }
  if (!port) return;
  if (queued >= MAX_QUEUE) { dropped++; return; }      // the DSP is behind: drop, never build up a delay
  queued++;
  const buf = b.slice(16).buffer;
  port.postMessage({ type: 'iq', buf, fmt: 'u8', rate, center, src: 'rtl', t: performance.timeOrigin + now }, [buf]);
}
function frame(kind, b) {
  if (kind === 'IQ') iq(b);
  else if (kind === 'ST') self.postMessage({ state: JSON.parse(new TextDecoder().decode(b)) });
  else if (kind === 'DO') self.postMessage({ act: new TextDecoder().decode(b) });
}
async function run(id) {
  const me = ++gen; if (ctl) ctl.abort();
  const c = ctl = new AbortController(); let opened = false;
  dropped = missed = bytes = want = 0; t0 = last = performance.now();
  const watch = setInterval(() => {
    const now = performance.now(); if (me !== gen) return;
    if (now - last > SILENT_MS) { c.abort(); return; }
    if (opened && now - t0 >= 1000) { self.postMessage({ stats: { rate: bytes / 2 / ((now - t0) / 1000), nominal: rate, stalls: 0, babbles: 0, dropped: dropped + missed, queued } }); bytes = 0; t0 = now; }
  }, 250);
  try {
    const r = await fetch('../api/stream?id=' + encodeURIComponent(id), { signal: c.signal, cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok || !r.body) { if (me === gen) self.postMessage({ failed: r.status }); return; }
    const rd = r.body.getReader(); let buf = new Uint8Array(1 << 19), a = 0, n = 0;      // the bytes a..n are waiting
    for (;;) {
      const { value, done } = await rd.read(); if (done || me !== gen) break;
      last = performance.now();
      if (n + value.length > buf.length) { const b = n - a + value.length > buf.length ? new Uint8Array((n - a + value.length) * 2) : buf; b.set(buf.subarray(a, n)); buf = b; n -= a; a = 0; }
      buf.set(value, n); n += value.length;
      while (n - a >= 8) {
        const len = new DataView(buf.buffer, a, 8).getUint32(4, true); if (len > 1 << 22) throw new Error('bad frame');
        if (n - a < 8 + len) break;
        const kind = String.fromCharCode(buf[a], buf[a + 1]);
        if (!opened && kind === 'ST') { opened = true; t0 = performance.now(); bytes = 0; self.postMessage({ opened: JSON.parse(new TextDecoder().decode(buf.subarray(a + 8, a + 8 + len))) }); }
        else frame(kind, buf.subarray(a + 8, a + 8 + len));
        a += 8 + len;
      }
    }
  } catch (e) { /* the network, or the page stopped it */ }
  finally { clearInterval(watch); }
  if (me === gen) self.postMessage(opened ? { lost: 1 } : { failed: 0 });
}
