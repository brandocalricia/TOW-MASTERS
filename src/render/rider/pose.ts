// Turns the simulation's rider state into a full-body pose. Three layers, no clips, no allocation per frame:
//   1. goal: what the rider is trying to do right now (stance, pop, gather, float, reach, absorb, grab ...)
//   2. pose: every number chases its goal on its own spring, so hips, chest, head and arms arrive one after the other (motion.ts)
//   3. apply: inverse kinematics keep the feet in the bindings and the hands on the handle. See docs/MOTION.md for the real riding behind the numbers.
import { SIDES } from './rig.ts';
import * as THREE from 'three/webgpu';
import { clamp, damp, smoothstep, wrapPi } from '../../core/rng.ts';
import type { RideDef } from '../../data/gear.ts';
import type { View } from '../types.ts';
import type { Rig } from './rig.ts';
import { Legs, Springs, drift, newStyle, rollStyle } from './motion.ts';

const PI = Math.PI, V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
/** All numbers of one pose. Lengths are fractions of the leg or arm so every body size works. Angles in radians. */
const ZERO = {
  /** hip height (of standing height), hips toward chest side, along the ride (+ = tail), sideways */ h: 0.86, hf: -0.05, hz: 0, hx: 0,
  /** pelvis: opens toward the boat, tips forward, leans to its right */ open: 0.3, pp: 0.18, pr: 0, /** spine */ sb: 0.18, ss: 0, st: 0.25,
  /** look direction against straight ahead, head tilt */ ly: 0, lp: -0.06, lr: 0,
  /** arms: 1 = on the handle, otherwise a hand point in body axes (right, up, front) from the hips, in arm lengths */ hl: 1, hr: 1, lR: -0.5, lU: 0.3, lF: 0.2, rR: 0.5, rU: 0.3, rF: 0.2, cl: 0.35, cr: 0.35, sl: 0, sr: 0, el: 0, er: 0,
  /** legs: 0 = on the ride, 1 = free, foot point in body axes from the hips, in leg lengths; k = knees apart */ fl: 0, fr: 0, llR: -0.12, llU: -0.9, llF: 0, rrR: 0.12, rrU: -0.9, rrF: 0, tl: 0, tr: 0, k: 0.35,
  /** ride: moved off the feet line (metres) and turned */ rx: 0, ry: 0, rz: 0, rp: 0, rw: 0, rr: 0, /** 1 = ride carried by a hand or flying on its own (position from the hips, body axes) */ rf: 0, gR: 0, gU: 0, gF: 0,
  /** handle distance from the hips toward the boat, height above the hips (m) */ reach: 0.5, hu: 0.14, /** whole-body turn and tip inside the ride frame */ byaw: 0, btip: 0, broll: 0,
  /** face */ blink: 0, effort: 0, joy: 0, panic: 0, smile: 0.25, flex: 0,
};
export type Pose = typeof ZERO; type K = keyof Pose; const KEYS = Object.keys(ZERO) as K[];
const set = (a: Pose, b: Pose) => { for (let i = 0; i < KEYS.length; i++) a[KEYS[i]] = b[KEYS[i]]; };
const mixIn = (a: Pose, b: Partial<Pose>, t: number) => { if (t <= 0) return; for (const k in b) a[k as K] += (b[k as K]! - a[k as K]) * t; };
/** Speed (Hz) and damping per number. Head first, then shoulders, hips; loose arms last. Below 1 = swings past and settles. */
const FEEL: Partial<Record<K, [number, number]>> = {
  hf: [1.9, 0.75], hz: [1.8, 0.7], hx: [2, 0.6], open: [2.1, 0.8], pp: [1.75, 0.68], pr: [1.8, 0.7], sb: [1.45, 0.62], ss: [1.6, 0.6], st: [2.5, 0.68], ly: [4, 0.85], lp: [2.9, 0.75], lr: [2.3, 0.65],
  lR: [2.3, 0.62], lU: [1.95, 0.58], lF: [2.1, 0.62], rR: [2.3, 0.62], rU: [1.95, 0.58], rF: [2.1, 0.62], hl: [2.1, 1], hr: [2.1, 1], cl: [4, 1], cr: [4, 1], sl: [3, 1], sr: [3, 1], el: [2.4, 0.7], er: [2.4, 0.7], k: [2.2, 0.7],
  rx: [3, 0.8], ry: [3, 0.8], rz: [3, 0.8], rp: [2.7, 0.72], rr: [2.4, 0.72], rw: [2.4, 0.75], reach: [2.6, 0.72], hu: [2, 0.7], fl: [4, 1], fr: [4, 1], rf: [6, 1], byaw: [2.4, 0.8], btip: [2.4, 0.85], broll: [2.2, 0.75],
};
/** set straight, without a spring: the leg weight and the face have their own */
const DIRECT = new Set<K>(['h', 'hl', 'hr', 'blink', 'effort', 'joy', 'panic', 'smile', 'flex']), SPIN: K[] = ['rw', 'rr', 'rp'];
const LIVE: K[] = ['hf', 'hz', 'hx', 'pp', 'pr', 'sb', 'ss', 'st', 'lp', 'lr', 'lR', 'lU', 'lF', 'rR', 'rU', 'rF', 'cl', 'cr', 'k', 'reach', 'hu', 'rp', 'rr', 'llR', 'llU', 'llF', 'rrR', 'rrU', 'rrF'], LIVEK = LIVE.map((k) => KEYS.indexOf(k)), AMP: Partial<Record<K, number>> = { hf: 0.012, hz: 0.014, hx: 0.01, pp: 0.045, pr: 0.03, sb: 0.05, ss: 0.045, st: 0.05, lp: 0.05, lr: 0.045, lR: 0.07, lU: 0.09, lF: 0.08, rR: 0.07, rU: 0.09, rF: 0.08, cl: 0.05, cr: 0.05, k: 0.05, reach: 0.028, hu: 0.024, rp: 0.035, rr: 0.03, llR: 0.05, llU: 0.035, llF: 0.06, rrR: 0.05, rrU: 0.035, rrF: 0.06 }, LIVEA = LIVE.map((k) => AMP[k]!);
const env = (t: number, a = 0.18, b = 0.2) => smoothstep(0, a, t) * (1 - smoothstep(1 - b, 1, t));

const KI = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<K, number>, NY = KEYS.length, EDGE = NY + 1, GRAB = NY + 2;
export interface AnimState { /** boat speed (m/s) */ speed: number; /** seconds until the expected take-off (takeoffIn), 9 = none */ popIn: number; r: View['rider']; dt: number; time: number; boatTow: THREE.Vector3 }
const G_ = { indy: { hl: 1, hr: 0 }, melon: { hl: 0, hr: 1 }, tail: { hl: 1, hr: 0 }, nose: { hl: 0, hr: 1 } } as Record<string, Partial<Pose>>;

export class Animator {
  rig: Rig; ride: RideDef; goofy: boolean; celebration: string; readonly pose: Pose = { ...ZERO }; private base: Pose = { ...ZERO }; private tmp: Pose = { ...ZERO };
  /** size of the ride for grabs: half length, half width, thickness (m) */ dim = { l: 0.68, w: 0.21, t: 0.05 };
  /** results for the caller */ readonly rideM = new THREE.Matrix4(); readonly groupQ = Qn(); readonly handle = V(); readonly handleQ = Qn(); holding = true; readonly expr = [0, 0, 0, 0, 0]; bend = 0;
  readonly goal: Pose = { ...ZERO }; readonly groupP = V(); private springs = new Springs(KEYS.length + 3); private legs = new Legs(); private style = newStyle(); private jumps = 0; seed = 1; private landT = 9; private hit = 0; private fold = 0; private loose = 0; private looseGoal = 0; private look1 = 0; private spotted = 1; private glance = 0; private glanceT = 3; private bodyEdge = 0; private airW = 0; private top = 0; private fixQ = Qn(); private fixP = V(); private rawQ = Qn(); private fresh = true; private hv = V(); private hh = V(); private lastFold = 0;
  private sw = 0; private swT = 0; private lastSwitched = false; private lastMode = 'water'; private lastYaw = 0; private yawV = 0; private susp = 0; private suspV = 0; private lastVy = 0; private grabW = 0; private grabId = 'indy'; private surfW = 0; private surfId = 'nosepress'; private pullL = 1; private pullR = 1; private wobT = 0; private cel = 0; private celW = 0; private blinkT = 2; private joy = 0; private tuck = 0; private land = 0; private pop = 0; private pass = 0; private idle = 0; private seated: boolean;
  private lastP = V(); private towP = V(); private b2 = V(); private lq = Qn(); private dt = 0; private a = V(); private b = V(); private c = V(); private d = V(); private e = V(); private f = V(); private F = V(); private R = V(); private U = new THREE.Vector3(0, 1, 0); private q = Qn(); private q2 = Qn(); private q3 = Qn(); private body = Qn(); private hip = V(); private tow = V(); private look = V(); private m = new THREE.Matrix4(); private rideP = V(); private rideQ = Qn(); private gl = V(); private gr = V(); private axis = V(); private shift = V(); private invQ = Qn(); private lastQ = Qn();
  constructor(rig: Rig, ride: RideDef, goofy: boolean, celebration: string) { this.rig = rig; this.ride = ride; this.goofy = goofy; this.celebration = celebration; this.seated = ride.stance === 'sit' || ride.stance === 'kneel'; for (let i = 0; i < KEYS.length; i++) { const f = FEEL[KEYS[i]]; if (f) this.springs.set(i, f[0], f[1]); } this.springs.set(NY, 3.6, 0.8); this.springs.set(EDGE, 2.1, 0.62); this.springs.set(GRAB, 2.3, 1); }
  /** Pulled out of the water by the boat: deep and curled up behind a tilted ride, then up onto it. Only looks; the ride can be steered from the first moment. */
  getUp() { this.reset(); this.upT = 0; }
  celebrate(sec = 1.6) { this.cel = sec; }
  landed(good: boolean, big: boolean) { if (good) this.joy = big ? 1.6 : 0.8; if (big) this.celebrate(); }
  reset() { this.upT = 9; this.sunk = 0; this.sw = this.swT = 0; this.lastSwitched = false; this.cel = 0; this.joy = 0; this.susp = this.suspV = 0; this.lastMode = 'water'; this.fresh = true; this.landT = 9; this.hit = this.fold = this.loose = this.looseGoal = 0; this.fixQ.identity(); this.fixP.set(0, 0, 0); }

