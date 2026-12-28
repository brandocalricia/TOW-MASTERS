// The simple rider: one draw, under 12k triangles, made from the finished full one. Used far away, in the mirror picture and for every shadow.
// Points that share a small cube of space (and the same limb) become one point with their average colour, place and bones.
import * as THREE from 'three/webgpu';
import { Fn, attribute, dot, float, max, mix, normalLocal, normalWorld, normalize, positionLocal, saturate, vec3 } from 'three/tsl';
import { G } from '../shared.ts';
import { TEETH } from './atlas.ts';
import type { RiderParts } from './create.ts';
type N = any;
/** The full rider is seen only by cameras that show NEAR_LAYER, the simple one by those that show FAR_LAYER. A mirror or shadow camera shows 0 and FAR_LAYER. */
export const NEAR_LAYER = 2, FAR_LAYER = 3, FAR_FROM = 25;

const lin = Float32Array.from({ length: 256 }, (_, i) => { const x = i / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
function material(wet: N): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), c: N = attribute('color', 'vec3'), k: N = attribute('far', 'vec4'), col: N = c.mul(mix(float(1), mix(float(0.62), float(0.93), k.z), (wet as N).mul(k.w))); // k = metal, roughness, skin, how much water darkens it
  (m as N).castShadowPositionNode = (positionLocal as N).sub((normalLocal as N).mul(0.018)); /* a little thinner in the shadow map, or it would speckle the full rider */ m.colorNode = col; m.metalnessNode = k.x; m.roughnessNode = mix(k.y, k.y.mul(0.65), (wet as N).mul(k.w));
  m.emissiveNode = Fn(() => { const nl: N = dot(normalWorld, normalize(G.sunDir as N)), w = vec3(0.5, 0.2, 0.11), q: N = saturate(vec3(nl).add(w).div(w.add(1))); return col.mul(max(q.mul(q).mul(vec3(1, 0.92, 0.9)).sub(vec3(saturate(nl))), 0)).mul(0.72 / Math.PI).mul(G.sunColor as N).mul(k.z); })();
  return m;
}
interface Src { part: number; pos: Float32Array; nor: Float32Array; si: Float32Array; sw: Float32Array; tris: Uint32Array; area: Float32Array; /** rgb, metal, roughness, skin, soak per point */ f: Float32Array }
/** One finished mesh: its own colours per point, and only the triangles somebody could see from far away. */
function read(P: RiderParts, mesh: THREE.SkinnedMesh, part: number): Src {
  const g = mesh.geometry, at = (n: string) => g.getAttribute(n)?.array as Float32Array, pos = at('position'), nor = at('normal'), uv = at('uv'), ao = at('ao'), col = at('color'), hk = at('hk'), mr = at('mr'), ix = g.index!.array, n = pos.length / 3, f = new Float32Array(n * 7), cs = col ? col.length / n : 0, A = P.atlas.col.image.width as number, px = P.atlas.col.image.data as Uint8Array, orm = P.atlas.orm.image.data as Uint8Array, drop = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const q = i * 7, u = i * 4;
    if (part === 0) { const t = (Math.min(A - 1, Math.floor(uv[i * 2 + 1] * A)) * A + Math.min(A - 1, Math.floor(uv[i * 2] * A))) * 4, o = 0.6 + 0.4 * Math.min(1, ao[i] / 0.6); for (let a = 0; a < 3; a++) f[q + a] = lin[px[t + a]] * o; f[q + 3] = orm[t + 2] / 255; f[q + 4] = Math.max(0.35, orm[t + 1] / 255); f[q + 5] = orm[t] > 180 ? 1 : 0; f[q + 6] = 1; const x = uv[i * 2] * A - TEETH.x, y = uv[i * 2 + 1] * A - TEETH.y; if (x >= 0 && y >= 0 && x <= TEETH.w && y <= TEETH.h) drop[i] = 1; }
    else if (part === 1) { const h = hk[i * 2], k = h > 1.5 ? 0.58 : 0.86; for (let a = 0; a < 3; a++) f[q + a] = col[i * cs + a] * k; f[q + 4] = 0.85; f[q + 6] = 1; if (h < 0.5 || (h > 1.5 && h < 2.1)) drop[i] = 1; } // no lashes and loose cards; one layer of a fur stack is enough
    else { for (let a = 0; a < 3; a++) f[q + a] = col[i * cs + a]; f[q + 3] = mr[u]; f[q + 4] = Math.max(0.2, mr[u + 1]); }
  }
  if (part === 0) { // skin with cloth right above it
    const S = 0.03, grid = new Map<number, number[]>(), id = (x: number, y: number, z: number) => ((x + 256) * 512 + y + 64) * 512 + z + 256, c = (v: number) => Math.floor(v / S); for (let i = 0; i < n; i++) if (!f[i * 7 + 5]) { const k = id(c(pos[i * 3]), c(pos[i * 3 + 1]), c(pos[i * 3 + 2])), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
    for (let i = 0; i < n; i++) { if (!f[i * 7 + 5] || drop[i]) continue; const j = i * 3, x = pos[j], y = pos[j + 1], z = pos[j + 2], X = c(x), Y = c(y), Z = c(z); look: for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) for (const o of grid.get(id(X + a, Y + b, Z + d)) ?? []) { const p = o * 3, dx = pos[p] - x, dy = pos[p + 1] - y, dz = pos[p + 2] - z, h = dx * nor[j] + dy * nor[j + 1] + dz * nor[j + 2]; if (h > 0.0008 && dx * dx + dy * dy + dz * dz - h * h < 0.0003 && nor[p] * nor[j] + nor[p + 1] * nor[j + 1] + nor[p + 2] * nor[j + 2] > 0.4) { drop[i] = 1; break look; } } }
  }
  const T: number[] = [], E: number[] = []; for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], d = ix[t + 2]; if (drop[a] && drop[b] && drop[d] || (part === 1 && (drop[a] || Math.min(hk[a * 2 + 1], hk[b * 2 + 1], hk[d * 2 + 1]) > 0.85))) continue; const p = a * 3, q = b * 3, r = d * 3, ux = pos[q] - pos[p], uy = pos[q + 1] - pos[p + 1], uz = pos[q + 2] - pos[p + 2], vx = pos[r] - pos[p], vy = pos[r + 1] - pos[p + 1], vz = pos[r + 2] - pos[p + 2]; T.push(a, b, d); E.push(Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 + 1e-9); }
  return { part, pos, nor, si: at('skinIndex'), sw: at('skinWeight'), tris: new Uint32Array(T), area: new Float32Array(E), f };
}
export function farRider(P: RiderParts, most = 11000): THREE.SkinnedMesh {
  const limb = new Uint8Array(P.bones.length); for (const [n, i] of Object.entries(P.boneId)) { const s = n.endsWith('.L') ? 1 : n.endsWith('.R') ? 2 : 0; limb[i] = !s ? 0 : /leg|foot|toe/.test(n) ? s : /arm|wrist|finger/.test(n) ? s + 2 : 0; }
  const src = [P.body, P.hair, P.gear].flatMap((x, i) => (x ? [read(P, x, i)] : [])), S = src.reduce((s, x) => s + x.area.reduce((a, b) => a + b, 0) * (x.part === 1 ? 0.6 : 1), 0), neck = P.rest[P.boneId.head * 3 + 1] - 0.03;
  for (let cell = Math.sqrt((2.1 * S) / most); ; cell *= 1.07) {
    const key = new Map<number, number>(), idx: number[] = [], seen = new Set<number>(), p: number[] = [], nr: number[] = [], c: number[] = [], k: number[] = [], w: number[] = [], bones: Map<number, number>[] = [];
    for (const { part, pos, nor, si, sw, tris, area, f } of src) {
      const map = new Int32Array(pos.length / 3).fill(-1);
      const vert = (i: number, e: number) => {
        const j = i * 3, u = i * 4, q7 = i * 7; let v = map[i];
        if (v < 0) { const size = pos[j + 1] > neck ? cell * (part === 1 ? 0.9 : 0.62) : cell, id = ((Math.floor(pos[j] / size) + 256) * 512 + Math.floor(pos[j + 1] / size) + 64) * 512 + Math.floor(pos[j + 2] / size) + 256, q = id * 32 + (part * 5 + limb[si[u]]) * 2 + (size === cell ? 1 : 0); v = key.get(q) ?? -1; if (v < 0) { v = w.length; key.set(q, v); w.push(0); p.push(0, 0, 0); nr.push(0, 0, 0); c.push(0, 0, 0); k.push(0, 0, 0, 0); bones.push(new Map()); } map[i] = v; }
        if (f[q7 + 5]) e *= 0.15; w[v] += e; const lift = part === 1 ? 0.004 : 0; for (let a = 0; a < 3; a++) { p[v * 3 + a] += (pos[j + a] + nor[j + a] * lift) * e; nr[v * 3 + a] += nor[j + a] * e; c[v * 3 + a] += f[q7 + a] * e; } for (let a = 0; a < 4; a++) { const x = sw[u + a]; if (x) bones[v].set(si[u + a], (bones[v].get(si[u + a]) ?? 0) + x * e); k[v * 4 + a] += f[q7 + 3 + a] * e; }
        return v;
      };
      for (let t = 0; t < tris.length; t += 3) { const e = area[t / 3], a = vert(tris[t], e), b = vert(tris[t + 1], e), d = vert(tris[t + 2], e); if (a === b || b === d || a === d) continue; const lo = Math.min(a, b, d), hi = Math.max(a, b, d), h = (lo * 16384 + (a + b + d - lo - hi)) * 16384 + hi; if (seen.has(h)) continue; seen.add(h); idx.push(a, b, d); }
    }
    if (idx.length / 3 > most) continue;
    const n = w.length, P3 = new Float32Array(p), C = new Float32Array(c), K = new Float32Array(k), NR = new Float32Array(nr), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const q = 1 / w[i], l = Math.hypot(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]) || 1; for (let a = 0; a < 3; a++) { P3[i * 3 + a] *= q; C[i * 3 + a] *= q; NR[i * 3 + a] /= l; } for (let a = 0; a < 4; a++) K[i * 4 + a] *= q; const top = [...bones[i]].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = top.reduce((s, x) => s + x[1], 0) || 1; top.forEach(([b, x], a) => { si[i * 4 + a] = b; sw[i * 4 + a] = x / tot; }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.BufferAttribute(NR, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('far', new THREE.BufferAttribute(K, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    const m = new THREE.SkinnedMesh(g, material(P.uni.wet)); m.name = 'rider far'; m.bindMode = 'detached'; m.bind(P.skeleton, new THREE.Matrix4()); m.frustumCulled = false; return m;
  }
}
/** Full and simple rider in one: call `at` once a frame with the distance to the camera. */
export class FarSwap {
  readonly mesh: THREE.SkinnedMesh; private full: THREE.Object3D[]; private far = false;
  constructor(P: RiderParts, camera: THREE.Camera) {
    this.mesh = farRider(P); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.layers.set(FAR_LAYER); P.group.add(this.mesh); camera.layers.enable(NEAR_LAYER); this.full = [P.body, P.hair]; if (P.gear) this.full.push(P.gear);
    for (const o of this.full) { o.layers.set(NEAR_LAYER); o.castShadow = false; }
  }
  /** d = metres to the camera, already corrected for a narrow lens. */
  at(d: number) { const f = this.far ? d > FAR_FROM - 1 : d > FAR_FROM + 1; if (f === this.far) return; this.far = f; if (f) this.mesh.layers.enable(0); else this.mesh.layers.disable(0); for (const o of this.full) if (f) o.layers.disable(NEAR_LAYER); else o.layers.enable(NEAR_LAYER); }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
/** Distance that counts for detail: a long lens brings things closer. */
export const lensDistance = (c: THREE.PerspectiveCamera, p: THREE.Vector3) => c.position.distanceTo(p) * (c.fov / 55);
