import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEARD, ShoreSounds } from '../src/data/heard.ts';
import { NEAR } from '../src/audio/soundmap.ts';

test('every shore sound exists in the sound map', () => { for (const k of new Set(Object.values(HEARD))) assert.ok(NEAR[k], k); });
test('the shore list keeps the newest pieces and can be emptied', () => {
  const s = new ShoreSounds(); for (let i = 0; i < ShoreSounds.SIZE + 5; i++) s.add('crowd', i, -i); assert.equal(s.x[0], ShoreSounds.SIZE); assert.equal(s.x[5], 5); s.clear(); assert.ok(s.kind.every((k) => k === null));
});