  /** Feet in ride space for the stance. For goofy riders the other foot leads. */
  private foot(side: 'L' | 'R', out: THREE.Vector3) {
    const f = this.ride.feet, s = this.ride.stance, src = s === 'side' && this.goofy !== (side === 'R') ? f.r : s === 'side' ? f.l : side === 'L' ? f.l : f.r; out.set(src[0], src[1], src[2]);
    if (s === 'sit') { const y = src[1], wide = Math.abs(src[0]) > 0.24; out.set((side === 'L' ? -1 : 1) * (wide ? 0.4 : 0.13), y < 0.35 ? y - 0.02 : Math.max(0.03, y - 0.44), wide ? src[2] - 0.12 : src[2] - (y < 0.35 ? 0.62 : 0.5)); } return out;
  }
  /** Stance on the water, before any trick. heel, toe = 0..1: which edge the board is on. */
  private stance(P: Pose, s: AnimState, dir: number) {
    const st = this.ride.stance, r = s.r, pull = 0.35 + 0.65 * r.tension, carve = Math.abs(r.edge), boatSide = this.goofy ? -1 : 1, e = r.edge * boatSide * dir, heel = Math.max(0, -e), toe = Math.max(0, e); set(P, ZERO);
    if (st === 'side') { // heel edge: sit down behind the heels, chest up. Toe edge: tall, hips and knees over the toes, shoulders open to the boat.
      P.h = 0.83 - (0.1 + 0.07 * pull) * heel + 0.095 * toe; P.hf = -0.05 - 0.07 * heel + 0.05 * toe; P.hz = 0.05 + (0.05 + 0.07 * pull) * heel - 0.04 * toe; P.open = 0.26 + 0.26 * toe; P.st = 0.38 + 0.26 * toe - 0.06 * heel; P.pp = 0.17 + 0.2 * heel - 0.3 * toe; P.sb = 0.14 + 0.1 * heel - 0.22 * toe; P.pr = 0.06 * pull * boatSide; P.ss = (0.05 + 0.1 * pull * (0.4 + 0.6 * carve)) * boatSide; P.reach = 0.43 + 0.17 * pull - 0.06 * toe; P.hu = 0.1 - 0.05 * toe; P.k = 0.28 - 0.1 * toe; P.lp = -0.04; }
    else if (st === 'front') { P.h = 0.79 - 0.09 * carve; P.hz = 0.17 + 0.1 * pull; P.open = 0; P.st = 0; P.pp = 0.14; P.sb = 0.06; P.reach = 0.48 + 0.12 * pull; P.hu = 0.18; P.k = 0.06; if (this.ride.id === 'barefoot') { P.hz += 0.16; P.h -= 0.05; P.pp = 0.04; } }
    else if (st === 'slalom') { P.h = 0.77 - 0.08 * carve; P.hz = 0.2 + 0.12 * pull; P.open = 0; P.st = 0.05; P.pp = 0.12; P.sb = 0.05; P.reach = 0.5 + 0.12 * pull; P.hu = 0.15; P.k = 0; }
    else if (st === 'stand') { P.h = 0.88; P.hz = 0.08 + 0.12 * pull; P.open = 0; P.st = 0; P.pp = 0.1; P.sb = 0.07; P.reach = 0.46 + 0.1 * pull; P.hu = 0.18; P.k = 0.15; }
    else if (st === 'sit') { P.h = 0; P.open = 0; P.st = 0; P.pp = -0.12; P.sb = 0.1; P.reach = 0.45 + 0.08 * pull; P.hu = 0.28; P.k = this.ride.feet.l[0] < -0.24 ? 0.7 : 0.16; P.lp = 0.02; }
    else { P.h = 0; P.open = 0; P.st = 0; P.pp = 0.12 - 0.1 * pull; P.sb = 0.1; P.reach = 0.42 + 0.1 * pull; P.hu = 0.12; P.k = 0.1; }
    // riders who face forward keep the shoulders level while the ride leans, and turn them out of the cut
    if (st !== 'side') { P.ss -= r.edge * (this.seated ? 0.22 : 0.26); P.st -= r.edge * 0.16; P.hx += r.edge * 0.05; }
    P.ly = clamp(r.vu * 0.05 + r.edge * 0.25, -0.75, 0.75); // look where you are going, before the body gets there
  }
  private signature(id: string, t: number, P: Pose, sg: number) {
    const e = env(t, 0.2, 0.22), w = t * PI * 2, turn = wrapPi; if (e <= 0) return; const s = Math.sin, c = Math.cos;
    switch (id) {
      case 'starfish': mixIn(P, { h: 0.95, hl: 0, hr: 0, lR: -1.0, lU: 1.15, lF: 0.05, rR: 1.0, rU: 1.15, rF: 0.05, cl: 0, cr: 0, sl: 1, sr: 1, fl: 1, fr: 1, llR: -0.72, llU: -0.66, llF: 0.02, rrR: 0.72, rrU: -0.66, rrF: 0.02, k: 1, sb: -0.18, pp: -0.05, st: 0, open: 0, rf: 1, gR: 0.1, gU: -1.15 - 0.25 * s(t * PI), gF: 0.05, rw: turn(w * 2), rp: 0.3 * s(w), byaw: 0.35 * s(w), broll: 0.5 * s(w), joy: 1, smile: 1 }, e); break;
      case 'helicopter': { const a = w * 3; mixIn(P, { h: 0.95, hl: 0, hr: 0, lR: -0.16 + 0.1 * c(a), lU: 1.72, lF: 0.1 + 0.1 * s(a), rR: 0.16 + 0.1 * c(a), rU: 1.72, rF: 0.1 + 0.1 * s(a), cl: 0.9, cr: 0.9, fl: 1, fr: 1, llR: -0.16, llU: -0.72, llF: 0.32 + 0.22 * s(a), rrR: 0.16, rrU: -0.72, rrF: 0.32 - 0.22 * s(a), sb: -0.1, open: 0, st: 0, rf: 1, gR: 0, gU: 1.05, gF: 0.05, rw: turn(a), rp: 0, lp: 0.5, joy: 0.7, k: 0.1 }, e); break; }
      case 'lawnchair': mixIn(P, { h: 0.6, btip: -1.05, open: 0, st: 0, pp: 0.1, sb: 0.55, hl: 0, hr: 0, lR: -0.26, lU: 1.12, lF: -0.22, rR: 0.26, rU: 1.12, rF: -0.22, cl: 0.4, cr: 0.4, el: 1, er: 1, fl: 1, fr: 1, llR: 0.02, llU: -0.32, llF: 0.8, rrR: 0.02 - 0.05 * s(w * 2), rrU: -0.2 + 0.05 * s(w * 2), rrF: 0.72, tr: 0.4 * s(w * 2), k: 0.25, rf: 1, gR: 0, gU: -0.42, gF: 0.05, rp: 0.0, rw: PI / 2 * sg, lp: 0.35, smile: 1, blink: 0.95, joy: 0.1 }, e); break;
      case 'superman': mixIn(P, { h: 0.9, btip: 1.45, open: 1, st: 0, pp: 0, sb: -0.3, hl: 1, hr: 0, reach: 0.9, hu: 0.5, rR: 0.35, rU: 0.05, rF: -0.12, cr: 1, fl: 1, fr: 1, llR: -0.08, llU: -0.97, llF: -0.1, rrR: 0.08, rrU: -0.97, rrF: -0.1, tl: 1, tr: 1, k: 0, rf: 1, gR: 0, gU: -1.05, gF: -0.12, rp: PI / 2, rw: 0, lp: 1.1, effort: 0.5, joy: 0.5 }, e); break;
      case 'coffin': mixIn(P, { h: 0.98, btip: -1.42 * smoothstep(0, 0.3, t), open: 0, st: 0, pp: 0, sb: 0, hl: 0, hr: 0, lR: 0.12, lU: 0.62, lF: 0.22, rR: -0.12, rU: 0.6, rF: 0.25, cl: 0.1, cr: 0.1, el: -0.4, er: -0.4, fl: 1, fr: 1, llR: -0.17, llU: -0.97, llF: 0, rrR: 0.17, rrU: -0.97, rrF: 0, rf: 1, gR: 0, gU: -1.1, gF: 0.04, rw: PI / 2 * sg, k: 0, lp: 0, blink: 1, smile: 0, effort: 0 }, e); break;
      case 'moonwalk': { const a = w * 3.5, q = (x: number) => ({ u: -0.8 + 0.24 * Math.max(0, s(x)), f: 0.42 * c(x) }), L = q(a), R = q(a + PI); mixIn(P, { h: 0.92, btip: 0.12, open: 0, st: 0.3 * s(a), sb: 0.12, hl: 0, hr: 0, lR: -0.3, lU: 0.42, lF: -0.5 * c(a), rR: 0.3, rU: 0.42, rF: 0.5 * c(a), cl: 0.9, cr: 0.9, fl: 1, fr: 1, llR: -0.1, llU: L.u, llF: L.f, rrR: 0.1, rrU: R.u, rrF: R.f, tl: 0.5 * s(a), tr: -0.5 * s(a), k: 0.05, rf: 1, gR: -0.05, gU: -1.12, gF: 0.12, rw: 0, rp: 0.12 * s(a), effort: 0.35, joy: 0.45, lp: -0.05 }, e); break; }
      case 'windmill': { const a = w * 2.5; mixIn(P, { h: 0.9, open: 0, st: 0.45 * s(a), sb: 0.05, ss: 0.2 * c(a), hl: 0, hr: 0, lR: -0.55 + 0.35 * c(a + 1), lU: 0.62 + 0.75 * s(a + 1), lF: 0.35 * c(a), rR: 0.25 + 0.95 * c(a), rU: 0.68 + 0.95 * s(a), rF: 0.12 + 0.2 * s(a), cl: 0.3, cr: 1, k: 0.6, lp: 0.15 * s(a), ly: 0.4 * c(a), joy: 0.7 }, e); break; }
      case 'airguitar': { const a = w * 7; mixIn(P, { h: 0.82, open: 0, btip: -0.28, st: -0.15, sb: 0.12, hl: 0, hr: 0, lR: -0.78, lU: 0.62, lF: 0.5, rR: 0.12, rU: 0.1 + 0.13 * s(a), rF: 0.42, cl: 0.75, cr: 0.45, er: 0.5, fl: 1, fr: 1, llR: -0.42, llU: -0.7, llF: 0.25, rrR: 0.3, rrU: -0.42, rrF: -0.42, tr: 0.8, k: 0.9, rf: 1, gR: -0.2, gU: 0.1, gF: 0.26, rw: PI / 2, rr: PI / 2, rp: -0.42, lp: -0.25 + 0.3 * s(w * 5), lr: 0.2, joy: 1, effort: 0.3, blink: 0.6 }, e); break; }
      case 'boardflip': { const f = smoothstep(0.12, 0.85, t); mixIn(P, { h: 0.66, open: 0.1, sb: 0.3, hl: 1, hr: 0, rR: 0.95, rU: 0.95, rF: 0.1, cr: 0, sr: 1, fl: 1, fr: 1, llR: -0.24, llU: -0.6, llF: 0.16, rrR: 0.24, rrU: -0.6, rrF: 0.16, k: 0.9, rf: 1, gR: 0, gU: -0.98 - 0.15 * s(f * PI), gF: 0.02, rr: turn(f * PI * 6), rw: turn(f * PI * 2), lp: -0.75, joy: 0.6, panic: 0.25 }, e); break; }
    }
  }
  private celebrateInto(P: Pose, k: number, time: number) {
    const s = Math.sin, a = time * 9; const one = (o: Partial<Pose>) => mixIn(P, { hr: 0, joy: 1, smile: 1, ...o }, k);
    switch (this.celebration) {
      case 'wave': one({ rR: 0.55 + 0.25 * s(a), rU: 1.55, rF: 0.15, cr: 0, sr: 0.8, sb: 0 }); break; case 'flex': one({ rR: 0.62, rU: 1.05, rF: 0.12, cr: 1, er: 0.8, lr: 0.15, st: -0.1 }); break; case 'bow': one({ rR: 0.1, rU: 0.35, rF: 0.35, cr: 0.1, sb: 0.75, pp: 0.4, lp: -0.6 }); break;
      case 'dance': one({ rR: 0.55, rU: 0.75 + 0.25 * s(a), rF: 0.35, cr: 0.8, hx: 0.07 * s(a), ss: 0.22 * s(a), st: 0.3 * s(a * 0.5), lr: 0.2 * s(a), k: 0.6 }); break; case 'horns': one({ rR: 0.45, rU: 1.5 + 0.06 * s(a * 1.3), rF: 0.2, cr: 0.75, sb: -0.1, lp: 0.2 + 0.12 * s(a * 1.3) }); break;
      case 'kiss': { const t = (s(a * 0.5) + 1) / 2; one({ rR: 0.12 + 0.5 * t, rU: 1.02 + 0.1 * t, rF: 0.35 + 0.35 * t, cr: 0.1, ly: 0.5 * t }); break; } case 'point': one({ rR: 0.28, rU: 1.7, rF: 0.12, cr: 0.95, sb: -0.12, lp: 0.5 }); break;
      default: one({ rR: 0.4, rU: 1.35 + 0.25 * s(a), rF: 0.25, cr: 1, sb: 0.05 });
    }
  }

