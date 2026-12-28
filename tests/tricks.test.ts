// A player with human hands follows the Trick Book through the real keyboard class: every key up to 0.12 s early or late, in either order, seen by the game at 60 pictures a second.
// Whenever the jump is long enough, the trick that was meant is the trick that counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keys, DEFAULT_KEYS } from '../src/game/input.ts';
import { DEMO_GEAR, DemoBot, demoOptions, matches } from '../src/game/demo.ts';
import { DT, Sim, noInput, type Input } from '../src/sim/rider.ts';
import { TRICK_BOOK, type Action, type BookTrick } from '../src/data/tricks.ts';
import { MAPS } from '../src/data/maps.ts';
import { mulberry32 } from '../src/core/rng.ts';

const on: Record<string, (e: unknown) => void> = {}; (globalThis as any).addEventListener = (k: string, f: (e: unknown) => void) => { on[k] = f; };
const ERR = 0.12, ev = (code: string) => ({ code, target: null, repeat: false, preventDefault() {} });
/** One player and one keyboard; `at` keeps what the hands have been told to do. */
class Hands {
  input: Input = noInput(); keys = new Keys(this.input); private press = on.keydown; private lift = on.keyup; private plan: { t: number; a: Action; down: boolean }[] = []; private held = new Set<Action>();
  key(a: Action, down: boolean, t: number) { this.plan.push({ t, a, down }); }
  set(a: Action, down: boolean) { if (down === this.held.has(a)) return; if (down) { this.held.add(a); this.press(ev(DEFAULT_KEYS[a])); } else { this.held.delete(a); this.lift(ev(DEFAULT_KEYS[a])); } }
  run(t: number) { this.plan.sort((x, y) => x.t - y.t); while (this.plan.length && this.plan[0].t <= t) { const p = this.plan.shift()!; this.set(p.a, p.down); } }
  /** Lets go of whatever is still down from the water, a little late like a person; returns when the last one is up. */
  release(t: number, late: () => number): number { this.plan = this.plan.filter((p) => !p.down); let last = t; for (const a of this.held) { let q = this.plan.find((p) => p.a === a); if (!q) this.plan.push((q = { t: t + Math.max(0, late()), a, down: false })); last = Math.max(last, q.t); } return last; }
  down() { return [...this.held]; }
  drop() { this.plan.length = 0; for (const a of [...this.held]) this.set(a, false); }
}
interface Try { long: boolean; ok: boolean; got: string }
/** The same ride again and again; each jump is one try. */
export function tries(t: BookTrick, want = 50, gear: Partial<ReturnType<typeof demoOptions>> = {}): Try[] {
  const out: Try[] = [], m = t.match;
  let long = 0; for (let seed = 1; long < want && seed < 60; seed++) {
    const s = new Sim({ ...demoOptions(seed), ...gear, map: MAPS.pine }), h = new Hands(), r = mulberry32(seed * 7919 + t.id.length * 31 + t.pts), j = () => (r() * 2 - 1) * ERR, bot = new DemoBot(t.id), water = new DemoBot('fs180');
    let was = s.mode as string, live = false, need = 0, enough = false, rel: { a: Action; deg: number; flip: boolean; err: number; t: number }[] = [], next = 0, spun = 0, flipped = 0, jumpBy = -1, got = '', done = false, sat = false;
    const finish = (ok: boolean, enough: boolean, g: string) => { if (live) { out.push({ ok, long: enough, got: g }); if (enough) long++; } live = false; };
    for (let f = 0; f < 60 * 100 && long < want; f++) {
      const now = s.t; if (m.sig) s.flow = 1;
      if (m.surface) { if (s.mode === 'water' && now > next && !live && s.lastAirSince > 1) { live = true; const d = now + j() + 0.12; h.key(t.moves[0].key, true, d); h.key(t.moves[0].key, false, d + t.moves[0].hold! + j()); next = now + 2; done = false; } if (live && now > next - 0.4) finish(done, true, got || 'nothing'); }
      else if (s.mode === 'water') {
        // on the way to the jump the demo rider's hands, with the let-go of the jump key off by up to 0.12 s
        if ((was === 'air' || was === 'rail' || was === 'fall')) { h.drop(); jumpBy = -1; rel = []; }
        const i = (m.rail || m.railspin ? bot : water).step(s);
        if (m.rail || m.railspin) {
          const a = s.world.features.find((q) => q.kind === 'rail' && q.d > s.d + 2); h.set('left', i.left); h.set('right', i.right);
          if (a && Math.abs(a.u - s.u) < 0.45) { const tt = (a.d - a.len / 2 - s.d) / s.speed; if (tt < 0.95 && tt > 0.85 && jumpBy < now) { jumpBy = now + 1.5; h.key('jump', true, now); h.key('jump', false, now + tt - 0.45 + j()); if (m.rail) { live = true; sat = false; } } }
        } else { if (jumpBy < now) { h.set('left', i.left); h.set('right', i.right); } if (i.jump && jumpBy < now) { h.set('jump', true); } if (!i.jump && h.input.jump && jumpBy < now) { jumpBy = now + 0.4; const steer: Action = h.input.left ? 'left' : 'right'; h.key('jump', false, now + Math.max(0, j())); h.key(steer, false, now + Math.max(0, j())); } }
      } else if (s.mode === 'rail') { sat = true; const i = bot.step(s); if (m.railspin && s.railT > 0.35 && jumpBy < now) { jumpBy = now + 1.5; h.set('left', false); h.set('right', false); h.set('jump', true); h.key('jump', false, now + 0.2 + j()); } else if (jumpBy < now || m.rail) { h.set('left', i.left); h.set('right', i.right); } }
      if (s.mode === 'air' && was !== 'air' && !m.surface && !m.rail && (!m.railspin || was === 'rail')) {
        live = true; spun = flipped = 0; got = ''; rel = []; let extra = 0; const free = h.release(now, j), busy = new Set(h.down());
        for (const mv of t.moves) { let d = now + mv.at + j(); if (busy.has(mv.key)) d = Math.max(d, free + 0.03); h.key(mv.key, true, d); if (mv.hold !== undefined) h.key(mv.key, false, Math.max(d + 0.05, d + mv.hold + j())); else rel.push({ a: mv.key, deg: (mv.turn ?? mv.flip)!, flip: mv.flip !== undefined, err: j(), t: 0 }); extra = Math.max(extra, mv.at + ERR); }
        const T = s.tun, turn = m.spin ? Math.abs(m.spin) : m.railspin ? 180 : m.pass ? m.pass * 360 : 0, fl = Math.abs(m.flip ?? 0) * 360; need = Math.max((turn * Math.PI) / 180 / T.spinRate, (fl * Math.PI) / 180 / T.flipRate) + extra + 0.12; if (m.grab) need = 0.9; if (m.sig) need = 0.4;
        enough = s.timeToLand() >= need;
      }
      // the eye sees how far the turn is and lets go for the place in the book, up to 0.12 s wrong
      if (s.mode === 'air') for (const q of rel) { const v = q.flip ? Math.abs(s.flipV) : Math.abs(s.yawV), a = q.flip ? Math.abs(s.flip) : Math.abs(s.yaw), left = (q.deg * Math.PI) / 180 - a; if (!q.t && v > 2 && left / v < 0.2) { q.t = now + left / v + q.err; h.key(q.a, false, q.t); } }
      h.run(now); was = s.mode; let up = 0; for (let k = 0; k < Math.round(1 / 60 / DT); k++) { s.step(h.input); if (s.invuln > 0) s.invuln = 0; for (const e of s.events) { if (e.t === 'surface') got = e.id; if (matches(t, e)) done = true; if (e.t === 'land') { const a = e.trick; got = `${a.grade} spin ${a.spin} flip ${a.flip} grabs ${a.grabs.map((g) => g.id)} passes ${a.passes} sig ${a.sig?.id} air ${a.air.toFixed(2)}${a.fromRail ? ' off a rail' : ''}`; if (!m.surface && !m.rail) { finish(matches(t, e), e.trick.air >= need, got); up = 1; } } if (e.t === 'railoff' && m.rail) { finish(matches(t, e), true, `rail ${e.time.toFixed(2)} fell ${e.fell}`); } if (e.t === 'fall') { finish(false, m.rail || m.surface ? true : enough, 'fall ' + e.why); h.drop(); } } s.events.length = 0; s.fresh.length = 0; }
      if (m.rail && live && s.mode === 'water' && jumpBy < now) finish(false, true, sat ? 'left the rail early' : 'never on the rail'); h.keys.seen(); if (up) { done = false; h.drop(); } void spun; void flipped;
    }
    h.drop();
  }
  return out;
}
export const GEAR = { mid: { ride: { edge: 6, pop: 7, spin: 5, stability: 6, glide: 6 }, boat: { engine: 6, ballast: 7, tower: 6, hull: 6 } }, easy: { ride: { edge: 4, pop: 5, spin: 3, stability: 5, glide: 4 }, boat: { engine: 4, ballast: 5, tower: 4, hull: 4 } }, /** every upgrade: the fastest spin there is, so the shortest moment to let go */ best: { ...DEMO_GEAR, cls: 'board' as const }, /** the Pro board as it comes, behind the best boat: what the book's own films use */ stock: {} };
/** Easy tricks on plain gear, a full turn, a flip and passes on middling gear, the long ones on the best. */
const gearFor = (t: BookTrick) => { const n = Math.abs(t.match.spin ?? 0), f = Math.abs(t.match.flip ?? 0); return n > 360 || f > 1 || (f && n) || t.match.pass === 2 ? GEAR.best : n === 360 || f || t.match.pass || t.match.railspin ? GEAR.mid : GEAR.easy; };
const show = process.argv[2] === 'show', only = process.argv[3]?.split(',');
if (show) for (const t of TRICK_BOOK) { if (only && !only.includes(t.id)) continue; const l = tries(t, 50, process.argv[4] ? GEAR.stock : gearFor(t)), long = l.filter((x) => x.long), bad = long.filter((x) => !x.ok); console.log(t.id.padEnd(11), `${long.length - bad.length} of ${long.length}, ${l.length} jumps`, bad.slice(0, 4).map((x) => x.got).join(' | ')); }
else for (const [name, list, gear] of [['', TRICK_BOOK, gearFor], [' (Pro board as it comes)', TRICK_BOOK.filter((t) => Math.abs(t.match.spin ?? 0) > 900), () => GEAR.stock]] as const) for (const t of list) test(`${t.name}${name}: the book's words give the trick, 48 of 50 or better`, () => { const long = tries(t, 50, gear(t)).filter((x) => x.long), bad = long.filter((x) => !x.ok); assert.ok(long.length >= 50, `only ${long.length} jumps were long enough`); assert.ok(bad.length <= 2, `${bad.length} of ${long.length} gave something else: ${bad.slice(0, 5).map((x) => x.got).join(' | ')}`); });
if (!show) test('the book names keys by what they do, never by a letter, and only keys that exist', () => { for (const t of TRICK_BOOK) { for (const w of [t.tip, t.needs]) { assert.ok(!/\b(Shift|Space|[B-Z]|arrow)\b/.test(w), `${t.name}: ${w}`); for (const m of w.matchAll(/\{(\w+)\}/g)) assert.ok(m[1] === 'ride' /* the word for what is ridden */ || m[1] in DEFAULT_KEYS, m[1]); } for (const a of t.keys.flat()) assert.ok(t.tip.includes(`{${a}}`), `${t.name} does not say {${a}}`); } });
if (!show) test('the signature key: a press just before take-off counts, a direction may come late, an empty meter answers', () => {
  // the same seed gives the same ride, so a first pass tells when the board leaves the water
  const ride = (flow: number, act: (i: Input, t: number) => void, at = 1e9): string[] => {
    const s = new Sim({ ...demoOptions(3), map: MAPS.pine }), i = noInput(), b = new DemoBot('fs180'); let off = at; const seen: string[] = [];
    for (let n = 0; n < 60 * 120; n++) { const q = b.step(s); s.flow = flow; if (s.mode === 'air' && at === 1e9) return ride(flow, act, s.t); Object.assign(i, s.mode === 'air' ? noInput() : q); act(i, s.t - off); s.step(i); for (const e of s.events) { if (e.t === 'sig' || e.t === 'nosig') seen.push(e.t); if (e.t === 'land') return [...seen, e.trick.sig?.id ?? 'none']; } s.events.length = 0; } return seen;
  };
  assert.deepEqual(ride(1, (i, t) => { i.sig = t > -0.2 && t < -0.1; }), ['sig', 'starfish']); assert.deepEqual(ride(1, (i, t) => { i.sig = t > 0.2 && t < 0.3; i.right ||= t > 0.38 && t < 0.7; }), ['sig', 'lawnchair']); assert.deepEqual(ride(1, (i, t) => { i.sig = t > 0.2 && t < 0.3; i.gUp = t > 0.35 && t < 0.7; }), ['sig', 'moonwalk']); assert.deepEqual(ride(0.5, (i, t) => { i.sig = t > 0.2 && t < 0.3; }), ['nosig', 'none']);
});
if (!show) test('a tap shorter than one picture still reaches the ride', () => { const h = new Hands(); h.set('sig', true); h.set('sig', false); assert.equal(h.input.sig, true); h.keys.seen(); assert.equal(h.input.sig, false); });
