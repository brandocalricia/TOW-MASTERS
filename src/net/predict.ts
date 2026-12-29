// The player's side of a match, without network and without pictures: the shared clock, the own ride ahead of the server, and the others a moment behind.
import type { Input, Sim } from '../sim/rider.ts';
import type { Scorer } from '../sim/score.ts';
import { HZ, SNAP_MS, packKeys, pressed, type Change, type Shot } from './protocol.ts';
import { loadScore, loadSim, type SavedScore, type SavedSim } from './state.ts';

/** What time it is on the server. The answer with the shortest way is the most honest one; the clock never jumps, it runs up to 2 % faster or slower. */
export class Clock {
  private samples: { rtt: number; off: number }[] = []; private off = 0; private want = 0; private at = 0; private set = false; rtt = 0;
  /** sent and got: this page's time in ms; server: the server's time when it answered. */
  add(sent: number, got: number, server: number) {
    const rtt = got - sent; this.samples.push({ rtt, off: server - (sent + got) / 2 }); if (this.samples.length > 10) this.samples.shift(); const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)); this.rtt = best.rtt; this.want = best.off; if (!this.set || Math.abs(this.want - this.off) > 400) { this.off = this.want; this.set = true; }
  }
  get ready() { return this.samples.length >= 3; }
  /** Server time in ms at this page's time `now`. Call it once per picture. */
  now(now: number): number { const dt = this.at ? Math.min(200, Math.max(0, now - this.at)) : 0; this.at = now; const d = this.want - this.off, m = dt * 0.02; this.off += Math.max(-m, Math.min(m, d)); return now + this.off; }
}

const RING = HZ * 4;
/** Runs the own ride at once and keeps what is needed to put it right when the server sees it differently. */
export class Predictor {
  sim: Sim; score: Scorer; /** steps ridden */ n = 0; /** the match's last step: there an open combo is banked, which is no difference */ end = Infinity; private mask = 0; private log: Change[] = []; private sent = 0; private before = 0; private lastSend = -1e9; private dirtyAt = 0; private dirty = false;
  private readonly hist = new Float64Array(RING * 5); private asked = -1e9;
  /** How far the picture still stands from the corrected place; fades out in about a tenth of a second. */ readonly shift = { u: 0, y: 0, bd: 0 }; corrections = 0; /** metres, for the tests */ worst = 0;
  constructor(sim: Sim, score: Scorer) { this.sim = sim; this.score = score; this.note(); }
  private note() { const i = (this.n % RING) * 5, h = this.hist, s = this.sim; h[i] = this.n; h[i + 1] = s.u; h[i + 2] = s.y; h[i + 3] = s.bd; h[i + 4] = Math.round(this.score.s.score); }
  /** Before each step: which keys count for it. */
  keys(inp: Input, now: number) { const m = pressed(inp); if (m !== this.mask) { this.mask = m; this.log.push({ at: this.n, mask: m }); if (!this.dirty) { this.dirty = true; this.dirtyAt = now; } } }
  /** After each step. */
  stepped() { this.n++; this.note(); }
  /** The next message to the server, or null. Changes go out within 40 ms, and a sign of life six times a second. */
  flush(now: number): ArrayBuffer | null {
    if (!(this.dirty && now - this.dirtyAt >= 40) && now - this.lastSend < 165) return null; if (this.n <= this.sent) return null;
    const list = this.log.filter((c) => c.at >= this.sent && c.at < this.n), b = packKeys(this.n, list); this.before = this.sent; this.sent = this.n; this.lastSend = now; this.dirty = false; if (this.log.length > 400) this.log.splice(0, 200); return b;
  }
  /** The message did not get out: say it again with the next one. */
  unsent() { this.sent = this.before; this.dirty = true; }
  /** After a break: whatever the server has not ridden yet is said again. */
  again(n: number) { this.sent = Math.min(this.sent, n); this.dirty = true; }
  /** Compares the server's picture of this ride with what was shown then. True: it is off, ask for everything. */
  check(s: Shot, now: number): boolean {
    const i = (s.step % RING) * 5, h = this.hist; if (h[i] !== s.step || s.step > this.n || s.step >= this.end) return false;
    const e = Math.hypot(h[i + 1] - s.u, h[i + 2] - s.y, h[i + 3] - s.bd); if (e < 0.03 && h[i + 4] === s.score) return false; if (now - this.asked < 300) return false; this.asked = now; return true;
  }
  /** Takes over the server's state at its step and plays the own keys since then again. */
  correct(f: { n: number; mask: number; sim: SavedSim; score: SavedScore }, keysOf: (m: number) => Input): void {
    const s = this.sim, was = { u: s.u, y: s.y, bd: s.bd }, to = Math.max(this.n, f.n); loadSim(s, f.sim); loadScore(this.score, f.score); s.eventsOn = true; let m = f.mask; this.n = f.n; this.note(); const list = this.log.filter((c) => c.at >= f.n); let k = 0;
    while (this.n < to) { while (k < list.length && list[k].at <= this.n) m = list[k++].mask; s.step(keysOf(m)); this.score.tick(s, 1 / HZ); for (const e of s.events) this.score.handle(e, s); s.events.length = 0; this.n++; this.note(); }
    const d = this.shift; d.u += was.u - s.u; d.y += was.y - s.y; d.bd += was.bd - s.bd; const e = Math.hypot(d.u, d.y, d.bd); this.worst = Math.max(this.worst, e); this.corrections++; if (e > 6) d.u = d.y = d.bd = 0; // too far to slide: cut
    this.mask = m; // a key held since then is still held
  }
  /** Coming back after a break: everything from the server, nothing to play again. */
  resume(f: { n: number; mask: number; sim: SavedSim; score: SavedScore }) { this.log.length = 0; this.sent = f.n; this.mask = 0; loadSim(this.sim, f.sim); loadScore(this.score, f.score); this.n = f.n; this.note(); this.shift.u = this.shift.y = this.shift.bd = 0; if (f.mask) { this.log.push({ at: f.n, mask: 0 }); this.dirty = true; } }
  fade(dt: number) { const k = Math.exp(-dt * 14), d = this.shift; d.u *= k; d.y *= k; d.bd *= k; }
}

