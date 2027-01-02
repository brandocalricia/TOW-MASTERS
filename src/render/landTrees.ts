// Grows trees and boulders as plain geometry. Leaves are folded cards from the leaf atlas; real metres, base at the origin.
import * as THREE from 'three/webgpu'; import { mulberry32, type Rng } from '../core/rng.ts'; import { fbm, noise } from './landNoise.ts'; import type { TreeKind, WeedKind } from '../data/biomes.ts';
export interface TreeShape { near: THREE.BufferGeometry; mid: THREE.BufferGeometry; height: number; radius: number; bark: 0 | 1 | 2 }
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Collects vertices. info = (inner shade 0..1, sway phase, bark 0/1, stiffness 0..1) */
class Mesh {
  p: number[] = []; n: number[] = []; uv: number[] = []; info: number[] = []; ix: number[] = [];
  vert(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, ao: number, ph: number, bark: number, flex: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.info.push(ao, ph, bark, flex); return this.p.length / 3 - 1; }
  tube(pts: THREE.Vector3[], rad: number[], seg: number, vlen: number, ao = 0.75) {
    let len = 0, prev = -1; const t = V(), a = V(), b = V(), q = V(), nn = V();
    for (let i = 0; i < pts.length; i++) { t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); a.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0).cross(t).normalize(); b.crossVectors(t, a); if (i) len += pts[i].distanceTo(pts[i - 1]); const st = this.p.length / 3; for (let k = 0; k <= seg; k++) { const w = (k / seg) * 6.2832; nn.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); q.copy(pts[i]).addScaledVector(nn, rad[i]); this.vert(q, nn, (k / seg) * Math.max(1, Math.round(rad[0] * 5)), len / vlen, ao, 0, 1, 0); } if (prev >= 0) for (let k = 0; k < seg; k++) this.ix.push(prev + k, prev + k + 1, st + k, prev + k + 1, st + k + 1, st + k); prev = st; }
  }
  /** Folded leaf card along dir. cell = atlas cell, wide = cells across. sag bends it down (or up when negative). */
  card(o: THREE.Vector3, dir: THREE.Vector3, up: THREE.Vector3, len: number, wid: number, cell: number, segs: number, fold: number, sag: number, core: THREE.Vector3, ao0: number, ph: number, span = 1, vHalf = 0.46) {
    const side = V().crossVectors(dir, up).normalize(), nrm = V().crossVectors(side, dir).normalize(), u0 = (cell % 4) / 4, v0 = Math.floor(cell / 4) / 4, q = V(), nn = V(); let prev = -1;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, st = this.p.length / 3; const c = V().copy(o).addScaledVector(dir, len * t); c.y -= sag * len * t * t;
      for (let k = -1; k <= 1; k++) { q.copy(c).addScaledVector(side, k * wid * 0.5).addScaledVector(nrm, k ? -fold * wid * 0.5 : 0); nn.subVectors(q, core).normalize().multiplyScalar(0.75).addScaledVector(nrm, 0.45).addScaledVector(side, k * 0.25).normalize(); this.vert(q, nn, u0 + (0.004 + t * 0.99 * span) / 4, v0 + (0.5 + k * vHalf) / 4, ao0 + (1 - ao0) * t, ph + t * 0.9, 0, t); }
      if (prev >= 0) this.ix.push(prev, st, prev + 1, prev + 1, st, st + 1, prev + 1, st + 1, prev + 2, prev + 2, st + 1, st + 2); prev = st;
    }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('info', new THREE.BufferAttribute(new Float32Array(this.info), 4)); g.setIndex(this.ix); return g; }
}
function conifer(r: Rng, cells: number[], H: number, R: number, whorls: number, per: number, segs: number, sparse: number, seg: number): THREE.BufferGeometry {
  const m = new Mesh(), lean = V((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5), at = (t: number) => V(lean.x * t * t, H * t, lean.z * t * t);
  const pts: THREE.Vector3[] = [], rad: number[] = []; for (let i = 0; i <= 6; i++) { pts.push(at(i / 6)); rad.push(0.024 * H * 0.62 * (1 - i / 6) + 0.02 + (i ? 0 : 0.1)); } m.tube(pts, rad, seg, 2.2, 0.55);
  const lop = r() * 6.28;
  for (let w = 0; w < whorls; w++) {
    const t = 0.07 + 0.92 * Math.pow(w / (whorls - 1), 0.92), prof = Math.pow(1 - t, 0.8) * (0.86 + 0.14 * Math.sin(w * 2.3)) * (t < 0.16 ? 0.55 + t * 2.8 : 1); const n = Math.max(3, Math.round(per * (0.6 + 0.4 * (1 - t)))), a0 = r() * 6.28;
    for (let i = 0; i < n; i++) {
      if (r() < sparse) continue; const a = a0 + (i / n) * 6.283 + (r() - 0.5) * 0.5, L = R * prof * (0.72 + 0.42 * r()) * (1 + 0.14 * Math.cos(a - lop)) + 0.28, pitch = 0.5 * t * t * 1.7 - 0.12 - 0.26 * (1 - t) + (r() - 0.5) * 0.3, d = V(Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)), o = at(t); o.y += (r() - 0.5) * (H / whorls) * 0.9;
      const core = at(t); core.y -= L * 0.55; m.card(o, d, V(0, 1, 0), L, L * ((whorls > 25 ? 0.44 : 0.8) + 0.2 * r()) + 0.3, cells[(w + i) % cells.length], segs, 0.42, t < 0.75 ? 0.1 + 0.3 * r() * (1 - t * 0.7) : -0.05, core, 0.3, Math.floor(r() * 40));
    }
  }
  for (let i = 0; i < 3; i++) { const a = i * 1.05; m.card(at(0.93), V(Math.cos(a) * 0.05, 1, Math.sin(a) * 0.05).normalize(), V(Math.cos(a), 0, Math.sin(a)), H * 0.085, 0.42, cells[0], 1, 0, 0, at(0.8), 0.8, r()); }
  return m.geo();
}
/** Trunk that splits, leaf sprays around the twig ends. */
function crown(r: Rng, o: { H: number; bare: number; spread: number; cells: number[]; clumps: number; cards: number; leaf: number; trunk: number; flat: number; lean: number; seg: number; vines?: number; pine?: boolean }): THREE.BufferGeometry {
  const m = new Mesh(), top = V((r() - 0.5) * o.lean, o.H * 0.8, (r() - 0.5) * o.lean), pts: THREE.Vector3[] = [], rad: number[] = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(V(top.x * t * t + (i ? (r() - 0.5) * 0.25 : 0), top.y * t, top.z * t * t + (i ? (r() - 0.5) * 0.25 : 0))); rad.push(o.trunk * (1 - t * 0.78) + (i ? 0 : o.trunk * 0.5)); } m.tube(pts, rad, o.seg, 2.4, 0.7);
  const mid = V(top.x * 0.6, o.H * (o.bare + 1) * 0.5, top.z * 0.6);
  for (let c = 0; c < o.clumps; c++) {
    const g = (c + 0.5) / o.clumps, a = c * 2.39996 + r() * 0.5, up = 1 - 2 * g * 0.86, rr = o.pine ? Math.sqrt(1 - up * up) * (0.62 - 0.38 * up) * (0.55 + 0.6 * r()) + 0.05 : Math.sqrt(1 - up * up), q = V(mid.x + Math.cos(a) * rr * o.spread * (0.75 + 0.3 * r()), mid.y + up * o.H * (1 - o.bare) * 0.5 * o.flat * (0.85 + 0.25 * r()), mid.z + Math.sin(a) * rr * o.spread * (0.75 + 0.3 * r()));
    const t = Math.min(0.96, Math.max(o.bare * 0.9, o.pine ? (q.y / o.H) * 1.2 - 0.1 : (q.y / o.H) * 0.85 - 0.08)), i = Math.min(4, Math.floor(t * 5)), root = V().lerpVectors(pts[i], pts[i + 1], t * 5 - i), bend = V().lerpVectors(root, q, 0.55); bend.y -= 0.12 * o.spread * r(); if (o.seg > 4 || c % 3 === 0) m.tube([root, bend, V().lerpVectors(root, q, 0.92)], [o.trunk * 0.34, o.trunk * 0.2, o.trunk * 0.07], Math.max(3, o.seg - 3), 2, 0.55);
    const out = V().subVectors(q, mid).normalize();
    for (let k = 0; k < o.cards; k++) { const w = (k / o.cards) * 6.283 + r(), s = V(Math.cos(w), (r() - 0.42) * (o.pine ? 0.45 : 0.95), Math.sin(w)).addScaledVector(out, 0.75).normalize(), L = o.leaf * (0.75 + 0.5 * r()); m.card(V().copy(q).addScaledVector(s, -L * 0.3), s, V(0, 1, 0).addScaledVector(out, 0.6).normalize(), L, L * 0.92, o.cells[(c + k) % o.cells.length], 1, 0.3, 0.12, mid, 0.42 + 0.3 * Math.max(0, up), r() * 6, 1, 0.42); }
    if (o.vines && c % o.vines === 0 && up < 0.3) { const L = o.H * (0.18 + 0.2 * r()), s = V(Math.cos(a), 0, Math.sin(a)); const u0 = 2 / 4, v0 = 2 / 4, side = V(-s.z, 0, s.x), b = this_(m, q, side, L, u0, v0, r); void b; }
  }
  return m.geo();
}
function this_(m: Mesh, q: THREE.Vector3, side: THREE.Vector3, L: number, u0: number, v0: number, r: Rng) { const w = L * 0.32, s = m.p.length / 3, n = V(-side.z, 0.3, side.x).normalize(), p = V(); for (const [k, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.copy(q).addScaledVector(side, k * w); p.y -= t * L; m.vert(p, n, u0 + (0.02 + (k * 0.5 + 0.5) * 0.94) / 4, v0 + (0.01 + t * 0.98) / 4, 0.7, r() * 6, 0, t); } m.ix.push(s, s + 2, s + 1, s + 1, s + 2, s + 3); return s; }
function palm(r: Rng, H: number, lean: number, n: number, segs: number, seg: number): THREE.BufferGeometry {
  const m = new Mesh(), a0 = r() * 6.28, pts: THREE.Vector3[] = [], rad: number[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(V(Math.cos(a0) * lean * t * t, H * t * (1 - 0.04 * lean * t * 0.3), Math.sin(a0) * lean * t * t)); rad.push(0.15 + 0.13 * Math.pow(1 - t, 5) - 0.03 * t); } m.tube(pts, rad, seg, 1.1, 0.9); const c = pts[8], core = V(c.x, c.y - 1.6, c.z);
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.3, g = i / n, pitch = 1.15 - g * 1.75 + (r() - 0.5) * 0.15, d = V(Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch)), L = 3.7 + r() * 1.1; m.card(V(c.x, c.y + 0.1, c.z), d, V(0, 1, 0).addScaledVector(V(Math.cos(a), 0, Math.sin(a)), -0.4).normalize(), L, 1.4, 8, segs, 0.5, 0.42 + 0.22 * (pitch > 0 ? pitch : 0) + g * 0.12, core, 0.6, i, 2, 0.47); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, o = V(c.x + Math.cos(a) * 0.24, c.y - 0.28, c.z + Math.sin(a) * 0.24); if (seg > 5) m.tube([V(o.x, o.y + 0.15, o.z), V(o.x, o.y + 0.06, o.z), V(o.x, o.y - 0.08, o.z), V(o.x, o.y - 0.16, o.z)], [0.02, 0.12, 0.12, 0.02], 6, 0.6, 0.5); }
  return m.geo();
}
export function growTree(k: TreeKind): TreeShape {
  const r = () => mulberry32(k.length * 97 + k.charCodeAt(0) * 7 + k.charCodeAt(k.length - 1)), two = (f: (r: Rng, near: boolean) => THREE.BufferGeometry, bark: 0 | 1 | 2 = 0): TreeShape => { const near = f(r(), true), mid = f(r(), false); near.computeBoundingBox(); const b = near.boundingBox!; return { near, mid, height: b.max.y, radius: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), bark }; };
  switch (k) {
    case 'spruce': return two((q, n) => conifer(q, n ? [0, 1] : [0], 21, 4.3, n ? 46 : 16, n ? 11 : 6, n ? 2 : 1, 0.05, n ? 8 : 4));
    case 'spruce2': return two((q, n) => conifer(q, n ? [1, 0] : [1], 17.5, 3.2, n ? 42 : 15, n ? 9 : 5, n ? 2 : 1, 0.08, n ? 8 : 4));
    case 'larch': return two((q, n) => conifer(q, [3], 17.5, 3.6, n ? 32 : 14, n ? 8 : 5, n ? 2 : 1, 0.12, n ? 8 : 4));
    case 'pine': return two((q, n) => crown(q, { H: 20, bare: 0.36, spread: 3.7, cells: [2], clumps: n ? 46 : 22, cards: n ? 7 : 5, leaf: n ? 1.65 : 2.4, trunk: 0.26, flat: 1.12, lean: 1.4, pine: true, seg: n ? 9 : 4 }));
    case 'birch': return two((q, n) => crown(q, { H: 13, bare: 0.24, spread: 2.2, cells: [4], clumps: n ? 34 : 17, cards: n ? 7 : 5, leaf: n ? 1.5 : 2.1, trunk: 0.13, flat: 1.1, lean: 1.6, seg: n ? 7 : 4 }), 2);
    case 'juniper': return two((q, n) => crown(q, { H: 4.6, bare: 0.12, spread: 1.7, cells: [6, 1], clumps: n ? 22 : 11, cards: n ? 6 : 4, leaf: n ? 1.0 : 1.5, trunk: 0.2, flat: 1.0, lean: 1.4, seg: n ? 7 : 4 }));
    case 'jungle': return two((q, n) => crown(q, { H: 19, bare: 0.36, spread: 6.4, cells: [5], clumps: n ? 48 : 24, cards: n ? 8 : 5, leaf: n ? 2.9 : 4.2, trunk: 0.45, flat: 0.95, lean: 3, seg: n ? 9 : 5, vines: n ? 3 : 5 }));
    case 'jungle2': return two((q, n) => crown(q, { H: 14, bare: 0.2, spread: 5.2, cells: [5, 6], clumps: n ? 44 : 22, cards: n ? 8 : 5, leaf: n ? 2.5 : 3.7, trunk: 0.38, flat: 1.05, lean: 4, seg: n ? 9 : 5, vines: n ? 4 : 7 }));
    case 'palm': return two((q, n) => palm(q, 11, 2.6, n ? 27 : 17, n ? 6 : 3, n ? 9 : 5), 1);
    case 'palm2': return two((q, n) => palm(q, 8, 4.2, n ? 25 : 16, n ? 6 : 3, n ? 9 : 5), 1);
  }
}
/** One geometry holding the near tree and, behind it, the plain one that only casts its shadow. */
export function withShadowShape(a: THREE.BufferGeometry, b: THREE.BufferGeometry): { geo: THREE.BufferGeometry; main: number; cast: number } {
  const g = new THREE.BufferGeometry(), n = a.attributes.position.count; for (const k in a.attributes) { const x = a.attributes[k] as THREE.BufferAttribute, y = b.attributes[k] as THREE.BufferAttribute, o = new Float32Array(x.array.length + y.array.length); o.set(x.array); o.set(y.array, x.array.length); g.setAttribute(k, new THREE.BufferAttribute(o, x.itemSize)); }
  const main = a.index!.count, cast = b.index!.count, ix = new Uint32Array(main + cast); ix.set(a.index!.array); for (let i = 0; i < cast; i++) ix[main + i] = b.index!.getX(i) + n; g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, main); return { geo: g, main, cast };
}
/** Split, weathered boulder about 1 m in radius. detail 5 near, 2 far. */
export function growRock(seed: number, detail: number): THREE.BufferGeometry {
  const g0 = new THREE.IcosahedronGeometry(1, detail === 5 ? 6 : 2), p0 = g0.attributes.position, r = mulberry32(seed * 131 + 5), cuts: THREE.Vector4[] = [];
  for (let i = 0; i < 13; i++) { const v = V(r() * 2 - 1, r() * 1.7 - 0.75, r() * 2 - 1).normalize(); cuts.push(new THREE.Vector4(v.x, v.y, v.z, 0.6 + r() * 0.3)); }
  const key = new Map<string, number>(), pos: number[] = [], ix: number[] = [], v = V();
  for (let i = 0; i < p0.count; i++) {
    v.fromBufferAttribute(p0 as THREE.BufferAttribute, i).normalize(); const id = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; let j = key.get(id);
    if (j === undefined) { let R = 1; for (const c of cuts) { const d = v.x * c.x + v.y * c.y + v.z * c.z; if (d > 0.05) { const e = c.w / d, k = 0.045; const h = Math.max(0, k - Math.abs(R - e)) / k; R = Math.min(R, e) - h * h * k * 0.25; } } R *= 1 + 0.06 * fbm(v.x * 2.2 + v.y * 1.7 + seed, v.z * 2.2 - v.y * 1.3, seed, 4) + 0.025 * noise(v.x * 7 + v.y * 5, v.z * 7 - v.y * 6, seed + 3); j = pos.length / 3; pos.push(v.x * R * 1.18, v.y * R * 0.86, v.z * R); key.set(id, j); }
    ix.push(j);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** A plant that lives under water, one metre high, about one wide. info: height 0..1, phase, shape, how far it swings. Real blades and twigs instead of pictures: nothing to cut out, so the bed behind them is never shaded twice. */
export function growWeed(kind: WeedKind): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], info: number[] = [], ix: number[] = [], r = (() => { let s = 77 + kind * 31; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const vert = (x: number, y: number, z: number, n: THREE.Vector3, ph: number, tone: number, loose: number) => { pos.push(x, y, z); nrm.push(n.x, n.y, n.z); info.push(y, ph, tone, loose); return pos.length / 3 - 1; };
  /** a flat blade along points, widest in its lower third */
  const blade = (at: (t: number) => [number, number, number], w: number, face: number, seg: number, ph: number, tone: number) => {
    const sx = Math.cos(face), sz = Math.sin(face), n = V(-sz * 0.45, 0.9, sx * 0.45).normalize(); let a = -1, b = -1;
    for (let i = 0; i <= seg; i++) { const t = i / seg, [x, y, z] = at(t), k = w * (t < 0.3 ? 0.7 + t : 1) * (i === seg ? 0 : 1 - 0.35 * t); if (i === seg) { const c = vert(x, y, z, n, ph, tone, t); ix.push(a, b, c); break; } const p = vert(x - sx * k, y, z - sz * k, n, ph, tone, t), q = vert(x + sx * k, y, z + sz * k, n, ph, tone, t); if (i) ix.push(a, b, p, b, q, p); a = p; b = q; }
  };
  if (kind === 0) for (let i = 0; i < 13; i++) { const a = r() * 6.283, R = 0.46 * Math.sqrt(r()), h = 0.55 + 0.45 * r(), lean = 0.12 + 0.3 * r(), x = Math.cos(a) * R, z = Math.sin(a) * R, c = Math.cos(a + r() - 0.5), s = Math.sin(a + r() - 0.5); blade((t) => [x + c * lean * t * t, h * t * (1 - 0.12 * t), z + s * lean * t * t], 0.028 + 0.016 * r(), a + 1.57 + (r() - 0.5), 3, a, r()); }
  if (kind === 1) for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), R = 0.2 + 0.18 * r(), h = i ? 0.6 + 0.35 * r() : 1, x = Math.cos(a) * R, z = Math.sin(a) * R, lx = (r() - 0.5) * 0.4, lz = (r() - 0.5) * 0.4, on = (t: number): [number, number, number] => [x + lx * t * t, h * t, z + lz * t * t]; blade(on, 0.016, a, 4, a, 0.1);
    for (let j = 1; j <= 11; j++) { const t = 0.08 + (0.9 * j) / 11, p = on(t), f = j * 2.4 + i, L = (0.34 - 0.16 * t) * (0.8 + 0.4 * r()), c = Math.cos(f), s = Math.sin(f), n = V(-c * 0.3, 0.95, -s * 0.3).normalize(), W = 0.021, o = pos.length / 3; // a slim leaf, a little lifted
      const tn = 0.35 + 0.4 * r(); vert(p[0], p[1], p[2], n, a, 0.35, t); for (const [q, w] of [[0.28, 0.85], [0.62, 1]]) for (const e of [-1, 1]) vert(p[0] + c * L * q + e * s * W * w, p[1] + 0.035 * Math.sin(q * 3.14), p[2] + s * L * q - e * c * W * w, n, a, tn, t); vert(p[0] + c * L, p[1] + 0.01, p[2] + s * L, n, a, tn + 0.2, t); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4); } }
  if (kind === 2) { // twigs with three sides, forking upward and outward in one fan, slightly bowed
    const twig = (x: number, y: number, z: number, a: number, len: number, w: number, deep: number) => {
      const b = a + (r() - 0.5) * 0.3, x1 = x + Math.sin(b) * len, y1 = y + Math.cos(b) * len, z1 = z + (r() - 0.5) * len * 0.7, o = pos.length / 3, w1 = deep ? w * 0.72 : w * 0.55;
      for (const [X, Y, Z, W] of [[x, y, z, w], [x1, y1, z1, w1]]) for (let k = 0; k < 3; k++) { const q = k * 2.094 + 0.5, nx = Math.cos(q) * Math.cos(b), ny = -Math.cos(q) * Math.sin(b), nz = Math.sin(q); vert(X + nx * W, Math.max(0, Y + ny * W), Z + nz * W, V(nx, ny + 0.35, nz).normalize(), 0, Math.min(1, Y), Y * 0.45); }
      for (let k = 0; k < 3; k++) { const e = (k + 1) % 3; ix.push(o + k, o + e, o + 3 + k, o + e, o + 3 + e, o + 3 + k); } ix.push(o + 3, o + 4, o + 5);
      if (deep) { const n = deep > 2 || r() < 0.35 ? 3 : 2; for (let k = 0; k < n; k++) twig(x1, y1, z1, b * 0.75 + (k - (n - 1) / 2) * (0.75 + 0.2 * r()), len * (0.74 + 0.14 * r()), w1, deep - 1); }
    };
    twig(0, 0, 0, 0, 0.2, 0.036, 4); let top = 0; for (let i = 1; i < pos.length; i += 3) top = Math.max(top, pos[i]); for (let i = 0; i < pos.length; i++) pos[i] /= top; for (let i = 0; i < info.length; i += 4) { info[i] /= top; info[i + 2] /= top; info[i + 3] /= top; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3)); g.setAttribute('info', new THREE.BufferAttribute(new Float32Array(info), 4)); g.setIndex(ix); return g;
}
/** Three crossed cards for grass, reeds and bushes, one metre high, 1.15 wide. */
export function growTuft(): THREE.BufferGeometry {
  const m = new Mesh(); for (let i = 0; i < 3; i++) { const a = i * 1.047, x = Math.cos(a) * 0.68, z = Math.sin(a) * 0.68, ox = -Math.sin(a) * 0.12, oz = Math.cos(a) * 0.12, s = m.p.length / 3; for (const [k, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) m.vert(V(x * k + ox * (1 + y), y, z * k + oz * (1 + y)), V(-Math.sin(a) * 0.35 * (y ? 1 : 0.4), 1, Math.cos(a) * 0.35 * (y ? 1 : 0.4)).normalize(), 0.012 + (k * 0.5 + 0.5) * 0.976, 1 - y * 0.99, 0.35 + 0.65 * y, a, 0, y); m.ix.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); }
  return m.geo();
}
