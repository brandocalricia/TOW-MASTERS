// Autopilot rider. It presses the same buttons a player does, with human-like delay and mistakes.
import { mulberry32, type Rng, clamp } from '../core/rng.ts';
import { noInput, type Input, type Sim } from './rider.ts';
import { World } from './world.ts';
import { wakeWall } from './wake.ts';

export interface Skill { name: string; react: number; timing: number; ambition: number; miss: number; greed: number; dodge: number; /** seconds of just riding along after each jump */ lazy?: number; /** straight jumps, a half turn now and then, no grabs */ plain?: boolean }
export const SKILLS: Record<'weak' | 'average' | 'strong', Skill> = {
  weak: { name: 'weak', react: 0.42, timing: 0.17, ambition: 0.2, miss: 0.13, greed: 0.17, dodge: 1.0 },
  average: { name: 'average', react: 0.28, timing: 0.095, ambition: 0.52, miss: 0.045, greed: 0.085, dodge: 1.5 },
  strong: { name: 'strong', react: 0.18, timing: 0.045, ambition: 0.88, miss: 0.01, greed: 0.02, dodge: 2.1 },
};
/** Online there is one more: company for somebody on their first rides. */
export const COMPANY = { ...SKILLS, first: { name: 'first', react: 0.6, timing: 0.3, ambition: 0, miss: 0.4, greed: 0.2, dodge: 0.9, lazy: 9 } as Skill };

export class Bot {
  private r: Rng; private inp: Input = noInput(); private side = 1; private phase: 'out' | 'in' | 'rest' = 'out'; private outU = 9;
  private plan = { yaw: 0, flip: 0, grab: 0, late: 0, pass: false, sig: false, set: false }; private next = 0; private rest = 0; private popAt = 0; private ignored = new Set<number>(); private seen = new Set<number>(); private popU = 0; private wobbleSeen = 0; private surf = 0; private target: number | null = null;
  readonly k: Skill;
  /** mix: half of them start to the left, so that several never ride as if tied together */
  constructor(k: Skill, seed: number, mix = false) { this.k = k; this.r = mulberry32(seed * 31 + 7); if (mix && this.r() < 0.5) this.side = -1; if (k.lazy) { this.phase = 'rest'; this.rest = k.lazy * (0.5 + this.r() * 0.6); } /* finds its feet first */ }
  private gauss() { return (this.r() + this.r() + this.r() - 1.5) / 0.75; }

