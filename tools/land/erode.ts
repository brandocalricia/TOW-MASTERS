// Bakes tiling mountain heightfields: derivative-damped ridged noise, domain warp, then rain-drop erosion and talus slip.
//   node tools/land/erode.ts alps|mesa <out dir> [preview.png]
// File: gzip of u16 heights (row by row, 0..65535 = 0..1) followed by u8 "wash" (where water ran and gravel settled).
import fs from 'node:fs'; import zlib from 'node:zlib';
import { noised, type N3, sstep } from '../../src/render/landNoise.ts'; import { mulberry32 } from '../../src/core/rng.ts';
const [kind = 'alps', dir = 'public/textures/land', prev = ''] = process.argv.slice(2), t: N3 = { v: 0, x: 0, y: 0 };
const n = (x: number, y: number, p: number, s: number) => noised(x * p, y * p, s, t, p);
function base(N: number): Float32Array {
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let x = i / N, y = j / N;
    const wx = n(x, y, 4, 11).v * 0.045 + n(x, y, 9, 12).v * 0.018, wy = n(x, y, 4, 13).v * 0.045 + n(x, y, 9, 14).v * 0.018; x += wx; y += wy;
    let a = 1, s = 0, w = 0, dx = 0, dy = 0, pr = 1;
    for (let o = 0, p = 4; o < 9 && p < N / 3; o++, p *= 2) {
      n(x, y, p, 31 + o); const r = 1 - Math.abs(t.v) * 1.35, sg = t.v > 0 ? -1 : 1; dx += t.x * sg * a * 0.55; dy += t.y * sg * a * 0.55;
      const k = (r * r * (o ? Math.min(1, pr * 1.25) : 1)) / (1 + 0.45 * (dx * dx + dy * dy)); s += a * k; w += a; pr = Math.max(0, r); a *= 0.5;
    }
    const big = 0.5 + 0.5 * n(x, y, 3, 77).v; h[j * N + i] = (s / w) * (0.55 + 0.75 * big);
  }
  return h;
}
function norm(h: Float32Array) { let lo = 1e9, hi = -1e9; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < h.length; i++) h[i] = (h[i] - lo) / (hi - lo); return h; }
function erode(h: Float32Array, N: number, drops: number, scale: number, wash: Float32Array, seed: number, rad = 3) {
  const r = mulberry32(seed), M = N - 1; const bx: number[] = [], by: number[] = [], bw: number[] = []; let sw = 0;
  for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) { const w = rad - Math.hypot(i, j); if (w > 0) { bx.push(i); by.push(j); bw.push(w); sw += w; } }
  for (let i = 0; i < bw.length; i++) bw[i] /= sw;
  for (let q = 0; q < drops; q++) {
    let x = r() * N, y = r() * N, dx = 0, dy = 0, sp = 1, wa = 1, sed = 0;
    for (let life = 0; life < 90; life++) {
      const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, a = (iy & M) * N + (ix & M), b = (iy & M) * N + ((ix + 1) & M), c = ((iy + 1) & M) * N + (ix & M), d = ((iy + 1) & M) * N + ((ix + 1) & M);
      const gx = ((h[b] - h[a]) * (1 - v) + (h[d] - h[c]) * v) * scale, gy = ((h[c] - h[a]) * (1 - u) + (h[d] - h[b]) * u) * scale, hh = (h[a] * (1 - u) + h[b] * u) * (1 - v) + (h[c] * (1 - u) + h[d] * u) * v;
      dx = dx * 0.1 - gx * 0.9; dy = dy * 0.1 - gy * 0.9; const l = Math.hypot(dx, dy); if (l < 1e-7) break; dx /= l; dy /= l; x += dx; y += dy;
      const jx = Math.floor(x), jy = Math.floor(y), s = x - jx, k = y - jy, h2 = (h[(jy & M) * N + (jx & M)] * (1 - s) + h[(jy & M) * N + ((jx + 1) & M)] * s) * (1 - k) + (h[((jy + 1) & M) * N + (jx & M)] * (1 - s) + h[((jy + 1) & M) * N + ((jx + 1) & M)] * s) * k;
      const dh = (h2 - hh) * scale, cap = Math.max(-dh, 0.012) * sp * wa * 3.2;
      if (sed > cap || dh > 0) { const dep = (dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.18) / scale; sed -= dep * scale; h[a] += dep * (1 - u) * (1 - v); h[b] += dep * u * (1 - v); h[c] += dep * (1 - u) * v; h[d] += dep * u * v; wash[a] += dep * scale * 6; }
      else { const er = Math.min((cap - sed) * 0.3, -dh) / scale; for (let i = 0; i < bw.length; i++) h[((iy + by[i]) & M) * N + ((ix + bx[i]) & M)] -= er * bw[i]; sed += er * scale; }
      wash[a] += wa * 0.012; sp = Math.sqrt(Math.max(0, sp * sp - dh * 4)); wa *= 0.985; if (wa < 0.02) break;
    }
  }
}
function talus(h: Float32Array, N: number, it: number, max: number) {
  const M = N - 1; for (let k = 0; k < it; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * N + i; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const b = ((j + dy) & M) * N + ((i + dx) & M), d = h[a] - h[b], m = max * Math.hypot(dx, dy); if (d > m) { h[a] -= (d - m) * 0.25; h[b] += (d - m) * 0.25; } else if (d < -m) { h[a] += (-d - m) * 0.25; h[b] -= (-d - m) * 0.25; } } }
}
const up = (h: Float32Array, N: number) => { const R = N * 2, o = new Float32Array(R * R), M = N - 1; for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) { const x = i / 2, y = j / 2, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; o[j * R + i] = (h[b * N + a] * (1 - u) + h[b * N + ((a + 1) & M)] * u) * (1 - v) + (h[((b + 1) & M) * N + a] * (1 - u) + h[((b + 1) & M) * N + ((a + 1) & M)] * u) * v; } return o; };
/** River incision against uplift (stream power law, solved implicitly down the drainage tree). Gives branching ridges and valleys. */
function rivers(h: Float32Array, N: number, steps: number, uplift: Float32Array, fixed: Uint8Array, K: Float32Array, dx: number, maxSlope: number) {
  const M = N - 1, n = N * N, rec = new Int32Array(n), area = new Float32Array(n), order = new Int32Array(n), nd = new Int32Array(n), first = new Int32Array(n + 1), kids = new Int32Array(n), len = new Float32Array(n);
  const ox = [1, -1, 0, 0, 1, 1, -1, -1], oy = [0, 0, 1, -1, 1, -1, 1, -1];
  for (let st = 0; st < steps; st++) {
    nd.fill(0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * N + i; let best = 0, r = a, l = 1; if (!fixed[a]) for (let k = 0; k < 8; k++) { const b = ((j + oy[k]) & M) * N + ((i + ox[k]) & M), q = k < 4 ? 1 : 1.4142, s = (h[a] - h[b]) / q; if (s > best) { best = s; r = b; l = q; } } rec[a] = r; len[a] = l * dx; if (r !== a) nd[r]++; }
    first[0] = 0; for (let i = 0; i < n; i++) first[i + 1] = first[i] + nd[i]; nd.fill(0); for (let i = 0; i < n; i++) { const r = rec[i]; if (r !== i) kids[first[r] + nd[r]++] = i; }
    let c = 0; for (let i = 0; i < n; i++) if (rec[i] === i) { let s = c; order[c++] = i; while (s < c) { const a = order[s++]; for (let k = first[a]; k < first[a + 1]; k++) order[c++] = kids[k]; } }
    area.fill(dx * dx); for (let i = n - 1; i >= 0; i--) { const a = order[i], r = rec[a]; if (r !== a) area[r] += area[a]; }
    for (let i = 0; i < n; i++) { const a = order[i], r = rec[a]; if (fixed[a]) continue; h[a] += uplift[a]; if (r === a) continue; const F = (K[a] * Math.sqrt(area[a])) / len[a]; h[a] = (h[a] + F * h[r]) / (1 + F); if (h[a] - h[r] > maxSlope * len[a]) h[a] = h[r] + maxSlope * len[a]; }
  }
  return area;
}
let N = 512; const SIZE = 4096, dx = SIZE / N; let h = new Float32Array(N * N), wash = new Float32Array(N * N); console.time('erode');
const hard = new Float32Array(N * N), upl = new Float32Array(N * N), fixed = new Uint8Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N + n(i / N, j / N, 5, 21).v * 0.05, y = j / N + n(i / N, j / N, 5, 22).v * 0.05, v = n(x, y, 2, 3).v * 0.6 + n(x, y, 4, 4).v * 0.45 + n(x, y, 8, 6).v * 0.15, a = j * N + i; fixed[a] = v < -0.34 ? 1 : 0; upl[a] = 5.2 * (0.35 + 0.9 * sstep(-0.34, 0.5, v) + 0.5 * n(x, y, 7, 9).v + 0.25 * n(x, y, 17, 10).v); hard[a] = 0.0105 * Math.exp(0.75 * n(x, y, 12, 71).v + 0.55 * n(x, y, 27, 72).v); h[a] = (n(i / N, j / N, 64, 1).v + n(i / N, j / N, 128, 2).v) * 3; }
let ar = rivers(h, N, 260, upl, fixed, hard, dx, 1.75);
for (let i = 0; i < ar.length; i++) wash[i] = Math.max(0, Math.log10(ar[i] / 900)) * 0.55;
h = up(h, N); wash = up(wash, N); N *= 2;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * N + i, x = i / N, y = j / N; h[a] += (n(x, y, 64, 41).v * 14 + n(x, y, 128, 42).v * 9 + n(x, y, 256, 43).v * 4) * sstep(5, 160, h[a]); }
let H = 0; for (const v of h) H = Math.max(H, v); for (let i = 0; i < h.length; i++) h[i] /= H; const REL = H / SIZE;
erode(h, N, 260000, N * REL, wash, 6, 2); talus(h, N, 2, 1.7 / (N * REL)); norm(h); console.timeEnd('erode'); console.log('relief m', H | 0);
if (kind === 'mesa') for (let i = 0; i < h.length; i++) { const v = h[i] * 5, k = Math.floor(v), f = v - k; h[i] = (k + sstep(0.55, 0.9, f) * 0.86 + f * 0.14) / 5; }
const u = new Uint16Array(N * N), w8 = new Uint8Array(N * N); for (let i = 0; i < h.length; i++) { u[i] = Math.round(h[i] * 65535); w8[i] = Math.min(255, 255 * (1 - Math.exp(-wash[i] * 0.55))); }
const delta = new Uint16Array(u.length); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) delta[j * N + i] = u[j * N + i] - (i ? u[j * N + i - 1] : 0);
const lo = new Uint8Array(u.length), hi = new Uint8Array(u.length); delta.forEach((v, i) => { lo[i] = v & 255; hi[i] = v >> 8; });
const gz = zlib.gzipSync(Buffer.concat([hi, lo, w8]), { level: 9 }); fs.writeFileSync(`${dir}/${kind}.bin`, gz); console.log(kind, N, (gz.length / 1e6).toFixed(2), 'MB');
if (prev) { // shaded relief, 2x2 tiles so seams would show
  const W = N, raw = Buffer.alloc((W * 3 + 1) * W), S = N * REL, at = (i: number, j: number) => h[((j + N * 4) % N) * N + ((i + N * 4) % N)];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = i + 512, y = j + 512, gx = (at(x + 1, y) - at(x - 1, y)) * S / 2, gy = (at(x, y + 1) - at(x, y - 1)) * S / 2, l = 1 / Math.hypot(gx, gy, 1), s = Math.max(0.05, (-gx * -0.6 + -gy * -0.5 + 0.62) * l) * 255, o = j * (W * 3 + 1) + 1 + i * 3, wa = w8[(y % N) * N + (x % N)] / 255; raw[o] = Math.min(255, s * (1 - wa * 0.3)); raw[o + 1] = Math.min(255, s); raw[o + 2] = Math.min(255, s * (1 + wa * 0.4)); }
  const crcT = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), ch = (ty: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(ty), d]); let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); const o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE((c ^ 0xffffffff) >>> 0, 4 + b.length); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 2; fs.writeFileSync(prev, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
}
