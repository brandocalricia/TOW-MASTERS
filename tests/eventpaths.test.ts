// No part of any rare event may touch land or stick into an arch, on any map, whatever the seed. Bodies keep 3 m of water to the shore.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts'; import { RARE_EVENTS, planEvents } from '../src/data/events.ts'; import { mulberry32, hash2 } from '../src/core/rng.ts'; import { Land } from '../src/render/landHeight.ts';
import { BREACH, DOLPHIN, DolphinWater, LANE, ROLL, River, SAUCER, SHIP, SPARE, archSpan, jellyAt, leapAt, floatLane, monsterActs, neckLane, overWater, planBreach, planLeap, planRoll, saucerLane, shipLane, shipPasses, shipRel } from '../src/render/eventPaths.ts';
const SEEDS = 200, SPEEDS = [11, 15, 21];
const free = (l: Land, d: number, u: number, half: number, what: string) => { for (const s of [-1, 1]) assert.ok(s * u + half <= l.shore(d, s) - SPARE + 1e-6, `${what}: ${l.map} seed ${l.seed} at ${d.toFixed(0)} m, ${u.toFixed(1)} m out, half ${half.toFixed(1)}, shore ${l.shore(d, s).toFixed(1)}`); if (l.biome.land === 'islets') water(l, d, u, half, 0.3, what); };
/** Water under the whole width of a body, measured on the ground as it is drawn: on Coral sand islets stand inside the river, far from its shore. */
const water = (l: Land, d: number, u: number, half: number, deep: number, what: string) => { const n = Math.max(1, Math.ceil(half / 1.2)); for (let i = -n; i <= n; i++) { const x = u + (half * i) / n, s = x < 0 ? -1 : 1, y = l.drawn(d, s, Math.abs(x) - l.shore(d, s)); assert.ok(y < -deep, `${what}: ${l.map} seed ${l.seed} at ${d.toFixed(0)} m, ${x.toFixed(1)} m out: ground at ${y.toFixed(2)}`); } };

