/* palettes.js - colours of the waterfall: 256 steps from noise (0) to the strongest signal (255), as 0xAABBGGRR for ImageData */
const PALETTES = {
  dusk: [[0, [5, 8, 20]], [0.2, [16, 30, 74]], [0.42, [28, 92, 168]], [0.62, [70, 190, 210]], [0.8, [255, 214, 110]], [1, [255, 250, 235]]],
  ember: [[0, [6, 5, 9]], [0.25, [52, 14, 60]], [0.5, [166, 38, 62]], [0.75, [245, 140, 40]], [1, [255, 246, 200]]],
  forest: [[0, [3, 10, 10]], [0.3, [8, 58, 54]], [0.6, [40, 150, 96]], [0.82, [190, 226, 90]], [1, [255, 255, 226]]],
  gray: [[0, [6, 7, 9]], [1, [245, 246, 248]]]
};
export const PALETTE_NAMES = Object.keys(PALETTES);
const made = {};
export function lut(name) {
  if (made[name]) return made[name];
  const st = PALETTES[name] || PALETTES.dusk, out = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = i / 255; let j = 0; while (j < st.length - 2 && x > st[j + 1][0]) j++;
    const a = st[j], b = st[j + 1], u = (x - a[0]) / (b[0] - a[0]), c = k => Math.round(a[1][k] + (b[1][k] - a[1][k]) * u);
    out[i] = (255 << 24 | c(2) << 16 | c(1) << 8 | c(0)) >>> 0;
  }
  return made[name] = out;
}
