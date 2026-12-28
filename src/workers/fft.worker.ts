// Small-scale water detail, looks only: two tiling 128x128 wave fields plus a caustics map, about 30 times a second.
// Also bakes the foam and wind-patch pattern once. Everything leaves here as ready-to-upload texture data with mips.
// Slopes are normalised to an rms of 1; the shader scales them, so one worker serves every map and weather.
import { mulberry32 } from '../core/rng.ts';

export const FFT_N = 128, CAUSTIC_N = 256, PATTERN_N = 512;
/** Tile sizes in metres and the wavelength band each one carries. */
export const TILE = [{ size: 10.7, lo: 0.34, hi: 3.4 }, { size: 2.63, lo: 0.055, hi: 0.4 }] as const;
export const CAUSTIC_TILE = 5.35;
export type FromWorker = { t: 'pattern'; mips: Uint8Array<ArrayBuffer>[] } | { t: 'field'; time: number; slot: number; buf?: ArrayBuffer };
export type ToWorker = { t: 'init'; seed: number; wind: number; shared: SharedArrayBuffer[] | null } | { t: 'step'; time: number; slot: number; /** false: leave out the light patterns */ light: boolean; buf?: ArrayBuffer };
/** One finished field in a single block: both slope tiles as half floats, then the caustics, every mip level in a row. */
export interface FieldViews { a: Uint16Array[]; b: Uint16Array[]; c: Uint8Array[] }
const texels = (n: number) => { let s = 0; for (; n >= 1; n >>= 1) s += n * n; return s; };
export const FIELD_BYTES = texels(FFT_N) * 16 + texels(CAUSTIC_N);
export function fieldViews(buf: ArrayBufferLike): FieldViews {
  const v: FieldViews = { a: [], b: [], c: [] }; let o = 0;
  for (const l of [v.a, v.b]) for (let n = FFT_N; n >= 1; n >>= 1) { l.push(new Uint16Array(buf, o, n * n * 4)); o += n * n * 8; }
  for (let n = CAUSTIC_N; n >= 1; n >>= 1) { v.c.push(new Uint8Array(buf, o, n * n)); o += n * n; } return v;
}

const N = FFT_N, LOG = Math.log2(N);
// ---- half floats
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const half = (v: number) => {
  f32[0] = v; const x = u32[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 112; const m = x & 0x7fffff;
  if (e <= 0) return s; if (e > 30) return s | 0x7bff; e = (e << 10) | (m >>> 13); return s | (e + ((m >>> 12) & 1));
};
// ---- FFT
const rev = new Uint16Array(N), cosT = new Float32Array(N / 2), sinT = new Float32Array(N / 2);
for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < LOG; b++) if (i & (1 << b)) r |= 1 << (LOG - 1 - b); rev[i] = r; }
for (let i = 0; i < N / 2; i++) { cosT[i] = Math.cos((2 * Math.PI * i) / N); sinT[i] = Math.sin((2 * Math.PI * i) / N); }
const lr = new Float32Array(N), li = new Float32Array(N);
function line(re: Float32Array, im: Float32Array, o: number, st: number) {
  for (let i = 0; i < N; i++) { const j = o + rev[i] * st; lr[i] = re[j]; li[i] = im[j]; }
  for (let len = 2, step = N / 2; len <= N; len <<= 1, step >>= 1) {
    const h = len >> 1;
    for (let k = 0; k < h; k++) {
      const c = cosT[k * step], s = sinT[k * step];
      for (let i = k; i < N; i += len) {
        const q = i + h, a = lr[q] * c - li[q] * s, b = lr[q] * s + li[q] * c;
        lr[q] = lr[i] - a; li[q] = li[i] - b; lr[i] += a; li[i] += b;
      }
    }
  }
  for (let i = 0; i < N; i++) { const j = o + i * st; re[j] = lr[i]; im[j] = li[i]; }
}
function ifft2(re: Float32Array, im: Float32Array) { for (let y = 0; y < N; y++) line(re, im, y * N, 1); for (let x = 0; x < N; x++) line(re, im, x, N); }

