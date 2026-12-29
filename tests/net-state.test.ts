import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, noInput, type Input } from '../src/sim/rider.ts'; import { Scorer } from '../src/sim/score.ts'; import { Bot, SKILLS } from '../src/sim/bot.ts'; import { MAPS, MAP_ORDER } from '../src/data/maps.ts'; import { RIDES, BOATS } from '../src/data/gear.ts'; import { mulberry32 } from '../src/core/rng.ts';
import { loadScore, loadSim, saveScore, saveSim } from '../src/net/state.ts';

const make = (i: number, free: boolean) => { const map = MAPS[MAP_ORDER[i % 7]], ride = RIDES[(i * 5) % RIDES.length], boat = BOATS[i % BOATS.length]; return () => new Sim({ map, seed: 1000 + i * 77, ride: ride.stats, boat: boat.base as never, cls: ride.cls, freeRide: free, weather: map.weather[i % map.weather.length], respawnAfter: 3, together: true }); };
const run = (sim: Sim, sc: Scorer, keys: Input[], from: number, to: number) => { for (let i = from; i < to; i++) { sim.step(keys[i]); sc.tick(sim, 1 / 120); for (const e of sim.events) sc.handle(e, sim); sim.events.length = 0; sim.fresh.length = 0; } };
const all = (sim: Sim, sc: Scorer) => JSON.stringify([saveSim(sim), { ...saveScore(sc), done: 0, banked: 0 }]);

const same = (x: string, y: string, why: string) => { if (x === y) return; const A = JSON.parse(x), B = JSON.parse(y), out: string[] = []; const walk = (a: any, b: any, p: string) => { if (JSON.stringify(a) === JSON.stringify(b)) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p + '.' + k); if (Object.keys(a).join() !== Object.keys(b).join()) out.push(p + ' order'); } else out.push(`${p}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`); }; walk(A, B, ''); assert.fail(why + ': ' + out.slice(0, 8).join(', ')); };
test('a ride saved at any moment goes on exactly as if nothing had happened: in a new simulation and in one that has to go back', () => {
  let falls = 0, rails = 0, airs = 0;
  for (let i = 0; i < 28; i++) {
    const fresh = make(i, true), sim = fresh(), sc = new Scorer(), bot = new Bot(SKILLS[i % 2 ? 'average' : 'strong'] as never, 5 + i), keys: Input[] = [], N = 120 * 75, r = mulberry32(i + 9), at = Array.from({ length: 6 }, () => Math.floor(r() * (N - 700))).sort((a, b) => a - b), kept: { n: number; s: string }[] = [];
    for (let n = 0; n < N; n++) { if (at.includes(n)) kept.push({ n, s: all(sim, sc) }); const k = { ...bot.step(sim) }; if (i % 3 === 0 && n % 1900 > 1500) Object.assign(k, noInput(), { left: n % 200 < 100, jump: n % 90 < 40 }); keys.push(k); run(sim, sc, keys, n, n + 1); if (sim.mode === 'fall') falls++; if (sim.mode === 'rail') rails++; if (sim.mode === 'air') airs++; }
    const end = all(sim, sc);
    for (const k of kept) { const [a, b] = JSON.parse(k.s), s2 = fresh(), c2 = new Scorer(); loadSim(s2, a); loadScore(c2, b); same(all(s2, c2), k.s, `ride ${i}, moment ${k.n}: loading changes nothing`); run(s2, c2, keys, k.n, k.n + 600); const s3 = fresh(), c3 = new Scorer(); run(s3, c3, keys, 0, k.n + 60); loadSim(s3, a); loadScore(c3, b); run(s3, c3, keys, k.n, k.n + 600); same(all(s3, c3), all(s2, c2), `ride ${i}, moment ${k.n}: going back half a second`); }
    const last = kept[kept.length - 1], [a, b] = JSON.parse(last.s), s4 = fresh(), c4 = new Scorer(); loadSim(s4, a); loadScore(c4, b); run(s4, c4, keys, last.n, N); same(all(s4, c4), end, `ride ${i}: same end`);
  }
  assert.ok(falls > 500 && rails > 500 && airs > 5000, `${falls} ${rails} ${airs}: the test must see everything`);
});
test('with others there is no slow motion to pick up, and everything else lies where it always lies', () => {
  const o = { map: MAPS.neon, seed: 5, ride: RIDES[0].stats, boat: BOATS[0].base as never, cls: RIDES[0].cls }; const a = new Sim(o).world, b = new Sim({ ...o, together: true, freeRide: true }).world; a.ensure(0, 9000); b.ensure(0, 9000); assert.equal(a.features.length, b.features.length); let changed = 0; a.features.forEach((f, i) => { const g = b.features[i]; assert.equal(f.d, g.d); assert.equal(f.u, g.u); assert.notEqual(g.skin, 'slowmo'); if (f.skin !== g.skin) changed++; }); assert.ok(changed > 0);
});
test('last one riding adds obstacles in the outer lanes and leaves the rest of the course as it is', () => {
  for (const seed of [5, 314, 900]) { const o = { map: MAPS.pine, seed, ride: RIDES[0].stats, boat: BOATS[0].base as never, cls: RIDES[0].cls, together: true }, a = new Sim({ ...o, freeRide: true }).world, b = new Sim(o).world; a.ensure(0, 9000); b.ensure(0, 9000);
    const key = (f: { kind: string; skin: string; d: number; u: number }) => [f.kind, f.skin, f.d.toFixed(3), f.u.toFixed(3)].join(), A = new Set(a.features.map(key)), B = new Set(b.features.map(key)), more = b.features.filter((f) => !A.has(key(f))), gone = a.features.filter((f) => !B.has(key(f)));
    assert.ok(more.length >= 20 && more.every((f) => f.kind === 'solid' && Math.abs(f.u) > 12.5), `${more.length} more`); assert.ok(gone.length <= more.length / 2 && gone.every((f) => f.kind === 'solid'), `${gone.length} gone`);
    for (const side of [-1, 1]) { const l = more.filter((f) => Math.sign(f.u) === side).map((f) => f.d); for (let i = 1; i < l.length; i++) assert.ok(l[i] - l[i - 1] < 1900, `seed ${seed}: ${Math.round(l[i] - l[i - 1])} m without one`); } }
});
