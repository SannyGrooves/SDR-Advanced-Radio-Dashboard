/* diagnose.js - the text behind "Diagnose kopiëren": browser, tuner, settings and the last errors. Never the serial number
 * of the dongle: it is not read here, and it is removed when an error message would contain it. */
import { S, DEF } from './state.js';
import { CAN } from './capabilities.js';
import { M, DSP, SRC, RTL, V } from './receiver.js';
import { A, soundProblem } from './audio.js';
import { USB, unsupported } from './usb.js';
import { SC } from './scope.js';
import { LOG } from './log.js';

const LEAVE_OUT = ['mems', 'scans', 'vfoA', 'vfoB'];
export function report() {
  const now = performance.now(), st = M.rtl, p = soundProblem(), v = x => x == null || x === '' ? '-' : x, ms = x => x ? Math.round(now - x) + ' ms' : 'never';
  const secret = RTL.dev && RTL.dev.serialNumber, set = Object.keys(DEF).filter(k => !LEAVE_OUT.includes(k)).map(k => k + '=' + JSON.stringify(S[k])).join(' ');
  let brands = ''; try { brands = navigator.userAgentData.brands.map(b => b.brand + ' ' + b.version).join(', '); } catch (e) { /* not in every browser */ }
  let out = ['SDR Advanced diagnose ' + new Date().toISOString(),
    'browser: ' + navigator.userAgent + (brands ? ' [' + brands + ']' : ''),
    'supports: ' + Object.entries(CAN).map(([k, x]) => k + '=' + (x ? 'yes' : 'no')).join(' ') + (unsupported() ? ', USB blocked: ' + unsupported() : ''),
    'source: ' + (SRC.kind === 'rtl' ? 'RTL-SDR' : 'simulation') + ', tuner ' + v(RTL.tunerName) + ', USB ' + RTL.state + '/' + v(RTL.mode) + (USB.busy ? ', connecting' : ''),
    'tuned: ' + S.f + ' Hz ' + S.mode + ' ' + Math.round(S.lo) + '..' + Math.round(S.hi) + ' Hz' + (S.oor ? ' (out of range)' : '') + ', window ' + SRC.center + ' Hz, ' + SRC.rate + ' S/s, view ' + V.span + ' Hz',
    'signal: ' + Math.round(M.raw) + ' dBm, SNR ' + Math.round(M.snr) + ' dB, measured ' + Math.round(M.rateMeas) + ' S/s, overload ' + (M.ovf * 100).toFixed(2) + ' %' + (st ? ', stalls ' + st.stalls + ', dropped ' + st.dropped : ''),
    'DSP: ' + (DSP.booted ? 'running' : 'not started') + ', answer ' + ms(DSP.pong) + ', measurement ' + ms(M.at) + ', restarts ' + DSP.restarts,
    'audio: ' + (A.ctx ? A.ctx.state + ', ' + A.ctx.sampleRate + ' Hz, ' + v(A.kind) + ', buffer ' + (M.fill || 0).toFixed(2) + ' s, interruptions ' + M.under : 'not started') + ', peak ' + A.peak.toFixed(4) + ', check: ' + (p ? p.id : 'ok'),
    'screen: ' + innerWidth + 'x' + innerHeight + ' @' + devicePixelRatio + ', draw ' + SC.drawMs.toFixed(1) + ' ms, open ' + Math.round(now / 1000) + ' s',
    'settings: ' + set, 'last USB error: ' + v(USB.last), 'recent events:', ...LOG.recent(30).map(l => '  ' + l)].join('\n');
  if (secret && secret.length > 3) out = out.split(secret).join('(serial left out)');
  return out;
}
export async function copyReport() {
  const s = report();
  try { await navigator.clipboard.writeText(s); return true; } catch (e) { /* not allowed: try the old way */ }
  const a = document.createElement('textarea'); a.value = s; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* none */ } a.remove(); return ok;
}
