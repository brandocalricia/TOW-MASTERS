import { Sim, DT, type RideClass } from '../../src/sim/rider.ts';
import { Scorer } from '../../src/sim/score.ts';
import { Bot, SKILLS, type Skill } from '../../src/sim/bot.ts';
import { MAPS, type MapId } from '../../src/data/maps.ts';
import type { BoatStats, RideStats } from '../../src/data/stats.ts';

export const RIDE1: RideStats = { edge: 2, pop: 2, spin: 2, stability: 5, glide: 2 };
export const BOAT1: BoatStats = { engine: 1, ballast: 1, tower: 1, hull: 1 };
export const RIDE10: RideStats = { edge: 9, pop: 10, spin: 10, stability: 7, glide: 10 };
export const BOAT10: BoatStats = { engine: 9, ballast: 10, tower: 10, hull: 9 };

export function runBot(o: { map: MapId; seed: number; skill: Skill; ride?: RideStats; boat?: BoatStats; cls?: RideClass; max?: number; rideBonus?: number }) {
  const sim = new Sim({ map: MAPS[o.map], seed: o.seed, ride: o.ride ?? RIDE1, boat: o.boat ?? BOAT1, cls: o.cls ?? 'board' });
  const score = new Scorer(o.rideBonus ?? 1), bot = new Bot(o.skill, o.seed);
  let why = 'time', skin = '', airs = 0, airSum = 0, grades = { perfect: 0, clean: 0, sketchy: 0 }, pops = 0;
  for (let n = 0; n < (o.max ?? 900) * 120; n++) {
    sim.step(bot.step(sim));
    for (const e of sim.events) {
      if (e.t === 'land') { airs++; airSum += e.trick.air; grades[e.trick.grade]++; }
      if (e.t === 'pop') pops++;
      if (e.t === 'fall') { why = e.why; skin = e.skin; }
      score.handle(e, sim);
    }
    sim.events.length = 0; sim.fresh.length = 0;
    score.tick(sim, DT);
    if (sim.mode === 'fall') break;
  }
  score.finish();
  return { ...score.s, why, skin, airs, airAvg: airSum / Math.max(1, airs), grades, pops, removed: sim.world.removedForFairness };
}
export { SKILLS };
export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
export const pct = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; };
