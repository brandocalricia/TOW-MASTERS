// Measures what a player's hands notice: response, carving, jump size, spin release windows, landing forgiveness.
import { Sim, noInput, type Input } from '../../src/sim/rider.ts';
import { MAPS } from '../../src/data/maps.ts';
import { RIDE1, BOAT1, RIDE10, BOAT10 } from './harness.ts';
import type { BoatStats, RideStats } from '../../src/data/stats.ts';
const MID: RideStats = { edge: 6, pop: 6, spin: 6, stability: 6, glide: 5 }, MIDB: BoatStats = { engine: 5, ballast: 5, tower: 5, hull: 5 };
const mk = (r: RideStats, b: BoatStats, seed = 3) => new Sim({ map: MAPS.pine, seed, ride: r, boat: b, cls: 'board', hazards: false });
const run = (s: Sim, i: Input, sec: number, f?: () => void) => { for (let n = 0; n < sec * 120; n++) { s.step(i); f?.(); } };
/** Cut out right, cut back, pop at the wake with `early` seconds before the crest. Returns the sim at take-off. */
function wakeJump(r: RideStats, b: BoatStats, early = 0.03, seed = 3) {
  const s = mk(r, b, seed), i = noInput(); run(s, i, 3); i.right = true; let n = 0; while ((s.u < 9 || s.mode !== 'water') && n++ < 900) s.step(i); s.events.length = 0; i.right = false; i.left = true; n = 0;
  while (s.mode === 'water' && n++ < 900) { const tt = (s.u - 1.05 - 0.118 * s.r) / Math.max(1, -s.vu); i.jump = tt < 0.45 && tt > early; s.step(i); }
  i.left = false; i.jump = false; return { s, i };
}
for (const [name, r, b] of [['starter', RIDE1, BOAT1], ['mid', MID, MIDB], ['endgame', RIDE10, BOAT10]] as const) {
  { const s = mk(r, b), i = noInput(); run(s, i, 3); const u0 = s.u; i.right = true; let first = 0, m1 = 0, out = 0, n = 0;
    while (!out && n < 900) { s.step(i); n++; if (!first && Math.abs(s.u - u0) > 0.005) first = n; if (!m1 && s.u > u0 + 1) m1 = n; if (s.u > 9) out = n; }
    i.right = false; const vu = s.vu; run(s, i, 0.5); console.log(`${name.padEnd(8)} steer: moves 5 mm after ${(first / 0.12).toFixed(0)} ms, 1 m after ${(m1 / 120).toFixed(2)} s, centre to 9 m ${(out / 120).toFixed(2)} s at ${vu.toFixed(1)} m/s, half a second after letting go ${s.vu.toFixed(1)} m/s`); }
  const jumps: string[] = [];
  for (const early of [0.3, 0.2, 0.12, 0.06, 0.02, -0.04, -0.1]) { const { s, i } = wakeJump(r, b, early); const y0 = s.y; let top = 0; while (s.mode === 'air') { s.step(i); top = Math.max(top, s.y - y0); } const a = s.events.find((e) => e.t === 'land') as any; jumps.push(`${early.toFixed(2)}s: ${a ? a.trick.air.toFixed(2) : '-'}s/${top.toFixed(1)}m/u ${s.u.toFixed(1)}`); }
  console.log(`${''.padEnd(8)} wake jump, release before crest -> air/height/landing spot: ${jumps.join('  ')}`);
  { const s = mk(r, b), i = noInput(); run(s, i, 3); i.jump = true; run(s, i, 0.4); i.jump = false; const y0 = s.y; let top = 0, t = 0; do { s.step(i); t++; top = Math.max(top, s.y - y0); } while (s.mode === 'air' || t < 30); console.log(`${''.padEnd(8)} flat pop: ${top.toFixed(2)} m, tension-free`); }
  for (const target of [180, 360, 540, 720]) { // which hold lengths land each spin cleanly?
    const ok: number[] = [], sk: number[] = [];
    for (let h = 0.04; h < 2.4; h += 0.02) { const { s, i } = wakeJump(r, b); i.right = true; let t = 0; while (s.mode === 'air') { if (t > h * 120) i.right = false; s.step(i); t++; } const a = s.events.find((e) => e.t === 'land') as any; if (a && a.trick.spin === target) (a.trick.grade === 'sketchy' ? sk : ok).push(h); }
    if (ok.length) console.log(`${''.padEnd(8)} ${target}: hold ${ok[0].toFixed(2)}-${ok.at(-1)!.toFixed(2)} s lands clean (window ${((ok.length) * 20).toFixed(0)} ms), sketchy ${sk.length * 20} ms`);
  }
}
