// Does every map open with the very first ride and boat? node tools/bots/quests.ts [skill]
// Plays each map again and again on starter gear, from an empty save, until enough goals are done for the next map. The rider reads the goal list like a person:
// each run it goes for one open goal, steers to the ramp, rail or item it needs, and does the trick asked for. "Not reading" rides without looking at goals at all.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { Sim, DT } from '../../src/sim/rider.ts';
import { Scorer } from '../../src/sim/score.ts';
import { Bot, SKILLS } from '../../src/sim/bot.ts';
import { World } from '../../src/sim/world.ts';
import { MAPS, MAP_ORDER, type MapId } from '../../src/data/maps.ts';
import { BOATS, RIDES } from '../../src/data/gear.ts';
import { goalsOf, type Goal } from '../../src/data/goals.ts';
import { FactTracker } from '../../src/game/facts.ts';
import { newSave, newLevels } from '../../src/game/save.ts';
import { boatStats, claimGoals } from '../../src/game/progress.ts';

type Skill = keyof typeof SKILLS;
interface Job { map: MapId; skill: Skill; seed: number; reads: boolean }
interface Out extends Job { runs: number; minutes: number; /** goal id -> run in which it was done */ at: Record<string, number>; open: number }
const ride = RIDES[0], boat = boatStats(BOATS[0], newLevels()), CAP = 300, MAX = 10, LIFE = 14;

