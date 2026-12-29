// Hidden places: each one gives a small prize of its own, and nothing gives a place away before it is found.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { newSave, repair } from '../src/game/save.ts'; import { buy, claimFeats, FEATS, findPlace, finishRun, offers, owns, sponsorOf, starsOf } from '../src/game/progress.ts'; import { MAPS, MAP_ORDER } from '../src/data/maps.ts'; import { LOOK_PRIZES, PLACE_PRIZE, SHOP } from '../src/data/cosmetics-shop.ts'; import { outfit, OUTFITS, visibleOutfit, wear } from '../src/data/outfits.ts'; import { NEUTRAL, cleanLook } from '../src/data/look.ts'; import { Scorer } from '../src/sim/score.ts'; import { FactTracker } from '../src/game/facts.ts'; import { PAY } from '../src/data/economy.ts'; import { GOALS } from '../src/data/goals.ts'; import { BOATS, RIDES } from '../src/data/gear.ts';
const AREAS = MAP_ORDER.flatMap((m) => MAPS[m].areas), ran = (map: 'pine', secrets: string[], free = false) => { const sc = new Scorer(); sc.finish(); const f = new FactTracker(sc, { map, ride: 'woodskis', boat: 'skiff', hour: 12, free }); f.pull(); f.f.stats.secrets = secrets; f.f.stats.time = 60; f.f.stats.tricks = 1; return f.f; };

test('all 14 places have their own prize, of every kind, never for sale', () => {
  assert.equal(AREAS.length, 14); assert.deepEqual([...PLACE_PRIZE.keys()].sort(), [...AREAS].sort()); assert.equal(new Set([...PLACE_PRIZE.values()].map((i) => i.id)).size, 14); assert.equal(SHOP.filter((i) => i.place).length, 14);
  assert.equal(new Set([...PLACE_PRIZE.values()].map((i) => i.slot)).size, 5, 'ropes, sprays, board art, paint and clothes'); const s = newSave(); s.bucks = 1e9;
  for (const i of PLACE_PRIZE.values()) { assert.equal(i.price, 0); assert.equal(buy(s, { kind: 'cosmetic', id: i.id }), 'locked'); assert.ok(!offers(s).some((o) => o.id === i.id)); assert.ok(!s.cosmetics.includes(i.id)); }
});
test('the hint names the map and nothing else', () => { for (const m of MAP_ORDER) for (const a of MAPS[m].areas) { const i = PLACE_PRIZE.get(a)!; assert.ok(i.secret!.includes(MAPS[m].name)); for (const w of [...a.split(' '), ...i.name.split(' ')].filter((x) => x.length > 3)) assert.ok(!i.secret!.replace(MAPS[m].name, '').includes(w), `${i.secret} / ${w}`); } });
test('finding a place gives its prize at once, once, and the money comes with the next real run', () => {
  const s = newSave(), a = findPlace(s, 'Lantern Cove'); assert.ok(a.first); assert.deepEqual(a.unlocks.map((u) => [u.kind, u.id]), [['look', 'spray-firefly']]); assert.ok(s.cosmetics.includes('spray-firefly') && s.fresh.includes('spray-firefly')); assert.deepEqual(findPlace(s, 'Lantern Cove'), { first: false, unlocks: [] });
  assert.equal(finishRun(s, ran('pine', ['Lantern Cove'])).lines.find((l) => l.label === 'Hidden places')?.amount, PAY.secretFirst); assert.equal(finishRun(s, ran('pine', ['Lantern Cove'])).lines.find((l) => l.label === 'Hidden places')?.amount, PAY.secretAgain);
  const t = newSave(); findPlace(t, 'Mill Pond'); finishRun(t, ran('pine', ['Mill Pond'], true)); assert.deepEqual([t.areas, t.owed, t.bucks], [['Mill Pond'], ['Mill Pond'], 0]);
});
test('a save that found places before there were prizes gets them, and nothing else', () => {
  const old = JSON.parse(JSON.stringify(newSave())); old.areas = ['Blue Hole', 'Graveyard Shoal', 'Drydock Nine']; const s = repair(old), got = claimFeats(s).map((u) => u.id).sort(); assert.deepEqual(got, ['boatskin-lowtide', 'foreman', 'spray-deepend']); assert.equal(claimFeats(s).length, 0); assert.equal(s.bucks, 0);
  assert.ok(readFileSync(new URL('../src/game/app.ts', import.meta.url), 'utf8').includes('this.owedPrizes();'), 'asked for when the game starts');
});
test('every place: its own feat, given for that place alone', () => { for (const a of AREAS) { const s = newSave(); findPlace(s, a); for (const [b, i] of PLACE_PRIZE) assert.equal(owns(s, i.slot === 'outfit' ? 'outfit' : 'look', i.id), a === b); } assert.equal(FEATS.filter((f) => f.place).length, 14); });
test('a recoloured piece is drawn as the piece it is made from, in its own colours', () => {
  const l = OUTFITS.filter((o) => o.like); assert.ok(l.length >= 5); for (const o of l) { const base = outfit(o.like!)!; assert.equal(base.slot, o.slot); assert.ok(!base.like && !base.pieces); assert.equal(base.colors.length, o.colors.length); assert.notDeepEqual(base.colors, o.colors); assert.deepEqual(visibleOutfit(cleanLook({ ...NEUTRAL, outfit: { ...NEUTRAL.outfit, [o.slot]: wear(o.id) } }))[o.slot], { id: o.like, c: o.colors }); }
});
test('the ladder: from the middle of a career on, a prize every 50 minutes on the water, and the card says the same number', () => {
  const l = LOOK_PRIZES.filter((p) => p.count === 'time').map((p) => ({ ...p, min: p.need / 60 })); assert.ok(l.length >= 15); for (let i = 1; i < l.length; i++) assert.equal(l[i].min - l[i - 1].min, 50, l[i].id);
  for (const p of l) { const i = SHOP.find((x) => x.id === p.id)!; assert.equal(i.earn, `Ride for ${p.min.toLocaleString('en-US')} minutes.`); const f = FEATS.find((x) => x.id === p.id)!, s = newSave(); s.totals.time = p.need - 60; assert.deepEqual(f.progress(s), [p.min - 1, p.min]); }
});
test('nobody loses a sponsor: The Admiral’s Bank still signs at 180 stars', () => {
  const s = newSave(); s.sponsor = 8; s.goals = GOALS.map((g) => g.id); s.rides = RIDES.map((r) => r.id); s.areas = [...AREAS]; for (const b of BOATS) s.boats[b.id] = { engine: 0, ballast: 0, tower: 0, hull: 0 }; const pay = () => sponsorOf(s).now;
  for (let n = 180 - starsOf(s), b = 0; n > 0; b++) for (const k of ['engine', 'ballast', 'tower', 'hull'] as const) { const up = Math.min(5, n); s.boats[BOATS[b].id]![k] = up; n -= up; }
  assert.equal(starsOf(s), 180); assert.match(pay().name, /Admiral/); assert.equal(pay().pay, 2.8);
});
