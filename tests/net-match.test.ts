import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Sim, noInput } from '../src/sim/rider.ts'; import { Scorer } from '../src/sim/score.ts'; import { Bot, SKILLS } from '../src/sim/bot.ts'; import { MAP_ORDER, MAPS } from '../src/data/maps.ts'; import { BOATS, RIDES } from '../src/data/gear.ts'; import { mulberry32 } from '../src/core/rng.ts';
import { Match, rideOptions, type Course, type Entry } from '../src/net/match.ts'; import { Clock, Predictor, Remote } from '../src/net/predict.ts'; import { ALL_KEYS, HZ, RIDER_BYTES, SNAP_MS, keysOf, packClock, packKeys, packShots, pressed, readClock, readKeys, readShots } from '../src/net/protocol.ts';

const gear = (i: number) => { const r = RIDES[i % RIDES.length]; return { ride: r.stats, cls: r.cls, bonus: r.bonus, boat: BOATS[i % BOATS.length].base as never }; };
const course = (o: Partial<Course> = {}): Course => ({ map: 'coral', seed: 77, weather: 'clear', hour: 12, mode: 'trick', seconds: 40, teams: false, ...o });
interface Net { delay: number; jitter: number; loss: number }
/** In order like a real connection: a lost packet holds up everything behind it for one more round trip. */
class Wire { private q: { at: number; m: unknown }[] = []; private last = 0; private r: () => number; private n: Net; bytes = 0; count = 0; constructor(n: Net, seed: number) { this.n = n; this.r = mulberry32(seed); }
  send(now: number, m: unknown) { this.count++; this.bytes += (m as ArrayBuffer).byteLength ?? 200; let at = now + this.n.delay + this.r() * this.n.jitter; while (this.r() < this.n.loss) at += this.n.delay * 2 + 30; this.last = Math.max(this.last, at); this.q.push({ at: this.last, m }); }
  take(now: number) { const o: any[] = []; while (this.q.length && this.q[0].at <= now) o.push(this.q.shift()!.m); return o; } }

