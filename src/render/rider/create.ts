// Look in, finished rider out: one skinned body with its clothes and eyes, one hair mesh, one mesh of hard gear. Three draws.
import * as THREE from 'three/webgpu';
import type { RiderLook, SlotId, Worn } from '../../data/look.ts';
import { visibleOutfit } from '../../data/outfits.ts';
import { NBODY, loadBase, shapeBody, type Base, type Shaped } from './body.ts';
import { A, IRIS, TEETH, bakeAtlas, paintKey, clothUV, plainUV, type Atlas, type Stamp } from './atlas.ts';
import { shellsFor } from './cloth.ts';
import type { Shell } from './garments.ts';
import { bodyFur, buildHair, hairTexture, pressHair } from './hair.ts';
import { bodyMaterial, gearMaterial, hairMaterial, makeUniforms, type RiderUniforms } from './materials.ts';
import { Mesher } from './mesher.ts';
import { loadPack } from './load.ts';
import { put, type GearCtx } from './gear.ts';
import './costumes.ts';
import './shopgear.ts';

/** Extra bones after the 68 body bones: two for swinging hair, three for tails, three for capes. */
export const EXTRA = ['hair1', 'hair2', 'dyn1', 'dyn2', 'dyn3', 'cape1', 'cape2', 'cape3'] as const;
export interface RiderParts { look: RiderLook; base: Base; shaped: Shaped; group: THREE.Group; body: THREE.SkinnedMesh; hair: THREE.SkinnedMesh; gear: THREE.SkinnedMesh | null; skeleton: THREE.Skeleton; bones: THREE.Bone[]; rest: Float32Array; parent: Int16Array; boneId: Record<string, number>; atlas: Atlas; uni: RiderUniforms; tris: number; ms: number; headgear: boolean; /** gear may fly off in a wipeout */ loose: boolean; /** which spare bones hold something */ swings: { tail: boolean; cape: boolean }; /** kept so sliders only move vertices */ cache: { m: Mesher; gm: Mesher; hm: Mesher; mr: number[]; ctx: GearCtx; n0: number; i0: number; wear: string; head: string; skin: string }; dispose(): void }
export interface BuildOptions { /** 0 = full detail, 1 = distant or background rider */ lod?: 0 | 1; /** in a run: leaves out what a camera some metres away cannot show */ run?: boolean; reuse?: RiderParts | null; hash?: boolean; rawHair?: string; /** only the shape changed: keep the baked textures */ keepAtlas?: boolean }

