'use strict';
/* ===========================================================================
 * source-pi.js - RtlPi: the RTL-SDR of the computer that serves this page (pi/sdr-pi.py), for example a Raspberry Pi.
 * It takes the place of RtlUsb (source-rtl.js) and has the same interface, so the rest of the app does not know the
 * difference. Only pages from that server have data-server="pi" on <html>.
 * The settings of the radio are shared by all devices: push() sends a change, 'shared' brings the changes of others.
 * ========================================================================= */
const PI = document.documentElement.dataset.server === 'pi';
const PI_DEV = { vendorId: 0x0bda, productId: 0x2838, serialNumber: '' };      // stands for "the dongle there" in ui/usb.js

class RtlPi extends Emitter {
  constructor(newPort) {
    super();
    this.kind = 'rtl'; this.label = 'RTL'; this.mode = 'net'; this.newPort = newPort;
    this.dev = null; this.state = 'idle'; this.rate = 2048000; this.center = 100e6; this.pending = null; this.want = null;
    this.gain = null; this.ppm = 0; this.biasTee = false; this.direct = false; this.offsetTune = true; this.inflight = 0; this.tunerName = ''; this.v4 = false;
    this.id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    this.now = null; this.todo = null; this.sending = null; this.hold = false; this.w = null; this.opening = null;
  }
  worker() {
    if (this.w) return;
    this.w = new Worker('js/pi-worker.js'); this.reattach();
    this.w.onmessage = e => {
      const m = e.data, o = this.opening;
      if (m.opened) { this.opening = null; if (o) o.res(m.opened); }
      else if ('failed' in m) { this.opening = null; if (o) o.rej(this.error(m.failed)); }
      else if (m.state) this.got(m.state);
      else if (m.stats) { if (this.isOpen()) this.emit('stats', m.stats); }
      else if (m.act) { if (this.isOpen()) this.emit('act', m.act); }
      else if (m.lost) this.lost('net');
    };
    this.w.onerror = e => { console.warn('Pi worker', e.message); if (this.opening) { this.opening.rej(this.error(0)); this.opening = null; } };
  }
  reattach() { if (this.w) { const p = this.newPort(); this.w.postMessage({ port: p }, [p]); } }
  /* pi: which explanation belongs to it (ui/usb.js) */
  error(status, why) {
    if (status === 401) { location.reload(); return Object.assign(new Error('login'), { pi: 'login' }); }
    return Object.assign(new Error(why || (status ? 'HTTP ' + status : 'network')), { pi: status === 503 ? 'full' : why ? 'dongle' : 'net' });
  }
  async open(device) {
    this.worker(); this.dev = device; this.state = 'opening'; this.emit('status', 'opening');
    try {
      const st = await new Promise((res, rej) => { this.opening = { res, rej }; this.w.postMessage({ open: this.id }); });
      if (!st.online) throw this.error(0, st.why);
      this.todo = null; this.state = 'open'; this.take(st); this.emit('shared', st); this.emit('status', 'open');
    } catch (e) { this.w.postMessage({ close: 1 }); this.state = 'idle'; this.dev = null; this.emit('status', 'idle'); throw e; }
  }
  /* the state of the server: what the dongle does */
  take(st) {
    this.now = st; this.tunerName = st.tuner; this.v4 = st.v4; this.rate = st.rate; this.gain = st.gain; this.ppm = st.ppm; this.direct = st.direct; this.biasTee = st.bias;
    this.center = st.center; this.want = st.center; this.pending = null;
  }
  got(st) {
    if (!this.isOpen()) return;
    if (!st.online) { this.lost('pi'); return; }
    if (this.todo || this.sending || (this.now && st.rev < this.now.rev)) return;      // our own change is on its way; its answer has everything
    const rate = this.rate, center = this.center; this.take(st);
    if (rate !== st.rate) this.emit('rated', st.rate);
    if (st.by !== this.id) this.emit('shared', st); if (center !== st.center) this.emit('tuned', st.center);
  }
  /* send changes; while one is on its way the next ones are put together */
  push(set) {
    if (!this.isOpen()) return Promise.resolve();
    this.todo = Object.assign(this.todo || {}, set);
    if (!this.sending) this.sending = this.flush().finally(() => { this.sending = null; });
    return this.sending;
  }
  async flush() {
    let st = null; await null;      // the frequency and the window that belongs to it are set one after the other: send them together
    while (this.todo && this.isOpen()) {
      const set = this.todo; this.todo = null; let r;
      try { r = await fetch('api/set', { method: 'POST', headers: { 'X-SDR': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: this.id, set }) }); }
      catch (e) { if (st) this.take(st); this.pending = null; return; }      // the stream notices that the network is gone
      if (r.status === 401) { location.reload(); return; }
      const o = await r.json();
      if (!r.ok) { this.todo = null; if (this.now) { this.take(this.now); this.emit('shared', this.now); } throw new Error(o.error); }
      st = o;
    }
    if (!st || !this.isOpen()) return;
    const rate = this.rate; if (st.center !== this.want) this.w.postMessage({ want: st.center }); this.take(st);
    if (rate !== st.rate) this.emit('rated', st.rate); this.emit('tuned', st.center);
  }
  async lost(reason) {
    if (this.state !== 'open') return;
    await this.close(); this.emit('lost', reason);
  }
  close() {
    this.state = 'idle'; this.dev = null; this.pending = null; this.todo = null; this.now = null; if (this.w) this.w.postMessage({ close: 1 }); return Promise.resolve();
  }
  start() { return Promise.resolve(); }
  stop() { return this.close(); }
  isOpen() { return this.state === 'open'; }
  /* hold: following another device, which has chosen the window already */
  tune(c) {
    if (this.hold || c === this.want) return Promise.resolve();
    this.want = c; if (!this.isOpen()) return Promise.resolve();
    this.pending = c; this.w.postMessage({ want: c });
    return this.push({ center: c }).catch(e => this.emit('error', e));
  }
  async setRate(r) { if (!this.isOpen()) this.rate = r; else await this.push({ rate: r }); return this.rate; }
  setGain(g) { this.gain = g; return this.push({ gain: g }); }
  setPpm(p) { this.ppm = p | 0; return this.push({ ppm: p | 0 }); }
  setBiasTee(on) { this.biasTee = !!on; return this.push({ bias: !!on }); }
  setDirect(on) { this.direct = !!on; return this.push({ direct: !!on }); }
  setInflight() { /* USB only */ }
  ranges() { return RtlSource.prototype.ranges.call(this); }
  inRange(f) { return this.ranges().some(([a, b]) => f >= a && f <= b); }
  halfUsable() { return 0.45 * this.rate; }
  offset() { return this.offsetTune ? Math.round(this.rate / 8 / 1000) * 1000 : 0; }
}
