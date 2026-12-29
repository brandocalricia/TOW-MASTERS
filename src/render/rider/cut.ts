/** Which way the board points across the river. It follows the ride at once; only after a bump into the side of something, where the rider's sideways speed turns round in one step, it swings there at the speed of a real board instead of snapping. */
const SWING = 5; // radians a second, steering never needs more than about 2
export function cutOf(r: { cut: number; cutT: number }, s: { mode: string; vu: number; speed: number }, t: number): number {
  const want = s.mode === 'water' ? Math.atan2(s.vu, Math.max(6, s.speed)) * 0.9 : 0, dt = t - r.cutT, water = s.mode === 'water';
  if (!water || r.cutT < 0 || dt < 0 || dt > 0.25) r.cut = want; else { const most = SWING * dt; r.cut += Math.max(-most, Math.min(most, want - r.cut)); }
  r.cutT = water ? t : -1; return r.cut;
}
