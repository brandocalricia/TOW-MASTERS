// Look in, finished rider out: one skinned body with its clothes and eyes, one hair mesh, one mesh of hard gear. Three draws.
import * as THREE from 'three/webgpu';
import type { RiderLook, SlotId, Worn } from '../../data/look.ts';
import { visibleOutfit } from '../../data/outfits.ts';
import { NBODY, loadBase, shapeBody, type Base, type Shaped } from './body.ts';
import { A, IRIS, TEETH, bakeAtlas, clothUV, type Atlas, type Stamp } from './atlas.ts';
import { rgb, shellsFor, type Shell } from './garments.ts';
import { buildHair, hairTexture } from './hair.ts';
import { bodyMaterial, gearMaterial, hairMaterial, makeUniforms, type RiderUniforms } from './materials.ts';
import { Mesher } from './mesher.ts';
import { loadPack } from './load.ts';
import { GEAR, type GearCtx } from './gear.ts';

/** Extra bones after the 68 body bones: two for swinging hair, three for tails and other dangling costume parts. */
export const EXTRA = ['hair1', 'hair2', 'dyn1', 'dyn2', 'dyn3'] as const;
export interface RiderParts { look: RiderLook; base: Base; shaped: Shaped; group: THREE.Group; body: THREE.SkinnedMesh; hair: THREE.SkinnedMesh; gear: THREE.SkinnedMesh | null; skeleton: THREE.Skeleton; bones: THREE.Bone[]; rest: Float32Array; parent: Int16Array; boneId: Record<string, number>; atlas: Atlas; uni: RiderUniforms; tris: number; ms: number; headgear: boolean; dispose(): void }
export interface BuildOptions { /** 0 = full detail, 1 = distant or background rider */ lod?: 0 | 1; reuse?: RiderParts | null; hash?: boolean; rawHair?: string; /** only the shape changed: keep the baked textures */ keepAtlas?: boolean }

