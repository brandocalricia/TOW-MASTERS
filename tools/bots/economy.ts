// npm run economy. Plays whole careers for weak, average and strong riders and checks prices against the targets.
// Bot runs are slow to make and never change until the simulation does, so they are cached in tools/bots/economy-cache.json (keyed by a hash of the sources).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Sim, DT } from '../../src/sim/rider.ts';
import { Scorer, type RunStats } from '../../src/sim/score.ts';
import { Bot, SKILLS } from '../../src/sim/bot.ts';
import { MAPS, MAP_ORDER, type MapId } from '../../src/data/maps.ts';
import { BOATS, RIDES, type BoatId, type RideId } from '../../src/data/gear.ts';
import { FactTracker, type RunFacts } from '../../src/game/facts.ts';
import { newSave, type Save } from '../../src/game/save.ts';
import { bestNextBuy, boatStats, buy, claimFeats, discover, finishRun, levelsOf, mapOpen, offers, ridePower, type Offer } from '../../src/game/progress.ts';
import { goalsOf, GOALS } from '../../src/data/goals.ts';
import { PAY } from '../../src/data/economy.ts';
import { mulberry32 } from '../../src/core/rng.ts';

type SkillName = keyof typeof SKILLS;
type Slim = Omit<RunFacts, 'free' | 'boat' | 'hour'>;
interface Job { map: MapId; skill: SkillName; tier: number; seed: number }
const SEEDS = 12, TIERS = [1, 2, 3, 4, 5], CAP = 420;
const key = (m: MapId, k: SkillName, t: number) => `${m}/${k}/${t}`;

function play(j: Job): Slim {
  const inTier = RIDES.filter((r) => r.tier === j.tier && !r.secret), ride = inTier[j.seed % inTier.length], b = [1, 2.6, 4.6, 6.8, 9][j.tier - 1];
  const sim = new Sim({ map: MAPS[j.map], seed: j.seed * 17 + j.tier, ride: ride.stats, cls: ride.cls, boat: { engine: b, ballast: b, tower: b, hull: b } });
  const sc = new Scorer(ride.bonus), bot = new Bot(SKILLS[j.skill], j.seed), tr = new FactTracker(sc, { map: j.map, ride: ride.id, boat: 'skiff', hour: 12, free: false });
  for (let n = 0; n < CAP * 120 && sim.mode !== 'fall'; n++) { sim.step(bot.step(sim)); for (const e of sim.events) sc.handle(e, sim); sim.events.length = 0; sim.fresh.length = 0; sc.tick(sim, DT); }
  sc.finish(); tr.pull(); const { map, ride: r, stats, book, spots, tags, items } = tr.f; return { map, ride: r, stats: { ...stats }, book, spots, tags, items };
}


async function runs(): Promise<Record<string, Slim[]>> {
  const h = createHash('sha1'); for (const f of ['sim/rider', 'sim/world', 'sim/score', 'sim/bot', 'sim/wake', 'sim/waves', 'sim/path', 'data/stats', 'data/maps', 'data/tricks', 'data/gear', 'game/facts']) h.update(readFileSync(new URL(`../../src/${f}.ts`, import.meta.url), 'utf8').replace(/(price|upCost): \d+/g, ''));
  const id = h.update(`${SEEDS},${CAP}`).digest('hex'), file = new URL('./economy-cache.json', import.meta.url);
  if (existsSync(file)) { const c = JSON.parse(readFileSync(file, 'utf8')); if (c.id === id) return c.runs; }
  const jobs: Job[] = []; for (let seed = 1; seed <= SEEDS; seed++) for (const map of MAP_ORDER) for (const skill of Object.keys(SKILLS) as SkillName[]) for (const tier of TIERS) jobs.push({ map, skill, tier, seed });
  const n = Math.max(2, availableParallelism() - 1), t0 = Date.now(), out: Record<string, Slim[]> = {};
  const parts = await Promise.all(Array.from({ length: n }, (_, w) => new Promise<{ j: Job; f: Slim }[]>((ok, bad) => { const k = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === w) }); k.on('message', ok); k.on('error', bad); })));
  for (const { j, f } of parts.flat()) (out[key(j.map, j.skill, j.tier)] ??= []).push(f);
  writeFileSync(file, JSON.stringify({ id, runs: out })); console.log(`${jobs.length} bot runs in ${((Date.now() - t0) / 1000).toFixed(0)} s`); return out;
}