/** Plays a whole match in simulated time: pages at 60 pictures a second, a server that wakes every 50 ms. */
function play(c: Course, net: Net, o: { players?: number; skew?: number; drift?: (sim: Sim, n: number) => void; seconds?: number; pause?: [number, number] } = {}) {
  const N = o.players ?? 3, entries: Entry[] = Array.from({ length: N }, (_, i) => ({ slot: i, name: 'P' + i, gear: gear(i * 4 + 1), team: (i % 2) as 0 | 1 })), M = new Match(c, entries), START = 3000, T = (o.seconds ?? c.seconds) * 1000 + START + 4000;
  const P = entries.map((e, i) => { const sim = new Sim(rideOptions(c, e.gear)), sc = new Scorer(e.gear.bonus); return { e, i, sim, sc, p: new Predictor(sim, sc), bot: new Bot(SKILLS[i % 2 ? 'strong' : 'average'], 40 + i), up: new Wire(net, 5 + i), down: new Wire(net, 50 + i), clock: new Clock(), off: (i - 1) * 5000 * (o.skew ?? 1), lastPing: -1e9, others: new Map<number, Remote>(), jumps: [] as number[], prev: new Map<number, { x: number; s: number }>(), steps: 0, delays: [] as number[] }; });
  for (const q of P) q.p.end = M.end; let tick = 0, bytes = 0;
  for (let now = 0; now < T; now += 1000 / 60) {
    while (tick <= now) { const step = Math.max(0, Math.floor(((tick - START) / 1000) * HZ)); for (const q of P) for (const m of q.up.take(tick)) { if (typeof m === 'string') { q.down.send(tick, { full: structuredClone(M.rider(q.i)!.full()) }); continue; } const k = readKeys(m), cl = k ? null : readClock(m); if (k) assert.ok(M.rider(q.i)!.press(k.upto, k.list, step), 'an honest page is never refused'); else if (cl) q.down.send(tick, packClock(cl.mine, tick)); } M.advance(step); M.notes.length = 0; if (step > 0) { const s = M.shots(step); bytes += s.byteLength; for (const q of P) q.down.send(tick, s); } tick += SNAP_MS; }
    for (const q of P) {
      const mine = now + q.off; if (o.pause && q.i === 0 && now > o.pause[0] && now < o.pause[1]) continue; if (mine - q.lastPing > (q.clock.ready ? 2000 : 150)) { q.lastPing = mine; q.up.send(now, packClock(mine)); }
      const room = q.clock.now(mine), time = ((room - START) / 1000) * HZ;
      for (const m of q.down.take(now)) { if (m.full) { q.p.correct(m.full, keysOf); continue; } const cl = readClock(m); if (cl) { q.clock.add(cl.mine, mine, cl.server); continue; } const s = readShots(m)!; for (const r of s.riders) if (r.slot === q.i) { if (q.p.check(r, now)) q.up.send(now, 'full'); } else { const R = q.others.get(r.slot); if (R) R.add(r, time); else q.others.set(r.slot, new Remote(r)); } }
      if (!q.clock.ready) continue; const end = Math.min(M.end, time); let g = 0; while (q.p.n < end && g++ < 60) { const k = keysOf(pressed(q.bot.step(q.sim))); q.p.keys(k, now); q.sim.step(k); q.sc.tick(q.sim, 1 / HZ); for (const e of q.sim.events) q.sc.handle(e, q.sim); q.sim.events.length = 0; q.sim.fresh.length = 0; o.drift?.(q.sim, q.p.n); q.p.stepped(); }
      q.p.fade(1 / 60); const f = q.p.flush(now); if (f) q.up.send(now, f);
      if (time > HZ * 3 && time < M.end) for (const [slot, R] of q.others) { const s = R.at(time, 1 / 60), was = q.prev.get(slot); if (was) { const d = s.bd - was.x; q.jumps.push(d / Math.max(0.02, s.speed / 60)); } q.prev.set(slot, { x: s.bd, s: s.speed }); q.delays.push(R.delay / HZ); }
    }
  }
  return { M, P, bytes };
}
const pct = (l: number[], k: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))];

test('messages survive the trip, and nonsense is refused', () => {
  const k = noInput(); k.left = k.jump = k.sig = true; assert.deepEqual(keysOf(pressed(k)), k); const l = [{ at: 900, mask: 3 }, { at: 950, mask: 0 }]; assert.deepEqual(readKeys(packKeys(1000, l)), { upto: 1000, list: l });
  for (const b of [new ArrayBuffer(0), new ArrayBuffer(5), new ArrayBuffer(9), packKeys(10, [{ at: 5, mask: ALL_KEYS + 1 }]), packKeys(10, [{ at: 8, mask: 1 }, { at: 4, mask: 1 }]), new ArrayBuffer(100000)]) assert.equal(readKeys(b), null);
  const s = new Sim(rideOptions(course(), gear(3))), sc = new Scorer(), b = new Bot(SKILLS.strong, 3); for (let i = 0; i < 4000; i++) { s.step(b.step(s)); for (const e of s.events) sc.handle(e, s); s.events.length = 0; const p = packShots(i, [{ slot: 2, n: i, sim: s, score: sc, out: false, here: true }]); assert.equal(p.byteLength, 6 + RIDER_BYTES); const r = readShots(p)!.riders[0]; assert.ok(Math.abs(r.d - s.d) < 0.01 && Math.abs(r.yaw - s.yaw) < 0.003 && r.mode === s.mode && r.grab === s.grab && r.sig === s.sig, `${i}: ${r.d} ${s.d}`); }
});
for (const [name, net] of [['no delay', { delay: 0, jitter: 0, loss: 0 }], ['80 ms there and back', { delay: 40, jitter: 15, loss: 0.01 }], ['150 ms, jitter 30, 2 % lost', { delay: 75, jitter: 30, loss: 0.02 }], ['250 ms, jitter 30, 2 % lost', { delay: 125, jitter: 30, loss: 0.02 }]] as [string, Net][])
  test(`a match with ${name}: the own ride never waits, everyone ends with the server's result, others glide`, () => {
    const { M, P, bytes } = play(course({ map: MAP_ORDER[(net.delay / 5) % 7], seed: 300 + net.delay }), net); assert.ok(M.over);
    for (const q of P) { q.sc.finish(); const r = M.rider(q.i)!; assert.equal(Math.round(q.sc.s.score), Math.round(r.score.s.score), `${name}, rider ${q.i}: score`); assert.equal(r.tooLate, 0, `${name}: no key came too late`); assert.equal(q.p.corrections, 0, 'corrections'); assert.equal(q.p.n, M.end, 'steps'); }
    const j = P.flatMap((q) => q.jumps); assert.ok(pct(j, 0.001) >= -0.2 && pct(j, 0.999) < 2.2, `${name}: others move evenly, ${pct(j, 0.001).toFixed(2)} to ${pct(j, 0.999).toFixed(2)} of their speed`);
    const up = P[0].up.bytes / 47 / 1000, down = bytes / 40 / 1000, msgs = P[0].up.count / 47; assert.ok(up < 1 && down < 6 && msgs < 10, `${up.toFixed(2)} kB/s up, ${down.toFixed(2)} down, ${msgs.toFixed(1)} messages a second`); if (process.env.SHOW) console.log(name, 'delay of others', pct(P.flatMap((q) => q.delays), 0.5).toFixed(2), 's, up', up.toFixed(2), 'down', down.toFixed(2), 'msgs', msgs.toFixed(1));
  });