export async function buildRider(look: RiderLook, opt: BuildOptions = {}): Promise<RiderParts> {
  const base = await loadBase(), [teeth, lash, hairTex] = await Promise.all([loadPack('teeth'), loadPack('lashes'), hairTexture()]), t0 = performance.now(), s = shapeBody(base, look), worn = visibleOutfit(look), order: SlotId[] = ['suit', 'bottom', 'top', 'full', 'gloves', 'feet', 'vest'], trunk: Shell[] = [];
  const nb = base.bones.length, id: Record<string, number> = { ...base.boneId }; EXTRA.forEach((n, i) => (id[n] = nb + i));
  const wear = JSON.stringify(worn), head = JSON.stringify([look.hair, look.beard]), prev = opt.reuse?.cache, old = prev && prev.wear === wear && !opt.lod ? prev : undefined; // same clothes: only move what is already there
  const shells: Shell[] = [], slots: SlotId[] = [], items: Worn[] = []; for (const k of order) { const w = worn[k]; if (w) { items.push(w); for (const q of shellsFor(w)) { shells.push(q); slots.push(k); if (k !== 'gloves' && k !== 'feet') trunk.push(q); } } } for (const k of ['head', 'back', 'eyes', 'neck'] as SlotId[]) if (worn[k]) items.push(worn[k]!);
  const m = old?.m ?? new Mesher(base), hidden = new Uint8Array(base.nv), costume = !!worn.full || !!old?.gm.bone.some((q) => q !== id.head) /* sits on the exact trunk */, stamps: Stamp[] = old && !costume ? old.ctx.stamps : []; const gm = old && !costume ? old.gm : new Mesher(base), mr: number[] = old && !costume ? old.mr : [];
  const ctx: GearCtx = old && !costume ? old.ctx : { base, s, m: gm, body: m, mr, id, hidden, stamps, look, hat: null, hideHair: false, dyn: null, worn, lift: (x, y, z) => { let h = 0; for (const q of trunk) { const f = q.field(x, y, z, -1); if (f > 0) h = Math.max(h + 0.004, typeof q.off === 'number' ? q.off : q.off(x, y, z, -1, f)); } return h * 10; } };
  if (old && costume) ctx.body = new Mesher(base); // tails hang from the exact hips, so costume parts are drawn again
  if (!old || costume) for (const w of [...items].sort((a, b) => +(b === worn.head) - +(a === worn.head))) await put(ctx, w); /* hoods first: collars and chains go around them */
  const skin = paintKey(ctx.look) + wear, same = !!opt.reuse && prev!.skin === skin, atlasP = same ? Promise.resolve(opt.reuse!.atlas) : bakeAtlas(base, ctx.look, order.filter((k) => worn[k]), shells, stamps, opt.reuse?.atlas); atlasP.catch(() => {}); // painted next door while the shapes are built here
  if (!old) skinAndShells(base, s, m, fitOver(shells, slots, ctx.cuff), hidden, opt.lod ?? 0, ctx, opt.run ? 2 : 3); else m.cut(old.n0, old.i0); const n0 = m.n, i0 = m.idx.length;
  await breathe(); eyes(base, s, m, id, opt.run || opt.lod ? 8 : 13); part(m, teeth, (u, v) => [(TEETH.x + u * TEETH.w) / A, (TEETH.y + v * TEETH.h) / A], id.head);
  const pos = m.positions(s); relax(m, pos, s); await breathe();
  const geo = m.geometry(s, pos, true);
  const keepHair = old && old.head === head, hm = keepHair ? old.hm : new Mesher(base); if (keepHair) void 0; else if (!ctx.hideHair) buildHair(base, hm, look, id.head, id.hair1, id.hair2, ctx.hat, lash, opt.lod ? 0.65 : 1, opt.run); else buildHair(base, hm, { ...ctx.look, hair: { ...ctx.look.hair, id: 'shaved' }, beard: { ...look.beard, id: ctx.hideHair === 'all' ? 'none' : look.beard.id } }, id.head, id.hair1, id.hair2, null, lash, 1, opt.run); if (!keepHair && ctx.band) pressHair(base, hm, ctx.band);
  if (!keepHair && ctx.fur) { // clothes on top lie on bare cloth, not on fur
    const F = ctx.fur, over = (from: SlotId[]) => shells.filter((_, i) => from.includes(slots[i])), up = over(['vest', 'gloves']), low = [...(F.top ? [] : over(['top'])), ...over(['vest', 'feet'])], cut = ctx.cuff ?? -9, on = (q: Shell[], x: number, y: number, z: number, arm: number) => q.every((sh) => sh.field(x, y, z, arm) < -0.1);
    bodyFur(base, hm, { ...F, head: id.head, on: (x, y, z, arm) => (arm >= 0 || y > 1.25 ? !!F.top && on(up, x, y, z, arm) : !!F.legs && y > cut && on(low, x, y, z, arm)) }, opt.run);
  }
  const hgeo = hm.geometry(s), ggeo = gm.n ? gm.geometry(s) : null; if (ggeo) ggeo.setAttribute('mr', new THREE.BufferAttribute(new Float32Array(mr), 4));

  const atlas = old && opt.reuse ? opt.reuse.atlas : await atlasP; // a new skin colour arrives in the same pictures a moment later
  // skeleton: every rest rotation is the identity, so bones are just positions
  const N = nb + EXTRA.length, rest = new Float32Array(N * 3), parent = new Int16Array(N); rest.set(s.heads); base.bones.forEach((b, i) => (parent[i] = b.p)); parent[nb] = id.head; parent[nb + 1] = nb; parent[nb + 2] = id.root; parent[nb + 3] = nb + 2; parent[nb + 4] = nb + 3; parent[nb + 5] = id.spine01; parent[nb + 6] = nb + 5; parent[nb + 7] = nb + 6;
  const hd = [s.heads[id.head * 3], s.heads[id.head * 3 + 1], s.heads[id.head * 3 + 2]], tie: Record<string, [number, number]> = { ponytail: [0.075, 0.115], highpony: [0.14, 0.1] }, hp = tie[look.hair.id] ?? [0.01, 0.05]; rest.set([hd[0], hd[1] + hp[0], hd[2] + hp[1]], nb * 3); rest.set([hd[0], hd[1] + hp[0] - 0.12, hd[2] + hp[1] + 0.03], (nb + 1) * 3);
  const dy = ctx.dyn ?? [[0, 1, 0.1], [0, 0.95, 0.3], [0, 0.9, 0.5]]; dy.forEach((p, i) => rest.set(p, (nb + 2 + i) * 3)); (ctx.cape ?? [[0, 1.4, 0.12], [0, 1.2, 0.14], [0, 1, 0.16]]).forEach((p, i) => rest.set(p, (nb + 5 + i) * 3));
  const bones = Array.from({ length: N }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }), inv = bones.map((_, i) => new THREE.Matrix4().makeTranslation(-rest[i * 3], -rest[i * 3 + 1], -rest[i * 3 + 2])); bones.forEach((b, i) => b.matrixWorld.makeTranslation(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]));
  const skeleton = new THREE.Skeleton(bones, inv), uni = opt.reuse?.uni ?? makeUniforms(), I = new THREE.Matrix4(), group = new THREE.Group();
  const mk = (g: THREE.BufferGeometry, mat: THREE.Material) => { const o = new THREE.SkinnedMesh(g, mat); o.bindMode = 'detached'; o.bind(skeleton, I); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; group.add(o); return o; };
  const keep = opt.reuse, bodyM = mk(geo, keep && keep.atlas === atlas || keep?.atlas.col === atlas.col ? (keep!.body.material as THREE.Material) : bodyMaterial(atlas, uni)), hairM = mk(hgeo, keep ? (keep.hair.material as THREE.Material) : hairMaterial(hairTex, uni, !!opt.hash)), gearM = ggeo ? mk(ggeo, keep?.gear ? (keep.gear.material as THREE.Material) : gearMaterial(uni)) : null;
  const tris = (geo.index!.count + hgeo.index!.count + (ggeo?.index!.count ?? 0)) / 3;
  return { look, base, shaped: s, group, body: bodyM, hair: hairM, gear: gearM, skeleton, bones, rest, parent, boneId: id, atlas, uni, tris, ms: performance.now() - t0, headgear: !!ctx.hat, loose: !ctx.fixed && gm.bone.every((b) => b === id.head), swings: { tail: !!ctx.dyn, cape: !!ctx.cape }, cache: { m, gm, hm, mr, ctx, n0, i0, wear, head, skin }, dispose() { geo.dispose(); hgeo.dispose(); ggeo?.dispose(); skeleton.dispose(); group.removeFromParent(); } };
}

