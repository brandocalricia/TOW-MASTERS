// Robot players ride the maps and must end up where the spec wants them.  node tools/bots/run-bots.ts [runs per line] [map,map | all] [start|end]
// Exit code 1 when a line is outside its limits. The runs are seeded, so the same code always gives the same numbers.
// Limits (only judged from 20 runs per line on): an average player's middle run lasts 2 to 4 minutes, a strong one lasts longer and scores more, a weak one scores less;
// nobody is airborne for more than 5 seconds; most jumps are landed well; at least three different things end runs, and none of them more than three runs in four.
import { runBot, SKILLS, median, pct, RIDE10, BOAT10 } from './harness.ts';
import { MAP_ORDER, type MapId } from '../../src/data/maps.ts';
const N = Number(process.argv[2] ?? 40), maps = (process.argv[3]?.split(',') ?? ['all']) as MapId[], gear = process.argv[4] ?? 'start', bad: string[] = [];
const MIN = 120, MAX = 240, AIR = 5, GOOD = 0.85, ONE = 0.75;
for (const map of maps[0] === ('all' as MapId) ? MAP_ORDER : maps) {
  const mid: Record<string, { time: number; score: number }> = {};
  for (const k of Object.values(SKILLS)) {
    const r = Array.from({ length: N }, (_, i) => runBot({ map, seed: i + 1, skill: k, ...(gear === 'end' ? { ride: RIDE10, boat: BOAT10 } : {}) }));
    const why: Record<string, number> = {}; for (const x of r) { const w = x.why === 'solid' ? 'solid:' + x.skin : x.why; why[w] = (why[w] ?? 0) + 1; }
    const g = { perfect: 0, clean: 0, sketchy: 0 }; for (const x of r) for (const q of ['perfect', 'clean', 'sketchy'] as const) g[q] += x.grades[q];
    const time = median(r.map((x) => x.time)), score = median(r.map((x) => x.score)), air = Math.max(...r.map((x) => x.longestAir)), ends = Object.entries(why).sort((a, b) => b[1] - a[1]), who = `${map}, ${k.name}, ${gear} gear`;
    console.log(`${map.padEnd(8)} ${k.name.padEnd(8)} time p25/50/75 ${pct(r.map((x) => x.time), 0.25).toFixed(0)}/${time.toFixed(0)}/${pct(r.map((x) => x.time), 0.75).toFixed(0)}s  score ${score.toFixed(0)}  combo ${median(r.map((x) => x.bestCombo))}  air avg ${median(r.map((x) => x.airAvg)).toFixed(2)} max ${air.toFixed(2)}  coins ${median(r.map((x) => x.coins))}  P/C/S ${g.perfect}/${g.clean}/${g.sketchy} rails ${median(r.map((x) => x.rails))} near ${median(r.map((x) => x.nears))}\n   ${ends.map(([a, b]) => a + ' ' + b).join(', ')}`);
    mid[k.name] = { time, score }; if (N < 20) continue;
    if (k.name === 'average' && (time < MIN || time > MAX)) bad.push(`${who}: the middle run lasts ${time.toFixed(0)} s, wanted ${MIN} to ${MAX}`);
    if (air > AIR) bad.push(`${who}: ${air.toFixed(1)} s in the air, at most ${AIR}`);
    const fine = (g.perfect + g.clean) / Math.max(1, g.perfect + g.clean + g.sketchy); if (fine < GOOD) bad.push(`${who}: only ${(fine * 100).toFixed(0)} % of the landings are clean`);
    const falls = ends.filter(([w]) => w !== 'time'), n = falls.reduce((a, [, c]) => a + c, 0); if (falls.length < 3) bad.push(`${who}: only ${falls.length} kinds of ending`); if (falls[0] && falls[0][1] / n > ONE) bad.push(`${who}: ${falls[0][0]} ends ${falls[0][1]} of ${n} runs`);
  }
  const { weak: w, average: a, strong: s } = mid; if (N >= 20 && w && a && s) { if (!(s.time > a.time)) bad.push(`${map}, ${gear} gear: a strong player lasts ${s.time.toFixed(0)} s, no longer than an average one with ${a.time.toFixed(0)} s`); if (!(s.score > a.score && a.score > w.score)) bad.push(`${map}, ${gear} gear: scores do not rise with skill (${[w, a, s].map((x) => x.score.toFixed(0)).join(', ')})`); }
}
console.log(bad.map((x) => 'FAIL  ' + x).join('\n') || `bots ok (${gear} gear)`); process.exitCode = bad.length ? 1 : 0;