test('the same keys at 0 and at 150 ms give the same tricks and landings', () => { const a = play(course({ seconds: 30 }), { delay: 0, jitter: 0, loss: 0 }, { players: 1 }), b = play(course({ seconds: 30 }), { delay: 75, jitter: 30, loss: 0.02 }, { players: 1 }); const s = (x: typeof a) => { const { ...o } = x.M.riders[0].score.s; return JSON.stringify(o); }; assert.ok(a.M.riders[0].score.s.tricks > 3); assert.equal(s(a), s(b)); });
test('a page whose sums differ in the last digits is put right without a visible jump', () => {
  const { M, P } = play(course({ map: 'pine', seconds: 60 }), { delay: 75, jitter: 30, loss: 0.02 }, { drift: (s) => { s.u += 2e-5; s.vu *= 1 + 1e-7; } }); const n = P.reduce((a, q) => a + q.p.corrections, 0), w = Math.max(...P.map((q) => q.p.worst)); assert.ok(n > 0, 'the test must need corrections'); assert.ok(w < 0.4, `largest correction ${w.toFixed(3)} m, ${n} in all`); for (const q of P) assert.ok(Math.abs(q.sim.bd - M.rider(q.i)!.sim.bd) < 0.2);
});
test('two seconds without a connection: the ride goes on for the others, and afterwards both sides agree again', () => { const { M, P } = play(course({ seconds: 40 }), { delay: 40, jitter: 10, loss: 0 }, { pause: [15000, 17000] }); assert.ok(M.over); for (const q of P) { q.sc.finish(); assert.equal(Math.round(q.sc.s.score), Math.round(M.rider(q.i)!.score.s.score)); } });
test('last one riding ends when one is left, places follow, and a fall in a trick battle costs three seconds but no points', () => {
  const c = course({ mode: 'last', map: 'storm', seed: 4 }), M = new Match(c, [0, 1, 2, 3].map((i) => ({ slot: i, name: 'B' + i, gear: gear(i), team: 0, bot: i < 2 ? 'weak' : 'average' }))); let n = 0; while (!M.over && n < HZ * 800) M.advance((n += 6)); assert.ok(M.over); const p = M.places(); assert.equal(p[0].place, 1); for (let i = 1; i < 4; i++) assert.ok(p[i - 1].seconds >= p[i].seconds && p[i].out); assert.ok(M.riders.filter((r) => !r.out).length <= 1);
  const t = new Match(course({ map: 'storm', seed: 4, seconds: 180 }), [{ slot: 0, name: 'B', gear: gear(1), team: 0, bot: 'weak' }]); let falls = 0, before = 0, down = 0, longest = 0; for (let k = 1; k <= HZ * 180; k++) { t.advance(k); const r = t.riders[0]; for (const e of t.notes) if (e.t === 'fall') falls++; t.notes.length = 0; const s = r.score.s.score; assert.ok(s >= before, 'points are never lost'); before = s; if (r.sim.mode === 'fall') down++; else down = 0; longest = Math.max(longest, down); } assert.ok(falls > 0); assert.ok(Math.abs(longest / HZ - 3) < 0.1, `${longest / HZ}`);
});
test('teams win together', () => { const M = new Match(course({ teams: true, seconds: 60 }), [0, 1, 2, 3].map((i) => ({ slot: i, name: 'B' + i, gear: gear(i), team: (i % 2) as 0 | 1, bot: 'average' as const }))); for (let n = 6; !M.over; n += 6) M.advance(n); const p = M.places(), [a, b] = M.sides(); assert.equal(p[0].team, a >= b ? 0 : 1); assert.deepEqual(p.map((x) => x.place), [1, 1, 2, 2]); assert.equal(p[0].team, p[1].team); void MAPS; });
test('keys from the future, from the past or for a bot are refused', () => { const M = new Match(course(), [{ slot: 0, name: 'A', gear: gear(0), team: 0 }, { slot: 1, name: 'B', gear: gear(0), team: 0, bot: 'weak' }]), r = M.rider(0)!; assert.ok(r.press(100, [{ at: 5, mask: 1 }], 100)); assert.equal(r.press(400, [], 110), false); assert.equal(r.press(50, [], 110), false); assert.equal(r.press(120, [{ at: 20, mask: 1 }], 110), false); assert.equal(M.rider(1)!.press(10, [], 100), false); });

