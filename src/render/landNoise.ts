// Gradient noise with exact derivatives. Pure maths: used by the terrain worker, tools and tests. No three.js.
export interface N3 { v: number; x: number; y: number }
const GX = new Float64Array(256), GY = new Float64Array(256);
for (let i = 0; i < 256; i++) { const a = (i * 2.399963229728653) % (Math.PI * 2); GX[i] = Math.cos(a); GY[i] = Math.sin(a); }
const h2 = (x: number, y: number, s: number) => { let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(s, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0; };
export const rnd2 = (x: number, y: number, s: number) => h2(x | 0, y | 0, s) / 4294967296;
/** Perlin noise in about -1..1 with derivatives. period 0 = endless. */
export function noised(x: number, y: number, seed: number, out: N3, period = 0): N3 {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  let x0 = ix, x1 = ix + 1, y0 = iy, y1 = iy + 1;
  if (period) { x0 = ((x0 % period) + period) % period; x1 = (x0 + 1) % period; y0 = ((y0 % period) + period) % period; y1 = (y0 + 1) % period; }
  const a = h2(x0, y0, seed) & 255, b = h2(x1, y0, seed) & 255, c = h2(x0, y1, seed) & 255, d = h2(x1, y1, seed) & 255;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), dux = 30 * fx * fx * (fx * (fx - 2) + 1), duy = 30 * fy * fy * (fy * (fy - 2) + 1);
  const va = GX[a] * fx + GY[a] * fy, vb = GX[b] * (fx - 1) + GY[b] * fy, vc = GX[c] * fx + GY[c] * (fy - 1), vd = GX[d] * (fx - 1) + GY[d] * (fy - 1), K = 1.5;
  const k = va - vb - vc + vd;
  out.v = K * (va + ux * (vb - va) + uy * (vc - va) + ux * uy * k);
  out.x = K * (GX[a] + ux * (GX[b] - GX[a]) + uy * (GX[c] - GX[a]) + ux * uy * (GX[a] - GX[b] - GX[c] + GX[d]) + dux * (uy * k + vb - va));
  out.y = K * (GY[a] + ux * (GY[b] - GY[a]) + uy * (GY[c] - GY[a]) + ux * uy * (GY[a] - GY[b] - GY[c] + GY[d]) + duy * (ux * k + vc - va));
  return out;
}
const t: N3 = { v: 0, x: 0, y: 0 };
export const noise = (x: number, y: number, seed: number) => noised(x, y, seed, t).v;
export function fbm(x: number, y: number, seed: number, oct: number, gain = 0.5): number {
  let a = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noised(x, y, seed + i, t).v; n += a; a *= gain; const q = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6; x = q; }
  return s / n;
}
/** Derivative-damped fbm: detail dies on steep ground, so ridges stay sharp and valleys fill smooth, like worn rock. */
export function eroded(x: number, y: number, seed: number, oct: number, damp = 1): number {
  let a = 1, s = 0, n = 0, dx = 0, dy = 0;
  for (let i = 0; i < oct; i++) {
    noised(x, y, seed + i, t); dx += t.x * a; dy += t.y * a; s += (a * t.v) / (1 + damp * (dx * dx + dy * dy)); n += a; a *= 0.5;
    const q = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6; x = q;
  }
  return s / n;
}
export const ridge = (v: number) => 1 - Math.abs(v);
/** Smoothstep, either way round. */
export const sstep = (a: number, b: number, v: number) => { const q = (v - a) / (b - a), k = q <= 0 ? 0 : q >= 1 ? 1 : q; return k * k * (3 - 2 * k); };
