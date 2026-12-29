// The shape of the land: one pure function per map, shared by the terrain worker, plant placement and anything that must stand on the ground.
// s = metres inland from the waterline (negative = under water). Height = B + A * T, where T is the tiling eroded mountain field.
import { Path } from '../sim/path.ts'; import { MAPS, type MapId } from '../data/maps.ts'; import { placeFree, placeLand, placeShore } from '../data/places.ts'; import { BIOMES, type Biome } from '../data/biomes.ts';
import { clamp } from '../core/rng.ts'; import { eroded, fbm, noise, rnd2, sstep } from './landNoise.ts';

export const TILE = 4096, TILE_N = 1024, TILE_ROT = 0.4213, A_MAX = 1600;
export interface Tile { h: Float32Array; wash: Uint8Array }
export function parseTile(b: Uint8Array): Tile {
  const n = TILE_N * TILE_N, h = new Float32Array(n), wash = b.slice(n * 2, n * 3);
  for (let j = 0, i = 0; j < TILE_N; j++) { let v = 0; for (let k = 0; k < TILE_N; k++, i++) { v = (v + (b[i] << 8) + b[n + i]) & 65535; h[i] = v / 65535; } }
  return { h, wash };
}
export interface Spot { /** metres inland, world height without mountains, mountain height, plants 0..1, wash 0..1 */ s: number; B: number; A: number; veg: number; wet: number }
/** How many different scenes each map has. 10 x 128 m = 1.3 km before one returns; 10 has no common factor with the steps in sceneKind. */
export const SCENES: Record<MapId, number> = { pine: 10, coral: 10, redrock: 10, neon: 10, glacier: 10, sunken: 10, storm: 10 };
const RC = Math.cos(TILE_ROT) / TILE, RS = Math.sin(TILE_ROT) / TILE;

