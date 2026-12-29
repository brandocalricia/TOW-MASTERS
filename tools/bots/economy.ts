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
import { bestNextBuy, boatStats, buy, claimFeats, discover, finishRun, levelsOf, mapOpen, luckOf, offers, ridePower, starsOf, type Offer } from '../../src/game/progress.ts';
import { goalsOf, GOALS } from '../../src/data/goals.ts';
import { LOOK_PRIZES, PLACE_PRIZE, shopItem } from '../../src/data/cosmetics-shop.ts';
import { OUTFITS } from '../../src/data/outfits.ts';
import { lookPrice, PAY, SPONSORS } from '../../src/data/economy.ts';
import { mulberry32 } from '../../src/core/rng.ts';

type SkillName = keyof typeof SKILLS;
type Slim = Omit<RunFacts, 'free' | 'boat' | 'hour'>;
interface Job { map: MapId; skill: SkillName; tier: number; seed: number }
/** Careers of the average player, whose numbers are checked. A few unlucky ones in a hundred decide the longest wait, so sixteen are not enough. Weak and strong players only fill a row of the table. */
const N = Number(process.env.N ?? 100), SIDE = Math.min(N, 16); // JOBS=1: the bot runs on one core
/** SHIFT=1.1 or 0.9: would the targets still hold if every run paid that much more or less? N and SHIFT runs do not write ECONOMY.md. */
const SHIFT = Number(process.env.SHIFT ?? 1); for (const m of MAP_ORDER) PAY.map[m] *= SHIFT;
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
  const n = Number(process.env.JOBS) || Math.max(2, availableParallelism() - 1), t0 = Date.now(), out: Record<string, Slim[]> = {};
  const parts = await Promise.all(Array.from({ length: n }, (_, w) => new Promise<{ j: Job; f: Slim }[]>((ok, bad) => { const k = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === w) }); k.on('message', ok); k.on('error', bad); })));
  for (const { j, f } of parts.flat()) (out[key(j.map, j.skill, j.tier)] ??= []).push(f);
  writeFileSync(file, JSON.stringify({ id, runs: out })); console.log(`${jobs.length} bot runs in ${((Date.now() - t0) / 1000).toFixed(0)} s`); return out;
}

interface Career { hours: number; done: boolean; firstBuy: number; early: number[]; late: number[]; big: number[]; small: number[]; prize: number[]; log: string[]; earned: number; runs: number; perMap: Record<string, { pay: number; min: number; n: number }>; share: Record<string, number>; mapsAt: Record<string, number>; goals: number; /** end of each run in minutes, its length with the menus, all it paid, stars */ pays: [number, number, number, number][]; marks: string[] }
/** Minutes between runs for looking at results, menus and the garage. */
const MENU_MIN = 0.75;
const FOCUS: Record<SkillName, number> = { weak: 0.15, average: 0.28, strong: 0.55 };

/** What counts as "something new", early and late alike: a map, a ride, a boat, a driver, a full costume, or an outfit or look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras, and so are the small prizes in hidden places. */
const COSTUMES = new Set(OUTFITS.filter((x) => x.slot === 'full').map((x) => x.id));
/** Prizes that are one piece of clothing: counted as new, and shown apart so nobody has to take that on trust. */
const COSTUME_NAMES = new Set(OUTFITS.filter((x) => x.slot === 'full').map((x) => x.name));
const SMALL_PRIZES = new Set([...PLACE_PRIZE.values()].map((i) => i.name));
const isHeadline = (what: string, o?: Offer) => (SMALL_PRIZES.has(what.replace(/^\w+ /, '')) ? false : o ? o.kind === 'ride' || o.kind === 'boat' || (o.kind === 'cosmetic' && COSTUMES.has(o.id)) : /^(map|ride|boat|driver|outfit|look) /.test(what));
/** Minutes per new thing over the first two hours and over the rest, dry spells included. */
const pace = (at: number[], end: number): [number, number] => { const e = at.filter((x) => x < 120).length, l = at.length - e; return [120 / Math.max(1, e), (end - 120) / Math.max(1, l)]; };
/** The ladder of prizes for time on the water, which keeps the second half of a career worth riding. */
const LADDER = LOOK_PRIZES.filter((p) => p.count === 'time').map((p) => `${shopItem(p.id)!.name} ${(p.need / 60).toLocaleString('en-US')}`);
const avgOf = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

