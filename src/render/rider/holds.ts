// Where a body really sits, stands and holds on to the rides that are not boards. Ride space, metres: forward = -z, right = +x. Measured on the models (tools/rider/shape.ts).
import type { RideId } from '../../data/gear.ts';
export type P3 = readonly [number, number, number];
/** How the body moves for a trick: hips (right, up, back), pelvis and spine as in Pose. rp, + = nose up; rr, + = right side up. */
export interface Lean { hip?: P3; h?: number; pp?: number; sb?: number; ss?: number; st?: number; rp?: number; rr?: number; /** the feet step to other places */ feet?: readonly [P3, P3] }
/** One hand on the ride. */
export interface Grip extends Lean { side: 'L' | 'R'; at: P3; /** where the palm looks */ in: P3 }
/** A press or butter: the whole ride tips, the body answers. */
export interface Press extends Lean { grip?: Grip }
/** A signature trick with the ride under the rider: hips go to a point, feet to two points or free, the ride may turn on its own. */
export interface Solo { hip: P3; feet?: readonly [P3, P3]; byaw?: number; btip?: number; pp?: number; sb?: number; /** the ride sinks this far below */ drop?: number; spin?: 'yaw' | 'roll' | 'pitch'; turns?: number; /** shorter steps, where walls stand close */ stride?: number }
export interface Hold {
  feet: readonly [P3, P3]; /** hip joints when sitting or kneeling; standing rides use the height of the pose */ hip?: P3; /** knees: outward pull */ k: number; /** lowest crouch in the air (standing) */ low?: number; /** the feet slide along when the hips do */ scoot?: boolean; /** height of the rope handle over the hips (m), where a rim or a cushion is in the way */ bar?: number; /** a wall round the rider that arms go over, never through: half width, half length, height of the clear air above it */ wall?: P3; /** standing inside walls: the hips stay this far (right, back) from the middle, or rise over this height */ room?: P3; /** the wall is a box, not an oval */ box?: boolean; /** half length and height (m): the room it needs when it swings round the rider in the Helicopter; a minus sends it round the back, away from legs that hang over its front */ size?: readonly [number, number]; /** how steeply it comes out of the water when getting up (radians) */ rise?: number; /** how far the ride falls away while legs pass over it in a signature trick */ gap?: number; /** middle of the ride, for turning */ mid: P3;
  /** a foot that leaves its place or comes back swings this way round the ride (right foot; the left one mirrored) */ way?: P3;
  /** the free hand holds on here through jumps and on rails */ air?: { L: Grip; R: Grip }; grab: { indy: Grip; melon: Grip; tail: Grip; nose: Grip }; press: { nosepress: Press; tailpress: Press; butterL: Press; butterR: Press }; solo: Partial<Record<string, Solo>>;
}
const D: P3 = [0, -1, 0], pair = (x: number, y: number, z: number): readonly [P3, P3] => [[-x, y, z], [x, y, z]], flip = (p: P3): P3 => [-p[0], p[1], p[2]], neg = (x: number | undefined) => (x === undefined ? undefined : -x);
const mirrorL = <T extends Lean>(g: T): T => ({ ...g, hip: g.hip && flip(g.hip), ss: neg(g.ss), st: neg(g.st), rr: neg(g.rr), feet: g.feet && [flip(g.feet[1]), flip(g.feet[0])] });
const mirror = (g: Grip): Grip => ({ ...mirrorL(g), side: g.side === 'L' ? 'R' : 'L', at: flip(g.at), in: flip(g.in) });
const mirrorP = (p: Press): Press => ({ ...mirrorL(p), grip: p.grip && mirror(p.grip) });

