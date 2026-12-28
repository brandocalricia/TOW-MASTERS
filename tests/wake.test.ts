import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAKE, laneFactor, wakeHeight, wakeWall } from '../src/sim/wake.ts';
import { makeWaves, sampleWaves } from '../src/sim/waves.ts';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';

test('the wake is an even, rounded pair of walls without a crease', () => {
  for (const h of [0.5, 0.9, 1.35]) for (let r = 4; r <= 40; r += 4) {
    const c = wakeWall(r), top = wakeHeight(c, r, h), amp = h * Math.exp(-r / WAKE.fade) * (r >= WAKE.rise1 ? 1 : 0);
    if (amp) assert.ok(Math.abs(top - amp) < 0.1 * h, `crest ${top} at r=${r} h=${h}`);
    assert.ok(top > wakeHeight(0, r, h) && top > wakeHeight(c + 3, r, h));
    for (let u = 0; u < 12; u += 0.25) {
      assert.ok(Math.abs(wakeHeight(u, r, h) - wakeHeight(-u, r, h)) < 1e-12);
      const e = 0.02, s0 = (wakeHeight(u, r, h) - wakeHeight(u - e, r, h)) / e, s1 = (wakeHeight(u + e, r, h) - wakeHeight(u, r, h)) / e;
      assert.ok(Math.abs(s1 - s0) < 0.09, `crease at u=${u} r=${r}`);
    }
  }
});
test('the lane calms the middle and lets go softly outside', () => {
  assert.ok(laneFactor(0, 18) > 0.99); assert.equal(laneFactor(wakeWall(18) + 2.5, 18), 0);
  for (let u = 0; u < 10; u += 0.1) assert.ok(Math.abs(laneFactor(u + 0.1, 18) - laneFactor(u, 18)) < 0.08);
});
test('the ridden sea sits on the drawn sea to within a centimetre, storms included', () => {
  for (const id of MAP_ORDER) {
    const ws = makeWaves(MAPS[id].sea, 7), s = 1.25, c = 1.15;
    for (let i = 0; i < 300; i++) {
      const px = Math.sin(i * 12.9) * 60, pd = i * 31.7, t = i * 0.37; let x = px, d = pd, y = 0; // the drawing moves each resting point forward
      for (const w of ws) { const a = w.a * (w.chop ? c : s), p = w.k * (w.dx * px + w.dd * pd) - w.w * t + w.ph; x += w.dx * w.q * a * Math.cos(p); d += w.dd * w.q * a * Math.cos(p); y += a * Math.sin(p); }
      assert.ok(Math.abs(sampleWaves(ws, x, d, t, s, c).y - y) < 0.01, `${id} ${i}`);
    }
  }
});
