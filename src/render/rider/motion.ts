// The physics between "what the rider wants" and "where the body is": springs with their own speed per body part, seeded jump styles, small living drift.
import { clamp, hash2 } from '../../core/rng.ts';
import { wakeWall } from '../../sim/wake.ts';

/** One damped spring per number. Never explodes, whatever the frame time. `w` = speed (rad/s), `z` = damping (1 = no overshoot). */
export class Springs {
  readonly x: Float64Array; readonly v: Float64Array; readonly w: Float64Array; readonly z: Float64Array;
  constructor(n: number) { this.x = new Float64Array(n); this.v = new Float64Array(n); this.w = new Float64Array(n).fill(18); this.z = new Float64Array(n).fill(0.8); }
  set(i: number, hz: number, z: number) { this.w[i] = hz * Math.PI * 2; this.z[i] = z; }
  put(i: number, x: number) { this.x[i] = x; this.v[i] = 0; }
  step(i: number, to: number, dt: number, stiff = 1): number {
    let n = Math.max(1, Math.ceil(dt * 90)); const h = dt / n, w = this.w[i] * stiff, z = this.z[i]; let x = this.x[i], v = this.v[i];
    for (; n > 0; n--) { v = (v + w * w * h * (to - x)) / (1 + 2 * z * w * h + w * w * h * h); x += v * h; }
    this.v[i] = v; return (this.x[i] = x);
  }
  /** Steps every number of `to` at once into `out`; `direct` ones are only copied. In one loop, so no number leaves a register. */
  run(to: Float64Array, out: Float64Array, direct: Uint8Array, dt: number, stiff: number) {
    const m = Math.max(1, Math.ceil(dt * 90)), h = dt / m; for (let i = 0; i < to.length; i++) { const T = to[i]; if (direct[i]) { out[i] = T; continue; } const w = this.w[i] * stiff, z = this.z[i], q = 1 + 2 * z * w * h + w * w * h * h; let x = this.x[i], v = this.v[i];
      for (let n = m; n > 0; n--) { v = (v + w * w * h * (T - x)) / q; x += v * h; } this.v[i] = v; this.x[i] = x; out[i] = x; }
  }
}
/** Slow, smooth, never repeating: -1.6..1.6. Each body part passes its own k, so no two move together. */
export const drift = (k: number, t: number) => Math.sin(t * (2.6 + ((k * 0.754877) % 1) * 2.4) + k * 1.7) + 0.6 * Math.sin(t * (5.1 + ((k * 0.569841) % 1) * 2.2) + k * 4.1);
/** The same for a whole list: adds amp * size * drift to the numbers `at` of `out`. */
export function drifts(out: Float64Array, at: Uint8Array, amp: Float64Array, size: number, t: number) { for (let i = 0; i < at.length; i++) { const k = at[i]; out[k] += amp[i] * size * (Math.sin(t * (2.6 + ((k * 0.754877) % 1) * 2.4) + k * 1.7) + 0.6 * Math.sin(t * (5.1 + ((k * 0.569841) % 1) * 2.2) + k * 4.1)); } }

/** What makes this jump different from the last one. All numbers -1..1 or 0..1 from a seed. */
export interface Style { tuck: number; bone: number; twist: number; arm: number; free: boolean; chest: number; early: number; fold: number; poke: number; phase: number }
export const newStyle = (): Style => ({ tuck: 0, bone: 0, twist: 0, arm: 0, free: false, chest: 0, early: 0, fold: 0, poke: 0, phase: 0 });
export function rollStyle(s: Style, seed: number, n: number) {
  let k = 0; const r = () => (hash2(seed + n * 7919, ++k * 104729) & 0xffff) / 65535, b = () => r() * 2 - 1;
  s.tuck = b(); s.bone = b(); s.twist = b(); s.arm = b(); s.free = r() < 0.62; s.chest = b(); s.early = b(); s.fold = b(); s.poke = b(); s.phase = r() * 40;
}

/** The legs as a weight on two springy pillars. `h` = height of the hips over the deck, in standing heights. */
export class Legs {
  h = 0.82; v = 0; private vy = 0; private air = false;
  reset(vy: number) { this.v = 0; this.vy = vy; this.air = false; }
  /** goal = height the muscles aim for; vy = vertical speed of the ride; hip = standing hip height (m) */
  step(goal: number, vy: number, inAir: boolean, dt: number, hip: number, lo: number, hi: number, hz: number) {
    if (dt < 1e-5) return; const dv = clamp(vy - this.vy, -11, 11); this.vy = vy;
    // the ride is pushed up or drops away, the body wants to keep going: that is what bends the knees
    if (!inAir || !this.air) { if (inAir) this.v = Math.max(this.v, 0) + 1.7 / hip; else this.v -= (dv * (this.air ? 0.8 : 0.85)) / hip; } this.air = inAir;
    let n = Math.max(1, Math.ceil(dt * 120)); const s = dt / n; for (; n > 0; n--) {
      const w = hz * 6.2832, squash = Math.max(0, lo + 0.1 - this.h); // muscles push back harder the deeper they are bent
      this.v = (this.v + s * (w * w * (goal - this.h) + squash * 900)) / (1 + 2 * 0.82 * w * s + w * w * s * s + squash * 60 * s); this.h += this.v * s;
      if (this.h < lo) { this.h = lo; if (this.v < 0) this.v = 0; } else if (this.h > hi) { this.h = hi; if (this.v > 0) this.v = 0; }
    }
  }
}
/** Seconds until the ride is expected to leave the water, or 9 when nothing is coming. Reads the world, changes nothing.
 *  Wake: only while the jump is loaded. Ramp: always, since its end throws the rider anyway. back = metres behind the stern. */
export function takeoffIn(u: number, vu: number, d: number, back: number, speed: number, loaded: boolean, features: readonly { kind: string; d: number; len: number; u: number; w: number }[]): number {
  let t = 9; for (let i = 0; i < features.length; i++) { const f = features[i]; if (f.d - 15 > d) break; if (f.kind === 'ramp' && d > f.d - f.len / 2 && d < f.d + f.len / 2 && Math.abs(u - f.u) < f.w / 2 + 0.25) t = (f.d + f.len / 2 - d) / Math.max(4, speed); }
  if (loaded && Math.abs(vu) > 1.5) { const wall = wakeWall(back), out = u * vu > 0, gap = out ? wall - Math.abs(u) : Math.abs(u) - wall; if (gap > -0.25) t = Math.min(t, Math.max(0, gap) / Math.abs(vu)); }
  return t;
}