function career(skill: SkillName, seed: number, all: Record<string, Slim[]>, maxH = 150): Career {
  const s: Save = newSave(), r = mulberry32(seed * 97 + 5), perMap: Career['perMap'] = {}, share: Record<string, number> = {}, mapsAt: Record<string, number> = {}, log: string[] = [];
  let min = 3, runsN = 0, firstBuy = -1, lastNew = 3; const marks: string[] = [], pays: Career['pays'] = [], early: number[] = [], late: number[] = [], big: number[] = [], small: number[] = [], prize: number[] = [];
  const fresh = (what: string, isNew = true, o?: Offer) => { if (isNew) { const gap = min - lastNew; if (gap > 0.01) (min < 120 ? early : late).push(gap); lastNew = min; (isHeadline(what, o) ? big : small).push(min); if (/^outfit /.test(what) && !COSTUME_NAMES.has(what.slice(7))) prize.push(min); } log.push(`${(min / 60).toFixed(1)} h  ${what}`); };
  let done = false;
  while (min < maxH * 60) {
    // Where to ride: mostly where goals are open, and never the same place three times running.
    const open = MAP_ORDER.filter((m) => mapOpen(s, m)), todo = open.filter((m) => goalsOf(m).some((g) => !s.goals.includes(g.id)));
    const pool = (r() < 0.75 && todo.length ? todo : open).filter((m) => open.length < 2 || !(s.recent[0]?.map === m && s.recent[1]?.map === m)); const map = byPay(pool.length ? pool : open, r);
    const owned = RIDES.filter((x) => s.rides.includes(x.id)).sort((a, b) => ridePower(b) - ridePower(a)), ride = owned[Math.min(owned.length - 1, Math.floor(r() * r() * Math.min(5, owned.length)))];
    const boat = BOATS.filter((b) => s.boats[b.id]).sort((a, b) => avg(boatStats(b, levelsOf(s, b.id))) - avg(boatStats(a, levelsOf(s, a.id))))[0], bl = avg(boatStats(boat, levelsOf(s, boat.id)));
    const tier = Math.max(1, Math.min(5, Math.round((ride.tier + (1 + (bl - 1) / 2)) / 2 + (r() - 0.5) * 0.6)));
    const bag = all[key(map, skill, tier)], b = bag[Math.floor(r() * bag.length)];
    const f: RunFacts = { ...structuredClone(b), ride: ride.id, boat: boat.id, free: false, hour: r() * 24 };
    // Bots never aim for a goal; people do. One open goal per run gets a real attempt.
    const g = goalsOf(map).filter((x) => !s.goals.includes(x.id) && x.req.k !== 'items' && !(x.req.k === 'stat' && ['score', 'time', 'distance'].includes(x.req.stat)))[0];
    if (g && f.stats.time > 45 && r() < FOCUS[skill] / g.diff * (0.55 + tier * 0.25)) { const q = g.req; if (q.k === 'spot') (f.spots[q.spot] ??= []).push(q.tag); else if (q.k === 'stat') (f.stats[q.stat] as number) = Math.max(f.stats[q.stat] as number, q.n); else if (q.k === 'count') f.tags[q.tag] = Math.max(f.tags[q.tag] ?? 0, q.n); else if (q.k === 'secret') f.stats.secrets.push(q.area); }
    else if (f.stats.time > 90 && r() < FOCUS[skill] * 0.25) { const a = MAPS[map].areas.find((x) => !s.areas.includes(x)); if (a) f.stats.secrets.push(a); }
    if (f.stats.time > 60 && r() < 0.25) for (const i of [0, 1, 2, 3, 4]) if (!s.items[map]?.includes(i)) { f.items.push(i); break; }
    runsN++; min += f.stats.time / 60 + MENU_MIN;
    const p = finishRun(s, f); if (Math.floor((min - f.stats.time / 60) / 240) < Math.floor(min / 240)) marks.push(`${(min / 60).toFixed(0)} h: ${s.totals.tricks} tricks, ${s.totals.saves} saves, ${s.totals.perfects} perfects, ${Math.round(s.totals.night / 60)} min night, ${s.areas.length} places, ${s.totals.rails} rails`); pays.push([min, f.stats.time / 60 + MENU_MIN, p.total, starsOf(s)]); for (const l of p.lines) { const k = l.label.replace(/ x[\d.]+$/, ''); share[k] = (share[k] ?? 0) + l.amount; }
    const pm = (perMap[map] ??= { pay: 0, min: 0, n: 0 }); pm.pay += p.lines.filter((l) => l.kind === 'base' || l.kind === 'cut' || l.label === 'Mixed it up').reduce((a, l) => a + l.amount, 0); pm.min += f.stats.time / 60 + MENU_MIN; pm.n++;
    for (const u of p.unlocks) { fresh(`${u.kind} ${u.name}`); if (u.kind === 'map') mapsAt[u.id] = min; }
    // Rare events: one about every 4 runs, from a pool of 9 kinds. The monster is rarer.
    if (runsN > 12 && r() < 0.25) { const ids = ['meteors', 'breach', 'ghostship', 'tide', 'e5', 'e6', 'e7', 'saucer', 'leviathan'], luck = luckOf(s), wish = (['leviathan', 'saucer'] as const).find((x) => r() < 0.05 * ((luck[x] ?? 1) - 1)), id = wish ?? ids[Math.floor(r() ** 2.6 * 9)]; const d = discover(s, id); if (d.first) fresh(`saw ${id}`, false); for (const u of d.unlocks) fresh(`${u.kind} ${u.name}`); }
    for (const u of claimFeats(s)) fresh(`${u.kind} ${u.name}`);
    for (let k = 0; k < 6; k++) {
      const o = choose(s, r, min - (big[big.length - 1] ?? 3)); if (!o) break; if (buy(s, o) !== 'ok') break;
      if (firstBuy < 0) firstBuy = runsN; min += 0.2; fresh(`${o.kind} ${o.name} (${o.price})`, o.kind !== 'upgrade', o);
    }
    if (!offers(s).length && GOALS.filter((x) => s.goals.includes(x.id)).length >= GOALS.length * 0.9) { done = true; break; }
  }
  return { hours: min / 60, done, firstBuy, early, late, log, big, small, prize, earned: s.earned, runs: runsN, perMap, share, mapsAt, goals: s.goals.length, pays, marks };
}
/** People like the places that pay better, without staying in one. */
function byPay(l: MapId[], r: () => number): MapId { const w = l.map((m) => PAY.map[m] ** 1.5); let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((x -= w[i]) < 0) return l[i]; return l[l.length - 1]; }
const avg = (o: Record<string, number>) => { const v = Object.values(o); return v.reduce((a, b) => a + b, 0) / v.length; };
/** After this many minutes without anything new, a person stops buying small things and saves for the next ride, boat or costume. */
const PATIENCE = 40;
/** Shops like a person: usually the sensible upgrade, sometimes something pretty, saves up for the next big thing. */
function choose(s: Save, r: () => number, /** minutes since the last new thing */ wait: number): Offer | null {
  const can = offers(s).filter((o) => o.price <= s.bucks); if (!can.length) return null;
  const big = offers(s).filter((o) => o.kind === 'ride' || o.kind === 'boat').sort((a, b) => a.price - b.price)[0];
  if (big && big.price <= s.bucks) return big; if (wait > PATIENCE && offers(s).some((o) => isHeadline('', o))) return can.filter((o) => isHeadline('', o)).sort((a, b) => a.price - b.price)[0] ?? null;
  const spare = big ? s.bucks < big.price * 0.55 || s.bucks > big.price : true;
  if (!spare) return null;
  if (r() < 0.45) return can.filter((o) => o.kind === 'cosmetic' && (!big || o.price < big.price * 0.6)).sort((a, b) => a.price - b.price)[Math.floor(r() * 3)] ?? null;
  const n = bestNextBuy(s); if (n && n.price <= s.bucks && (!big || n.price < big.price * 0.6)) return n;
  return big ? null : can.sort((a, b) => a.price - b.price)[0];
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] ?? 0; };
const p90 = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * 0.9)] ?? 0; };

