import test from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../tools/backup-site.ts';
const song = (genre: string, n: number, backup = false) => ({ genre, file: `${genre}/${n}`, bytes: 10, backup });
test('the backup site keeps marked songs first and every genre', () => {
  const all = [song('a', 1), song('a', 2, true), song('a', 3), song('b', 1), song('b', 2, true)];
  assert.deepEqual(pick(all, 25).map((s) => s.file), ['a/2', 'b/2']);
  assert.deepEqual(pick(all, 40).map((s) => s.file).length, 4);
  assert.equal(pick(all, 50).length, 5);
});
