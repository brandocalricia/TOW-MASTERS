// What the online pages know without a server: friend links, player cards, marked bots.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { NetPlay, called } from '../src/game/netplay.ts';
const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
const make = (search: string) => new NetPlay({} as never, store() as never, { origin: 'http://localhost:1', hostname: 'localhost', search });
test('a friend link gives name and number, also with spaces, dashes and letters from anywhere', () => {
  for (const [name, tag] of [['Ana', '4821'], ['Anna Test', '0193'], ['Jean-Luc', '12345'], ['Zoë', '4821']]) assert.equal(make(`?friend=${encodeURIComponent(`${name}-${tag}`)}`).wantedFriend, `${name}#${tag}`);
  for (const bad of ['', '?friend=', '?friend=Ana', '?friend=Ana-12', '?friend=-4821', `?friend=${'x'.repeat(40)}-4821`]) assert.equal(make(bad).wantedFriend, '', bad); const both = make('?party=ABCDE&friend=Ana-4821'); assert.equal(both.wanted, 'ABCDE'); assert.equal(both.wantedFriend, 'Ana#4821');
});
test('a card is asked for once, and "nothing to see" is not the same as "still coming"', () => {
  const n = make(''); let asked = 0, up = true; n.on.tell = () => { if (up) asked++; return up; }; n.askCard('a'); n.askCard('a'); assert.equal(asked, 1); assert.deepEqual(n.card('a'), { card: undefined, late: false });
  (n.on.hooks as unknown as { card(id: string, c: null): void }).card('a', null); assert.deepEqual(n.card('a'), { card: null, late: false }); n.askCard('a'); assert.equal(asked, 1); up = false; n.askCard('b'); assert.equal(n.card('b').late, true, 'without a line it says so at once'); up = true; n.askCard('b'); assert.equal(asked, 2, 'and asks again the next time');
});
test('a bot is marked by its name', () => { assert.equal(called({ name: 'Bo Splash', bot: true }), 'Bo Splash (bot)'); assert.equal(called({ name: 'Ana', bot: false }), 'Ana'); });
