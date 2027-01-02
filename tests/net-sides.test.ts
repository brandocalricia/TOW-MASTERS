import { test } from 'node:test'; import assert from 'node:assert/strict';
import { fairSides, realWin, teaches, uneven } from '../src/net/sides.ts';
import type { Place } from '../src/net/match.ts';

type Side = 0 | 1;
/** What a room does: everybody goes to the smaller side when they come in, and the sides are made fair each time. */
const arrive = (order: string[], parties: string[][]) => { const l: { id: string; team: Side }[] = []; for (const id of order) { const n = [0, 1].map((t) => l.filter((x) => x.team === t).length); l.push({ id, team: n[1] < n[0] ? 1 : 0 }); fairSides(l, parties).forEach((t, i) => { l[i].team = t; }); } return Object.fromEntries(l.map((x) => [x.id, x.team])); };
const orders = (l: string[]): string[][] => (l.length < 2 ? [l] : l.flatMap((x, i) => orders([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));

test('a public match is two against two in every order of arrival, and friends who came as two ride together', () => {
  for (const parties of [[['a', 'b'], ['c'], ['d']], [['c'], ['a', 'b'], ['d']], [['a', 'b'], ['c', 'd']], [['a'], ['b'], ['c'], ['d']], [['a', 'b', 'c', 'd']]]) for (const o of orders(['a', 'b', 'c', 'd'])) { const s = arrive(o, parties), all = Object.values(s); assert.equal(all.filter((t) => t === 0).length, 2, `${o} ${JSON.stringify(s)}`); for (const p of parties) if (p.length === 2) assert.equal(s[p[0]], s[p[1]], `${o}: friends are split`); }
});
test('with fewer people the sides still leave two places each for the bots', () => {
  for (const o of orders(['a', 'b', 'c'])) { const s = arrive(o, [['a', 'b'], ['c']]); assert.equal(s.a, s.b); assert.notEqual(s.a, s.c); } for (const o of orders(['a', 'b'])) { const s = arrive(o, [['a'], ['b']]); assert.notEqual(s.a, s.b); }
  assert.deepEqual(fairSides([{ id: 'a', team: 1 }, { id: 'c', team: 0 }], [['a', 'b'], ['c']]), [1, 0], 'nobody is moved without need'); assert.deepEqual(fairSides([], []), []);
});
test('a party cannot start with an empty side or with three on one side', () => {
  for (const [teams, bots] of [[[0, 1], 0], [[0, 0, 1], 0], [[0, 0, 1, 1], 0], [[0, 0], 1], [[0, 0], 3], [[1], 1], [[0], 3], [[1, 0], 2]] as [Side[], number][]) assert.equal(uneven(teams, bots), null, `${teams} and ${bots} bots`);
  for (const [teams, bots, why] of [[[0], 0, /empty/], [[0, 0], 0, /empty/], [[1, 1], 0, /empty/], [[0, 0, 0], 0, /only two/], [[0, 0, 0, 1], 0, /only two/], [[1, 1, 1], 3, /only two/], [[1, 1, 1, 1], 0, /only two/]] as [Side[], number, RegExp][]) assert.match(uneven(teams, bots) ?? '', why, `${teams} and ${bots} bots`);
});
test('a win counts only when a person rode against you', () => {
  const p = (slot: number, team: Side, place: number, bot = false) => ({ slot, team, place, bot }) as Place, l = [p(0, 0, 1), p(1, 0, 1), p(2, 1, 2), p(3, 1, 2, true)];
  assert.equal(realWin(l, 0, [0, 1, 2], true), true); assert.equal(realWin(l, 0, [0, 1], true), false, 'only the own mate and bots'); assert.equal(realWin(l, 2, [0, 1, 2], true), false, 'lost'); assert.equal(realWin([p(0, 0, 1), p(1, 0, 1)], 0, [0, 1], true), false, 'nobody on the other side');
  assert.equal(realWin([p(0, 0, 1), p(1, 1, 2)], 0, [0, 1], false), true); assert.equal(realWin([p(0, 0, 1), p(1, 1, 2, true)], 0, [0], false), false, 'against a bot'); assert.equal(realWin([p(0, 0, 1), p(1, 1, 2)], 0, [0], false), false, 'against somebody who never came'); assert.equal(realWin([p(0, 0, 1), p(1, 1, 1)], 1, [0], false), false, 'level, but this one had left');
});
test('the hidden skill number learns only from whole trick battles of three minutes', () => { assert.equal(teaches({ mode: 'trick', seconds: 180 }, true), true); for (const [mode, seconds, whole] of [['trick', 600, true], ['trick', 60, true], ['last', 180, true], ['free', 180, true], ['trick', 180, false]] as const) assert.equal(teaches({ mode, seconds }, whole), false, `${mode} ${seconds} ${whole}`); });