export async function buildRider(look: RiderLook, opt: BuildOptions = {}): Promise<RiderParts> {
  const base = await loadBase(), [teeth, lash, hairTex] = await Promise.all([loadPack('teeth'), loadPack('lashes'), hairTexture()]), t0 = performance.now(), s = shapeBody(base, look), worn = visibleOutfit(look), order: SlotId[] = ['suit', 'bottom', 'top', 'full', 'gloves', 'feet', 'vest'];
  const nb = base.bones.length, id: Record<string, number> = { ...base.boneId }; EXTRA.forEach((n, i) => (id[n] = nb + i));
  const shells: Shell[] = [], items: Worn[] = []; for (const k of order) { const w = worn[k]; if (w) { items.push(w); shells.push(...shellsFor(w)); } } for (const k of ['head', 'eyes', 'neck'] as SlotId[]) if (worn[k]) items.push(worn[k]!);
  const m = new Mesher(base), hidden = new Uint8Array(base.nv), stamps: Stamp[] = [], gm = new Mesher(base), mr: number[] = [];
  const ctx: GearCtx = { base, s, m: gm, body: m, mr, id, hidden, stamps, look, hat: null, hideHair: false, dyn: null };
  for (const w of items) await GEAR[w.id]?.(ctx, w.c.map((c) => rgb(c).map((x) => Math.pow(x, 2.2)) as [number, number, number]), w);
  skinAndShells(base, s, m, shells, hidden, opt.lod ?? 0, ctx);
  eyes(base, s, m, id); part(m, teeth, (u, v) => [(TEETH.x + u * TEETH.w) / A, (TEETH.y + v * TEETH.h) / A], id.head);
  const pos = m.positions(s); relax(m, pos, s);
  const geo = m.geometry(s, pos), atlas = opt.keepAtlas && opt.reuse ? opt.reuse.atlas : await bakeAtlas(base, look, shells, stamps, opt.reuse?.atlas);
  const hm = new Mesher(base); if (!ctx.hideHair) buildHair(base, hm, look, id.head, id.hair1, id.hair2, ctx.hat, lash, opt.lod ? 0.45 : 1); else buildHair(base, hm, { ...look, hair: { ...look.hair, id: 'shaved' }, beard: { ...look.beard, id: ctx.hideHair === 'all' ? 'none' : look.beard.id } }, id.head, id.hair1, id.hair2, null, lash, 1);
  const hgeo = hm.geometry(s), ggeo = gm.n ? gm.geometry(s) : null; if (ggeo) ggeo.setAttribute('mr', new THREE.BufferAttribute(new Float32Array(mr), 4));

  // skeleton: every rest rotation is the identity, so bones are just positions
  const N = nb + EXTRA.length, rest = new Float32Array(N * 3), parent = new Int16Array(N); rest.set(s.heads); base.bones.forEach((b, i) => (parent[i] = b.p)); parent[nb] = id.head; parent[nb + 1] = nb; parent[nb + 2] = id.root; parent[nb + 3] = nb + 2; parent[nb + 4] = nb + 3;
  const hd = [s.heads[id.head * 3], s.heads[id.head * 3 + 1], s.heads[id.head * 3 + 2]], tie: Record<string, [number, number]> = { ponytail: [0.075, 0.115], highpony: [0.14, 0.1] }, hp = tie[look.hair.id] ?? [0.01, 0.05]; rest.set([hd[0], hd[1] + hp[0], hd[2] + hp[1]], nb * 3); rest.set([hd[0], hd[1] + hp[0] - 0.12, hd[2] + hp[1] + 0.03], (nb + 1) * 3);
  const dy = ctx.dyn ?? [[0, 1, 0.1], [0, 0.95, 0.3], [0, 0.9, 0.5]]; dy.forEach((p, i) => rest.set(p, (nb + 2 + i) * 3));
  const bones = Array.from({ length: N }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }), inv = bones.map((_, i) => new THREE.Matrix4().makeTranslation(-rest[i * 3], -rest[i * 3 + 1], -rest[i * 3 + 2])); bones.forEach((b, i) => b.matrixWorld.makeTranslation(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]));
  const skeleton = new THREE.Skeleton(bones, inv), uni = opt.reuse?.uni ?? makeUniforms(), I = new THREE.Matrix4(), group = new THREE.Group();
  const mk = (g: THREE.BufferGeometry, mat: THREE.Material) => { const o = new THREE.SkinnedMesh(g, mat); o.bindMode = 'detached'; o.bind(skeleton, I); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; group.add(o); return o; };
  const keep = opt.reuse, bodyM = mk(geo, keep && keep.atlas === atlas || keep?.atlas.col === atlas.col ? (keep!.body.material as THREE.Material) : bodyMaterial(atlas, uni)), hairM = mk(hgeo, keep ? (keep.hair.material as THREE.Material) : hairMaterial(hairTex, uni, !!opt.hash)), gearM = ggeo ? mk(ggeo, keep?.gear ? (keep.gear.material as THREE.Material) : gearMaterial(uni)) : null;
  const tris = (geo.index!.count + hgeo.index!.count + (ggeo?.index!.count ?? 0)) / 3;
  return { look, base, shaped: s, group, body: bodyM, hair: hairM, gear: gearM, skeleton, bones, rest, parent, boneId: id, atlas, uni, tris, ms: performance.now() - t0, headgear: !!ctx.hat, dispose() { geo.dispose(); hgeo.dispose(); ggeo?.dispose(); skeleton.dispose(); group.removeFromParent(); } };
}

