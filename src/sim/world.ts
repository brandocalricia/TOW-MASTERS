import { mulberry32, hash2, clamp, smoothstep, type Rng } from '../core/rng.ts';
import type { MapDef, SolidSkin } from '../data/maps.ts';
import { sizeSolid } from './solid.ts';

export type FeatureKind = 'ramp' | 'rail' | 'solid' | 'coin' | 'power' | 'item' | 'secret' | 'show';
export type PowerId = 'magnet' | 'boost' | 'slowmo' | 'shield';
export interface Feature {
  id: number; kind: FeatureKind; skin: string;
  /** distance forward of the centre, offset from the boat's line, base height */
  d: number; u: number; y: number;
  len: number; w: number; h: number; r: number;
  /** sideways metres per metre of boat travel (movers only) */
  rate: number;
  variant: number; spot: string; done: boolean;
  /** taken out of play by an event; the picture sinks away */
  hidden?: boolean;
  /** solids: outline of the drawn model at nine heights (sim/solid.ts); null for a plain cylinder */
  shape?: readonly number[] | null;
  /** solids: closest the rider has come */
  gap?: number;
}

/** How far behind the boat the rider usually is. Movers are timed around this. */
export const RIDER_LAG = 20;
export const CHUNK = 100;
export const REACH = 14;
/** Half the beam of the widest boat. */
const HULL = 2.1;

export const SOLID_SHAPE: Record<SolidSkin, { r: number; h: number }> = {
  buoy: { r: 0.55, h: 1.5 }, log: { r: 1.1, h: 0.5 }, rock: { r: 1.5, h: 1.3 }, dock: { r: 1.6, h: 1.0 }, canoe: { r: 1.3, h: 0.8 },
  sandbar: { r: 2.2, h: 0.35 }, catamaran: { r: 2.1, h: 3 }, reefpole: { r: 0.45, h: 2.4 }, pillar: { r: 1.5, h: 9 }, boulder: { r: 1.7, h: 1.6 },
  container: { r: 2.2, h: 1.7 }, channelmark: { r: 0.7, h: 2.6 }, jetski: { r: 1.1, h: 1.2 }, iceberg: { r: 2.2, h: 3.2 }, icefloe: { r: 1.4, h: 0.4 },
  column: { r: 0.9, h: 5 }, statue: { r: 1.2, h: 4 }, tree: { r: 0.9, h: 6 }, wreck: { r: 1.9, h: 1.5 }, mine: { r: 0.9, h: 1.1 }, spout: { r: 1.6, h: 30 }, duck: { r: 0.8, h: 0.8 }, ferry: { r: 4.7, h: 6 },
};

/** What a couch, a piano or a bathtub ploughs through. */
export const breaks = (skin: string): boolean => { const s = SOLID_SHAPE[skin as SolidSkin]; return !!s && s.r <= 1.35 && s.h <= 1.6; };
/** As far out as the rope lets a rider hang when the key is held. */
const OUTER = 14.2;

/** The ferry leaves its side of the river slowly and is under way when it matters: how far it still has to go, in metres of boat travel, never grows past this. So it stays on the water however early it is seen. */
export const FERRY_RUN = 42;
const run = (left: number) => (left > 0 ? FERRY_RUN * (1 - Math.exp(-left / FERRY_RUN)) : left);

export const SPOTS: Record<string, [string, string]> = {
  pine: ['Old Mill Kicker', 'Beaver Log'], coral: ['Parrot Slider', 'Cabana Pontoon'], redrock: ['Coyote Ledge', 'Keyhole Rail'],
  neon: ['Night Market Ramp', 'Barge 88'], glacier: ['Blue Tongue', 'Frostbite Rail'], sunken: ['Cathedral Steps', 'Rooftop Run'], storm: ['Widowmaker', 'Lost Mast'],
};

const POWERS: PowerId[] = ['magnet', 'boost', 'slowmo', 'magnet', 'boost', 'slowmo', 'boost', 'shield'];

