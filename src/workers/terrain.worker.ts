// Builds terrain blocks and plant lists off the main thread, and unpacks textures.
import { Land, columns, nearRows, parseTile, A_MAX, type Spot } from '../render/landHeight.ts'; import { mulberry32, hash2 } from '../core/rng.ts'; import { fbm, noise } from '../render/landNoise.ts'; import type { MapId } from '../data/maps.ts'; import { placeTaken } from '../data/places.ts';

export type BlockKind = 0 | 1 | 2 | 3 | 4; // near strips fine to coarse, outer block fine, outer block coarse (includes the strip)
export interface BlockSpec { len: number; rows: number; cols: number[]; bed: number[] }
export function blockSpec(land: Land['biome']['land'], k: BlockKind): BlockSpec {
  const c = columns(land), every = (a: number[], n: number) => a.filter((_, i) => i % n === 0), all = [...c.bed.map((b) => -b), ...c.near], rows = nearRows(land);
  if (k < 3) return { len: 128, rows: rows >> k, cols: every(all, 1 << k), bed: c.bed };
  if (k === 3) return { len: 512, rows: 64, cols: c.outer, bed: c.bed };
  const n4 = every(all, 4); return { len: 512, rows: 24, cols: [...every(n4.slice(0, -1), land === 'canyon' ? 1 : 2), ...every(c.outer, 2)], bed: c.bed };
}
/** Vertices per block: both sides, plus a skirt on every edge. */
export const blockVerts = (s: BlockSpec) => 2 * (s.rows + 3) * (s.cols.length + 2);
export function blockIndex(s: BlockSpec): Uint32Array {
  const R = s.rows + 3, C = s.cols.length + 2, o = new Uint32Array(2 * (R - 1) * (C - 1) * 6); let n = 0;
  for (let side = 0; side < 2; side++) for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
    const a = side * R * C + i * C + j, b = a + 1, c = a + C, e = c + 1;
    if (side) { o[n++] = a; o[n++] = b; o[n++] = c; o[n++] = b; o[n++] = e; o[n++] = c; } else { o[n++] = a; o[n++] = c; o[n++] = b; o[n++] = b; o[n++] = c; o[n++] = e; }
  }
  return o;
}
const W = typeof self !== 'undefined' && typeof (self as any).postMessage === 'function' && typeof window === 'undefined' ? (self as any) : null;
let land: Land, specs: BlockSpec[] = []; const sp: Spot = { s: 0, B: 0, A: 0, veg: 0, wet: 0 };
/** The seed being ridden and the next one; pieces of both are built in turns. */
const lands = new Map<number, Land>();
function use(seed: number) { if (seed === land.seed) return; let l = lands.get(seed); if (!l) { l = new Land(land.map, seed); l.tile = land.tile; if (lands.size > 1) for (const k of lands.keys()) if (k !== land.seed) { lands.delete(k); break; } lands.set(seed, l); } land = l; }
export function setLand(l: Land) { land = l; specs = [0, 1, 2, 3, 4].map((k) => blockSpec(l.biome.land, k as BlockKind)); }

