/* scope3d.js - the last seconds of the spectrum as a surface, with WebGL 2. The front edge has exactly the scale of the
 * frequency axis below it, so that a click tunes to the right frequency. Without WebGL 2 the button is disabled. */
import { toDb } from './scope.js';
const NX = 256, NY = 96;
const VS = `#version 300 es
precision highp float; precision highp int; uniform sampler2D h; uniform int first; in ivec2 p; out float v; out float d;
void main(){ int row=(first-p.y+${NY * 4})%${NY}; v=texelFetch(h,ivec2(p.x,row),0).r; d=float(p.y)/${(NY - 1).toFixed(1)};
 float x=(float(p.x)+.5)/${NX.toFixed(1)}*2.-1.; float s=mix(1.,.72,d); gl_Position=vec4(x*s,-.98+1.25*d*(1.-.25*d)+v*.72*s,d*.9,1.); }`;
const FS = `#version 300 es
precision highp float; uniform sampler2D lut; in float v; in float d; out vec4 o;
void main(){ vec3 c=texture(lut,vec2(clamp(v,0.,1.),.5)).rgb; o=vec4(mix(c*1.1+.015,vec3(.03,.045,.07),d*.72),1.); }`;
export class Surface {
  static create(canvas, onLost) { try { return new Surface(canvas, onLost); } catch (e) { console.warn('3D', e.message); return null; } }
  constructor(canvas, onLost) {
    const g = this.g = canvas.getContext('webgl2', { antialias: true, alpha: false }); if (!g) throw new Error('no WebGL 2');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); onLost(); }, { once: true });
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
    const p = this.p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const pt = new Int16Array(NX * NY * 2), ix = new Uint16Array((NX - 1) * (NY - 1) * 6); let k = 0;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { pt[k++] = x; pt[k++] = y; }
    k = 0; for (let y = NY - 2; y >= 0; y--) for (let x = 0; x < NX - 1; x++) { const a = y * NX + x; ix.set([a, a + 1, a + NX, a + 1, a + NX + 1, a + NX], k); k += 6; }
    this.n = k; const at = g.getAttribLocation(p, 'p');
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, pt, g.STATIC_DRAW); g.enableVertexAttribArray(at); g.vertexAttribIPointer(at, 2, g.SHORT, 0, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
    const tex = () => { const x = g.createTexture(); g.bindTexture(g.TEXTURE_2D, x); for (const [n, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, n, v); return x; };
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1); this.h = tex(); this.data = new Uint8Array(NX * NY); g.texImage2D(g.TEXTURE_2D, 0, g.R8, NX, NY, 0, g.RED, g.UNSIGNED_BYTE, this.data);
    this.l = tex(); this.u = n => g.getUniformLocation(p, n); g.enable(g.DEPTH_TEST);
  }
  /* rows: the history of scope.js; cur: the newest one to show */
  draw(sc, cur, view, lut) {
    const g = this.g, d = this.data, lo = sc.floor, r = Math.max(10, sc.top - lo), end = cur ? sc.rows.indexOf(cur) : -1; d.fill(0);
    const lv = new Uint8Array(256); for (let q = 1; q < 256; q++) lv[q] = Math.max(0, Math.min(255, (toDb(q) - lo) / r * 255));
    for (let y = 0; y < NY; y++) {
      const row = sc.rows[end - y * 2]; if (!row) break;
      const L = row.q.length, k = view.span / row.span * L / NX, b = (view.lo - (row.mid - row.span / 2)) / row.span * L;
      for (let x = 0; x < NX; x++) { let m = 0; for (let j = Math.floor(b + x * k), e = Math.max(j + 1, Math.floor(b + (x + 1) * k)); j < e; j++) if (j >= 0 && j < L && row.q[j] > m) m = row.q[j]; d[(NY - 1 - y) * NX + x] = lv[m]; }
    }
    g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight); g.clearColor(0.03, 0.045, 0.07, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.useProgram(this.p);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.h); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, NX, NY, g.RED, g.UNSIGNED_BYTE, d);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.l); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 256, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(lut.buffer));
    g.uniform1i(this.u('h'), 0); g.uniform1i(this.u('lut'), 1); g.uniform1i(this.u('first'), NY - 1);
    g.drawElements(g.TRIANGLES, this.n, g.UNSIGNED_SHORT, 0);
  }
}