/** 0..1 pressure. Rises over the first few minutes, in waves with breathers between. */
export function intensity(d: number, early = 1): number {
  const base = smoothstep(120, 3000 / early, d) * 0.85 + smoothstep(3000 / early, 9000 / early, d) * 0.3;
  const wave = 0.5 + 0.5 * Math.sin(d / 88 - 1.2);
  return clamp(0.12 + base * (0.45 + 0.65 * wave), 0, 1.15);
}

export class World {
  features: Feature[] = [];
  private next = 0;
  private uid = 1;
  private reach: Uint8Array = new Uint8Array(REACH * 2 + 1).fill(1);
  private reachD = 0;
  removedForFairness = 0;
  readonly map: MapDef; readonly seed: number; readonly hazards: boolean; readonly safeUntil: number; readonly together: boolean; /** last one riding: no lane may be safe for somebody who only waits */ readonly last: boolean;

  constructor(map: MapDef, seed: number, hazards = true, safeUntil = 150, together = false, last = false) {
    this.map = map; this.seed = seed; this.hazards = hazards; this.safeUntil = safeUntil; this.together = together; this.last = last;
  }

  /** Generates ahead of the boat and drops what is far behind. Returns newly made features. */
  ensure(d: number, ahead = 420): Feature[] {
    const fresh: Feature[] = [];
    while (this.next * CHUNK < d + ahead) {
      const f = this.makeChunk(this.next++);
      this.makeSurvivable(f);
      for (const x of f) { this.features.push(x); fresh.push(x); }
    }
    let cut = 0;
    while (cut < this.features.length && this.features[cut].d < d - 90) cut++;
    if (cut > 24) this.features.splice(0, cut);
    return fresh;
  }

