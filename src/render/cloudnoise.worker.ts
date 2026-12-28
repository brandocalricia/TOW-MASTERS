// Tiling 3D noise for the clouds: billowy base (gradient + cell noise) and finer cells for the edges. One slab of slices per worker.
import { mulberry32 } from '../core/rng.ts';

function cells(f: number, seed: number) {
  const r = mulberry32(seed), pts = new Float32Array(f * f * f * 3); for (let i = 0; i < pts.length; i++) pts[i] = r();
  return (x: number, y: number, z: number) => { // x, y, z in 0..1, returns 1 at a point, 0 far away
    const px = x * f, py = y * f, pz = z * f, ix = px | 0, iy = py | 0, iz = pz | 0; let m = 9;
    for (let c = -1; c < 2; c++) { const zz = iz + c, wz = (zz + f) % f, oz = zz - pz; for (let b = -1; b < 2; b++) { const yy = iy + b, wy = (yy + f) % f, oy = yy - py; for (let a = -1; a < 2; a++) { const xx = ix + a, k = ((wz * f + wy) * f + ((xx + f) % f)) * 3, dx = xx + pts[k] - px, dy = oy + pts[k + 1], dz = oz + pts[k + 2], d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } } }
    return 1 - Math.min(1, Math.sqrt(m));
  };
}
function gradient(f: number, seed: number) {
  const r = mulberry32(seed), g = new Float32Array(f * f * f * 3);
  for (let i = 0; i < f * f * f; i++) { const y = r() * 2 - 1, a = r() * 6.28318, s = Math.sqrt(1 - y * y); g[i * 3] = Math.cos(a) * s; g[i * 3 + 1] = y; g[i * 3 + 2] = Math.sin(a) * s; }
  const q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number, z: number) => {
    const px = x * f, py = y * f, pz = z * f, ix = px | 0, iy = py | 0, iz = pz | 0, fx = px - ix, fy = py - iy, fz = pz - iz, u = q(fx), v = q(fy), w = q(fz), x1 = (ix + 1) % f, y1 = (iy + 1) % f, z1 = (iz + 1) % f;
    const d = (a: number, b: number, c: number, ax: number, ay: number, az: number) => { const k = ((c * f + b) * f + a) * 3; return g[k] * ax + g[k + 1] * ay + g[k + 2] * az; };
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    return l(l(l(d(ix, iy, iz, fx, fy, fz), d(x1, iy, iz, fx - 1, fy, fz), u), l(d(ix, y1, iz, fx, fy - 1, fz), d(x1, y1, iz, fx - 1, fy - 1, fz), u), v), l(l(d(ix, iy, z1, fx, fy, fz - 1), d(x1, iy, z1, fx - 1, fy, fz - 1), u), l(d(ix, y1, z1, fx, fy - 1, fz - 1), d(x1, y1, z1, fx - 1, fy - 1, fz - 1), u), v), w);
  };
}
self.onmessage = (e: MessageEvent<{ n: number; from: number; to: number }>) => {
  const { n, from, to } = e.data, out = new Float32Array(n * n * (to - from) * 2);
  const c1 = cells(4, 11), c2 = cells(8, 12), c3 = cells(16, 13), g1 = gradient(4, 21), g2 = gradient(8, 22), g3 = gradient(16, 23), d1 = cells(10, 31), d2 = cells(20, 32), d3 = cells(40, 33), h1 = gradient(32, 34); let i = 0;
  for (let z = from; z < to; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / n, Y = y / n, Z = z / n, w = c1(X, Y, Z) * 0.625 + c2(X, Y, Z) * 0.25 + c3(X, Y, Z) * 0.125, p = 0.5 + 0.9 * (g1(X, Y, Z) * 0.6 + g2(X, Y, Z) * 0.3 + g3(X, Y, Z) * 0.15);
    out[i++] = w + p * (1 - w); out[i++] = d1(X, Y, Z) * 0.5 + d2(X, Y, Z) * 0.3 + d3(X, Y, Z) * 0.2 + h1(X, Y, Z) * 0.12;
  }
  (self as unknown as Worker).postMessage({ from, out }, [out.buffer]);
};