  step(s: Sim): Input {
    const i = this.inp, k = this.k;
    if (s.mode === 'air') return this.air(s);
    this.plan.set = false;
    i.left = i.right = i.fwd = i.back = i.gUp = i.gDown = i.gLeft = i.gRight = i.alt = i.sig = false;
    if (s.mode === 'rail') {
      if (s.railT > k.react * 0.6) { const lead = s.railB + s.railBV * 0.12; i.left = lead > 0.12 + k.timing; i.right = lead < -0.12 - k.timing; }
      i.jump = !!s.rail && s.d > s.rail.d + s.rail.len / 2 - 5 && s.d < s.rail.d + s.rail.len / 2 - 1.2; return i;
    }
    if (s.mode === 'fall') { i.jump = false; return i; }
    if (s.wobble > 0) { this.wobbleSeen += 1 / 120; if (this.wobbleSeen > k.react) { i.left = s.wobbleDir > 0; i.right = !i.left; } i.jump = false; return i; }
    this.wobbleSeen = 0;

    let want = this.goal(s);
    // hazards ahead, seen after a reaction delay; sometimes one is misjudged
    let avoid = 0, best = 1e9;
    for (const f of s.world.features) {
      if (f.kind !== 'solid' || f.done || f.d < s.d - 1) continue;
      const tt = (f.d - s.d) / s.speed;
      if (tt > k.dodge + 0.6) break;
      if (tt > k.dodge + (f.skin === 'ferry' ? 0.6 : 0)) continue; // nobody overlooks a lit ferry, and going round it takes longer
      if (!this.seen.has(f.id)) { this.seen.add(f.id); if (this.r() < k.miss) this.ignored.add(f.id); }
      if (this.ignored.has(f.id)) continue;
      const fu = World.offsetAt(f, f.d + 20), need = f.r + 1.3;
      const at = clamp(s.u + s.vu * Math.min(tt, 0.55), -14, 14);
      if (Math.abs(at - fu) < need && tt < best) { best = tt; const right = fu + need, left = fu - need; avoid = (right < 12.5 && (Math.abs(right - s.u) < Math.abs(left - s.u) || left < -12.5)) ? 1 : -1; }
    }
    // rails and ramps are walls from the side: do not cut across one that is not the target
    if (!avoid) for (const f of s.world.features) {
      const tt = (f.d - f.len / 2 - s.d) / s.speed; if (tt > Math.min(1, k.dodge)) break;
      if ((f.kind !== 'rail' && f.kind !== 'ramp') || f.id === this.target || s.d > f.d + f.len / 2) continue;
      if (!this.seen.has(-f.id)) { this.seen.add(-f.id); if (this.r() < k.miss) this.ignored.add(f.id); } if (this.ignored.has(f.id)) continue;
      const need = (f.kind === 'ramp' ? f.w / 2 : 0.4) + 0.9, off = s.u - f.u, side = Math.sign(off) || 1, at = off + s.vu * 0.45;
      if (Math.abs(at) < need || at * side < 0) { if (Math.abs(off) > need && Math.abs(s.vu) < 1.5) { i.left = i.right = i.jump = false; this.phase = 'rest'; this.rest = 0.4; return i; } avoid = side; break; }
    }
    if (avoid) { i.jump = false; i.right = avoid > 0; i.left = !i.right; this.phase = 'rest'; this.rest = 0.5; this.side = avoid; return this.hands(s, i); }
    const du = want - s.u;
    if (Math.abs(du) > 0.45) { i.right = du > 0; i.left = !i.right; }

    // pop timing at the wake crest or a ramp lip
    const ramp = this.target !== null ? s.world.features.find((f) => f.id === this.target) : undefined;
    if (ramp && Math.abs(s.u - ramp.u) < 2) {
      const lip = ramp.kind === 'ramp' ? ramp.d + ramp.len / 2 : ramp.d - ramp.len / 2 - s.speed * 0.32;
      const tt = (lip - s.d) / s.speed;
      i.jump = tt < 0.6 && tt > 0.03 + this.popAt; if (tt < -0.2) this.target = null;
    } else if (this.phase === 'in') {
      const wall = wakeWall(s.r), toWall = Math.abs(s.u) - wall, tt = toWall / Math.max(1, Math.abs(s.vu));
      i.jump = tt < 0.55 && tt > this.popAt;
    } else i.jump = false;
    if (i.jump && !s.loading && this.landsOnHazard(s)) { i.jump = false; this.phase = 'rest'; this.rest = 0.5; this.target = null; }
    if (this.surf > 0 && !i.jump && this.phase === 'out' && s.lastAirSince < 1.2) { this.surf -= 1 / 120; i.gDown = true; }
    return this.hands(s, i);
  }

  /** From one key to the other a hand needs a moment, so a hard lean is let go before it is reversed. */
  private hands(s: Sim, i: Input): Input { if ((i.right && s.edge < -0.4) || (i.left && s.edge > 0.4)) i.left = i.right = false; return i; }

  /** Looks where the jump would come down. Better riders judge it more reliably. */
  private landsOnHazard(s: Sim): boolean {
    if (this.r() > 0.25 + this.k.ambition * 0.8) return false;
    const air = 2 * (s.tun.popV * 0.9 + 3 + s.tun.wakeH * 2.5) / s.gravity();
    for (const f of s.world.features) {
      if (f.kind !== 'solid' || f.done) continue;
      const tt = (f.d - s.d) / s.speed; if (tt > air + 1.1) break; if (tt < air * 0.55) continue;
      if (Math.abs(s.u + s.vu * Math.min(tt, air) * 0.9 - World.offsetAt(f, f.d + 20)) < f.r + 1.8) return true;
    }
    return false;
  }