/** Steers the ordinary autopilot towards what the goal needs. It keeps the autopilot's delay, misjudged hazards and mistimed tricks. */
function aim(bot: Bot, g: Goal) {
  const b = bot as unknown as { goal(s: Sim): number; air(s: Sim): unknown; target: number | null; popAt: number; plan: { yaw: number; flip: number; grab: number; set: boolean; sig: boolean }; gauss(): number; k: { timing: number; dodge: number } }, q = g.req, goal = b.goal.bind(bot), air = b.air.bind(bot);
  const wants = (f: { kind: string; spot: string; done: boolean }) => !f.done && (q.k === 'spot' ? f.kind === 'ramp' && f.spot === q.spot : q.k === 'count' && q.tag === 'rail' ? f.kind === 'rail' : false), near = (f: { kind: string; done: boolean; skin: string }) => !f.done && (q.k === 'items' ? f.kind === 'item' : q.k === 'secret' && f.kind === 'secret' && f.skin === q.area);
  let spotted = 0;
  b.goal = (s) => {
    for (const f of s.world.features) { const ahead = f.d - s.d; if (ahead < 1) continue; if (ahead > s.speed * 3.2) break; if (near(f)) return f.u; if (wants(f) && ahead > 5) { if (spotted !== f.id) { spotted = f.id; b.popAt = b.gauss() * b.k.timing * 0.5; } b.target = f.id; return World.offsetAt(f, f.d); } }
    return goal(s);
  };
  b.air = (s) => { const fresh = !b.plan.set, r = air(s), p = b.plan; if (fresh && q.k === 'spot' && s.airSpot === q.spot) { p.sig = false; p.yaw = 0; p.flip = 0; p.grab = 0; if (/^spin/.test(q.tag)) p.yaw = Number(q.tag.slice(4)) / 180 * (b.gauss() > 0 ? 1 : -1); if (/flip|cork/.test(q.tag)) p.flip = q.tag === 'flip2' ? 2 : 1; if (q.tag === 'cork') p.yaw = 2; if (/grab/.test(q.tag)) p.grab = 1; } if (fresh && q.k === 'count' && q.tag === 'halfturn') { p.yaw = b.gauss() > 0 ? 1 : -1; p.flip = 0; } if (fresh && q.k === 'count' && q.tag === 'grab') p.grab ||= 1; return r; };
}
function career(j: Job): Out {
  const s = newSave(), out: Out = { ...j, runs: 0, minutes: 0, at: {}, open: 0 }, next = MAP_ORDER[MAP_ORDER.indexOf(j.map) + 1], need = next ? MAPS[next].needGoals : 4; let n = 0;
  const order = goalsOf(j.map).filter((g) => !g.hidden && !(g.req.k === 'stat' && g.req.stat === 'score')).sort((a, b) => a.diff - b.diff);
  while (n < LIFE && Object.keys(out.at).length < 8 && (!out.open || n < MAX)) {
    n++; const seed = j.seed * 1009 + n * 37, sim = new Sim({ map: MAPS[j.map], seed, ride: ride.stats, cls: ride.cls, boat }), sc = new Scorer(ride.bonus), bot = new Bot(SKILLS[j.skill], seed), tr = new FactTracker(sc, { map: j.map, ride: ride.id, boat: 'skiff', hour: 12, free: false });
    const todo = order.filter((g) => !s.goals.includes(g.id)); if (j.reads && todo.length) aim(bot, todo[(n - 1) % Math.min(3, todo.length)]);
    for (let k = 0; k < CAP * 120 && sim.mode !== 'fall'; k++) { sim.step(bot.step(sim)); for (const e of sim.events) sc.handle(e, sim); sim.events.length = 0; sim.fresh.length = 0; sc.tick(sim, DT); }
    sc.finish(); tr.pull(); for (const g of claimGoals(s, tr.f)) out.at[g.id] = n; s.items[j.map] = [...new Set([...(s.items[j.map] ?? []), ...tr.f.items])]; if (!out.open) out.minutes += sc.s.time / 60 + 0.75; if (!out.open && s.goals.length >= need) out.open = n; out.runs = n;
  }
  return out;
}
async function main() {
  const skills = (process.argv[2]?.split(',') ?? ['average', 'weak']) as Skill[], N = 16, jobs: Job[] = []; for (const map of MAP_ORDER) for (const skill of skills) for (const reads of [true, false]) for (let seed = 1; seed <= N; seed++) jobs.push({ map, skill, seed, reads });
  const n = Math.max(2, availableParallelism() - 1), res = (await Promise.all(Array.from({ length: n }, (_, w) => new Promise<Out[]>((ok, no) => { const k = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === w) }); k.on('message', ok); k.on('error', no); })))).flat();
  const at = (l: number[], p: number) => { const x = l.map((v) => v || 99).sort((a, b) => a - b); return x[Math.min(x.length - 1, Math.floor(x.length * p))]; }, bad: string[] = [];
  for (const skill of skills) for (const map of MAP_ORDER) { const next = MAP_ORDER[MAP_ORDER.indexOf(map) + 1], l = (reads: boolean) => res.filter((r) => r.map === map && r.skill === skill && r.reads === reads), a = l(true), b = l(false), half = at(a.map((r) => r.open), 0.5), most = at(a.map((r) => r.open), 0.9);
    console.log(`${skill} ${MAPS[map].name.padEnd(14)} ${next ? `opens ${MAPS[next].name} (${MAPS[next].needGoals} goals)`.padEnd(32) : 'last map, 4 goals'.padEnd(32)} run ${half}, 9 of 10 riders by run ${most}, ${at(a.map((r) => r.minutes), 0.5).toFixed(0)} min | not reading: run ${at(b.map((r) => r.open), 0.5)}, ${at(b.map((r) => r.open), 0.9)}`);
    console.log('    done by run 10: ' + goalsOf(map).filter((g) => !g.hidden).map((g) => `${g.name} ${Math.round(a.filter((r) => r.at[g.id] && r.at[g.id] <= 10).length / N * 100)}%`).join(', ')); if (skill === 'average' && (half > 5 || most > 10)) bad.push(`${MAPS[map].name}: run ${half}, ${most}`); }
  console.log(bad.length ? 'FAIL  an average rider on starter gear needs too long: ' + bad.join('; ') : 'PASS  every map opens within 5 runs for half of the average riders and within 10 for nine in ten, on starter gear'); if (bad.length) process.exitCode = 1;
}
if (!isMainThread) parentPort!.postMessage((workerData as Job[]).map(career)); else await main();