const TURNS = new Set(['yaw', 'flip']), KEYS_OF = (s: Shot) => (Object.keys(s) as (keyof Shot)[]).filter((k) => typeof s[k] === 'number' && !['slot', 'score', 'combo', 'mult', 'wobbleDir'].includes(k)) as string[];
/** Another rider, drawn between two pictures from the server, as little behind as the connection allows. */
export class Remote {
  private list: Shot[] = []; private ages: { t: number; age: number }[] = []; /** steps behind the match */ delay = 24; readonly now: Shot; private keys: string[]; /** no news for a while */ stale = false; private shown = NaN;
  constructor(first: Shot) { this.now = { ...first }; this.keys = KEYS_OF(first); this.list.push(first); }
  /** time: the match's step when the picture arrived. */
  add(s: Shot, time: number) {
    const last = this.list[this.list.length - 1]; if (s.step <= last.step) { if (s.step === last.step) Object.assign(last, { out: s.out, here: s.here }); return; }
    if (this.list.length === 1) { this.delay = Math.max(10, Math.min(108, time - s.step + (SNAP_MS / 1000) * HZ + 2)); if (this.shown > last.step) this.shown = last.step; } // so far it stood in its first picture: it moves on from there, without a leap, and knows at once how slow the line is
    this.list.push(s); if (this.list.length > 40) this.list.shift();
    this.ages.push({ t: time, age: time - s.step }); while (this.ages.length && this.ages[0].t < time - HZ * 4) this.ages.shift();
  }
  /** Where to draw this rider at match step `time`. */
  at(time: number, dt: number): Shot {
    let old = 0; for (const a of this.ages) old = Math.max(old, a.age); const want = Math.max(10, Math.min(108, old + (SNAP_MS / 1000) * HZ + 2)); // the oldest news of the last seconds, plus one picture
    this.delay += Math.max(-dt * 6, Math.min(dt * 24, want - this.delay)); const L = this.list, goal = time - this.delay, newest = L[L.length - 1].step;
    // After a gap the rider catches up at no more than 1.6 times the speed instead of leaping there. A page that slept starts anew.
    if (Number.isNaN(this.shown) || Math.abs(goal - this.shown) > HZ * 2) this.shown = goal; else this.shown = Math.min(this.shown + dt * HZ * Math.max(0.6, Math.min(1.6, 1 + (goal - this.shown) / 40)), newest + 18); const t = this.shown; while (L.length > 2 && L[1].step <= t) L.shift();
    const a = L[0], b = L[1] ?? a, o = this.now as unknown as Record<string, unknown>, A = a as unknown as Record<string, number>, B = b as unknown as Record<string, number>; let f = b === a ? 0 : (t - a.step) / (b.step - a.step); const max = b === a ? 1 : 1 + 18 / (b.step - a.step); this.stale = f > max; f = Math.max(0, Math.min(max, f)); // goes on for a tenth and a half, then waits
    const near = f < 0.5 ? a : b; for (const k in near) o[k] = (near as unknown as Record<string, unknown>)[k]; for (const k of this.keys) { const x = A[k], y = B[k]; o[k] = TURNS.has(k) && Math.abs(y - x) > 1.2 ? (f < 1 ? x : y) : x + (y - x) * f; } if (a.mode === 'fall' !== (b.mode === 'fall') || Math.abs(b.bd - a.bd) > 12) for (const k of this.keys) o[k] = f < 1 ? A[k] : B[k];
    return this.now;
  }
}