export class Land {
  readonly map: MapId; readonly seed: number; readonly path: Path; readonly biome: Biome; tile: Tile | null = null; readonly sd: number;
  constructor(map: MapId, seed: number) { const m = MAPS[map]; this.map = map; this.seed = seed; this.path = new Path(seed, m.path.amp, m.path.len); this.biome = BIOMES[map]; this.sd = seed * 17; }
  /** Half width of the water on one side (side = -1 left, 1 right). Never under 20 m. */
  shore(d: number, side: number): number {
    const m = MAPS[this.map].shore, k = this.sd + (side > 0 ? 500 : 900);
    if (this.map === 'neon') return placeShore(this.map, d, side, m.half + m.vary * Math.round(noise(d / 700, 0.5, k) * 1.6) * 0.5 * sstep(0, 1, 1));
    let w = m.half + m.vary * fbm(d / 210, 0.37, k, 3);
    if (this.map === 'pine' || this.map === 'glacier') w += 48 * sstep(0.12, 0.75, noise(d / 640, 3.1, k + 7)); // bays
    if (this.biome.land !== 'canyon' && this.biome.land !== 'islets') { const near = 28.5, k2 = this.reach(d, side); if (w > near) w += (near - w) * k2; }
    return placeShore(this.map, d, side, Math.max(this.map === 'redrock' ? 21 : 24, w)); // showpieces and hidden areas shape the shore (data/places.ts)
  }
  /** One built place per 128 m, left and right in turn, so there is always the next one in sight. Under 0 = none on this side. */
  private plot(cell: number, side: number): number {
    const k = this.biome.land; if (cell < 0 || k === 'none' || k === 'quay' || (((cell + this.seed) & 1) === 0 ? -1 : 1) !== side) return -1; return placeFree(this.map, side, cell * 128 + 50 + rnd2(cell, 3, this.sd + 62) * 28, cell * 128 + 13, cell * 128 + 115); // showpieces and hidden areas keep their own ground
  }
  /** Which of n scenes stands in a cell: a shuffled round, so the same one never comes back within n cells. */
  sceneKind(cell: number, n: number): number { const step = [1, 3, 7][this.seed % 3]; return (((cell * step + this.seed * 5) % n) + n) % n; }
  private spit = [new Map<number, number>(), new Map<number, number>()];
  /** 0..1: how much the shore reaches out here. Built places sit on small points of land, so they pass close by the boat. */
  private reach(d: number, side: number): number {
    const c = Math.floor(d / 128), m = this.spit[side > 0 ? 1 : 0]; let k = 0; for (let i = c - 1; i <= c + 1; i++) { let p = m.get(i); if (p === undefined) { p = this.plot(i, side); m.set(i, p); } if (p >= 0) { const q = (d - p) / 30; k = Math.max(k, Math.exp(-q * q)); } } return k;
  }
  /** Distance of the built place of a cell on one side, under 0 if there is none. */
  built(cell: number, side: number): number { const m = this.spit[side > 0 ? 1 : 0]; let p = m.get(cell); if (p === undefined) { p = this.plot(cell, side); m.set(cell, p); } return p; }
  /** Cabin in this 128 m cell on this side, if there is one: distance and metres inland of its middle. */
  site(cell: number, side: number): { d: number; s: number } | null {
    if (this.map !== 'pine' || this.sceneKind(cell, SCENES.pine) !== 0) return null; const d = this.plot(cell, side); return d < 0 ? null : { d, s: 11.5 };
  }
  /** The scene people left in this cell on this side: distance, metres inland of its front edge, which one it is. */
  scene(cell: number, side: number): { d: number; s: number; kind: number } | null {
    const d = this.plot(cell, side); if (d < 0) return null; const kind = this.sceneKind(cell, SCENES[this.map]); let s = 0; if (this.map === 'pine' && kind === 0) return null;
    if (this.biome.land === 'islets') { for (s = Math.round(25 - this.shore(d, side)); s < 40 && this.height(d, side, s) < 1.15; s += 1); }
    return { d, s, kind };
  }
  T(x: number, z: number): number {
    const t = this.tile; if (!t) return 0; const M = TILE_N - 1, u = (x * RC - z * RS) * TILE_N - 0.5, v = (x * RS + z * RC) * TILE_N - 0.5, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, h = t.h, i = (b & M) * TILE_N, j = ((b + 1) & M) * TILE_N, c = a & M, e = (a + 1) & M;
    return (h[i + c] * (1 - f) + h[i + e] * f) * (1 - g) + (h[j + c] * (1 - f) + h[j + e] * f) * g;
  }
  x(d: number, side: number, s: number) { return this.path.centre(d) + side * (this.shore(d, side) + s); }
  /** Metres the waterline moves in and out: small coves and tongues of ground. Fades out a few metres to both sides. */
  private edge(d: number, side: number, q: number): number { const k = sstep(-9, -1.5, q) * sstep(6, 1.5, q); return k > 0 ? k * (1.5 * noise(d / 11.5, side * 7.3, this.sd + 71) + 0.75 * noise(d / 4.6, side * 5.1, this.sd + 72)) * (1 - 0.6 * this.reach(d, side)) : 0; }
  /** Column q to a place. For most land q is s; walls (canyon, ice, quay) use q as a length along the profile. */
  place(d: number, side: number, q: number, o: Spot, shore = this.shore(d, side)): Spot {
    const bed = MAPS[this.map].shore.bed, S = this.sd + (side > 0 || q < 0 || this.biome.land === 'islets' ? 31 : 77); /* one seed for the bed, so both halves meet */ o.s = q; o.A = 0; o.veg = 0; o.wet = 0; o.B = 0;
    const X = side * (shore + q), P = placeLand(this.map, d, side, q), pk = P.k, lift = P.lift;
    switch (this.biome.land) {
      case 'mountain': {
        q += this.edge(d, side, q);
        if (q < 0) { o.B = bed * (1 - Math.exp(q / 13)) + (bed * 0.12) * noise(d / 17, X / 17, S) * sstep(0, -9, q) + 0.12 * noise(d / 3.1, X / 3.1, S) * sstep(0, -2, q); break; }
        const flat = 1 - 0.92 * this.reach(d, side) * sstep(48, 17, q), knoll = flat * sstep(0.1, 0.62, noise(d / 84, side * q / 95 + 9, S + 1)), hill = fbm(d / 130, X / 130, S + 2, 3);
        o.B = 0.95 * (1 - Math.exp(-q / 3.2)) + q * 0.035 + (0.5 + 0.5 * hill) * 9 * flat * sstep(4, 80, q) + knoll * (3 + 13 * eroded(d / 34, X / 34, S + 3, 4) + 9) * sstep(1.5, 22, q) * (1 - sstep(110, 190, q)) + 0.3 * noise(d / 6, X / 6, S) * sstep(0.5, 6, q) + sstep(70, 1100, q) * 170 + eroded(d / 420, X / 420, S + 5, 4) * 80 * sstep(90, 600, q);
        o.B += lift; o.A = 1220 * (0.62 + 0.55 * noise(d / 1900, side * 4.1, S + 6)) * Math.pow(sstep(60, 1500, q), 1.15);
        o.veg = sstep(-0.42, 0.12, fbm(d / 120, X / 120, S + 8, 3)) * sstep(2.5, 11, q); break;
      }
      case 'islets': {
        const w = 26 * noise(d / 70, X / 70, S), a = Math.max(noise((d + w) / 215, X / 150 + 3, S + 1) * 1.25, noise(d / 520 + 7, X / 420, S + 2) * 1.35 - 0.05) - 0.34 * (1 - sstep(0, 70, q)), far = sstep(260, 700, q);
        const land = 1.05 * this.reach(d, side) * Math.exp(-(((q + shore - 42) / 17) ** 2)), isle0 = a + (Math.max(a, 0.44) - a) * Math.min(1, land) - 0.3 + 0.05 * fbm(d / 26, X / 26, S + 3, 3), isle = pk > 0 ? isle0 + pk * Math.pow(sstep(-27 + 8 * noise(d / 14, 5, S), 5, q), 1.5) * Math.max(0, 0.24 * sstep(-2, 9, q) - 0.12 - 0.5 * sstep(45, 110, q) + 0.08 * noise(d / 31, X / 31, S + 21) - isle0) : isle0, k = sstep(-0.26, 0.05, isle);
        const reef = (0.5 + 0.5 * fbm(d / 21, X / 21, S + 4, 4)) * sstep(-0.15, 0.4, noise(d / 60, X / 60, S + 5));
        o.B = bed * (1 - 0.42 * sstep(14, 70, Math.abs(X))) * (1 - k) + (isle > -0.03 ? 1 : 0) * 0 + k * (-0.35 + 1.9 * sstep(-0.04, 0.09, isle) + 3.2 * sstep(0.06, 0.5, isle) + far * 95 * sstep(0.1, 0.8, isle) * (0.6 + 0.6 * fbm(d / 140, X / 140, S + 6, 4))) + reef * 1.25 * (1 - sstep(-0.12, 0, isle)) + 0.1 * noise(d / 4, X / 4, S);
        if (q < 0) o.B += (Math.min(o.B, -0.9 * sstep(0, -14, q) - 0.15 + reef * 0.2) - o.B) * sstep(0.22, 0.03, land);
        o.veg = sstep(0.05, 0.16, isle); o.wet = reef * (1 - k); break;
      }
      case 'canyon': {
        if (q < 4) q += this.edge(d, side, q) * sstep(4, 2, q);
        if (q < 0) { o.B = bed * (1 - Math.exp(q / 7)) + 0.35 * noise(d / 5, X / 5, S) * sstep(0, -5, q); break; }
        const bar = (4 + 15 * sstep(-0.25, 0.6, noise(d / 105, side * 3, S + 1))) * (1 - 0.82 * pk); // sand bank before the wall
        if (q < bar) { o.B = 0.7 * (1 - Math.exp(-q / 1.6)) + q * 0.11 + 0.35 * noise(d / 7, X / 7, S); o.veg = sstep(1.5, 5, q); break; }
        const top = 74 + 34 * noise(d / 330, side * 2, S + 2), w = q - bar, tal = 5 + 5 * noise(d / 38, 1, S + 3), y0 = 0.7 + bar * 0.11;
        let h = 0, l = 0;
        if (w < tal * 1.5) { h = w * 0.62; l = w * 0.8; } else { h = tal * 0.93 + (w - tal * 1.5); l = tal * 1.2; }
        const H = Math.min(h, top), wy = H + 3.2 * noise(d / 95, H / 60, S + 4);
        // hard bands stand proud, soft bands cut in and step back
        const band = noise(wy / 7.5, 2.2, 5) * 1.5 + noise(wy / 2.3, 8.2, 6) * 0.7, step = 7 * sstep(17, 19.5, wy) + 9 * sstep(43, 46, wy) + 6 * sstep(66, 68, wy), up = sstep(tal * 0.5, tal * 1.6, w);
        const but = 11 * noise(d / 74, H / 210, S + 5) + 5.5 * noise(d / 27, H / 110, S + 6), flute = 2.6 * Math.pow(1 - Math.abs(noise(d / 11 + noise(H / 24, d / 40, S) * 0.5, H / 90, S + 7)), 3) - 1;
        o.s = Math.max(bar + l * 0.6, bar + l + (step + H * 0.045 - band * 1.3 + but + flute * (0.6 + 0.4 * band)) * up); o.B = y0 + H; o.veg = 0; o.wet = H / 110;
        if (h > top) { const e = h - top; o.s += e; o.B += 2.6 * eroded(d / 40, X / 40, S + 8, 3) + e * 0.05 + mesa(210 * sstep(60, 520, e) * sstep(0.02, 0.5, noise(d / 640, (o.s / 520) * side, S + 9) + 0.1 * fbm(d / 120, o.s / 120, S + 12, 3)) * (1.1 + 0.5 * noise(d / 1500, 3, S + 13))) + 14 * fbm(d / 90, o.s / 90, S + 11, 3) * sstep(10, 160, e); o.veg = 0.55; o.wet = Math.min(1, o.B / 330); }
        break;
      }
      case 'ice': {
        const f = Math.max(pk, sstep(-0.12, 0.2, noise(d / 520, side * 2.4, S + 1)) * sstep(0.45, 0.08, this.reach(d, side))), top = 3 + f * (30 + 14 * noise(d / 150, 4, S + 2)); // wall height: low snowy shore to tall ice front
        if (f < 0.5) q += this.edge(d, side, q) * (1 - 2 * f) * sstep(5, 3, q); if (q < 0) { o.B = bed * (1 - Math.exp(q / 9)); break; }
        const base = (1 - f) * 7, w = q - base; if (w < 0) { o.B = 0.6 * (1 - Math.exp(-q)) + q * 0.1; o.veg = 0; break; }
        // the front breaks off in shells: hollows of 15, 6 and 3 m with sharp ridges between them, some deep cracks, a lip where the water eats in
        const h = Math.min(w, top), but = 12 * noise(d / 62, h / 160, S + 3) + 6 * noise(d / 21, h / 80, S + 4), crack = -8 * Math.pow(1 - Math.abs(noise(d / 17 + 0.5 * noise(h / 13, d / 30, S), h / 70, S + 5)), 9) - 2.5 * Math.pow(1 - Math.abs(noise(d / 6.3 + 0.3 * noise(h / 7, 3, S), h / 25, S + 15)), 8), lie = d / 40, shell = 5.2 * shells(d / 15.5, h / 12 + lie, S + 6) + 2.5 * shells(d / 6.4 + 0.2 * noise(h / 6, 5, S), h / 5 + lie * 2, S + 7) + 0.9 * shells(d / 3.1, h / 2.7, S + 9), k = Math.min(1, f * 1.8);
        o.s = base + Math.max(0.2, f * (but + 11 - crack * 0.6) + k * (shell - 3.2 + 1.6 * Math.exp(-Math.pow((h - 1.2) / 1.1, 2))) + h * (0.1 + (1 - f) * 2.2)); o.B = 0.5 + h; o.wet = Math.min(1, -crack / 8) * f; o.veg = f; // veg = how much is ice, for the shader
        if (w > top) { const e = w - top; o.s += e; const cre = Math.pow(1 - Math.abs(noise(d / 23 + e / 60, e / 15, S + 8)), 9); o.B += f * (-9 * cre * sstep(3, 12, e) * (1 - sstep(160, 420, e)) + 4 * fbm(d / 24, e / 24, S + 9, 3)) + e * 0.055 + 90 * sstep(60, 900, e); o.A = 1350 * (0.66 + 0.5 * noise(d / 1700, side * 3.3, S + 10)) * Math.pow(sstep(50, 1500, e), 1.1); o.veg = f * (1 - sstep(120, 480, e)); }
        break;
      }
      case 'quay': {
        if (q < 0) { o.B = bed; break; }
        o.s = Math.max(0, q - 2.6); o.B = q < 2.6 ? bed + (q / 2.6) * (2.3 - bed) : 2.3; if (q > 2.3 && q < 2.9) o.B = 2.3; break;
      }
      case 'ruins': {
        const mound = noise(d / 62, X / 52, S + 1), flood = noise(d / 150, X / 110 + 4, S + 2);
        q += this.edge(d, side, q);
        o.B = q < 0 ? bed * (1 - Math.exp(q / 9)) + 0.5 * noise(d / 9, X / 9, S) * sstep(0, -8, q) : 0.8 * (1 - Math.exp(-q / 2.6)) + mound * 1.9 * sstep(1, 16, q) - 2.6 * sstep(0.15, 0.5, flood) * sstep(4, 18, q) * (1 - sstep(120, 260, q)) + sstep(60, 420, q) * 34 + 20 * fbm(d / 190, X / 190, S + 3, 4) * sstep(60, 300, q) + 0.25 * noise(d / 5, X / 5, S) + lift;
        o.A = 330 * sstep(200, 1500, q); o.veg = q > 0 ? sstep(-0.5, 0.05, fbm(d / 80, X / 80, S + 8, 3)) * sstep(0.5, 6, q) : 0; break;
      }
    }
    return o;
  }
  /** Ground height at a distance and an offset inland. Mountains included. */
  height(d: number, side: number, q: number): number { const o = this.place(d, side, q, tmp); return o.B + o.A * this.T(this.x(d, side, o.s), -d); }
  private cols: number[] | null = null; private grid = new Map<number, Float64Array>();
  /** One corner of the finest ground mesh: where it stands across the river and how high. Kept, because neighbours ask again. */
  private corner(i: number, j: number, side: number, o: Float64Array, at: number) {
    const C = this.cols!, n = C.length, rows = nearRows(this.biome.land), b = Math.floor(i / rows), key = b * 2 + (side > 0 ? 1 : 0); let g = this.grid.get(key);
    if (!g) { if (this.grid.size > 12) this.grid.delete(this.grid.keys().next().value!); this.grid.set(key, (g = new Float64Array(rows * n * 2).fill(NaN))); }
    const k = ((i - b * rows) * n + j) * 2; if (g[k] !== g[k]) { const d = (i * 128) / rows, sh = this.shore(d, side), q = C[j] < 0 ? C[j] * sh : C[j]; this.place(d, side, q, tmp, sh); const x = this.path.centre(d) + side * (sh + tmp.s); g[k] = x; g[k + 1] = tmp.B + tmp.A * this.T(x, -d); }
    o[at] = g[k]; o[at + 1] = g[k + 1];
  }
  /** Ground height as it is really drawn: on the triangles of the finest mesh, which cut the tops off small bumps. Whatever stands on the ground uses this one. */
  drawn(d: number, side: number, q: number): number {
    if (this.biome.land === 'none') return this.height(d, side, q); if (!this.cols) { const c = columns(this.biome.land); this.cols = [...c.bed.map((b) => -b), ...c.near]; }
    const C = this.cols, sh = this.shore(d, side), want = this.place(d, side, q, tmp, sh), x = this.path.centre(d) + side * (sh + want.s), exact = want.B + want.A * this.T(x, -d); if (q >= C[C.length - 1] - 2) return exact;
    const rows = nearRows(this.biome.land), v = (d * rows) / 128, i = Math.floor(v), f = v - i; let j = 0; while (j < C.length - 2 && (C[j + 1] < 0 ? C[j + 1] * sh : C[j + 1]) <= q) j++;
    let best = exact, gap = 1e9; for (let k = Math.max(0, j - 2); k <= Math.min(C.length - 2, j + 2); k++) {
      this.corner(i, k, side, box, 0); this.corner(i, k + 1, side, box, 2); this.corner(i + 1, k, side, box, 4); this.corner(i + 1, k + 1, side, box, 6);
      const ax = box[0] + (box[4] - box[0]) * f, ay = box[1] + (box[5] - box[1]) * f, bx = box[2] + (box[6] - box[2]) * f, by = box[3] + (box[7] - box[3]) * f, mx = box[2] + (box[4] - box[2]) * f, my = box[3] + (box[5] - box[3]) * f;
      for (let t = 0; t < 2; t++) { const px = t ? mx : ax, py = t ? my : ay, qx = t ? bx : mx, qy = t ? by : my, u = (x - px) / (qx - px || 1e-9); if (u < -1e-6 || u > 1 + 1e-6) continue; const y = py + (qy - py) * u, e = Math.abs(y - exact); if (e < gap) { gap = e; best = y; } }
    }
    return best;
  }
}
/** Shell-shaped breaks: about 0 on the sharp ridges between them, up to 1 deep in the hollows. */
function shells(a: number, b: number, s: number): number { const ia = Math.floor(a), ib = Math.floor(b); let best = 9; for (let i = ia - 1; i <= ia + 1; i++) for (let j = ib - 1; j <= ib + 1; j++) { const da = a - i - 0.15 - 0.7 * rnd2(i, j, s), db = b - j - 0.15 - 0.7 * rnd2(i, j, s + 31), q = da * da + db * db + 0.4 * rnd2(i, j, s + 62) + 0.6 * (da * (rnd2(i, j, s + 93) - 0.5) + db * (rnd2(i, j, s + 124) - 0.5)); if (q < best) best = q; } return 1 - best; }
/** Steps a smooth hill into cliff bands with scree between. */
const mesa = (h: number) => { const q = h / 52, k = Math.floor(q), f = q - k; return 52 * (k + 0.3 * f + 0.7 * sstep(0.42, 0.62, f)); };
/** Rows of the finest mesh in 128 m. */
export const nearRows = (land: Land['biome']['land']): number => (land === 'canyon' || land === 'ice' ? 112 : 96);
const box = new Float64Array(8);
const tmp: Spot = { s: 0, B: 0, A: 0, veg: 0, wet: 0 };
/** Column positions of the near strip (metres), from mid-river to far inland, then the outer blocks. Lengths are 4n+1. */
export function columns(land: Land['biome']['land']): { bed: number[]; near: number[]; outer: number[] } {
  // sand bars lie anywhere between the shores of Coral, so there the bed is as fine as a beach
  const bed = land === 'islets' ? [1, 0.9, 0.8, 0.71, 0.63, 0.56, 0.5, 0.44, 0.385, 0.335, 0.29, 0.245, 0.2, 0.16, 0.12, 0.085, 0.055, 0.025] : [1, 0.8, 0.62, 0.47, 0.35, 0.26, 0.19, 0.135, 0.095, 0.064, 0.04, 0.02], near = [0], outer: number[] = [];
  const wall = land === 'canyon' || land === 'ice'; let step = land === 'quay' ? 0.65 : 0.5; const reach = land === 'canyon' ? 330 : land === 'ice' ? 260 : 210;
  while (near[near.length - 1] < reach) { const q = near[near.length - 1]; if (wall) step = q < 130 && land === 'canyon' ? 1.3 : q < 60 ? 0.8 : step * 1.1; else step *= 1.052; near.push(q + step); }
  while ((near.length + bed.length - 1) % 4) near.push(near[near.length - 1] + step);
  let q = near[near.length - 1] - 6, s = wall ? 13 : 10; while (q < 3300) { outer.push(q); q += s; s = Math.min(90, s * 1.036); } while ((outer.length - 1) % 4) { outer.push(q); q += s; }
  return { bed, near, outer };
}
export { clamp, rnd2 };
