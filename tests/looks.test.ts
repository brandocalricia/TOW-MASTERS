// Board art, boat paint, ropes and spray: what the shop sells must exist in the game, once each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOATSKINS, GRAPHICS, LOOK_PRIZES, ROPES, SHOP, SPRAYS, shopItem } from '../src/data/cosmetics-shop.ts';

test('every board graphic in the shop points at its own drawing', () => {
  const ids = ['src/render/rides.ts', 'src/render/graphics.ts'].flatMap((f) => [...readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').matchAll(/^ {2}\{ id: '(\w+)', name: '/gm)].map((m) => m[1])); ids.push(ids[0], ...[...readFileSync(new URL('../src/render/rides.ts', import.meta.url), 'utf8').matchAll(/again\('(\w+)', '/g)].map((m) => m[1]));
  assert.equal(new Set(GRAPHICS.map((g) => g.index)).size, GRAPHICS.length); assert.ok(GRAPHICS.length >= 36); for (const g of GRAPHICS) assert.ok(ids[g.index!], `${g.name} has no drawing`);
  for (const g of GRAPHICS.filter((x) => (x.index ?? 0) >= 12)) assert.equal('graphic-' + ids[g.index!], g.id, `${g.name} shows the wrong drawing`);
});
test('every boat paint in the shop has a paint scheme, and every scheme is in the shop', () => {
  const ids = [...readFileSync(new URL('../src/render/boatskins.ts', import.meta.url), 'utf8').matchAll(/^ {2}\{ id: '(\w+)', tint: /gm)].map((m) => 'boatskin-' + m[1]);
  assert.deepEqual(BOATSKINS.slice(1).map((b) => b.id).sort(), ids.sort()); assert.equal(BOATSKINS[0].id, 'boatskin-stock'); assert.equal(BOATSKINS[0].price, 0); assert.ok(ids.length >= 8);
});
test('every special rope and spray has its effect', () => {
  const fx = readFileSync(new URL('../src/render/rider/ropefx.ts', import.meta.url), 'utf8'); assert.ok(ROPES.length >= 14 && SPRAYS.length >= 14);
  for (const r of ROPES) if (r.style) assert.ok(fx.includes(`case '${r.style}':`), r.name); for (const s of SPRAYS) assert.ok(!s.style || ['glow', 'cycle'].includes(s.style), s.name);
});
test('looks that are not sold can be earned, and have no price', () => {
  for (const i of SHOP) if (i.slot !== 'outfit' && i.earn) { assert.equal(i.price, 0); assert.ok(LOOK_PRIZES.some((p) => p.id === i.id && p.need > 0), `${i.name} can never be earned`); } for (const p of LOOK_PRIZES) assert.ok(shopItem(p.id)?.earn, p.id);
  for (const i of SHOP) if (i.slot !== 'outfit') assert.ok(i.blurb && i.name, i.id);
});