  private f(kind: FeatureKind, skin: string, d: number, u: number, p: Partial<Feature> = {}): Feature {
    return { id: this.uid++, kind, skin, d, u, y: 0, len: 0, w: 0, h: 0, r: 0, rate: 0, variant: hash2(this.uid, this.seed) % 997, spot: '', done: false, ...p };
  }
  private solid(r: Rng, d: number, u: number): Feature {
    let total = 0; for (const s of this.map.solids) total += s[1];
    let pick = r() * total, skin: SolidSkin = this.map.solids[0][0];
    for (const s of this.map.solids) { pick -= s[1]; if (pick <= 0) { skin = s[0]; break; } }
    const sh = SOLID_SHAPE[skin];
    const f = sizeSolid(this.map.id, this.f('solid', skin, d, u, { r: sh.r, h: sh.h })), edge = 2.7 + f.r; // never on the boat's own line
    if (Math.abs(u) < edge) f.u = edge * (u < 0 ? -1 : 1);
    return f;
  }
  private coins(out: Feature[], d: number, u0: number, u1: number, n: number, y = 0, arc = 0) {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      out.push(this.f('coin', 'coin', d + i * 3.2, u0 + (u1 - u0) * t, { y: 0.9 + y + arc * Math.sin(t * Math.PI), r: 0.9 }));
    }
  }
  ramp(out: Feature[], r: Rng, d: number, u: number, spot = '') {
    const big = r() < 0.3;
    const len = big ? 8.5 : 6.5, h = big ? 2.3 : 1.6;
    out.push(this.f('ramp', this.map.ramp, d, u, { len, w: 4.4, h, spot }));
    this.coins(out, d + len * 0.5 + 4, u, u, 4, h + 0.6, 1.5);
  }
  rail(out: Feature[], r: Rng, d: number, u: number, spot = '') {
    const len = 16 + r() * 16;
    out.push(this.f('rail', this.map.rail, d, u, { len, w: 0.9, h: 0.95 + r() * 0.45, spot }));
    for (let i = 0; i < 4; i++) out.push(this.f('coin', 'coin', d - len / 2 + (len * (i + 0.7)) / 4.4, u, { y: 2.5, r: 0.9 }));
  }

  private makeChunk(ci: number): Feature[] {
    const r = mulberry32(hash2(this.seed, ci * 7919 + 13));
    const out: Feature[] = [];
    const d0 = ci * CHUNK;
    if (d0 + CHUNK <= 60) return out;
    const side = r() < 0.5 ? -1 : 1;
    const it = intensity(d0 + 50, this.map.early ?? 1) * this.map.density;
    const [spotRamp, spotRail] = SPOTS[this.map.id];
    const showEvery = this.map.showpiece.every;
    const showIdx = Math.floor((d0 + 700) / showEvery), showAt = showIdx * showEvery - 700 + 300;
    const inShow = showAt >= 400 && d0 <= showAt && showAt < d0 + CHUNK;
    const named = ci % 6 === 3;
    const danger = this.hazards && d0 >= this.safeUntil;

    if (inShow) {
      out.push(this.f('show', this.map.showpiece.id, d0 + 50, 0, { len: 90, w: 24 }));
      out.push(this.f('ramp', this.map.ramp, d0 + 46, side * 6.2, { len: 9, w: 6, h: 2.6, spot: this.map.showpiece.name }));
      this.coins(out, d0 + 55, side * 6.2, side * 6.2, 7, 3.6, 2.2);
      if (this.map.id === 'neon') out.push(this.f('rail', 'cable', d0 + 66, -side * 6.2, { len: 34, w: 0.9, h: 1.35, spot: this.map.showpiece.name }));
      return out.sort((a, b) => a.d - b.d);
    }
    // two half-sections per chunk
    for (let half = 0; half < 2; half++) {
      const d = d0 + half * 50 + 6;
      // The named ramp and the named rail of the map are always there, every sixth stretch: goals ask for them, so they must not be luck.
      const roll = named ? (r(), half ? 0.4 : 0.2) : r();
      const s = half ? -side : side;
      if (!named && (!danger || roll < 0.13 - 0.07 * it)) {
        const k = r();
        if (k < 0.4) this.ramp(out, r, d + 20, s * (5.6 + r() * 3));
        else if (k < 0.62) this.rail(out, r, d + 24, s * (5 + r() * 3.5));
        else this.coins(out, d + 8, s * 7, -s * 7, 9);
      } else if (roll < 0.34) {
        this.ramp(out, r, d + 14, s * (5.4 + r() * 3.4), named && half === 0 ? spotRamp : '');
        if (danger && r() < it) out.push(this.solid(r, d + 40, -s * (4 + r() * 6)));
        if (danger && r() < it * 0.7) out.push(this.solid(r, d + 18, -s * (4 + r() * 5)));
      } else if (roll < 0.52) {
        this.rail(out, r, d + 24, s * (4.8 + r() * 3.6), named && half === 1 ? spotRail : '');
        if (danger && r() < it * 0.8) out.push(this.solid(r, d + 26, -s * (4 + r() * 6)));
      } else if (roll < 0.7) { // slalom
        const n = 2 + Math.round(it * 2.4);
        for (let i = 0; i < n; i++) out.push(this.solid(r, d + 6 + (i * 40) / n, (i % 2 ? -s : s) * (3.6 + r() * 4.4)));
        this.coins(out, d + 10, s * 3, -s * 3, 5);
      } else if (roll < 0.84) { // drifting hazard that crosses the calm lane, so parking in the middle is not safe
        const n = it > 0.75 && r() < 0.5 ? 2 : 1; let free = -s; // the side the coins lead to
        for (let i = 0; i < n; i++) {
          let skin = this.map.movers[Math.floor(r() * this.map.movers.length)]; if (i && skin === 'ferry') skin = this.map.movers[0]; /* one ferry at a time */ const sh = SOLID_SHAPE[skin];
          const dir = i ? -s : s;
          // position when the rider arrives; while the boat passes it is still well outside the hull
          const ferry = skin === 'ferry', arrive = ferry ? -dir * (2.9 + r() * 1) : dir * r() * 1.2; // the long ferry has just put its bow over the calm lane; there is room ahead of it and more behind it
          const r2 = r();
          out.push(sizeSolid(this.map.id, this.f('solid', skin, d + 14 + i * 24, arrive, { r: sh.r, h: sh.h, rate: dir * (0.17 + sh.r * 0.045 + r2 * 0.05), variant: 1000 + (ferry ? hash2(this.seed, ci * 2 + half) % 3 : i) }))); if (ferry) free = s;
          // quick enough to have cleared the widest hull before its stern has gone by
          { const m = out[out.length - 1]; m.rate = dir * Math.max(Math.abs(m.rate), (Math.abs(arrive) + m.r + HULL + 0.2) / (RIDER_LAG - 3.2 - m.r)); if (ferry) m.rate = dir * ((m.r + HULL + 0.7 - Math.abs(arrive)) / run(RIDER_LAG - 3.2 - m.len / 2) + r2 * 0.03); }
        }
        this.coins(out, d + 12, free * 5, free * 8, 5); // a ferry lies over the other side, so the row leads round it
      } else { // scatter
        const n = 1 + Math.round(it * 3.4);
        for (let i = 0; i < n; i++) out.push(this.solid(r, d + r() * 44, (r() * 2 - 1) * 11.5));
      }
    }
    if (ci % 3 === 2) { /* the first after 250 m, near enough to the middle to be worth a turn */ const p = POWERS[Math.floor(r() * POWERS.length)]; out.push(this.f('power', this.together && p === 'slowmo' ? 'boost' : p, d0 + 48, (r() * 2 - 1) * 5.5, { y: 1.1, r: 1.1 })); }
    if (ci % 4 === 1 && ci > 3) out.push(this.f('item', 'item', d0 + 92, (r() < 0.5 ? -1 : 1) * (10 + r() * 2.5), { y: 1.1, r: 1.1, variant: Math.floor(ci / 4) % 5 }));
    // Hidden areas: a marker far out past two obstacles, needing a late, hard cut.
    if (ci % 13 === (showEvery % 1300 === 0 ? 5 : 9)) { // never the chunk the showpiece takes
      const a = Math.floor(ci / 13) % 2, sg = a ? 1 : -1;
      out.push(this.f('secret', this.map.areas[a], d0 + 74, sg * 13.4, { y: 1.2, r: 1.5, variant: a }));
      if (danger) out.push(this.solid(r, d0 + 60, sg * 9.4));
    }
    // Everywhere else the outermost lane is empty, and whoever holds one key hangs there for ever. One for each side every sixth stretch, so no course is safe by luck, and some more at random.
    if (this.last && danger) {
      const e = mulberry32(hash2(this.seed, ci * 6007 + 29)), hard = this.map.solids.filter((s) => !breaks(s[0])), uid = this.uid; this.uid = 1000000 + ci * 2; // numbers of their own: size and look follow the number, and the rest of the course stays as it is
      for (const sg of [-1, 1]) if ((e() < 0.03 + 0.08 * Math.min(1, it) || (ci + hash2(this.seed, 71 + sg)) % 6 === 0) && hard.length) {
        const skin = hard[Math.floor(e() * hard.length)][0], sh = SOLID_SHAPE[skin], f = sizeSolid(this.map.id, this.f('solid', skin, d0 + 10 + e() * 80, 0, { r: sh.r, h: sh.h })); f.u = sg * (OUTER - f.r * 0.4); out.push(f);
      }
      this.uid = uid;
    }
    // Clear solids that overlap ramps, rails, their landings, each other or a drifting thing's way, also those of the stretch before.
    const near = this.features.filter((p) => p.d + p.len / 2 > d0 - 50 && p.kind !== 'coin'), keep: Feature[] = [];
    const clash = (o: Feature, p: Feature) => {
      const long = (o.len + p.len) / 2, dd = Math.abs(o.d - p.d);
      if (o.skin === 'ferry' && (p.kind === 'ramp' || p.kind === 'rail') && o.d > p.d && o.d < p.d + p.len / 2 + (p.kind === 'ramp' ? 32 : 26) && Math.abs(o.u - p.u) < o.r + p.w / 2 + 1.4) return true; // too long to steer round after a landing
      if (p.kind === 'ramp') return o.rate ? dd < long + 1 : Math.abs(o.u - p.u) < p.w / 2 + o.r + 1.4 && o.d > p.d - 12 && o.d < p.d + 34;
      if (p.kind === 'rail') return o.rate ? dd < long + 1 : Math.abs(o.u - p.u) < o.r + 2 && o.d > p.d - p.len / 2 - 14 && o.d < p.d + p.len / 2 + 25 + o.len / 2;
      if (p.kind === 'secret') return Math.abs(o.u - p.u) < o.r + 1.6 && dd < 8;
      return p.kind === 'solid' && dd < long + 0.4 && (!!p.rate || !!o.rate || Math.abs(o.u - p.u) < o.r + p.r + 0.3);
    };
    for (const o of out) {
      if (o.kind === 'solid') { let bad = false; for (const p of near) if (clash(o, p)) { bad = true; break; } if (!bad) for (const p of out) { if (p === o) continue; if (p.kind === 'solid' && !p.rate && !keep.includes(p)) continue; if (p.kind === 'solid' && p.rate && o.rate) continue; if (clash(o, p) && !(o.rate && p.kind === 'solid')) { bad = true; break; } } if (bad) continue; }
      keep.push(o);
    }
    return keep.sort((a, b) => a.d - b.d);
  }

  /** Sideways offset right now. Movers slide as the boat advances. */
  static offsetAt(f: Feature, boatD: number): number {
    if (f.rate === 0) return f.u; const left = f.d + RIDER_LAG - boatD; return f.u - f.rate * (f.skin === 'ferry' ? run(left) : left);
  }

  /**
   * Walks every reachable sideways lane through the chunk at a gentle cutting speed. If the reachable set would run
   * dry, or a reachable lane becomes a trap for most lanes, the blocking hazard is removed.
   */
  private makeSurvivable(chunk: Feature[]): void {
    const step = 2, n = REACH * 2 + 1;
    const solids = chunk.filter((f) => f.kind === 'solid');
    const end = this.next * CHUNK;
    const lanePerStep = (4.2 * step) / 15; // 4.2 m/s sideways at 15 m/s forward, well below any gear's ability
    let credit = 0;
    for (let d = this.reachD; d < end; d += step) {
      credit += lanePerStep;
      if (credit >= 1) {
        credit -= 1;
        const nx = this.reach.slice();
        for (let i = 0; i < n; i++) if (this.reach[i]) { if (i) nx[i - 1] = 1; if (i < n - 1) nx[i + 1] = 1; }
        this.reach = nx;
      }
      for (const s of solids) {
        if (s.done || Math.abs(s.d - d) > s.len / 2 + 1.2) continue;
        const test = this.reach.slice();
        let left = 0;
        for (let i = 0; i < n; i++) { if (Math.abs(i - REACH - s.u) < s.r + 0.8) test[i] = 0; left += test[i]; }
        if (left < 7) { s.done = true; this.removedForFairness++; } else this.reach = test;
      }
    }
    this.reachD = end;
    for (let i = chunk.length - 1; i >= 0; i--) if (chunk[i].kind === 'solid' && chunk[i].done) chunk.splice(i, 1);
  }
}

/** Independent check used by tests: is there any lane sequence that touches nothing? */
export function pathExists(features: readonly Feature[], from: number, to: number, lateral = 5, forward = 15): boolean {
  const n = REACH * 4 + 1; // half-metre lanes
  let reach = new Uint8Array(n).fill(0); reach[(n - 1) / 2] = 1;
  const step = 1; let credit = 0;
  const solids = features.filter((f) => f.kind === 'solid');
  for (let d = from; d < to; d += step) {
    credit += (lateral / forward) * step * 2;
    while (credit >= 1) {
      credit -= 1; const nx = reach.slice();
      for (let i = 0; i < n; i++) if (reach[i]) { if (i) nx[i - 1] = 1; if (i < n - 1) nx[i + 1] = 1; }
      reach = nx;
    }
    for (const s of solids) if (Math.abs(s.d - d) < s.len / 2 + 0.4) for (let i = 0; i < n; i++) if (Math.abs(i / 2 - REACH - s.u) < s.r + 0.4) reach[i] = 0;
    if (!reach.includes(1)) return false;
  }
  return true;
}
