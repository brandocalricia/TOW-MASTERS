// Lessons keep their word: on every ride, doing exactly what the "Try it" card says gives the trick on the card. And the tutorial can be done, and skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DemoBot, matches } from '../src/game/demo.ts';
import { Course, catchFall, LESSON_HOUR, lessonRun, lessonSteps, nextTrick, spinHold, steady, trickCard, trickGear, tutorialGear, type Card } from '../src/game/lesson.ts';
import { DT, Sim, noInput, type Input } from '../src/sim/rider.ts';
import { Tutorial } from '../src/ui/tutorial.ts';
import { Scorer } from '../src/sim/score.ts';
import { RIDES, RIDE_WORD, type RideId } from '../src/data/gear.ts';
import { TRICK_BOOK, type BookTrick } from '../src/data/tricks.ts';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { taught } from '../src/game/facts.ts';
import { mulberry32 } from '../src/core/rng.ts';

type K = keyof Input;
interface Do { key: K; from: number; to: number }
/** Reads the card like a player: which keys, from when to when after take-off. */
function read(steps: string[]): { air: Do[]; rail: number } {
  const text = steps.join(' '), air: Do[] = []; let m: RegExpMatchArray | null, rail = 0;
  if ((m = text.match(/Let go ([\d.]+) seconds before it starts/))) rail = +m[1];
  if ((m = text.match(/In the air hold \{(\w+)\}(?: and \{(\w+)\})? for ([\d.]+) seconds/))) for (const k of [m[1], m[2]]) if (k) air.push({ key: k as K, from: 0.03, to: 0.03 + +m[3] });
  if ((m = text.match(/Let go of \{(\w+)\} after ([\d.]+) seconds, of \{(\w+)\} after ([\d.]+) seconds/))) air.push({ key: m[1] as K, from: 0.03, to: 0.03 + +m[2] }, { key: m[3] as K, from: 0.03, to: 0.03 + +m[4] });
  if ((m = text.match(/tap \{alt\} (once|twice)/))) { air.push({ key: 'alt', from: 0.2, to: 0.28 }); if (m[1] === 'twice') air.push({ key: 'alt', from: 0.6, to: 0.68 }); }
  if ((m = text.match(/In the air press \{sig\}(?: and \{(\w+)\})?/))) { air.push({ key: 'sig', from: 0.12, to: 0.4 }); if (m[1]) air.push({ key: m[1] as K, from: 0.12, to: 0.45 }); }
  return { air, rail };
}
const gear = (id: RideId, seed: number) => ({ ...lessonRun({ map: 'pine', seed, ...trickGear(id) } as never, 'clear') });
function follow(t: BookTrick, id: RideId, want: number): string[] {
  const got: string[] = [], m = t.match;
  for (let seed = 1; got.length < want && seed < 9; seed++) {
    const s = new Sim({ ...gear(id, seed), map: MAPS.pine }), steps = lessonSteps(t, s.tun), plan = read(steps), water = new DemoBot('fs180'), bal = new DemoBot('rail'), c = new Course(), i = noInput(); let jump = -1, hop = -1, press = 0;
    for (let n = 0; n < 70 / DT && got.length < want; n++) {
      steady(s, !!m.sig); if (t.group === 'Rails') { c.bring('rail', s); c.guide(s, DT); } for (const k in i) i[k as K] = false;
      if (m.surface) { const x = steps[0].match(/hold \{(\w+)\} for ([\d.]+)/)!; press += DT; if (press > 1 && press < 1 + +x[2]) i[x[1] as K] = true; if (press > 2.5) press = 0; }
      else if (t.group === 'Rails') {
        const f = c.mine.find((x) => x.kind === 'rail'), r = bal.step(s);
        if (s.mode === 'rail') { i.left = r.left; i.right = r.right; if (m.railspin && s.railT > 0.3) { i.left = i.right = false; i.jump = s.railT < 0.6; } }
        else if (s.mode === 'air' && s.airRail) { for (const d of plan.air) if (s.airT >= d.from && s.airT < d.to) i[d.key] = true; }
        else if (s.mode === 'water' && f) { const tt = (f.d - f.len / 2 - s.d) / s.speed, du = f.u - s.u - s.vu * 0.3; if (s.wobble) { i.left = s.wobbleDir > 0; i.right = !i.left; } else { i.right = du > 0.25; i.left = du < -0.25; } i.jump = tt < 1.2 && tt > (plan.rail || 0.5); }
      } else if (s.mode === 'air') { for (const d of plan.air) if (s.airT >= d.from && s.airT < d.to) i[d.key] = true; } else Object.assign(i, water.step(s));
      s.step(i); void jump; void hop;
      for (const e of s.events) {
        if (e.t === 'surface') got.push(matches(t, e) ? 'ok' : e.id); if (e.t === 'railoff' && m.rail) got.push(matches(t, e) ? 'ok' : `rail ${e.time.toFixed(2)} ${e.fell}`);
        if (e.t === 'land' && !m.rail && (!m.railspin || e.trick.fromRail)) { const a = e.trick, turn = m.pass ? m.pass * 360 : Math.abs(m.spin ?? 0), need = Math.max(turn / (s.tun.spinRate * 57.3), (Math.abs(m.flip ?? 0) * 360) / (s.tun.flipRate * 57.3), m.sig ? 0 : 0.5) + 0.3; if (a.air >= need || matches(t, e)) got.push(matches(t, e) ? 'ok' : `${a.grade} spin ${a.spin} flip ${a.flip} passes ${a.passes} sig ${a.sig?.id} air ${a.air.toFixed(2)}`); }
        if (e.t === 'fall' && !m.railspin && !m.rail && e.why !== 'wobble') got.push('fell: ' + e.why);
      }
      s.events.length = 0; s.fresh.length = 0;
    }
  }
  return got;
}
for (const r of RIDES) test(`the Try it card keeps its word on: ${r.name}`, () => { const bad: string[] = []; for (const t of TRICK_BOOK) { const g = follow(t, r.id, 2); if (g.length < 2 || g.some((x) => x !== 'ok')) bad.push(`${t.name}: ${g.join(', ') || 'no jump was long enough'}`); } assert.deepEqual(bad, []); });

