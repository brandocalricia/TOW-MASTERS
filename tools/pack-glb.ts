// Shrinks a kit GLB with meshopt compression. Attributes stay float when decoded, so every backend reads them directly.
//   node tools/pack-glb.ts in.glb out.glb
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { MeshoptEncoder as E } from 'meshoptimizer';
await E.ready;
const [src, dst] = process.argv.slice(2), b = readFileSync(src), jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(28 + jl);
const out: Uint8Array<any>[] = []; let off = 0, raw = 0;
const bv: any[] = [];
const view = (a: any) => { const v = J.bufferViews[a.bufferView]; return bin.subarray(v.byteOffset, v.byteOffset + v.byteLength); };
const push = (enc: Uint8Array, count: number, stride: number, mode: string, filter: string | undefined, target: number) => {
  while (off % 4) { out.push(new Uint8Array(1)); off++; }
  bv.push({ buffer: 1, byteLength: count * stride, byteOffset: raw, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: off, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
  out.push(enc); off += enc.length; raw += count * stride + 3 & ~3; return bv.length - 1;
};
for (const m of J.meshes) for (const p of m.primitives) {
  const ia = J.accessors[p.indices], ib = view(ia), idx = new Uint32Array(ib.buffer.slice(ib.byteOffset, ib.byteOffset + ib.byteLength));
  const [remap, unique] = E.reorderMesh(idx, true, true);
  const n = J.accessors[p.attributes.POSITION].count;
  for (const [k, ai] of Object.entries(p.attributes) as [string, number][]) {
    const a = J.accessors[ai], comps = k === 'TEXCOORD_0' ? 2 : k === 'COLOR_0' ? 4 : 3, st = k === 'COLOR_0' ? 4 : comps * 4, s = view(a), r = new Uint8Array(unique * st);
    for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) r.set(s.subarray(i * st, i * st + st), remap[i] * st);
    let enc: Uint8Array<any> = r, filter: string | undefined;
    if (k !== 'COLOR_0') { enc = E.encodeFilterExp(new Float32Array(r.buffer), unique, st, k === 'POSITION' ? 15 : k === 'NORMAL' ? 10 : 13, k === 'POSITION' ? 'SharedVector' : 'Separate'); filter = 'EXPONENTIAL'; }
    a.bufferView = push(E.encodeVertexBufferLevel(enc, unique, st, 2, 0), unique, st, 'ATTRIBUTES', filter, 34962); a.count = unique;
  }
  const i4 = unique > 65535; ia.componentType = i4 ? 5125 : 5123; const src2 = i4 ? new Uint8Array(idx.buffer) : new Uint8Array(new Uint16Array(idx).buffer), is = i4 ? 4 : 2;
  ia.bufferView = push(E.encodeIndexBuffer(src2, idx.length, is), idx.length, is, 'TRIANGLES', undefined, 34963);
}
while (off % 4) { out.push(new Uint8Array(1)); off++; }
J.bufferViews = bv; J.buffers = [{ byteLength: off }, { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } }];
J.extensionsUsed = J.extensionsRequired = ['EXT_meshopt_compression'];
let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x4e4942, 4);
mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, Buffer.concat([h, js, h2, ...out])); console.log(dst.split('/').slice(-2).join('/'), (28 + js.length + off) / 1000 | 0, 'kB');
