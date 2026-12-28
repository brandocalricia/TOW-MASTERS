// node tools/pack-props.ts [dir]   Squeezes the prop packs Blender writes (TMP1) to about a fifth: values rounded to what the eye can see,
// stored as differences in separate byte planes, then gzip. src/render/propbank.ts reads the result (TMP2).
// Every pack, squeezed before or not, is also mended: triangles without area go, a face lying twice in the same place goes, a face wound against its own
// normals (left by thinning the far versions) is turned round, and corners nobody uses are dropped. A pack with nothing to mend is left as it is.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib'; import { join } from 'node:path';
const dir = process.argv[2] ?? 'public/models/props'; let a = 0, b = 0;
const zig = (d: number) => { d = (d << 16) >> 16; return ((d << 1) ^ (d >> 15)) & 65535; };
/** One detail level in whole numbers: K position steps, O folded normal, U texture steps (none for tri), B the eight colour and material bytes a corner, I triangles. */
interface Mesh { n: number; K: Int32Array; O: Int32Array; U: Int32Array | null; B: Int32Array; I: Int32Array }
const normal = (m: Mesh, i: number): number[] => { let x = (m.O[i * 2] - 64) / 60, z = (m.O[i * 2 + 1] - 64) / 60; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = x; x = (1 - Math.abs(z)) * (t < 0 ? -1 : 1); z = (1 - Math.abs(t)) * (z < 0 ? -1 : 1); } const q = 1 / Math.hypot(x, y, z); return [x * q, y * q, z * q]; };
function mend(m: Mesh, s: number[]): number {
  const { K, I, n } = m, keep: number[] = [], seen = new Set<string>(); let fixed = 0; const at = (i: number) => `${K[i * 3]},${K[i * 3 + 1]},${K[i * 3 + 2]}`;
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
  const raw = readFileSync(join(dir, f)), fresh = raw.toString('latin1', 0, 4) === 'TMP1', buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer, hl = raw.readUInt32LE(4), heads = JSON.parse(raw.toString('utf8', 8, 8 + hl)), at = 8 + hl, out: Uint8Array[] = []; let fixed = 0, p2 = 0; const z = fresh ? null : gunzipSync(raw.subarray(at));
  const plane16 = (v: Int32Array, w: number, k: number, n: number) => { const lo = new Uint8Array(n), hi = new Uint8Array(n); let p = 0; for (let i = 0; i < n; i++) { const q = zig(v[i * w + k] - p); p = v[i * w + k]; lo[i] = q; hi[i] = q >> 8; } out.push(lo, hi); };
  const plane8 = (v: Int32Array, w: number, k: number, n: number) => { const o = new Uint8Array(n); let p = 0; for (let i = 0; i < n; i++) { const q = v[i * w + k] & 255; o[i] = q - p; p = q; } out.push(o); };
  const get16 = (v: Int32Array, w: number, k: number, n: number) => { let p = 0; for (let i = 0; i < n; i++) { const q = z![p2 + i] | (z![p2 + n + i] << 8); v[i * w + k] = p = (p + ((q >> 1) ^ -(q & 1))) & 65535; } p2 += n * 2; }, get8 = (v: Int32Array, w: number, k: number, n: number) => { let p = 0; for (let i = 0; i < n; i++) v[i * w + k] = p = (p + z![p2 + i]) & 255; p2 += n; };
  for (const h of heads) for (const l of h.lod) {
    const n = l.nv, m: Mesh = { n, K: new Int32Array(n * 3), O: new Int32Array(n * 2), U: h.tri ? null : new Int32Array(n * 2), B: new Int32Array(n * 8), I: new Int32Array(l.ni) };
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
    fixed += mend(m, l.s); l.nv = m.n; l.ni = m.I.length;
    for (let k = 0; k < 3; k++) plane16(m.K, 3, k, m.n); plane8(m.O, 2, 0, m.n); plane8(m.O, 2, 1, m.n); if (m.U) for (let k = 0; k < 2; k++) plane16(m.U, 2, k, m.n); for (let k = 0; k < 8; k++) plane8(m.B, 8, k, m.n);
    const c = m.I.length, x0 = new Uint8Array(c), x1 = new Uint8Array(c), x2 = new Uint8Array(c); let top = 0; for (let i = 0; i < c; i++) { const v = top - m.I[i]; if (v < 0) throw new Error(`${f} ${h.name}: vertices are not in first-use order`); if (!v) top++; x0[i] = v; x1[i] = v >> 8; x2[i] = v >> 16; } out.push(x0, x1, x2);
    for (const k of ['p', 'n', 'u', 'c', 'o', 'a', 'i', 'ext', 'um']) delete l[k];
  }
  if (z && p2 !== z.length) throw new Error(`${f}: read ${p2} of ${z.length} bytes`);
  if (!fresh && !fixed) { a += raw.length; b += raw.length; continue; }
  const head = Buffer.from(JSON.stringify(heads)), top = Buffer.alloc(8); top.write('TMP2', 'latin1'); top.writeUInt32LE(head.length, 4); const res = Buffer.concat([top, head, gzipSync(Buffer.concat(out), { level: 9 })]); writeFileSync(join(dir, f), res); a += raw.length; b += res.length;
  console.log(f.padEnd(22), (raw.length / 1e6).toFixed(2), '->', (res.length / 1e6).toFixed(2), 'MB', fixed ? `${fixed} mended` : '');
}
console.log('total', (a / 1e6).toFixed(1), '->', (b / 1e6).toFixed(1), 'MB');
