// Lessons: "Try it" from the Trick Book and the pieces the tutorial shares with it. No page elements here, so tests can take a lesson too.
import { seconds, TRICK_BOOK, type Action, type BookTrick } from '../data/tricks.ts';
import { demoGear } from './demo.ts';
import type { RideId } from '../data/gear.ts';
import type { MapId } from '../data/maps.ts';
import type { RunOptions } from './game.ts';
import type { Sim } from '../sim/rider.ts';
import type { Tuning } from '../data/stats.ts';
import type { Feature } from '../sim/world.ts';

/** One small card at the side of the picture. {left}, {jump} and so on are the player's own keys. */
export interface Card { title: string; keys?: Action[]; join?: string; steps: string[]; /** one short line under the steps */ note?: string; /** 0..1 */ bar?: number; /** what the two keys under the card do */ foot: { enter: string; back?: string } }

/** Late morning on every map; the storm map has no quiet weather, so its lessons are held on the lake. */
export const LESSON_HOUR = 11;
export const lessonMap = (m: MapId): MapId => (m === 'storm' ? 'pine' : m);
/** Any run turned into a lesson: good light, clear weather, nothing in the way. */
export const lessonRun = (o: RunOptions, weather: string): RunOptions => ({ ...o, map: lessonMap(o.map), weather, hour: LESSON_HOUR, hazards: false, freeRide: true });
/** A trick is practised on the player's own ride behind the best boat. */
export const trickGear = (id: RideId) => demoGear(id);
/** The tutorial borrows a middling boat: enough air for a flip, and jumps a beginner can follow. */
export const tutorialGear = (id: RideId) => ({ ...demoGear(id), boat: { engine: 3, ballast: 6, tower: 5, hull: 4 } });

const DEG = 180 / Math.PI, UP_TO_SPEED = 0.04, FLIP_UP = 0.05;
/** Seconds to hold the key for a spin of `deg`: the last 50 degrees come by themselves. */
export const spinHold = (deg: number, T: Tuning) => (deg - 50) / (T.spinRate * DEG) + UP_TO_SPEED;
/** Seconds to hold the key for `n` flips. */
export const flipHold = (n: number, T: Tuning) => (n * 360 - 100) / (T.flipRate * DEG) + FLIP_UP;

const CUT = ['Cut at the wake and hold {jump}.', 'On top of the wake let go of {jump} and of the steering.'];
/** What to do, step by step, with the times of the ride the player is on. `pace` is the game speed from the settings. */
export function lessonSteps(t: BookTrick, T: Tuning, pace = 1): string[] {
  const m = t.match, k = t.keys[1]?.map((a) => `{${a}}`) ?? [], s = (x: number) => `${seconds(x / pace)} seconds`;
  if (m.surface) return [`On the water hold {${t.keys[0][0]}} for ${s(0.6)}.`, 'Let go. That is all.'];
  if (m.rail) return ['Get straight behind the rail and hold {jump}.', `Let go ${s(0.5)} before it starts.`, 'On top, tap {left} or {right} to stay up.'];
  if (m.railspin) return ['Hop onto the rail.', 'On top, hold {jump} and let go to hop off.', `In the air hold {left} for ${s(spinHold(180, T))}, then let go.`];
  if (m.sig) return [...CUT, k.length > 1 ? `In the air press ${k[0]} and ${k[1]} together, then let go of both.` : `In the air press ${k[0]}, nothing else.`];
  if (m.grab) return [...CUT, `In the air hold ${k[0]} for ${s(0.4)}, then let go.`];
  if (m.pass) return [...CUT, `In the air hold {left} for ${s(spinHold(m.pass * 360, T))}, then let go.`, m.pass > 1 ? 'While you turn, tap {alt} twice, a moment apart.' : 'While you turn, tap {alt} once.'];
  if (m.flip && m.spin) { const flip = flipHold(1, T), spin = spinHold(m.spin, T); return [...CUT, m.spin > 360 ? `In the air hold ${k[0]} and ${k[1]}.` : `In the air hold ${k[0]} and ${k[1]} for ${s(spin)}, then let go of both.`, ...(m.spin > 360 ? [`Let go of ${k[0]} after ${s(flip)}, of ${k[1]} after ${s(spin)}.`] : [])]; }
  return [...CUT, `In the air hold ${k[0]} for ${s(m.flip ? flipHold(Math.abs(m.flip), T) : spinHold(Math.abs(m.spin!), T))}, then let go.`];
}
export const trickCard = (t: BookTrick, T: Tuning, pace = 1): Card => ({ title: t.name, steps: lessonSteps(t, T, pace), note: t.match.sig ? 'In a normal ride the Flow meter must be full first.' : undefined, foot: { enter: 'Next trick', back: 'Trick Book' } });
export const landedCard = (t: BookTrick, pts: string): Card => ({ title: 'You landed it', steps: [`${t.name} for ${pts} points.`], foot: { enter: 'Next trick', back: 'Trick Book' } });
export const nextTrick = (id: string) => TRICK_BOOK[(TRICK_BOOK.findIndex((t) => t.id === id) + 1) % TRICK_BOOK.length];