/** Lets a frame through between the heavy steps. */
const breathe = () => new Promise<void>((f) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); f(); }; c.port2.postMessage(0); });
/** Clothes make room for each other: a garment is pressed flat where the next one closes over it, and trouser legs go inside tall footwear. */
function fitOver(shells: Shell[], slots: SlotId[], cuff = -9): Shell[] {
  const of = (sh: Shell, x: number, y: number, z: number, arm: number, f: number) => (typeof sh.off === 'number' ? sh.off : sh.off(x, y, z, arm, f));
  return shells.map((sh, k) => {
    const up = shells.filter((q, j) => j > k && slots[j] !== slots[k]), vest = slots[k] !== 'vest' && slots.includes('vest'), leg = cuff > -7.3 && !sh.flare && slots[k] !== 'feet' && slots[k] !== 'gloves'; if (!up.length && !leg) return sh;
    return { ...sh, smooth: vest && sh.smooth > 9 && sh.field(0, 0, -0.9, -1) < 0 ? 9 : sh.smooth, field: leg ? (x, y, z, arm) => { const f = sh.field(x, y, z, arm); return arm >= 0 ? f : Math.min(f, y - cuff + 0.35); } : sh.field, off: (x, y, z, arm, f) => { let o = of(sh, x, y, z, arm, f); for (const q of up) { const g = q.field(x, y, z, arm); if (g > -0.7) { const t = Math.min(o, Math.max(0.004, of(q, x, y, z, arm, Math.max(0, g)) * 0.7)); o += (t - o) * ss(-0.7, 0, g); } } if (vest && o > 0.01) { const side = arm >= 0 ? 1 - ss(0.3, 1.2, arm) : ss(0.7, 1.15, Math.abs(x)) * ss(1.9, 2.9, y); o += (0.01 - o) * side; } /* a thick sleeve starts slim, or it bulges through the armhole */ if (leg && arm < 0) o = Math.min(o, 0.003 + 0.05 * ss(cuff + 0.02, cuff + 1.1, y) + (y > cuff + 1.1 ? 9 : 0)); return o; } };
  });
}
/** Skin with the covered parts removed, then every garment cut out of the body surface along its own edge line. */
function skinAndShells(b: Base, s: Shaped, m: Mesher, shells: Shell[], hidden: Uint8Array, lod: number, ctx: GearCtx, passes = 3) {
  void s; const { rv, uv, v, armT } = b, ix = lod ? b.idx1 : b.idx0, nv = b.nv, F = shells.map((sh) => { const f = new Float32Array(nv); for (let i = 0; i < NBODY; i++) f[i] = sh.field(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], armT[i]); return f; });
  const deep = shells.map((sh) => (sh.hide ?? 0.12) + 0.32); // so far inside its edge a garment replaces the cloth below it
  const under = (i: number) => { let n = 0; for (let k = 0; k < shells.length; k++) { const h = shells[k].hide ?? 0.12, y = v[i * 3 + 1]; if (F[k][i] > (h > 0.42 && v[i * 3 + 2] < 0 && y > -0.2 && y < 1.3 ? 0.42 : h)) return true; /* the seat, where cloth spans hollows */ if (F[k][i] > 0.1) n += 10; else if (F[k][i] > -0.7) n++; } return n > 10; }; // deep inside one garment, or where another one meets it
  const map = new Int32Array(rv.length).fill(-1), weld = new Map<number, number>(), vert = (i: number) => { if (map[i] >= 0) return map[i]; const q = rv[i]; const k = m.add(q, q, q, 1, 0, 0, uv[i * 2], uv[i * 2 + 1], 0, 0, 0, 0, 0, -1, 1, weld.get(q) ?? -1); if (!weld.has(q)) weld.set(q, k); return (map[i] = k); };
  for (let t = 0; t < ix.length; t += 3) {
    const a = rv[ix[t]], c = rv[ix[t + 1]], d = rv[ix[t + 2]]; if (hidden[a] && hidden[c] && hidden[d]) continue;
    if (under(a) && under(c) && under(d)) continue; m.tri(vert(ix[t]), vert(ix[t + 1]), vert(ix[t + 2]));
  }
  shells.forEach((sh, k) => {
    const f = F[k], span = sh.smooth >= 20 || Math.min(sh.field(0, 0, -0.9, -1), sh.field(0.9, -1.4, -0.5, -1)) > 0 /* covers the seat and both legs */, by = span ? undefined : new Map<number, number>(), soft = by ? shells.filter((_, j) => j !== k) : [], start = m.n, rim: [number, number][] = [], welds = new Map<string, number>();
    // Local vertices: any point of a base triangle, so edges can be refined where the garment's line crosses.
    interface LV { a: number; b: number; c: number; wa: number; wb: number; wc: number; u: number; v: number; x: number; y: number; z: number; arm: number; f: number; out: number }
    const lv: LV[] = [], byVert = new Map<number, number>(), mids = new Map<number, number>(), off = (q: LV) => (typeof sh.off === 'number' ? sh.off : sh.off(q.x, q.y, q.z, q.arm, q.f));
    const at = (i: number) => { let q = byVert.get(i); if (q === undefined) { const g = rv[i]; q = lv.length; lv.push({ a: g, b: g, c: g, wa: 1, wb: 0, wc: 0, u: uv[i * 2], v: uv[i * 2 + 1], x: v[g * 3], y: v[g * 3 + 1], z: v[g * 3 + 2], arm: armT[g], f: f[g], out: -1 }); byVert.set(i, q); } return q; };
    const lerpV = (i: number, j: number, t: number, exact: boolean): number => {
      const p = lv[i], q = lv[j], L = (g: number, h: number) => g + (h - g) * t, W = new Map<number, number>(); for (const [o, s2] of [[p, 1 - t], [q, t]] as [LV, number][]) for (const [g, w] of [[o.a, o.wa], [o.b, o.wb], [o.c, o.wc]]) if (w) W.set(g, (W.get(g) ?? 0) + w * s2); const e = [...W]; while (e.length < 3) e.push([e[0][0], 0]);
      const arm = L(p.arm, q.arm), x = L(p.x, q.x), y = L(p.y, q.y), z = L(p.z, q.z); lv.push({ a: e[0][0], b: e[1][0], c: e[2][0], wa: e[0][1], wb: e[1][1], wc: e[2][1], u: L(p.u, q.u), v: L(p.v, q.v), x, y, z, arm, f: exact ? 0 : sh.field(x, y, z, arm), out: -1 }); return lv.length - 1;
    };
    const first = (i: number, j: number) => { const p = lv[i], q = lv[j]; return p.x !== q.x ? p.x < q.x : p.y !== q.y ? p.y < q.y : p.z < q.z; }; // same order on both sides of a texture seam, so the two halves meet exactly
    const mid = (i: number, j: number) => { const key = Math.min(i, j) * 1e6 + Math.max(i, j); let q = mids.get(key); if (q === undefined) mids.set(key, (q = first(i, j) ? lerpV(i, j, 0.5, false) : lerpV(j, i, 0.5, false))); return q; };
    const emit = (i: number) => { const q = lv[i]; if (q.out >= 0) return q.out; const key = `${Math.round(q.x * 2e4)},${Math.round(q.y * 2e4)},${Math.round(q.z * 2e4)}`, [u, w] = sh.flat ? plainUV(q.x, q.y) : clothUV(q.u, q.v, sh.layer ?? 0); q.out = m.add(q.a, q.b, q.c, q.wa, q.wb, q.wc, u, w, off(q), 0, 0, 0, 0, -1, 0, welds.get(key) ?? -1); if (!welds.has(key)) welds.set(key, q.out); if (soft.length && q.arm < 0) { let t = 0; for (const g of soft) t = Math.max(t, ss(-0.7, -0.05, g.field(q.x, q.y, q.z, q.arm))); if (t) by!.set(q.out, t); } return q.out; };
    let T: number[] = []; const over = shells.map((_, j) => j).filter((j) => j > k); for (let t = 0; t < ix.length; t += 3) if (rv[ix[t]] < NBODY && !over.some((j) => F[j][rv[ix[t]]] > deep[j] && F[j][rv[ix[t + 1]]] > deep[j] && F[j][rv[ix[t + 2]]] > deep[j])) T.push(at(ix[t]), at(ix[t + 1]), at(ix[t + 2]));
    const near = (i: number, j: number) => { const p = lv[i], q = lv[j], d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); return d > 0.055 && Math.min(Math.abs(p.f), Math.abs(q.f)) < d * 0.75 && (p.f > -0.5 || q.f > -0.5); };
    for (let pass = 0; pass < (lod ? 1 : passes); pass++) { const N: number[] = []; for (let t = 0; t < T.length; t += 3) { const [i, j, l] = [T[t], T[t + 1], T[t + 2]], a = near(i, j) ? mid(i, j) : -1, c = near(j, l) ? mid(j, l) : -1, d = near(l, i) ? mid(l, i) : -1, n = +(a >= 0) + +(c >= 0) + +(d >= 0); if (!n) N.push(i, j, l); else if (n === 3) N.push(i, a, d, a, j, c, d, c, l, a, c, d); else if (n === 1) { if (a >= 0) N.push(i, a, l, a, j, l); else if (c >= 0) N.push(j, c, i, c, l, i); else N.push(l, d, j, d, i, j); } else { if (a < 0) N.push(l, d, c, d, i, c, i, j, c); else if (c < 0) N.push(i, a, d, a, j, d, j, l, d); else N.push(j, c, a, c, l, a, l, i, a); } } T = N; }
    const cuts = new Map<number, number>(), cutV = (i: number, j: number) => { const lo = Math.min(i, j), hi = Math.max(i, j), key = lo * 1e6 + hi; let q = cuts.get(key); if (q === undefined) { const [g, h] = first(lo, hi) ? [lo, hi] : [hi, lo]; q = lerpV(g, h, lv[g].f / (lv[g].f - lv[h].f), true); cuts.set(key, q); } return q; };
    for (let t = 0; t < T.length; t += 3) {
      const I = [T[t], T[t + 1], T[t + 2]], g = I.map((i) => lv[i].f), inN = g.filter((x) => x > 0).length; if (!inN) continue; if (inN === 3) { m.tri(emit(I[0]), emit(I[1]), emit(I[2])); continue; }
      const o = inN === 1 ? g.findIndex((x) => x > 0) : g.findIndex((x) => x <= 0), A0 = I[o], B0 = I[(o + 1) % 3], C0 = I[(o + 2) % 3], p = emit(cutV(A0, B0)), q = emit(cutV(A0, C0));
      if (inN === 1) { m.tri(emit(A0), p, q); rim.push([p, q]); } else { const bb = emit(B0), cc = emit(C0); m.tri(p, bb, cc); m.tri(p, cc, q); rim.push([q, p]); }
    }
    const EDGE = new Set<number>(); for (const [p, q] of rim) { EDGE.add(m.weld[p]); EDGE.add(m.weld[q]); }
    const inner = new Map<number, number>(), th = sh.rim ?? 0.003, inn = (i: number) => { let q = inner.get(m.weld[i]); if (q === undefined) { const j = i * 3; q = m.add(m.b[j], m.b[j + 1], m.b[j + 2], m.w[j], m.w[j + 1], m.w[j + 2], m.uv[i * 2], m.uv[i * 2 + 1], -0.0005, 0, 0, 0, 0, -1, 0); inner.set(m.weld[i], q); m.rim.set(q, [i, th]); } return q; };
    const end = m.n, copy = new Map<number, number>(), dup = (i: number) => { let q = copy.get(m.weld[i]); if (q === undefined) { const j = i * 3; q = m.add(m.b[j], m.b[j + 1], m.b[j + 2], m.w[j], m.w[j + 1], m.w[j + 2], m.uv[i * 2], m.uv[i * 2 + 1], m.off[i], 0, 0, 0, 0, -1, 0); copy.set(m.weld[i], q); m.rim.set(q, [i, 0]); } return q; };
    for (const [p, q] of rim) { const a = dup(p), c = dup(q), d = inn(p), e = inn(q); m.tri(a, e, c); m.tri(a, d, e); }
    m.smooth.push({ start, end, stiff: sh.stiff, thick: (typeof sh.off === 'number' ? sh.off : sh.off(0.8, 3.8, 1.3, -1, 1)) > 0.0095, by, span, edge: EDGE, it: sh.smooth, min: sh.free ? -1 : Math.min(0.0022, typeof sh.off === 'number' ? sh.off * 0.6 : 0.004) + (sh.layer ? 0.0045 : 0) });
  });
  void ctx;
}
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Loose cloth spans the seat from side to side instead of following it. */
function seat(m: Mesher, pos: Float32Array, ids: number[], edge: Set<number>, side: 1 | -1) { // 1 = behind, -1 = in front: only irons out the folds below the belt
  const v = m.base.v, N = 30, deep = new Float32Array(N).fill(-9), at = new Float32Array(N), near: [number, number][] = [], bin = (y: number) => (y + 1.6) / 0.14;
  for (const i of ids) { const j = i * 3; let x = 0, y = 0, z = 0; for (let t = 0; t < 3; t++) { const q = m.b[j + t] * 3, w = m.w[j + t]; x += v[q] * w; y += v[q + 1] * w; z += v[q + 2] * w; } if (z * side > 0.1 * side || y < -1.6 || y > (side > 0 ? 2.6 : 0.9) || Math.abs(x) > 1.5) continue; near.push([i, y]); const b = Math.floor(bin(y)); for (const c of [b - 1, b, b + 1]) if (c >= 0 && c < N && pos[j + 2] * side > deep[c]) { deep[c] = pos[j + 2] * side; at[c] = Math.abs(pos[j]); } }
  for (let n = 0; n < 6; n++) for (let c = 1; c < N - 1; c++) if (deep[c - 1] > -8 && deep[c + 1] > -8) { deep[c] = (deep[c - 1] + deep[c] * 2 + deep[c + 1]) / 4; at[c] = (at[c - 1] + at[c] * 2 + at[c + 1]) / 4; }
  if (side > 0) for (const [i, y] of near) { const f = Math.min(N - 1.01, Math.max(0, bin(y) - 0.5)), c = Math.floor(f), t = f - c; if (deep[c] < -8 || deep[c + 1] < -8) continue; const d = deep[c] + (deep[c + 1] - deep[c]) * t, w = Math.max(0.03, at[c] + (at[c + 1] - at[c]) * t), x = Math.abs(pos[i * 3]) / w; if (x < 1.6) pos[i * 3 + 2] += Math.max(0, d - 0.002 - pos[i * 3 + 2]) * ss(1.6, 0.9, x) * ss(2.7, 1.7, y) * ss(-1.6, -0.9, y); }
  const nb = new Map<number, Set<number>>(), free = new Map(near.map(([i, y]) => [i, side > 0 ? ss(2.7, 1.9, y) : ss(0.9, 0.2, y)])), { idx, weld } = m; for (let t = 0; t < idx.length; t += 3) for (let a = 0; a < 3; a++) { const p = weld[idx[t + a]], q = weld[idx[t + ((a + 1) % 3)]]; if (free.has(p)) { if (!nb.has(p)) nb.set(p, new Set()); nb.get(p)!.add(q); } if (free.has(q)) { if (!nb.has(q)) nb.set(q, new Set()); nb.get(q)!.add(p); } }
  for (let n = 0; n < 14; n++) { const next: number[] = []; for (const [i, f] of free) { let x = 0, y = 0, z = 0, c = 0; for (const j of nb.get(i) ?? []) { if (edge.has(i) && !edge.has(j)) continue; x += pos[j * 3]; y += pos[j * 3 + 1]; z += pos[j * 3 + 2]; c++; } const j = i * 3, w = c > 1 ? 0.7 * f : 0; next.push(pos[j] + (x / (c || 1) - pos[j]) * w, pos[j + 1] + (y / (c || 1) - pos[j + 1]) * w, pos[j + 2] + side * Math.max(-0.0002, (z / (c || 1) - pos[j + 2]) * w * side)); } let k = 0; for (const i of free.keys()) { pos[i * 3] = next[k++]; pos[i * 3 + 1] = next[k++]; pos[i * 3 + 2] = next[k++]; } }

}
/** The narrow strip between the two halves of the seat, and the crotch: a stretched skin between its edges, so its crowded points spread out and hems run straight across. */
function crease(m: Mesher, pos: Float32Array, ids: number[], lists: number[][], edge: Uint8Array, EDGE: Set<number>) {
  const v = m.base.v, on: number[] = [], low: number[] = []; ids.forEach((i, k) => { let x = 0, y = 0, z = 0; for (let t = 0; t < 3; t++) { const q = m.b[i * 3 + t] * 3, w = m.w[i * 3 + t]; x += v[q] * w; y += v[q + 1] * w; z += v[q + 2] * w; } if (Math.abs(x) < 0.4 && y < 1.15 && y > 0.1 && z < 0) on.push(k); else if (Math.abs(x) < 0.7 && y < (Math.abs(x) < 0.35 ? 0.1 : -0.6) && y > -1.9 && z < (Math.abs(x) < 0.35 ? 1.7 : 0.8) && !edge[k]) low.push(k); });
  for (let n = 0; n < 16; n++) for (const k of low) { const l = lists[k], i = ids[k] * 3; for (let q = 0; q < 3; q++) { let t = 0; for (const j of l) t += pos[j * 3 + q]; pos[i + q] += (t / l.length - pos[i + q]) * 0.5; } }
  const near = on.map((k) => (edge[k] ? lists[k].filter((j) => EDGE.has(j)) : lists[k])); for (let n = 0; n < 160; n++) on.forEach((k, a) => { const l = near[a], i = ids[k] * 3; if (l.length < 2) return; for (let q = 0; q < 3; q++) { let t = 0; for (const j of l) t += pos[j * 3 + q]; pos[i + q] += (t / l.length - pos[i + q]) * 1.5; } });
}
/** Cloth does not follow every muscle: smooth each garment, then keep it outside the skin. */
function relax(m: Mesher, pos: Float32Array, s: Shaped) {
  const high = new Float32Array(m.base.nv), GAP = 0.0035, chest = new Set(m.base.chest.map(([i]) => i)), side = m.smooth.length ? sideways(m.base, s) : high; // how far the clothes below already stand off, per skin point
  for (const { start, end, it, min, span, stiff, thick, edge: EDGE } of m.smooth) {
    if (!it) continue; const nb = new Map<number, Set<number>>(), { idx, weld } = m, link = (a: number, b: number) => { let q = nb.get(a); if (!q) nb.set(a, (q = new Set())); q.add(b); };
    for (let t = 0; t < idx.length; t += 3) { if (idx[t] < start || idx[t] >= end) continue; const a = weld[idx[t]], b = weld[idx[t + 1]], c = weld[idx[t + 2]]; link(a, b); link(b, a); link(b, c); link(c, b); link(a, c); link(c, a); }
    const ids = [...nb.keys()], need = Float32Array.from(ids, (i) => { let h = 0, w0 = 0; for (let t = 0; t < 3; t++) { const w = m.w[i * 3 + t], q = high[m.b[i * 3 + t]]; if (w && q) { h += q * w; w0 += w; } } return h ? (h / w0 + GAP) * Math.min(1, w0 * 1.5) : 0; }), lists = ids.map((i) => [...nb.get(i)!]), next = new Float32Array(ids.length * 3), flat = Uint8Array.from(ids, (i) => { const q = m.b[i * 3], v = m.base.v; return +(!!thick && chest.has(q) || !!stiff && m.base.armT[q] < 0 && v[q * 3 + 2] > 0.55 && v[q * 3 + 1] > 2.0 && v[q * 3 + 1] < 5.2 && Math.abs(v[q * 3]) < 1.65); }), edge = new Uint8Array(ids.length); ids.forEach((i, k) => { if (EDGE.has(i)) edge[k] = 1; });
    if (need.some((x) => x > 0)) { const slot = new Map<number, number>(); ids.forEach((i, k) => slot.set(i, k)); const nl = lists.map((l) => l.map((j) => slot.get(j)!)), was = need.slice(); for (let n = 0; n < 16; n++) { const old = need.slice(); for (let k = 0; k < ids.length; k++) { let t = 0; for (const q of nl[k]) t += old[q]; need[k] = Math.max(was[k], t / (nl[k].length || 1)); } } } // no step where the cloth below ends
    // Shape targets shuffle the skin's points sideways by uneven amounts. Even that out, so lines that are straight in the pattern stay clean on every body. All garments shift alike, or they would cut through each other in a crouch.
    for (const i of ids) { const j = i * 3; let nx = 0, ny = 0, nz = 0, x = 0, y = 0, z = 0; for (let t = 0; t < 3; t++) { const w = m.w[j + t], q = m.b[j + t] * 3; if (!w) continue; nx += s.n[q] * w; ny += s.n[q + 1] * w; nz += s.n[q + 2] * w; x += side[q] * w; y += side[q + 1] * w; z += side[q + 2] * w; } const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const d = x * nx + y * ny + z * nz; pos[j] += x - nx * d; pos[j + 1] += y - ny * d; pos[j + 2] += z - nz * d; }
    if (min < 0) { round(m, s.n, pos, start, end, ids, lists, edge, it); keepOut(m, pos, s, ids, need); stack(m, pos, s, ids, high); copyWelds(m, pos, start, end); continue; }
    for (let n = 0; n < it; n++) {
      ids.forEach((i, k) => { let x = 0, y = 0, z = 0, c = 0; for (const j of lists[k]) { if (edge[k] && !EDGE.has(j)) continue; x += pos[j * 3]; y += pos[j * 3 + 1]; z += pos[j * 3 + 2]; c++; } if (c < 2) { x = pos[i * 3]; y = pos[i * 3 + 1]; z = pos[i * 3 + 2]; c = 1; } next[k * 3] = x / c; next[k * 3 + 1] = y / c; next[k * 3 + 2] = z / c; });
      ids.forEach((i, k) => {
        const j = i * 3; let d = 0, nx = 0, ny = 0, nz = 0, bx = 0, by = 0, bz = 0; for (let t = 0; t < 3; t++) { const w = m.w[j + t]; if (!w) continue; const q = m.b[j + t] * 3; nx += s.n[q] * w; ny += s.n[q + 1] * w; nz += s.n[q + 2] * w; bx += s.p[q] * w; by += s.p[q + 1] * w; bz += s.p[q + 2] * w; }
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; const free = edge[k] && n < 12 ? 0.5 : 0; if (free) for (let a = 0; a < 3; a++) pos[j + a] += (next[k * 3 + a] - pos[j + a]) * free; const mv = ((next[k * 3] - pos[j]) * nx + (next[k * 3 + 1] - pos[j + 1]) * ny + (next[k * 3 + 2] - pos[j + 2]) * nz) * 0.6; pos[j] += nx * mv; pos[j + 1] += ny * mv; pos[j + 2] += nz * mv; /* only in and out: sliding sideways would bend every painted line */ d = (pos[j] - bx) * nx + (pos[j + 1] - by) * ny + (pos[j + 2] - bz) * nz; const want = Math.max(min, m.off[i] * 0.5, need[k]); if (min >= 0 && d < want) { const q = want - d; pos[j] += nx * q; pos[j + 1] += ny * q; pos[j + 2] += nz * q; }
      });
    }
    if (stiff || thick) { bridge(m, pos, ids, lists, flat, edge); keepOut(m, pos, s, ids, need); } if (stiff) { ids.forEach((i, k) => { if (!flat[k]) return; const q = m.b[i * 3] * 3, x = m.base.v[q] / 1.65, y = (m.base.v[q + 1] - 3.7) / 1.6; pos[i * 3 + 2] -= 0.04 * Math.max(0, 1 - x * x) * Math.max(0, 1 - y * y); }); }
    if (span) { seat(m, pos, ids, EDGE, 1); seat(m, pos, ids, EDGE, -1); keepOut(m, pos, s, ids, need, 0.0025); crease(m, pos, ids, lists, edge, EDGE); } stack(m, pos, s, ids, high); copyWelds(m, pos, start, end);
  }
  for (const [q, [i, th]] of m.rim) for (let a = 0; a < 3; a++) { const src = m.weld[i] * 3 + a; if (!th) pos[q * 3 + a] = pos[src]; else { const j = i * 3, skin = s.p[m.b[j] * 3 + a] * m.w[j] + s.p[m.b[j + 1] * 3 + a] * m.w[j + 1] + s.p[m.b[j + 2] * 3 + a] * m.w[j + 2], v = pos[src]; pos[q * 3 + a] = v + (skin - v) * 0.8; } }
}
/** Armour bridges the whole chest: its points spread out evenly there and lie on a taut surface. */
function bridge(m: Mesher, pos: Float32Array, ids: number[], lists: number[][], flat: Uint8Array, edge: Uint8Array) {
  const V = m.base.v, on = ids.map((_, k) => k).filter((k) => flat[k] && !edge[k]), rest = new Map<number, [number, number]>(), at = (i: number) => { let r = rest.get(i); if (!r) { let x = 0, y = 0; for (let t = 0; t < 3; t++) { const w = m.w[i * 3 + t], q = m.b[i * 3 + t] * 3; x -= V[q] * 0.1 * w; y += V[q + 1] * 0.1 * w; } rest.set(i, (r = [x, y])); } return r; };
  const N = on.length > 600 ? 700 : 90; for (let n = 0; n < N; n++) for (const k of on) { const i = ids[k], l = lists[k]; let x = 0, y = 0; for (const j of l) { const r = at(j); x += pos[j * 3] - r[0]; y += pos[j * 3 + 1] - r[1]; } const r = at(i); pos[i * 3] += (r[0] + x / l.length - pos[i * 3]) * 1.7; pos[i * 3 + 1] += (r[1] + y / l.length - pos[i * 3 + 1]) * 1.7; } // over-relaxed: settles in far fewer rounds
  const near = on.map((k) => { const i = ids[k] * 3; let t = 0; const w = lists[k].map((j) => { const q = 1 / (Math.hypot(pos[j * 3] - pos[i], pos[j * 3 + 1] - pos[i + 1]) + 0.0015); t += q; return q; }); return w.map((x) => x / t); });
  for (let n = 0; n < N; n++) on.forEach((k, a) => { const l = lists[k], w = near[a]; let z = 0; for (let q = 0; q < l.length; q++) z += pos[l[q] * 3 + 2] * w[q]; pos[ids[k] * 3 + 2] += (z - pos[ids[k] * 3 + 2]) * 1.7; });
  const slot = new Map<number, number>(); ids.forEach((i, k) => slot.set(i, k)); const wide = new Set(on); for (let r = 0; r < 5; r++) for (const k of [...wide]) for (const j of lists[k]) { const q = slot.get(j)!; if (!edge[q]) wide.add(q); } // and no line around the patch
  const all = [...wide]; for (let n = 0; n < 36; n++) { const z = all.map((k) => { let t = 0, sum = 0; const i = ids[k] * 3; for (const j of lists[k]) { const w = 1 / (Math.hypot(pos[j * 3] - pos[i], pos[j * 3 + 1] - pos[i + 1]) + 0.0015); t += w; sum += pos[j * 3 + 2] * w; } return sum / t; }); all.forEach((k, a) => { pos[ids[k] * 3 + 2] += (z[a] - pos[ids[k] * 3 + 2]) * 0.6; }); }
}
let links: { from: Int32Array; to: Int32Array } | null = null;
/** How far each skin point should move so that the skin is stretched evenly from the base shape to this one (metres). */
function sideways(b: Base, s: Shaped): Float32Array {
  const n = NBODY; if (!links) { const nb = Array.from({ length: n }, () => new Set<number>()); for (let t = 0; t < b.idx0.length; t += 3) for (let e = 0; e < 3; e++) { const p = b.rv[b.idx0[t + e]], q = b.rv[b.idx0[t + ((e + 1) % 3)]]; if (p < n && q < n) { nb[p].add(q); nb[q].add(p); } } const from = new Int32Array(n + 1), to: number[] = []; nb.forEach((l, i) => { to.push(...l); from[i + 1] = to.length; }); links = { from, to: Int32Array.from(to) }; }
  const { from, to } = links, D0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { D0[i * 3] = s.p[i * 3] + b.v[i * 3] * 0.1; D0[i * 3 + 1] = s.p[i * 3 + 1] - b.v[i * 3 + 1] * 0.1; D0[i * 3 + 2] = s.p[i * 3 + 2] + b.v[i * 3 + 2] * 0.1; } let D = D0.slice(), E = new Float32Array(n * 3);
  for (let r = 0; r < 14; r++) { for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const c = from[i + 1] - from[i]; if (!c) continue; for (let k = from[i]; k < from[i + 1]; k++) { const q = to[k] * 3; x += D[q]; y += D[q + 1]; z += D[q + 2]; } E[i * 3] = x / c; E[i * 3 + 1] = y / c; E[i * 3 + 2] = z / c; } [D, E] = [E, D]; }
  const out = new Float32Array(b.nv * 3); for (let i = 0; i < n * 3; i++) out[i] = D[i] - D0[i]; return out;
}
const copyWelds = (m: Mesher, pos: Float32Array, start: number, end: number) => { for (let i = start; i < end; i++) { const w = m.weld[i]; if (w !== i) for (let a = 0; a < 3; a++) pos[i * 3 + a] = pos[w * 3 + a]; } };
/** Height of one garment point over the skin it hangs on, and the way out. */
const H = { d: 0, x: 0, y: 0, z: 0 };
function height(m: Mesher, pos: Float32Array, s: Shaped, i: number) { const j = i * 3; let x = 0, y = 0, z = 0, bx = 0, by = 0, bz = 0; for (let t = 0; t < 3; t++) { const w = m.w[j + t]; if (!w) continue; const q = m.b[j + t] * 3; x += s.n[q] * w; y += s.n[q + 1] * w; z += s.n[q + 2] * w; bx += s.p[q] * w; by += s.p[q + 1] * w; bz += s.p[q + 2] * w; } const l = Math.hypot(x, y, z) || 1; H.x = x / l; H.y = y / l; H.z = z / l; H.d = (pos[j] - bx) * H.x + (pos[j + 1] - by) * H.y + (pos[j + 2] - bz) * H.z; }
function keepOut(m: Mesher, pos: Float32Array, s: Shaped, ids: number[], need: Float32Array, least = 0) { ids.forEach((i, k) => { const g = Math.max(need[k], least); if (!g) return; height(m, pos, s, i); const q = g - H.d; if (q > 0) { pos[i * 3] += H.x * q; pos[i * 3 + 1] += H.y * q; pos[i * 3 + 2] += H.z * q; } }); }
function stack(m: Mesher, pos: Float32Array, s: Shaped, ids: number[], high: Float32Array) { for (const i of ids) { height(m, pos, s, i); for (let t = 0; t < 3; t++) if (m.w[i * 3 + t] > 0.15) { const b = m.b[i * 3 + t]; high[b] = Math.max(high[b], H.d); } } }
/** Shoes and boots: melt the toes into one rounded shape, then blow it up again so the foot stays inside. */
function round(m: Mesher, sn: Float32Array, pos: Float32Array, start: number, end: number, ids: number[], lists: number[][], edge: Uint8Array, it: number) {
  const E = new Set(ids.filter((_, k) => edge[k])), rim = lists.map((l, k) => (edge[k] ? l.filter((j) => E.has(j)) : l));
  const foot = ids.map((i) => { const y = m.base.v[m.b[i * 3] * 3 + 1], t = Math.min(1, Math.max(0, (-6.9 - y) / 0.5)); return t * t * (3 - 2 * t); }); // the shaft only moves in and out, so laces stay straight
  const { idx, weld } = m, next = new Float32Array(ids.length * 3), nor = new Map<number, number[]>(), from = new Float32Array(ids.length * 3); ids.forEach((i, k) => { for (let a = 0; a < 3; a++) from[k * 3 + a] = pos[i * 3 + a]; });
  for (let n = 0; n < it; n++) { ids.forEach((i, k) => { let x = 0, y = 0, z = 0; const l = edge[k] ? rim[k] : lists[k]; for (const j of l) { x += pos[j * 3]; y += pos[j * 3 + 1]; z += pos[j * 3 + 2]; } const q = foot[k], f = l.length < 2 ? 0 : 0.6; let dx = (x / l.length - pos[i * 3]) * f, dy = (y / l.length - pos[i * 3 + 1]) * f, dz = (z / l.length - pos[i * 3 + 2]) * f; if (q < 1) { const j = i * 3, b = m.b[j] * 3, d = dx * sn[b] + dy * sn[b + 1] + dz * sn[b + 2]; dx = dx * q + sn[b] * d * (1 - q); dy = dy * q + sn[b + 1] * d * (1 - q); dz = dz * q + sn[b + 2] * d * (1 - q); } next[k * 3] = pos[i * 3] + dx; next[k * 3 + 1] = pos[i * 3 + 1] + dy; next[k * 3 + 2] = pos[i * 3 + 2] + dz; }); ids.forEach((i, k) => { pos[i * 3] = next[k * 3]; pos[i * 3 + 1] = next[k * 3 + 1]; pos[i * 3 + 2] = next[k * 3 + 2]; }); }
  for (const i of ids) nor.set(i, [0, 0, 0]); for (let t = 0; t < idx.length; t += 3) { if (idx[t] < start || idx[t] >= end) continue; const q = [weld[idx[t]], weld[idx[t + 1]], weld[idx[t + 2]]], [a, b, c] = q.map((i) => i * 3), ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; for (const i of q) { const n = nor.get(i)!; n[0] += uy * vz - uz * vy; n[1] += uz * vx - ux * vz; n[2] += ux * vy - uy * vx; } }
  ids.forEach((i, k) => { if (edge[k]) return; const n = nor.get(i)!, l = Math.hypot(n[0], n[1], n[2]) || 1, d = Math.max(0, Math.min(0.012, ((from[k * 3] - pos[i * 3]) * n[0] + (from[k * 3 + 1] - pos[i * 3 + 1]) * n[1] + (from[k * 3 + 2] - pos[i * 3 + 2]) * n[2]) / l)) * 0.6 + 0.002; for (let a = 0; a < 3; a++) pos[i * 3 + a] += (n[a] / l) * d; if (pos[i * 3 + 1] < -0.006) pos[i * 3 + 1] = -0.006; });
  for (let i = start; i < end; i++) { const w = weld[i]; if (w !== i) for (let a = 0; a < 3; a++) pos[i * 3 + a] = pos[w * 3 + a]; }
}
/** Eyeballs with a real corneal bulge, turned by their own bones. */
function eyes(b: Base, s: Shaped, m: Mesher, id: Record<string, number>, rings = 13) {
  for (const k of ['l', 'r'] as const) {
    const bone = id[k === 'l' ? 'eye.L' : 'eye.R'], c = [s.heads[bone * 3], s.heads[bone * 3 + 1], s.heads[bone * 3 + 2]], ids = b.eyes[k]; let R = 0; for (const i of ids) R += Math.hypot(s.p[i * 3] - c[0], s.p[i * 3 + 1] - c[1], s.p[i * 3 + 2] - c[2]); R = (R / ids.length) * 1.0;
    const a = ids[0], base = m.n, NR = rings, NS = rings < 13 ? 16 : 24; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NS; j++) { const t = (i / NR) ** 1.25 * 2.2, ph = (j / NS) * Math.PI * 2, bulge = 1 + 0.022 * Math.max(0, 1 - (t / 0.56) ** 2), st = Math.sin(t) * R * bulge, x = Math.cos(ph) * st, y = Math.sin(ph) * st, z = -Math.cos(t) * R * bulge, d = Math.min(1, (t / Math.PI) ** 0.6); m.add(a, a, a, 1, 0, 0, (IRIS.x + (0.5 + 0.5 * d * Math.cos(ph)) * IRIS.w) / A, (IRIS.y + (0.5 + 0.5 * d * Math.sin(ph)) * IRIS.h) / A, 0, c[0] + x - s.p[a * 3], c[1] + y - s.p[a * 3 + 1], c[2] + z - s.p[a * 3 + 2], 0, bone, 0, -1, 0); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const p = base + i * (NS + 1) + j, q = p + NS + 1; m.tri(p, p + 1, q); m.tri(p + 1, q + 1, q); }
  }
}
/** Adds a MakeHuman piece (already bound to the base mesh). */
export function part(m: Mesher, k: any, uv: (u: number, v: number) => [number, number], bone = -1, push = 0) {
  const base = m.n, n = k.b.length / 3; for (let i = 0; i < n; i++) { const [u, v] = uv(k.uv[i * 2], k.uv[i * 2 + 1]); m.add(k.b[i * 3], k.b[i * 3 + 1], k.b[i * 3 + 2], k.w[i * 3], k.w[i * 3 + 1], k.w[i * 3 + 2], u, v, push, -k.o[i * 3] * 0.1, k.o[i * 3 + 1] * 0.1, -k.o[i * 3 + 2] * 0.1, 0, bone); }
  for (let i = 0; i < k.idx.length; i++) m.idx.push(base + k.idx[i]);
}
