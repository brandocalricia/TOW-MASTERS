import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Governor, LADDER, LadderSearch, RUNG_HIGH, verdict } from '../src/data/ladder.ts';
import { QUALITY } from '../src/render/types.ts';

const run = (cost: number[], start = RUNG_HIGH, target = 12.5) => { const s = new LadderSearch(start, target, cost.length); let n = 0; for (let i = s.next(); i !== null; i = s.next()) { s.report(cost[i]); if (++n > 20) throw new Error('never ends'); } return { ...s.result(), n }; };

test('every rung asks for no more than the one above', () => {
  const nums = ['scale', 'water', 'clouds', 'shadows', 'foliage', 'particles', 'viewDist'] as const;
  for (let i = 1; i < LADDER.length; i++) { const a = LADDER[i - 1].q, b = LADDER[i].q; for (const k of nums) if (k !== 'scale') assert.ok(b[k] <= a[k], `${LADDER[i].name}: ${k} goes up`); for (const k of ['ssr', 'ao', 'bloom', 'motionBlur', 'godRays', 'fog', 'rim', 'lensDrops', 'caustics'] as const) assert.ok(!b[k] || a[k], `${LADDER[i].name}: ${k} comes back`); assert.notDeepEqual(a, b); }
});
test('the four presets are rungs', () => { for (const q of Object.values(QUALITY)) assert.ok(LADDER.some((r) => JSON.stringify(r.q) === JSON.stringify(q)), q.name); });
test('the search finds the best rung for every possible computer', () => {
  const n = LADDER.length; for (let best = 0; best <= n; best++) for (let start = 0; start < n; start++) { const cost = LADDER.map((_, i) => (i >= best ? 12 - i * 0.1 : 20 + (n - i))), r = run(cost, start); assert.equal(r.rung, Math.min(best, n - 1)); assert.equal(r.ok, best < n); assert.ok(r.n <= 5, `${r.n} measurements`); }
});
test('the result is always a measured rung', () => { for (let best = 0; best <= LADDER.length; best++) { const r = run(LADDER.map((_, i) => (i >= best ? 10 : 30))); assert.ok(Number.isFinite(r.ms)); } });
test('the verdict is honest about computers that are too slow', () => { assert.match(verdict({ rung: LADDER.length - 1, ms: 40, ok: false }), /stutter/); assert.match(verdict({ rung: 3, ms: 10, ok: true }), /High.*100/); });

const feed = (g: Governor, frames: number, dt: number, work: number, calm = true) => { const out: number[] = []; for (let i = 0; i < frames; i++) { const r = g.frame(dt, work, calm); if (r !== null) out.push(r); } return out; };
test('the governor steps down when frames are late, but never in the middle of a trick', () => {
  const g = new Governor(3); assert.deepEqual(feed(g, 2000, 33, 30, false), []); assert.equal(feed(g, 1, 33, 30, true)[0], 4);
});
test('the governor ignores a short hiccup and a hidden tab', () => { const g = new Governor(3); feed(g, 200, 16.7, 9); feed(g, 6, 40, 30); assert.deepEqual(feed(g, 600, 16.7, 9), []); assert.deepEqual(feed(g, 500, 1000, 0), []); assert.equal(g.rung, 3); });
test('the governor climbs back slowly and stops trying a rung that failed twice', () => {
  const g = new Governor(3); for (let i = 0; i < 2; i++) { assert.equal(feed(g, 240, 33, 30)[0], 4); assert.equal(feed(g, 240 * 15, 16.7, 5).at(-1), i ? undefined : 3); } assert.equal(g.rung, 4);
});
