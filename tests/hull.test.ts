// The hull stat: calmer water and a steadier line, most of all in a storm.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, STERN, noInput } from '../src/sim/rider.ts'; import { MAPS, type MapId } from '../src/data/maps.ts'; import { laneFactor, swellLane, wakeHeight, wakeWall } from '../src/sim/wake.ts'; import { sampleWaves } from '../src/sim/waves.ts';

const ride = { edge: 5, pop: 5, spin: 5, stability: 5, glide: 5 };
const make = (map: MapId, hull: number, seed: number, weather = MAPS[map].weather[0]) => { const s = new Sim({ map: MAPS[map], seed, ride, boat: { engine: 5, ballast: 5, tower: 5, hull }, cls: 'board', weather, hazards: false }); s.world.ensure = () => []; s.world.features.length = 0; return s; };
/** Riding straight on with no key pressed: how far the waves push him off his line, how fast he bobs, how much the boat pitches and rolls. */
function wobble(map: MapId, hull: number) {
  let line = 0, bob = 0, pitch = 0, roll = 0, n = 0; const idle = noInput();
  for (let seed = 1; seed <= 6; seed++) { const s = make(map, hull, seed); for (let k = 0; k < 50 * 120; k++) { s.step(idle); s.events.length = 0; if (k < 600) continue; n++; line += s.u ** 2; bob += s.surfV ** 2; pitch += (s.bpitch - 0.05) ** 2; roll += (s.broll + s.path.slope(s.bd) * 0.5) ** 2; } }
  const q = (v: number) => Math.sqrt(v / n); return { line: q(line), bob: q(bob), pitch: q(pitch), roll: q(roll) };
}
test('on Storm Front the best hull holds the line, bobs far less and keeps the boat level; every step up helps', () => {
  const a = wobble('storm', 1), m = wobble('storm', 5.5), b = wobble('storm', 10);
  assert.ok(a.line > 0.6 && a.line < 1.6, `a poor hull is pushed around, not thrown about: ${a.line}`);
  for (const k of ['line', 'bob', 'pitch', 'roll'] as const) { assert.ok(b[k] < a[k] * 0.5, `${k}: ${a[k]} to ${b[k]}`); assert.ok(m[k] < a[k] * 0.9 && b[k] < m[k] * 0.9, `${k} in the middle: ${m[k]}`); }
});
test('it matters most in rough weather: on the calm lake the same hulls are centimetres apart', () => {
  const pine = wobble('pine', 1).line - wobble('pine', 10).line, storm = wobble('storm', 1).line - wobble('storm', 10).line; assert.ok(storm > 4 * pine, `${pine} ${storm}`); assert.ok(pine < 0.25);
});
test('steering always wins over the waves', () => {
  for (const hull of [1, 10]) for (let seed = 1; seed < 9; seed++) for (const side of [-1, 1]) { const s = make('storm', hull, seed, 'squall'), k = noInput(); for (let i = 0; i < 900; i++) s.step(k); s.u = 0; s.vu = 0; k.right = side > 0; k.left = side < 0; for (let i = 0; i < 120; i++) s.step(k); assert.ok(s.u * side > 3.5, `${seed} ${side}: ${s.u}`); }
});
test('the calm lane has no step in it: it starts behind the boat and lets go softly', () => {
  assert.equal(swellLane(0, 0), 0); assert.ok(swellLane(0, 19) > 0.98); assert.ok(swellLane(wakeWall(19) + 7.1, 19) === 0);
  for (let r = -4; r < 80; r += 0.5) for (let u = -14; u < 14; u += 0.5) { assert.ok(Math.abs(swellLane(u + 0.5, r) - swellLane(u, r)) < 0.11); assert.ok(Math.abs(swellLane(u, r + 0.5) - swellLane(u, r)) < 0.08); }
});
test('what is ridden is what is drawn: the shader finds the same height in its four short steps', () => {
  for (const map of ['pine', 'coral', 'storm'] as const) for (const hull of [1, 6, 10]) {
    const s = make(map, hull, 11, map === 'storm' ? 'squall' : 'clear'), T = s.tun, idle = noInput(); for (let i = 0; i < 2400; i++) s.step(idle); let worst = 0;
    for (let i = 0; i < 900; i++) {
      const px = s.path.centre(s.bd - 20) + Math.sin(i * 7.1) * 17, pd = s.bd + 3 - (i * 0.61) % 55; let sx = 0, sd = 0, sy = 0, cx = 0, cd = 0, cy = 0; // src/render/wakeNode.ts surfaceAt, line by line
      for (const w of s.waves) { const a = w.a * (w.chop ? s.chopAmt : s.swellAmt), p = w.k * (w.dx * px + w.dd * pd) - w.w * s.t + w.ph, h = w.q * a * Math.cos(p); if (w.chop) { cx += w.dx * h; cd += w.dd * h; cy += a * Math.sin(p); } else { sx += w.dx * h; sd += w.dd * h; sy += a * Math.sin(p); } }
      const mid = 1 - T.laneSwell / 2, x0 = px + sx * mid + cx / 2, d0 = pd + sd * mid + cd / 2, wu = x0 - s.path.centre(d0), bend = s.path.centre(d0 + 0.5) - s.path.centre(d0 - 0.5), wr = s.bd - STERN - d0; let k = 1, q = 1, u = 0, r = 0, ox = 0, od = 0;
      const at = () => { ox = sx * (q - mid) + cx * (k - 0.5); od = sd * (q - mid) + cd * (k - 0.5); u = wu + ox - bend * od; r = wr - od; }; for (let j = 0; j < 4; j++) { at(); k = 1 - laneFactor(u, r) * T.laneSmooth; q = 1 - swellLane(u, r) * T.laneSwell; } at();
      const x = px + sx * q + cx * k, d = pd + sd * q + cd * k, y = sy * q + cy * k + wakeHeight(u, r, s.wakeH()); worst = Math.max(worst, Math.abs(y - s.waterAt(x - s.path.centre(d), s.bd - STERN - d, d)));
    }
    assert.ok(worst < 0.03, `${map} hull ${hull}: ${worst}`);
  }
});
test('ramps and rails float on the calmed swell, and other riders are put onto the water of this ride', () => {
  const s = make('storm', 10, 5), idle = noInput(); for (let i = 0; i < 3000; i++) s.step(idle); const f = { d: s.d, u: 1, len: 8 } as never, x = s.path.centre(s.d) + 1, open = sampleWaves(s.waves, x, s.d, s.t, s.swellAmt, 0).y; assert.ok(Math.abs(s.liftOf(f, s.d)) < Math.abs(open) * 0.75 + 0.02);
  assert.equal(s.seaGap(1, s.d, s.bd, s.tun.laneSwell), 0); const theirs = s.liftOf(f, s.d) - s.seaGap(1, s.d, s.bd, 0); assert.ok(Math.abs(theirs - open) < 1e-9, 'their hull calmed nothing, so they rode the open swell');
});