interface Field { size: number; h0r: Float32Array; h0i: Float32Array; w: Float32Array; kx: Float32Array; ky: Float32Array; ar: Float32Array; ai: Float32Array; br: Float32Array; bi: Float32Array; lv: Float32Array[] }
function makeField(tile: { size: number; lo: number; hi: number }, wind: number, seed: number): Field {
  const r = mulberry32(seed), f = () => new Float32Array(N * N), F: Field = { size: tile.size, h0r: f(), h0i: f(), w: f(), kx: f(), ky: f(), ar: f(), ai: f(), br: f(), bi: f(), lv: [] };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.28318 * r());
  let m = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, nx = x < N / 2 ? x : x - N, ny = y < N / 2 ? y : y - N, kx = (2 * Math.PI * nx) / tile.size, ky = (2 * Math.PI * ny) / tile.size, k = Math.hypot(kx, ky);
    F.kx[i] = kx; F.ky[i] = ky; if (k < 1e-6) continue;
    const L = (2 * Math.PI) / k; if (L < tile.lo * 0.6 || L > tile.hi * 1.5) continue;
    // Ripples spread much wider than swell, but still lean with the wind.
    const c = (kx * Math.cos(wind) + ky * Math.sin(wind)) / k, spread = 0.18 + 0.82 * Math.max(0, c) ** 2 + 0.12 * Math.min(0, c) ** 2;
    const edge = Math.min(1, Math.max(0, (L - tile.lo * 0.6) / (tile.lo * 0.4))) * Math.min(1, Math.max(0, (tile.hi * 1.5 - L) / (tile.hi * 0.5)));
    const a = Math.sqrt(spread * edge) / k ** 1.86; // slope energy falls slowly with frequency: crisp, not noisy
    F.h0r[i] = gauss() * a; F.h0i[i] = gauss() * a; F.w[i] = Math.sqrt(9.81 * k + 7.4e-5 * k * k * k); m += (F.h0r[i] ** 2 + F.h0i[i] ** 2) * k * k * 2;
  }
  const s = 1 / Math.sqrt(m); for (let i = 0; i < N * N; i++) { F.h0r[i] *= s; F.h0i[i] *= s; }
  for (let n = N; n >= 1; n >>= 1) F.lv.push(new Float32Array(n * n * 4));
  return F;
}
function evolve(F: Field, t: number) {
  const { h0r, h0i, w, kx, ky, ar, ai, br, bi } = F;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, j = ((N - y) % N) * N + ((N - x) % N), c = Math.cos(w[i] * t), s = -Math.sin(w[i] * t);
    // h(k) = h0(k) e^-iwt + conj(h0(-k)) e^iwt, which keeps every wave travelling with the wind and the field real
    const hr = h0r[i] * c - h0i[i] * s + h0r[j] * c - h0i[j] * s, hi = h0r[i] * s + h0i[i] * c - h0r[j] * s - h0i[j] * c;
    const xr = -hi * kx[i], xi = hr * kx[i], yr = -hi * ky[i], yi = hr * ky[i]; // i k h
    ar[i] = xr - yi; ai[i] = xi + yr; br[i] = hr; bi[i] = hi;
  }
  ifft2(ar, ai); ifft2(br, bi);
  const o = F.lv[0]; for (let i = 0, q = 0; i < N * N; i++, q += 4) { const a = ar[i], b = ai[i]; o[q] = a; o[q + 1] = b; o[q + 2] = a * a + b * b; o[q + 3] = br[i]; }
}
function halfMips(F: Field, out: Uint16Array[]) {
  for (let l = 0, n = N; n >= 1; l++, n >>= 1) {
    const s = F.lv[l], d = out[l]; for (let i = 0; i < s.length; i++) d[i] = half(s[i]);
    if (n > 1) { const h = n >> 1, q = F.lv[l + 1]; for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) q[(y * h + x) * 4 + c] = (s[(y * 2 * n + x * 2) * 4 + c] + s[(y * 2 * n + x * 2 + 1) * 4 + c] + s[((y * 2 + 1) * n + x * 2) * 4 + c] + s[((y * 2 + 1) * n + x * 2 + 1) * 4 + c]) * 0.25; }
  }
}
// ---- caustics: push a grid of light rays through the surface and count where they land
const CN = CAUSTIC_N, acc = new Float32Array(CN * CN), clv: Float32Array[] = []; for (let n = CN; n >= 1; n >>= 1) clv.push(new Float32Array(n * n));
function causticMips(F: Field, out: Uint8Array[]) {
  acc.fill(0); const a = F.lv[0], per = CN / N, amp = 0.62 * (CN / CAUSTIC_TILE) * 0.115, S = 3, st = N / (CN / 2) / S;
  void per;
  // half the big tile (5.35 m) wrapped by reading the field at double rate keeps lines about 20-40 cm wide
  for (let y = 0; y < (CN / 2) * S; y++) for (let x = 0; x < (CN / 2) * S; x++) {
    const gx = x * st, gy = y * st, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, x1 = (ix + 1) & (N - 1), y1 = (iy + 1) & (N - 1), i0 = (iy * N + ix) * 4, i1 = (iy * N + x1) * 4, i2 = (y1 * N + ix) * 4, i3 = (y1 * N + x1) * 4;
    const w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy;
    const sx = a[i0] * w0 + a[i1] * w1 + a[i2] * w2 + a[i3] * w3, sy = a[i0 + 1] * w0 + a[i1 + 1] * w1 + a[i2 + 1] * w2 + a[i3 + 1] * w3;
    const px = gx * 2 - sx * amp, py = gy * 2 - sy * amp, jx = Math.floor(px), jy = Math.floor(py), dx = px - jx, dy = py - jy, X0 = jx & (CN - 1), X1 = (jx + 1) & (CN - 1), Y0 = (jy & (CN - 1)) * CN, Y1 = ((jy + 1) & (CN - 1)) * CN;
    acc[Y0 + X0] += (1 - dx) * (1 - dy); acc[Y0 + X1] += dx * (1 - dy); acc[Y1 + X0] += (1 - dx) * dy; acc[Y1 + X1] += dx * dy;
  }
  const mean = ((CN / 2) * S) ** 2 / (CN * CN), l0 = clv[0];
  for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) { const l = (x - 1) & (CN - 1), r = (x + 1) & (CN - 1), u = ((y - 1) & (CN - 1)) * CN, d = ((y + 1) & (CN - 1)) * CN, c = y * CN; l0[c + x] = (acc[c + x] * 4 + (acc[c + l] + acc[c + r] + acc[u + x] + acc[d + x]) * 2 + acc[u + l] + acc[u + r] + acc[d + l] + acc[d + r]) / 16 / mean; }
  for (let l = 0, n = CN; n >= 1; l++, n >>= 1) {
    const s = clv[l], o = out[l]; for (let i = 0; i < s.length; i++) o[i] = Math.min(255, s[i] * 42.5); // 1.0 = 42.5, headroom to 6
    if (n > 1) { const h = n >> 1, q = clv[l + 1]; for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) q[y * h + x] = (s[y * 2 * n + x * 2] + s[y * 2 * n + x * 2 + 1] + s[(y * 2 + 1) * n + x * 2] + s[(y * 2 + 1) * n + x * 2 + 1]) * 0.25; }
  }
}
// ---- pattern: R wind patches, G slow warp noise, B foam lace, A fine bubbles. B and A are rank-equalised, so "density d" really covers d of the surface.
function bakePattern(seed: number): Uint8Array<ArrayBuffer>[] {
  const M = PATTERN_N, rnd = mulberry32(seed ^ 0xf0a3), G = 64, grid: Float32Array[] = [];
  for (let k = 0; k < 6; k++) { const g = new Float32Array(G * G); for (let i = 0; i < g.length; i++) g[i] = rnd(); grid.push(g); }
  const vn = (k: number, x: number, y: number, p: number) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; const ix = x | 0, iy = y | 0; let fx = x - ix, fy = y - iy; fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); const g = grid[k], a = (iy % p) * G, b = ((iy + 1) % p) * G, x1 = (ix + 1) % p; return (g[a + ix] * (1 - fx) + g[a + x1] * fx) * (1 - fy) + (g[b + ix] * (1 - fx) + g[b + x1] * fx) * fy; };
  const fbm = (k: number, u: number, v: number, p: number, o: number) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vn((k + i) % 6, u * p, v * p, p); n += a; a *= 0.52; p = Math.min(p * 2, G); } return s / n; };
  const cells = (cn: number, sd: number) => { const r = mulberry32(sd), p = new Float32Array(cn * cn * 3); for (let i = 0; i < p.length; i++) p[i] = r(); return p; };
  const worley = (P: Float32Array, cn: number, u: number, v: number) => { const x = u * cn, y = v * cn, ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = (((ix + i) % cn) + cn) % cn, cy = (((iy + j) % cn) + cn) % cn, q = (cy * cn + cx) * 3, dx = ix + i + P[q] - x, dy = iy + j + P[q + 1] - y, d = Math.sqrt(dx * dx + dy * dy) - P[q + 2] * 0.22; if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; } return f2 - f1; };
  const c1 = cells(9, seed ^ 1), c2 = cells(23, seed ^ 2), c3 = cells(58, seed ^ 3), c4 = cells(97, seed ^ 4), ch = [0, 1, 2, 3].map(() => new Float32Array(M * M));
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const i = y * M + x, u = x / M, v = y / M;
    const w1 = fbm(0, u, v, 5, 4) - 0.5, w2 = fbm(3, u, v, 5, 4) - 0.5, w3 = fbm(1, u + w1 * 0.3, v + w2 * 0.3, 7, 4) - 0.5, w4 = fbm(4, u + w2 * 0.3, v - w1 * 0.3, 7, 4) - 0.5;
    ch[0][i] = fbm(2, u + w1 * 0.25, v + w2 * 0.25, 4, 5); ch[1][i] = fbm(5, u + w3 * 0.2, v + w4 * 0.2, 6, 5);
    const X = u + w3 * 0.2 + w1 * 0.1, Y = v + w4 * 0.2 + w2 * 0.1, e1 = worley(c1, 9, X, Y), e2 = worley(c2, 23, X + w1 * 0.08, Y + w2 * 0.08), e3 = worley(c3, 58, u + w3 * 0.05, v + w4 * 0.05), e4 = worley(c4, 97, u, v);
    const web = (e: number, w: number) => Math.exp(-e / w);
    ch[2][i] = web(e1, 0.16) * 0.9 + web(e2, 0.2) * 0.55 * (0.4 + web(e1, 0.5)) + web(e3, 0.25) * 0.2 + (fbm(2, X, Y, 6, 4) - 0.5) * 1.5;
    ch[3][i] = web(e3, 0.3) * 0.6 + web(e4, 0.35) * 0.55 + (fbm(0, X, Y, 9, 4) - 0.5) * 0.9;
  }
  const norm = (a: Float32Array) => { let lo = 1e9, hi = -1e9; for (const q of a) { if (q < lo) lo = q; if (q > hi) hi = q; } for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) / (hi - lo); };
  const rank = (a: Float32Array) => { norm(a); const H = new Float64Array(4097); for (const q of a) H[Math.floor(q * 4095) + 1]++; for (let i = 1; i < 4097; i++) H[i] += H[i - 1]; for (let i = 0; i < a.length; i++) { const q = a[i] * 4095, b = Math.floor(q); a[i] = (H[b] + (H[b + 1] - H[b]) * (q - b)) / a.length; } };
  rank(ch[0]); rank(ch[1]); rank(ch[2]); rank(ch[3]);
  let cur = new Float32Array(M * M * 4); for (let i = 0; i < M * M; i++) for (let c = 0; c < 4; c++) cur[i * 4 + c] = ch[c][i];
  const mips: Uint8Array<ArrayBuffer>[] = [];
  for (let n = M; n >= 1; n >>= 1) {
    const o = new Uint8Array(n * n * 4); for (let i = 0; i < o.length; i++) o[i] = Math.round(cur[i] * 255); mips.push(o);
    if (n > 1) { const h = n >> 1, q = new Float32Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) q[(y * h + x) * 4 + c] = (cur[(y * 2 * n + x * 2) * 4 + c] + cur[(y * 2 * n + x * 2 + 1) * 4 + c] + cur[((y * 2 + 1) * n + x * 2) * 4 + c] + cur[((y * 2 + 1) * n + x * 2 + 1) * 4 + c]) / 4; cur = q; }
  }
  return mips;
}


if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let A: Field, B: Field, slots: FieldViews[] | null = null; const post = (m: FromWorker, tr: Transferable[]) => (self as any).postMessage(m, tr);
  self.onmessage = (e: MessageEvent<ToWorker>) => {
    const m = e.data;
    if (m.t === 'init') { slots = m.shared?.map(fieldViews) ?? null; A = makeField(TILE[0], m.wind, m.seed ^ 0x11); B = makeField(TILE[1], m.wind + 0.5, m.seed ^ 0x22); const mips = bakePattern(1234); post({ t: 'pattern', mips }, mips.map((q) => q.buffer)); return; }
    const buf = slots ? undefined : m.buf ?? new ArrayBuffer(FIELD_BYTES), v = slots ? slots[m.slot] : fieldViews(buf!);
    evolve(A, m.time); halfMips(A, v.a); evolve(B, m.time); halfMips(B, v.b); if (m.light) causticMips(A, v.c); post({ t: 'field', time: m.time, slot: m.slot, buf }, buf ? [buf] : []);
  };
}