  update(s: AnimState) {
    const { r } = s, dt = (this.dt = Math.min(0.05, s.dt)), g = this.rig, P = this.goal, air = r.mode === 'air', time = s.time, rail = r.mode === 'rail', S = this.style, M = Math.sin;
    // --- riding switch: after a half spin the sim resets its yaw, so the turn moves over to us in the same frame
    if (r.switched !== this.lastSwitched) { this.lastSwitched = r.switched; const jump = Math.abs(r.yaw - this.lastYaw); if (jump > 2 || this.lastMode === 'air' || this.lastMode === 'rail') { this.sw = r.switched ? 1 : 0; this.swT = this.sw; } else this.swT = r.switched ? 1 : 0; }
    this.sw = damp(this.sw, this.swT, 9, dt); const yv = dt > 1e-5 ? (r.yaw - this.lastYaw) / dt : this.yawV; this.yawV = Math.abs(yv) > 40 || (this.lastMode === 'air') !== air ? this.yawV : damp(this.yawV, yv, 20, dt); if (!air) this.yawV = damp(this.yawV, 0, 12, dt); this.lastYaw = r.yaw;
    const sg = this.goofy ? -1 : 1, dir = (this.dir = this.fresh ? Math.cos(r.yaw - PI * this.sw * sg) : damp(this.dir, Math.cos(r.yaw - PI * this.sw * sg), 9, dt)), side = this.ride.stance === 'side';
    // --- moments: leaving the water, coming back to it
    const from = this.lastMode; this.lastMode = r.mode; this.landT += dt;
    if (air && from !== 'air') { rollStyle(S, this.seed, ++this.jumps); this.top = 0; this.hit = 0; this.looseGoal = 0; }
    if (from === 'air' && !air) { const v = r.landImpact * 12, hard = clamp((v - 1.2) / 5.5, 0, 1) * (rail ? 0.6 : 1); this.hit = hard * (0.86 + 0.14 * S.fold); this.landT = 0; if (this.top < 0.45) this.hit *= 0.5; // chest, head and arms keep falling after the legs have stopped
      const k = this.springs, kick = this.hit; k.v[KI.pp] += 1.5 * kick; k.v[KI.sb] += 1.9 * kick; k.v[KI.lp] -= 1.6 * kick; k.v[KI.lU] -= 4.5 * kick; k.v[KI.rU] -= 4.5 * kick; k.v[KI.hu] -= 0.7 * kick; k.v[KI.reach] += 0.5 * kick; k.v[KI.ss] += 0.8 * kick * S.bone; }
    if (air) this.top = Math.max(this.top, r.airT);
    // folded over the knees for a quarter second, then a slow, unhurried rise
    this.fold = this.hit * smoothstep(0, 0.12, this.landT) * (1 - smoothstep(0.22, 0.85 + 0.25 * this.hit, this.landT)); this.land = this.hit * (1 - smoothstep(0.1, 0.6, this.landT));
    this.stance(P, s, dir); const low = this.seated ? 0 : 1;
    const spin = clamp(Math.abs(this.yawV) / 7, 0, 1), way = Math.sign(this.yawV), flipping = Math.min(1, Math.abs(M(r.flip / 2)) * 2.2) * (Math.abs(r.flip) > 0.12 ? 1 : 0), D = r.airT + r.ttl;
    // --- load: sink on bent knees, chest over them; as the wake lifts the ride the legs already begin to push
    // the push starts a third of a second before the crest or the lip. Nothing coming: it melts back into the crouch.
    this.push = damp(this.push, r.mode === 'water' ? smoothstep(0.42, 0.12, s.popIn) * (0.45 + 0.55 * r.crouch) : 0, r.mode === 'water' && s.popIn < 0.42 ? 26 : 9, dt); const push = this.push, rise = Math.max(r.crouch * smoothstep(0.7, 2.8, r.vy), push), load = r.crouch * (1 - 0.85 * rise);
    P.h -= 0.19 * load * low; P.sb += (low ? 0.2 : 0.25) * load; P.pp += 0.16 * load * low - 0.08 * rise; P.hz += 0.03 * load; P.lp += 0.05 * r.crouch; P.reach -= 0.05 * r.crouch; P.h += (0.9 - P.h) * push * 0.8 * low; P.sb -= 0.14 * push; P.pp -= 0.1 * push * low;
    P.h -= 0.31 * this.fold * low; P.hf -= 0.07 * this.fold; P.pp += (low ? 0.42 : 0.12) * this.fold; P.sb += (low ? 0.4 : 0.42) * this.fold; P.lp -= 0.25 * this.fold; P.hz -= 0.03 * this.fold * dir; P.reach += 0.1 * this.fold; P.k += 0.15 * this.fold;
    P.effort = clamp(Math.abs(r.edge) * 0.35 * r.tension + r.crouch * 0.8 + this.land * 0.9, 0, 1);
    // --- air: legs push long, the board climbs nose first, knees gather one after the other, float, spot the water, reach down for it
    this.airW = air ? smoothstep(0, 0.2, r.airT) * smoothstep(0.02, 0.26, r.ttl) : 0; this.tuck = 0;
    if (air) {
      const A = r.airT, L = r.ttl, big = smoothstep(0.35, 1.15, D), gather = smoothstep(0.06, 0.4 + 0.1 * S.early, A) * smoothstep(0.1, 0.56 + 0.12 * S.early, L) * (0.86 + 0.14 * M((PI * A) / Math.max(D, 0.1))), reach = 1 - smoothstep(0.06, 0.5, L), popping = 1 - smoothstep(0.1, 0.42, A), fly = gather * (1 - 0.6 * popping), t = time + S.phase, long = smoothstep(1.5, 2.8, D), mid = (1.5 + 1.2 * long) * smoothstep(0.3, 0.75, A) * smoothstep(0.35, 0.8, L);
      const hi = Math.max(spin * 0.8, flipping); this.tuck = gather * (0.35 + 0.65 * big);
      P.reach = 0.35 + 0.05 * popping + 0.04 * M(t * 1.9) * mid; P.hu = 0.08 + 0.1 * popping - 0.03 * gather; P.pr = 0; P.ss = 0.05 * S.bone; P.hz = side ? (0.06 * popping - 0.07 * gather * S.bone) * dir : 0.05; P.hf = -0.04 - 0.05 * gather;
      P.h = low * (0.95 - 0.02 * popping - this.tuck * (0.36 + 0.06 * S.tuck + 0.09 * hi) + (0.045 * M(t * 2.3) + 0.045 * long) * mid); if (!low) P.h = 0.07 * popping + 0.05 * reach;
      P.pp = 0.04 + (0.2 - 0.07 * long) * gather + 0.05 * mid * M(t * 1.35 + 0.6) + 0.1 * S.chest * gather + 0.1 * reach + 0.1 * hi * gather; P.sb = -0.04 * popping + (0.24 + 0.08 * S.chest) * gather + 0.1 * reach + 0.3 * flipping * gather; P.k = 0.22 + 0.25 * gather + 0.12 * S.twist * gather;
      // the ride: nose up off the wake, level at the top, whole board tweaked a little while there is time
      if (low && this.ride.cls !== 'heavy') { P.rp = 0.42 * smoothstep(0, 0.1, A) * popping * (side ? 1 : 0.55) * (0.55 + 0.45 * big) * dir + (0.14 * S.poke * gather + 0.12 * mid * M(t * 1.55 + 1)) * (1 - hi) * dir; P.rr = side ? (0.16 * S.twist * gather + 0.1 * mid * M(t * 1.25)) * sg * (1 - hi) : 0.08 * S.twist * gather; P.rw = (side ? 0.24 : 0.14) * mid * M(t * 1.05 + 2) * (1 - hi); P.st -= P.rw * 0.9 * sg; }
      // turning: shoulders wind ahead of the board, then unwind to stop the turn. Flips: head and chest start it, knees come in, open up to land.
      P.open = side ? 0.2 + 0.12 * reach : 0; P.st = (side ? 0.22 : 0) + (-way * 0.5 * spin) * (side ? sg : 1) - P.rw * 0.9 * (side ? sg : 1); P.broll = 0.1 * way * spin * (side ? 0.6 : 1);
      if (flipping > 0) { const p = clamp(Math.abs(r.flip) / (PI * 2), 0, 9) % 1, throwIt = smoothstep(0, 0.06, p) * (1 - smoothstep(0.2, 0.4, p)); P.pp += Math.sign(r.flip) * 0.25 * throwIt * (side ? 0.3 : 1); P.lp += Math.sign(r.flip) * -0.35 * throwIt; }
      P.lp += 0.06 - 0.34 * smoothstep(1.1, 0.25, L); P.effort = Math.max(P.effort, 0.45 * hi, 0.5 * popping); P.hx = 0.02 * S.twist * gather;
      // the free arm: lets go after the pop, swings out for balance, floats, opens again for the landing
      if (A > 0.07 + 0.05 * S.early && L > 0.3 && (S.free || spin > 0.5) && D > 0.6) this.looseGoal = 1; const up = 0.86 + 0.2 * S.arm, out = popping * gather;
      const aR = 1.24 - 0.36 * fly + 0.08 * reach + 0.08 * mid * M(t * 1.1), aU = up + 0.25 * out - 0.42 * fly * (0.6 + 0.4 * big) + 0.3 * reach + 0.16 * mid * M(t * 1.7), aF = 0.12 + 0.34 * fly + 0.12 * reach + 0.12 * mid * M(t * 1.3 + 2); P.lR = -aR; P.rR = aR; P.lU = P.rU = aU; P.lF = P.rF = aF; P.cl = P.cr = 0.22 + 0.1 * S.arm; P.sl = P.sr = 0.35; P.el = P.er = 0.2 + 0.2 * mid * M(t * 1.4);
    } else { // on the water again: the loose arm drops forward with the chest, swings back and finds the handle
      const down = smoothstep(0, 0.2, this.landT), up = smoothstep(0.35, 0.8, this.landT), aR = 1.05 - 0.45 * down * this.fold - 0.1 * down, aU = 0.8 - 0.9 * down * this.fold - 0.25 * down, aF = 0.3 + 0.35 * down - 0.1 * up; P.lR = -aR; P.rR = aR; P.lU = P.rU = aU; P.lF = P.rF = aF; P.cl = P.cr = 0.25; P.sl = P.sr = 0.2; P.el = P.er = 0.1;
      if (this.looseGoal && (this.landT > 0.62 + 0.3 * this.hit + 0.12 * S.arm || Math.abs(r.edge) > 0.6 || r.crouch > 0.3)) this.looseGoal = 0;
    }
    // --- getting up
    if (this.upT < 2.2) { this.upT += dt; const u = this.upT, curl = 1 - smoothstep(0.35, 1.25, u), pull = 1 - smoothstep(0.7, 1.7, u); if (r.mode !== 'water') this.upT = 9; mixIn(P, { sb: 0.42, pp: low ? 0.34 : 0.1, k: 0.5, lp: 0.12, ss: 0, hf: -0.12, st: side ? 0.55 : 0 }, curl); if (low) P.h += (0.47 - P.h) * curl; P.rp += (side ? 0.5 : 0.62) * curl * dir; P.reach += 0.24 * pull; P.hu -= 0.04 * pull; P.hz += 0.1 * pull * dir; P.effort = Math.max(P.effort, 0.9 * pull); this.sunk = 0.62 * (1 - smoothstep(0.05, 0.85, u)); } else this.sunk = 0;
    // --- surface tricks, rails
    if (r.surface) this.surfId = r.surface; this.surfW = damp(this.surfW, r.surface ? 1 : 0, 9, dt);
    if (this.surfW > 0.01 && !this.seated) { const w = this.surfW, id = this.surfId; if (id === 'nosepress') mixIn(P, { hz: -0.34, h: 0.74, rp: -0.24, ry: 0.05, ss: -0.2 * sg, reach: 0.34, flex: 1 }, w); else if (id === 'tailpress') mixIn(P, { hz: 0.42, h: 0.72, rp: 0.26, ry: 0.05, reach: 0.66, flex: -1 }, w); else mixIn(P, { hz: 0.16, h: 0.68, rp: 0.12, st: (id === 'butterL' ? 0.5 : -0.5) * sg, ly: id === 'butterL' ? 0.8 : -0.8, hr: 0, rR: 0.85, rU: 0.62, rF: 0.1, cr: 0.1, sr: 0.5, flex: -0.6 }, w); P.smile = Math.max(P.smile, 0.7 * w); }
    if (rail) { const b = r.railB, wv = drift(3, time * 1.3) * 0.12; mixIn(P, { h: this.seated ? P.h : 0.72 + 0.03 * drift(5, time), hr: 0, hl: 1, rR: 0.95, rU: 0.72 + b * 0.55 + wv, rF: 0.1 + 0.08 * drift(8, time), cr: 0, sr: 0.6, ss: -b * 0.7, hx: b * 0.1, lp: -0.35, k: 0.5, panic: clamp(Math.abs(b) * 1.3 - 0.45, 0, 1) }, 1); }
    // --- grabs: one hand lets go and really takes the edge
    const G = this.grabW; if (r.grab) this.grabId = r.grab; if (dt > 1e-5) this.grabW = clamp(this.springs.step(GRAB, r.grab && r.ttl > 0.16 ? 1 : 0, dt), 0, 1); void G; if (this.grabW > 0.01 && !this.seated) { const id = this.grabId, gt = r.grabT, tw = 0.45 + 0.75 * smoothstep(0.1, 0.55, gt) - 0.2 * smoothstep(0.7, 1.3, gt) + 0.16 * M(gt * 3.4 + S.phase) * smoothstep(0.4, 0.9, gt); mixIn(P, { h: 0.545 + 0.02 * S.tuck - 0.035 * smoothstep(0, 0.5, gt) + 0.028 * M(gt * 3 + S.phase), sb: 0.5 + 0.08 * S.chest + 0.07 * M(gt * 2.6), pp: 0.44 + 0.05 * M(gt * 2.1 + 1), k: 0.3 + 0.1 * S.twist, open: 0.1, st: id === 'nose' ? 0.5 : id === 'tail' ? -0.45 : 0.05, hz: id === 'nose' ? 0.02 : id === 'tail' ? -0.02 : 0, rp: (id === 'nose' ? 0.36 : id === 'tail' ? -0.36 : 0.12 * S.poke) * tw * (this.ride.stance === 'side' ? 1 : 0.5), rr: (id === 'melon' ? -0.38 : id === 'indy' ? 0.24 : 0) * sg * tw, lp: -0.3, smile: 0.8 }, this.grabW); const m = this.miss * this.grabW; P.pp += 0.75 * m; P.sb += 0.8 * m; P.ss += (id === 'nose' ? -0.7 : id === 'tail' ? 0.7 : 0) * m * sg; }
    // --- trouble
    this.wobT = damp(this.wobT, r.mode === 'water' ? r.wobble : 0, 12, dt); if (this.wobT > 0.03) { const w = clamp(this.wobT * 1.6, 0, 1), a = time * 11; mixIn(P, { hr: 0, rR: 0.7 + 0.35 * Math.cos(a), rU: 0.85 + 0.8 * M(a), rF: 0.45 * Math.cos(a * 0.9), cr: 0, sr: 1, h: this.seated ? P.h : 0.7 + 0.05 * M(a * 0.7), ss: 0.5 * M(a * 0.6), st: P.st + 0.4 * M(a * 0.5), hx: 0.12 * M(a * 0.6), lr: 0.35 * M(a * 0.6), panic: 1, smile: 0, k: 0.8 }, w); }
    // --- joy
    this.cel = Math.max(0, this.cel - dt); this.joy = Math.max(0, this.joy - dt); this.celW = damp(this.celW, this.cel > 0 && r.mode === 'water' && !r.surface && Math.abs(r.edge) < 0.75 && r.crouch < 0.3 && this.fold < 0.25 && this.landT > 0.45 && this.wobT < 0.1 ? 1 : 0, 9, dt); if (this.celW > 0.01) this.celebrateInto(P, this.celW, time); P.joy = Math.max(P.joy, clamp(this.joy, 0, 1) * 0.9); P.smile = Math.max(P.smile, 0.2 + 0.5 * r.flow);
    if (r.sig && r.sigLen > 0) this.signature(r.sig, clamp(r.sigT / r.sigLen, 0, 1), P, sg);
    // --- alive: breath, chop and small balance corrections, every body part to its own slow rhythm
    const calm = air ? 1.3 : 0.7 + 0.35 * clamp(Math.abs(r.vy), 0, 1); for (let i = 0; i < LIVE.length; i++) P[LIVE[i]] += LIVEA[i] * calm * drift(LIVEK[i], time + S.phase); if (!air && !rail) { const q = 1 - Math.min(1, Math.abs(r.edge) * 1.4 + r.crouch); P.hz += 0.035 * q * drift(83, time * 0.35); P.h -= 0.03 * q * low * (1 + drift(89, time * 0.3)); P.st += 0.07 * q * drift(97, time * 0.3); P.reach += 0.03 * q * drift(101, time * 0.35); } // easy riding: weight wanders from foot to foot
    if (low) P.h += (air ? 0.014 : 0.012) * drift(41, time); P.sb += 0.012 * M(time * 1.9);
    // --- where to look: first the glance, then the head stays on the landing until the neck runs out, then it whips round ahead of the body
    if (dt > 0) { this.glanceT -= dt; if (this.glanceT < 0) { const n = drift(17, time * 3.3); this.glance = this.glance || air || r.crouch > 0.2 ? 0 : clamp(n, -1, 1) * 0.55; this.glanceT = this.glance ? 0.45 + 0.35 * Math.abs(n) : 1.6 + 1.8 * Math.abs(drift(29, time)); } if (air || Math.abs(r.edge) > 0.7) this.glance = 0; }
    const chest = this.chestYaw(this.pose, side, sg), want = wrapPi(-(r.yaw - PI * this.sw * sg) + P.ly + this.glance - chest); if (this.spotted ? Math.abs(want) > 1.7 : Math.abs(want) < 1.15) this.spotted = 1 - this.spotted;
    const ny = this.spotted && !(spin > 0.3 && want * way < -0.75) ? clamp(want, -1.25, 1.25) : spin > 0.2 ? way * 1.05 : clamp(want, -1.2, 1.2);
    // --- springs
    const K = this.springs, Q = this.pose, hipM = g.hipY, sig = r.sig !== null, stiff = sig ? 2.6 : this.wobT > 0.1 ? 1.5 : 1; if (this.fresh) { this.fresh = false; g.dt = 0; g.forget(); this.barOn = this.handsOn = false; for (let i = 0; i < KEYS.length; i++) K.put(i, P[KEYS[i]]); K.put(NY, ny); K.put(EDGE, r.edge); this.legs.h = P.h; this.legs.reset(r.vy); this.rawQ.identity(); this.groupP.copy(r.pos); this.fixP.set(0, 0, 0); this.fixQ.identity(); this.sinceJolt = -1; }
    if (dt > 1e-5) { for (let i = 0; i < KEYS.length; i++) { const k = KEYS[i]; Q[k] = DIRECT.has(k) ? P[k] : K.step(i, P[k], dt, stiff); } this.look1 = K.step(NY, ny, dt, spin > 0.5 ? 1.25 : 1); this.bodyEdge = K.step(EDGE, r.edge * (side && r.edge * sg * dir > 0 ? 0.68 : 0.94), dt); /* on the toe edge the board tips more than the body does */ this.loose = damp(this.loose, this.looseGoal, 9, dt); }
    if (sig && P.rf > 0.3) for (let i = 0; i < SPIN.length; i++) { const k = SPIN[i]; Q[k] = P[k]; K.put(KI[k], P[k]); }
    const lg = this.legs; if (low) { lg.step(clamp(P.h, 0.42, 0.95), air ? 0 : r.vy, air, dt, hipM, 0.4, 0.97, sig ? 3 : air ? (r.airT < 0.2 ? 2.6 : 1.75) : 1.35 + 2.1 * this.push); if (sig && P.h < 0.4) lg.h = P.h; Q.h = lg.h; this.susp = 0; } else { lg.step(0.5, air ? 0 : r.vy, air, dt, hipM, 0.26, 0.62, 2); this.susp = lg.h - 0.5; Q.h = P.h; Q.sb -= this.susp * 0.9; }
    g.dt = dt; Q.sb = Math.min(Q.sb, 0.95); this.apply(s, sg);
    // --- face
    { const P = this.goal;
    this.blinkT -= dt; const bl = this.blinkT < 0.14 ? Math.sin(clamp(this.blinkT / 0.14, 0, 1) * PI) : 0; if (this.blinkT < 0) this.blinkT = 1.6 + ((Math.sin(time * 91.7) + 1) / 2) * 3.6; const X = this.expr, pan = P.panic, jo = P.joy * (1 - pan); X[0] = Math.max(bl, P.blink) * (1 - pan * 0.9); X[1] = damp(X[1], P.effort * (1 - pan) * (1 - jo * 0.7), 12, dt); X[2] = damp(X[2], jo, 10, dt); X[3] = damp(X[3], pan, 14, dt); X[4] = damp(X[4], P.smile * (1 - pan) * (1 - jo) * (1 - X[1] * 0.6), 8, dt); }
  }
  private upT = 9; private sunk = 0; private miss = 0; private push = 0; private climb = 0; private across = false; private handsOn = false; private wasL = V(); private wasR = V(); private dir = 1; private edgeShown = 0; private barOn = false; private palm = 0; private sinceJolt = -1; private jolt = 'water';
  /** The bar stays where both holding arms can reach it with a little bend left, and never against a shoulder. */
  private keepBar(rail: THREE.Vector3, arm: number, t: number) {
    const g = this.rig; for (let it = 0; it < 3; it++) for (const k of SIDES) { const L = k === 'L', pull = L ? this.pullL : this.pullR; if (pull < 0.5) continue; const S = g.pos[g.arm[k].up1]; this.a.copy(this.handle).addScaledVector(rail, L ? -0.085 : 0.085).sub(S); const over = (this.a.length() - arm * (0.93 + 0.05 * this.lively(L ? 43 : 47, t))) * smoothstep(0.5, 0.95, pull); if (over > 0) this.handle.addScaledVector(this.a.normalize(), -over);
      const near = arm * (0.68 + 0.05 * this.lively(L ? 53 : 59, t)) - this.a.copy(this.handle).sub(S).length(); if (near > 0) this.handle.addScaledVector(this.F, near * 0.8).addScaledVector(this.U, -near * 0.5); }
  }
  /** Limits of reach give a little all the time, so a limb at its limit never freezes. -1..1 */
  private lively(k: number, t: number) { return drift(k, t + this.style.phase) * 0.62; }
  /** Which way the chest points, seen from above, + = to the right of the ride's nose. */
  private chestYaw(P: Pose, side: boolean, sg: number) { return (side ? (PI / 2) * sg * (1 - P.open * this.dir) : 0) - P.st * (side ? sg : 1) - P.byaw; }

