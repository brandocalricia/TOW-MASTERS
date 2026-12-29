// Where big things may be: pure functions for the paths of the sea monster, the whale, the ghost ship and every other rare sight.
// All of them measure the real river first and keep 3 m of water between any part of a body and the shore. tests/eventpaths.test.ts walks them.
import { AREA_AHEAD, areaAt, areaVariant, showAt } from '../data/places.ts'; import { clamp, mulberry32, smoothstep as ss } from '../core/rng.ts'; import type { Land } from './landHeight.ts';

/** The banks of the river being ridden, measured once every BANK metres and shared by everybody who asks. */ const BANK = 4, banks = { map: '', seed: NaN, at: new Float64Array(1024).fill(-1e9), u: new Float64Array(1024) };
export const SPARE = 3, /** the rider never leaves this lane, metres to each side */ LANE = 14.6;
/** The river as an animal sees it: how far it may go to each side, and what hangs over the water. */
export class River {
  readonly land: Land; constructor(land: Land) { this.land = land; }
  /** Metres from the boat's line to the first ground with less than a metre of water over it, on one side: the shore, or on Coral a sand islet that stands in the middle of the water. */
  bank(d: number, side: number): number {
    const L = this.land, sh = L.shore(d, side); if (L.biome.land !== 'islets') return sh; const c = Math.floor(d / BANK); return Math.min(sh, this.cell(c, side), this.cell(c + 1, side));
  }
  private cell(c: number, side: number): number {
    const L = this.land; if (banks.map !== L.map || banks.seed !== L.seed) { banks.map = L.map; banks.seed = L.seed; banks.at.fill(-1e9); }
    const k = (((c % 512) + 512) % 512) * 2 + (side > 0 ? 1 : 0); if (banks.at[k] === c) return banks.u[k]; const d = c * BANK, sh = L.shore(d, side); let u = 6; while (u < 80 && u < sh && L.height(d, side, u - sh) < -1) u += u < 24 ? 1 : 2;
    banks.at[k] = c; return (banks.u[k] = u >= 80 || u >= sh ? sh : u - (u <= 24 ? 1 : 2));
  }
  private warm = 0;
  /** Measures the next few metres of the coming 900 m, one short piece per picture, so that no plan has to measure them all at once. */
  ahead(d: number) { if (this.land.biome.land !== 'islets') return; const c = Math.floor(d / BANK); if (this.warm < c || this.warm > c + 225) this.warm = c; if (this.warm < c + 225) { this.cell(this.warm, 1); this.cell(this.warm, -1); this.warm++; } }
  /** Metres from the boat's line that a body may use on one side (3 m short of the shore, less where jetties, boats and hidden areas reach out). */
  room(d: number, side: number): number {
    const L = this.land; let r = Math.min(L.shore(d, side) - SPARE, this.bank(d, side) - 1); const c = Math.floor(d / 128);
    for (let i = c - 1; i <= c + 1; i++) { const p = L.built(i, side); if (p >= 0) r = Math.min(r, Math.max(L.shore(d, side) - SPARE - 8 * (1 - ss(24, 44, Math.abs(d - p))), 14)); }
    const A = areaAt(L.map, d); if (side === (areaVariant(A) ? 1 : -1)) { const y = Math.abs(d - A - AREA_AHEAD); if (y < 40) r = Math.min(r, 14 + 26 * ss(22, 40, y)); }
    return r;
  }
  /** Least room between two distances. */
  least(d0: number, d1: number, side: number): number { let r = 1e9; const a = Math.min(d0, d1), b = Math.max(d0, d1), n = Math.max(1, Math.ceil((b - a) / 5)); for (let i = 0; i <= n; i++) r = Math.min(r, this.room(a + ((b - a) * i) / n, side)); return r; }
  /** True where a rock arch, rope bridge or showpiece spans the river. */
  covered(d: number, r = 0): boolean {
    const L = this.land, y = Math.abs(d - showAt(L.map, d)), h = L.map === 'pine' ? 40 : L.map === 'redrock' ? 80 : L.map === 'neon' ? 14 : L.map === 'sunken' ? 56 : L.map === 'glacier' ? 60 : 0; if (h && y < h + r) return true;
    if (L.map !== 'redrock') return false; const c = Math.floor(d / 128);
    for (let i = c - 1; i <= c + 1; i++) { if (i > 2 && i % 9 === 5 && Math.abs(d - i * 128 - 64) < 13 + r) return true; for (const s of [-1, 1]) { const q = L.built(i, s); if (q >= 0 && L.sceneKind(i, 10) === 7 && Math.abs(d - q) < 5 + r) return true; } } return false;
  }
  coveredBetween(a: number, b: number): boolean { for (let d = Math.min(a, b); d <= Math.max(a, b); d += 6) if (this.covered(d)) return true; return false; }
}

