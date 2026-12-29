// One online ride on the player's side: the own ride on the server's clock, and the others as they were a moment ago. No pictures in here.
import { Sim, type Input, type SimEvent } from '../sim/rider.ts';
import { Scorer } from '../sim/score.ts';
import { HZ, keysOf, type Shot } from './protocol.ts';
import { Match, rideOptions, type Course } from './match.ts';
import { Predictor, Remote } from './predict.ts';
import { gearOf } from './kit.ts';
import type { Online } from './client.ts';
import type { RoomDown, RoomState } from './lobby.ts';

export class NetRide {
  readonly course: Course; readonly slot: number; readonly watching: boolean; readonly predict: Predictor; readonly others = new Map<number, Remote>(); readonly end: number; private readonly on: Online; private readonly startAt: number; private waiting = true; private broke = false; /** the newest scores of everyone, by slot */ readonly latest = new Map<number, Shot>(); time = -HZ;
  constructor(on: Online, r: RoomState, slot: number, made?: { sim: Sim; score: Scorer }) {
    const c = r.course!, me = r.seats.find((s) => s.slot === slot) ?? r.seats[0], g = gearOf(me.kit)!; this.on = on; this.course = c; this.slot = slot; this.watching = slot < 0; this.startAt = r.startAt; const sim = made?.sim ?? new Sim(rideOptions(c, g)); this.predict = new Predictor(sim, made?.score ?? new Scorer(g.bonus)); this.end = this.predict.end = new Match(c, []).end;
  }
  /** Fits a room that has started since. */
  static ready(r: RoomState | null): r is RoomState { return !!r?.course && r.phase === 'ride' && r.startAt > 0; }
  /** The match's step at this page's time `now`; below 0 the countdown runs. */
  clock(now: number): number { return (this.time = ((this.on.clock.now(now) - this.startAt) / 1000) * HZ); }
  /** Rides on to the present. `keys` is read once per step, `each` hears every event. Returns how far the next step has begun, 0 to 1. */
  advance(now: number, keys: () => Input, step: (inp: Input) => void, each: (e: SimEvent) => void): number {
    const t = Math.min(this.end, this.clock(now)), p = this.predict; if (this.watching || t <= 0) return 0; void each; let n = 0; while (p.n + 1 <= t && n++ < 240) { const k = keys(); p.keys(k, now); step(k); p.stepped(); }
    const m = p.flush(now); if (m && !this.on.sendKeys(m)) { p.unsent(); this.broke = true; } return Math.max(0, Math.min(1, t - p.n));
  }
  shots(list: Shot[], now: number) { for (const s of list) { this.latest.set(s.slot, s); if (s.slot === this.slot) { if (this.waiting) this.waiting = false; if (this.predict.check(s, now)) this.on.act({ t: 'full' }); } else { const r = this.others.get(s.slot); if (r) r.add(s, this.time); else this.others.set(s.slot, new Remote(s)); } } }
  full(m: Extract<RoomDown, { t: 'full' }>) { if (m.slot !== this.slot) return; if (m.n > this.predict.n + HZ) this.predict.resume(m); else this.predict.correct(m, (k) => keysOf(k)); if (this.broke) { this.broke = false; this.predict.again(m.n); } }
}
