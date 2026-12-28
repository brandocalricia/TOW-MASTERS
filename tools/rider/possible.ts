// Can every Trick Book trick be landed on every ride? Plays the book's own keys in the real simulation, without drawing.
//   node tools/rider/possible.ts [ride,ride] [start|sea|full]      start = Rusty Skiff, full = best boat with every upgrade
import { Sim, DT } from '../../src/sim/rider.ts';
import { DemoBot, matches } from '../../src/game/demo.ts';
import { TRICK_BOOK, type BookTrick } from '../../src/data/tricks.ts';
import { RIDES, type RideDef } from '../../src/data/gear.ts';
import { MAPS } from '../../src/data/maps.ts';
import { tune, type BoatStats } from '../../src/data/stats.ts';
import { BOAT1, BOAT10 } from '../bots/harness.ts';

export const BOATS_: Record<string, BoatStats> = { start: BOAT1, full: BOAT10 };
export interface Try { ok: boolean; why: string; /** longest jump seen (s), turn the ride can do in it (degrees) */ air: number; turn: number; falls: number }
export function attempt(r: RideDef, t: BookTrick, boat: BoatStats, seeds = [1, 2, 3], sec = 45): Try {
  const T = tune(r.stats, boat); let air = 0, falls = 0, near = '';
  for (const seed of seeds) {
    const s = new Sim({ map: MAPS.pine, seed, ride: r.stats, boat, cls: r.cls, hazards: false, freeRide: true }), b = new DemoBot(t.id);
    for (let n = 0; n < sec / DT; n++) {
      s.step(b.step(s)); s.fresh.length = 0;
      for (const e of s.events) { if (matches(t, e)) return { ok: true, why: '', air: s.airT, turn: 0, falls }; if (e.t === 'land') { air = Math.max(air, e.trick.air); near = `spin ${e.trick.spin} flip ${e.trick.flip} ${e.trick.grade}`; } if (e.t === 'fall') { falls++; near = 'fall: ' + e.why; } }
      s.events.length = 0;
    }
  }
  const m = t.match, turn = m.flip && Math.abs(m.flip) * 360 / T.flipRate > (Math.abs(m.spin ?? 0) / 180 * Math.PI) / T.spinRate ? (air * T.flipRate * 180) / Math.PI : (air * T.spinRate * 180) / Math.PI, need = Math.max(Math.abs(m.spin ?? 0) , m.flip ? Math.abs(m.flip) * 360 : 0);
  return { ok: false, why: need > turn ? `needs ${need} degrees, longest jump ${air.toFixed(2)} s gives ${turn.toFixed(0)}` : `turns ${turn.toFixed(0)} of ${need}, last try ${near || 'nothing'}`, air, turn, falls };
}
if (process.argv[1]?.endsWith('possible.ts')) {
  const only = process.argv[2]?.split(','), boats = (process.argv[3] ?? 'start,full').split(',');
  for (const r of RIDES) { if (only && only[0] !== 'all' && !only.includes(r.id)) continue; for (const b of boats) { const miss: string[] = []; let n = 0; for (const t of TRICK_BOOK) { const x = attempt(r, t, BOATS_[b]); if (x.ok) n++; else miss.push(`${t.id} (${x.why})`); } console.log(`${r.id.padEnd(14)} ${b.padEnd(5)} ${n}/${TRICK_BOOK.length}  ${miss.join('; ')}`); } }
}
