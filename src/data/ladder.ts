// The quality ladder: from the best picture down to the lightest. Each rung gives up the thing that shows least for the time it saves.
// The benchmark finds the highest rung a computer can hold; the governor moves along it when a run gets too heavy.
import { QUALITY, type Quality } from '../render/types.ts';

export interface Rung { name: string; /** what this rung gives up against the one above, in plain words */ less: string; q: Quality }
const { extreme, ultra, high, medium, low } = QUALITY;
const make = (list: [string, string, Quality, Partial<Quality>][]): Rung[] => list.map(([name, less, base, more]) => ({ name, less, q: { ...base, ...more } }));

export const LADDER: readonly Rung[] = make([
  ['Extreme', 'Nothing. Everything at its best.', extreme, {}],
  ['Ultra', 'A little sharpness, and some plants far away.', ultra, {}],
  ['Ultra, slightly softer', 'A little sharpness.', ultra, { scale: 0.75 }],
  ['High plus', 'Some plants, drops and far detail.', high, { scale: 0.7 }],
  ['High', 'A little sharpness.', high, {}],
  ['High, lighter spray', 'A few plants and drops.', high, { foliage: 0.85, particles: 0.8 }],
  ['High, softer shadows', 'Fine shadows far away and in corners.', high, { foliage: 0.85, particles: 0.8, shadows: 1, ao: false }],
  ['High, lighter clouds', 'Depth in the clouds.', high, { foliage: 0.75, particles: 0.7, shadows: 1, ao: false, clouds: 1 }],
  ['Medium plus', 'Mirror images of nearby things in the water.', medium, { scale: 0.62 }],
  ['Medium', 'A little sharpness.', medium, {}],
  ['Medium, clear air', 'Sun rays, drifting fog and a few plants.', medium, { scale: 0.57, godRays: false, fog: false, foliage: 0.55, particles: 0.6 }],
  ['Low plus', 'Moving clouds, shadows and fine waves.', low, { scale: 0.6 }],
  ['Low', 'A little sharpness.', low, {}],
  ['Low, softer', 'More sharpness and some plants.', low, { scale: 0.45, foliage: 0.25, particles: 0.3 }],
]);
export const RUNG_HIGH = LADDER.findIndex((r) => r.name === 'High');

/**
 * How far Automatic may go down because of heat alone. Down to here the picture keeps its reflections, sun rays, fog, glow and shadows. Without this floor every restart on
 * a warm Mac took two more rungs, and after ten minutes a ride looked like Low for the sake of one or two late pictures in a hundred. Only a truly slow ride goes below it.
 */
export const RUNG_FLOOR = LADDER.findIndex((r) => r.name === 'High, lighter clouds'), SLOW_MS = 20;
/** Milliseconds per picture over about the last ten seconds. One stop of half a second says nothing about the computer, so no picture counts for more than 60. */
export const steadyPace = (was: number, ms: number) => was * 0.998 + Math.min(ms, 60) * 0.002;
/** The rung Automatic may take, asked for `to`, starting from `base`, at `pace` ms per picture. */
export const heldRung = (to: number, base: number, now: number, pace: number) => Math.min(LADDER.length - 1, pace > SLOW_MS ? to : Math.min(to, Math.max(now, RUNG_FLOOR, base + 1)));

/** Time one picture may take: 60 per second is 16.7 ms, and the rest stays free for heat, spikes and heavier moments. */
export const TARGET_MS = 12.5;

/**
 * Finds the best rung that stays inside the target with few measurements. Ask next() for a rung, measure it, tell report().
 * Assumes that a lower rung is never slower; a measured pass always wins over a guess.
 */
