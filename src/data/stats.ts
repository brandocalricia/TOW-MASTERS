// Every stat runs 1-10 and drives exactly one obvious thing. Conversions to physics live here only.
export type RideStat = 'edge' | 'pop' | 'spin' | 'stability' | 'glide';
export type BoatStat = 'engine' | 'ballast' | 'tower' | 'hull';
export type RideStats = Record<RideStat, number>;
export type BoatStats = Record<BoatStat, number>;

export const RIDE_STAT_INFO: Record<RideStat, { name: string; what: string }> = {
  edge: { name: 'Edge', what: 'How hard and fast you cut across the water.' },
  pop: { name: 'Pop', what: 'How high you launch.' },
  spin: { name: 'Spin', what: 'How fast you rotate in the air.' },
  stability: { name: 'Stability', what: 'How forgiving your landings are.' },
  glide: { name: 'Glide', what: 'How well you hold speed and float.' },
};
export const BOAT_STAT_INFO: Record<BoatStat, { name: string; what: string }> = {
  engine: { name: 'Engine', what: 'Top speed. Faster runs pay more.' },
  ballast: { name: 'Ballast', what: 'Wake size. Bigger wake, bigger jumps.' },
  tower: { name: 'Tower', what: 'Higher rope point. You hang in the air longer.' },
  hull: { name: 'Hull', what: 'Calmer water and a steadier line. Rough seas push you around less.' },
};

const n = (v: number) => (v - 1) / 9;
export interface Tuning {
  cutMax: number; cutRate: number; popV: number; spinRate: number; flipRate: number;
  landClean: number; landSketchy: number; glideG: number; launchGain: number;
  vStart: number; vTop: number; wakeH: number; ropeG: number;
  /** hull: share of the chop, and of the long swell, that is gone inside the lane */ laneSmooth: number; laneSwell: number;
  /** hull: how much the boat pitches and rolls with the waves, and how much a wave's side pushes the rider off his line */ boatSway: number; drift: number;
}

/** A high tower pulls from above, so even slow rides can finish a 1440 behind the best boats. Degrees per second; below tower 6 it does nothing. */
const towerSpin = (tower: number) => 390 + 182 * Math.min(1, Math.max(0, (tower - 6) / 3));

export function tune(r: RideStats, b: BoatStats): Tuning {
  return {
    cutMax: 7.8 + 4.9 * n(r.edge),
    cutRate: 4.7 + 2.9 * n(r.edge),
    popV: 3.3 + 3.9 * n(r.pop),
    spinRate: Math.max(390 + 350 * n(r.spin), towerSpin(b.tower)) * (Math.PI / 180),
    flipRate: (375 + 260 * n(r.spin)) * (Math.PI / 180),
    landClean: (24 + 14 * n(r.stability)) * (Math.PI / 180),
    landSketchy: (52 + 24 * n(r.stability)) * (Math.PI / 180),
    glideG: 1 - 0.2 * n(r.glide),
    launchGain: 0.92 + 0.12 * n(r.glide),
    vStart: 9.5 + 2.5 * n(b.engine),
    vTop: 13.5 + 9.5 * n(b.engine),
    wakeH: 0.5 + 0.85 * n(b.ballast),
    ropeG: 1 - 0.24 * n(b.tower),
    laneSmooth: 0.72 + 0.25 * n(b.hull),
    laneSwell: 0.45 * n(b.hull),
    boatSway: 0.85 - 0.6 * n(b.hull),
    drift: 2.4 - 1.8 * n(b.hull),
  };
}