test('a lesson is held by day in clear weather, whatever map and hour were picked', () => { for (const map of MAP_ORDER) { const o = lessonRun({ map, seed: 1, hour: 23 } as never, 'x'); assert.equal(o.hour, LESSON_HOUR); assert.equal(MAPS[o.map].weather[0], 'clear'); assert.equal(o.hazards, false); } });
test('the card names the Flow rule for signature tricks only, and Enter leads through the whole book', () => {
  const T = new Sim({ ...gear('proboard', 1), map: MAPS.pine }).tun; for (const t of TRICK_BOOK) assert.equal(!!trickCard(t, T).note, t.group === 'Signature'); let id = TRICK_BOOK[0].id; const seen = new Set<string>(); for (let i = 0; i < TRICK_BOOK.length; i++) { seen.add(id); id = nextTrick(id).id; } assert.equal(seen.size, TRICK_BOOK.length); assert.equal(id, TRICK_BOOK[0].id);
  assert.ok(lessonSteps(TRICK_BOOK[0], T, 0.5).join().includes('0.5'), 'a slower game asks for a longer hold'); for (const r of RIDES) assert.ok(RIDE_WORD[r.id]);
});
test('an arrow that chose the signature trick and stays down spoils nothing; a late grab says why', () => {
  const run = (arrow: boolean, sig: boolean) => { const s = new Sim({ ...gear('proboard', 3), map: MAPS.pine }), b = new DemoBot('fs180'), sc = new Scorer(), i = noInput(); for (let n = 0; n < 60 / DT; n++) { if (sig && s.mode === 'water') s.flow = 1; Object.assign(i, s.mode === 'air' ? noInput() : b.step(s)); if (s.mode === 'air') { i.sig = sig && s.airT > 0.1 && s.airT < 0.3; i.gUp = arrow && s.airT > 0.1; } s.step(i); for (const e of s.events) if (e.t === 'land') { sc.handle(e, s); return { grade: e.trick.grade, sig: e.trick.sig?.id, why: sc.lastWhy }; } s.events.length = 0; } return null; };
  const a = run(true, true)!; assert.equal(a.sig, 'moonwalk'); assert.notEqual(a.grade, 'sketchy'); const g = run(true, false)!; if (g.grade === 'sketchy') assert.equal(g.why, 'Let go of the arrow before you land');
});