interface Career { hours: number; done: boolean; firstBuy: number; early: number[]; late: number[]; log: string[]; earned: number; runs: number; perMap: Record<string, { pay: number; min: number; n: number }>; share: Record<string, number>; mapsAt: Record<string, number>; goals: number }
/** Minutes between runs for looking at results, menus and the garage. */
const MENU_MIN = 0.75;
const FOCUS: Record<SkillName, number> = { weak: 0.15, average: 0.28, strong: 0.55 };

function career(skill: SkillName, seed: number, all: Record<string, Slim[]>, maxH = 150): Career {
  const s: Save = newSave(), r = mulberry32(seed * 97 + 5), perMap: Career['perMap'] = {}, share: Record<string, number> = {}, mapsAt: Record<string, number> = {}, log: string[] = [];
  let min = 3, runsN = 0, firstBuy = -1, lastNew = 3; const early: number[] = [], late: number[] = [];
  const fresh = (what: string, big = true) => { if (big) { const gap = min - lastNew; if (gap > 0.01) (min < 120 ? early : late).push(gap); lastNew = min; } log.push(`${(min / 60).toFixed(1)} h  ${what}`); };
  let done = false;
  while (min < maxH * 60) {
    // Where to ride: mostly where goals are open, and never the same place three times running.
    const open = MAP_ORDER.filter((m) => mapOpen(s, m)), todo = open.filter((m) => goalsOf(m).some((g) => !s.goals.includes(g.id)));
    const pool = (r() < 0.75 && todo.length ? todo : open).filter((m) => open.length < 2 || !(s.recent[0]?.map === m && s.recent[1]?.map === m)); const map = (pool.length ? pool : open)[Math.floor(r() * (pool.length || open.length))];
    const owned = RIDES.filter((x) => s.rides.includes(x.id)).sort((a, b) => ridePower(b) - ridePower(a)), ride = owned[Math.min(owned.length - 1, Math.floor(r() * r() * Math.min(5, owned.length)))];
    const boat = BOATS.filter((b) => s.boats[b.id]).sort((a, b) => avg(boatStats(b, levelsOf(s, b.id))) - avg(boatStats(a, levelsOf(s, a.id))))[0], bl = avg(boatStats(boat, levelsOf(s, boat.id)));
    const tier = Math.max(1, Math.min(5, Math.round((ride.tier + (1 + (bl - 1) / 2)) / 2 + (r() - 0.5) * 0.6)));
    const bag = all[key(map, skill, tier)], b = bag[Math.floor(r() * bag.length)];
    const f: RunFacts = { ...structuredClone(b), ride: ride.id, boat: boat.id, free: false, hour: r() * 24 };
    // Bots never aim for a goal; people do. One open goal per run gets a real attempt.
    const g = goalsOf(map).filter((x) => !s.goals.includes(x.id) && x.req.k !== 'items' && !(x.req.k === 'stat' && ['score', 'time', 'distance'].includes(x.req.stat)))[0];
    if (g && f.stats.time > 45 && r() < FOCUS[skill] / g.diff * (0.55 + tier * 0.25)) { const q = g.req; if (q.k === 'spot') (f.spots[q.spot] ??= []).push(q.tag); else if (q.k === 'stat') (f.stats[q.stat] as number) = Math.max(f.stats[q.stat] as number, q.n); else if (q.k === 'secret') f.stats.secrets.push(q.area); }
    else if (f.stats.time > 90 && r() < FOCUS[skill] * 0.25) { const a = MAPS[map].areas.find((x) => !s.areas.includes(x)); if (a) f.stats.secrets.push(a); }
    if (f.stats.time > 60 && r() < 0.25) for (const i of [0, 1, 2, 3, 4]) if (!s.items[map]?.includes(i)) { f.items.push(i); break; }
    runsN++; min += f.stats.time / 60 + MENU_MIN;
    const p = finishRun(s, f); for (const l of p.lines) share[l.label] = (share[l.label] ?? 0) + l.amount;
    const pm = (perMap[map] ??= { pay: 0, min: 0, n: 0 }); pm.pay += p.lines.filter((l) => l.kind === 'base' || l.kind === 'cut' || l.label === 'Mixed it up').reduce((a, l) => a + l.amount, 0); pm.min += f.stats.time / 60 + MENU_MIN; pm.n++;
    for (const u of p.unlocks) { fresh(`${u.kind} ${u.name}`); if (u.kind === 'map') mapsAt[u.id] = min; }
    // Rare events: one about every 4 runs, from a pool of 9 kinds. The monster is rarer.
    if (runsN > 12 && r() < 0.25) { const ids = ['meteors', 'breach', 'ghostship', 'tide', 'e5', 'e6', 'e7', 'saucer', 'leviathan'], id = ids[Math.floor(r() ** 2.6 * 9)]; const d = discover(s, id); if (d.first) fresh(`saw ${id}`, false); for (const u of d.unlocks) fresh(`${u.kind} ${u.name}`); }
    claimFeats(s);
    for (let k = 0; k < 6; k++) {
      const o = choose(s, r); if (!o) break; if (buy(s, o) !== 'ok') break;
      if (firstBuy < 0) firstBuy = runsN; min += 0.2; fresh(`${o.kind} ${o.name} (${o.price})`, o.kind !== 'upgrade');
    }
    if (!offers(s).length && GOALS.filter((x) => s.goals.includes(x.id)).length >= GOALS.length * 0.9) { done = true; break; }
  }
  return { hours: min / 60, done, firstBuy, early, late, log, earned: s.earned, runs: runsN, perMap, share, mapsAt, goals: s.goals.length };
}
const avg = (o: Record<string, number>) => { const v = Object.values(o); return v.reduce((a, b) => a + b, 0) / v.length; };
/** Shops like a person: usually the sensible upgrade, sometimes something pretty, saves up for the next big thing. */
function choose(s: Save, r: () => number): Offer | null {
  const can = offers(s).filter((o) => o.price <= s.bucks); if (!can.length) return null;
  const big = offers(s).filter((o) => o.kind === 'ride' || o.kind === 'boat').sort((a, b) => a.price - b.price)[0];
  if (big && big.price <= s.bucks) return big;
  const spare = big ? s.bucks < big.price * 0.55 || s.bucks > big.price : true;
  if (!spare) return null;
  if (r() < 0.45) return can.filter((o) => o.kind === 'cosmetic' && (!big || o.price < big.price * 0.6)).sort((a, b) => a.price - b.price)[Math.floor(r() * 3)] ?? null;
  const n = bestNextBuy(s); if (n && n.price <= s.bucks && (!big || n.price < big.price * 0.6)) return n;
  return big ? null : can.sort((a, b) => a.price - b.price)[0];
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
const p90 = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * 0.9)] ?? 0; };

