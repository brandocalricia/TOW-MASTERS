// Coins and power-ups in the colours of their map. The coin keeps its gold rim, handle and glow and gets an enamel field; each power-up keeps its own
// shape and glow and gets a hoop around it. Everything is built into the one model at load time, so nothing more is drawn per frame.
import { BufferAttribute, BufferGeometry } from 'three/webgpu';
import type { MapId } from '../data/maps.ts';

type C3 = [number, number, number];
/** field: enamel in the middle of the coin, small enough that the coin stays gold; hoop: ring of the power-ups; light: thin lit line on it. Linear colours. */
export const PICKUP_LOOK: Record<MapId, { field: C3; hoop: C3; light: C3; /** the face around the enamel is painted gold: bare metal mirrors a dark sea and sky and turns black */ gold?: C3 }> = {
  pine: { field: [0.03, 0.2, 0.06], hoop: [0.05, 0.3, 0.09], light: [0.4, 0.85, 0.25] }, coral: { field: [0.0, 0.38, 0.42], hoop: [0.0, 0.5, 0.52], light: [0.1, 0.95, 0.85] },
  redrock: { field: [0.45, 0.075, 0.025], hoop: [0.62, 0.13, 0.04], light: [1, 0.4, 0.12] }, neon: { field: [0.42, 0.01, 0.3], hoop: [0.6, 0.02, 0.42], light: [1, 0.12, 0.75] },
  glacier: { field: [0.2, 0.5, 0.78], hoop: [0.42, 0.72, 0.95], light: [0.55, 0.9, 1] }, sunken: { field: [0.1, 0.4, 0.26], hoop: [0.26, 0.56, 0.38], light: [0.5, 1, 0.65] },
  storm: { field: [0.1, 0.27, 0.62], hoop: [0.07, 0.17, 0.55], light: [0.3, 0.5, 1], gold: [1, 0.55, 0.07] },
};
interface Part { p: number[]; n: number[]; c: C3; emis: number; i: number[] }
const part = (c: C3, emis = 0): Part => ({ p: [], n: [], c, emis, i: [] });
/** Two flat discs facing front and back. */
export function fieldPart(c: C3, r = 0.28, z = 0.0292, n = 40): Part {
  const o = part(c, 0.04); for (const s of [1, -1]) { const at = o.p.length / 3; o.p.push(0, 0, z * s); o.n.push(0, 0, s); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; o.p.push(Math.cos(a) * r, Math.sin(a) * r, z * s); o.n.push(0, 0, s); const b = at + 1 + k, d = at + 1 + ((k + 1) % n); if (s > 0) o.i.push(at, b, d); else o.i.push(at, d, b); } }
  return o;
}
/** The flat face of the coin around the field, on both sides. */
export function facePart(c: C3, a = 0.21, b = 0.318, z = 0.0292, n = 40): Part {
  const o = part(c, 0.07); for (const s of [1, -1]) { const at = o.p.length / 3; for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 2; for (const r of [a, b]) { o.p.push(Math.cos(t) * r, Math.sin(t) * r, z * s); o.n.push(0, 0, s); } if (k < n) { const v = at + k * 2; if (s > 0) o.i.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); else o.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } } }
  return o;
}
/** Ring around the z axis with a rectangular section: r from a to b, z from -h to h. */
export function bandPart(c: C3, a: number, b: number, h: number, emis = 0, n = 48): Part {
  const o = part(c, emis), sec: [number, number, number, number, number, number][] = [[b, -h, b, h, 1, 0], [b, h, a, h, 0, 1], [a, h, a, -h, -1, 0], [a, -h, b, -h, 0, -1]]; // from (r, z) to (r, z), normal (r, z)
  for (const [r0, z0, r1, z1, nr, nz] of sec) { const at = o.p.length / 3; for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 2, q = Math.cos(t), s = Math.sin(t); for (const [r, z] of [[r0, z0], [r1, z1]]) { o.p.push(q * r, s * r, z); o.n.push(q * nr, s * nr, nz); } if (k < n) { const v = at + k * 2; o.i.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); } } }
  return o;
}
/** Adds parts to a packed prop model without touching the original, which other maps share. layer: slot of the surface picture (propbank.ts). */
export function withParts(g: BufferGeometry, parts: Part[], layer: number): BufferGeometry {
  const n0 = g.attributes.position.count, add = parts.reduce((s, q) => s + q.p.length / 3, 0), out = new BufferGeometry(), idx = [...g.index!.array as ArrayLike<number> as number[]];
  for (const [name, size, norm] of [['position', 3, false], ['normal', 3, false], ['uv', 2, false], ['tint', 4, true], ['matl', 4, true]] as const) {
    const old = g.attributes[name].array as Float32Array | Uint8Array, a = norm ? new Uint8Array((n0 + add) * size) : new Float32Array((n0 + add) * size); a.set(old); let v = n0;
    for (const q of parts) for (let k = 0; k < q.p.length / 3; k++, v++) for (let j = 0; j < size; j++) a[v * size + j] = name === 'position' ? q.p[k * 3 + j] : name === 'normal' ? q.n[k * 3 + j] : name === 'uv' ? q.p[k * 3 + j] + q.p[k * 3 + 2] * 0.5 : name === 'tint' ? (j === 3 ? 255 : Math.round(Math.sqrt(Math.min(1, q.c[j])) * 255)) : [layer, Math.round(q.emis * 255), 0, 110][j];
    out.setAttribute(name, new BufferAttribute(a, size, norm));
  }
  let at = n0; for (const q of parts) { for (const i of q.i) idx.push(i + at); at += q.p.length / 3; } out.setIndex(new BufferAttribute(at > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); out.computeBoundingSphere(); return out;
}
/** The shared pick-up in the look of this map; anything that has none (the marker of hidden places) comes back unchanged. */
export function pickupLods(map: MapId, name: string, lods: BufferGeometry[], layer: number): BufferGeometry[] {
  const k = PICKUP_LOOK[map]; if (name === 'coin') return lods.map((g) => withParts(g, k.gold ? [fieldPart(k.field, 0.21), facePart(k.gold)] : [fieldPart(k.field)], layer));
  if (!name.startsWith('power_')) return lods;
  return lods.map((g) => withParts(g, [bandPart(k.hoop, 0.84, 0.93, 0.05), bandPart(k.light, 0.835, 0.935, 0.012, 0.55)], layer));
}
