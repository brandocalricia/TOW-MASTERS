import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPacer } from '../src/data/pacer.ts';
import { mulberry32 } from '../src/core/rng.ts';

/** Ten seconds on a screen: pictures a second and the longest gap after the first second. skip: how often a call after a picture is left out. */
const ride = (hz: number, target = 60, skip = 0, shake = 0) => {
  const p = createPacer(target), r = mulberry32(5), at: number[] = []; let drew = false;
  for (let i = 0; i < hz * 10; i++) { if (drew && r() < skip) { drew = false; continue; } const t = (i * 1000) / hz + (r() - 0.5) * shake; drew = p(t); if (drew && t > 1000) at.push(t); }
  const gaps = at.slice(1).map((t, i) => t - at[i]); return { fps: (1000 * gaps.length) / (at[at.length - 1] - at[0]), longest: Math.max(...gaps) };
};

test('the limit is kept evenly on slow and fast screens', () => {
  for (const hz of [60, 120, 180, 240, 300, 360]) { const r = ride(hz); assert.ok(Math.abs(r.fps - 60) < 0.5, `${hz} Hz draws ${r.fps.toFixed(1)}`); assert.ok(r.longest < 17.5, `${hz} Hz waits ${r.longest.toFixed(1)} ms`); }
});
test('any number can be the limit, on any screen', () => {
  for (const hz of [60, 75, 120, 144, 165, 240, 360]) for (const want of [20, 30, 45, 50, 60, 72, 90, 100, 117, 144, 200, 237, 500]) {
    const r = ride(hz, want), most = Math.min(hz, want); assert.ok(Math.abs(r.fps - most) < most * 0.015, `${want} on ${hz} Hz draws ${r.fps.toFixed(1)}`); assert.ok(r.longest < 1000 / most + 1000 / hz + 0.1, `${want} on ${hz} Hz waits ${r.longest.toFixed(1)} ms`);
  }
});
test('a 60 Hz screen draws at every call, however uneven they come', () => { assert.ok(Math.abs(ride(60, 60, 0, 6).fps - 60) < 0.2); });
test('calls that are left out or come unevenly do not make the game slower', () => {
  for (const hz of [120, 240]) for (const skip of [0.3, 0.8]) { const r = ride(hz, 60, skip, 1); assert.ok(Math.abs(r.fps - 60) < 1.5, `${hz} Hz with ${skip} left out draws ${r.fps.toFixed(1)}`); }
});
test('after a long stop it goes on at the same pace, without a burst', () => {
  const p = createPacer(60); for (let i = 0; i < 480; i++) p((i * 1000) / 240); let n = 0; for (let i = 0; i < 240; i++) if (p(7000 + (i * 1000) / 240)) n++; assert.ok(n >= 59 && n <= 62, `${n} in the second after it`);
});
