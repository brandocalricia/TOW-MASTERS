// Wake shape behind the boat. u = sideways distance from the boat's line, r = distance behind the stern.
// render/wakeNode.ts is the same maths on the GPU; tests/wake.test.ts guards the numbers here.
import { smoothstep } from '../core/rng.ts';

export const WAKE = { wall0: 1.15, spread: 0.118, inner: 1.15, outer: 0.92, rise0: 1.5, rise1: 7, fade: 62 };

export const wakeWall = (r: number) => WAKE.wall0 + WAKE.spread * r;

export function wakeHeight(u: number, r: number, h: number): number {
  if (r <= 0) return 0;
  const amp = h * smoothstep(WAKE.rise0, WAKE.rise1, r) * Math.exp(-r / WAKE.fade), k = (1 + r * 0.012) * (0.8 + 0.35 * h), c = wakeWall(r);
  // One wall each side, added up. The inner face eases into the outer one, so reflections never show a crease.
  const one = (e: number) => Math.exp(-((e / ((WAKE.inner + (WAKE.outer - WAKE.inner) * smoothstep(-0.9, 0.9, e)) * k)) ** 2));
  const wall = one(u - c) + one(-u - c);
  const trough = Math.exp(-((u / (wakeWall(r) * 0.55)) ** 2)) * -0.14;
  return amp * (wall + trough);
}

/** 1 = flattened glassy lane, 0 = open water. Small chop is multiplied by (1 - lane * smooth). */
export function laneFactor(u: number, r: number): number {
  const wall = wakeWall(r);
  const inside = 1 - smoothstep(wall * 0.92, wall + 2.4, Math.abs(u));
  return inside * smoothstep(-3, 2, r) * Math.exp(-Math.max(0, r - 24) / 55);
}

/** How much of the lane reaches the long swell: 1 in the middle, gone well outside the wake. It lets go more softly than laneFactor and starts
 *  farther behind the boat, because a swell is metres high: a sharp edge would be a step in the sea. The swell is multiplied by (1 - this * laneSwell). */
export const SWELL_LANE = { inner: 0.8, outer: 7, from: 1, to: 13 };
export function swellLane(u: number, r: number): number {
  if (r <= SWELL_LANE.from) return 0; const wall = wakeWall(r);
  return (1 - smoothstep(wall * SWELL_LANE.inner, wall + SWELL_LANE.outer, Math.abs(u))) * smoothstep(SWELL_LANE.from, SWELL_LANE.to, r) * Math.exp(-Math.max(0, r - 24) / 55);
}