/** Metres inland for the shader. Both sides agree at mid-river even where one shore is much nearer. */
const midBlend = (x: number, shore: number) => { const t = x - shore, k = Math.min(1, x / 20); return t < 0 ? t * k - 40 * (1 - k) : t; };
/** The four vertex lists of a block. Used lists come back from the page and are filled again, so riding makes no garbage. */
export interface BlockLists { pos: Float32Array; mor: Float32Array; nrm: Int16Array; aux: Uint8Array }
let scratch: Float64Array[] = [];
export function buildBlock(kind: BlockKind, d0: number, old?: BlockLists) {
  const s = specs[kind], R = s.rows, C = s.cols.length, n = blockVerts(s), { pos, mor, nrm, aux } = old && old.pos.length === n * 3 ? old : { pos: new Float32Array(n * 3), mor: new Float32Array(n * 3), nrm: new Int16Array(n * 4), aux: new Uint8Array(n * 4) };
  const gR = R + 3, gC = C + 2, row = s.len / R, m = gR * gC; if (!scratch.length || scratch[0].length < m) scratch = Array.from({ length: 8 }, () => new Float64Array(m)); const [X, Y, B, A, T, D, V, Q] = scratch; let lo = 1e9, hi = -1e9;
  for (let sd = 0; sd < 2; sd++) {
    const side = sd ? 1 : -1, off = sd * gR * gC;
    // one ring outside the block, for normals that match the neighbour
    for (let i = 0; i < gR; i++) {
      const d = d0 + (i - 1) * row, c = land.path.centre(d), sh = land.shore(d, side); D[i] = d;
      for (let j = 0; j < gC; j++) {
        const cq = j === 0 ? s.cols[0] - (s.cols[0] < 0 ? -0.02 : 0.5) : j === gC - 1 ? s.cols[C - 1] + 4 : s.cols[j - 1], q = cq < 0 ? cq * sh : cq, k = i * gC + j;
        land.place(d, side, q, sp, sh); X[k] = c + side * (sh + sp.s); B[k] = sp.B; A[k] = sp.A; T[k] = sp.A > 0 ? land.T(X[k], -d) : 0; Y[k] = sp.B + sp.A * T[k]; V[k] = sp.veg; Q[k] = sp.wet;
      }
    }
    const at = (i: number, j: number) => i * gC + j;
    for (let i = 0; i < gR; i++) for (let j = 0; j < gC; j++) {
      const ci = Math.min(Math.max(i, 1), gR - 2), cj = Math.min(Math.max(j, 1), gC - 2), k = at(ci, cj), v = off + at(i, j), skirt = ci !== i || cj !== j ? (kind > 2 ? 14 : 1.2 + (1 << kind) * 0.8) : 0;
      const l = at(ci, cj - 1), r = at(ci, cj + 1), u = at(ci - 1, cj), w = at(ci + 1, cj), t = T[k];
      const ax = X[r] - X[l], ay = B[r] - B[l] + t * (A[r] - A[l]), bx = X[w] - X[u], by = B[w] - B[u] + t * (A[w] - A[u]), bz = -(D[ci + 1] - D[ci - 1]);
      let nx = ay * bz, ny = -ax * bz, nz = ax * by - ay * bx; const g = side / (Math.hypot(nx, ny, nz) || 1); nx *= g; ny *= g; nz *= g;
      pos[v * 3] = X[k]; pos[v * 3 + 1] = Y[k] - skirt; pos[v * 3 + 2] = -D[ci]; if (Y[k] < lo) lo = Y[k]; if (Y[k] > hi) hi = Y[k];
      const oi = (ci - 1) & 1, oj = (cj - 1) & 1; let mx = X[k], my = Y[k];
      if (oi && oj) { const a = at(ci - 1, cj + 1), b = at(ci + 1, cj - 1); mx = (X[a] + X[b]) / 2; my = (Y[a] + Y[b]) / 2; } else if (oi) { mx = (X[u] + X[w]) / 2; my = (Y[u] + Y[w]) / 2; } else if (oj) { mx = (X[l] + X[r]) / 2; my = (Y[l] + Y[r]) / 2; }
      mor[v * 3] = mx; mor[v * 3 + 1] = my - skirt; mor[v * 3 + 2] = -D[ci];
      nrm[v * 4] = nx * 32767; nrm[v * 4 + 1] = ny * 32767; nrm[v * 4 + 2] = nz * 32767; nrm[v * 4 + 3] = (A[k] / A_MAX) * 32767;
      aux[v * 4] = V[k] * 255; aux[v * 4 + 1] = Math.max(0, Math.min(1, Q[k])) * 255; aux[v * 4 + 2] = Math.max(0, Math.min(1, midBlend(Math.abs(X[k] - land.path.centre(D[ci])), land.shore(D[ci], side)) / 80 + 0.25)) * 255; aux[v * 4 + 3] = 255;
    }
  }
  return { pos, mor, nrm, aux, lo, hi };
}