/** A leap along the river: enters at s = 0, comes down at s = 1. dir 1 = away from the rider, -1 = toward the rider. */
export interface Leap { d0: number; len: number; dir: 1 | -1; u0: number; u1: number; h: number; time: number; /** half width of the body with its fins */ half: number; /** how much of the path the body covers */ body: number }
export interface Spot3 { d: number; u: number; y: number }
export const leapAt = (l: Leap, s: number, o: Spot3): Spot3 => { const q = clamp(s, -0.06, 1.06); o.d = l.d0 + l.dir * l.len * q; o.u = l.u0 + (l.u1 - l.u0) * q; o.y = l.h * (1 - (2 * s - 1) ** 2) - 3 - (s < 0 ? 4 - s * 26 : s > 1 ? 4 + (s - 1) * 26 : 0); return o; };
const o1: Spot3 = { d: 0, u: 0, y: 0 };
const leapFits = (w: River, l: Leap, avoid: readonly { d: number; u: number }[]) => {
  const e = l.d0 + l.dir * l.len; if (w.coveredBetween(l.d0 - l.dir * 5, e + l.dir * 5)) return false;
  for (let i = -3; i <= 51; i++) { leapAt(l, i / 48, o1); if (o1.u + l.half + 0.4 > w.room(o1.d, 1) || -o1.u + l.half + 0.4 > w.room(o1.d, -1)) return false; }
  for (const p of avoid) if ((Math.abs(p.d - l.d0) < 11 && Math.abs(p.u - l.u0) < 7) || (Math.abs(p.d - e) < 11 && Math.abs(p.u - l.u1) < 7)) return false; return true;
};
/** Finds a leap ahead of `boat` that fits the river, starting with the wish and going smaller and further on. null = nowhere: dive instead. */
export function planLeap(w: River, boat: number, speed: number, r: () => number, avoid: readonly { d: number; u: number }[] = [], size = 1): Leap | null {
  const dir = r() < 0.6 ? 1 : -1, sg = r() < 0.5 ? -1 : 1, wish = 13 + 9 * r(), slant = 0.2 + 0.8 * r(), long = 46 + 22 * r();
  // best of all: beside the boat and the rider, outside their lane, keeping pace with them
  for (const k of [1, 0.8, 0.62]) for (const g of [sg, -sg]) for (let off = 0; off <= 36; off += 6) {
    const len = long * (0.55 + 0.45 * k), h = wish * k, time = 1.9 + len / 50, half = 3.5 * size, d0 = dir > 0 ? boat - 4 + off : boat + speed * time * 0.6 + 12 + off + len, U = (d: number) => Math.min(w.least(d - 4, d + 4, g) - half - 0.5, 27), a = U(d0), b = U(d0 + dir * len), out = LANE + half; if (a < out || b < out) continue;
    const u0 = g * (out + (a - out) * r()), u1 = g * (out + (b - out) * r()), l: Leap = { d0, len, dir, u0, u1, h, time, half, body: Math.min(0.78, (37 * size) / (Math.hypot(len, u1 - u0) + (h * h * 1.6) / len)) }; if (leapFits(w, l, avoid)) return l;
  }
  for (const k of [1, 0.8, 0.62, 0.45]) {
    const len = long * (0.55 + 0.45 * k), h = wish * k, time = 1.9 + len / 50, half = 3.5 * size;
    for (let off = 0; off <= 96; off += 8) for (const g of [sg, -sg]) {
const tail = speed * time * 1.78 + 9, d0 = boat + off + (dir > 0 ? Math.max(speed * time * 0.78 + 9, tail - len) : tail + len), e = d0 + dir * len, U = (d: number, s: number) => Math.min(w.least(d - 4, d + 4, s) - half, 24);
      const u0 = g * Math.max(0, U(d0, g)), u1 = -g * Math.max(0, U(e, -g)) * slant, arc = Math.hypot(len, u1 - u0) + (h * h * 1.6) / len, l: Leap = { d0, len, dir, u0, u1: clamp(u1, u0 - len * 0.4, u0 + len * 0.4), h, time, half, body: Math.min(0.78, (37 * size) / arc) };
      if (leapFits(w, l, avoid)) return l;
    }
  }
  return null;
}