test('leaps of the sea monster run along the river and stay in the water from head to tail', () => {
  for (const map of MAP_ORDER.filter((m) => RARE_EVENTS.find((e) => e.id === 'leviathan')!.maps.includes(m))) {
    let made = 0, tried = 0; const p = { d: 0, u: 0, y: 0 }; for (let seed = 1; seed <= SEEDS; seed++) {
      const l = new Land(map, seed), w = new River(l), r = mulberry32(seed * 31), v = SPEEDS[seed % 3], at = 200 + r() * 7000;
      for (let n = 0; n < 2; n++) {
        const boat = at + n * 300, L = planLeap(w, boat, v, r, [], 0.9 + 0.2 * r()); tried++; if (!L) continue; made++;
        for (let s = -0.8; s <= 1.8; s += 0.05) { leapAt(L, s, p); free(l, p.d, p.u, L.half, 'leap'); if (p.y > -3) assert.ok(!w.covered(p.d), `${map} ${seed} leaps into something overhead`); }
        assert.ok(Math.abs(L.u1 - L.u0) <= L.len * 0.42, 'along the river, not across it');
        for (let t = 0; t < 1.08 + L.body; t += 0.05) for (let s = Math.max(0, t - L.body); s <= Math.min(1, t); s += 0.05) { leapAt(L, s, p); if (p.y < 7 && Math.abs(p.u) - L.half < 14.5) assert.ok(p.d > boat + v * t * L.time + 4, `${map} ${seed} comes down on the boat`); }
      }
      for (let d = at; d < at + 300; d += 23) for (const s of [-1, 1]) { const o = { foot: 0, head: 0 }; neckLane(w, d, s, o); if (o.foot) { free(l, d + 9, s * o.foot, 2.3, 'neck'); free(l, d, s * Math.max(9, o.head), 3.9, 'head'); } const a = archSpan(w, d); if (a) { free(l, d, a, 4.2, 'arch'); free(l, d, -a, 4.2, 'arch'); } }
    }
    assert.ok(made / tried > 0.75, `${map}: ${made} of ${tried} leaps found room`);
  }
});
test('whale, ghost ship, saucer, jellyfish, lanterns and sparks stay over the water', () => {
  for (const e of RARE_EVENTS) for (const map of e.maps) {
    let seen = 0, tried = 0; for (let seed = 1; seed <= SEEDS; seed++) {
      const l = new Land(map, seed), w = new River(l), r = mulberry32(seed * 77), v = SPEEDS[seed % 3], side = seed & 1 ? 1 : -1, at = 150 + hash2(seed, 5) % 7000;
      if (e.id === 'breach') for (let n = 0; n < 3; n++) { const boat = at + n * 130, b = planBreach(w, boat, v, r, side); tried++; if (!b) continue; seen++; const long = 7.5 * b.size; for (let d = b.d - long; d <= b.d + 9 + long; d += 2) free(l, d, b.u, b.half - 0.1, 'whale'); assert.ok(Math.abs(b.u) - b.half > 14.5 || b.d - long * 0.3 > boat + v * (BREACH.rise + BREACH.air)); }
      if (e.id === 'ghostship') { const pass = shipPasses(w, at, v * e.seconds, side); let lane = NaN; tried++; seen++; for (let k = 0; k < e.seconds; k += 0.4) { const d = at + 20 + v * k + shipRel(k, e.seconds, pass), to = shipLane(w, d, side); lane = Number.isNaN(lane) ? to : lane + (to - lane) * (1 - Math.exp(-0.64)); const u = side > 0 ? Math.min(lane, Math.max(to, 0)) : Math.max(lane, Math.min(to, 0)); for (let q = -SHIP.aft; q <= SHIP.fore; q += 5) free(l, d + q, u, 5.4, 'ship'); } }
      if (e.id === 'saucer') for (let d = at; d < at + 500; d += 41) for (const u of [-20, -11, 0, 11, 20]) { tried++; seen++; free(l, d, saucerLane(w, d, u), SAUCER.half, 'saucer beam'); }
      if (e.id === 'jellies') for (let i = 0; i < 18; i++) { const o = { u: 0, s: 0 }, d = at + 40 + r() * 260; jellyAt(w, d, i & 1 ? 1 : -1, 17 + r() * 28, 1.6 + r() * 4.2, o); tried++; if (!o.s) continue; seen++; free(l, d, o.u, o.s * 1.2 + 0.9 - 1.5, 'jelly'); }
      if (e.id === 'lanterns' || e.id === 'glowtide') for (let i = 0; i < 12; i++) { const d = at + r() * 400, u = overWater(w, d, (r() - 0.5) * 150, e.id === 'lanterns' ? 3.2 : 0.6); tried++; seen++; free(l, d, u, 0, e.id); }
    }
    if (tried) assert.ok(seen / tried > 0.6, `${map} ${e.id}: room for ${seen} of ${tried}`);
  }
});
test('the whale beside the river, dolphins, seals and ducks never reach the shore, whatever the seed and the side', () => {
  for (const map of ['coral', 'glacier'] as const) {
    let seen = 0, tried = 0, moved = 0; for (let seed = 1; seed <= SEEDS; seed++) {
      const l = new Land(map, seed), w = new River(l), r = mulberry32(seed * 131);
      for (let d = 260 + r() * 700; d < 9000; d += 1300) for (const side of [-1, 1]) {
        const wish = 44 + 14 * r(), p = planRoll(w, d, side, wish); tried++; if (!p) continue; seen++; if (Math.abs(p.u) < 44 || Math.sign(p.u) !== side) moved++; assert.ok(p.d >= d && p.d <= d + 120);
        for (let x = p.d - ROLL.fore; x <= p.d + ROLL.way + ROLL.fore; x += 1.5) { free(l, x, p.u, ROLL.half, 'rolling whale'); if ((x - p.d + ROLL.fore) % 4.5) continue; water(l, x, p.u, ROLL.half, ROLL.fins - 0.6, 'fins of the whale'); water(l, x, p.u, ROLL.trunk, ROLL.deep - 0.7, 'trunk of the whale'); }
        assert.ok(Math.abs(p.u) - ROLL.half > LANE, 'outside the riders\' lane');
      }
    }
    assert.ok(seen / tried > 0.5, `${map}: ${seen} of ${tried} sightings found room`); assert.ok(moved > 0, 'narrow places were met');
  }
  // dolphins: the shows of whole rides, every one of the nine wherever it can be seen; and they are not simply gone
  let up = 0, all = 0, few = 0, shows = 0; for (let seed = 1; seed <= SEEDS; seed++) { const l = new Land('coral', seed), w = new River(l), D = new DolphinWater(); for (let at = 1050 + (seed * 37) % 700; at < 9000; at += 1400) { D.place(at); D.step(w, 1e3); shows++; let mine = 0;
    for (let i = 0; i < 9; i++) for (let d = at - 90; d < at + 195; d += 5) { all++; const k = D.up(i, d); mine += k / 9 / 57; up += k; if (k > 0) { const s = i % 2 ? 1 : -1; water(l, d, s * DOLPHIN.out(i), DOLPHIN.half + DOLPHIN.sway, 0.5, `dolphin ${i}`); assert.ok(DOLPHIN.out(i) + 1.4 <= l.shore(d, s) - 1.2); } } if (mine < 0.4) few++; } }
  assert.ok(up / all > 0.8, `dolphins up ${(up / all).toFixed(2)} of the time`); assert.ok(few / shows < 0.05, `${few} of ${shows} shows with hardly a dolphin`);
  // fish shadows on Coral: a bank is never nearer than the river says
  for (let seed = 1; seed <= 40; seed++) { const l = new Land('coral', seed), w = new River(l); for (let d = 200; d < 9000; d += 11) for (const s of [-1, 1]) { const u = Math.min(18, w.bank(d, s) - 1.5); if (u > 0) water(l, d, s * u, 0.6, 0.4, 'fish'); } }
  for (const map of ['pine', 'glacier', 'sunken'] as const) for (let seed = 1; seed <= SEEDS; seed++) { const l = new Land(map, seed), w = new River(l); for (let d = 130; d < 9000; d += 37) for (const u of [-34, -17, 17, 34]) { const half = map === 'glacier' ? 1.2 : 0.5, x = floatLane(w, d, u, half); assert.ok(Math.abs(x) + half <= l.shore(d, Math.sign(u)) - 0.3, `${map} ${seed} ${d}`); assert.ok(Math.abs(x) > 14.5); } }
});
test('events that need open water begin where nothing hangs over them, and encounters differ from run to run', () => {
  for (const map of MAP_ORDER) for (let seed = 1; seed <= SEEDS; seed++) for (const p of planEvents(map, 21, 'clear', seed)) if (['saucer', 'drones', 'breach'].includes(p.event.id)) { const l = new River(new Land(map, seed)); if (map !== 'redrock') assert.ok(!l.coveredBetween(p.at, p.at + 500), `${map} ${seed} ${p.event.id} at ${p.at}`); }
  const orders = new Set<string>(); for (let s = 1; s < 80; s++) { const a = monsterActs(s * 7919, 17 + (s % 14)); orders.add(a.map((x) => x.kind[0] + (x.side > 0 ? 'R' : 'L')).join()); for (let i = 1; i < a.length; i++) assert.ok(a[i].at >= a[i - 1].at + a[i - 1].len); } assert.ok(orders.size > 15, `${orders.size}`);
  void MAPS;
});