/** Things a lesson puts into the river ahead of the rider. What stood there goes; its picture sinks. */
export class Course {
  mine: Feature[] = []; private last = -1; private n = 0; /** pieces passed without the step being done */ passed = 0;
  reset() { this.mine = []; this.last = -1; this.passed = 0; }
  /** Keeps one coming: a long, low rail straight ahead of where the rider is, or three buoys to steer around. */
  bring(k: 'rail' | 'solid', s: Sim) {
    if (s.mode === 'rail' || s.d < this.last + 2) return; if (this.last > 0) this.passed++;
    const d = s.bd + (k === 'rail' ? 46 : 40), side = s.u >= 0 ? 1 : -1, line = side * Math.min(7, Math.max(4.5, Math.abs(s.u))), f = (kind: Feature['kind'], skin: string, o: Partial<Feature>): Feature => ({ id: 900000 + this.n++, kind, skin, d, u: side * 6, y: 0, len: 0, w: 0, h: 0, r: 0, rate: 0, variant: 1, spot: '', done: false, ...o });
    const add: Feature[] = k === 'rail' ? [f('rail', s.map.rail, { u: line, len: 48, w: 0.9, h: 0.55 }), ...[0, 1, 2, 3, 4].map((i) => f('coin', 'coin', { u: line, d: d - 24 - 20 + i * 3.6, y: i > 2 ? 0.9 + (i - 2) * 0.6 : 0.9, r: 0.9 }))] : [0, 1, 2].map((i) => f('solid', 'buoy', { d: d + i * 26, u: [s.u, s.u + (s.u > 0 ? -2.6 : 2.6), s.u][i], r: 0.55, h: 1.5 }));
    const lo = Math.min(...add.map((x) => x.d - x.len / 2)) - 12, hi = Math.max(...add.map((x) => x.d + x.len / 2)) + 30, keep: Feature[] = [];
    for (const x of s.world.features) { if (x.d + x.len / 2 < lo || x.d - x.len / 2 > hi) keep.push(x); else if (x.d > s.d - 5) x.hidden = true; }
    s.world.features = keep.concat(add).sort((a, b) => a.d - b.d); for (const x of add) s.fresh.push(x); this.mine = add; this.last = add.reduce((m, x) => Math.max(m, x.d + x.len / 2), 0);
  }
  /** Close in front of the rail a lesson lends a hand: whoever is nearly in line drifts onto it, at most 1.6 m a second. */
  guide(s: Sim, dt: number) {
    const f = this.mine.find((x) => x.kind === 'rail'); if (!f || (s.mode !== 'water' && s.mode !== 'air')) return; const to = f.d - f.len / 2 - s.d, du = f.u - s.u;
    if (to > 0 && to < 22 && Math.abs(du) < 2.5) s.u += Math.sign(du) * Math.min(Math.abs(du), 1.6 * dt);
  }
  /** Where the next rail is, as the rider sees it now. */
  where(s: Sim): string {
    const f = this.mine.find((x) => x.kind === 'rail'); if (!f || s.mode === 'rail') return ''; const to = f.d - f.len / 2 - s.d, du = f.u - s.u; if (to < 0) return 'The next one is on its way.';
    return Math.abs(du) < 0.7 ? `Straight ahead, ${Math.ceil(to / 5) * 5} m.` : `${Math.abs(du) > 3 ? 'Go' : 'A little'} ${du > 0 ? 'right' : 'left'}. It starts in ${Math.ceil(to / 5) * 5} m.`;
  }
}
/** In the tutorial a shaky landing shakes, but it never tips a beginner over: after a second the board settles by itself. Steering against it is quicker, as in every ride. */
export function catchFall(s: Sim, dt: number) { if (s.wobble <= 0) return; if (s.wobble > 0.85) s.wobble = 0.85; if (s.wobbleT > 1) { s.wobble -= 1.6 * dt; if (s.wobble < 0.05) s.wobble = 0; } }
/** Keeps a lesson fair: no power-ups that bend time or points, and the Flow a signature trick needs is always there. */
export function steady(s: Sim, sig: boolean) { for (const f of s.world.features) if (f.kind === 'power' && !f.done) f.done = f.hidden = true; if (sig && s.mode === 'water' && !s.sig) s.flow = 1; }