export class LadderSearch {
  private lo = 0; private hi: number; private at: number; readonly seen = new Map<number, number>(); private readonly target: number; private readonly n: number;
  constructor(start = RUNG_HIGH, target = TARGET_MS, n = LADDER.length) { this.n = n; this.hi = n; this.at = Math.min(Math.max(0, start), n - 1); this.target = target; }
  /** The rung to measure now, or null when the answer is known. */
  next(): number | null { return this.lo >= this.hi || this.seen.has(this.at) ? null : this.at; }
  report(ms: number) {
    this.seen.set(this.at, ms);
    if (ms <= this.target) this.hi = this.at; else this.lo = this.at + 1; // hi = best rung known to pass, everything above lo failed
    if (this.lo < this.hi) this.at = Math.min(this.n - 1, (this.lo + this.hi) >> 1);
  }
  /** The best rung that passed. If none did, the lightest one, with ok = false. */
  result(): { rung: number; ms: number; ok: boolean } { const rung = Math.min(this.hi, this.n - 1), ms = this.seen.get(rung) ?? NaN; return { rung, ms, ok: ms <= this.target }; }
}

/** Plain-English verdict for the results screen. */
export function verdict(r: { rung: number; ms: number; ok: boolean }): string {
  if (!r.ok && r.ms <= 1000 / 60) return `${LADDER[r.rung].name} holds 60 frames per second on this computer, with little to spare. Busy moments may stutter.`;
  if (!r.ok) return 'This computer is below what the game needs. The lightest settings suit it best, and it may still stutter.';
  const fps = Math.round(1000 / r.ms); if (r.rung === 0) return `Best picture, no limits: about ${fps} frames per second possible.`;
  return `Runs smoothly on ${LADDER[r.rung].name}: about ${fps} frames per second possible.`;
}

/**
 * Watches real play on Automatic. Many late frames in a row: one rung down. Long calm with a lot of time to spare: one rung up, and never back to a rung that failed twice.
 * Changes only when `calm` is true (between jumps, menus, restarts), because switching rebuilds shaders.
 */
export class Governor {
  rung: number; private late = 0; private n = 0; private good = 0; private readonly fails = new Map<number, number>(); private readonly best: number;
  constructor(rung: number, best = 0) { this.rung = rung; this.best = best; }
  /** dt: time since the last frame in ms. work: ms of real work if known, else 0. Returns the new rung when it changes. */
  frame(dt: number, work: number, calm: boolean): number | null {
    if (dt > 250) return null; // another tab, a dialog, the machine was asleep
    this.n++; if (dt > 20) this.late++;
    if (this.n < 240) return null;
    const share = this.late / this.n;
    if (share > 0.08 && this.rung < LADDER.length - 1) { if (!calm) return null; this.fails.set(this.rung, (this.fails.get(this.rung) ?? 0) + 1); this.clear(); return ++this.rung; }
    this.good = share < 0.004 && work > 0 && work < TARGET_MS * 0.6 ? this.good + 1 : 0; this.n = this.late = 0;
    if (this.good >= 15 && calm && this.rung > this.best && (this.fails.get(this.rung - 1) ?? 0) < 2) { this.clear(); return --this.rung; }
    return null;
  }
  private clear() { this.n = this.late = this.good = 0; }
}

/**
 * Automatic, inside a ride: a hot computer gets slower minute by minute, so the inner picture shrinks in small steps and grows back when there is air again.
 * No step needs a new shader. Shares of the level's own sharpness: down to 0.9 nobody could tell them apart in moving picture pairs. From REST on, the mirror,
 * the sky maps, the far shadows and the foam map are drawn less often. From SOFT on the picture is a little softer, which still beats stutter; it is the last resort.
 *
 * It does not wait for late pictures. A full graphics chip first lets pictures queue: still 60 a second, but each one reaches the screen 100 ms after the key press, and
 * the next warm moment drops some. With room to spare a picture is done within 15 to 28 ms. So when half the pictures of the last half second took longer than TIGHT, it acts.
 */
