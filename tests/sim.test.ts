import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT, noInput, type AirTrick, type Input, type SimEvent } from '../src/sim/rider.ts';
import { Scorer, trickName, trickPoints } from '../src/sim/score.ts';
import { World, pathExists } from '../src/sim/world.ts';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { makeWaves, sampleWaves } from '../src/sim/waves.ts';
import { wakeHeight, laneFactor, wakeWall } from '../src/sim/wake.ts';
import { TRICK_BOOK, SIGNATURES, type Action } from '../src/data/tricks.ts';
import { Bot, SKILLS } from '../src/sim/bot.ts';
import { planEvents } from '../src/data/events.ts';
import { RIDE1, BOAT1, RIDE10, BOAT10 } from '../tools/bots/harness.ts';

const mk = (o: object = {}) => new Sim({ map: MAPS.pine, seed: 5, ride: RIDE1, boat: BOAT1, cls: 'board', hazards: false, ...o });
const air = (o: Partial<AirTrick> = {}): AirTrick => ({ spin: 0, flip: 0, grabs: [], passes: 0, sig: null, air: 1, height: 2, switched: false, grade: 'clean', wakeToWake: false, fromRail: false, fromRamp: false, spot: '', dist: 10, ...o });

test('trick names combine stance, spin, flip and grab', () => {
  assert.equal(trickName(air({ spin: 540, switched: true, grabs: [{ id: 'indy', t: 0.5 }] })), 'Switch Frontside 540 Indy');
  assert.equal(trickName(air({ spin: -540, switched: true, grabs: [{ id: 'indy', t: 0.5 }] })), 'Switch Backside 540 Indy');
  assert.equal(trickName(air({ spin: -180 })), 'Frontside 180');
  assert.equal(trickName(air({ flip: -1 })), 'Back Flip');
  assert.equal(trickName(air({ flip: -2, spin: 720 })), 'Double Cork 720');
  assert.equal(trickName(air({ air: 0.4 })), '');
});
test('the score boost doubles everything once: tricks, near misses, and a combo banked while it runs', () => {
  const run = (boosted: (step: number) => boolean) => { const sim = mk(), sc = new Scorer(); sim.speed = 14; const at = (k: number, f: () => void) => { sim.power = boosted(k) ? 'boost' : null; f(); };
    at(0, () => sc.handle({ t: 'near', skin: 'log', gap: 0.3 }, sim)); at(1, () => sc.handle({ t: 'land', trick: air({ spin: 360 }) }, sim)); at(2, () => sc.handle({ t: 'near', skin: 'log', gap: 0.3 }, sim)); at(3, () => sc.handle({ t: 'land', trick: air({ spin: 360 }) }, sim));
    const worth = sc.worth; at(4, () => { for (let i = 0; i < 400; i++) sc.tick(sim, DT); }); return { sc, worth, score: sc.s.score }; };
  const plain = run(() => false), all = run(() => true), late = run((k) => k === 4), mid = run((k) => k === 1);
  assert.equal(all.score, plain.score * 2); assert.equal(all.worth, plain.worth * 2);
  assert.equal(late.score, (plain.score - 40) * 2 + 40, 'landed before, banked in time: doubled once');
  assert.ok(mid.score > plain.score && mid.score < all.score, 'only what was landed in time');
  for (const r of [all, late, mid]) { assert.equal(r.sc.s.maxMult, plain.sc.s.maxMult, 'combo steps stay'); assert.equal(r.sc.s.tricks, 2); assert.equal(r.sc.s.kinds, 1); }
  const [a, b] = all.sc.done, [c, d] = plain.sc.done; assert.equal(a.pts, c.pts * 2); assert.equal(b.pts, d.pts * 2); assert.ok(d.pts < c.pts, 'repeats are still cut');
  const sim = mk(), sc = new Scorer(); sim.speed = 14; sim.power = 'boost'; sc.handle({ t: 'land', trick: air({ spin: 360 }) }, sim); sc.handle({ t: 'fall', why: 'landing', skin: '' }, sim); assert.equal(sc.s.score, 0, 'a fall still loses the combo');
  const jump = (p: 'boost' | null) => { const q = mk(); q.power = p; q.powerT = 99; const i = noInput(); let v = 0; for (let n = 0; n < 240 && !v; n++) { i.jump = n > 60 && n < 110; q.step(i); for (const e of q.events) if (e.t === 'pop') v = e.v; q.events.length = 0; } return v; }; assert.ok(jump(null) > 0); assert.equal(jump('boost'), jump(null), 'jumps stay the same');
});
test('bigger spins always pay more, repeats pay 100/75/50/25', () => {
  let last = 0; for (let d = 180; d <= 1440; d += 180) { const p = trickPoints(air({ spin: d })); assert.ok(p > last); last = p; }
  const sim = mk(), sc = new Scorer(); sim.speed = 10; const got: number[] = [];
  for (let i = 0; i < 5; i++) { sc.handle({ t: 'land', trick: air({ spin: 360 }) }, sim); got.push(sc.lastPts); }
  assert.deepEqual(got.map((v) => Math.round((v / got[0]) * 100)), [100, 75, 50, 25, 25]);
});
test('combo multiplies, banks after clean riding, and is lost in a fall', () => {
  const sim = mk(), sc = new Scorer(); sim.speed = 10;
  sc.handle({ t: 'land', trick: air({ spin: 180 }) }, sim); sc.handle({ t: 'land', trick: air({ flip: 1 }) }, sim);
  assert.equal(sc.mult, 2); const worth = sc.combo * 2;
  for (let i = 0; i < 1.4 * 120; i++) sc.tick(sim, DT); assert.equal(sc.s.score, 0);
  for (let i = 0; i < 0.2 * 120; i++) sc.tick(sim, DT); assert.equal(sc.s.score, worth);
  sc.handle({ t: 'land', trick: air({ spin: 180 }) }, sim); sc.handle({ t: 'fall', why: 'solid', skin: 'log' }, sim); sc.finish(); assert.equal(sc.s.score, worth);
});
test('every map always leaves a survivable path, checked by a separate search', () => {
  for (const id of MAP_ORDER) for (let seed = 1; seed <= 12; seed++) {
    const w = new World(MAPS[id], seed); const all = w.ensure(6000, 420);
    assert.ok(pathExists(all, 0, 6000), `${id} seed ${seed}`);
    for (const f of all) if (f.kind === 'solid') { assert.ok(f.d >= 150, 'no hazards in the first 10 seconds'); if (!f.rate) assert.ok(Math.abs(f.u) - f.r > 2, 'boat line stays clear'); else assert.ok(Math.abs(World.offsetAt(f, f.d)) - f.r > 1.2, `mover clears the boat ${f.skin} ${World.offsetAt(f, f.d)}`); }
  }
});
test('same seed and same keys give exactly the same run', () => {
  const run = () => { const s = mk({ hazards: true }); const i = noInput(); for (let n = 0; n < 4000; n++) { i.right = n % 700 < 300; i.left = !i.right; i.jump = n % 300 > 200 && n % 300 < 250; s.step(i); } return [s.x, s.y, s.d, s.yaw]; };
  assert.deepEqual(run(), run());
});
test('waves never fold over, even in the storm', () => {
  for (const id of MAP_ORDER) { const ws = makeWaves(MAPS[id].sea, 3); let q = 0; for (const w of ws) q += w.q * w.a * w.k * 1.25; assert.ok(q < 1.05, id); }
  const ws = makeWaves(MAPS.storm.sea, 3); let prev = sampleWaves(ws, 0, 0, 4, 1, 1).y; for (let d = 0.1; d < 200; d += 0.1) { const y = sampleWaves(ws, 0, d, 4, 1, 1).y; assert.ok(Math.abs(y - prev) < 0.25); prev = y; }
});
test('the lane behind the boat is calm and the wake is a smooth V', () => {
  assert.ok(laneFactor(0, 18) > 0.95); assert.ok(laneFactor(12, 18) < 0.01); assert.ok(wakeWall(30) > wakeWall(10));
  const top = wakeHeight(wakeWall(18), 18, 1); assert.ok(top > 0.65 && top > wakeHeight(0, 18, 1) + 0.5);
});
test('steering responds on the very first step', () => { const s = mk(), i = noInput(); for (let n = 0; n < 200; n++) s.step(i); const u = s.vu; i.right = true; s.step(i); assert.ok(s.edge >= 0.3); assert.ok(s.vu > u + 0.03); });

