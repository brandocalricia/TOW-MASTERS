import { test } from 'node:test'; import assert from 'node:assert/strict';
import { BOATS_APART, covering, nameShare, shares, toward, want, type Seen } from '../src/render/ghostFade.ts';
const seen = (o: Partial<Seen> = {}): Seen => ({ shown: true, stale: false, near: 40, cam: 45, off: 0.8, covers: 0, boatCovers: 0, boats: 40, time: 0, ...o });
test('a ghost gets fainter near the own rider and in the middle of the view, but keeps an outline', () => {
  const free = want(shares(), seen(), 'ghost'), near = want(shares(), seen({ near: 2 }), 'ghost'), mid = want(shares(), seen({ off: 0 }), 'ghost');
  assert.ok(free.fill > 0.35 && near.fill < 0.01 && mid.fill < free.fill * 0.4); assert.ok(near.line > 0.25 && near.line < free.line * 0.6); assert.ok(free.boat < free.fill * 0.5 && free.rope < free.line * 0.5);
});
test('what matters stays visible: over an obstacle only the outline is left, right before the lens nothing', () => {
  assert.equal(want(shares(), seen({ covers: 1 }), 'ghost').fill, 0); assert.ok(want(shares(), seen({ covers: 1 }), 'ghost').line < 0.4); const lens = want(shares(), seen({ cam: 2 }), 'ghost'); assert.equal(lens.fill + lens.line, 0);
  assert.equal(covering(0, 0, 0.1, 10, 0, 0, 0.1, 40), 1); assert.equal(covering(0, 0, 0.1, 40, 0, 0, 0.1, 10), 0, 'behind it hides nothing'); assert.equal(covering(0, 0, 0.1, 10, 1, 0, 0.1, 40), 0);
});
test('the other boat is not drawn at all when it is on top of the own one', () => { for (const m of ['ghost', 'solid', 'outline'] as const) { const s = want(shares(), seen({ boats: BOATS_APART - 0.1 }), m); assert.equal(s.boat + s.boatLine, 0, m); } assert.ok(want(shares(), seen(), 'ghost').boat > 0); });
test('settings: outline has no inside, hidden shows nothing, solid is solid', () => { assert.equal(want(shares(), seen(), 'outline').fill, 0); assert.ok(want(shares(), seen(), 'outline').line > 0.8); assert.deepEqual(want(shares(), seen(), 'hidden'), shares()); assert.ok(want(shares(), seen(), 'solid').fill > 0.95); });
test('nobody pops in or out', () => { const now = shares(), goal = shares(); want(goal, seen(), 'ghost'); let last = 0; for (let i = 0; i < 60; i++) { toward(now, goal, 1 / 60); assert.ok(now.fill - last < 0.06); last = now.fill; } assert.ok(now.fill > 0.4); want(goal, seen({ shown: false }), 'ghost'); let any = true, n = 0; while (any && n++ < 200) { any = toward(now, goal, 1 / 60); assert.ok(last - now.fill < 0.06); last = now.fill; } assert.ok(n > 15 && n < 120); assert.deepEqual(now, shares()); });
test('a broken line pulses and is thinner', () => { let lo = 9, hi = 0; for (let t = 0; t < 3; t += 0.05) { const l = want(shares(), seen({ stale: true, time: t }), 'ghost').line; lo = Math.min(lo, l); hi = Math.max(hi, l); } const l = want(shares(), seen(), 'ghost').line; assert.ok(hi < l * 0.75 && lo > 0 && hi > lo * 2); });
test('names only from some distance on, never over the own rider', () => { assert.equal(nameShare(seen({ cam: 10 }), 0), 0); assert.equal(nameShare(seen(), 1), 0); assert.equal(nameShare(seen({ near: 3 }), 0), 0); assert.ok(nameShare(seen(), 0) > 0.95); });