const couchArm: Grip = { side: 'R', at: [0.8, 0.635, -0.14], in: D, hip: [0.3, 0.04, 0], ss: 0.42, sb: 0.12, pp: 0.05, st: -0.1 };
const couchLean: Press = { hip: [0.34, 0.01, 0], ss: 0.36, st: -0.35, sb: 0.12, rr: 0.12, grip: couchArm };
const tubRim: Grip = { side: 'R', at: [0.4, 0.64, -0.06], in: D, hip: [0.05, 0.05, -0.04], ss: 0.2, sb: 0.1, pp: 0 };
const tubLean: Press = { hip: [0.06, 0.03, 0], ss: 0.3, st: -0.3, rr: 0.14, grip: tubRim };
const seat: Grip = { side: 'R', at: [0.19, 0.7, 0.12], in: [-0.7, -0.7, 0], ss: 0.22, sb: 0.2, pp: 0.05 };
const bars: Grip = { side: 'R', at: [0.3, 0.98, -0.38], in: D, sb: 0.2, pp: 0.12 };
const sharkLean: Press = { hip: [0.04, 0.02, 0.05], ss: 0.3, st: -0.35, rr: 0.16, grip: { ...seat, at: [0.18, 0.72, 0.2], hip: [0.04, 0.02, 0] } };
const rail: Grip = { side: 'R', at: [0.265, 0.95, -0.02], in: D, h: 0.7, ss: 0.16, sb: 0.26, pp: 0.2 }, sideRail: Grip = { ...rail, at: [0.255, 0.94, -0.16], ss: 0.3 };
const cartLean: Press = { h: 0.72, rr: 0.12, ss: 0.2, st: -0.25, sb: 0.2, grip: rail };
const kneeEdge: Grip = { side: 'R', at: [0.265, 0.05, 0.14], in: [-0.8, 0.5, 0], hip: [0.1, 0.02, 0], ss: 0.6, sb: 0.5, pp: 0.12, rr: 0.18 };
const kneeLean: Press = { hip: [0.03, 0.03, 0.02], ss: 0.3, st: -0.45, sb: 0.12, rr: 0.1, rp: 0.08 };
const tubSide: Grip = { ...tubRim, at: [0.4, 0.64, -0.2], hip: [0.1, 0.05, -0.04], ss: 0.42 };

