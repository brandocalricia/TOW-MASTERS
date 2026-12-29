import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, type Save } from '../src/game/save.ts';
import { Bot, SKILLS } from '../src/sim/bot.ts';
import { NEUTRAL } from '../src/data/look.ts';
import { OUTFITS, wear } from '../src/data/outfits.ts';
import { advice, bestNextBuy, buy, claimFeats, claimGoals, claimSponsor, discover, FEATS, finishRun, goalMet, mapOpen, offerName, offers, rideSetup, sponsorOf, starsOf } from '../src/game/progress.ts';
import { FactTracker, bookIds, type RunFacts } from '../src/game/facts.ts';
import { Scorer } from '../src/sim/score.ts';
import { GOALS, goalsOf } from '../src/data/goals.ts';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { BOATS, RIDES } from '../src/data/gear.ts';
import { LOOK_PRIZES } from '../src/data/cosmetics-shop.ts';
import { SPOTS } from '../src/sim/world.ts';
import { lookPrice, PAY, SPONSORS, upgradePrice } from '../src/data/economy.ts';
import { Sim, type AirTrick } from '../src/sim/rider.ts';

const air = (o: Partial<AirTrick> = {}): AirTrick => ({ spin: 0, flip: 0, grabs: [], passes: 0, sig: null, air: 1, height: 2, switched: false, grade: 'clean', wakeToWake: false, fromRail: false, fromRamp: false, spot: '', dist: 10, ...o });
const sim = { speed: 10 } as Sim;
const facts = (map: RunFacts['map'] = 'pine', tricks: AirTrick[] = [], score = 0): RunFacts => { const sc = new Scorer(); for (const t of tricks) sc.handle({ t: 'land', trick: t }, sim); sc.finish(); if (score) sc.s.score = score; const f = new FactTracker(sc, { map, ride: 'woodskis', boat: 'skiff', hour: 12, free: false }); f.pull(); return f.f; };