type Key = number;
/** Skin with the covered parts removed, then every garment cut out of the body surface along its own edge line. */
function skinAndShells(b: Base, s: Shaped, m: Mesher, shells: Shell[], hidden: Uint8Array, lod: number, ctx: GearCtx) {
  void s; const { rv, uv, v, armT } = b, ix = lod ? b.idx1 : b.idx0, nv = b.nv, F = shells.map((sh) => { const f = new Float32Array(nv); for (let i = 0; i < NBODY; i++) f[i] = sh.field(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], armT[i]); return f; });
  const map = new Int32Array(rv.length).fill(-1), weld = new Map<number, number>(), vert = (i: number) => { if (map[i] >= 0) return map[i]; const q = rv[i]; const k = m.add(q, q, q, 1, 0, 0, uv[i * 2], uv[i * 2 + 1], 0, 0, 0, 0, 0, -1, 1, weld.get(q) ?? -1); if (!weld.has(q)) weld.set(q, k); return (map[i] = k); };
  for (let t = 0; t < ix.length; t += 3) {
    const a = rv[ix[t]], c = rv[ix[t + 1]], d = rv[ix[t + 2]]; if (hidden[a] && hidden[c] && hidden[d]) continue;
    if (shells.some((sh, k) => { const h = sh.hide ?? 0.12; return F[k][a] > h && F[k][c] > h && F[k][d] > h; })) continue; m.tri(vert(ix[t]), vert(ix[t + 1]), vert(ix[t + 2]));
  }
  shells.forEach((sh, k) => {
    const f = F[k], verts = new Map<Key, number>(), welds = new Map<number, number>(), rim: [number, number][] = [], start = m.n, R = rv.length, offAt = (x: number, y: number, z: number, arm: number, fv: number) => (typeof sh.off === 'number' ? sh.off : sh.off(x, y, z, arm, fv));
    const plain = (i: number) => { let q = verts.get(i); if (q !== undefined) return q; const bi = rv[i], [u, w] = clothUV(uv[i * 2], uv[i * 2 + 1], sh.layer ?? 0); q = m.add(bi, bi, bi, 1, 0, 0, u, w, offAt(v[bi * 3], v[bi * 3 + 1], v[bi * 3 + 2], armT[bi], f[bi]), 0, 0, 0, 0, -1, 0, welds.get(bi) ?? -1); if (!welds.has(bi)) welds.set(bi, q); verts.set(i, q); return q; };
    const cutV = (i: number, j: number) => { if (i > j) [i, j] = [j, i]; const key = R + i * R + j; let q = verts.get(key); if (q !== undefined) return q; const a = rv[i], c = rv[j], t = f[a] / (f[a] - f[c]), L = (n: number) => uv[i * 2 + n] + (uv[j * 2 + n] - uv[i * 2 + n]) * t, [u, w] = clothUV(L(0), L(1), sh.layer ?? 0), P = (n: number) => v[a * 3 + n] + (v[c * 3 + n] - v[a * 3 + n]) * t, wk = -(Math.min(a, c) * nv + Math.max(a, c)) - 1; q = m.add(a, c, c, 1 - t, t, 0, u, w, offAt(P(0), P(1), P(2), armT[a] + (armT[c] - armT[a]) * t, 0), 0, 0, 0, 0, -1, 0, welds.get(wk) ?? -1); if (!welds.has(wk)) welds.set(wk, q); verts.set(key, q); return q; };
    for (let t = 0; t < ix.length; t += 3) {
      const I = [ix[t], ix[t + 1], ix[t + 2]], g = I.map((i) => f[rv[i]]), inN = g.filter((x) => x > 0).length; if (!inN) continue; if (I.some((i) => rv[i] >= NBODY)) continue;
      if (inN === 3) { m.tri(plain(I[0]), plain(I[1]), plain(I[2])); continue; }
      const o = inN === 1 ? g.findIndex((x) => x > 0) : g.findIndex((x) => x <= 0), A0 = I[o], B0 = I[(o + 1) % 3], C0 = I[(o + 2) % 3], p = cutV(A0, B0), q = cutV(A0, C0);
      if (inN === 1) { m.tri(plain(A0), p, q); rim.push([p, q]); } else { const bb = plain(B0), cc = plain(C0); m.tri(p, bb, cc); m.tri(p, cc, q); rim.push([q, p]); }
    }
    const inner = new Map<number, number>(), th = sh.rim ?? 0.003, inn = (i: number) => { let q = inner.get(m.weld[i]); if (q === undefined) { const j = i * 3; q = m.add(m.b[j], m.b[j + 1], m.b[j + 2], m.w[j], m.w[j + 1], m.w[j + 2], m.uv[i * 2], m.uv[i * 2 + 1], -0.0005, 0, 0, 0, 0, -1, 0); inner.set(m.weld[i], q); RIM.set(q, [i, th]); } return q; };
    const end = m.n, copy = new Map<number, number>(), dup = (i: number) => { let q = copy.get(m.weld[i]); if (q === undefined) { const j = i * 3; q = m.add(m.b[j], m.b[j + 1], m.b[j + 2], m.w[j], m.w[j + 1], m.w[j + 2], m.uv[i * 2], m.uv[i * 2 + 1], m.off[i], 0, 0, 0, 0, -1, 0); copy.set(m.weld[i], q); RIM.set(q, [i, 0]); } return q; };
    for (const [p, q] of rim) { const a = dup(p), c = dup(q), d = inn(p), e = inn(q); m.tri(a, e, c); m.tri(a, d, e); }
    SMOOTH.push({ start, end, it: sh.smooth, min: Math.min(0.0022, typeof sh.off === 'number' ? sh.off * 0.6 : 0.004) });
  });
  void ctx;
}
const RIM = new Map<number, [number, number]>(), SMOOTH: { start: number; end: number; it: number; min: number }[] = [];
/** Cloth does not follow every muscle: smooth each garment, then keep it outside the skin. */
function relax(m: Mesher, pos: Float32Array, s: Shaped) {
  for (const { start, end, it, min } of SMOOTH) {
    if (!it) continue; const nb = new Map<number, Set<number>>(), { idx, weld } = m, link = (a: number, b: number) => { let q = nb.get(a); if (!q) nb.set(a, (q = new Set())); q.add(b); };
    for (let t = 0; t < idx.length; t += 3) { if (idx[t] < start || idx[t] >= end) continue; const a = weld[idx[t]], b = weld[idx[t + 1]], c = weld[idx[t + 2]]; link(a, b); link(b, a); link(b, c); link(c, b); link(a, c); link(c, a); }
    const ids = [...nb.keys()], lists = ids.map((i) => [...nb.get(i)!]), next = new Float32Array(ids.length * 3), edge = new Uint8Array(ids.length); ids.forEach((i, k) => { if (m.b[i * 3] !== m.b[i * 3 + 1]) edge[k] = 1; });
    for (let n = 0; n < it; n++) {
      ids.forEach((i, k) => { let x = 0, y = 0, z = 0, c = 0; for (const j of lists[k]) { if (edge[k] && m.b[j * 3] === m.b[j * 3 + 1]) continue; x += pos[j * 3]; y += pos[j * 3 + 1]; z += pos[j * 3 + 2]; c++; } if (c < 2) { x = pos[i * 3]; y = pos[i * 3 + 1]; z = pos[i * 3 + 2]; c = 1; } next[k * 3] = x / c; next[k * 3 + 1] = y / c; next[k * 3 + 2] = z / c; });
      ids.forEach((i, k) => {
        const j = i * 3; let d = 0, nx = 0, ny = 0, nz = 0, bx = 0, by = 0, bz = 0; for (let t = 0; t < 3; t++) { const w = m.w[j + t]; if (!w) continue; const q = m.b[j + t] * 3; nx += s.n[q] * w; ny += s.n[q + 1] * w; nz += s.n[q + 2] * w; bx += s.p[q] * w; by += s.p[q + 1] * w; bz += s.p[q + 2] * w; }
        for (let a = 0; a < 3; a++) pos[j + a] += (next[k * 3 + a] - pos[j + a]) * 0.6; d = (pos[j] - bx) * nx + (pos[j + 1] - by) * ny + (pos[j + 2] - bz) * nz; const want = Math.max(min, m.off[i] * 0.5); if (d < want) { const q = want - d; pos[j] += nx * q; pos[j + 1] += ny * q; pos[j + 2] += nz * q; }
      });
    }
    for (let i = start; i < end; i++) { const w = weld[i]; if (w !== i) { pos[i * 3] = pos[w * 3]; pos[i * 3 + 1] = pos[w * 3 + 1]; pos[i * 3 + 2] = pos[w * 3 + 2]; } }
  }
  for (const [q, [i, th]] of RIM) for (let a = 0; a < 3; a++) { const src = m.weld[i] * 3 + a; if (!th) pos[q * 3 + a] = pos[src]; else { const d = m.b[i * 3] * 3 + a, e = m.b[i * 3 + 1] * 3 + a, w = m.w[i * 3], skin = s.p[d] * w + s.p[e] * (1 - w), v = pos[src]; pos[q * 3 + a] = v + (skin - v) * 0.8; } }
  RIM.clear(); SMOOTH.length = 0;
}
/** Eyeballs with a real corneal bulge, turned by their own bones. */
function eyes(b: Base, s: Shaped, m: Mesher, id: Record<string, number>) {
  for (const k of ['l', 'r'] as const) {
    const bone = id[k === 'l' ? 'eye.L' : 'eye.R'], c = [s.heads[bone * 3], s.heads[bone * 3 + 1], s.heads[bone * 3 + 2]], ids = b.eyes[k]; let R = 0; for (const i of ids) R += Math.hypot(s.p[i * 3] - c[0], s.p[i * 3 + 1] - c[1], s.p[i * 3 + 2] - c[2]); R = (R / ids.length) * 1.0;
    const a = ids[0], base = m.n, NR = 13, NS = 24; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NS; j++) { const t = (i / NR) ** 1.25 * 2.2, ph = (j / NS) * Math.PI * 2, bulge = 1 + 0.075 * Math.max(0, 1 - (t / 0.56) ** 2), st = Math.sin(t) * R * bulge, x = Math.cos(ph) * st, y = Math.sin(ph) * st, z = -Math.cos(t) * R * bulge, d = Math.min(1, (t / Math.PI) ** 0.6); m.add(a, a, a, 1, 0, 0, (IRIS.x + (0.5 + 0.5 * d * Math.cos(ph)) * IRIS.w) / A, (IRIS.y + (0.5 + 0.5 * d * Math.sin(ph)) * IRIS.h) / A, 0, c[0] + x - s.p[a * 3], c[1] + y - s.p[a * 3 + 1], c[2] + z - s.p[a * 3 + 2], 0, bone, 0, -1, 0); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const p = base + i * (NS + 1) + j, q = p + NS + 1; m.tri(p, p + 1, q); m.tri(p + 1, q + 1, q); }
  }
}
/** Adds a MakeHuman piece (already bound to the base mesh). */
export function part(m: Mesher, k: any, uv: (u: number, v: number) => [number, number], bone = -1, push = 0) {
  const base = m.n, n = k.b.length / 3; for (let i = 0; i < n; i++) { const [u, v] = uv(k.uv[i * 2], k.uv[i * 2 + 1]); m.add(k.b[i * 3], k.b[i * 3 + 1], k.b[i * 3 + 2], k.w[i * 3], k.w[i * 3 + 1], k.w[i * 3 + 2], u, v, push, -k.o[i * 3] * 0.1, k.o[i * 3 + 1] * 0.1, -k.o[i * 3 + 2] * 0.1, 0, bone); }
  for (let i = 0; i < k.idx.length; i++) m.idx.push(base + k.idx[i]);
}
