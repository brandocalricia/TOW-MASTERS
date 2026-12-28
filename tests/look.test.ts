import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS, HAIR, cleanLook, randomLook, type RiderLook } from '../src/data/look.ts';
import { OUTFITS, SECRET_RIDERS } from '../src/data/outfits.ts';
import { mulberry32 } from '../src/core/rng.ts';

test('the wardrobe is big enough and ids are unique', () => {
  assert.ok(OUTFITS.length >= 60); assert.ok(HAIR.length >= 20); assert.equal(SECRET_RIDERS.length, 3);
  assert.equal(new Set(OUTFITS.map((o) => o.id)).size, OUTFITS.length); assert.ok(OUTFITS.filter((o) => o.slot === 'full').length >= 10);
});
/** a slider that is missing means 0, so both spellings are the same rider */
const tidy = (l: RiderLook) => ({ ...l, face: noZero(l.face), shape: noZero(l.shape) }), noZero = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== 0));
test('presets and random riders survive a save and load', () => {
  const r = mulberry32(5); for (const l of [...PRESETS, ...Array.from({ length: 50 }, () => randomLook(r))]) {
    const back = cleanLook(JSON.parse(JSON.stringify(l))); assert.deepEqual(tidy(back), tidy(l));
    for (const [slot, w] of Object.entries(l.outfit)) assert.equal(OUTFITS.find((o) => o.id === w!.id)?.slot, slot, `${l.name}: ${w!.id}`);
  }
});
test('a broken save still gives a rider', () => { for (const x of [null, 3, {}, { body: { height: 'x' }, outfit: { head: { id: 'nope' } } }]) assert.ok(cleanLook(x as any).body.height >= 0); });
