// The body: base mesh + shape targets -> vertex positions, joints and expression offsets for one look.
// "Canonical" space is the untouched base mesh in decimetres (+z front, +x the rider's left); garments, paint and hair are defined there.
// "Rider" space is metres, y up from the sole, front = -z, left = -x.
import { FACE, FACE_GROUPS, SHAPE_IDS, type RiderLook } from '../../data/look.ts';
import { loadPack, type Pack } from './load.ts';

export const NBODY = 13380;
export const EXPR = ['blink', 'effort', 'joy', 'panic', 'smile'] as const;
export interface BoneDef { n: string; p: number; h: number[]; t: number[] }
export interface Base {
  v: Float32Array; nv: number; bones: BoneDef[]; boneId: Record<string, number>; skinI: Uint8Array; skinW: Uint8Array;
  rv: Uint16Array; uv: Float32Array; idxFull: Uint32Array; idx0: Uint32Array; idx1: Uint32Array; targets: Record<string, [number, number]>; ti: Uint16Array; td: Int16Array; nT: number;
  eyes: { l: number[]; r: number[] }; tights: Uint16Array;
  /** Arm position per vertex: 0 shoulder, 1 elbow, 2 wrist, 3 finger tip. Negative on the trunk, crossing 0 smoothly. */
  armT: Float32Array; normal: Float32Array; /** how open each vertex is to the light, 0..255 */ ao: Uint8Array; /** chest points and their neighbours, smoothed under clothes */ chest: [number, number[]][];
}
let basePromise: Promise<Base> | null = null;
export const loadBase = (): Promise<Base> => (basePromise ??= loadPack('base').then(prepare));

function prepare(k: Pack): Base {
  const v: Float32Array = k.v, nv = v.length / 3, bones: BoneDef[] = k.bones, boneId: Record<string, number> = {}; bones.forEach((b, i) => (boneId[b.n] = i));
  const joint = (n: string, w: 'h' | 't' = 'h') => mean(v, bones[boneId[n]][w]), armT = new Float32Array(nv).fill(-0.3);
  for (const s of ['.L', '.R']) {
    const a = joint('upperarm01' + s), b = joint('lowerarm01' + s), c = joint('wrist' + s), d = joint('finger3-3' + s, 't'), lo = boneId['upperarm01' + s], hi = boneId['finger5-3' + s];
    const pr = (p: number[], q: number[], i: number) => { const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = e[0] ** 2 + e[1] ** 2 + e[2] ** 2; return ((v[i * 3] - p[0]) * e[0] + (v[i * 3 + 1] - p[1]) * e[1] + (v[i * 3 + 2] - p[2]) * e[2]) / l; };
    for (let i = 0; i < nv; i++) {
      let w = 0; for (let q = 0; q < 4; q++) { const bi = k.skinI[i * 4 + q]; if (bi >= lo && bi <= hi) w += k.skinW[i * 4 + q]; }
      const helper = i > 15327 && i < 18002 && Math.abs(v[i * 3]) > 1.75 && v[i * 3 + 1] > 1 && Math.sign(v[i * 3]) === (s === '.L' ? 1 : -1); if (!w && !helper) continue; w = helper ? 1 : w / 255; if (w < 0.5) { armT[i] = Math.max(armT[i], (w - 0.5) * 0.6); continue; } // smooth border between trunk and arm
      let t = pr(a, b, i); if (t > 1) t = 1 + Math.max(0, pr(b, c, i)); if (t > 2) t = 2 + Math.max(0, pr(c, d, i)); armT[i] = Math.max((w - 0.5) * 0.12, t);
    }
  }
  // The parameter is measured bone by bone, so it has small steps where bones meet; garment lines need it smooth.
  const nbr: number[][] = Array.from({ length: NBODY }, () => []); for (let t = 0; t < k.idxFull.length; t += 3) for (let e = 0; e < 3; e++) { const a = k.rv[k.idxFull[t + e]], b = k.rv[k.idxFull[t + ((e + 1) % 3)]]; if (a < NBODY && b < NBODY) { nbr[a].push(b); nbr[b].push(a); } }
  for (let it = 0; it < 6; it++) { const s = armT.slice(0, NBODY); for (let i = 0; i < NBODY; i++) { if (s[i] > 1.9 || !nbr[i].length) continue; let x = 0; for (const j of nbr[i]) x += s[j]; armT[i] = s[i] * 0.4 + (x / nbr[i].length) * 0.6; } }
  const o: Base = { v, nv, bones, boneId, skinI: k.skinI, skinW: k.skinW, rv: k.rv, uv: k.uv, idxFull: k.idxFull, idx0: k.idx0, idx1: k.idx1, targets: k.targets, ti: k.ti, td: k.td, nT: k.ti.length, eyes: k.eyes, tights: k.tights, armT, ao: k.ao, chest: nbr.map((l, i) => [i, l] as [number, number[]]).filter(([i]) => { const x = Math.abs(v[i * 3]), y = v[i * 3 + 1]; return v[i * 3 + 2] > 0.7 && (Math.hypot(x - 0.8, y - 3.79) < 0.66 || Math.hypot(x, y - 1.95) < 0.6); }), normal: new Float32Array(0) };
  o.normal = vertexNormals(o, v); return o;
}
export function mean(v: Float32Array, ids: ArrayLike<number>): [number, number, number] { let x = 0, y = 0, z = 0; for (let i = 0; i < ids.length; i++) { const a = ids[i] * 3; x += v[a]; y += v[a + 1]; z += v[a + 2]; } const n = ids.length; return [x / n, y / n, z / n]; }
/** Smooth normals of the full body surface, one per base vertex (helpers keep 0). */
export function vertexNormals(b: Base, p: Float32Array): Float32Array {
  const n = new Float32Array(b.nv * 3), { idxFull: ix, rv } = b;
  for (let i = 0; i < ix.length; i += 3) addFace(n, p, rv[ix[i]], rv[ix[i + 1]], rv[ix[i + 2]]);
  const t = b.tights; for (let i = 0; i < t.length; i += 3) addFace(n, p, t[i], t[i + 1], t[i + 2]);
  return normalizeAll(n);
}
export function addFace(n: Float32Array, p: Float32Array, a: number, b: number, c: number) {
  a *= 3; b *= 3; c *= 3; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
}
export function normalizeAll(n: Float32Array) { for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n; }