async function main() {
  const all = await runs(), lines: string[] = [], ok: [string, boolean, string][] = [], res = {} as Record<SkillName, Career[]>;
  for (const k of Object.keys(SKILLS) as SkillName[]) res[k] = Array.from({ length: k === 'average' ? N : SIDE }, (_, i) => career(k, i + 1, all));
  const A = res.average, H = med(A.map((c) => c.hours));
  const pc = (k: SkillName, f: (c: Career) => number[]): [number, number] => { const l = res[k].map((c) => pace(f(c), c.hours * 60)); return [avgOf(l.map((x) => x[0])), avgOf(l.map((x) => x[1]))]; };
  const every = (c: Career) => [...c.big, ...c.small];
  lines.push('| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |', '|---|---|---|---|---|---|---|---|---|');
  for (const k of Object.keys(res) as SkillName[]) { const c = res[k]; lines.push(`| ${k} | ${med(c.map((x) => x.hours)).toFixed(0)}${c.every((x) => x.done) ? '' : ' (not all finished)'} | ${med(c.map((x) => x.runs))} | ${Math.max(...c.map((x) => x.firstBuy))} | ${pc(k, (x) => x.big).map((v) => v.toFixed(1) + ' min').join(' | ')} | ${pc(k, every).map((v) => v.toFixed(1) + ' min').join(' | ')} | ${med(c.map((x) => x.goals))} of ${GOALS.length} |`); }
  ok.push(['About 30 hours for an average player', H >= 26 && H <= 34, `${H.toFixed(1)} h`]);
  ok.push(['First purchase within 2 runs', A.every((c) => c.firstBuy <= 2), `run ${Math.max(...A.map((c) => c.firstBuy))}`]);
  const [bigE, bigL] = pc('average', (c) => c.big), [allE, allL] = pc('average', every), within = (v: number, a: number, b: number) => Math.round(v * 10) / 10 >= a && Math.round(v * 10) / 10 <= b;
  ok.push(['A new thing every 10 to 15 min in the first 2 hours', within(bigE, 10, 15), `every ${bigE.toFixed(1)} min`]);
  ok.push(['A new thing every 30 to 45 min later', within(bigL, 30, 45), `every ${bigL.toFixed(1)} min`]);
  const [strE, strL] = pc('average', (c) => c.big.filter((x) => { const n = c.prize.filter((y) => y === x).length; return c.big.filter((y) => y === x).length > n; })), nBig = med(A.map((c) => c.big.length)), nAll = nBig + med(A.map((c) => c.small.length)), nE = med(A.map((c) => c.big.filter((x) => x < 120).length));
  /** All waits of a career in minutes, the one from the last new thing to the very end included. */
  const waits = (c: Career): [number, number][] => { const b = [3, ...c.big, c.hours * 60]; return b.slice(1).map((x, k) => [x - b[k], b[k] / 60]); };
  const drought = A.map((c) => { const b = [3, ...c.big, c.hours * 60]; return Math.max(...b.slice(1).map((x, k) => x - b[k])); });
  const tail = A.map((c) => c.hours * 60 - Math.max(...c.big));
  ok.push(['No average career ever goes over 90 min without a new thing, from the start to its very end', Math.max(...drought) <= 90, `longest ${Math.max(...drought).toFixed(0)} min, typical longest ${med(drought).toFixed(0)}; after the last new thing ${med(tail).toFixed(0)} min, at most ${Math.max(...tail).toFixed(0)}`]);
  if (process.argv.includes('--waits')) for (const c of A.slice(0, 3)) console.log(c.marks.join(' | ')); if (process.argv.includes('--waits')) for (const c of A) { console.log(c.hours.toFixed(1), waits(c).sort((x, y) => y[0] - x[0]).slice(0, 6).map(([d, at]) => `${d.toFixed(0)} min from ${at.toFixed(1)} h`).join('; ')); }
  // income by stage of the career
  // Tenths of each career, so that quick and slow careers count the same at every stage.
  const inc = Array.from({ length: 10 }, (_, k) => { let pay = 0, mn = 0, st = 0, n = 0, at = 0; for (const c of A) { const T = c.pays[c.pays.length - 1][0]; for (const [t, d, p, q] of c.pays) if (Math.min(9, Math.floor((t / T) * 10)) === k) { pay += p; mn += d; st += q; n++; } at += T / 60; } const H1 = at / A.length; return { a: ((H1 * k) / 10).toFixed(1), b: ((H1 * (k + 1)) / 10).toFixed(1), perHour: (pay / mn) * 60, stars: st / n }; });
  console.log('Tow Bucks per hour by stage, average player'); for (const x of inc) console.log(`  ${String(x.a).padStart(4)} to ${String(x.b).padEnd(3)} h ${x.perHour.toFixed(0).padStart(8)}   ${x.stars.toFixed(0)} stars`);
  ok.push(['Income per hour rises at every stage', inc.every((x, i) => !i || x.perHour > inc[i - 1].perHour), inc.map((x) => `${(x.perHour / 1000).toFixed(1)}k`).join(', ')]);
  // best map
  const rate: [string, number][] = MAP_ORDER.map((m) => { let pay = 0, mn = 0; for (const t of TIERS) for (const f of all[key(m, 'average', t)]) { pay += PAY.map[m] * (PAY.scale * (f.stats.score / PAY.par[m]) ** PAY.power + f.stats.coins * PAY.coin + Math.min(PAY.kindMax, f.stats.kinds) * PAY.kind); mn += f.stats.time / 60 + MENU_MIN; } return [m, pay / mn]; });
  const mean = rate.reduce((a, [, v]) => a + v, 0) / rate.length, spread = Math.max(...rate.map(([, v]) => Math.abs(v / mean - 1)));
  ok.push(['Every map pays clearly more than the one before', rate.every(([, v], k) => !k || v >= rate[k - 1][1] * 1.08), rate.map(([m, v]) => `${m} ${v.toFixed(0)}`).join(', ') + ' per minute, before the sponsor']);
  ok.push(['No old map can be farmed better than switching between the newest two', rate.every(([, v], k) => k < 2 || rate.slice(0, k - 1).every(([, o]) => o * (1 + PAY.fresh * 0.8) < (v + rate[k - 1][1]) / 2)), 'also with the bonus for a change of scenery']);
  const repeatPay = PAY.repeat[PAY.repeat.length - 1], best = Math.max(...rate.map(([, v]) => v));
  ok.push(['Repeating the best map is worse than switching between the best two', best * repeatPay < (rate[5][1] + rate[6][1]) / 2 * (1 + PAY.fresh * 0.5), `${(best * repeatPay).toFixed(0)} against ${((rate[5][1] + rate[6][1]) / 2 * (1 + PAY.fresh * 0.5)).toFixed(0)} per minute`]);
  const tierPay = TIERS.map((t) => med(all[key('pine', 'average', t)].map((f) => PAY.scale * (f.stats.score / PAY.par.pine) ** PAY.power)).toFixed(0));
  const share: Record<string, number> = {}; for (const c of A) for (const k in c.share) share[k] = (share[k] ?? 0) + c.share[k]; const tot = Object.values(share).reduce((a, b) => a + b, 0);
  console.log(lines.join('\n')); for (const [n, y, d] of ok) console.log(`${y ? 'PASS' : 'FAIL'}  ${n}: ${d}`);
  console.log('score pay by gear tier', tierPay.join(' '), ' total earned', med(A.map((c) => c.earned)));
  console.log('suggested par:', MAP_ORDER.map((m) => { const x = rate.find((q) => q[0] === m)![1]; return `${m}: ${Math.round((PAY.par[m] * (x / mean) ** (1 / PAY.power)) / 500) * 500}`; }).join(', '));
  console.log('longest wait for a new thing', med(drought).toFixed(0), 'min; new things per career', med(A.map((c) => c.big.length)), 'and other items', med(A.map((c) => c.small.length)), ' every item:', allE.toFixed(1), allL.toFixed(1), ' without single prize pieces:', strE.toFixed(1), strL.toFixed(1));
  if (process.argv.includes('--big')) for (const c of A.slice(0, 3)) console.log(c.big.map((x) => (x / 60).toFixed(1)).join(' '));
  if (process.argv.includes('--log')) console.log(A[0].log.join('\n'));
  const l0 = A[0];
  if (!process.env.N && SHIFT === 1) writeFileSync(new URL('../../ECONOMY.md', import.meta.url), `# Economy\n\nWritten by \`npm run economy\` (tools/bots/economy.ts). It plays ${N} whole careers of an average player and ${SIDE} each of a weak and a strong one, with run results from ${Object.values(all).flat().length} real autopilot runs, then checks the targets.\n\n${lines.join('\n')}\n\n## Targets\n\n${ok.map(([n, y, d]) => `- ${y ? 'Met' : '**Missed**'}: ${n} (${d})`).join('\n')}\n\n## What counts as a new thing\n\nThe same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count, and neither do the 14 small prizes in hidden places. Every wait is included, also the one from the last new thing to the end of the career: the numbers are the time divided by the number of new things.\n\nThe sum: ${nBig} new things in ${H.toFixed(1)} hours, ${nE} of them in the first 2 hours. That leaves ${nBig - nE} for ${((H - 2) * 60).toFixed(0)} minutes, about one every ${(((H - 2) * 60) / (nBig - nE)).toFixed(0)}.\n\nWhat this rule hides:\n\n- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits ${strE.toFixed(1)} min early and ${strL.toFixed(1)} min later${strL > 45 ? ', which misses the target of 30 to 45' : ''}.\n- Counting every shop item, it is ${allE.toFixed(1)} min early and ${allL.toFixed(1)} min later, which is **not** 10 to 15 and 30 to 45. It cannot be: ${nAll} items in 30 hours is one every ${((30 * 60) / nAll).toFixed(0)} min, and 45 min each would take ${((nAll * 45) / 60).toFixed(0)} hours.\n- He is patient: after ${PATIENCE} minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.\n- The second half is held up by ${LADDER.length} prizes for time on the water, in minutes: ${LADDER.join(', ')}. They count minutes because tricks and distance run up to an hour apart between two riders by then. The last ones lie past the end of most careers, so there is still something to ride for.\n- These are averages. Counted from the first minute to the last, the longest single wait in a typical average career is ${med(drought).toFixed(0)} min, and ${Math.max(...drought).toFixed(0)} min in the worst of the ${N}.\n- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.\n\n## How a run pays\n\nScore pay is \`${PAY.scale} x (score / map average) ^ ${PAY.power}\`: a ten times better score pays about ${(10 ** PAY.power).toFixed(1)} times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: ${tierPay.join(', ')} Tow Bucks.\n\nWhere an average player's money comes from: ${Object.entries(share).filter(([, v]) => v / tot >= 0.005).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.toLowerCase()} ${((v / tot) * 100).toFixed(0)}%`).join(', ')}.\n\nRiding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds ${PAY.fresh * 100}%.\n\nThen everything on the payslip except goals and rare sights is multiplied twice. First by the map: ${MAP_ORDER.map((m) => `${MAPS[m].name} x${PAY.map[m]}`).join(', ')}. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): ${SPONSORS.slice(1).map((x) => `${x.stars} stars x${x.pay}`).join(', ')}.\n\n## Income through the career\n\n| Hours played | Tow Bucks per hour | Stars |\n|---|---|---|\n${inc.map((x) => `| ${x.a} to ${x.b} | ${Math.round(x.perHour / 100) * 100} | ${x.stars.toFixed(0)} |`).join('\n')}\n\nPrices follow it. A look worth 600 in the shop lists costs ${lookPrice(600)}, one worth 1,000 ${lookPrice(1000)}, 3,000 ${lookPrice(3000)}, and the dearest costume ${lookPrice(9600)}. Early things become small change, and the last rides and boats take ${Math.round((Math.max(...RIDES.map((x) => x.price)) / inc[inc.length - 1].perHour) * 60)} minutes of late income at most.\n\n## One average career\n\n${l0.log.filter((x) => !/upgrade|saw /.test(x)).map((x) => '- ' + x).join('\n')}\n\n## What this cannot know\n\nThe autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (${Math.round(FOCUS.average * 100)}% divided by difficulty for an average player). It assumes ${MENU_MIN * 60} seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.\n`);
  if (ok.some((o) => !o[1])) process.exitCode = 1;
}
if (!isMainThread) { parentPort!.postMessage((workerData as Job[]).map((j) => ({ j, f: play(j) }))); }
else await main();