test('every map has 8 goals with unique ids, and spot goals name real spots', () => {
  assert.equal(new Set(GOALS.map((g) => g.id)).size, GOALS.length);
  for (const m of MAP_ORDER) { assert.equal(goalsOf(m).length, 8); assert.ok(goalsOf(m).some((g) => g.hidden)); for (const g of goalsOf(m)) { if (g.req.k === 'spot') assert.ok([...SPOTS[m], MAPS[m].showpiece.name].includes(g.req.spot), g.name); if (g.req.k === 'secret') assert.ok(MAPS[m].areas.includes(g.req.area)); } }
});
test('a trick at a named spot finishes its goal once and pays right away', () => {
  const s = newSave(), f = facts('pine', [air({ spin: 540, spot: 'Old Mill Kicker' })]); const won = claimGoals(s, f);
  assert.deepEqual(won.map((g) => g.id), ['pine4']); assert.equal(s.bucks, won[0].pay); assert.equal(claimGoals(s, f).length, 0);
  assert.ok(!goalMet(GOALS.find((g) => g.id === 'pine4')!, newSave(), facts('pine', [air({ spin: 180, spot: 'Old Mill Kicker' })])));
});
test('trick book entries follow the name on screen', () => {
  const f = facts('pine', [air({ spin: 540, grabs: [{ id: 'indy', t: 0.5 }] }), air({ spin: -360, flip: -1 }), air({ spin: 360, passes: 2 }), air({ spin: 180, fromRail: true })]);
  assert.ok(f.book.bs540 && f.book.indy && f.book.cork360 && f.book.pass2 && f.book.railspin); assert.ok(!f.book.fs360);
  assert.deepEqual(bookIds({ name: 'Switch Frontside 540', key: '', pts: 1, grade: '', air: air({ spin: 540, switched: true }), spot: '', extra: '' }), ['fs540']);
});
/** A real run: long enough and with a landed trick. */
const ridden = (map: RunFacts['map'] = 'pine', score = 20000): RunFacts => { const f = facts(map, [air({ spin: 180 })], score); f.stats.time = 60; return f; };
test('payout: lines add up, first tricks pay once, repeats pay less, a new map pays more', () => {
  const s = newSave(), run = () => ridden(); s.rides.push('slalom'); const a = finishRun(s, run()); assert.equal(a.total, a.lines.reduce((x, l) => x + l.amount, 0)); assert.equal(s.bucks, a.total); assert.ok(a.firstTricks.includes('bs180'));
  const pays = [0, 0, 0, 0].map(() => finishRun(s, run()).lines.filter((l) => l.kind !== 'goal').reduce((x, l) => x + l.amount, 0)); assert.ok(pays[3] < pays[0]); assert.ok(!finishRun(s, run()).firstTricks.length);
  s.goals.push(...goalsOf('pine').map((g) => g.id)); const c = finishRun(s, ridden('coral')); assert.ok(c.lines.some((l) => l.label === 'Change of scenery'));
});
test('a quick restart is not a run: it uses up no bonus, counts as no repeat and warms no hint', () => {
  const s = newSave(), has = (p: ReturnType<typeof finishRun>, l: string) => p.lines.some((x) => x.label === l); s.rides.push('slalom'); s.goals = GOALS.slice(0, 16).map((g) => g.id);
  const short = ridden('coral', 300); short.stats.time = 6; const none = facts('coral', [], 900); none.stats.time = 45;
  for (const f of [short, none, short, none]) { const p = finishRun(s, f); for (const l of ['New map', 'Change of scenery', 'Different ride', 'Same run again']) assert.ok(!has(p, l), l); } assert.deepEqual(s.recent, []); assert.equal(s.records.coral, undefined);
  assert.ok(has(finishRun(s, ridden('coral')), 'New map')); assert.equal(s.records.coral!.runs, 1); finishRun(s, short); assert.equal(s.records.coral!.runs, 1); assert.equal(s.records.coral!.score, 20000);
  assert.ok(!has(finishRun(s, ridden('coral')), 'Same run again')); assert.ok(has(finishRun(s, ridden('coral')), 'Same run again'), 'the third real one in a row'); for (let i = 0; i < 3; i++) finishRun(s, { ...short, map: 'pine' }); assert.ok(has(finishRun(s, ridden('coral')), 'Same run again'), 'short runs elsewhere are no trick around it');
});
test('nobody is punished for repeating while there is nothing else to ride', () => {
  const s = newSave(); for (let i = 0; i < 6; i++) assert.ok(!finishRun(s, ridden()).lines.some((l) => l.kind === 'cut')); s.rides.push('slalom'); assert.ok(finishRun(s, ridden()).lines.some((l) => l.kind === 'cut'));
});
test('Free Ride keeps what is found, and its first pay waits for a real run', () => {
  const s = newSave(), area = MAPS.pine.areas[0], find = (free: boolean) => { const f = ridden(); f.free = free; f.stats.secrets = [area]; f.items = [2]; return f; }, line = (p: ReturnType<typeof finishRun>) => p.lines.find((l) => l.label === 'Hidden places')?.amount;
  const p = finishRun(s, find(true)); assert.equal(p.total, 0); assert.equal(s.bucks, 0); assert.deepEqual(s.areas, [area]); assert.deepEqual(s.items.pine, [2]); assert.deepEqual(s.owed, [area]); finishRun(s, find(true)); assert.deepEqual(s.areas, [area]);
  assert.equal(line(finishRun(s, find(false))), PAY.secretFirst); assert.deepEqual(s.owed, []); assert.equal(line(finishRun(s, find(false))), PAY.secretAgain); assert.deepEqual(s.areas, [area]);
});
test('ten times the score never pays ten times the money', () => assert.ok(10 ** PAY.power < 5));
test('goals open maps, never money', () => {
  const s = newSave(); s.bucks = 1e6; assert.ok(!mapOpen(s, 'coral')); s.goals.push('pine1', 'pine2', 'pine3'); assert.ok(!mapOpen(s, 'coral')); const p = finishRun(s, facts('pine', [air({ spin: 360, spot: 'Old Mill Kicker' })])); assert.ok(mapOpen(s, 'coral')); assert.ok(p.unlocks.some((u) => u.id === 'coral'));
});
test('free ride marks tricks as landed but pays nothing, and the first-time bonus still waits', () => {
  const s = newSave(), f = facts('pine', [air({ spin: 180 })]); f.free = true; assert.equal(finishRun(s, f).total, 0); assert.equal(s.bucks, 0); assert.equal(s.book.bs180.n, 1); f.free = false; assert.ok(finishRun(s, f).firstTricks.includes('bs180'));
});
test('shopping: too poor, buying, owning, secrets stay locked, upgrades stop at 5', () => {
  const s = newSave(); assert.equal(buy(s, { kind: 'ride', id: 'slalom' }), 'poor'); s.bucks = 1e6; assert.equal(buy(s, { kind: 'ride', id: 'slalom' }), 'ok'); assert.equal(buy(s, { kind: 'ride', id: 'slalom' }), 'owned'); assert.equal(buy(s, { kind: 'ride', id: 'bathtub' }), 'locked'); assert.equal(buy(s, { kind: 'boat', id: 'duckboat' }), 'locked');
  for (let i = 0; i < 5; i++) assert.equal(buy(s, { kind: 'upgrade', id: 'x', boat: 'skiff', stat: 'engine' }), 'ok'); assert.equal(buy(s, { kind: 'upgrade', id: 'x', boat: 'skiff', stat: 'engine' }), 'owned'); assert.equal(s.bucks + s.spent, 1e6);
  assert.ok(upgradePrice(100, 5) > upgradePrice(100, 1)); assert.ok(bestNextBuy(s)); for (let i = 0; i < 500; i++) { const o = offers(s)[0]; if (!o) break; s.bucks = 1e6; buy(s, o); } assert.equal(offers(s).length, 0);
});
test('discoveries unlock the secret ride and boat once', () => { const s = newSave(); assert.deepEqual(discover(s, 'saucer').unlocks.map((u) => u.id), ['saucer']); assert.equal(discover(s, 'saucer').first, false); assert.deepEqual(discover(s, 'leviathan').unlocks.map((u) => u.id), ['duckboat']); });
test('surviving the monster pays 1000 the first time, 200 after that, and stands on the payslip', () => {
  const s = newSave(), a = discover(s, 'leviathan'), b = discover(s, 'leviathan'); assert.deepEqual([a.first, a.pay, b.first, b.pay, s.bucks], [true, PAY.monster, false, PAY.monsterAgain, PAY.monster + PAY.monsterAgain]);
  assert.equal(discover(s, 'meteors').pay, PAY.event); assert.equal(discover(s, 'meteors').pay, 0);
  const before = s.bucks, p = finishRun(s, facts('pine', []), [], undefined, [{ note: 'Old Hollowback', amount: 1000 }]), line = p.lines.find((l) => l.label === 'Rare sight'); assert.equal(line?.amount, 1000); assert.equal(p.total - 1000, s.bucks - before);
});
test('clothes are looks only: any outfit rides, scores and pays exactly the same', () => {
  const play = (s: Save) => { const g = rideSetup(s), sim = new Sim({ map: MAPS.pine, seed: 77, ...g }), sc = new Scorer(g.rideBonus), bot = new Bot(SKILLS.strong, 7), tr = new FactTracker(sc, { map: 'pine', ride: s.pick.ride, boat: s.pick.boat, hour: 12, free: false }); let track = 0; for (let n = 0; n < 45 * 120 && sim.mode !== 'fall'; n++) { sim.step(bot.step(sim)); for (const e of sim.events) sc.handle(e, sim); sim.events.length = 0; sim.fresh.length = 0; sc.tick(sim, 1 / 120); track = (track * 31 + sim.u * 1e6 + sim.d * 1e3 + sim.y * 1e6) % 1e12; } sc.finish(); tr.pull(); const p = finishRun(s, tr.f); return JSON.stringify([g, track, tr.f.stats, p.total, p.lines]); };
  const plain = play(newSave()); for (const o of OUTFITS.filter((x, i) => x.slot === 'full' || x.earn || i % 6 === 0)) { const s = newSave(); s.cosmetics.push(o.id); s.look = { ...NEUTRAL, outfit: { [o.slot]: wear(o.id) } }; assert.equal(play(s), plain, o.id); }
});
test('prizes and hidden suits cannot be bought, only earned', () => {
  const s = newSave(); s.bucks = 1e9; for (const o of OUTFITS.filter((x) => x.earn || x.secret)) { assert.equal(buy(s, { kind: 'cosmetic', id: o.id }), 'locked'); assert.ok(!offers(s).some((x) => x.id === o.id)); }
  s.goals.push(...goalsOf('neon').slice(1).map((g) => g.id)); assert.ok(!claimFeats(s).some((u) => u.id === 'discosuit')); s.goals.push(goalsOf('neon')[0].id); assert.ok(claimFeats(s).some((u) => u.id === 'discosuit' && u.kind === 'outfit')); assert.ok(s.cosmetics.includes('discosuit'));
});
test('later maps and better sponsors multiply a run, and the payslip says so in lines that add up', () => {
  for (let i = 1; i < MAP_ORDER.length; i++) assert.ok(PAY.map[MAP_ORDER[i]] >= PAY.map[MAP_ORDER[i - 1]] * 1.1); for (let i = 1; i < SPONSORS.length; i++) assert.ok(SPONSORS[i].pay > SPONSORS[i - 1].pay && SPONSORS[i].stars > SPONSORS[i - 1].stars);
  const pay = (map: RunFacts['map'], up: number) => { const s = newSave(); s.goals = GOALS.map((g) => g.id); s.boats.skiff = { engine: up, ballast: up, tower: up, hull: up }; const p = finishRun(s, facts(map, [], PAY.par[map])); assert.equal(p.total, p.lines.reduce((a, l) => a + l.amount, 0)); assert.equal(s.bucks, p.total); return p; };
  const a = pay('pine', 0), b = pay('storm', 0); assert.ok(Math.abs(b.total / a.total - PAY.map.storm) < 0.05); assert.ok(b.lines.some((l) => l.label === `Map pays x${PAY.map.storm}`)); assert.ok(!a.lines.some((l) => l.label.startsWith('Map pays'))); assert.ok(a.lines.some((l) => l.label.startsWith('Sponsor pays x'))); assert.ok(pay('storm', 5).total > b.total);
});
test('stars: goals, rides, boats, upgrades and hidden places; every sponsor is announced once', () => {
  const s = newSave(); assert.equal(starsOf(s), 0); assert.equal(sponsorOf(s).now.pay, 1); s.goals = goalsOf('pine').map((g) => g.id); assert.equal(starsOf(s), 8); assert.equal(claimSponsor(s)?.name, SPONSORS[1].name); assert.equal(claimSponsor(s), null); s.rides.push('slalom'); s.areas.push('Mill Pond'); s.boats.skiff!.engine = 2; assert.equal(starsOf(s), 12);
  const most = GOALS.length + RIDES.length - 1 + BOATS.length - 1 + BOATS.length * 20 + 14; assert.ok(SPONSORS.at(-1)!.stars <= most - 10, 'the best sponsor does not need every last thing');
});
test('looks that are prizes: won by counting, never sold', () => {
  for (const p of LOOK_PRIZES) { const f = FEATS.find((x) => x.id === p.id)!; assert.ok(f, p.id); const s = newSave(); assert.equal(buy(s, { kind: 'cosmetic', id: p.id }), 'locked'); if (p.count === 'goals') s.goals = GOALS.slice(0, p.need).map((g) => g.id); else s.totals[p.count] = p.need; assert.deepEqual(f.progress(s), [f.progress(s)[1], f.progress(s)[1]]); assert.ok(claimFeats(s).some((u) => u.id === p.id && u.kind === (OUTFITS.some((o) => o.id === p.id) ? 'outfit' : 'look'))); assert.ok(s.cosmetics.includes(p.id)); if (p.count === 'goals') s.goals.pop(); else s.totals[p.count] = p.need - 61; assert.ok(!f.done(s)); }
});
test('prices: a more special look costs more, a part costs less than its costume, a better ride or boat costs more than the one before', () => {
  let was = 0; for (let w = 600; w <= 9600; w += 10) { assert.ok(lookPrice(w) >= was); was = lookPrice(w); } for (const o of OUTFITS) if (o.of && o.price) { const c = OUTFITS.find((x) => x.id === o.of)!; if (c.price) assert.ok(o.price < c.price, o.id); }
  for (const l of [RIDES, BOATS]) for (const t of [2, 3, 4, 5]) assert.ok(Math.min(...l.filter((x) => x.tier === t && x.price).map((x) => x.price)) > Math.max(...l.filter((x) => x.tier === t - 1).map((x) => x.price)), `tier ${t}`); for (let i = 1; i < BOATS.length - 1; i++) assert.ok(BOATS[i].upCost > BOATS[i - 1].upCost);
});
test('buying advice: the first line can be paid right now, the second is a ride or boat to save for', () => {
  const s = newSave(); s.bucks = 260; const a = advice(s); assert.ok(a.now && a.now.price <= 260, 'something for 260'); assert.ok(a.save && a.save.price > 260 && a.save.kind !== 'upgrade');
  s.bucks = 0; const b = advice(s); assert.equal(b.now, null); assert.ok(b.save); assert.equal(offerName({ kind: 'upgrade', id: 'x', name: 'Skiff ballast 2', price: 1 }), 'Skiff, ballast level 2');
});
test('buying advice: a full purse is not sent to the cheapest upgrade', () => { const s = newSave(); s.bucks = 60000; const a = advice(s).now!; assert.ok(a.kind !== 'upgrade' && a.price > 5000, a.name); });
test('whoever never met the saucer or the monster gets better odds after eight hours, others do not', async () => {
  const { luckOf } = await import('../src/game/progress.ts'), { planEvents } = await import('../src/data/events.ts'); const s = newSave(); assert.deepEqual(luckOf(s), { saucer: 1, leviathan: 1 }); s.totals.time = 20 * 3600; const l = luckOf(s); assert.ok(l.leviathan! > 8 && l.leviathan! <= 10); s.seen.push('leviathan'); assert.equal(luckOf(s).leviathan, undefined);
  const meets = (luck: object) => { let n = 0; for (let i = 1; i <= 400; i++) if (planEvents('storm', 12, 'swell', i, null, 5000, luck).some((p) => p.event.id === 'leviathan')) n++; return n; }; assert.ok(meets(l) > 1.5 * meets({}), `${meets(l)} against ${meets({})}`);
});