export const HOLDS: Partial<Record<RideId, Hold>> = {
  couch: {
    size: [-0.65, 0.95], feet: pair(0.13, 0.1, -0.53), hip: [0, 0.57, -0.1], k: 0.12, bar: 0.3, gap: 0.16, scoot: true, way: [0, 0, -0.34], mid: [0, 0.42, 0],
    air: { R: { side: 'R', at: [0.36, 0.44, -0.36], in: D, sb: 0.2, ss: 0.1, hip: [0.04, 0, 0] }, L: { side: 'L', at: [-0.36, 0.44, -0.36], in: D, sb: 0.2, ss: -0.1, hip: [-0.04, 0, 0] } },
    grab: { indy: couchArm, melon: { ...mirror(couchArm), at: [-0.8, 0.7, -0.14] }, tail: { side: 'R', at: [0.46, 0.89, 0.27], in: D, hip: [0, 0.04, 0.02], ss: 0.12, sb: -0.05, pp: -0.14, st: -0.55 }, nose: { side: 'L', at: [-0.22, 0.4, -0.41], in: [0, 0, 1], sb: 0.62, pp: 0.3, hip: [0, 0.01, -0.02], st: 0.1 } },
    press: { nosepress: { hip: [0, 0.03, -0.06], rp: -0.2, pp: -0.2, sb: 0.02 }, tailpress: { hip: [0, 0.01, 0], rp: 0.24, pp: -0.16, sb: 0.2, feet: pair(0.13, 0.26, -0.63) }, butterR: { ...mirrorP(couchLean), grip: { ...mirror(couchArm), at: [-0.8, 0.7, -0.14] } }, butterL: couchLean },
    solo: { starfish: { hip: [0, 1.5, -0.1], drop: 0.3, spin: 'yaw', turns: 1 }, lawnchair: { hip: [-0.02, 0.6, -0.14], byaw: 1.5708, btip: -1.0 }, superman: { hip: [0, 1.32, -0.15], drop: 0.2 }, coffin: { hip: [0.02, 0.84, -0.16], byaw: 1.5708, btip: -1.5 }, moonwalk: { hip: [0, 1.38, -0.28], stride: 0.7 }, airguitar: { hip: [0, 1.16, -0.12], feet: [[-0.26, 0.485, -0.24], [0.3, 0.485, -0.06]] }, boardflip: { hip: [0, 1.75, -0.05], drop: 0.35, spin: 'pitch', turns: 1 } },
  },
  bathtub: {
    size: [0.94, 0.87], feet: pair(0.13, 0.29, -0.36), hip: [0, 0.43, 0.26], k: 0.16, bar: 0.4, wall: [0.4, 0.74, 0.77], way: [0, 0.3, 0], mid: [0, 0.4, 0],
    air: { R: tubRim, L: mirror(tubRim) },
    grab: { indy: tubSide, melon: mirror(tubSide), tail: { side: 'R', at: [0.22, 0.74, 0.66], in: D, hip: [0, 0.08, 0.02], ss: 0.1, sb: -0.18, pp: -0.2, st: -0.75 }, nose: { side: 'L', at: [-0.17, 0.65, -0.7], in: D, hip: [0, 0.16, -0.3], sb: 0.6, pp: 0.38 } },
    press: { nosepress: { hip: [0, 0.03, -0.12], rp: -0.22, pp: -0.16, sb: 0.05 }, tailpress: { hip: [0, 0.06, -0.1], rp: 0.26, pp: -0.3, sb: 0.24, feet: [[-0.32, 0.65, -0.46], [0.32, 0.65, -0.46]] }, butterR: mirrorP(tubLean), butterL: tubLean },
    solo: { starfish: { hip: [0, 1.42, 0], drop: 0.3, spin: 'yaw', turns: 1 }, lawnchair: { hip: [0, 0.42, 0.18], btip: -0.62, feet: [[-0.33, 0.65, -0.44], [0.33, 0.65, -0.44]] }, superman: { hip: [0, 1.14, -0.05], drop: 0.2 }, coffin: { hip: [0, 0.86, 0.02], btip: -1.5 }, moonwalk: { hip: [0, 1.12, 0.02] }, airguitar: { hip: [0, 1.03, 0.0], feet: [[-0.13, 0.29, -0.2], [0.13, 0.29, 0.2]] }, boardflip: { hip: [0, 1.65, 0], drop: 0.4, spin: 'roll', turns: 2 } },
  },
  shark: {
    size: [1.9, 1.08], feet: pair(0.45, 0.29, -0.1), hip: [0, 0.84, 0.06], k: 1.5, way: [0.3, 0.05, 0], mid: [0, 0.45, 0],
    air: { R: bars, L: mirror(bars) },
    grab: { indy: seat, melon: mirror(seat), tail: { side: 'R', at: [0.03, 0.88, 0.62], in: [-1, 0, 0.2], hip: [-0.02, 0.02, 0.05], sb: -0.1, pp: -0.15, ss: 0.12, st: -0.85 }, nose: { ...mirror(bars), hip: [0, 0.16, 0.05], sb: 0.34, pp: 0.3, rp: 0.14 } },
    press: { nosepress: { hip: [0, 0.03, -0.1], rp: -0.2, pp: -0.15, sb: 0.1 }, tailpress: { hip: [0, 0.01, 0.08], rp: 0.28, pp: 0.12, sb: 0.26 }, butterR: mirrorP(sharkLean), butterL: sharkLean },
    solo: { starfish: { hip: [0, 1.75, 0], drop: 0.3, spin: 'yaw', turns: 1 }, lawnchair: { hip: [0, 0.86, 0.02], btip: -0.72, feet: [[-0.16, 1.0, -0.42], [0.2, 1.0, -0.4]] }, superman: { hip: [0, 1.4, -0.05], drop: 0.2 }, coffin: { hip: [0, 1.22, 0.05], btip: -1.5 }, moonwalk: { hip: [0, 1.56, 0.08] }, airguitar: { hip: [0, 1.46, 0.05], feet: [[-0.1, 0.76, -0.2], [0.1, 0.76, 0.24]] }, boardflip: { hip: [0, 1.85, 0], drop: 0.45, spin: 'roll', turns: 2 } },
  },
  piano: {
    size: [1.1, 1.5], feet: pair(0.17, 0.988, 0.24), k: 0.2, low: 0.62, bar: 0.22, gap: 0.34, rise: 0.26, mid: [0, 0.8, 0.1],
    grab: { indy: { side: 'R', at: [0.375, 1.42, -0.3], in: [-1, 0, 0], h: 0.64, sb: 0.35, pp: 0.25, ss: 0.12 }, melon: { side: 'L', at: [-0.38, 1.27, -0.13], in: [0, 0, -1], h: 0.6, sb: 0.36, pp: 0.25, ss: -0.15 }, tail: { side: 'R', at: [0.2, 0.965, 0.63], in: [0, -0.4, -1], h: 0.45, sb: 0.5, pp: 0.1, ss: 0.5, st: -0.55, hip: [0.1, 0, 0.1] }, nose: { side: 'L', at: [-0.05, 1.5, -0.13], in: [0, 0, -1], h: 0.68, sb: 0.34, pp: 0.25 } },
    press: { nosepress: { h: 0.74, hip: [0, 0, -0.02], rp: -0.16, sb: 0.1, pp: 0.05 }, tailpress: { h: 0.72, hip: [0, 0, 0.12], rp: 0.2, sb: 0.3, pp: 0.2 }, butterL: { h: 0.68, rr: 0.1, st: -0.3, ss: 0.15 }, butterR: { h: 0.68, rr: -0.1, st: 0.3, ss: -0.15 } },
    solo: { starfish: { hip: [0, 2.7, 0.1], drop: 0.35, spin: 'yaw', turns: 1 }, lawnchair: { hip: [0.12, 1.12, 0.3], byaw: 1.5708, btip: -1.05 }, superman: { hip: [0, 2.15, 0.25], drop: 0.15 }, coffin: { hip: [0, 1.22, 0.26], byaw: 1.5708, btip: -1.5 }, moonwalk: { hip: [0, 1.8, 0.24] }, airguitar: { hip: [0, 1.62, 0.26], feet: [[-0.24, 0.988, 0.1], [0.22, 0.988, 0.42]] }, boardflip: { hip: [0, 2.6, 0.1], drop: 0.45, spin: 'yaw', turns: 2 } },
  },
  trolley: {
    size: [0.8, 1.1], feet: pair(0.12, 0.44, 0.02), k: 0, low: 0.72, mid: [0, 0.55, 0], wall: [0.27, 0.5, 1.02], box: true, gap: 0.26, room: [0.1, 1.14, 0.36],
    air: { R: rail, L: mirror(rail) },
    grab: { indy: sideRail, melon: mirror(sideRail), tail: { side: 'R', at: [0.1, 1.05, 0.57], in: D, h: 0.74, sb: 0.12, pp: 0, ss: 0.2, st: -0.75, hip: [0, 0, 0.08] }, nose: { side: 'L', at: [-0.1, 0.93, -0.56], in: D, h: 0.72, sb: 0.55, pp: 0.4, hip: [0, 0, -0.06] } },
    press: { nosepress: { h: 0.76, hip: [0, 0, -0.06], rp: -0.22, sb: 0.12, pp: 0.05 }, tailpress: { h: 0.76, hip: [0, 0, 0.12], rp: 0.27, sb: 0.26, pp: 0.2 }, butterL: cartLean, butterR: mirrorP(cartLean) },
    solo: { starfish: { hip: [0, 1.85, 0], drop: 0.3, spin: 'yaw', turns: 2 }, lawnchair: { hip: [-0.09, 1.09, 0.3], btip: -0.45, feet: [[-0.12, 0.9, -0.45], [0.12, 0.9, -0.45]] }, superman: { hip: [0, 1.45, 0], drop: 0.2 }, coffin: { hip: [0, 1.16, 0.02], btip: -1.5 }, moonwalk: { hip: [0, 1.26, -0.02], stride: 0.55 }, airguitar: { hip: [0, 1.1, 0.04], feet: [[-0.1, 0.44, -0.12], [0.1, 0.44, 0.2]] }, boardflip: { hip: [0, 1.95, 0], drop: 0.45, spin: 'roll', turns: 2 } },
  },
  saucer: {
    size: [0.89, 1.03], feet: pair(0.16, 0.4, 0.14), k: 0, low: 0.62, gap: 0.32, mid: [0, 0.25, 0],
    air: { R: { side: 'R', at: [0.17, 0.86, -0.14], in: D, h: 0.64, sb: 0.3, pp: 0.22 }, L: { side: 'L', at: [-0.17, 0.86, -0.14], in: D, h: 0.64, sb: 0.3, pp: 0.22 } },
    grab: { indy: { side: 'R', at: [0.66, 0.31, 0.12], in: D, h: 0.42, hip: [0.16, 0, 0.06], ss: 0.6, sb: 0.5, pp: 0.2, feet: [[0, 0.39, 0.22], [0.36, 0.36, 0.36]] }, melon: { side: 'L', at: [-0.66, 0.31, 0.12], in: D, h: 0.42, hip: [-0.16, 0, 0.06], ss: -0.6, sb: 0.5, pp: 0.2, feet: [[-0.36, 0.36, 0.36], [0, 0.39, 0.22]] }, tail: { side: 'R', at: [0.08, 0.3, 0.72], in: D, feet: [[-0.16, 0.38, 0.26], [0.16, 0.37, 0.34]], h: 0.42, hip: [0.1, 0, 0.14], ss: 0.6, sb: 0.35, pp: -0.1, st: -0.6 }, nose: { side: 'L', at: [-0.04, 0.88, -0.28], in: D, h: 0.62, sb: 0.4, pp: 0.35 } },
    press: { nosepress: { h: 0.74, hip: [0, 0, 0], rp: -0.24, sb: 0.12, pp: 0.05 }, tailpress: { h: 0.7, hip: [0, 0, 0.12], rp: 0.3, sb: 0.28, pp: 0.2 }, butterL: { h: 0.7, rr: 0.18, st: -0.35, ss: 0.2, hip: [0.02, 0, 0.12] }, butterR: { h: 0.7, rr: -0.18, st: 0.35, ss: -0.2, hip: [-0.02, 0, 0.12] } },
    solo: { starfish: { hip: [0, 1.75, 0], drop: 0.3, spin: 'yaw', turns: 3 }, lawnchair: { hip: [0, 0.5, 0.42], btip: -0.95, feet: [[-0.1, 0.92, -0.26], [0.1, 0.92, -0.26]] }, superman: { hip: [0, 1.3, 0.05], drop: 0.2 }, coffin: { hip: [0, 1.1, 0.1], btip: -1.5 }, moonwalk: { hip: [0, 1.22, 0.3] }, airguitar: { hip: [0, 1.06, 0.2], feet: [[-0.18, 0.4, 0.05], [0.2, 0.38, 0.38]] }, boardflip: { hip: [0, 1.75, 0], drop: 0.45, spin: 'yaw', turns: 4 } },
  },
  kneeboard: {
    size: [0.64, 0.15], feet: pair(0.12, 0.066, 0.01), hip: [0, 0.29, 0.31], k: 0.1, gap: 0.34, mid: [0, 0.08, 0],
    grab: { indy: kneeEdge, melon: mirror(kneeEdge), tail: { side: 'R', at: [0.12, 0.05, 0.58], in: [0, 0.3, -1], hip: [0.05, 0.03, 0.02], ss: 0.5, sb: 0.1, pp: -0.4, st: -0.7, rp: 0.3 }, nose: { side: 'L', at: [-0.08, 0.13, -0.6], in: [0, -0.2, 1], hip: [-0.05, 0.08, 0.07], sb: 0.98, pp: 0.62, rp: -0.1 } },
    press: { nosepress: { hip: [0, 0.05, 0], rp: -0.22, sb: 0.42, pp: 0.24 }, tailpress: { hip: [0, 0.01, 0.06], rp: 0.32, sb: 0.12, pp: 0.02 }, butterL: kneeLean, butterR: mirrorP(kneeLean) },
    solo: { starfish: { hip: [0, 1.25, 0.1], drop: 0.35, spin: 'yaw', turns: 2 }, lawnchair: { hip: [0, 0.25, 0.22], btip: -1.0 }, superman: { hip: [0, 0.72, 0.1], drop: 0.12 }, coffin: { hip: [0, 0.52, 0.05], btip: -1.5 }, moonwalk: { hip: [0, 1.16, 0.1] }, boardflip: { hip: [0, 1.05, 0.1], drop: 0.35, spin: 'roll', turns: 3 } },
  },
};