test('the sea monster is fair: it waits for free water, always leaves a way through, and ends', () => {
  for (const id of MAP_ORDER) for (let seed = 1; seed <= 4; seed++) {
    const s = mk({ map: MAPS[id], hazards: true, seed }), bot = new Bot(SKILLS.strong, seed); let laid = false, ended = false, t0 = 0, t1 = 0;
    for (let n = 0; n < 120 * 150 && !ended; n++) {
      const near = n === 3000 ? s.world.features.filter((f) => f.d > s.bd - 40 && f.d < s.bd + 60) : []; if (n === 3000) s.summon(); s.step(bot.step(s)); for (const f of near) assert.ok(s.world.features.includes(f), 'water close to the rider is left alone'); s.fresh.length = 0; const m = s.monster;
      if (m && m.phase === 'tease' && !laid) { laid = true; assert.ok(m.parts.length >= 5); assert.ok(!s.world.features.some((f) => f.kind === 'show' && f.d > m.from - 100 && f.d < m.to + 60)); assert.ok(pathExists(s.world.features, s.bd - 10, m.to + 40), `${id} ${seed}`); let last = -1e9; for (const f of s.world.features) { assert.ok(f.d >= last, 'features stay sorted'); last = f.d; } }
      for (const e of s.events) { if (e.t === 'fall') s.respawn(); if (e.t === 'monster' && e.phase === 'chase') t0 = s.t; if (e.t === 'monster' && e.phase === 'end') { ended = true; t1 = s.t; } } s.events.length = 0;
    }
    assert.ok(laid && ended, `${id} ${seed} finished`); assert.ok(t1 - t0 > 10 && t1 - t0 < 70, `lasts ${t1 - t0}`);
  }
});
test('the monster shuffles its pieces but keeps the rules', () => {
  const orders = new Set<string>(); for (let seed = 1; seed <= 60; seed++) {
    const s = mk({ map: MAPS.pine, hazards: true, seed }), bot = new Bot(SKILLS.strong, seed); s.summon(seed * 977, 400, (seed % 10) / 10); for (let n = 0; n < 120 * 90 && s.monster!.phase === 'waiting'; n++) { s.step(bot.step(s)); if (s.mode === 'fall') s.respawn(); s.events.length = s.fresh.length = 0; }
    const m = s.monster!; assert.ok(m.from >= 530 || m.phase === 'waiting'); if (m.phase === 'waiting') continue; assert.ok(pathExists(s.world.features, s.bd - 10, m.to + 40), `way through ${seed}`);
    const k = m.parts.map((f) => f.kind[2]).join(''); orders.add(k); assert.ok(!/ll/.test(k) && k[0] !== 'l' && k.at(-1) !== 'l', k); for (let i = 1; i < m.parts.length; i++) assert.ok(m.parts[i].d - m.parts[i - 1].d > 30);
  }
  assert.ok(orders.size > 30, `${orders.size} different orders`);
});
test('rare events: about one per four runs, any time from start to very late, seeded, never the same twice in a row', () => {
  const runs = [120, 300, 420, 650, 900, 1250, 1600, 2000, 2400, 2900, 3600, 5200, 7600]; // metres people ride, from 168 bot runs of every skill on every map (mean 2224)
  for (const [map, hour, w] of [['pine', 22, 'clear'], ['neon', 21.5, 'clear'], ['storm', 14, 'storm'], ['coral', 11, 'clear'], ['redrock', 12, 'clear']] as const) {
    let met = 0, total = 0, early = 0, late = 0, two = 0; const N = 4000; for (let s = 1; s <= N; s++) {
      const p = planEvents(map, hour, w, s, 'meteors'); assert.deepEqual(p, planEvents(map, hour, w, s, 'meteors')); let was: string = 'meteors', end = 0; const len = runs[s % runs.length];
      for (const e of p) { assert.ok(e.event.maps.includes(map) && e.at >= end); if (map !== 'redrock') assert.notEqual(e.event.id, was); was = e.event.id; end = e.at + 400; }
      const n = p.filter((e) => e.at < len - 60).length; total += n; if (n) met++; if (p[0]?.at < 600) early++; if (p[0]?.at > 6000) late++; if (p.filter((e) => e.at < 9000).length > 1) two++;
    }
    assert.ok(total / N > 0.18 && total / N < 0.32, `${map} ${total / N} meetings per run`); assert.ok(early / N > 0.015 && late / N > 0.3 && two / N > 0.15, `${map} early ${early / N} late ${late / N} two ${two / N}`); void met;
  }
});