/** One jump of the whale. */
export interface Breach { d: number; u: number; size: number; peak: number; side: number; yaw: number; wait: number; half: number }
export const BREACH = { rise: 1.6, air: 3.3 };
export function planBreach(w: River, boat: number, speed: number, r: () => number, side: number): Breach | null {
  const sizeW = 1.25 + 0.45 * r(), yawW = (r() < 0.5 ? -1 : 1) * (0.12 + 0.35 * r()), peak = 15 + 8 * r(), wait = 0.6 + 4 * r();
  for (const k of [1, 0.86, 0.74]) for (let off = 0; off <= 60; off += 10) for (const sd of [side, -side]) {
    const size = sizeW * k, yaw = yawW * k, half = size * (4.7 * Math.cos(yaw) + 7.5 * Math.sin(Math.abs(yaw))), d = boat + speed * (BREACH.rise + BREACH.air + 0.3) + 12 + off, len = 8 * size, room = w.least(d - len, d + len + 9, sd) - half; if (room < 2 || w.coveredBetween(d - len, d + len + 9)) continue;
    const n = boat + speed * 3.3 + 24 + off, by = Math.min(w.least(n - len, n + len + 9, sd) - half - 0.4, 34); if (by > LANE + half && !w.coveredBetween(n - len, n + len + 9)) return { d: n, u: sd * (LANE + half + (by - LANE - half) * r() * 0.6), size, peak: peak * (0.6 + 0.4 * k), side: sd, yaw, wait, half }; // wide water: right beside them
    if (w.least(d - len, d + len + 9, -sd) < half - Math.min(room, 18.5)) continue; return { d, u: sd * Math.min(room - 1.5, 17), size, peak: peak * (0.6 + 0.4 * k), side: sd, yaw, wait, half };
  }
  return null;
}

