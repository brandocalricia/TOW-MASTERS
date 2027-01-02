// The referee of one match. It runs everybody's ride itself, from the keys they pressed, and nobody can tell it a place or a score.
// Riders never touch each other, so each ride may be worked out at its own pace: the server waits up to half a second for the keys of a
// slow connection and plays them at the moment they were pressed. That is the whole lag compensation: a late message never spoils a landing.
// Pure logic: no network, no clock of its own. It runs in the server and in the tests.
import { Sim, noInput, type Input, type RideClass } from '../sim/rider.ts';
import { Scorer, trickName } from '../sim/score.ts';
import { Bot, COMPANY } from '../sim/bot.ts';
import { MAPS, type MapId } from '../data/maps.ts';
import type { BoatStats, RideStats } from '../data/stats.ts';
import { EARLY, HZ, LATE, keysOf, packShots, type Change } from './protocol.ts';
import { saveScore, saveSim, type SavedScore, type SavedSim } from './state.ts';

export type Mode = 'trick' | 'last' | 'free';
export interface Course { map: MapId; seed: number; weather: string; hour: number; mode: Mode; /** length of a trick battle */ seconds: number; teams: boolean }
export interface Gear { ride: RideStats; boat: BoatStats; cls: RideClass; bonus: number }
export interface Entry { slot: number; name: string; gear: Gear; team: 0 | 1; bot?: keyof typeof COMPANY }
/** Seconds a fall costs, in modes that go on after it. */
export const FALL_COST = 3;
/** "Last one riding" cannot go on for ever. */
const LONGEST = 12 * 60;
/** Riding together without a goal: long enough to be forgotten, short enough that a forgotten page does not use up the server's day. */
export const FREE = 20 * 60;

export interface Place { slot: number; name: string; team: 0 | 1; place: number; score: number; bestTrick: string; bestTrickPts: number; bestCombo: number; seconds: number; distance: number; out: boolean; bot: boolean }
export type Note = { t: 'trick'; slot: number; name: string; pts: number } | { t: 'fall'; slot: number } | { t: 'out'; slot: number; left: number };

/** The options of a rider's own ride. The page uses the same function, so both sides build the same run. */
export const rideOptions = (c: Course, g: Gear) => ({ map: MAPS[c.map], seed: c.seed, ride: g.ride, boat: g.boat, cls: g.cls, freeRide: c.mode !== 'last', hazards: true, weather: c.weather, landHelp: 1, respawnAfter: FALL_COST, together: true });

export class Runner {
  readonly e: Entry; readonly sim: Sim; readonly score: Scorer; private readonly bot: Bot | null; private readonly inp: Input = noInput(); private mask = 0; private changes: Change[] = [];
  /** steps ridden so far, and up to where the keys are known */ n = 0; known = 0; here = true; out = false; outAt = 0; /** the last message that came too late, for the tests */ tooLate = 0; private last = 0;
  constructor(c: Course, e: Entry) { this.e = e; this.sim = new Sim(rideOptions(c, e.gear)); this.score = new Scorer(e.gear.bonus); this.bot = e.bot ? new Bot(e.bot === 'first' && c.mode === 'trick' ? { ...COMPANY.first, plain: true, lazy: 28 } : COMPANY[e.bot], c.seed + e.slot * 131, true) : null; }
  get slot() { return this.e.slot; }
  /** Keys from the player. False: a message no proper page sends. */
  press(upto: number, list: readonly Change[], now: number): boolean {
    if (this.bot) return false; if (upto > now + EARLY || upto < this.last) return false; for (const c of list) if (c.at > upto || c.at < this.last - 1) return false;
    for (const c of list) { if (c.at < this.n) this.tooLate++; this.changes.push(c); } this.last = upto; this.known = Math.max(this.known, upto); return true;
  }
  /** Rides on as far as the keys are known, or as far as nobody can be waited for any longer. */
  ride(now: number, end: number, notes: Note[]): void {
    const to = Math.min(end, this.bot ? now : Math.max(Math.min(this.known, now), now - (this.here ? LATE : 0)));
    while (this.n < to) {
      while (this.changes.length && this.changes[0].at <= this.n) this.mask = this.changes.shift()!.mask;
      if (this.out && this.n > this.outAt + HZ * 3) { this.n = to; break; } // lies in the water, nothing more to work out
      const s = this.sim; s.step(this.bot ? this.bot.step(s) : keysOf(this.here ? this.mask : 0, this.inp)); this.score.tick(s, 1 / HZ); this.n++;
      for (const e of s.events) { if (this.bot && e.t === 'secret') continue; /* a bot finds a hidden area only by chance: no points for that */ const was = this.score.done.length; this.score.handle(e, s); if (this.score.done.length > was) { const d = this.score.done[was]; if (d.pts >= 600) notes.push({ t: 'trick', slot: this.slot, name: e.t === 'land' ? trickName(e.trick) : d.name, pts: d.pts }); } if (e.t === 'fall') { notes.push({ t: 'fall', slot: this.slot }); if (!s.free && !this.out) { this.out = true; this.outAt = this.n; } } }
      s.events.length = 0; s.fresh.length = 0; if (this.score.done.length > 40) this.score.done.splice(0, 20);
    }
  }
  /** Everything about this ride, for a page that has drifted off or comes back. */
  full(): { n: number; mask: number; sim: SavedSim; score: SavedScore } { return { n: this.n, mask: this.mask, sim: saveSim(this.sim), score: saveScore(this.score) }; }
}

