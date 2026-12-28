import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, SETTINGS, presetValues, qualityFrom, readSettings } from '../src/data/settings.ts';
import { QUALITY } from '../src/render/types.ts';
import { TRICK_BOOK } from '../src/data/tricks.ts';
import { DemoBot, demoOptions, findDemo, matches } from '../src/game/demo.ts';
import { Sim } from '../src/sim/rider.ts';
import { MAPS } from '../src/data/maps.ts';
import { clock, speed } from '../src/ui/dom.ts';

test('settings: bad stored values fall back, good ones stay, ranges are kept in limits', () => {
  const v = readSettings({ fov: 900, shake: 'lots', units: 'mph', preset: 'cinema', lang: 'filthy', junk: 1 }); assert.equal(v.fov, 85); assert.equal(v.shake, DEFAULTS.shake); assert.equal(v.units, 'mph'); assert.equal(v.preset, 'auto'); assert.equal(v.lang, 'medium'); assert.ok(!('junk' in v));
});
test('graphics presets survive the trip through the single settings', () => {
  for (const n of ['low', 'medium', 'high', 'ultra'] as const) { assert.equal(qualityFrom({ ...DEFAULTS, preset: n }, 'low'), QUALITY[n]); assert.deepEqual({ ...qualityFrom({ ...DEFAULTS, ...presetValues(n), preset: 'custom' }, 'low'), name: n }, QUALITY[n]); }
  assert.equal(qualityFrom({ ...DEFAULTS, preset: 'auto' }, 'medium'), QUALITY.medium);
});
test('every default is one of its own options', () => { for (const s of SETTINGS) { if (s.type === 'pick') assert.ok(s.options.some((o) => o[0] === s.def), s.id); if (s.type === 'range') assert.ok(s.def >= s.min && s.def <= s.max, s.id); } });
test('every Trick Book demo lands its trick inside the part that is shown', () => {
  for (const t of TRICK_BOOK) { const c = findDemo(t.id); assert.ok(c, t.name); const s = new Sim({ ...demoOptions(c.seed), map: MAPS.pine }), b = new DemoBot(t.id); let ok = false; for (let n = 0; n < c.to; n++) { s.step(b.step(s)); if (n >= c.from) for (const e of s.events) if (matches(t, e)) ok = true; s.events.length = 0; } assert.ok(ok, t.name); assert.ok(c.to - c.from < 120 * 12, `${t.name} demo is too long`); }
});
test('clock and speed read well', () => { assert.equal(clock(0), '00:00'); assert.equal(clock(18.25), '18:15'); assert.equal(clock(24), '00:00'); assert.deepEqual(speed(10, 'kmh'), ['36', 'km/h']); assert.deepEqual(speed(10, 'mph'), ['22', 'mph']); });