export const SIZES = [1, 1, 0.95, 0.9, 0.85, 0.8, 0.75] as const, REST = 1, SOFT = 4, TIGHT = 31;
const REACT = 24, /** Milliseconds of work per picture that leave clear room for a larger one. */ ROOM = 13.6;
export class Breather {
  at = 0; private tight = 0; private seen = 0; private strained = false; private work = 0; private late = 0; private n = 0; private calm = 0; private patience = 30; private since = 0; private soft = 0; private some = 0;
  /** Even the smallest picture was too much for a good while: the next ride should start on a lighter level. As long as a small step is enough, the level stays: nobody sees the step, but simpler shadows and clouds show. */
  get worn() { return this.soft > 10; }
  /** A lighter level is in: the soft steps are given back. Returns the share. */
  lighter(): number { this.at = Math.min(this.at, SOFT - 2); this.tight = this.seen = this.late = this.n = this.calm = this.since = this.soft = 0; this.grew = false; return SIZES[this.at]; }
  /** One step lighter. Growing just before that was too early, so the next try waits longer. */
  private shrink(): number { if (this.since < 12 && this.grew) this.patience = Math.min(240, this.patience * 2); this.grew = false; this.since = this.calm = this.some = this.n = this.late = 0; this.tight = 0; this.seen = -REACT; /* the line needs a moment to get shorter */ return SIZES[++this.at]; }
  /** dt: time since the last picture in ms. wait: how long the chip took to finish a picture after it was handed over, 0 if unknown. busy: how long it worked on that one. Returns the new share when it changes. */
  frame(dt: number, wait = 0, busy = 0): number | null {
    if (dt > 250) return null; if (wait > 0 && wait < 250) { this.seen++; if (this.seen > 0 && wait > TIGHT) this.tight++; if (this.seen >= REACT) { const full = this.tight > REACT / 2; this.strained ||= this.tight > REACT / 5; this.seen = this.tight = 0; if (full && this.at < SIZES.length - 1) { this.since += dt / 1000; return this.shrink(); } if (full) this.soft += (REACT * dt) / 1000; } }
    this.n++; this.work += busy; this.since += dt / 1000; if (dt > 20) this.late++; if (this.n < 120) return null;
    const share = this.late / this.n, mean = this.work / this.n; this.n = this.late = this.work = 0; this.some = share > 0.02 ? this.some + 1 : 0;
    if (share > 0.08 || this.some >= 3) { /* many late ones, or a few all the time: six in a hundred already cost the 60 */ this.calm = this.some = 0; if (this.at >= SIZES.length - 1) { this.soft += 2; return null; } return this.shrink(); }
    this.calm = share < 0.02 && !this.strained ? this.calm + (mean > 0 && mean < ROOM ? 12 : 2) : 0; /* one heavy corner should not cost half a minute of sharpness */ this.strained = false; if (this.at === 0 || this.calm < this.patience) return null;
    this.calm = this.since = 0; this.grew = true; return SIZES[--this.at];
  }
  private grew = false;
  reset() { this.at = this.tight = this.seen = this.late = this.n = this.calm = this.since = this.soft = 0; this.patience = 30; this.grew = false; }
}

const OPEN = 3, SHORT = 2;
/**
 * How many pictures may wait in front of the graphics chip. Left alone the browser lines up five or six, and then everything the player does shows 100 ms later, even at
 * 60 pictures a second. Three are enough to ride over a short bump. When the chip cannot keep up at all, two; now and then three get another try.
 */
export class Backlog {
  /** Pictures that may wait. It shrinks one at a time, so nobody sees a stop. */ most = OPEN; private short = false; private sum = 0; private n = 0; private slow = 0; private left = 0; private rest = 30000;
  /** dt: milliseconds since the last picture. */
  frame(dt: number) {
    if (dt > 250) return; this.sum += dt; if (this.short && (this.left -= dt) <= 0) { this.short = false; this.most = OPEN; this.sum = this.n = 0; this.slow = 0; return; } this.n++; if (this.short) { if (this.most > SHORT && this.n % 12 === 0) this.most--; return; } if (this.n < 90) return;
    const mean = this.sum / this.n; this.sum = this.n = 0;
    if (mean < 18.5) { this.slow = 0; this.rest = 30000; return; } if (++this.slow < 3) return;
    this.short = true; this.most = OPEN; this.left = this.rest; this.rest = Math.min(60000, this.rest * 2);
  }
  /** The picture is still getting lighter: that comes first, and it needs the long line to show whether it is enough. */
  open() { this.short = false; this.most = OPEN; this.sum = this.n = this.slow = 0; this.rest = 30000; }
}