/** A calm beginner: does what the card says, a moment late, and nothing clever. */
function tutorial(skipAll: boolean, seed: number) {
  const s = new Sim({ ...lessonRun({ map: 'pine', seed } as never, 'clear'), ...tutorialGear('woodskis'), map: MAPS.pine }), sc = new Scorer(), w = new DemoBot('fs180'), bal = new DemoBot('rail'), i = noInput(); let card: Card | null = null, over = false; const log: string[] = [], cards: Card[] = [];
  const t = new Tutorial((c) => { card = c; if (c) cards.push(c); }); t.mult = () => sc.mult; t.done = () => { over = true; }; t.start(s); let at = 0, title = '', since = 0, side = 1; const wrong: string[] = [];
  while (!over && s.t < 400) {
    for (const k in i) i[k as K] = false; const st = t.step?.title ?? ''; if (st !== title) { log.push(`${st} ${s.t.toFixed(0)}`); title = st; at = s.t; } since = s.t - at; if (skipAll && since > 0.5) { t.skip(); continue; }
    const f = t.mine.find((x) => x.kind === 'rail');
    if (st === 'Ride a rail' && f && card) { const said = (card as Card).note ?? '', du = f.u - s.u, to = f.d - f.len / 2 - s.d; if (/right/.test(said) && du < -0.2) wrong.push(said); if (/left/.test(said) && du > 0.2) wrong.push(said); if (said.includes(' m') && to > 90) wrong.push(`too far ${to.toFixed(0)}`); }
    if (since > 1.5 && s.mode === 'water') {
      if (s.wobble) { i.left = s.wobbleDir > 0; i.right = !i.left; }
      else if (st === 'Steer') { i.left = !(t.mem & 1); i.right = !i.left; }
      else if (st === 'Dodge') { const q = t.mine.find((x) => x.d > s.d - 1 && x.d < s.d + 40); if (q) { const want = q.u + (s.u >= q.u ? 2.6 : -2.6), du = want - s.u; i.right = du > 0.3; i.left = du < -0.3; } }
      else if (st === 'Ride a rail' && f) { const tt = (f.d - f.len / 2 - s.d) / s.speed, du = f.u - s.u - s.vu * 0.3; i.right = du > 0.25; i.left = du < -0.25; i.jump = tt < 1.2 && tt > 0.5; }
      else { Object.assign(i, w.step(s)); if (st === 'Combo' && s.lastAirSince < 1.2) { Object.assign(i, noInput()); i.gDown = s.lastAirSince > 0.2 && s.lastAirSince < 0.9; } }
    } else if (s.mode === 'air') { const sec = +((card as Card | null)?.steps[0].match(/for ([\d.]+) seconds/)?.[1] ?? 0), on = (a: number, b: number) => s.airT >= a && s.airT < b; if (st === 'Grab') i.gRight = on(0.15, 0.6); if (st === 'Combo') i.left = on(0.05, 0.05 + spinHold(180, s.tun)); if (st === 'Spin') i.left = on(0.05, 0.05 + sec); if (st === 'Flip') i.fwd = on(0.05, 0.05 + sec); if (st === 'Signature trick') i.sig = on(0.15, 0.35); }
    else if (s.mode === 'rail') { const r = bal.step(s); i.left = r.left; i.right = r.right; }
    s.step(i); for (const e of s.events) { sc.handle(e, s); t.event(e, s); } s.events.length = 0; s.fresh.length = 0; sc.tick(s, DT); if (!over) t.tick(s, DT); void side;
  }
  return { over, sec: s.t, log, wrong, cards };
}
test('the tutorial can be done by doing what the cards say, in under three minutes, and the rail hint is always true', () => { for (const seed of [1, 2, 3, 4]) { const r = tutorial(false, seed); assert.ok(r.over, 'stuck at ' + r.log.at(-1)); assert.ok(r.sec < 180, `${r.sec.toFixed(0)} s: ${r.log.join(', ')}`); assert.deepEqual([...new Set(r.wrong)], [], `seed ${seed}`); } });
test('every step can be skipped with the key on the card, also Flow, the flip and the signature trick', () => { const r = tutorial(true, 1); assert.ok(r.over); assert.ok(r.sec < 15); assert.ok(r.cards.every((c) => c.foot.enter)); for (const t of ['Flow', 'Flip', 'Signature trick']) assert.ok(r.cards.some((c) => c.title === t)); });
test('nobody told to look for a rail waits long: one is always near', () => { const s = new Sim({ ...gear('woodskis', 2), map: MAPS.pine }), c = new Course(), i = noInput(); let gap = 0, worst = 0; for (let n = 0; n < 90 / DT; n++) { c.bring('rail', s); s.step(i); s.events.length = 0; s.fresh.length = 0; const f = c.mine.find((x) => x.kind === 'rail'); gap = f && f.d + f.len / 2 > s.d && f.d - f.len / 2 - s.d < 70 ? 0 : gap + DT; if (s.t > 4) worst = Math.max(worst, gap); } assert.ok(worst < 2, `${worst.toFixed(1)} s without a rail`); assert.ok(c.passed >= 2); });
test('a clumsy player gets onto the lesson rail: nine of ten within two rails', () => {
  let two = 0; const N = 60, rides = ['woodskis', 'proboard', 'kneeboard', 'hydrofoil', 'couch'] as const;
  for (let seed = 1; seed <= N; seed++) {
    const R = mulberry32(seed), s = new Sim({ ...lessonRun({ map: 'pine', seed } as never, 'clear'), ...tutorialGear(rides[seed % 5]), map: MAPS.pine }), c = new Course(), i = noInput(); let look = 0, key = 0, until = 0, rel = 0, got = false;
    for (let k = 0; k < 40 / DT && !got && c.passed < 2; k++) {
      steady(s, false); c.bring('rail', s); c.guide(s, DT); const f = c.mine.find((x) => x.kind === 'rail'), to = f ? f.d - f.len / 2 - s.d : 99, sec = to / s.speed;
      // sees things a quarter to 0.7 s late, steers in short taps, lets go of the jump anywhere from 0.2 to 1 s before the rail
      if (f && s.t > look && s.mode === 'water') { const e = f.u - s.u; look = s.t + 0.25 + R() * 0.45; key = 0; if (to > 0 && Math.abs(e) > 0.5) { key = Math.sign(e); until = s.t + Math.min(0.7, 0.12 + Math.abs(e) * 0.11); } rel ||= 0.2 + R() * 0.8; }
      if (s.t > until) key = 0; if (s.mode === 'rail') key = s.railB > 0.25 ? -1 : s.railB < -0.25 ? 1 : 0; i.left = key < 0; i.right = key > 0; i.jump = s.mode === 'water' && sec < 1.6 && sec > rel; if (sec < -0.5) rel = 0;
      s.step(i); for (const e of s.events) if (e.t === 'railoff' && !e.fell && e.time > 0.25) got = true; s.events.length = 0; s.fresh.length = 0;
    }
    if (got) two++;
  }
  assert.ok(two >= N * 0.9, `${two} of ${N}`);
});
test('in the tutorial a shaky landing never tips a beginner over, even with the wrong key held', () => {
  for (const steer of [0, 1, -1]) { const s = new Sim({ ...gear('woodskis', 3), map: MAPS.pine }), i = noInput(); s.invuln = 99; for (let n = 0; n < 120; n++) s.step(i); s.wobble = 0.42; s.wobbleDir = 1; s.wobbleT = 0; if (steer > 0) i.right = true; if (steer < 0) i.left = true;
    for (let n = 0; n < 360; n++) { catchFall(s, DT); s.step(i); assert.notEqual(s.mode, 'fall'); } assert.equal(s.wobble, 0); }
});
test('after a brush with something, steering away from it saves the rider', () => {
  for (const side of [1, -1]) { const s = new Sim({ ...gear('proboard', 3), map: MAPS.pine }), i = noInput(); for (let n = 0; n < 120; n++) s.step(i); (s as unknown as { knock(k: string, v: number, side: number): void }).knock('lograil', 3, side); assert.ok(s.wobble > 0); i.right = side > 0; i.left = side < 0; for (let n = 0; n < 120; n++) s.step(i); assert.equal(s.mode, 'water'); assert.equal(s.wobble, 0); }
});
test('the same keys count in a lesson whichever way round he stands', () => {
  const t = (name: string, switched: boolean) => ({ name, air: { spin: 540, flip: 0, grabs: [], passes: 0, sig: null, switched } }) as never;
  assert.ok(taught(t('Frontside 540', false), 'fs540')); assert.ok(taught(t('Switch Backside 540', true), 'fs540')); assert.ok(!taught(t('Backside 540', false), 'fs540'));
});