export class Match {
  readonly course: Course; readonly riders: Runner[]; readonly end: number; over = false; private finished = false; private stopAt = Infinity; notes: Note[] = [];
  constructor(c: Course, entries: readonly Entry[]) { this.course = c; this.riders = entries.map((e) => new Runner(c, e)); this.end = HZ * (c.mode === 'free' ? FREE : c.mode === 'last' ? LONGEST : c.seconds); }
  rider(slot: number) { return this.riders.find((r) => r.slot === slot); }
  /** Moves the match on to step `now`. */
  advance(now: number): void {
    if (this.over) return; const to = Math.min(this.end, this.stopAt);
    for (const r of this.riders) { const n = this.notes.length, was = r.out; r.ride(now, to, this.notes); if (r.out && !was) this.notes.splice(n + 1, 0, { t: 'out', slot: r.slot, left: this.riders.filter((x) => !x.out).length }); }
    if (this.course.mode === 'last' && this.stopAt === Infinity) { const left = this.riders.filter((r) => !r.out), sides = this.course.teams ? new Set(left.map((r) => r.e.team)).size : left.length; if (sides <= (this.riders.length > 1 ? 1 : 0)) this.stopAt = Math.max(...this.riders.map((r) => r.n)) + HZ * 2; }
    if (to !== Infinity && this.riders.every((r) => r.n >= to)) this.finish();
  }
  finish() { if (this.finished) return; this.finished = this.over = true; for (const r of this.riders) r.score.finish(); }
  shots(now: number): ArrayBuffer { return packShots(now, this.riders.map((r) => ({ slot: r.slot, n: r.n, sim: r.sim, score: r.score, out: r.out, here: r.here }))); }
  /** Points of each side in a team match. */
  sides(): [number, number] { const s: [number, number] = [0, 0]; for (const r of this.riders) s[r.e.team] += Math.round(r.score.s.score); return s; }
  /** Best first. Equal results share a place. Last one riding: who rode longest; then points. */
  places(): Place[] {
    const last = this.course.mode === 'last', sides = this.sides(), long = [0, 1].map((t) => Math.max(0, ...this.riders.filter((r) => r.e.team === t).map((r) => (r.out ? r.outAt : 1e9)))), rows = this.riders.map((r) => ({ r, time: r.out ? r.outAt : 1e9, pts: Math.round(r.score.s.score) }));
    const cmp = (a: (typeof rows)[number], b: (typeof rows)[number]) => (this.course.teams && a.r.e.team !== b.r.e.team ? (last ? long[b.r.e.team] - long[a.r.e.team] : sides[b.r.e.team] - sides[a.r.e.team]) || a.r.e.team - b.r.e.team : 0) || (last ? b.time - a.time : 0) || b.pts - a.pts;
    rows.sort((a, b) => cmp(a, b) || a.r.slot - b.r.slot); let place = 1;
    return rows.map((x, i) => { if (i && cmp(rows[i - 1], x) !== 0) place = this.course.teams ? (x.r.e.team === rows[0].r.e.team ? 1 : 2) : i + 1; /* a side wins together */ const s = x.r.score.s; return { slot: x.r.slot, name: x.r.e.name, team: x.r.e.team, place, score: x.pts, bestTrick: s.bestTrick, bestTrickPts: s.bestTrickPts, bestCombo: s.bestCombo, seconds: Math.round((x.r.out ? x.r.outAt : x.r.n) / HZ), distance: Math.round(s.distance), out: x.r.out, bot: !!x.r.e.bot }; });
  }
}
