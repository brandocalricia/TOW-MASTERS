// Pieces stand on the ground that is drawn: Land.drawn must give the height of the finest mesh, not of the formula.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { MAP_ORDER } from '../src/data/maps.ts'; import { Land, columns, nearRows } from '../src/render/landHeight.ts'; import { blockSpec, buildBlock, setLand } from '../src/workers/terrain.worker.ts';
for (const map of MAP_ORDER) test(`ground of ${map}: placement height equals the drawn mesh`, () => {
  const land = new Land(map, 7); if (land.biome.land === 'none') return; setLand(land); const s = blockSpec(land.biome.land, 0), C = s.cols.length, W = C + 2, H = s.rows + 3; assert.equal(s.rows, nearRows(land.biome.land)); assert.equal(s.cols.length, columns(land.biome.land).bed.length + columns(land.biome.land).near.length);
  const flat = ['mountain', 'islets', 'ruins'].includes(land.biome.land); let most = 0, n = 0;
  for (const d0 of [256, 1152]) { const m = buildBlock(0, d0); for (let sd = 0; sd < 2; sd++) for (let i = 1; i < H - 2; i += 5) for (let j = 1; j < C; j += 1) {
    const side = sd ? 1 : -1, d = d0 + ((i - 1) * 128) / s.rows, sh = land.shore(d, side), q = (k: number) => (s.cols[k] < 0 ? s.cols[k] * sh : s.cols[k]), y = (k: number) => m.pos[(sd * H * W + i * W + k + 1) * 3 + 1]; if (q(j) > 60) continue;
    if (!flat && q(j) > 6) continue; // walls fold back over themselves: more than one height at one place
    // half way in the formula is half way on the ground only where no wall bends it
    for (const [at, want] of [[q(j - 1), y(j - 1)], ...(flat || q(j) < 0 ? [[(q(j - 1) + q(j)) / 2, (y(j - 1) + y(j)) / 2]] : [])]) { most = Math.max(most, Math.abs(land.drawn(d, side, at) - want)); n++; }
  } }
  assert.ok(n > 500, `only ${n} places`); assert.ok(most < 0.01, `${map}: ${most.toFixed(3)} m apart`);
});
