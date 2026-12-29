import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Backlog, Breather, Governor, LADDER, LadderSearch, REST, RUNG_HIGH, SIZES, SOFT, RUNG_FLOOR, SLOW_MS, heldRung, steadyPace, verdict } from '../src/data/ladder.ts';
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

const ride = (b: Breather, seconds: number, late: number) => { const out: number[] = []; for (let i = 0, t = 0; t < seconds * 1000; i++) { const dt = late > 0 && i % Math.round(1 / late) === 0 ? 33.4 : 16.7; t += dt; const r = b.frame(dt); if (r !== null) out.push(r); } return out; };
test('a hot computer gets a smaller inner picture within seconds, step by step and never below the last one', () => { const b = new Breather(); assert.deepEqual(ride(b, 60, 0.2), SIZES.slice(1)); assert.equal(b.at, SIZES.length - 1); });
test('a cool computer keeps the full inner picture, one hiccup and a hidden tab do not count', () => { const b = new Breather(); assert.deepEqual(ride(b, 60, 0), []); b.frame(40); b.frame(5000); assert.deepEqual(ride(b, 60, 0), []); });
/** Rides until the size changes and returns the seconds it took. */
const until = (b: Breather, late: number) => { let t = 0; for (let i = 0; t < 400000; i++) { const dt = late > 0 && i % Math.round(1 / late) === 0 ? 33.4 : 16.7; t += dt; if (b.frame(dt) !== null) return t / 1000; } return Infinity; };
test('the inner picture grows back only after a long calm, and more slowly after growing too early', () => {
  const b = new Breather(); assert.ok(until(b, 0.2) < 3); assert.equal(b.at, 1); const first = until(b, 0); assert.equal(b.at, 0); assert.ok(first >= 28 && first < 40, `${first}`);
  assert.ok(until(b, 0.2) < 3); assert.equal(b.at, 1); const second = until(b, 0); assert.equal(b.at, 0); assert.ok(second >= 1.8 * first, `${second} after ${first}`);
});
test('what nobody sees goes first: resting mirror and far shadows, then two small steps, and softer pictures only as the last resort', () => {
  for (let i = 1; i < SIZES.length; i++) assert.ok(SIZES[i] <= SIZES[i - 1]); assert.ok(SIZES[SOFT - 1] >= 0.9 && SIZES[SOFT] < 0.9); assert.ok(REST < SOFT); assert.equal(SIZES[REST], SIZES[REST - 1], 'resting changes no size');
  assert.ok(QUALITY.high.scale * SIZES[SIZES.length - 1] >= 0.46, 'never much below half on High');
});
test('a ride that needed the soft picture makes the next one start on a lighter level, a ride that did not leaves the level alone', () => {
  const b = new Breather(); ride(b, 60, 0.2); assert.ok(b.worn); b.lighter(); assert.equal(b.at, SOFT - 2, 'the soft steps are given back'); assert.equal(b.worn, false); ride(b, 20, 0); assert.equal(b.worn, false);
  const c = new Breather(); while (c.at < REST) c.frame(33.4); ride(c, 25, 0); assert.equal(c.worn, false);
  const d = new Breather(); while (d.at < SOFT) d.frame(33.4); ride(d, 10, 0); assert.equal(d.worn, false, 'a few seconds are nothing');
});
test('a few late pictures all the time are enough to go on, single ones are not', () => {
  const b = new Breather(); ride(b, 60, 0.05); assert.equal(b.at, SIZES.length - 1); const c = new Breather(); for (let i = 0; i < 6000; i++) c.frame(i % 400 === 0 ? 33.4 : 16.7); assert.equal(c.at, 0);
});
test('how warm it got is kept: a new ride goes on where the last one stopped and cools down over minutes', () => {
  const b = new Breather(); ride(b, 60, 0.2); const at = b.at; b.frame(4000); assert.equal(b.at, at); const up = ride(b, 400, 0); assert.deepEqual(up, SIZES.slice(0, -1).reverse()); assert.equal(b.at, 0); assert.ok(until(new Breather(), 0) === Infinity);
});

