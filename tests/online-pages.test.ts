// What the online pages know without a server: friend links, player cards, marked bots.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { NetPlay, called } from '../src/game/netplay.ts'; import { Game, newGhost } from '../src/game/game.ts'; import { Sim } from '../src/sim/rider.ts'; import { Match, rideOptions, type Course } from '../src/net/match.ts'; import { readShots } from '../src/net/protocol.ts'; import { Remote } from '../src/net/predict.ts'; import { noInput } from '../src/sim/rider.ts'; import { BOATS, RIDES } from '../src/data/gear.ts'; import { shares, toward, want } from '../src/render/ghostFade.ts'; import { NEUTRAL } from '../src/data/look.ts';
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
test('watching ends only a search of one\'s own, and says so', () => {
  const party = (host: string, seeking: boolean) => { const n = make(''), acts: string[] = [], said: string[] = []; Object.assign(n.on, { account: { id: 'me' }, party: { code: 'ABCDE', host, seeking, seats: [], phase: 'wait' }, act: (m: { t: string }) => { acts.push(m.t); return true; }, join: (c: string, w: boolean, k: string) => { acts.push(`join ${c} ${w} ${k}`); }, leave: () => { acts.push('leave'); } }); n.listen({ say: (t) => said.push(t) }); return { n, acts, said }; };
  const guest = party('leader', true); assert.equal(guest.n.searching, true); assert.equal(guest.n.ownSearch, false); guest.n.watchRide('FGHJK', 'x'); assert.deepEqual(guest.acts, ['join FGHJK true match']); assert.deepEqual(guest.said, []);
  const lead = party('me', true); lead.n.watchRide('FGHJK', 'x'); assert.deepEqual(lead.acts, ['seek', 'join FGHJK true match']); assert.equal(lead.said.length, 1);
  const none = party('me', false); none.n.watchRide('FGHJK', 'x'); assert.deepEqual(none.acts, ['join FGHJK true match']); assert.deepEqual(none.said, []);
});
test('riders are found while somebody watches a friend: no word of a ride cut short', () => {
  const n = make(''), said: string[] = []; n.listen({ say: (t) => said.push(t) }); n.stage = 'riding'; const o = n.on as unknown as { hooks: { go(join: () => void): void } }; let went = 0;
  Object.assign(n, { app: { netStop() {} } }); Object.defineProperty(n.on, 'room', { value: { phase: 'wait' }, configurable: true }); o.hooks.go(() => { went++; (n as unknown as { stop(): void }).stop(); });
  assert.equal(went, 1); assert.deepEqual(said, ['Riders were found. Your match is starting.']);
});
test('nobody dips or leaps at Go, however late the first picture of the server comes', () => {
  const c: Course = { map: 'coral', seed: 77, weather: 'clear', hour: 12, mode: 'trick', seconds: 60, teams: false }, gear = { ride: RIDES[0].stats, cls: RIDES[0].cls, bonus: RIDES[0].bonus, boat: BOATS[0].base as never };
  for (const late of [2, 8, 16, 26, 48]) { // steps on the way, besides the 6 between two pictures
    const sim = new Sim(rideOptions(c, gear)), M = new Match(c, [0, 1].map((slot) => ({ slot, name: 'P' + slot, gear, team: 0 as const, bot: 'average' as const }))), g = newGhost({ slot: 1, name: 'A', colour: 0, mate: false, ride: 'proboard', boatId: 'skiff', look: NEUTRAL }), others = new Map<number, Remote>(), net = { time: -60, others }, me = { net, sim, ghosts: [g], follow: -1 }, now = shares(), goal = shares();
    const place = () => (Game.prototype as unknown as { placeGhosts(dt: number): void }).placeGhosts.call(me, 1 / 60); let x = NaN, z = 0, bz = 0, least = 1, sent = 0;
    for (; net.time < 360; net.time += 2) {
      if (net.time > 0) for (let k = 0; k < 2; k++) sim.step(noInput()); while (sent + 6 + late <= net.time) { sent += 6; M.advance(sent); const s = structuredClone(readShots(M.shots(sent))!.riders.find((q) => q.slot === 1)!), R = others.get(1); if (R) R.add(s, net.time); else others.set(1, new Remote(s)); }
      place(); want(goal, { shown: g.shown, stale: g.stale, near: 40, cam: 45, off: 0.8, own: 0, covers: 0, boatCovers: 0, boats: 40, time: 0 }, net.time < 0 ? 'solid' : 'ghost'); toward(now, goal, 1 / 60);
      if (net.time >= 0) { assert.ok(g.shown, `${late}: shown at ${net.time}`); least = Math.min(least, now.fill); const by = Math.hypot(g.rider.pos.x - x, g.rider.pos.z - z), boat = bz - g.boat.pos.z; if (late < 30) /* slower lines are up to Remote */ assert.ok(by < 0.75 && boat < 0.75 && boat > -0.01, `${late}: leaps ${by.toFixed(2)} m, the boat ${boat.toFixed(2)} m at ${net.time}`); } x = g.rider.pos.x; z = g.rider.pos.z; bz = g.boat.pos.z;
    }
    assert.ok(least > 0.6, `${late}: falls to ${least}`); others.clear(); place(); assert.equal(g.shown, false, 'without any news after a second it is not drawn');
  }
});
