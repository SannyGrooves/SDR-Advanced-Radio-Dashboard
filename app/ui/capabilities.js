/* capabilities.js - what this browser can do, tested by feature and never by browser name. */
export const CAN = {
  secure: !!window.isSecureContext,
  webusb: 'usb' in navigator,
  worker: typeof Worker !== 'undefined',
  audio: !!(window.AudioContext || window.webkitAudioContext),
  worklet: typeof AudioWorkletNode !== 'undefined' && typeof AudioContext !== 'undefined' && 'audioWorklet' in AudioContext.prototype,
  webgl2: (() => {
    try { const c = document.createElement('canvas').getContext('webgl2'); if (!c) return false; const ok = c.getParameter(c.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0; c.getExtension('WEBGL_lose_context')?.loseContext(); return ok; }
    catch (e) { return false; }
  })(),
  storage: (() => { try { localStorage.setItem('sdr-advanced-test', '1'); localStorage.removeItem('sdr-advanced-test'); return true; } catch (e) { return false; } })()
};
