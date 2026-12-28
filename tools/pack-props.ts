// node tools/pack-props.ts [dir]   Squeezes the prop packs Blender writes (TMP1) to about a fifth: values rounded to what the eye can see,
// stored as differences in separate byte planes, then gzip. src/render/propbank.ts reads both kinds. Files that are done are skipped.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { join } from 'node:path';
const dir = process.argv[2] ?? 'public/models/props'; let a = 0, b = 0;
const zig = (d: number) => { d = (d << 16) >> 16; return ((d << 1) ^ (d >> 15)) & 65535; };
for (const f of readdirSync(dir).filter((x) => x.endsWith('.bin'))) {
  const raw = readFileSync(join(dir, f)); if (raw.toString('latin1', 0, 4) !== 'TMP1') { b += raw.length; a += raw.length; continue; }
  const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length) as ArrayBuffer, hl = raw.readUInt32LE(4), heads = JSON.parse(raw.toString('utf8', 8, 8 + hl)), at = 8 + hl, out: Uint8Array[] = [];
  const plane16 = (v: Int32Array) => { const n = v.length, lo = new Uint8Array(n), hi = new Uint8Array(n); let p = 0; for (let i = 0; i < n; i++) { const z = zig(v[i] - p); p = v[i]; lo[i] = z; hi[i] = z >> 8; } out.push(lo, hi); };
  const plane8 = (g: (i: number) => number, n: number) => { const o = new Uint8Array(n); let p = 0; for (let i = 0; i < n; i++) { const v = g(i) & 255; o[i] = v - p; p = v; } out.push(o); };
  for (const h of heads) for (const l of h.lod) {
    const n = l.nv, P = new Uint16Array(buf, at + l.p, n * 3), N = new Int8Array(buf, at + l.n, n * 3), U = new Uint16Array(buf, at + l.u, n * 2), C = new Uint8Array(buf, at + l.c, n * 3), O = new Uint8Array(buf, at + l.o, n), A = new Uint8Array(buf, at + l.a, n * 4), I = n > 65535 ? new Uint32Array(buf, at + l.i, l.ni) : new Uint16Array(buf, at + l.i, l.ni);
    l.s = l.ext.map((e: number) => Math.max(e / 65535, Math.max(...l.ext) / 24000, 0.0006)); l.us = Math.max(l.um / 65535, 1 / 700);
    for (let k = 0; k < 3; k++) plane16(Int32Array.from({ length: n }, (_, i) => Math.round(((P[i * 3 + k] / 65535) * l.ext[k]) / l.s[k])));
    const oct = new Int32Array(n * 2); for (let i = 0; i < n; i++) { const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], q = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / q, v = z / q; if (y < 0) { const t = u; u = (1 - Math.abs(v)) * (t < 0 ? -1 : 1); v = (1 - Math.abs(t)) * (v < 0 ? -1 : 1); } oct[i * 2] = Math.round(u * 60) + 64; oct[i * 2 + 1] = Math.round(v * 60) + 64; }
    plane8((i) => oct[i * 2], n); plane8((i) => oct[i * 2 + 1], n);
    if (!h.tri) for (let k = 0; k < 2; k++) plane16(Int32Array.from({ length: n }, (_, i) => Math.round(((U[i * 2 + k] / 65535) * l.um) / l.us)));
    for (let k = 0; k < 3; k++) plane8((i) => Math.round(C[i * 3 + k] / 5), n); plane8((i) => Math.round(O[i] / 7), n); plane8((i) => A[i * 4], n); for (let k = 1; k < 4; k++) plane8((i) => Math.round(A[i * 4 + k] / 8), n);
    const x0 = new Uint8Array(l.ni), x1 = new Uint8Array(l.ni), x2 = new Uint8Array(l.ni); let top = 0; for (let i = 0; i < l.ni; i++) { const v = top - I[i]; if (v < 0) throw new Error(`${f} ${h.name}: vertices are not in first-use order`); if (!v) top++; x0[i] = v; x1[i] = v >> 8; x2[i] = v >> 16; } out.push(x0, x1, x2);
    for (const k of ['p', 'n', 'u', 'c', 'o', 'a', 'i', 'ext', 'um']) delete l[k];
  }
  let hd = JSON.stringify(heads); const z = gzipSync(Buffer.concat(out), { level: 9 }), h2 = Buffer.from(hd), top = Buffer.alloc(8); top.write('TMP2', 'latin1'); top.writeUInt32LE(h2.length, 4); const res = Buffer.concat([top, h2, z]); writeFileSync(join(dir, f), res); a += raw.length; b += res.length;
  console.log(f.padEnd(22), (raw.length / 1e6).toFixed(2), '->', (res.length / 1e6).toFixed(2), 'MB');
}
console.log('total', (a / 1e6).toFixed(1), '->', (b / 1e6).toFixed(1), 'MB');
