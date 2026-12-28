// Shrinks a kit GLB with meshopt compression. Attributes stay float when decoded, so every backend reads them directly.
//   node tools/pack-glb.ts in.glb out.glb
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { MeshoptEncoder as E, MeshoptSimplifier as Z } from 'meshoptimizer';
await E.ready; await Z.ready;
/** Largest shape error in metres per detail level: close up, chase camera (9 to 40 m), far away. */
const ERR = [/offshore/.test(process.argv[3]) ? 0.0011 : 0.0007, 0.003, 0.016], lodsOf = new Map<any, any[][]>(), tris = [0, 0, 0];
const [src, dst] = process.argv.slice(2), b = readFileSync(src), jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(28 + jl);
const out: Uint8Array<any>[] = []; let off = 0, raw = 0;
const bv: any[] = [];
const view = (a: any) => { const v = J.bufferViews[a.bufferView]; return bin.subarray(v.byteOffset, v.byteOffset + v.byteLength); };
const push = (enc: Uint8Array, count: number, stride: number, mode: string, filter: string | undefined, target: number) => {
  while (off % 4) { out.push(new Uint8Array(1)); off++; }
  bv.push({ buffer: 1, byteLength: count * stride, byteOffset: raw, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: off, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
  out.push(enc); off += enc.length; raw += count * stride + 3 & ~3; return bv.length - 1;
};
const f32 = (a: any) => { const v = view(a); return new Float32Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); };
/** Rides are always seen close up and are small enough: they keep every triangle and have one level. Boats, and the shark, are simplified. */
const whole = /rides\//.test(dst) && !/shark/.test(dst), planned = new Map<any, Uint32Array<any>[]>();
/** Area of triangles that face away from their own vertex normals: folds and holes on screen. */
function folded(P: Float32Array, N: Float32Array, I: Uint32Array, flipped = false) {
  let sum = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-10) continue; const d = [a, b, c].map((q) => (n[0] * N[q] + n[1] * N[q + 1] + n[2] * N[q + 2]) / l); if (flipped ? d[0] + d[1] + d[2] < 0 : Math.min(...d) < 0.05) sum += l / 2; } return sum;
}
/** All surfaces of a part are simplified together, so paint, rail and print keep sharing their edges and no crack opens between them. */
for (const m of J.meshes) {
  const ps = m.primitives, parts = ps.map((p: any) => ({ P: f32(J.accessors[p.attributes.POSITION]), N: f32(J.accessors[p.attributes.NORMAL]), C: view(J.accessors[p.attributes.COLOR_0]), I: (() => { const v = view(J.accessors[p.indices]), q = new Uint32Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)), r: number[] = []; for (let i = 0; i < q.length; i += 3) if (q[i] !== q[i + 1] && q[i + 1] !== q[i + 2] && q[i] !== q[i + 2]) r.push(q[i], q[i + 1], q[i + 2]); return new Uint32Array(r); })() })), off: number[] = []; let nv = 0, ni = 0; for (const q of parts) { off.push(nv); nv += q.P.length / 3; ni += q.I.length; }
  const lists = ps.map((): Uint32Array<any>[] => []); ps.forEach((p: any, i: number) => planned.set(p, lists[i])); if (m.name === 'lid' || whole) { parts.forEach((q: any, i: number) => lists[i].push(q.I)); continue; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv * 4), full = new Uint32Array(ni); let w = 0; parts.forEach((q: any, k: number) => { P.set(q.P, off[k] * 3); N.set(q.N, off[k] * 3); for (let i = 0; i < q.P.length / 3; i++) { const o = (off[k] + i) * 4; A[o] = q.N[i * 3]; A[o + 1] = q.N[i * 3 + 1]; A[o + 2] = q.N[i * 3 + 2]; A[o + 3] = q.C[i * 4 + 3] / 255; } for (const v of q.I) full[w++] = v + off[k]; });
  // islands: pieces that share no corner. Each is simplified alone and kept only if nothing folded; otherwise it is tried more gently, and in the end stays as it was
  const same = Z.generatePositionRemap(P, 3), up = new Uint32Array(nv).map((_, i) => i), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < ni; i += 3) { const r = root(same[full[i]]); for (const k of [1, 2]) up[root(same[full[i + k]])] = r; }
  const isl = new Map<number, number[]>(); for (let i = 0; i < ni; i += 3) { const r = root(same[full[i]]), l = isl.get(r); if (l) l.push(full[i], full[i + 1], full[i + 2]); else isl.set(r, [full[i], full[i + 1], full[i + 2]]); }
  let from = [...isl.values()].map((l) => new Uint32Array(l)); const rest = from.map((l) => folded(P, N, l)), turned = from.map((l) => folded(P, N, l, true));
  ERR.forEach((e, l) => {
    const W3 = [[0.02, 0.02, 0.02, 0.01], [0.03, 0.03, 0.03, 0.012], [0.03, 0.03, 0.03, 0.012]][l], sizes = from.map((t) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const v of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[v * 3 + k]); hi[k] = Math.max(hi[k], P[v * 3 + k]); } return Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); });
    from = from.map((t, n) => { if (!t.length || (l === 1 && sizes[n] < e) || (l === 2 && sizes[n] < 0.03)) return l ? new Uint32Array(0) : t; for (const f of [1, 0.6, 0.35, 0.2, 0.1]) { const q = Z.simplifyWithAttributes(t, P, 3, A, 4, W3, null, 0, e * f, ['ErrorAbsolute'])[0] as Uint32Array; if (q.length && folded(P, N, q) <= rest[n] + 1e-7 && folded(P, N, q, true) <= turned[n] + 1e-7) return new Uint32Array(q); } return t; });
    const q = new Uint32Array(from.reduce((s, t) => s + t.length, 0)); let o = 0; for (const t of from) { q.set(t, o); o += t.length; }
    const per = ps.map((): number[] => []); for (let i = 0; i < q.length; i += 3) { let k = off.length - 1; while (off[k] > q[i]) k--; per[k].push(q[i] - off[k], q[i + 1] - off[k], q[i + 2] - off[k]); } per.forEach((x: number[], k: number) => lists[k].push(new Uint32Array(x)));
  });
}
for (const m of J.meshes) for (const p of m.primitives) {
  const ia = J.accessors[p.indices], ib = view(ia); void ib; let idx: Uint32Array<any>;
  const lods = planned.get(p)!;
  lods.forEach((q, l) => { tris[l] += q.length / 3; }); idx = lods[0].slice(); const [remap, unique] = E.reorderMesh(idx, true, true);
  for (const [k, ai] of Object.entries(p.attributes) as [string, number][]) {
    const a = J.accessors[ai], comps = k === 'TEXCOORD_0' ? 2 : k === 'COLOR_0' ? 4 : 3, st = k === 'COLOR_0' ? 4 : comps * 4, s = view(a), r = new Uint8Array(unique * st);
    for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) /* the map ends at the last used corner: going on to n would write the unused ones over corner 0 */ r.set(s.subarray(i * st, i * st + st), remap[i] * st);
    let enc: Uint8Array<any> = r, filter: string | undefined;
    if (k !== 'COLOR_0') { enc = E.encodeFilterExp(new Float32Array(r.buffer), unique, st, k === 'POSITION' ? 15 : k === 'NORMAL' ? 10 : 13, k === 'POSITION' ? 'SharedVector' : 'Separate'); filter = 'EXPONENTIAL'; }
    a.bufferView = push(E.encodeVertexBufferLevel(enc, unique, st, 2, 0), unique, st, 'ATTRIBUTES', filter, 34962); a.count = unique;
  }
  const extra: number[] = []; for (const l of [1, 2]) if (lods[l]) {
    const q = new Uint32Array(Array.from(lods[l], (v) => remap[v])); if (!q.length) { extra.push(-1); continue; }
    J.accessors.push({ componentType: 5125, type: 'SCALAR', count: q.length, bufferView: push(E.encodeIndexBuffer(new Uint8Array(q.buffer), q.length, 4), q.length, 4, 'TRIANGLES', undefined, 34963) }); extra.push(J.accessors.length - 1);
  }
  if (!lodsOf.has(m)) lodsOf.set(m, []); lodsOf.get(m)!.push(extra);
  const i4 = unique > 65535; ia.componentType = i4 ? 5125 : 5123; const src2 = i4 ? new Uint8Array(idx.buffer) : new Uint8Array(new Uint16Array(idx).buffer), is = i4 ? 4 : 2;
  ia.count = idx.length; ia.bufferView = push(E.encodeIndexBuffer(src2, idx.length, is), idx.length, is, 'TRIANGLES', undefined, 34963);
}
// `name__1` and `name__2` are the simpler versions: same vertices, fewer triangles
for (const n of [...J.nodes]) { const m = J.meshes[n.mesh]; if (!m || !lodsOf.has(m)) continue; for (const l of [0, 1]) { const pr = m.primitives.flatMap((p: any, i: number) => { const a = lodsOf.get(m)![i][l] ?? -1; return a >= 0 ? [{ ...p, indices: a }] : []; }); if (!pr.length) continue; J.meshes.push({ name: `${m.name}__${l + 1}`, primitives: pr }); J.nodes.push({ ...n, name: `${n.name}__${l + 1}`, mesh: J.meshes.length - 1 }); J.scenes[0].nodes.push(J.nodes.length - 1); } }
while (off % 4) { out.push(new Uint8Array(1)); off++; }
J.bufferViews = bv; J.buffers = [{ byteLength: off }, { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } }];
J.extensionsUsed = J.extensionsRequired = ['EXT_meshopt_compression'];
let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x4e4942, 4);
mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, Buffer.concat([h, js, h2, ...out])); console.log(dst.split('/').slice(-2).join('/'), (28 + js.length + off) / 1000 | 0, 'kB', 'triangles per level', tris.join(' '));
