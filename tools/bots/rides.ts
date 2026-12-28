// Every ride on an average bot with a matching mid boat: run length, air and score, to spot broken or pointless rides.
import { runBot, SKILLS, median } from './harness.ts';
import { RIDES } from '../../src/data/gear.ts';
for (const r of RIDES) { const b = 1 + (r.tier - 1) * 1.7; const x = Array.from({ length: 14 }, (_, i) => runBot({ map: 'pine', seed: i + 1, skill: SKILLS.average, ride: r.stats, cls: r.cls, rideBonus: r.bonus, boat: { engine: b, ballast: b, tower: b, hull: b }, max: 500 }));
  const why: Record<string, number> = {}; x.forEach((q) => (why[q.why] = (why[q.why] ?? 0) + 1));
  console.log(`T${r.tier} ${r.id.padEnd(14)} ${r.cls.padEnd(6)} time ${median(x.map((q) => q.time)).toFixed(0).padStart(4)}s air ${median(x.map((q) => q.airAvg)).toFixed(2)} score ${String(median(x.map((q) => q.score))).padStart(7)} per min ${(median(x.map((q) => q.score / q.time * 60)) / 1000).toFixed(1).padStart(6)}k  ${JSON.stringify(why)}`); }