// ---- Trick Book: every listed trick must be possible with exactly the keys shown.
const key: Record<string, keyof Input> = { left: 'left', right: 'right', fwd: 'fwd', back: 'back', jump: 'jump', gUp: 'gUp', gDown: 'gDown', gLeft: 'gLeft', gRight: 'gRight', alt: 'alt', sig: 'sig' };
export function perform(id: string): boolean {
  const t = TRICK_BOOK.find((b) => b.id === id)!; const m = t.match;
  for (let seed = 1; seed <= 6; seed++) {
    const s = mk({ ride: RIDE10, boat: BOAT10, seed });
    const i = noInput(); let side = 1, ok = false, passes = 0, railId = -1;
    const ev = (e: SimEvent) => {
      if (e.t === 'land') { const a = e.trick; const good = a.grade !== 'sketchy';
        if (m.spin && !m.flip && !t.id.startsWith('cork') && good && a.spin === m.spin && !a.flip) ok = true;
        if (m.flip && good && a.flip === m.flip && (m.spin ? Math.abs(a.spin) === m.spin : a.spin === 0)) ok = true;
        if (m.grab && good && a.grabs.some((g) => g.id === m.grab)) ok = true;
        if (m.pass && good && a.passes === m.pass) ok = true;
        if (m.sig && good && a.sig?.id === m.sig) ok = true;
        if (m.railspin && good && a.fromRail && Math.abs(a.spin) >= 180) ok = true; }
      if (e.t === 'surface' && e.id === m.surface) ok = true;
      if (e.t === 'railoff' && m.rail && !e.fell && e.time > 0.2) ok = true;
    };
    for (let n = 0; n < 120 * 90 && !ok; n++) {
      for (const k of Object.keys(i) as (keyof Input)[]) i[k] = false;
      const acts = t.keys.flat(); s.flow = 1;
      if (m.surface) { if (n % 200 > 60) i[key[acts[0]]] = true; }
      else if (m.rail || m.railspin) {
        const f = s.world.features.find((q) => q.kind === 'rail' && q.d > s.d + (q.id === railId ? -40 : 14));
        if (s.mode === 'rail') { const lead = s.railB + s.railBV * 0.15; i.left = lead > 0.1; i.right = lead < -0.1; if (m.railspin) i.jump = s.railT > 0.1 && s.railT < 0.7; }
        else if (s.mode === 'air') { if (m.railspin && s.airRail) i.left = Math.abs(s.yaw) < 2.2; }
        else if (f) { railId = f.id; const du = f.u - s.u; i.right = du > 0.3; i.left = du < -0.3; const tt = (f.d - f.len / 2 - s.speed * 0.2 - s.d) / s.speed; i.jump = tt < 0.1 && tt > 0.02; }
      } else if (s.mode === 'air') {
        const air: Action[] = t.keys.slice(1).flat(); const sp = m.spin ? Math.abs(m.spin) * Math.PI / 180 : m.pass ? Math.PI * 2 : 0;
        for (const a of air) {
          if (a === 'sig') { i.sig = s.airT > 0.05; continue; }
          if (m.sig) { i[key[a]] = !s.sig; continue; }
          if (a === 'alt') { if (passes < (m.pass ?? 0) && Math.abs(s.yaw) > 1 + passes * 3.2) { i.alt = !s.wasAlt; if (i.alt) passes++; } continue; }
          if (a === 'left' || a === 'right') { i[a] = sp - Math.abs(s.yaw) > 1.9; continue; }
          if (a === 'fwd' || a === 'back') { i[a] = Math.abs(m.flip!) * Math.PI * 2 - Math.abs(s.flip) > 3.4; continue; }
          i[key[a]] = s.airT > 0.1 && s.timeToLand() > 0.25;
        }
      } else if (s.mode === 'water') {
        passes = 0; const wall = wakeWall(s.r);
        if (s.wobble) { i.left = s.wobbleDir > 0; i.right = !i.left; }
        else if (s.u * side < 9.5 && s.lastAirSince > 0 && s.vu * side >= -1) i[side > 0 ? 'right' : 'left'] = true;
        else { i[side > 0 ? 'left' : 'right'] = true; const tt = (Math.abs(s.u) - wall) / Math.max(1, Math.abs(s.vu)); i.jump = tt < 0.5 && tt > 0.02; if (s.u * side < 0) side = -side; }
      }
      s.step(i); for (const e of s.events) { ev(e); if (e.t === 'fall') s.respawn(); if (e.t === 'land') side = s.u >= 0 ? 1 : -1; } s.events.length = 0;
    }
    if (ok) return true;
  }
  return false;
}
test('the Trick Book lists every grab, signature and spin, with unique ids', () => {
  assert.equal(new Set(TRICK_BOOK.map((t) => t.id)).size, TRICK_BOOK.length);
  for (const s of SIGNATURES) assert.ok(TRICK_BOOK.some((t) => t.id === s.id)); assert.ok(SIGNATURES.length >= 8);
});
for (const t of TRICK_BOOK) test(`can do "${t.name}" with the keys shown`, () => assert.ok(perform(t.id), t.name));

