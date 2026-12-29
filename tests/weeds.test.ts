// Plants under water: meadows on beds 0.8 to 4 m deep, tall stems from deeper beds near the riders, always below the surface, on the maps with clear water, and nothing else on the land moves because of them.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Land } from '../src/render/landHeight.ts'; import { MAP_ORDER } from '../src/data/maps.ts'; import { BIOMES } from '../src/data/biomes.ts'; import { setLand, weeds } from '../src/workers/terrain.worker.ts'; import { growWeed } from '../src/render/landTrees.ts';

test('underwater plants stand on beds of 0.8 to 4 m, tall ones deeper, and end below the surface', () => {
  for (const map of MAP_ORDER) { const b = BIOMES[map].weeds; if (!b) continue; const clear = Math.min(...b.map((w) => w.clear)); let all = 0, tall = 0;
    for (let seed = 1; seed <= 6; seed++) { const l = new Land(map, seed); setLand(l); for (const d0 of [0, 1408, 4992]) { const w = weeds(d0); all += w.length / 8; let last = 1;
      for (let i = 0; i < w.length; i += 8) { const deep = -w[i + 1] - 0.04, u = Math.abs(w[i] - l.path.centre(-w[i + 2])); if (deep > 4.01) { assert.ok(map !== 'coral' && w[i + 6] === 1 && deep < 7.61 && w[i + 3] > 1.7, `${map}: ${deep}`); if (u < 22) tall++; } assert.ok(deep > 0.79); assert.ok(w[i + 1] + w[i + 3] <= -clear + 1e-5 - (u < 15.4 ? 0.35 : 0), `${map}: tip at ${w[i + 1] + w[i + 3]}`); assert.ok(w[i + 3] > 0.15); assert.ok(w[i + 2] <= last + 1e-3 && -w[i + 2] >= d0 && -w[i + 2] <= d0 + 128, 'sorted, and in its own block'); last = w[i + 2]; assert.ok(b.some((x) => x.kind === w[i + 6])); }
      assert.deepEqual(weeds(d0), w); } } assert.ok(all / 18 > 150, `${map}: ${all / 18} per block`); if (map !== 'coral') assert.ok(tall / 18 > 150, `${map}: ${tall / 18} tall stems per block close enough to the riders to be seen`); }
  for (const map of ['coral', 'sunken', 'pine'] as const) assert.ok(BIOMES[map].weeds?.length); setLand(new Land('storm', 1)); assert.equal(weeds(0).length, 0);
});
test('the plants are light: whole shapes one metre high', () => { for (const k of [0, 1, 2] as const) { const g = growWeed(k), p = g.attributes.position, n = g.index!.count / 3; assert.ok(n < 560); let top = 0; for (let i = 0; i < p.count; i++) { assert.ok(p.getY(i) >= 0); top = Math.max(top, p.getY(i)); } assert.ok(top > 0.85 && top < 1.06, `${k}: ${top}`); } });