test('another rider sets off from where it was drawn, without a leap when the second picture comes', () => {
  const s = new Sim(rideOptions(course(), gear(1))), sc = new Scorer(), b = new Bot(SKILLS.strong, 3), pics: any[] = [], quiet = 60; // half a second between a picture and its arrival
  for (let n = 0; n < HZ * 6; n++) { s.step(b.step(s)); s.events.length = 0; if (n % 6 === 0) pics.push(readShots(packShots(n, [{ slot: 0, n, sim: s, score: sc, out: false, here: true }]))!.riders[0]); }
  const R = new Remote(pics[20]); let i = 21, was = NaN, worst = 0;
  for (let t = pics[20].step + quiet; t < pics[60].step; t += 2) { while (i < 60 && pics[i].step + quiet <= t) R.add(pics[i++], t); const at = R.at(t, 2 / HZ).d; if (!Number.isNaN(was)) worst = Math.max(worst, at - was); was = at; }
  const pace = (pics[60].d - pics[20].d) / (pics[60].step - pics[20].step) * 2; assert.ok(worst < pace * 1.8, `moved ${worst.toFixed(2)} m in one picture, ${pace.toFixed(2)} m is its pace`);
});

test('last one riding: nobody survives by holding one key or none', () => {
  const inputs = { nothing: noInput(), left: { ...noInput(), left: true }, right: { ...noInput(), right: true } };
  for (const id of ['woodskis', 'proboard', 'couch', 'shark'] as const) for (const [name, inp] of Object.entries(inputs)) {
    const r = RIDES.find((x) => x.id === id)!; let stayed = 0, rides = 0;
    for (const map of MAP_ORDER) for (let k = 0; k < 4; k++) { const s = new Sim(rideOptions(course({ map, mode: 'last', seed: 7000 + k * 13 }), { ride: r.stats, cls: r.cls, bonus: r.bonus, boat: BOATS[k].base as never })); let fell = false; for (let n = 0; n < HZ * 360 && !fell; n++) { s.step(inp); fell = s.events.some((e) => e.t === 'fall'); s.events.length = 0; s.fresh.length = 0; } rides++; if (!fell) stayed++; }
    assert.ok(stayed <= rides * 0.15, `${id}, ${name}: ${stayed} of ${rides} still ride after six minutes`);
  }
});