async function main() {
  const all = await runs(), N = 9, lines: string[] = [], ok: [string, boolean, string][] = [], res = {} as Record<SkillName, Career[]>;
  for (const k of Object.keys(SKILLS) as SkillName[]) res[k] = Array.from({ length: N }, (_, i) => career(k, i + 1, all));
  const A = res.average, H = med(A.map((c) => c.hours));
  lines.push('| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Goals |', '|---|---|---|---|---|---|---|');
  for (const k of Object.keys(res) as SkillName[]) { const c = res[k]; lines.push(`| ${k} | ${med(c.map((x) => x.hours)).toFixed(0)}${c.every((x) => x.done) ? '' : ' (not all finished)'} | ${med(c.map((x) => x.runs))} | ${Math.max(...c.map((x) => x.firstBuy))} | ${med(c.flatMap((x) => x.early)).toFixed(0)} min (9 of 10 under ${p90(c.flatMap((x) => x.early)).toFixed(0)}) | ${med(c.flatMap((x) => x.late)).toFixed(0)} min (9 of 10 under ${p90(c.flatMap((x) => x.late)).toFixed(0)}) | ${med(c.map((x) => x.goals))} of ${GOALS.length} |`); }
  ok.push(['About 30 hours for an average player', H >= 26 && H <= 34, `${H.toFixed(1)} h`]);
  ok.push(['First purchase within 2 runs', A.every((c) => c.firstBuy <= 2), `run ${Math.max(...A.map((c) => c.firstBuy))}`]);
  const meanE = A.flatMap((x) => x.early).reduce((a, b) => a + b, 0) / Math.max(1, A.flatMap((x) => x.early).length), meanL = A.flatMap((x) => x.late).reduce((a, b) => a + b, 0) / Math.max(1, A.flatMap((x) => x.late).length);
  ok.push(['Something new every 6 to 15 min in the first 2 hours: often, but earned', meanE >= 6 && meanE <= 15, `every ${meanE.toFixed(1)} min on average`]);
  const majors = med(A.map((c) => (c.hours * 60) / c.log.filter((x) => /  (map|ride|boat|driver|rider) /.test(x)).length));
  ok.push(['Something new at least every 45 min later', meanL <= 45, `every ${meanL.toFixed(1)} min on average, a new ride, boat, map or character every ${majors.toFixed(0)} min`]);
  // best map
  const rate: [string, number][] = MAP_ORDER.map((m) => { let pay = 0, mn = 0; for (const t of TIERS) for (const f of all[key(m, 'average', t)]) { pay += PAY.scale * (f.stats.score / PAY.par[m]) ** PAY.power + f.stats.coins * PAY.coin + Math.min(PAY.kindMax, f.stats.kinds) * PAY.kind; mn += f.stats.time / 60 + MENU_MIN; } return [m, pay / mn]; });
  const mean = rate.reduce((a, [, v]) => a + v, 0) / rate.length, spread = Math.max(...rate.map(([, v]) => Math.abs(v / mean - 1)));
  ok.push(['No map pays more than 15% above or below the others', spread <= 0.15, rate.map(([m, v]) => `${m} ${v.toFixed(0)}`).join(', ') + ' per minute']);
  const repeatPay = PAY.repeat[PAY.repeat.length - 1], best = Math.max(...rate.map(([, v]) => v));
  ok.push(['Repeating the best map is worse than switching', best * repeatPay < mean * (1 + PAY.fresh * 0.5), `${(best * repeatPay).toFixed(0)} against ${(mean * (1 + PAY.fresh * 0.5)).toFixed(0)} per minute`]);
  const tierPay = TIERS.map((t) => med(all[key('pine', 'average', t)].map((f) => PAY.scale * (f.stats.score / PAY.par.pine) ** PAY.power)).toFixed(0));
  const share: Record<string, number> = {}; for (const c of A) for (const k in c.share) share[k] = (share[k] ?? 0) + c.share[k]; const tot = Object.values(share).reduce((a, b) => a + b, 0);
  console.log(lines.join('\n')); for (const [n, y, d] of ok) console.log(`${y ? 'PASS' : 'FAIL'}  ${n}: ${d}`);
  console.log('score pay by gear tier', tierPay.join(' '), ' total earned', med(A.map((c) => c.earned)));
  console.log('suggested par:', MAP_ORDER.map((m) => { const x = rate.find((q) => q[0] === m)![1]; return `${m}: ${Math.round((PAY.par[m] * (x / mean) ** (1 / PAY.power)) / 500) * 500}`; }).join(', '));
  if (process.argv.includes('--log')) console.log(A[0].log.join('\n'));
  const l0 = A[0];
  writeFileSync(new URL('../../ECONOMY.md', import.meta.url), `# Economy\n\nWritten by \`npm run economy\` (tools/bots/economy.ts). It plays ${N} whole careers for each kind of player, with run results from ${Object.values(all).flat().length} real autopilot runs, then checks the targets.\n\n${lines.join('\n')}\n\n## Targets\n\n${ok.map(([n, y, d]) => `- ${y ? 'Met' : '**Missed**'}: ${n} (${d})`).join('\n')}\n\n## How a run pays\n\nScore pay is \`${PAY.scale} x (score / map average) ^ ${PAY.power}\`: a ten times better score pays about ${(10 ** PAY.power).toFixed(1)} times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: ${tierPay.join(', ')} Tow Bucks.\n\nWhere an average player's money comes from: ${Object.entries(share).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.toLowerCase()} ${((v / tot) * 100).toFixed(0)}%`).join(', ')}.\n\nRiding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds ${PAY.fresh * 100}%.\n\n## One average career\n\n${l0.log.filter((x) => !/upgrade|saw /.test(x)).map((x) => '- ' + x).join('\n')}\n\n## What this cannot know\n\nThe autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (${FOCUS.average * 100}% divided by difficulty for an average player). It assumes ${MENU_MIN * 60} seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.\n`);
  if (ok.some((o) => !o[1])) process.exitCode = 1;
}
if (!isMainThread) { parentPort!.postMessage((workerData as Job[]).map((j) => ({ j, f: play(j) }))); }
else await main();