  private apply(s: AnimState, sg: number) {
    const { r } = s, g = this.rig, P = this.pose, st = this.ride.stance, leg = g.legLen, arm = g.armLen, side = st === 'side';
    // an edge change starts on this very frame, but a board needs a few frames to roll over
    this.edgeShown = r.mode === 'water' && this.sinceJolt >= 0 ? damp(this.edgeShown, r.edge, 26, this.dt) : r.edge;
    this.groupQ.copy(r.quat).multiply(this.lq.setFromAxisAngle(this.a.set(0, 0, 1), (r.edge - this.edgeShown) * 0.62)).multiply(this.q.setFromAxisAngle(this.U, PI * this.sw * (this.goofy ? -1 : 1)));
    // the simulation changes its frame of reference when the ride leaves or meets the water; carry the difference over and let it melt away
    if (this.sinceJolt >= 0 && this.jolt !== r.mode) { this.q.copy(this.fixQ).multiply(this.rawQ); this.fixQ.copy(this.q).multiply(this.q2.copy(this.groupQ).invert()); if (this.fixQ.w < 0) this.fixQ.set(-this.fixQ.x, -this.fixQ.y, -this.fixQ.z, -this.fixQ.w); this.fixP.add(this.a.copy(this.lastP).sub(this.towP)); this.fixP.sub(this.b.copy(r.pos).sub(this.b2.copy(s.boatTow))); if (r.mode !== 'air') this.fixP.y = 0; if (this.fixP.lengthSq() > 1.2) this.fixP.set(0, 0, 0); }
    this.jolt = r.mode; this.sinceJolt = 0; this.lastP.copy(r.pos); this.towP.copy(s.boatTow); this.rawQ.copy(this.groupQ); { const k = 1 - Math.exp(-this.dt * 9); this.fixQ.slerp(this.q.identity(), k); this.fixP.multiplyScalar(1 - k); } this.groupQ.premultiply(this.fixQ); this.groupP.copy(r.pos).add(this.fixP); this.groupP.y -= this.sunk;
    this.invQ.copy(this.groupQ).invert(); this.tow.copy(s.boatTow).sub(this.groupP).applyQuaternion(this.invQ); // boat in ride space
    // body heading: sideways riders face the rail and open toward the boat
    const dir = this.dir, th = side ? -PI / 2 * sg * (1 - P.open * dir) : 0, lag = 0.42 * Math.tanh(((this.edgeShown - this.bodyEdge) * 0.62) / 0.42) * (r.mode === 'water' ? 1 : 0.5); this.body.setFromAxisAngle(this.U, th + P.byaw); this.F.set(0, 0, -1).applyQuaternion(this.body); this.R.set(1, 0, 0).applyQuaternion(this.body);
    // in the air the board comes up to the rider: hips stay near the turning point of the flip
    this.foot('L', this.gl); this.foot('R', this.gr); const deck = (this.gl.y + this.gr.y) / 2, hipStand = g.hipY, tuckLift = this.seated ? 0 : this.airW * Math.max(0, 0.95 * hipStand - P.h * hipStand) * 0.85;
    this.climb = r.mode === 'rail' || this.dt <= 0 ? this.climb : damp(this.climb, r.mode === 'water' ? Math.atan2(clamp(r.vy, -4, 7), Math.max(8, s.speed)) * 0.85 : 0, r.mode === 'water' ? 15 : 5, this.dt); /* the ride lies along the wake face and the ramp */
    this.rideP.set(P.rx, P.ry + tuckLift, P.rz); this.rideQ.setFromAxisAngle(this.a.set(0, 1, 0), P.rw * (1 - P.rf)).multiply(this.q.setFromAxisAngle(this.a.set(1, 0, 0), (P.rp + this.climb * Math.cos(PI * this.sw)) * (1 - P.rf))).multiply(this.q.setFromAxisAngle(this.a.set(0, 0, 1), P.rr * (1 - P.rf)));
    if (st === 'kneel') this.hip.set(0, deck + 0.13 + 0.07 * P.h + this.susp * 0.2, this.gl.z + 0.3).add(this.rideP); else if (st === 'sit') this.hip.set(0, this.ride.feet.l[1] + 0.09 + this.susp * 0.15 + 0.12 * P.h, this.ride.feet.l[2] + 0.1).add(this.rideP);
    else { this.hip.set((this.gl.x + this.gr.x) / 2, deck + tuckLift + P.h * hipStand, (this.gl.z + this.gr.z) / 2 + P.hz * (leg / 0.86)); }
    this.hip.addScaledVector(this.F, P.hf - (this.seated ? 0 : (side ? 0.42 : 0.12) * Math.max(0, 0.86 - P.h) * hipStand * (1 - P.fl))).addScaledVector(this.R, P.hx); if (P.ry) this.hip.y += P.ry;
    // the ride tips first, the heavy body follows a moment later
    this.lq.setFromAxisAngle(this.a.set(0, 0, 1), lag); this.hip.applyQuaternion(this.lq); this.body.premultiply(this.lq);
    if (!this.seated && P.fl < 0.5 && P.rf < 0.3) for (const k of SIDES) { this.foot(k, this.b); this.b.applyQuaternion(this.rideQ).add(this.rideP); this.b.y += g.ankleY; this.c.copy(this.hip); this.c.addScaledVector(this.R, k === 'L' ? -0.09 : 0.09); this.b.sub(this.c); const over = this.b.length() - leg * 0.972; if (over > 0) this.hip.addScaledVector(this.b.normalize(), over); else { const deep = over + leg * (0.51 - 0.07 * this.lively(k === 'L' ? 61 : 67, s.time)); if (deep < 0) this.hip.addScaledVector(this.b.normalize(), deep); } } // knees never lock straight and never fold flat
    // pelvis, spine and head rotations
    this.q2.copy(this.body).multiply(this.q.setFromAxisAngle(this.a.set(1, 0, 0), -(P.pp + P.btip))).multiply(this.q.setFromAxisAngle(this.a.set(0, 0, 1), -(P.pr + P.broll)));
    this.q3.setFromAxisAngle(this.a.set(0, 1, 0), P.st * (side ? sg : 1)).multiply(this.q.setFromAxisAngle(this.a.set(1, 0, 0), -P.sb)).multiply(this.q.setFromAxisAngle(this.a.set(0, 0, 1), -P.ss));
    this.look.set(0, 0, -1); const free = Math.max(smoothstep(0.15, 0.85, P.rf), smoothstep(0.15, 0.6, Math.abs(P.btip))); this.q.setFromAxisAngle(this.a.set(0, 0, 1), this.bodyEdge * 0.42 * Math.cos(PI * this.sw)).multiply(this.lastQ.setFromAxisAngle(this.U, -(this.chestYaw(P, side, sg) + this.look1))).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), P.lp));
    if (free > 0.001) { this.lq.copy(this.q2).multiply(this.q3).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), P.lp)); this.q.slerp(this.lq, free); } this.q.multiply(this.lastQ.setFromAxisAngle(this.a.set(0, 0, 1), -P.lr));
    g.trunk(this.hip, this.q2, this.q3, this.q);
    // where the ride really is
    if (P.rf > 0) { this.b.copy(this.hip).addScaledVector(this.a.set(1, 0, 0).applyQuaternion(this.q2), P.gR * leg).addScaledVector(this.a.set(0, 1, 0).applyQuaternion(this.q2), P.gU * leg * 0.98).addScaledVector(this.a.set(0, 0, -1).applyQuaternion(this.q2), P.gF * leg); this.rideP.lerp(this.b, P.rf); this.q.copy(this.q2).multiply(this.lastQ.setFromAxisAngle(this.a.set(0, 1, 0), P.rw)).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), P.rp)).multiply(this.lastQ.setFromAxisAngle(this.a.set(0, 0, 1), P.rr)); this.rideQ.slerp(this.q, P.rf); }
    // --- hands: grabs may pull the ride toward the hand
    this.shift.set(0, 0, 0); const gw = this.seated ? 0 : this.grabW; let gSide: 'L' | 'R' = 'R'; const lead: 'L' | 'R' = this.goofy ? 'R' : 'L', trail: 'L' | 'R' = this.goofy ? 'L' : 'R';
    if (gw > 0.01) { gSide = this.grabId === 'indy' || this.grabId === 'tail' ? trail : lead; this.edge(this.grabId, sg, this.d); this.d.applyQuaternion(this.rideQ).add(this.rideP); g.clavicle(gSide, this.d); const S = g.pos[g.arm[gSide].up1]; this.c.copy(S).sub(this.d); const need = this.c.length() - arm * (0.89 + 0.045 * this.lively(37, s.time)); if (need > 0) this.shift.copy(this.c).normalize().multiplyScalar(need * gw); this.rideP.add(this.shift);
      { this.a.set(0, 1, 0).applyQuaternion(this.rideQ); const room = leg * (0.53 - 0.15 * smoothstep(0.2, 0.7, r.grabT)) - this.b.copy(this.hip).sub(this.rideP).dot(this.a) + deck; if (room > 0) { this.rideP.addScaledVector(this.a, -room); this.shift.addScaledVector(this.a, -room); } } // the hips stay over the board, not on it
      for (const k of SIDES) { this.foot(k, this.b); this.b.applyQuaternion(this.rideQ).add(this.rideP); this.b.y += g.ankleY; this.b.sub(g.pos[g.leg[k].up1]); const l = this.b.length(), short = leg * (0.485 + 0.075 * this.lively(k === 'L' ? 23 : 31, s.time)) - l; if (short > 0) { this.b.multiplyScalar(short / l); this.rideP.add(this.b); this.shift.add(this.b); } } this.d.add(this.shift);
      if (this.dt > 1e-5) this.miss = r.grab ? clamp(this.miss + (this.a.copy(S).sub(this.d).length() / arm - 0.9 - 0.03 * this.lively(37, s.time)) * this.dt * 9, 0, 0.42) : damp(this.miss, 0, 5, this.dt); } // still out of reach: fold and lean further until the hand really has the edge
    this.rideM.compose(this.rideP, this.rideQ, this.a.set(1, 1, 1));
    // --- legs
    for (const k of SIDES) {
      const L = g.leg[k], fr = k === 'L' ? P.fl : P.fr, sgn = k === 'L' ? -1 : 1, fp = this.foot(k, this.b); this.b.applyQuaternion(this.rideQ).add(this.rideP);
      if (st === 'kneel') { // shins on the pad, sitting on the heels
        this.c.copy(this.b); this.c.y += 0.045; const hipP = g.pos[L.up1]; this.e.copy(this.c).sub(hipP); const dl = this.e.length(); this.e.multiplyScalar(L.l1 / dl).add(hipP); this.f.set(this.e.x, this.rideP.y + this.ride.feet.l[1] + 0.075, this.e.z + L.l2 * 0.97); this.e.y = Math.max(this.e.y, this.rideP.y + this.ride.feet.l[1] + 0.055); this.a.set(0, 0.25, -1).normalize(); g.points(L, this.e, this.f, this.a); this.q.setFromAxisAngle(this.a.set(1, 0, 0), -1.25); g.q[L.end].copy(this.q); const t = g.id[k === 'L' ? 'toe2-1.L' : 'toe2-1.R']; g.q[t].copy(this.q); continue;
      }
      const toeOut = side ? 0.2 : st === 'sit' ? 0.12 : st === 'slalom' ? 0.05 : 0.09, faceYaw = side ? -PI / 2 * sg : 0; this.q.setFromAxisAngle(this.U, faceYaw - sgn * toeOut); this.q.premultiply(this.rideQ); // foot flat on the deck, toes a little out
      this.e.copy(g.rest[L.end]).sub(this.a.set(g.rest[L.end].x, 0, g.rest[L.end].z - 0.075)).applyQuaternion(this.q); this.c.copy(this.b).add(this.e); void fp;
      if (fr > 0) { const p = k === 'L' ? [P.llR, P.llU, P.llF, P.tl] : [P.rrR, P.rrU, P.rrF, P.tr]; this.f.copy(this.hip).addScaledVector(this.a.set(1, 0, 0).applyQuaternion(this.q2), p[0] * leg).addScaledVector(this.a.set(0, 1, 0).applyQuaternion(this.q2), p[1] * leg).addScaledVector(this.a.set(0, 0, -1).applyQuaternion(this.q2), p[2] * leg); this.c.lerp(this.f, fr); this.q3.copy(this.q2).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), -p[3])); this.q.slerp(this.q3, fr); }
      this.d.set(0, 0, -1).applyQuaternion(this.q).addScaledVector(this.a.set(sgn, 0, 0).applyQuaternion(this.q2), P.k); if (this.c.distanceTo(g.pos[L.up1]) > leg * 0.5) this.d.y += 0.15; g.solve(L, this.c, this.d.normalize()); g.endRot(L, this.q); g.q[g.id[k === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(this.q);
    }
    // --- handle: on the line to the boat, close to the hips; the free hand swaps when the body turns past it
    this.c.copy(this.tow).sub(this.hip); this.c.y *= 0.8; this.c.normalize(); { const u = Math.min(1, Math.abs(Math.sin(r.flip / 2)) * 1.6) * 0.8; if (u > 0.01) this.c.multiplyScalar(1 - u).addScaledVector(this.F, 0.85 * u).addScaledVector(this.U, -0.15 * u).normalize(); } /* upside down the bar stays at the hips */ const passing = Math.sin(clamp(1 - r.pass, 0, 1) * PI) * (r.pass > 0.02 ? 1 : 0), fx = this.c.dot(this.F), rx = this.c.dot(this.R), phi = Math.atan2(-rx, fx); // + = boat on the rider's left
    const okL = phi > -0.95 || phi < -2.85, okR = phi < 0.95 || phi > 2.85; let wl = P.hl, wr = P.hr; if (!okL) wl = 0; if (!okR) wr = 0; if (side && r.mode !== 'air' && P.hl > 0.5 && P.hr > 0.5) { wl = 1; wr = 1; this.across = Math.abs(phi) > (this.across ? 1.28 : 1.5); if (this.across) { if (phi > 0) wr = 0; else wl = 0; } } // rope behind the back: the far hand lets go and balances
     if (this.looseGoal && wl > 0.5 && wr > 0.5) { if (this.goofy) wl = 0; else wr = 0; } if (wl < 0.5 && wr < 0.5 && P.hl > 0.5 && P.hr > 0.5) { if (phi > 0) wl = 1; else wr = 1; } if (this.goofy && P.hl !== P.hr && !r.sig) { const t = wl; wl = wr; wr = t; }
    if (gw > 0.3) { if (gSide === 'L') { wl = 0; wr = 1; } else { wr = 0; wl = 1; } } if (!r.sig) { if (wl < 0.5 && wr > 0.5 && this.pullR < 0.85) wl = 1; else if (wr < 0.5 && wl > 0.5 && this.pullL < 0.85) wr = 1; } // the new hand is on before the old one lets go
    if (this.dt > 1e-5) { const q = gw > 0.3 ? 1.35 : 1; this.pullL = clamp(this.springs.step(KI.hl, wl, this.dt, q), 0, 1); this.pullR = clamp(this.springs.step(KI.hr, wr, this.dt, q), 0, 1); } const anyHold = Math.max(this.pullL, this.pullR), sigOff = r.sig !== null && P.hl < 0.5 && P.hr < 0.5;
    this.holding = !sigOff || anyHold > 0.4; const reach = P.reach * (arm / 0.56) * (1 - 0.25 * passing), behind = 0.05 * (this.palm = damp(this.palm, Math.abs(phi) > 1.9 ? 1 : 0, 9, this.dt)); this.handle.copy(this.hip).addScaledVector(this.U, P.hu + behind).addScaledVector(this.c, reach + 0.05); if (Math.abs(P.btip) > 0.6) this.handle.copy(g.pos[g.id.head]).addScaledVector(this.c, arm * 0.8);
    const rail = this.axis.crossVectors(this.c, this.U).normalize(); rail.addScaledVector(this.U, 0.5 * (this.pullL - this.pullR)).normalize();
    this.keepBar(rail, arm, s.time);
    // the bar has weight and hangs on a rope: it follows the hands' plan smoothly, in world directions
    this.hh.copy(this.handle).sub(this.hip).applyQuaternion(this.groupQ); if (!this.barOn || this.hh.distanceToSquared(this.hv) > 0.8) { this.hv.copy(this.hh); this.barOn = true; } else this.hv.lerp(this.hh, 1 - Math.exp(-this.dt * 20)); this.handle.copy(this.hv).applyQuaternion(this.invQ).add(this.hip); this.keepBar(rail, arm, s.time);
    this.m.makeBasis(rail, this.a.crossVectors(rail, this.c).negate().normalize(), this.b.crossVectors(rail, this.a)); this.handleQ.setFromRotationMatrix(this.m);
    for (const k of SIDES) {
      const L = g.arm[k], H = g.hand[k], w = k === 'L' ? this.pullL : this.pullR, sgn = k === 'L' ? -1 : 1, fR = k === 'L' ? P.lR : P.rR, fU = k === 'L' ? P.lU : P.rU, fF = k === 'L' ? P.lF : P.rF, el = k === 'L' ? P.el : P.er; const grabbing = gw > 0.01 && gSide === k;
      // free target
      this.b.copy(this.hip).addScaledVector(this.a.set(1, 0, 0).applyQuaternion(this.q2), fR * arm).addScaledVector(this.a.set(0, 1, 0).applyQuaternion(this.q2), fU * arm).addScaledVector(this.a.set(0, 0, -1).applyQuaternion(this.q2), fF * arm); let curl = k === 'L' ? P.cl : P.cr, spread = k === 'L' ? P.sl : P.sr;
      this.e.copy(this.b).sub(g.pos[L.up1]).normalize(); this.f.set(-sgn, 0, 0).applyQuaternion(this.q2).addScaledVector(this.a.set(0, -1, 0), 0.35); g.handRot(k, this.e, this.f, this.q);
      if (grabbing) { this.edge(this.grabId, sg, this.d); this.d.applyQuaternion(this.rideQ).add(this.rideP); this.b.lerp(this.d, gw); this.e.copy(this.d).sub(g.pos[L.up1]).normalize(); this.edgeIn(this.grabId, sg, this.f); this.f.applyQuaternion(this.rideQ).negate(); this.f.negate(); g.handRot(k, this.e, this.f, this.q3); this.q.slerp(this.q3, gw); curl += (0.72 - curl) * gw; spread *= 1 - gw; }
      if (w > 0.001) { this.d.copy(this.handle).addScaledVector(rail, sgn * 0.085); this.e.copy(this.c).addScaledVector(this.U, 0.25); this.a.copy(this.d).sub(g.pos[L.up1]).normalize(); this.e.addScaledVector(this.a, 0.9).normalize(); this.f.copy(this.U).negate().addScaledVector(this.c, 0.25); g.handRot(k, this.e, this.f, this.q3); if (this.palm > 0.01) { this.f.negate(); g.handRot(k, this.e, this.f, this.lq); this.q3.slerp(this.lq, this.palm); } this.b.lerp(this.d, w); this.q.slerp(this.q3, w); curl += (1 - curl) * w; spread *= 1 - w; }
      g.softHand(k, this.q); const useGrip = Math.max(w, grabbing ? gw : 0); this.a.copy(H.grip).applyQuaternion(this.q); this.b.addScaledVector(this.a, -(0.35 + 0.65 * useGrip)); g.clavicle(k, this.b);
      { const need = arm * 0.42 - this.a.copy(this.b).sub(g.pos[L.up1]).length(); if (need > 0) this.b.addScaledVector(this.a.set(sgn * 0.5, -0.2, -0.85).applyQuaternion(this.q2), need * 1.4 * (1 - w * w)); if (w > 0.01 && w < 0.99) this.b.addScaledVector(this.a.set(0, 0, -1).applyQuaternion(this.q2), arm * 0.3 * Math.sin(PI * w) * (1 - gw)); } // a hand never passes through its own shoulder
      { const m = k === 'L' ? this.wasL : this.wasR; this.lq.copy(this.q2).invert(); this.a.copy(this.b).sub(this.hip).applyQuaternion(this.lq); if (this.handsOn && this.dt > 0) { const l = this.e.copy(this.a).sub(m).length(), most = 5.6 * this.dt; if (l > most) this.a.copy(m).addScaledVector(this.e, most / l); } m.copy(this.a); this.b.copy(this.a).applyQuaternion(this.q2).add(this.hip); } // nor moves faster than a real arm can
      { const S = g.pos[L.up1], l = this.a.copy(this.b).sub(S).length(), hi = arm * (0.94 + 0.03 * this.lively(k === 'L' ? 71 : 73, s.time)), lo = arm * (0.41 + 0.035 * this.lively(k === 'L' ? 83 : 89, s.time)); if (l > hi && w < 0.6 && !grabbing) this.b.copy(S).addScaledVector(this.a, hi / l); else if (l < lo && l > 1e-4) this.b.copy(S).addScaledVector(this.a, lo / l); }
      this.f.set(sgn * (0.55 + 0.6 * el), -0.9 + 0.8 * Math.max(0, el), 0.35).applyQuaternion(this.q2); this.f.normalize(); g.solve(L, this.b, this.f); for (let it = 0; it < 4; it++) { this.e.copy(H.grip).applyQuaternion(this.q); if (!g.limitHand(k, this.q, 1.05 + 0.04 * it)) break; this.b.addScaledVector(this.e, useGrip).addScaledVector(this.a.copy(H.grip).applyQuaternion(this.q), -useGrip); g.solve(L, this.b, this.f); } /* the wrist bends as far as it can, then the arm makes room */ g.softWrist(k, this.q); g.limitHand(k, this.q, 1.3); g.endRot(L, this.q); if (k === 'R') this.handsOn = true; g.fingers(k, curl, spread, this.celebration === 'point' && this.celW > 0.5 && k === 'R' ? 1 : 0);
    }
    if (sigOff && P.rf < 0.5) this.handle.copy(g.pos[g.arm.R.end]); else if (sigOff) this.handle.copy(this.a.set(0, 0.055, -0.115).applyQuaternion(g.q[g.id.head])).add(g.pos[g.id.head]); g.extras(); // no hands? then the handle goes between the teeth
  }
  /** Grab points in ride space. sg = -1 for goofy. Toe edge is +x for regular riders. */
  private edge(id: string, sg: number, out: THREE.Vector3) { const { w, t } = this.dim, front = this.ride.stance !== 'side', l = front ? Math.min(this.dim.l, 0.2 * this.rig.legLen / 0.86) : this.dim.l; /* nobody reaches the tips of long skis: the hand takes the edge beside the boot */ if (id === 'indy') out.set(w * sg, t * 0.4, 0.1); else if (id === 'melon') out.set(-w * sg, t * 0.4, -0.06); else if (id === 'tail') out.set((front ? w : 0.02) * sg, t, l * 0.97); else out.set((front ? -w : 0.02 * sg) * (front ? sg : 1), t, -l * 0.97); return out.setY(out.y + this.ride.feet.l[1] * 0.4); }
  private edgeIn(id: string, sg: number, out: THREE.Vector3) { if (id === 'indy') out.set(-sg, 0.2, 0); else if (id === 'melon') out.set(sg, 0.2, 0); else if (id === 'tail') out.set(0, 0.2, -1); else out.set(0, 0.2, 1); return out; }
}
