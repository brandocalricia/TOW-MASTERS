import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL, HAIR, cleanLook, randomLook, type RiderLook } from '../src/data/look.ts';
import { TEST_LOOKS } from '../tools/rider/testLooks.ts';
import { OUTFITS, comesWith, isBasic, outfit, visibleOutfit, wear } from '../src/data/outfits.ts';
import { mulberry32 } from '../src/core/rng.ts';

test('the wardrobe is big enough and ids are unique', () => {
  assert.ok(OUTFITS.length >= 60); assert.ok(HAIR.length >= 20); assert.equal(OUTFITS.filter((o) => o.secret && o.slot === 'full').length, 3); assert.ok(OUTFITS.filter(isBasic).length >= 12);
  assert.equal(new Set(OUTFITS.map((o) => o.id)).size, OUTFITS.length); assert.ok(OUTFITS.filter((o) => o.slot === 'full').length >= 10);
});
/** a slider that is missing means 0, so both spellings are the same rider */
const tidy = (l: RiderLook) => ({ ...l, face: noZero(l.face), shape: noZero(l.shape) }), noZero = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== 0));
test('the plain body, test looks and random riders survive a save and load', () => {
  const r = mulberry32(5); for (const l of [NEUTRAL, ...TEST_LOOKS, ...Array.from({ length: 50 }, () => randomLook(r))]) {
    const back = cleanLook(JSON.parse(JSON.stringify(l))); assert.deepEqual(tidy(back), tidy(l));
    for (const [slot, w] of Object.entries(l.outfit)) assert.equal(OUTFITS.find((o) => o.id === w!.id)?.slot, slot, `${l.name}: ${w!.id}`);
  }
});
test('a broken save still gives a rider', () => { for (const x of [null, 3, {}, { body: { height: 'x' }, outfit: { head: { id: 'nope' } } }]) assert.ok(cleanLook(x as any).body.height >= 0); });
test('the plain start is an unnamed adult in free clothes', () => { assert.equal(NEUTRAL.name, ''); for (const w of Object.values(NEUTRAL.outfit)) assert.ok(isBasic(OUTFITS.find((o) => o.id === w!.id)!)); });
test('costumes come apart: all pieces together are the costume, and each piece is worn alone', () => {
  for (const f of OUTFITS.filter((o) => o.slot === 'full')) {
    const ids = comesWith(f.id), slots = ids.map((id) => outfit(id)!.slot); assert.ok(ids.length >= 3, f.id); assert.equal(new Set(slots).size, slots.length, f.id);
    for (const x of OUTFITS.filter((o) => o.of === f.id)) { assert.ok(ids.includes(x.id), x.id); assert.equal(!!x.secret, !!f.secret); assert.equal(!!x.earn, !!f.earn); assert.ok(!isBasic(x), x.id); }
    const whole = visibleOutfit({ ...NEUTRAL, outfit: { ...NEUTRAL.outfit, full: wear(f.id) } }); assert.ok(!whole.full); for (const id of ids) assert.equal(whole[outfit(id)!.slot]?.id, id, `${f.id}: ${id}`);
    const apart = visibleOutfit({ ...NEUTRAL, outfit: Object.fromEntries(ids.map((id) => [outfit(id)!.slot, whole[outfit(id)!.slot]])) }); assert.deepEqual(Object.fromEntries(ids.map((id) => [id, apart[outfit(id)!.slot]?.id])), Object.fromEntries(ids.map((id) => [id, id])));
  }
  for (const x of OUTFITS.filter((o) => o.of)) assert.equal(visibleOutfit({ ...NEUTRAL, outfit: { [x.slot]: wear(x.id) } })[x.slot]?.id, x.id);
});
