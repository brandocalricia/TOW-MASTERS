import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, NO_LIMIT, SETTINGS, presetValues, qualityFrom, readSettings } from '../src/data/settings.ts';
import { QUALITY } from '../src/render/types.ts';
import { TRICK_BOOK } from '../src/data/tricks.ts';
import { DemoBot, demoOptions, findDemo, matches } from '../src/game/demo.ts';
import { Sim } from '../src/sim/rider.ts';
import { MAPS } from '../src/data/maps.ts';
import { clock, speed } from '../src/ui/dom.ts';
import { hudFit, tipping } from '../src/ui/hud.ts';
import { FALL_THINGS, fallText } from '../src/data/falls.ts';
import { SOLID_SHAPE } from '../src/sim/world.ts';

test('settings: bad stored values fall back, good ones stay, ranges are kept in limits', () => {
  const v = readSettings({ fov: 900, shake: 'lots', units: 'mph', preset: 'cinema', lang: 'filthy', junk: 1 }); assert.equal(v.fov, 85); assert.equal(v.shake, DEFAULTS.shake); assert.equal(v.units, 'mph'); assert.equal(v.preset, 'auto'); assert.equal(v.lang, 'medium'); assert.ok(!('junk' in v));
});
test('graphics presets survive the trip through the single settings', () => {
  for (const n of ['low', 'medium', 'high', 'ultra', 'extreme'] as const) { assert.equal(qualityFrom({ ...DEFAULTS, preset: n }, 'low'), QUALITY[n]); assert.deepEqual({ ...qualityFrom({ ...DEFAULTS, ...presetValues(n), preset: 'custom' }, 'low'), name: n }, QUALITY[n]); }
  assert.equal(qualityFrom({ ...DEFAULTS, preset: 'auto' }, 'medium'), QUALITY.medium);
});
test('every default is one of its own options', () => { for (const s of SETTINGS) { if (s.type === 'pick') assert.ok(s.options.some((o) => o[0] === s.def), s.id); if (s.type === 'range') assert.ok(s.def >= s.min && s.def <= s.max, s.id); } });
test('every Trick Book demo lands its trick inside the part that is shown', () => {
  for (const t of TRICK_BOOK) { const c = findDemo(t.id); assert.ok(c, t.name); const s = new Sim({ ...demoOptions(c.seed), map: MAPS.pine }), b = new DemoBot(t.id); let ok = false; for (let n = 0; n < c.to; n++) { s.step(b.step(s)); if (n >= c.from) for (const e of s.events) if (matches(t, e)) ok = true; s.events.length = 0; } assert.ok(ok, t.name); assert.ok(c.to - c.from < 120 * 12, `${t.name} demo is too long`); }
});
test('clock and speed read well', () => { assert.equal(clock(0), '00:00'); assert.equal(clock(18.25), '18:15'); assert.equal(clock(24), '00:00'); assert.deepEqual(speed(10, 'kmh'), ['36', 'km/h']); assert.deepEqual(speed(10, 'mph'), ['22', 'mph']); });
test('every way a ride can end is said in one plain line', () => {
  const at = (why: string, skin = '', yaw = 0, flip = 0) => fallText({ why, skin, yaw, flip }), things = [...Object.keys(SOLID_SHAPE), ...Object.values(MAPS).flatMap((m) => [m.ramp, m.rail, ...m.movers])];
  for (const t of things) { assert.ok(FALL_THINGS[t], t); assert.match(at('solid', t), /^You hit (a|an|the) .+\.$/); }
  assert.equal(at('landing', '', 0, 1.8), 'You landed on your back.'); assert.equal(at('landing', '', 0, Math.PI), 'You landed on your head.'); assert.equal(at('landing', '', 1.5, 6.3), 'You landed sideways and caught an edge.'); assert.equal(at('landing', '', Math.PI, Math.PI * 2 + 1.4), 'You landed on your back.'); assert.equal(at('wobble'), 'You landed crooked and lost your balance. Finish the turn before you come down.'); assert.equal(at('wobble', 'lograil'), 'You clipped the side of a rail and lost your balance. Ride at it from the end.'); assert.match(fallText({ why: 'wobble', skin: '', yaw: 0, flip: 0, held: true }), /Let go of the arrow/); assert.equal(fallText(null), 'You ended the run.');
});
test('the balance meter points away from the side the rider tips to', () => {
  const s = { mode: 'water', wobble: 0.4, wobbleDir: 1, railB: 0 } as Parameters<typeof tipping>[0]; assert.deepEqual(tipping(s), { at: 0.4, to: -1, rail: false }); assert.deepEqual(tipping({ ...s, wobbleDir: -1 }), { at: -0.4, to: 1, rail: false }); assert.equal(tipping({ ...s, wobble: 0 }), null); assert.equal(tipping({ ...s, mode: 'air' }), null);
  assert.equal(tipping({ ...s, mode: 'rail', railB: 0.1 })!.to, 0); assert.equal(tipping({ ...s, mode: 'rail', railB: -0.5 })!.to, 1);
});
test('the riding display never grows until its parts touch', () => { assert.equal(hudFit(1, 90, 56.2), 1); assert.equal(hudFit(1, 69.2, 43.3), 1); for (const [w, h] of [[90, 56.2], [69.2, 43.3], [60, 45]]) { const s = hudFit(1.5, w, h); assert.ok((18 + 13) * s + 3 <= w / 2 + 0.01 && s * 40 <= h + 0.01, `${w} x ${h}: ${s}`); } });

test('the frame rate limit takes any number, and older saves keep theirs', () => {
  const f = (x: unknown) => readSettings({ fpsLimit: x }).fpsLimit; assert.equal(f('30'), 30); assert.equal(f('120'), 120); assert.equal(f('0'), NO_LIMIT); assert.equal(f(97), 97); assert.equal(f(5), 20); assert.equal(f(9999), NO_LIMIT); assert.equal(f(undefined), 60);
});
