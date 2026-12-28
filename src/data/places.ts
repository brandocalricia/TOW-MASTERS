// Where the showpieces and hidden areas stand, and how the shore makes room for them. Pure and seedless, so the world generator,
// the terrain worker and the scenery all agree. Land only calls placeShore/placeLand; everything map-specific is in here.
import { MAPS, type MapId } from './maps.ts';

/** Distance of a hidden area's middle from the boat's line, and how far past the marker it sits. */
export const AREA_OUT = 26.5, AREA_AHEAD = 7, AREA_CELL = 1300;
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Middle of the showpiece zone nearest to d (NaN if there is none). */
export function showAt(map: MapId, d: number): number { const e = MAPS[map].showpiece.every, D = Math.round((d + 350) / e) * e - 350; return D >= 450 ? D : NaN; }
/** Marker distance of the hidden area nearest to d (NaN if there is none). Its variant is areaVariant(): 0 stands left, 1 right. */
export function areaAt(map: MapId, d: number): number {
  const e = MAPS[map].showpiece.every, m = (e % AREA_CELL === 0 ? 5 : 9) * 100 + 74, j = Math.round((d - m) / AREA_CELL), D = j * AREA_CELL + m;
  return j < 0 || showAt(map, D) === D - 24 ? NaN : D;
}
export const areaVariant = (d: number) => Math.floor(d / AREA_CELL) % 2;

/** Half width of the water once the shore has made room. w = what it would have been. */
export function placeShore(map: MapId, d: number, side: number, w: number): number {
  if (map === 'storm') return w;
  const y = d - showAt(map, d), a = Math.abs(y);
  if (a < 160) {
    if (map === 'pine') w = mix(w, 20.5 + 9 * (1 - Math.exp(-(((y - 8) / 27) ** 4))), 1 - ss(42, 125, a));
    else if (map === 'redrock') w = mix(w, 21.5 + 12 * Math.min(1, a / 72) ** 2.6, 1 - ss(72, 130, a));
    else if (map === 'glacier' && side > 0) w = mix(w, 42 + 14 * (Math.min(a, 95) / 95) ** 2, 1 - ss(95, 155, a));
    else if (map === 'neon') w = a < 72 ? 29.5 : w;
    else if (map === 'sunken') w = mix(w, 25.5, 1 - ss(46, 100, a));
  }
  const D = areaAt(map, d), q = Math.abs(d - D - AREA_AHEAD);
  if (q < 150 && side === (areaVariant(D) ? 1 : -1)) {
    if (map === 'neon') return q < 40 ? AREA_OUT + 8 : w;
    // two headlands close in on the river, and the pocket lies in the notch between them
    w = mix(w, 23.5, 1 - ss(34, 120, q)); w = map === 'redrock' ? mix(w, AREA_OUT + 10, 1 - ss(11, 21, q)) : mix(w, AREA_OUT + 6.5, 1 - ss(9, 20, q));
  }
  return w;
}
export interface Shape { /** 0..1: how much this ground belongs to a place */ k: number; /** metres of hill wanted here (added under the natural shape) */ lift: number }
const out: Shape = { k: 0, lift: 0 };
/** Ground behind a place, q metres inland. */
export function placeLand(map: MapId, d: number, side: number, q: number): Shape {
  out.k = 0; out.lift = 0; if (map === 'storm' || map === 'neon') return out;
  const y = d - showAt(map, d), a = Math.abs(y);
  if (a < 150 && !(map === 'glacier' && side < 0)) {
    if (map === 'pine') { const e = Math.exp(-(((y - 8) / 34) ** 4)); out.k = 1 - ss(42, 125, a); out.lift = out.k * (3 + 14.5 * e) * ss(0.5, 9, q) * (1 - ss(40, 150, q)); }
    else if (map !== 'coral') out.k = map === 'redrock' ? 1 - ss(74, 125, a) : map === 'glacier' ? 1 - ss(90, 150, a) : 1 - ss(46, 90, a);
  }
  const D = areaAt(map, d), p = Math.abs(d - D - AREA_AHEAD);
  if (p < 130 && side === (areaVariant(D) ? 1 : -1)) {
    const k = 1 - ss(36, 105, p); if (k > out.k) out.k = k;
    const hill = map === 'pine' ? 8 : map === 'sunken' ? 3 : 0; out.lift = Math.max(out.lift, k * hill * ss(1, 16, q) * (1 - ss(40, 120, q)));
  }
  return out;
}
/** True where a place stands, so no tree, cabin, ruin or building may. u = metres from the boat's line, r = size of the thing. */
export function placeTaken(map: MapId, d: number, u: number, r = 0): boolean {
  const a = Math.abs(d - showAt(map, d)), x = Math.abs(u);
  if (map === 'pine' && a < 47 + r && x < 40 + r) return true;
  if (map === 'sunken' && a < 50 + r && x < 27 + r) return true;
  if (map === 'neon' && a < 9 + r && x < 100 + r) return true;
  if (map === 'glacier' && u > 0 && a < 96 && x < 90) return true;
  if (map === 'redrock' && a < 76 + r && x < 45 + r) return true;
  const D = areaAt(map, d + 0), dd = d - D - AREA_AHEAD, du = u - (areaVariant(D) ? AREA_OUT : -AREA_OUT);
  return dd * dd + du * du < (12 + r) ** 2;
}
/** Half length of a showpiece's bank on one side, 0 where it stands free. */
const bank = (map: MapId, side: number) => (map === 'pine' ? 47 : map === 'redrock' ? 74 : map === 'glacier' && side > 0 ? 97 : map === 'sunken' ? 50 : 0);
/** Nearest distance to `want` between lo and hi where a shore scene (r metres to each side) leaves showpieces, hidden areas and their markers alone; -1 if there is none. */
export function placeFree(map: MapId, side: number, want: number, lo: number, hi: number, r = 15): number {
  const ok = (d: number) => { const b = bank(map, side); if (b && Math.abs(d - showAt(map, d)) < b + r) return false; const D = areaAt(map, d), y = d - D - AREA_AHEAD; return !(side === (areaVariant(D) ? 1 : -1) && y > -82 - r * 0.4 && y < 19 + r); };
  for (let e = 0; e <= hi - lo; e += 4) { if (want + e <= hi && ok(want + e)) return want + e; if (want - e >= lo && ok(want - e)) return want - e; } return -1;
}