/** Plants of a block. Eight numbers each: x, y, z, scale, turn, hue, kind, extra. */
export function plants(d0: number, outer: boolean) {
  const b = land.biome, r = mulberry32(hash2(land.seed * 3 + (outer ? 9 : 1), Math.round(d0 / 128))), trees: number[] = [], small: number[] = [], rocks: number[] = [], len = outer ? 512 : 128, isle = b.land === 'islets', can = b.land === 'canyon';
  let total = 0; for (const t of b.trees) total += t.share;
  const steep = (d: number, side: number, q: number) => { const e = outer ? 6 : 1.5, h = land.height(d, side, q); return Math.hypot(land.height(d + e, side, q) - h, land.height(d, side, q + e) - h) / e; };
  const home = [-1, 1].map((k) => (outer ? null : land.site(Math.round(d0 / 128), k))), told = [-1, 1].map((k) => (outer ? null : land.scene(Math.round(d0 / 128), k))), clear = (d: number, side: number, q: number) => { if (placeTaken(land.map, d, side * (land.shore(d, side) + q))) return true; const t = told[side < 0 ? 0 : 1]; if (t && t.s < 900 && Math.abs(d - t.d) < 9.5 && q > t.s - 2 && q < t.s + 13) return true; const h = home[side < 0 ? 0 : 1]; return h !== null && ((Math.abs(d - h.d) < 7.5 && q < h.s + 7.5) || (d - h.d) ** 2 + (q - h.s) ** 2 < 90); };
  if (total) {
    const step = outer ? b.farTreeStep : b.treeStep, q0 = outer ? 206 : isle ? 0 : 3, q1 = outer ? 1500 : 206;
    for (let side = -1; side < 2; side += 2) for (let d = d0; d < d0 + len; d += step) for (let q = q0; q < q1; q += step * (outer ? 1 + q / 1500 : 1 + q / 400)) {
      const dd = d + r() * step, qq = q + r() * step, k1 = r(), k2 = r(), k3 = r(), k4 = r(), k5 = r(); if (clear(dd, side, qq)) continue; land.place(dd, side, qq, sp); if (sp.veg < 0.04 || k1 > sp.veg * (qq < 14 && !outer ? 0.75 : 1)) continue;
      const s = sp.s, veg = sp.veg, y = land.height(dd, side, qq); if (y < (isle ? 0.9 : 0.55) || y > b.treeLine * (0.72 + 0.5 * k2) + 60 * noise(dd / 200, qq / 200, 4)) continue; if (steep(dd, side, qq) > (can ? 0.8 : 0.95)) continue;
      const gr = noise(dd / 46, (qq / 46) * side, land.seed + 61); let pick = k3 * total, kind = 0; for (; kind < b.trees.length - 1; kind++) { pick -= b.trees[kind].share * (kind > 2 ? Math.max(0.05, 1 + gr * 2.6) : 1); if (pick <= 0) break; }
      const z = b.trees[kind].size, high = Math.max(0.45, 1 - Math.max(0, y - b.treeLine * 0.45) / b.treeLine), sc = (z[0] + (z[1] - z[0]) * Math.pow(k4, 0.8)) * (0.72 + 0.28 * veg) * high * (outer ? 1.12 : 1);
      trees.push(land.x(dd, side, s), (outer ? y : land.drawn(dd, side, qq)) - 0.15, -dd, sc, k5 * 6.283, k2, kind, 0.86 + 0.28 * k1);
    }
  }
  if (!outer) for (let side = -1; side < 2; side += 2) {
    for (const m of b.small) {
      const n = m.per * 128 * (m.s[1] - m.s[0]);
      for (let i = 0; i < n; i++) {
        const d = d0 + r() * 128, q = m.s[0] + (m.s[1] - m.s[0]) * Math.pow(r(), m.wet ? 1 : 1.35), a = r(), c = r(), e = r(), cl = fbm(d / 13, q / 13, land.seed + m.cell * 7, 2); if (cl < m.clump - 0.25 + a * 0.25 || (clear(d, side, q) && a > 0.3)) continue;
        land.place(d, side, q, sp); if (isle && sp.veg < 0.1 + a * 0.5) continue; const s = sp.s, y = land.height(d, side, q); if (can && y > 6 && y < 40) continue; if (m.wet ? y < -1.1 || y > 0.35 : y < 0.42) continue; if (!m.wet && steep(d, side, q) > 0.9) continue;
        small.push(land.x(d, side, s), land.drawn(d, side, q) - 0.05, -d, (m.h[0] + (m.h[1] - m.h[0]) * a) * (0.75 + cl * 0.5), c * 6.283, e, m.cell, a);
      }
    }
    for (const m of b.rocks) {
      const n = m.per * 128 * (m.s[1] - m.s[0]);
      for (let i = 0; i < n; i++) {
        const d = d0 + r() * 128, q = m.s[0] + (m.s[1] - m.s[0]) * r(), a = r(), c = r(), e = r(); if (noise(d / 22, q / 22, land.seed + 5) < -0.15 + 0.3 * e || clear(d, side, q)) continue;
        land.place(d, side, q, sp); const x = land.x(d, side, sp.s), y = land.height(d, side, q), R = m.r[0] + (m.r[1] - m.r[0]) * a * a; if (y < -2.6 || ((can || b.land === 'ice') && (y > 6 || (can ? sp.wet > 0 : sp.veg > 0.02 && sp.B > 1))) || Math.abs(x - land.path.centre(d)) < 18 + R) continue; rocks.push(x, land.drawn(d, side, q) - R * 0.22, -d, R, c * 6.283, e, Math.floor(e * 3), a);
      }
    }
  }
  return { trees: new Float32Array(trees), small: new Float32Array(small), rocks: new Float32Array(rocks), weeds: outer ? new Float32Array(0) : weeds(d0) };
}
/** Beyond this distance from the boat's line the water mirrors the sky and shows no bed. */
const WEED_OUT = 46, LANE = 15.5;
/** Plants under the surface of a block, nearest first. x, y of the root, z, height, turn, hue, shape, width against height. They have dice of their own, so nothing else on the land moves. */
export function weeds(d0: number): Float32Array {
  const b = land.biome, list: number[][] = [], r = mulberry32(hash2(land.seed * 3 + 77, Math.round(d0 / 128)));
  for (const m of b.weeds ?? []) for (let side = -1; side < 2; side += 2) for (let i = 0, n = m.per * 128 * WEED_OUT; i < n; i++) {
    const d = d0 + r() * 128, u = r() * WEED_OUT, a = r(), c = r(), e = r(), sh = land.shore(d, side), q = u - sh; if (q > -0.8) continue;
    const X = side * u, cl = fbm(d / 15, X / 15, land.seed + 211 + m.kind * 9, 2); if (cl < m.clump - 0.12 + 0.3 * c) continue; // beds with ragged edges and bare sand between them
    if (-land.height(d, side, q) < m.depth[0] || placeTaken(land.map, d, X)) continue; const y = land.drawn(d, side, q), deep = -y; if (deep < m.depth[0] || deep > m.depth[1]) continue;
    const most = deep - m.clear - (u < LANE ? 0.35 : 0), h = Math.min(most, (m.h[0] + (m.h[1] - m.h[0]) * (m.depth[0] >= 4 ? Math.sqrt(a) : a)) * (0.8 + cl * 0.6)); if (h < m.h[0] * 0.6) continue; // the wake digs into the water of the riders' lane
    list.push([land.x(d, side, q), y - 0.04, -d, h, c * 6.283, e, m.kind, m.kind === 1 ? Math.min(1, 0.55 / h + (h > 2.9 ? 0.21 : 0.18)) : m.kind === 0 ? Math.min(1.7, 0.62 / h + 0.3) : 1]);
  }
  list.sort((p, q) => q[2] - p[2]); const o = new Float32Array(list.length * 8); list.forEach((p, i) => o.set(p, i * 8)); return o;
}
async function unpack(url: string) {
  const im = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, im.width, im.height).data;
}
/** Slope x, slope z (per metre of relief), sky openness, wash. */
function tileTexture(h: Float32Array, wash: Uint8Array) {
  const N = 1024, M = 1023, k = N / 4096 / 2, tex = new Float32Array(N * N * 4), ring = [[9, 0], [-9, 0], [0, 9], [0, -9], [22, 5], [-22, -5], [5, -22], [-5, 22]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = (j * N + i) * 4; let a = 0; for (const p of ring) a += h[((j + p[1]) & M) * N + ((i + p[0]) & M)];
    tex[o] = (h[j * N + ((i + 1) & M)] - h[j * N + ((i - 1) & M)]) * k; tex[o + 1] = (h[((j + 1) & M) * N + i] - h[((j - 1) & M) * N + i]) * k; tex[o + 2] = Math.max(0.35, Math.min(1, 0.92 - (a / 8 - h[j * N + i]) * 7)); tex[o + 3] = wash[j * N + i] / 255;
  }
  return tex;
}
if (W) W.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.t === 'init') {
    const l = new Land(m.map as MapId, m.seed); let tex: Float32Array | null = null;
    if (m.tile) { l.tile = parseTile(new Uint8Array(await new Response((await fetch(m.tile)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); if (m.wantTile) tex = tileTexture(l.tile.h, l.tile.wash); }
    setLand(l); lands.set(l.seed, l); W.postMessage({ t: 'ready', tex }, tex ? [tex.buffer] : []);
  } else if (m.t === 'block') { use(m.seed); const b = buildBlock(m.kind, m.d0, m.old); W.postMessage({ t: 'block', kind: m.kind, d0: m.d0, gen: m.gen, seed: m.seed, ...b }, [b.pos.buffer, b.mor.buffer, b.nrm.buffer, b.aux.buffer]); }
  else if (m.t === 'plants') { use(m.seed); const p = plants(m.d0, m.outer); W.postMessage({ t: 'plants', d0: m.d0, outer: m.outer, gen: m.gen, seed: m.seed, ...p }, [p.trees.buffer, p.small.buffer, p.rocks.buffer, p.weeds.buffer]); }
  else if (m.t === 'image') { const px = await unpack(m.url); W.postMessage({ t: 'image', id: m.id, px }, [px.buffer]); }
};