  private goal(s: Sim): number {
    if (this.target === null) for (const f of s.world.features) {
      if (f.d < s.d + 12 || f.done || f.d > s.d + s.speed * 3) continue;
      if ((f.kind === 'ramp' || (f.kind === 'rail' && this.k.ambition > 0.3)) && Math.abs(f.u - s.u) < 7 && !this.seen.has(f.id)) { this.seen.add(f.id); if (this.r() < 0.35 + this.k.ambition * 0.5) { this.target = f.id; this.popAt = this.gauss() * this.k.timing * 0.5; break; } }
    }
    if (this.target !== null) { const f = s.world.features.find((q) => q.id === this.target); if (f && f.d + f.len / 2 > s.d - 1) return f.u; this.target = null; }
    if (this.phase === 'rest') { this.rest -= 1 / 120; if (this.rest <= 0) { this.phase = 'out'; this.side = s.u >= 0 ? 1 : -1; this.outU = 7.5 + this.r() * 3.5; } return s.u; }
    if (this.phase === 'out') {
      if (s.u * this.side > this.outU) { this.phase = 'in'; this.popAt = this.gauss() * this.k.timing + 0.02; }
      return this.side * (this.outU + 1.5);
    }
    if (s.u * this.side < -this.outU * 0.6 || (s.u * this.side < 0 && !this.inp.jump)) { this.phase = 'rest'; this.rest = (1 - this.k.ambition) * 1.6 * this.r() + (this.k.lazy ?? 0); }
    return -this.side * 9;
  }

  private air(s: Sim): Input {
    const i = this.inp, k = this.k, p = this.plan;
    i.jump = false; i.alt = false; i.sig = false;
    const T = s.tun;
    if (!p.set) {
      p.set = true; this.phase = 'rest'; this.rest = 0.35 + (1 - k.ambition) * this.r() + (k.lazy ?? 0); this.side = s.vu >= 0 ? 1 : -1; this.target = null; this.surf = this.r() < k.ambition ? 0.6 : 0;
      const time = s.timeToLand() - 0.12;
      const over = this.r() < k.greed ? 1.5 : 0.62 + 0.3 * k.ambition; // greed = trying more than fits
      const maxSpin = Math.floor((time * T.spinRate * over) / Math.PI), maxFlip = Math.floor((time * T.flipRate * over) / (Math.PI * 2));
      const roll = this.r();
      p.yaw = 0; p.flip = 0; p.grab = 0; p.pass = false; p.sig = s.flow >= 1 && this.r() < k.ambition;
      if (roll < k.ambition * 0.35 && maxFlip > 0) { p.flip = (this.r() < 0.5 ? -1 : 1) * Math.max(1, Math.min(maxFlip, 1 + Math.floor(this.r() * 2.2))); if (this.r() < k.ambition * 0.6) p.yaw = (this.r() < 0.5 ? -1 : 1) * Math.min(maxSpin, 2); }
      else if (roll < 0.2 + k.ambition * 0.8) p.yaw = (this.r() < 0.5 ? -1 : 1) * Math.max(0, Math.min(maxSpin, 1 + Math.floor(this.r() * maxSpin * 1.2)));
      if (this.r() < 0.3 + k.ambition * 0.5) p.grab = 1 + Math.floor(this.r() * 4);
      if (k.plain) { p.flip = p.grab = 0; p.yaw = roll < 0.05 ? Math.sign(p.yaw || 1) : 0; }
      p.pass = Math.abs(p.yaw) >= 2 && this.r() < k.ambition * 0.5; p.late = this.gauss() * k.timing;
    }
    if (p.sig && s.airT > 0.08) { i.sig = true; p.sig = false; p.yaw = 0; p.flip = 0; p.grab = 0; }
    const rel = Math.PI * 0.62 - p.late * T.spinRate, yawLeft = Math.abs(p.yaw) * Math.PI - Math.abs(s.yaw);
    const hold = s.airT > 0.02 && p.yaw !== 0 && yawLeft > rel;
    i.right = hold && p.yaw > 0; i.left = hold && p.yaw < 0;
    const flipLeft = Math.abs(p.flip) * Math.PI * 2 - Math.abs(s.flip), fh = p.flip !== 0 && flipLeft > Math.PI * 1.1 - p.late * T.flipRate;
    i.fwd = fh && p.flip > 0; i.back = fh && p.flip < 0;
    const gOn = p.grab > 0 && s.airT > 0.15 && s.timeToLand() > 0.22 + p.late;
    i.gUp = gOn && p.grab === 1; i.gDown = gOn && p.grab === 2; i.gLeft = gOn && p.grab === 3; i.gRight = gOn && p.grab === 4;
    i.alt = p.pass && Math.abs(s.yaw) > 1.5 && s.passes === 0;
    return i;
  }
}
