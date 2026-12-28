import { runBot, SKILLS, median, pct, RIDE10, BOAT10 } from './harness.ts';
import { MAP_ORDER, type MapId } from '../../src/data/maps.ts';
const N = Number(process.argv[2] ?? 40);
const maps = (process.argv[3]?.split(',') ?? ['pine']) as MapId[];
const gear = process.argv[4] ?? 'start';
for (const map of maps[0] === ('all' as MapId) ? MAP_ORDER : maps) for (const k of Object.values(SKILLS)) {
  const r = Array.from({ length: N }, (_, i) => runBot({ map, seed: i + 1, skill: k, ...(gear === 'end' ? { ride: RIDE10, boat: BOAT10 } : {}) }));
  const why: Record<string, number> = {}; for (const x of r) { const w = x.why === 'solid' ? 'solid:' + x.skin : x.why; why[w] = (why[w] ?? 0) + 1; }
  const g = { perfect: 0, clean: 0, sketchy: 0 }; for (const x of r) for (const q of ['perfect', 'clean', 'sketchy'] as const) g[q] += x.grades[q];
  console.log(`${map.padEnd(8)} ${k.name.padEnd(8)} time p25/50/75 ${pct(r.map((x) => x.time), 0.25).toFixed(0)}/${median(r.map((x) => x.time)).toFixed(0)}/${pct(r.map((x) => x.time), 0.75).toFixed(0)}s  score ${median(r.map((x) => x.score)).toFixed(0)}  combo ${median(r.map((x) => x.bestCombo))}  air avg ${median(r.map((x) => x.airAvg)).toFixed(2)} max ${Math.max(...r.map((x) => x.longestAir)).toFixed(2)}  coins ${median(r.map((x) => x.coins))}  P/C/S ${g.perfect}/${g.clean}/${g.sketchy} rails ${median(r.map((x) => x.rails))} near ${median(r.map((x) => x.nears))}\n   ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([a, b]) => a + ' ' + b).join(', ')}`);
}
