// Performs any Trick Book entry with exactly the keys the book shows. Drives the looping demo in the Trick Book.
import { Sim, DT, noInput, type Input, type SimEvent } from '../sim/rider.ts';
import { TRICK_BOOK, type Action, type BookTrick } from '../data/tricks.ts';
import { MAPS } from '../data/maps.ts';
import { wakeWall } from '../sim/wake.ts';
import { ride as rideDef, type RideId } from '../data/gear.ts';
import type { RunOptions } from './game.ts';

export const DEMO_GEAR = { ride: { edge: 9, pop: 10, spin: 10, stability: 7, glide: 10 }, boat: { engine: 9, ballast: 10, tower: 10, hull: 9 } };
/** The player's own ride behind the best boat: every trick in the book can be landed on every ride (tests/everytrick.test.ts). */
export const demoGear = (id: RideId) => { const r = rideDef(id); return { ride: r.stats, boat: { engine: 10, ballast: 10, tower: 10, hull: 10 }, cls: r.cls, rideBonus: 1 }; };
export const demoOptions = (seed: number, id: RideId = 'proboard'): RunOptions => ({ map: 'pine', seed, ...demoGear(id), hazards: false, freeRide: true, hour: 15 });

export class DemoBot {
  readonly t: BookTrick; private i: Input = noInput(); private side = 1; private passes = 0; private railId = -1; private n = 0; private was = 'water';
  constructor(id: string) { this.t = TRICK_BOOK.find((b) => b.id === id)!; }
  step(s: Sim): Input {
    const i = this.i, m = this.t.match, acts = this.t.keys.flat(), n = this.n++; for (const k in i) i[k as keyof Input] = false;
    s.flow = 1;
    if (this.was === 'air' && s.mode === 'water') this.side = s.u >= 0 ? 1 : -1; this.was = s.mode;
    const press = (a: Action, on: boolean) => { (i as unknown as Record<string, boolean>)[a] = on; };
    if (m.surface) { if (n % 200 > 60) press(acts[0], true); return i; }
    if (m.rail || m.railspin) {
      const f = s.world.features.find((q) => q.kind === 'rail' && q.d > s.d + (q.id === this.railId ? -40 : 14));
      if (s.mode === 'rail') { const lead = s.railB + s.railBV * 0.15; i.left = lead > 0.1; i.right = lead < -0.1; if (m.railspin) i.jump = s.railT > 0.1 && s.railT < 0.7; }
      else if (s.mode === 'air') { if (m.railspin && s.airRail) i.left = Math.abs(s.yaw) < 2.2; }
      else if (f) { this.railId = f.id; const du = f.u - s.u; i.right = du > 0.3; i.left = du < -0.3; const tt = (f.d - f.len / 2 - s.speed * 0.4 - s.d) / s.speed; i.jump = tt < 0.1 && tt > 0.02; }
      return i;
    }
    if (s.mode === 'air') {
      const sp = m.spin ? (Math.abs(m.spin) * Math.PI) / 180 : m.pass ? Math.PI * 2 : 0;
      for (const a of this.t.keys.slice(1).flat()) {
        if (a === 'sig') { i.sig = s.airT > 0.05; continue; }
        if (m.sig) { press(a, !s.sig || s.sigT < 0.35); continue; }
        if (a === 'alt') { if (this.passes < (m.pass ?? 0) && Math.abs(s.yaw) > 1 + this.passes * 3.2) { i.alt = !s.wasAlt; if (i.alt) this.passes++; } continue; }
        if (a === 'left' || a === 'right') { i[a] = sp - Math.abs(s.yaw) > 1.9; continue; }
        if (a === 'fwd' || a === 'back') { i[a] = Math.abs(m.flip!) * Math.PI * 2 - Math.abs(s.flip) > 3.4; continue; }
        press(a, s.airT > 0.1 && s.timeToLand() > 0.25);
      }
    } else if (s.mode === 'water') {
      this.passes = 0; const wall = wakeWall(s.r), side = this.side;
      if (s.wobble) { i.left = s.wobbleDir > 0; i.right = !i.left; }
      else if (s.u * side < 9.5 && s.lastAirSince > 0 && s.vu * side >= -1) i[side > 0 ? 'right' : 'left'] = true;
      else { i[side > 0 ? 'left' : 'right'] = true; const tt = (Math.abs(s.u) - wall) / Math.max(1, Math.abs(s.vu)); i.jump = tt < 0.5 && tt > 0.02; if (s.u * side < 0) this.side = -side; }
    }
    return i;
  }
}
export function matches(t: BookTrick, e: SimEvent): boolean {
  const m = t.match;
  if (e.t === 'surface') return e.id === m.surface;
  if (e.t === 'railoff') return !!m.rail && !e.fell && e.time > 0.2;
  if (e.t !== 'land' || e.trick.grade === 'sketchy') return false;
  const a = e.trick;
  if (m.flip) return a.flip === m.flip && (m.spin ? Math.abs(a.spin) === m.spin : a.spin === 0);
  if (m.spin) return a.spin === m.spin && !a.flip;
  if (m.grab) return a.grabs.some((g) => g.id === m.grab);
  if (m.pass) return a.passes === m.pass;
  if (m.sig) return a.sig?.id === m.sig;
  return !!m.railspin && a.fromRail && Math.abs(a.spin) >= 180;
}
export interface DemoClip { seed: number; from: number; to: number }
const found = new Map<string, DemoClip | null>();
/** Finds a clean landing by playing ahead without drawing. A few milliseconds; remembered. */
export function findDemo(id: string, base: RunOptions = demoOptions(1)): DemoClip | null {
  const key = `${id} ${base.map} ${base.seed} ${base.weather ?? ""} ${base.cls} ${Object.values(base.ride ?? {}).join()}`;
  const had = found.get(key); if (had !== undefined) return had;
  let out: DemoClip | null = null; const sec = (n: number) => Math.round(n / DT);
  for (const seed of [base.seed, 1, 2, 3, 4, 5, 6, 7, 8]) { if (out) break;
    const s = new Sim({ ...base, seed, map: MAPS[base.map] }), b = new DemoBot(id); let start = 0;
    for (let n = 0; n < sec(90) && !out; n++) {
      s.step(b.step(s)); s.fresh.length = 0;
      for (const e of s.events) { if (e.t === 'pop' || e.t === 'takeoff') { if (s.mode === 'air' && !s.airRail) start = n; } if (matches(b.t, e)) { if (e.t === 'surface') start = n - sec(e.time); if (start > sec(1)) out = { seed, from: Math.max(0, start - sec(1.1)), to: n + sec(1) }; } }
      s.events.length = 0;
    }
  }
  found.set(key, out); return out;
}
