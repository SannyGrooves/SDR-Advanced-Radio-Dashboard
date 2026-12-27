/* fake-rtl-tcp.mjs - rtl_tcp without a dongle, for the tests: 8-bit I/Q in blocks of 256 KiB in real time, as librtlsdr
 * gives them. Signals: 100.000 MHz broadcast FM with 1000 Hz, 100.300 MHz broadcast FM with 440 Hz, 125.000 MHz AM with 400 Hz.
 *   node pi/test/fake-rtl-tcp.mjs [port]        or: import { fake } */
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const SIGNALS = [{ f: 100e6, tone: 1000, dev: 60000, amp: 0.3 }, { f: 100.3e6, tone: 440, dev: 50000, amp: 0.08 }, { f: 125e6, tone: 400, am: 0.8, amp: 0.15 }];
const N = 4096, SIN = Float32Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * i / N)), sin = c => SIN[((c - Math.floor(c)) * N) | 0];
const NAMES = { 1: 'center', 2: 'rate', 3: 'manual', 4: 'gain', 5: 'ppm', 9: 'direct', 14: 'bias' };

export function fake(port = 0, { tuner = 5 } = {}) {
  const st = { center: 100e6, rate: 2048000, log: [], quiet: false, sockets: new Set() };
  const srv = net.createServer(s => {
    st.sockets.add(s); let rest = Buffer.alloc(0), at = Date.now(), n = 0; const ph = SIGNALS.map(() => [0, 0]);
    const head = Buffer.alloc(12); head.write('RTL0'); head.writeUInt32BE(tuner, 4); head.writeUInt32BE(29, 8); s.write(head);
    s.on('data', d => { rest = Buffer.concat([rest, d]); while (rest.length >= 5) { const c = rest[0], v = c === 5 ? rest.readInt32BE(1) : rest.readUInt32BE(1); rest = rest.subarray(5); st.log.push([NAMES[c] || c, v]); if (c === 1) st.center = v; if (c === 2) { st.rate = v; at = Date.now(); n = 0; } } });
    const block = () => {
      const len = 131072, out = Buffer.alloc(2 * len), re = new Float32Array(len), im = new Float32Array(len), R = st.rate;
      SIGNALS.forEach((g, k) => {
        const off = (g.f - st.center) / R; if (Math.abs(off) > 0.5) return; let [p, a] = ph[k];
        for (let i = 0; i < len; i++) { a += g.tone / R; const m = sin(a), amp = g.am ? g.amp * (1 + g.am * m) : g.amp; p += off + (g.am ? 0 : g.dev * m / R); re[i] += amp * sin(p + 0.25); im[i] += amp * sin(p); }
        ph[k] = [p % 1, a % 1];
      });
      for (let i = 0; i < len; i++) { out[2 * i] = 127.5 + 127 * re[i] + Math.random() * 2 - 1; out[2 * i + 1] = 127.5 + 127 * im[i] + Math.random() * 2 - 1; }
      return out;
    };
    const timer = setInterval(() => { if (st.quiet) { at = Date.now(); n = 0; return; } while ((Date.now() - at) / 1000 * st.rate > n + 131072) { n += 131072; s.write(block()); } }, 10);
    const end = () => { clearInterval(timer); st.sockets.delete(s); }; s.on('close', end); s.on('error', end);
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ st, port: srv.address().port, cut: () => { for (const s of st.sockets) s.destroy(); }, close: () => { for (const s of st.sockets) s.destroy(); srv.close(); } })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const f = await fake(+process.argv[2] || 1234); console.log('fake rtl_tcp on port ' + f.port); }