export interface Shaped {
  /** rider space, metres, one per base vertex */
  p: Float32Array; n: Float32Array;
  /** joint heads and tails, rider space */
  heads: Float32Array; tails: Float32Array;
  /** expression offsets, rider space, one array per entry of EXPR */
  expr: Float32Array[]; height: number;
  /** size of this head against the base mesh, for things worn on it */
  head: [number, number, number];
}
/** Slider values -> weights for every shape target. */
export function targetWeights(l: RiderLook): Map<string, number> {
  const w = new Map<string, number>(), add = (k: string, x: number) => { if (Math.abs(x) > 1e-3) w.set(k, (w.get(k) ?? 0) + x); };
  const g = l.body.gender, a = l.body.age * 0.9, m = l.body.muscle, t = 0.06 + l.body.weight * 0.9, h = (l.body.height - 0.5) * 2;
  const tri = (x: number) => [['min', Math.max(0, 1 - 2 * x)], ['max', Math.max(0, 2 * x - 1)], ['average', 1 - Math.abs(2 * x - 1)]] as [string, number][], sum = l.base[0] + l.base[1] + l.base[2] || 1, races: [string, number][] = [['african', l.base[0] / sum], ['asian', l.base[1] / sum], ['caucasian', l.base[2] / sum]];
  for (const [G, gw] of [['female', 1 - g], ['male', g]] as [string, number][]) {
    if (gw < 1e-3) continue;
    const big = Math.max(0, l.body.weight - 0.7) * 1.7, wt = tri(t); wt[1][1] += big; wt[2][1] -= big; // the heaviest go past the scanned range
    for (const [W, ww] of wt) {
      for (const [M, mw] of tri(m)) { add(`u_${G}_young_${M}_${W}`, gw * ww * mw * (1 - a + a * 0.6)); add(`u_${G}_young_average_${W}`, -gw * ww * mw * a * 0.6); }
      add(`u_${G}_old_average_${W}`, gw * ww * a);
    }
    for (const [R, rw] of races) { add(`r_${R}_${G}_young`, gw * rw * (1 - a)); add(`r_${R}_${G}_old`, gw * rw * a); }
    add(`h_${G}_${h < 0 ? 'min' : 'max'}`, gw * Math.abs(h) * (h < 0 ? 0.5 : 0.42)); add(`p_${G}`, gw * 0.55);
  }
  const c = l.shape.chest ?? 0; add(c < 0 ? 'cup_min' : 'cup_max', (1 - g) * Math.abs(c) * 0.75); add(c < 0 ? '-pecs' : '+pecs', g * Math.abs(c) * 0.8);
  const slide = (o: Record<string, number>, k: number) => { for (const [id, x] of Object.entries(o)) if (id !== 'chest') add((x < 0 ? '-' : '+') + id, Math.abs(Math.max(-1, Math.min(1, x))) * k); };
  add('x_relax', 1); // One slider may go all the way; many extremes in the same part of the face share the room, so any mix is still a person.
  const share = (o: Record<string, number>, ids: string[], room: number) => { let n = 0; for (const id of ids) n += (o[id] ?? 0) ** 2; const k = room / Math.max(room, Math.sqrt(n)), q: Record<string, number> = {}; for (const id of ids) if (o[id]) q[id] = o[id] * k; return q; };
  slide(share(l.shape, SHAPE_IDS, 1.7), 0.8); for (const g of FACE_GROUPS) slide(share(l.face, FACE[g].map((x) => x.id), g === 'Head' ? 0.95 : 1.15), 0.8); return w;
}
/** Under clothes the chest and the navel become a taut, even surface, so whatever lies on top is smooth. */
function underCloth(b: Base, p: Float32Array, belly: boolean) {
  const V = b.v, chest = belly ? b.chest : b.chest.filter(([i]) => V[i * 3 + 1] > 2.7), core = chest.filter(([i]) => Math.hypot(Math.abs(V[i * 3]) - 0.8, V[i * 3 + 1] - 3.79) < 0.62 || Math.hypot(V[i * 3], V[i * 3 + 1] - 1.95) < 0.42), dx = (i: number) => p[i * 3] + V[i * 3] * 0.1, dy = (i: number) => p[i * 3 + 1] - V[i * 3 + 1] * 0.1;
  for (let n = 0; n < 90; n++) for (const [i, l] of core) { let x = 0, y = 0; for (const j of l) { x += dx(j); y += dy(j); } p[i * 3] += (x / l.length - dx(i)) * 1.6; p[i * 3 + 1] += (y / l.length - dy(i)) * 1.6; }
  const near = new Map(chest.map(([i, l]) => { const w = l.map((j) => 1 / (Math.hypot(p[j * 3] - p[i * 3], p[j * 3 + 1] - p[i * 3 + 1]) + 0.0015)), t = w.reduce((q, x) => q + x, 0); return [i, w.map((x) => x / t)] as const; })), flat = (list: Base['chest'], rounds: number, k: number) => { for (let n = 0; n < rounds; n++) for (const [i, l] of list) { const w = near.get(i)!; let z = 0; for (let q = 0; q < l.length; q++) z += p[l[q] * 3 + 2] * w[q]; p[i * 3 + 2] += (z - p[i * 3 + 2]) * k; } };
  flat(core, 90, 1.6); flat(chest, 26, 0.7);
}
export function shapeBody(b: Base, l: RiderLook): Shaped {
  const { nv, ti, td, nT } = b, raw = b.v.slice(), run = (k: string, w: number, out: Float32Array, s = 1) => { const t = b.targets[k]; if (!t) return; let i = 0; const f = w * 0.001; for (let q = t[0], e = t[0] + t[1]; q < e; q++) { i += ti[q]; const o = i * 3; out[o] += td[q] * f * s; out[o + 1] += td[nT + q] * f; out[o + 2] += td[nT * 2 + q] * f * s; } };
  for (const [k, w] of targetWeights(l)) run(k, w, raw);
  let lo = 1e9, hi = -1e9; for (let i = 0; i < NBODY; i++) { const y = raw[i * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
  const p = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { p[i * 3] = -raw[i * 3] * 0.1; p[i * 3 + 1] = (raw[i * 3 + 1] - lo) * 0.1; p[i * 3 + 2] = -raw[i * 3 + 2] * 0.1; }
  const o = l.outfit, bare = !o.suit && !o.vest && !o.full && (!o.top || o.top.id === 'bikinitop' || o.top.id === 'croptop'); if (!bare || o.top || l.body.gender < 0.5) underCloth(b, p, !bare); // a bare belly keeps its navel
  const heads = new Float32Array(b.bones.length * 3), tails = heads.slice(); b.bones.forEach((q, i) => { heads.set(mean(p, q.h), i * 3); tails.set(mean(p, q.t), i * 3); });
  // eyes turn about the middle of the eyeball
  for (const s of ['l', 'r'] as const) { const c = mean(p, b.eyes[s]); heads.set(c, b.boneId[s === 'l' ? 'eye.L' : 'eye.R'] * 3); }
  const expr = EXPR.map((e) => { const o = new Float32Array(nv * 3); run('x_' + e, 1, o, -1); for (let i = 0; i < o.length; i++) o[i] *= 0.1; return o; });
  const d = (i: number, j: number, k: number) => Math.abs(p[i * 3 + k] - p[j * 3 + k]) / Math.max(1e-4, Math.abs(b.v[i * 3 + k] - b.v[j * 3 + k])) * 10;
  const ext = extremes(b); return { p, n: vertexNormals(b, p), heads, tails, expr, height: (hi - lo) * 0.1, head: [d(ext[0], ext[1], 0), d(ext[2], ext[3], 1), d(ext[4], ext[5], 2)] };
}
let ex: number[] | null = null;
/** Skull vertices that measure head width, height and depth. */
function extremes(b: Base): number[] {
  if (ex) return ex; const best = [-1, -1, -1, -1, -1, -1], q = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < NBODY; i++) { const x = b.v[i * 3], y = b.v[i * 3 + 1], z = b.v[i * 3 + 2]; if (y < 7.4) continue; const t = [x, x, y, y, z, z]; for (let k = 0; k < 6; k++) if (k % 2 ? t[k] > q[k] : t[k] < q[k]) { q[k] = t[k]; best[k] = i; } }
  return (ex = best);
}
