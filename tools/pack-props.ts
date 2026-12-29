// node tools/pack-props.ts [dir]   Squeezes the prop packs Blender writes (TMP1) to about a fifth: values rounded to what the eye can see,
// stored as differences in separate byte planes, then gzip. src/render/propbank.ts reads the result (TMP2).
// Every pack, squeezed before or not, is also mended: triangles without area go, a face lying twice in the same place goes, a face wound against its own
// normals (left by thinning the far versions) is turned round, a shell that shows its back to the river (the game draws fronts only, so it would be a
// hole) is turned inside out, a sheet seen from both sides gets a second face, and corners nobody uses are dropped. A pack that went through this once is skipped.
// The far version is thinned here from the mended near one, by a method that respects painted marks, normals and texture seams.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib'; import { join } from 'node:path'; import { MeshoptSimplifier } from 'meshoptimizer';
const dir = process.argv[2] ?? 'public/models/props'; let a = 0, b = 0;
await MeshoptSimplifier.ready;
const zig = (d: number) => { d = (d << 16) >> 16; return ((d << 1) ^ (d >> 15)) & 65535; };
/** One detail level in whole numbers: K position steps, O folded normal, U texture steps (none for tri), B the eight colour and material bytes a corner, I triangles. */
interface Mesh { n: number; K: Int32Array; O: Int32Array; U: Int32Array | null; B: Int32Array; I: Int32Array }
const normal = (m: Mesh, i: number): number[] => { let x = (m.O[i * 2] - 64) / 60, z = (m.O[i * 2 + 1] - 64) / 60; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = x; x = (1 - Math.abs(z)) * (t < 0 ? -1 : 1); z = (1 - Math.abs(t)) * (z < 0 ? -1 : 1); } const q = 1 / Math.hypot(x, y, z); return [x * q, y * q, z * q]; };
/** For every triangle: how often it is the nearest one seen from the front and from behind, in 26 pictures from all round, level to steep. */
function seen(m: Mesh, s: number[]): { front: Int32Array; back: Int32Array; open: Float64Array } {
  const S = 220, T = m.I.length / 3, front = new Int32Array(T), back = new Int32Array(T), Z = new Float64Array(S * S), W = new Int32Array(S * S), n = m.n, P = new Float64Array(n * 3); let R = 0;
  for (let k = 0; k < 3; k++) { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const v = m.K[i * 3 + k] * s[k]; P[i * 3 + k] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < n; i++) P[i * 3 + k] -= (lo + hi) / 2; } for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); const X = new Float64Array(n * 3), q = S / 2 / R, open = new Float64Array(n), all = new Float64Array(n), nor = new Float64Array(n * 3); for (let i = 0; i < n; i++) nor.set(normal(m, i), i * 3);
  for (const [el, c] of [[4, 12], [28, 8], [60, 6]]) for (let w = 0; w < c; w++) {
    const az = (w / c) * 6.2832 + 0.17, e = (el * Math.PI) / 180, d = [Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)], x = [Math.cos(az), 0, -Math.sin(az)], y = [d[1] * x[2], d[2] * x[0] - d[0] * x[2], -d[1] * x[0]]; Z.fill(-1e9); W.fill(-1);
    for (let i = 0; i < n; i++) for (const [k, v, f, o] of [[0, x, q, S / 2], [1, y, q, S / 2], [2, d, 1, 0]] as [number, number[], number, number][]) X[i * 3 + k] = (P[i * 3] * v[0] + P[i * 3 + 1] * v[1] + P[i * 3 + 2] * v[2]) * f + o;
    for (let t = 0; t < T; t++) {
      const i = m.I[t * 3] * 3, j = m.I[t * 3 + 1] * 3, k = m.I[t * 3 + 2] * 3, ax = X[i], ay = X[i + 1], bx = X[j], by = X[j + 1], cx = X[k], cy = X[k + 1], A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(A) < 1e-6) continue; const near = A > 0 ? R * 0.0015 : 0; // of two faces in one place the front one counts
      for (let v = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), v1 = Math.min(S - 1, Math.max(ay, by, cy) - 0.5); v <= v1; v++) for (let u = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), u1 = Math.min(S - 1, Math.max(ax, bx, cx) - 0.5); u <= u1; u++) { const px = u + 0.5 - ax, py = v + 0.5 - ay, w1 = (px * (cy - ay) - py * (cx - ax)) / A, w2 = ((bx - ax) * py - (by - ay) * px) / A; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const z = X[i + 2] + w1 * (X[j + 2] - X[i + 2]) + w2 * (X[k + 2] - X[i + 2]) + near; if (z > Z[v * S + u]) { Z[v * S + u] = z; W[v * S + u] = A > 0 ? t * 2 : t * 2 + 1; } }
    }
    for (let i = 0; i < n; i++) { const c0 = nor[i * 3] * d[0] + nor[i * 3 + 1] * d[1] + nor[i * 3 + 2] * d[2]; if (c0 < 0.05) continue; all[i] += c0; const u = Math.min(S - 1, Math.floor(X[i * 3])), v = Math.min(S - 1, Math.floor(X[i * 3 + 1])); if (Z[v * S + u] - X[i * 3 + 2] < R * 0.02 + (R * 0.02) / c0) open[i] += c0; }
    for (const v of W) if (v >= 0) (v & 1 ? back : front)[v >> 1]++;
  }
  for (let i = 0; i < n; i++) open[i] = all[i] ? open[i] / all[i] : 0; return { front, back, open };
}
/** A shell built inside out was also baked inside out: its outside came out pitch dark. Where a corner sees the sky, its shade follows what it sees. */
function shade(m: Mesh, s: number[]): number { const { open } = seen(m, s); let k = 0; for (let i = 0; i < m.n; i++) { const o = open[i], want = Math.round(36 * (0.3 + 0.7 * o)); if (o > 0.25 && m.B[i * 8 + 3] < want * 0.5) { m.B[i * 8 + 3] = want; k++; } } return k; }
/** Turns shells that show their back the right way round, and gives sheets seen from both sides a second face. */
function close(m: Mesh, s: number[]): number {
  let fixed = 0;
  for (let round = 0; round < 3; round++) {
    const T = m.I.length / 3, { front, back } = seen(m, s), up = Int32Array.from({ length: T }, (_, i) => i), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, id = new Map<string, number>(), at = Int32Array.from({ length: m.n }, (_, i) => { const k = `${m.K[i * 3]},${m.K[i * 3 + 1]},${m.K[i * 3 + 2]}`; let q = id.get(k); if (q === undefined) id.set(k, (q = id.size)); return q; }), edge = new Map<number, number>(), M = id.size;
    for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) edge.set(at[m.I[t * 3 + k]] * M + at[m.I[t * 3 + ((k + 1) % 3)]], t); for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const o = edge.get(at[m.I[t * 3 + ((k + 1) % 3)]] * M + at[m.I[t * 3 + k]]); if (o !== undefined) up[root(t)] = root(o); } // neighbours wound the same way belong to one shell
    const F = new Float64Array(T), B = new Float64Array(T); let sum = 0, bad = 0; for (let t = 0; t < T; t++) { const q = root(t); F[q] += front[t]; B[q] += back[t]; sum += front[t] + back[t]; bad += back[t]; } if (bad < sum * 0.004) break;
    const add: number[] = [], turn = new Uint8Array(T); for (let t = 0; t < T; t++) { const q = root(t); if (B[q] > F[q] * 2.5) turn[t] = 1; else if (back[t] > 1) add.push(t); }
    const K = Array.from(m.K), O = Array.from(m.O), U = m.U ? Array.from(m.U) : null, By = Array.from(m.B), I = Array.from(m.I), copy = new Map<number, number>(); let n = m.n;
    const other = (i: number) => { let c = copy.get(i); if (c === undefined) { copy.set(i, (c = n++)); for (let k = 0; k < 3; k++) K.push(m.K[i * 3 + k]); const N = normal(m, i).map((v) => -v), a1 = Math.abs(N[0]) + Math.abs(N[1]) + Math.abs(N[2]); let u = N[0] / a1, v = N[2] / a1; if (N[1] < 0) { const t = u; u = (1 - Math.abs(v)) * (t < 0 ? -1 : 1); v = (1 - Math.abs(t)) * (v < 0 ? -1 : 1); } O.push(Math.round(u * 60) + 64, Math.round(v * 60) + 64); if (U) U.push(m.U![i * 2], m.U![i * 2 + 1]); for (let k = 0; k < 8; k++) By.push(m.B[i * 8 + k]); } return c; }; // the same corner with its normal the other way
    for (let t = 0; t < T; t++) if (turn[t]) { const [i, j, k] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; I[t * 3] = other(i); I[t * 3 + 1] = other(k); I[t * 3 + 2] = other(j); fixed++; } for (const t of add) { I.push(other(m.I[t * 3]), other(m.I[t * 3 + 2]), other(m.I[t * 3 + 1])); fixed++; }
    m.n = n; m.K = Int32Array.from(K); m.O = Int32Array.from(O); if (U) m.U = Int32Array.from(U); m.B = Int32Array.from(By); m.I = Int32Array.from(I);
  }
  return fixed;
}
/** The near version with only so many triangle corners. Colours count, so a painted arrow does not vanish where the far version takes over. */
function thin(m: Mesh, s: number[], want: number, area = false, error = area ? 0.02 : 0.012): Mesh { // a hidden area's far version is only seen from more than 85 m, so small loose parts may go
  const n = m.n, P = new Float32Array(n * 3), A = new Float32Array(n * 10); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = m.K[i * 3 + k] * s[k]; A[i * 10 + 3 + k] = m.B[i * 8 + k] / 51; } const N = normal(m, i); for (let k = 0; k < 3; k++) A[i * 10 + k] = N[k]; A[i * 10 + 6] = m.B[i * 8 + 3] / 36; for (let k = 0; k < 3; k++) A[i * 10 + 7 + k] = m.B[i * 8 + 5 + k] / 32; }
  const [I] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(m.I), P, 3, A, 10, [0.35, 0.35, 0.35, 1.2, 1.2, 1.2, 0.4, 0.8, 0.8, 0.8], null, Math.floor(want / 3) * 3, error, area ? ['Prune'] : []);
  return { ...m, I: Int32Array.from(I) };
}
const mend = (m: Mesh, s: number[]) => drop(m, s, close(m, s));
function drop(m: Mesh, s: number[], turned = 0): number {
  const { K, I, n } = m, keep: number[] = [], seen = new Set<string>(); let fixed = turned; const at = (i: number) => `${K[i * 3]},${K[i * 3 + 1]},${K[i * 3 + 2]}`;
  for (let t = 0; t < I.length; t += 3) {
    let i = I[t], j = I[t + 1], k = I[t + 2]; const e = [0, 1, 2].map((q) => (K[j * 3 + q] - K[i * 3 + q]) * s[q]), f = [0, 1, 2].map((q) => (K[k * 3 + q] - K[i * 3 + q]) * s[q]), g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], A = Math.hypot(...g);
    if (A < 1e-9) { fixed++; continue; }
    const N = normal(m, i), P = normal(m, j), Q = normal(m, k); if ((g[0] * (N[0] + P[0] + Q[0]) + g[1] * (N[1] + P[1] + Q[1]) + g[2] * (N[2] + P[2] + Q[2])) / A < -0.15) { [j, k] = [k, j]; fixed++; }
    const p = [at(i), at(j), at(k)], lo = p.indexOf([...p].sort()[0]), key = `${p[lo]};${p[(lo + 1) % 3]};${p[(lo + 2) % 3]}`; if (seen.has(key)) { fixed++; continue; } seen.add(key); keep.push(i, j, k);
  }
  const to = new Int32Array(n).fill(-1), from: number[] = []; const J = Int32Array.from(keep, (i) => { if (to[i] < 0) { to[i] = from.length; from.push(i); } return to[i]; }); if (!fixed && from.length === n) return 0;
  const take = (v: Int32Array, w: number) => { const o = new Int32Array(from.length * w); from.forEach((i, q) => { for (let k = 0; k < w; k++) o[q * w + k] = v[i * w + k]; }); return o; };
  m.K = take(m.K, 3); m.O = take(m.O, 2); if (m.U) m.U = take(m.U, 2); m.B = take(m.B, 8); m.I = J; m.n = from.length; return fixed || 1;
}
for (const f of readdirSync(dir).filter((x) => x.endsWith('.bin'))) {
  const raw = readFileSync(join(dir, f)), fresh = raw.toString('latin1', 0, 4) === 'TMP1', buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer, hl = raw.readUInt32LE(4), heads = JSON.parse(raw.toString('utf8', 8, 8 + hl)), at = 8 + hl, out: Uint8Array[] = []; let fixed = 0, p2 = 0, was = 0, now = 0, lit = 0; if (!fresh && heads[0].mended === 3) { a += raw.length; b += raw.length; continue; } heads[0].mended = 3; const z = fresh ? null : gunzipSync(raw.subarray(at));
  const plane16 = (v: Int32Array, w: number, k: number, n: number) => { const lo = new Uint8Array(n), hi = new Uint8Array(n); let p = 0; for (let i = 0; i < n; i++) { const q = zig(v[i * w + k] - p); p = v[i * w + k]; lo[i] = q; hi[i] = q >> 8; } out.push(lo, hi); };
  const plane8 = (v: Int32Array, w: number, k: number, n: number) => { const o = new Uint8Array(n); let p = 0; for (let i = 0; i < n; i++) { const q = v[i * w + k] & 255; o[i] = q - p; p = q; } out.push(o); };
  const get16 = (v: Int32Array, w: number, k: number, n: number) => { let p = 0; for (let i = 0; i < n; i++) { const q = z![p2 + i] | (z![p2 + n + i] << 8); v[i * w + k] = p = (p + ((q >> 1) ^ -(q & 1))) & 65535; } p2 += n * 2; }, get8 = (v: Int32Array, w: number, k: number, n: number) => { let p = 0; for (let i = 0; i < n; i++) v[i * w + k] = p = (p + z![p2 + i]) & 255; p2 += n; };
  for (const h of heads) { let first: Mesh | null = null, one: { lo: number[]; s: number[]; us: number } | null = null; for (const l of h.lod) {
    const n = l.nv; let m: Mesh = { n, K: new Int32Array(n * 3), O: new Int32Array(n * 2), U: h.tri ? null : new Int32Array(n * 2), B: new Int32Array(n * 8), I: new Int32Array(l.ni) };
    if (fresh) {
      const P = new Uint16Array(buf, at + l.p, n * 3), N = new Int8Array(buf, at + l.n, n * 3), U = new Uint16Array(buf, at + l.u, n * 2), C = new Uint8Array(buf, at + l.c, n * 3), O = new Uint8Array(buf, at + l.o, n), A = new Uint8Array(buf, at + l.a, n * 4); m.I.set(n > 65535 ? new Uint32Array(buf, at + l.i, l.ni) : new Uint16Array(buf, at + l.i, l.ni));
      l.s = l.ext.map((e: number) => Math.max(e / 65535, Math.max(...l.ext) / 24000, 0.0006)); l.us = Math.max(l.um / 65535, 1 / 700);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { m.K[i * 3 + k] = Math.round(((P[i * 3 + k] / 65535) * l.ext[k]) / l.s[k]); m.B[i * 8 + k] = Math.round(C[i * 3 + k] / 5); } m.B[i * 8 + 3] = Math.round(O[i] / 7); m.B[i * 8 + 4] = A[i * 4]; for (let k = 1; k < 4; k++) m.B[i * 8 + 4 + k] = Math.round(A[i * 4 + k] / 8);
        const x = N[i * 3], y = N[i * 3 + 1], w = N[i * 3 + 2], q = Math.abs(x) + Math.abs(y) + Math.abs(w) || 1; let u = x / q, v = w / q; if (y < 0) { const t = u; u = (1 - Math.abs(v)) * (t < 0 ? -1 : 1); v = (1 - Math.abs(t)) * (v < 0 ? -1 : 1); } m.O[i * 2] = Math.round(u * 60) + 64; m.O[i * 2 + 1] = Math.round(v * 60) + 64;
        if (m.U) for (let k = 0; k < 2; k++) m.U[i * 2 + k] = Math.round(((U[i * 2 + k] / 65535) * l.um) / l.us);
      }
    } else {
      for (let k = 0; k < 3; k++) get16(m.K, 3, k, n); get8(m.O, 2, 0, n); get8(m.O, 2, 1, n); if (m.U) for (let k = 0; k < 2; k++) get16(m.U, 2, k, n); for (let k = 0; k < 8; k++) get8(m.B, 8, k, n);
      for (let i = 0, top = 0, w = l.ni; i < w; i++) { const q = z![p2 + i] | (z![p2 + w + i] << 8) | (z![p2 + w * 2 + i] << 16); m.I[i] = top - q; if (!q) top++; } p2 += l.ni * 3;
    }
    was += l.ni / 3; if (first && one) { const area = h.name.startsWith('area'); m = thin(first, one.s, l.ni, area); if (!area) for (const e of [0.005, 0.01, 0.015]) if (m.I.length > l.ni * 1.25) m = thin(first, one.s, l.ni, true, e); /* many loose parts: bolts and laces may go, nobody sees them from there */ l.lo = one.lo; l.s = one.s; l.us = one.us; fixed += drop(m, one.s); } else { fixed += mend(m, l.s); lit += shade(m, l.s); first = m; one = l; } now += m.I.length / 3; l.nv = m.n; l.ni = m.I.length;
    for (let k = 0; k < 3; k++) plane16(m.K, 3, k, m.n); plane8(m.O, 2, 0, m.n); plane8(m.O, 2, 1, m.n); if (m.U) for (let k = 0; k < 2; k++) plane16(m.U, 2, k, m.n); for (let k = 0; k < 8; k++) plane8(m.B, 8, k, m.n);
    const c = m.I.length, x0 = new Uint8Array(c), x1 = new Uint8Array(c), x2 = new Uint8Array(c); let top = 0; for (let i = 0; i < c; i++) { const v = top - m.I[i]; if (v < 0) throw new Error(`${f} ${h.name}: vertices are not in first-use order`); if (!v) top++; x0[i] = v; x1[i] = v >> 8; x2[i] = v >> 16; } out.push(x0, x1, x2);
    for (const k of ['p', 'n', 'u', 'c', 'o', 'a', 'i', 'ext', 'um']) delete l[k];
  } }
  if (z && p2 !== z.length) throw new Error(`${f}: read ${p2} of ${z.length} bytes`);
  const head = Buffer.from(JSON.stringify(heads)), top = Buffer.alloc(8); top.write('TMP2', 'latin1'); top.writeUInt32LE(head.length, 4); const res = Buffer.concat([top, head, gzipSync(Buffer.concat(out), { level: 9 })]); writeFileSync(join(dir, f), res); a += raw.length; b += res.length;
  console.log(f.padEnd(22), (raw.length / 1e6).toFixed(2), '->', (res.length / 1e6).toFixed(2), 'MB', fixed ? `${fixed} mended, ${lit} corners lit, ${was} -> ${now} triangles` : '');
}
console.log('total', (a / 1e6).toFixed(1), '->', (b / 1e6).toFixed(1), 'MB');