/** The whale that rolls at the surface beside the river on Coral and Glacier. It swims slowly ahead for `way` metres and then rests in place, so the water it needs is known before it shows itself. */
export interface Roll { d: number; u: number; /** least depth of water on its way */ depth: number }
export const ROLL = { /** with its fins spread */ half: 4.7, /** of the trunk alone */ trunk: 1.6, fore: 7.5, speed: 3, way: 100, /** water it needs under the trunk, and under the fins */ deep: 2.4, fins: 1.2 };
const ACROSS = [0, -ROLL.half, ROLL.half, -ROLL.trunk, ROLL.trunk, -3.2, 3.2];
/** Least depth of water under the trunk on its whole way, 0 where a fin or the trunk comes too close to the ground. */
function rollDepth(L: Land, a: number, b: number, s: number, u: number): number {
  let depth = 99; for (let step = 12; step >= 3; step -= 9) for (let x = a; x <= b + step; x += step) { const sh = L.shore(x, s); for (let i = 0; i < (step > 3 ? 3 : 7); i++) { const w = ACROSS[i], y = -Math.max(L.height(x, s, u + w - sh), step > 3 ? -99 : L.drawn(x, s, u + w - sh)), trunk = Math.abs(w) <= ROLL.trunk; if (y < (trunk ? ROLL.deep : ROLL.fins)) return 0; if (trunk) depth = Math.min(depth, y); } } // a quick look first, then every three metres
  return depth;
}
/** A place for one sighting from distance `d` on: its wish if the river has room for it, closer to the boat's line in narrow or shallow water, else the other side, else a little further on; null = no whale here. The riders' lane always stays free. */
export function planRoll(w: River, d: number, side: number, wish: number): Roll | null {
  const L = w.land; for (let off = 0; off <= 120; off += 40) for (const s of [side, -side]) {
    const a = d + off - ROLL.fore, b = d + off + ROLL.way + ROLL.fore; let shore = 1e9; for (let x = a; x <= b + 5; x += 5) shore = Math.min(shore, L.shore(x, s)); const far = Math.min(wish, shore - SPARE - ROLL.half - 0.5), near = LANE + ROLL.half + 0.6;
    for (let u = far; u >= near; u -= 5) { const depth = rollDepth(L, a, b, s, u); if (depth) return { d: d + off, u: s * u, depth }; }
  }
  return null;
}
/** Seals and ducks drift slowly outward; this is how far they may go. body: half their size. */
export const floatLane = (w: River, d: number, u: number, body: number) => { const s = u < 0 ? -1 : 1; return s * Math.max(LANE + body, Math.min(Math.abs(u), w.room(d, s) + SPARE - 1 - body)); };
/** Dolphins beside the rider, 0..8: how far out each one keeps. from, to: the stretch around their place where they can show. */
export const DOLPHIN = { half: 0.7, sway: 0.7, out: (i: number) => 15.4 + (i >> 1) * 1.2, from: -120, to: 212 };
/** How far each dolphin may come up at a distance: 1 in open water, 0 from a few metres before a sand bar in its lane to a few metres behind it, where it dives. Measured piece by piece while the place is still far ahead. */
export class DolphinWater {
  private n = Math.ceil((DOLPHIN.to - DOLPHIN.from) / BANK) + 1; private far = new Float32Array(this.n * 2); private open = new Float32Array(this.n * 9); private i = 1e9; private d0 = 0;
  place(d: number) { this.d0 = d + DOLPHIN.from; this.i = 0; }
  /** Measures `rows` more pieces of river. */
  step(w: River, rows: number) {
    const n = this.n; if (this.i > n) return; for (; rows > 0 && this.i < n; rows--, this.i++) for (let k = 0; k < 2; k++) this.far[this.i * 2 + k] = w.bank(this.d0 + this.i * BANK, k ? 1 : -1);
    if (this.i < n) return; this.i = n + 1;
    for (let o = 0; o < 9; o++) { const k = o % 2, need = DOLPHIN.out(o) + DOLPHIN.sway + DOLPHIN.half + 0.4; for (let i = 0; i < n; i++) { let near = 1e9; for (let j = Math.max(0, i - 9); j <= Math.min(n - 1, i + 9); j++) if (this.far[j * 2 + k] < need) near = Math.min(near, Math.abs(j - i) * BANK); this.open[i * 9 + o] = ss(6, 32, near); } }
  }
  up(o: number, d: number): number { const q = (d - this.d0) / BANK, i = Math.floor(q); if (this.i <= this.n || i < 0 || i >= this.n - 1) return 0; const a = this.open[i * 9 + o]; return a + (this.open[i * 9 + 9 + o] - a) * (q - i); }
}

