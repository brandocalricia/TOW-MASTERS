import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave } from '../src/game/save.ts';
import { bestNextBuy, buy, claimGoals, discover, finishRun, goalMet, mapOpen, offers } from '../src/game/progress.ts';
import { FactTracker, bookIds, type RunFacts } from '../src/game/facts.ts';
import { Scorer } from '../src/sim/score.ts';
import { GOALS, goalsOf } from '../src/data/goals.ts';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { SPOTS } from '../src/sim/world.ts';
import { PAY, upgradePrice } from '../src/data/economy.ts';
import type { AirTrick, Sim } from '../src/sim/rider.ts';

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
test('payout: lines add up, first tricks pay once, repeats pay less, a new map pays more', () => {
  const s = newSave(), run = () => facts('pine', [air({ spin: 180 })], 20000); const a = finishRun(s, run()); assert.equal(a.total, a.lines.reduce((x, l) => x + l.amount, 0)); assert.equal(s.bucks, a.total); assert.ok(a.firstTricks.includes('bs180'));
  const pays = [0, 0, 0, 0].map(() => finishRun(s, run()).lines.filter((l) => l.kind !== 'goal').reduce((x, l) => x + l.amount, 0)); assert.ok(pays[3] < pays[0]); assert.ok(!finishRun(s, run()).firstTricks.length);
  s.goals.push(...goalsOf('pine').map((g) => g.id)); const c = finishRun(s, facts('coral', [], 20000)); assert.ok(c.lines.some((l) => l.label === 'Change of scenery'));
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
