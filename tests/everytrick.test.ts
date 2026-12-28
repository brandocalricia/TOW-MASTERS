// Owner's rule: every trick is possible on every ride. With the best boat the book's own keys must land all of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attempt, BOATS_ } from '../tools/rider/possible.ts';
import { RIDES } from '../src/data/gear.ts';
import { TRICK_BOOK } from '../src/data/tricks.ts';
import { tune } from '../src/data/stats.ts';
import { BOAT1 } from '../tools/bots/harness.ts';
for (const r of RIDES) test(`every trick can be landed on ${r.name} behind the best boat`, () => { for (const t of TRICK_BOOK) { const x = attempt(r, t, BOATS_.full); assert.ok(x.ok, `${t.name}: ${x.why}`); } });
test('the first boats leave the spin of a ride alone', () => { for (const r of RIDES) assert.ok(Math.abs((tune(r.stats, BOAT1).spinRate * 180) / Math.PI - (390 + (350 * (r.stats.spin - 1)) / 9)) < 1e-9); });