test('a free hit also saves from a knock that would throw him, and only once; a rough landing does not use it up', () => {
  const ride = (shield: boolean, by: string) => {
    const s = mk(), a = s as unknown as { wobble: number; wobbleBy: string; wobbleDir: number }, i = noInput(), seen: string[] = [];
    for (let k = 0; k < 120; k++) s.step(i);
    s.shield = shield; a.wobble = 0.9; a.wobbleBy = by; a.wobbleDir = 1; i.right = true;
    for (let k = 0; k < 90 && s.mode !== 'fall'; k++) { s.events.length = 0; s.step(i); for (const e of s.events) seen.push(e.t); }
    return { fell: s.mode === 'fall', used: seen.filter((t) => t === 'shield').length, left: s.shield };
  };
  assert.deepEqual(ride(true, 'pine'), { fell: false, used: 1, left: false });
  assert.equal(ride(false, 'pine').fell, true);
  assert.deepEqual(ride(true, ''), { fell: true, used: 0, left: true });
});
test('slipping off a rail is no trick: the half turn of the key that tipped him pays nothing', () => {
  let slips = 0;
  for (let seed = 1; seed < 40 && slips < 3; seed++) {
    const s = mk({ seed }), i = noInput(), a = s as unknown as { mountRail(f: unknown): void; rail: unknown }; for (let k = 0; k < 60; k++) s.step(i);
    for (let k = 0; k < 9000 && s.mode !== 'rail'; k++) { const f = s.world.features.find((x) => x.kind === 'rail' && x.d - x.len / 2 > s.d - 1); s.step(i); s.events.length = 0; s.fresh.length = 0; if (f && Math.abs(f.d - f.len / 2 - s.d) < 1) { s.u = f.u; a.mountRail(f); } }
    if (s.mode !== 'rail') continue; i.left = true; let off = false, paid = -1;
    for (let k = 0; k < 600 && paid < 0; k++) { s.step(i); for (const e of s.events) { if (e.t === 'railoff') off = e.fell; if (e.t === 'land' && off) paid = e.trick.spin; if (e.t === 'fall') paid = 999; } s.events.length = 0; s.fresh.length = 0; }
    if (off && paid !== 999) { slips++; assert.equal(paid, 0, `seed ${seed}`); }
  }
  assert.ok(slips > 0);
});
