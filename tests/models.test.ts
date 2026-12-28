// Every shipped boat and ride: no face may be turned against its own shading. A stretched, folded or flipped face shows as a torn flap or a hole. The limit, 15 cm2 per part, leaves room for hair-thin slivers in bent tubes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MeshoptDecoder as D } from 'meshoptimizer';

const DIR = new URL('../public/models/', import.meta.url);
for (const kind of ['rides', 'boats']) test(`${kind}: no torn or flipped faces in any detail level`, async () => {
  await D.ready;
  for (const file of readdirSync(new URL(`${kind}/`, DIR)).filter((x) => x.endsWith('.glb'))) {
    const b = readFileSync(new URL(`${kind}/${file}`, DIR)), jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(28 + jl), seen = new Map<number, Uint8Array>();
    const read = (i: number) => { let r = seen.get(i); if (!r) { const e = J.bufferViews[i].extensions.EXT_meshopt_compression; r = new Uint8Array(e.count * e.byteStride); D.decodeGltfBuffer(r, e.count, e.byteStride, new Uint8Array(bin.subarray(e.byteOffset, e.byteOffset + e.byteLength)), e.mode, e.filter); seen.set(i, r); } return r; };
    for (const m of J.meshes) {
      let bad = 0;
      for (const p of m.primitives) {
        const P = new Float32Array(read(J.accessors[p.attributes.POSITION].bufferView).buffer), N = new Float32Array(read(J.accessors[p.attributes.NORMAL].bufferView).buffer), a = J.accessors[p.indices], q = read(a.bufferView), I = a.componentType === 5123 ? new Uint16Array(q.buffer) : new Uint32Array(q.buffer);
        for (let i = 0; i < I.length; i += 3) {
          const [x, y, z] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], u = [0, 1, 2].map((k) => P[y + k] - P[x + k]), v = [0, 1, 2].map((k) => P[z + k] - P[x + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          if (n.reduce((s, c, k) => s + c * (N[x + k] + N[y + k] + N[z + k]), 0) < 0) bad += Math.hypot(...n) / 2;
        }
      }
      assert.ok(bad < 0.0015, `${kind}/${file} ${m.name}: ${(bad * 1e4).toFixed(1)} cm2 of faces point the wrong way`);
    }
  }
});
