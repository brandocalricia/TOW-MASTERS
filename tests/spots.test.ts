// The ramp and the rail that goals ask for by name must be met early on every map, whatever the seed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { SPOTS, World } from '../src/sim/world.ts';

test('the named ramp and rail of every map come within the first kilometre, for 60 seeds', () => {
  for (const id of MAP_ORDER) for (let seed = 1; seed <= 60; seed++) {
    const w = new World(MAPS[id], seed), seen = new Set<string>(); for (const f of w.ensure(0, 1000)) if (f.d < 1000) seen.add(f.spot); for (const f of w.features) if (f.d < 1000) seen.add(f.spot);
    for (const s of SPOTS[id]) assert.ok(seen.has(s), `${id} seed ${seed}: ${s} is missing`);
  }
});
