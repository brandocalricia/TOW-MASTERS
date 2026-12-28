import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WATER } from '../src/data/waterlooks.ts';
import { MAP_ORDER } from '../src/data/maps.ts';
import { FIELD_BYTES, fieldViews, FFT_N, CAUSTIC_N } from '../src/workers/fft.worker.ts';

test('every map has a current, fastest in the canyon river, wind-driven at sea', () => {
  for (const id of MAP_ORDER) { const f = WATER[id].flow; assert.ok(Math.hypot(f.along, f.across) + f.wind > 0.05, id); assert.ok(f.edge > 0 && f.edge <= 1 && f.streaks >= 0 && f.streaks <= 1, id); }
  const v = (id: keyof typeof WATER) => Math.abs(WATER[id].flow.along);
  for (const id of MAP_ORDER) if (id !== 'redrock') { assert.ok(v('redrock') > 3 * v(id), id); assert.equal(WATER[id].flow.rapids, 0); }
  assert.ok(WATER.redrock.flow.rapids > 0 && WATER.storm.flow.wind > 1);
  for (const id of ['coral', 'neon', 'glacier'] as const) assert.ok(WATER[id].flow.tide > 0, id);
});
test('the ripple memory block holds every mip level without gaps or overlap', () => {
  const v = fieldViews(new ArrayBuffer(FIELD_BYTES)), all = [...v.a, ...v.b, ...v.c]; let at = 0;
  for (const a of all) { assert.equal(a.byteOffset, at); at += a.byteLength; }
  assert.equal(at, FIELD_BYTES); assert.equal(v.a[0].length, FFT_N * FFT_N * 4); assert.equal(v.c[0].length, CAUSTIC_N * CAUSTIC_N); assert.equal(v.b.at(-1)!.length, 4);
});
