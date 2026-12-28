// The real shape of a ride as a block of small cells, for checks without a browser: how far is a point from it, does a bone go through it.
import { readFileSync, existsSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { rideDims } from '../../src/render/rider/board.ts';
const C = 0.015, PAD = 4;
export class Shape {
  readonly n: [number, number, number]; readonly lo: THREE.Vector3; readonly d: Float32Array; readonly inside: Uint8Array; readonly dim: { l: number; w: number; t: number }; readonly tris: Float32Array; readonly box: THREE.Box3; /** two skis: each on its own */ halves: { L: Shape; R: Shape } | null = null;
  constructor(tris: Float32Array, dim: { l: number; w: number; t: number }) {
    this.dim = dim; this.tris = tris; const box = (this.box = new THREE.Box3()), v = new THREE.Vector3(); for (let i = 0; i < tris.length; i += 3) box.expandByPoint(v.set(tris[i], tris[i + 1], tris[i + 2]));
    this.lo = box.min.clone().subScalar(PAD * C); const s = box.getSize(v), n = (this.n = [s.x, s.y, s.z].map((x) => Math.ceil(x / C) + PAD * 2 + 1) as [number, number, number]), N = n[0] * n[1] * n[2], hit = new Uint8Array(N), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < tris.length; i += 9) { a.fromArray(tris, i); b.fromArray(tris, i + 3); c.fromArray(tris, i + 6); const m = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (C * 0.7))); for (let j = 0; j <= m; j++) for (let k = 0; k <= m - j; k++) { p.copy(a).multiplyScalar((m - j - k) / m).addScaledVector(b, j / m).addScaledVector(c, k / m); hit[this.at(p)] = 1; } }
    // reachable from outside = air, the rest is solid
    const air = new Uint8Array(N), st = [0]; air[0] = 1; const sx = 1, sy = n[0], sz = n[0] * n[1]; while (st.length) { const i = st.pop()!, x = i % sy, y = Math.floor(i / sy) % n[1], z = Math.floor(i / sz); const go = (j: number, ok: boolean) => { if (ok && !air[j] && !hit[j]) { air[j] = 1; st.push(j); } }; go(i - sx, x > 0); go(i + sx, x < n[0] - 1); go(i - sy, y > 0); go(i + sy, y < n[1] - 1); go(i - sz, z > 0); go(i + sz, z < n[2] - 1); }
    this.inside = new Uint8Array(N); for (let i = 0; i < N; i++) this.inside[i] = air[i] || hit[i] ? 0 : 1;
    // exact distance to the nearest surface cell, one axis after the other
    const F = new Float64Array(N); for (let i = 0; i < N; i++) F[i] = hit[i] ? 0 : 1e9; const line = (o: number, st: number, m: number) => { const f = new Float64Array(m), V = new Int32Array(m), Z = new Float64Array(m + 1); for (let q = 0; q < m; q++) f[q] = F[o + q * st]; let k = 0; Z[0] = -1e20; Z[1] = 1e20; for (let q = 1; q < m; q++) { let s: number; do { const r = V[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= Z[k] && k-- > 0); k++; V[k] = q; Z[k] = s; Z[k + 1] = 1e20; } k = 0; for (let q = 0; q < m; q++) { while (Z[k + 1] < q) k++; const r = V[k]; F[o + q * st] = (q - r) ** 2 + f[r]; } };
    for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) line(y * sy + z * sz, sx, n[0]); for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) line(x + z * sz, sy, n[1]); for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) line(x + y * sy, sz, n[2]);
    this.d = new Float32Array(N); for (let i = 0; i < N; i++) this.d[i] = Math.sqrt(F[i]) * C;
  }
  private at(p: THREE.Vector3) { const f = (x: number, m: number) => Math.max(0, Math.min(m - 1, Math.round(x / C))); return f(p.x - this.lo.x, this.n[0]) + this.n[0] * (f(p.y - this.lo.y, this.n[1]) + this.n[1] * f(p.z - this.lo.z, this.n[2])); }
  /** Metres to the surface (about 1 cm exact); below 0 = inside something solid. */
  dist(p: THREE.Vector3) { const i = this.at(p), out = (x: number, lo: number, m: number) => Math.max(0, lo - x, x - lo - (m - 1) * C), o = Math.hypot(out(p.x, this.lo.x, this.n[0]), out(p.y, this.lo.y, this.n[1]), out(p.z, this.lo.z, this.n[2])); return this.inside[i] && o === 0 ? -this.d[i] : this.d[i] + o; }
}
const cache = new Map<string, Promise<Shape | null>>();
/** null for barefoot: the feet are the board. */
export function loadShape(id: string): Promise<Shape | null> {
  let s = cache.get(id); if (!s) cache.set(id, (s = (async () => {
    const f = new URL(`../../public/models/rides/${id}.glb`, import.meta.url); if (id === 'barefoot' || !existsSync(f)) return null; await MeshoptDecoder.ready; const b = readFileSync(f), g: any = await new Promise((ok, no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as any).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, '', ok, no));
    g.scene.updateMatrixWorld(true); const out: number[] = [], v = new THREE.Vector3(); g.scene.traverse((o: any) => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (p.name.startsWith('boot') || /__\d/.test(p.name)) return; const P = o.geometry.attributes.position, ix = o.geometry.index; for (let i = 0; i < (ix ? ix.count : P.count); i++) { v.fromBufferAttribute(P, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z); } }); const keep: number[] = []; for (let i = 0; i < out.length; i += 9) { const x = (out[i] + out[i + 3] + out[i + 6]) / 3, y = (out[i + 1] + out[i + 4] + out[i + 7]) / 3, z = (out[i + 2] + out[i + 5] + out[i + 8]) / 3; if (id === 'bathtub' && y > 0.36 && (x / 0.32) ** 2 + ((z + 0.05) / 0.74) ** 2 < 1) continue; /* foam: legs belong in it */ if (id === 'kneeboard' && y > 0.13 && Math.abs(z) < 0.09) continue; /* the strap is soft and lies on the thighs */ if ((id === 'hydrofoil' || id === 'racefoil') && y > 0.09) continue; if ((id === 'slalom' || id === 'woodskis') && y > 0.07 && Math.abs(z) < 0.45) continue; /* foot straps and bindings: the feet belong in them */ for (let k = 0; k < 9; k++) keep.push(out[i + k]); } const S = new Shape(new Float32Array(keep), rideDims(g.scene)); if (id === 'woodskis' || id === 'trickskis') { const h = (s: number) => { const o: number[] = []; for (let i = 0; i < keep.length; i += 9) if ((keep[i] + keep[i + 3] + keep[i + 6]) * s > 0) for (let k = 0; k < 9; k++) o.push(keep[i + k]); return new Shape(new Float32Array(o), S.dim); }; S.halves = { L: h(-1), R: h(1) }; } return S;
  })())); return s;
}