/** The ghost ship keeps ahead of the boat, close to one shore, and only slides past where the river is wide. */
export const SHIP = { half: 7, fore: 21, aft: 14 };
export const shipRel = (k: number, seconds: number, passes: boolean) => (passes ? 170 - 260 * ss(0, seconds, k) : 150 - 92 * ss(0, 13, k) + 190 * ss(seconds - 13, seconds, k) ** 2);
export function shipLane(w: River, d: number, side: number): number { let a = 0; for (let i = -2; i <= 2; i++) a += Math.min(w.least(d + i * 7 - SHIP.aft - 14, d + i * 7 + SHIP.fore + 14, side), 40); return side * Math.max(0, Math.min(a / 5, w.least(d - SHIP.aft, d + SHIP.fore, side)) - SHIP.half); }
/** Room enough to pass the rider for the whole visit. */
export const shipPasses = (w: River, d: number, metres: number, side: number) => w.least(d - 60, d + metres, side) > 14.2 + SHIP.half * 2 + 2;

export const SAUCER = { half: 7.6 };
export const saucerLane = (w: River, d: number, u: number) => { const s = u < 0 ? -1 : 1; return s * Math.min(Math.abs(u), Math.max(0, w.least(d - 9, d + 9, s) - SAUCER.half)); };
/** Extra height that carries a flying thing over arches and bridges. */
export function hop(w: River, d: number): number { let h = 0; for (let e = -48; e <= 48; e += 8) if (w.covered(d + e)) h = Math.max(h, 1 - ss(12, 48, Math.abs(e))); return h * 46; }

/** Size and place of a jellyfish that wants to rise at `u`; size 0 = no water for it here. */
export function jellyAt(w: River, d: number, side: number, u: number, size: number, o: { u: number; s: number }) { const room = w.least(d - 6, d + 6, side) - 1.5, s = Math.min(size, (room - 14.4) / 2.6); if (s < 0.9) { o.u = 0; o.s = 0; return; } o.s = s; o.u = side * Math.max(14.4 + s * 1.25, Math.min(u, room - s * 1.25)); }
/** Keeps a small light over the water. */
export const overWater = (w: River, d: number, u: number, keep = 0.6) => { const s = u < 0 ? -1 : 1; return s * Math.min(Math.abs(u), Math.max(0, w.room(d, s) - keep)); };

/** The neck beside the river: metres from the boat's line for its foot and for the head; foot 0 = too narrow, stay under. */
export function neckLane(w: River, d: number, side: number, o: { foot: number; head: number }) { const a = w.least(d - 4, d + 16, side); o.foot = Math.min(25, a - 3.3); if (o.foot < 16.4) o.foot = 0; o.head = Math.min(21.5, a - 4.4); }
/** Half span of the arch it makes over the river, 0 = no room for one here. */
export const archSpan = (w: River, d: number) => { const s = Math.min(27, w.least(d - 5, d + 5, -1), w.least(d - 5, d + 5, 1)) - 4.2; return s < 17.2 || w.coveredBetween(d - 12, d + 12) ? 0 : s; };

/** What the monster does during a chase of `seconds`: rears up, rests, leaps, in an order and at times of its own. The last leap is the farewell. */
export interface Act { kind: 'rear' | 'leap'; at: number; len: number; side: number; strike: number; roar: number }
export function monsterActs(seed: number, seconds: number): Act[] {
  const r = mulberry32(seed ^ 0x51ab3), out: Act[] = []; let t = 0.2 + r() * 1.4, side = r() < 0.5 ? -1 : 1, leaps = 0;
  while (t < seconds - 8) { if (out.length && leaps < 2 && r() < 0.42) { out.push({ kind: 'leap', at: t, len: 6, side, strike: 0, roar: 0 }); leaps++; t += 6.2 + r() * 1.5; continue; } const len = Math.min(5.6 + r() * 5, seconds - 5 - t); if (len < 4.5) break; out.push({ kind: 'rear', at: t, len, side, strike: r() < 0.75 ? 0.52 + 0.25 * r() : 0, roar: 0.16 + 0.2 * r() }); t += len + 0.8 + r() * 2.2; side = r() < 0.65 ? -side : side; }
  return out;
}
