import { test } from 'node:test'; import assert from 'node:assert/strict';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts'; import { World } from '../src/sim/world.ts';
import { AREA_AHEAD, AREA_OUT, areaAt, areaVariant, placeShore, placeTaken, showAt } from '../src/data/places.ts'; import { Land } from '../src/render/landHeight.ts';

test('the shore makes room exactly where the world puts showpieces and hidden areas', () => {
  for (const map of MAP_ORDER) {
    const w = new World(MAPS[map], 77); let shows = 0, areas = 0; const all = w.ensure(0, 9000);
    for (const f of all) {
      if (f.kind === 'show') { shows++; assert.equal(showAt(map, f.d + 37), f.d, `${map} show`); }
      if (f.kind === 'secret') { areas++; assert.equal(areaAt(map, f.d - 51), f.d, `${map} area`); assert.equal(areaVariant(f.d), f.variant); assert.equal(Math.sign(f.u), f.variant ? 1 : -1); }
    }
    assert.ok(shows >= 5 && areas >= 6, `${map}: ${shows} shows, ${areas} areas`);
    for (let d = 0; d < 9000; d += 50) { const s = showAt(map, d), a = areaAt(map, d); if (Math.abs(s - d) < 20) assert.ok(all.some((f) => f.kind === 'show' && f.d === s), `${map} no show at ${s}`); if (Math.abs(a - d) < 20) assert.ok(all.some((f) => f.kind === 'secret' && f.d === a), `${map} no area at ${a}`); }
  }
});
test('the river stays open: no shore nearer than 20 m to the boat line, and pockets lie in a notch', () => {
  for (const map of MAP_ORDER) for (const seed of [3, 41]) {
    const l = new Land(map, seed); for (let d = 0; d < 6000; d += 3) for (const s of [-1, 1]) assert.ok(l.shore(d, s) >= 20, `${map} ${d} ${s}`);
    if (map === 'storm') continue; const D = areaAt(map, 1500) + AREA_AHEAD, sd = areaVariant(D) ? 1 : -1; assert.ok(l.shore(D, sd) > AREA_OUT + 5 && l.shore(D, sd) < AREA_OUT + 12); if (map !== 'neon') assert.ok(l.shore(D - 34, sd) < 24.5);
    assert.ok(placeTaken(map, D, sd * AREA_OUT)); assert.equal(placeShore(map, D, -sd, 50) < 50 && Math.abs(D - showAt(map, D)) > 170, false);
  }
});
