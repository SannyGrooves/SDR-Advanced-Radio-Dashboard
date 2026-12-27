/* audio.js - from the DSP worker to the speakers: AudioContext, AudioWorklet and the fallback without a worklet, and
 * "why is it silent?". From SOURCE (v3/js/app.js audioStart/buildAudioGraph and v3/js/sound.js). */
import { S, DEF } from './state.js';
import { CAN } from './capabilities.js';
import { DSP, RTL, SRC, M, changed, setMode, emit, on } from './receiver.js';
import { LOG } from './log.js';
import { t, fmtFreq } from './i18n.js';

export const A = { ctx: null, an: null, tbuf: null, fbuf: null, kind: '', init: null, flush: null, link: null, stopped: false, peak: 0, quietAt: 0 };

/* call this inside a click or key handler: browsers allow sound only after one */
export function audioStart() {
  if (!CAN.audio) { emit('toast', ['noAudioApi']); return Promise.resolve(false); }
  const failed = e => { console.error('audio', e); emit('toast', ['audioFailed', { msg: e.message }]); S.power = false; changed(); return false; };
  try {
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      A.ctx = new AC({ latencyHint: 'playback' });      // larger sound-card buffer: fewer drop-outs
      // after sleep or another audio device
      A.ctx.onstatechange = () => { LOG.add('audio', A.ctx.state); if (S.power && A.ctx.state !== 'running' && A.ctx.state !== 'closed') A.ctx.resume().catch(() => {}); };
      A.an = A.ctx.createAnalyser(); A.an.fftSize = 2048; A.an.smoothingTimeConstant = 0.5; A.an.minDecibels = -110; A.an.maxDecibels = -10;
      A.tbuf = new Float32Array(A.an.fftSize); A.fbuf = new Float32Array(A.an.frequencyBinCount);
      A.an.connect(A.ctx.destination); A.init = buildGraph();
    }
    const r = A.ctx.resume();      // the synchronous part of the user gesture
    S.power = true; A.stopped = false; changed();
    return Promise.all([r, A.init]).then(() => true, failed);
  } catch (e) { return Promise.resolve(failed(e)); }
}
async function buildGraph() {
  let done = false, take = null;      // take(port): our end of the link with the DSP worker
  if (A.ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
    try {
      await A.ctx.audioWorklet.addModule('js/audio-worklet.js');
      const node = new AudioWorkletNode(A.ctx, 'sdr-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      take = port => node.port.postMessage({ port }, [port]);
      node.connect(A.an); A.node = node; A.kind = 'AudioWorklet'; A.flush = () => node.port.postMessage({ flush: 1 }); done = true;
    } catch (e) { console.warn('AudioWorklet not available, using ScriptProcessor', e); }
  }
  if (!done) {      // fallback: a ring buffer on the main thread
    const cap = A.ctx.sampleRate * 2, buf = new Float32Array(cap); let r = 0, w = 0, n = 0, prim = true, under = 0, cnt = 0, st = 'B', link = null;
    take = port => {
      link = port;
      port.onmessage = ev => {
        const a = ev.data && ev.data.audio; if (!a) return; st = ev.data.stereo || 'B';
        for (let i = 0; i < a.length; i++) { buf[w] = a[i]; w = (w + 1) % cap; } n += a.length;
        if (n > cap / 2) { const d = n - (A.ctx.sampleRate * 0.22 | 0); r = (r + d) % cap; n -= d; }
      };
    };
    const sp = A.ctx.createScriptProcessor(4096, 0, 2);
    sp.onaudioprocess = ev => {
      const L = ev.outputBuffer.getChannelData(0), R = ev.outputBuffer.getChannelData(1);
      if (prim && n > A.ctx.sampleRate * 0.2) prim = false;
      for (let i = 0; i < L.length; i++) { let v = 0; if (!prim && n > 0) { v = buf[r]; r = (r + 1) % cap; n--; } else if (!prim) { prim = true; under++; } L[i] = st === 'R' ? 0 : v; R[i] = st === 'L' ? 0 : v; }
      if (++cnt >= 2) { cnt = 0; link.postMessage({ fill: n / A.ctx.sampleRate, under }); }
    };
    sp.connect(A.an); A.node = sp; A.kind = 'ScriptProcessor'; A.flush = () => { r = w = n = 0; prim = true; };
  }
  A.link = () => { const ch = new MessageChannel(); take(ch.port2); DSP.postMessage({ type: 'audioPort', port: ch.port1, rate: A.ctx.sampleRate }, [ch.port1]); };
  A.link();
}
export function audioStop() { if (A.ctx) A.ctx.suspend().catch(() => {}); S.power = false; A.stopped = true; changed(); }
on('dsp-new', () => { if (A.link) A.link(); });
on('source', () => { if (A.flush) A.flush(); });

/* ---------- why is it silent? ---------- */
/* the first step that stops the sound, or null when it leaves the page. bar: worth a message on the screen */
export function soundProblem() {
  const now = performance.now(), rtl = SRC === RTL, p = (id, bar, fix, vars) => ({ id, bar, fix: fix ? t('sndFix_' + fix) : '', text: t('snd_' + id + (id === 'off' && rtl && !A.stopped ? 'Rtl' : ''), vars) });
  if (!S.power) return p('off', rtl && !A.stopped, 'on');
  if (!A.ctx || A.ctx.state !== 'running') return p('blocked', true, 'on');
  if (DSP.stale(1500)) return p('dsp', true);
  if (now - M.at > 1500) return p('nodata', true);
  if (S.oor) return p('range', false, '', { f: fmtFreq(S.f) });
  if (S.mute) return p('mute', false, 'mute');
  if (S.vol <= -36) return p('vol', false, 'vol', { vol: S.vol });
  if (rtl && S.f >= 87.5e6 && S.f <= 108e6 && S.mode !== 'wfm') return p('mode', true, 'mode');
  if (S.sql && !M.sqlOpen) return p('sql', false, 'sql');
  if (A.quietAt && now - A.quietAt > 2000) return p('quiet', true);
  return null;
}
export function soundFix(id) {
  if (id === 'mute') S.mute = false; else if (id === 'vol') S.vol = DEF.vol; else if (id === 'sql') S.sql = false; else if (id === 'mode') setMode('wfm');
  if (!S.power || !A.ctx || A.ctx.state !== 'running') return audioStart();
  changed(); return Promise.resolve(true);
}
/* every 200 ms: the peak of what leaves the page */
export function soundLevel() {
  if (S.power && A.an && A.ctx.state === 'running') {
    A.an.getFloatTimeDomainData(A.tbuf); let pk = 0; for (const x of A.tbuf) { const y = x < 0 ? -x : x; if (y > pk) pk = y; }
    A.peak = pk; A.quietAt = pk > 1e-4 ? 0 : A.quietAt || performance.now();
  } else { A.peak = 0; A.quietAt = 0; }
  return A.peak;
}
/* one second of 440 Hz straight to the speakers: no source, DSP, volume or squelch in between */
export async function soundTest() {
  if (!await audioStart()) return false;
  const c = A.ctx, o = c.createOscillator(), g = c.createGain(), at = c.currentTime + 0.05;
  o.frequency.value = 440; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.2, at + 0.03); g.gain.setValueAtTime(0.2, at + 1); g.gain.linearRampToValueAtTime(0, at + 1.05);
  o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + 1.1);
  return new Promise(res => { o.onended = () => { g.disconnect(); res(true); }; });
}