test('pictures may line up while the chip keeps up; when it cannot, the line shrinks one at a time, and the long one gets another try', () => {
  const b = new Backlog(), go = (dt: number, s: number) => { for (let t = 0; t < s * 1000; t += dt) b.frame(dt); };
  go(16.7, 60); assert.equal(b.most, 3); for (let i = 0; i < 20; i++) b.frame(40); go(16.7, 5); assert.equal(b.most, 3, 'one rough second is nothing');
  let last = 3; for (let i = 0; i < 400; i++) { b.frame(21); if (b.most < 3) { assert.ok(b.most >= last - 1 && b.most <= last); last = b.most; } } assert.equal(b.most, 2);
  go(16.7, 31); assert.equal(b.most, 3, 'tries again'); go(16.7, 60); assert.equal(b.most, 3, 'and stays when it keeps up');
  go(21, 20); assert.equal(b.most, 2); b.open(); assert.equal(b.most, 3, 'long again as soon as the picture gets lighter');
});

test('heat alone never takes Automatic below the floor, a truly slow ride does', () => {
  let at = RUNG_HIGH; for (let i = 0; i < 8; i++) at = heldRung(at + 2, RUNG_HIGH, at, 17.3);
  assert.equal(at, RUNG_FLOOR); const q = LADDER[at].q; assert.ok(q.ssr && q.godRays && q.fog && q.bloom && q.shadows > 0 && q.clouds > 0 && q.water === 2, 'the picture keeps what makes it look good');
  assert.equal(heldRung(at + 2, RUNG_HIGH, at, 26), at + 2); assert.equal(heldRung(99, RUNG_HIGH, at, 40), LADDER.length - 1);
  assert.equal(heldRung(10, 8, 8, 17), 9, 'a computer that starts lower may still go one down'); assert.equal(heldRung(12, RUNG_HIGH, 10, 17), 10, 'and nothing jumps back up');
});

test('a few long stops do not make a computer slow, ten slow seconds do', () => {
  let p = 16.7; for (let i = 0; i < 10; i++) p = steadyPace(p, 240); assert.ok(p < SLOW_MS, `${p}`);
  p = 16.7; let ms = 0; while (p <= SLOW_MS && ms < 60000) { p = steadyPace(p, 25); ms += 25; } assert.ok(ms > 3000 && ms < 12000, `${ms}`);
});

test('a line in front of the chip is noticed before a single picture is late, and one full second of it takes more than one step', () => {
  const b = new Breather(), go = (wait: number, n: number) => { const o: number[] = []; for (let i = 0; i < n; i++) { const r = b.frame(16.7, wait); if (r !== null) o.push(r); } return o; };
  assert.equal(go(17, 3000).length, 0, 'room to spare: nothing changes'); let n = 0; while (b.frame(16.7, 48) === null) n++; assert.ok(n < 30, `${n} pictures until it acted`); assert.equal(b.at, REST);
  go(48, 100); assert.ok(b.at >= 3); const at = b.at; go(20, 60 * 20); assert.equal(b.at, at, 'does not grow back at once'); go(20, 60 * 20); assert.ok(b.at < at, 'but does after half a minute of room');
});
test('with clear room the sharpness is back within seconds', () => { const b = new Breather(); for (let i = 0; i < 90; i++) b.frame(16.7, 48, 17); const at = b.at; assert.ok(at > 1); let n = 0; while (b.frame(16.7, 13, 12) === null) n++; assert.equal(b.at, at - 1); assert.ok(n * 16.7 < 8000, `${n}`); });
test('a waiting time now and then is no reason, and a computer that cannot tell it is judged by late pictures as before', () => {
  const b = new Breather(); for (let i = 0; i < 6000; i++) b.frame(16.7, i % 4 === 0 ? 45 : 18); assert.equal(b.at, 0); const c = new Breather(); for (let i = 0; i < 6000; i++) c.frame(16.7, 0); assert.equal(c.at, 0);
});
