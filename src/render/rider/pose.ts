// Turns the simulation's rider state into a full-body pose: blended target numbers, then inverse kinematics. No clips, no allocation per frame.
import * as THREE from 'three/webgpu';
import { clamp, damp, smoothstep } from '../../core/rng.ts';
import type { RideDef } from '../../data/gear.ts';
import type { View } from '../types.ts';
import type { Rig } from './rig.ts';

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
const env = (t: number, a = 0.18, b = 0.2) => smoothstep(0, a, t) * (1 - smoothstep(1 - b, 1, t));

export interface AnimState { r: View['rider']; dt: number; time: number; boatTow: THREE.Vector3 }
const G_ = { indy: { hl: 1, hr: 0 }, melon: { hl: 0, hr: 1 }, tail: { hl: 1, hr: 0 }, nose: { hl: 0, hr: 1 } } as Record<string, Partial<Pose>>;

export class Animator {
  rig: Rig; ride: RideDef; goofy: boolean; celebration: string; readonly pose: Pose = { ...ZERO }; private base: Pose = { ...ZERO }; private tmp: Pose = { ...ZERO };
  /** size of the ride for grabs: half length, half width, thickness (m) */ dim = { l: 0.68, w: 0.21, t: 0.05 };
  /** results for the caller */ readonly rideM = new THREE.Matrix4(); readonly groupQ = Qn(); readonly handle = V(); readonly handleQ = Qn(); holding = true; readonly expr = [0, 0, 0, 0, 0]; bend = 0;
  private sw = 0; private swT = 0; private lastSwitched = false; private lastMode = 'water'; private lastYaw = 0; private yawV = 0; private susp = 0; private suspV = 0; private lastVy = 0; private grabW = 0; private grabId = 'indy'; private surfW = 0; private surfId = 'nosepress'; private pullL = 1; private pullR = 1; private wobT = 0; private cel = 0; private celW = 0; private blinkT = 2; private joy = 0; private tuck = 0; private land = 0; private pop = 0; private pass = 0; private idle = 0; private seated: boolean;
  private dt = 0; private a = V(); private b = V(); private c = V(); private d = V(); private e = V(); private f = V(); private F = V(); private R = V(); private U = new THREE.Vector3(0, 1, 0); private q = Qn(); private q2 = Qn(); private q3 = Qn(); private body = Qn(); private hip = V(); private tow = V(); private look = V(); private m = new THREE.Matrix4(); private rideP = V(); private rideQ = Qn(); private gl = V(); private gr = V(); private axis = V(); private shift = V(); private invQ = Qn(); private lastQ = Qn();
  constructor(rig: Rig, ride: RideDef, goofy: boolean, celebration: string) { this.rig = rig; this.ride = ride; this.goofy = goofy; this.celebration = celebration; this.seated = ride.stance === 'sit' || ride.stance === 'kneel'; }
  celebrate(sec = 1.6) { this.cel = sec; }
  landed(good: boolean, big: boolean) { if (good) this.joy = big ? 1.6 : 0.8; if (big) this.celebrate(); }
  reset() { this.sw = this.swT = 0; this.lastSwitched = false; this.cel = 0; this.joy = 0; this.susp = this.suspV = 0; this.lastMode = 'water'; }

  /** Feet in ride space for the stance. For goofy riders the other foot leads. */
  private foot(side: 'L' | 'R', out: THREE.Vector3) {
    const f = this.ride.feet, s = this.ride.stance, src = s === 'side' && this.goofy !== (side === 'R') ? f.r : s === 'side' ? f.l : side === 'L' ? f.l : f.r; out.set(src[0], src[1], src[2]);
    if (s === 'sit') { const y = src[1], wide = Math.abs(src[0]) > 0.24; out.set((side === 'L' ? -1 : 1) * (wide ? 0.4 : 0.13), y < 0.35 ? y - 0.02 : Math.max(0.03, y - 0.44), wide ? src[2] - 0.12 : src[2] - (y < 0.35 ? 0.62 : 0.5)); } return out;
  }
  /** Stance on the water, before any trick. */
  private stance(P: Pose, s: AnimState) {
    const st = this.ride.stance, r = s.r, pull = 0.35 + 0.65 * r.tension, carve = Math.abs(r.edge); set(P, ZERO); const boatSide = this.goofy ? -1 : 1;
    if (st === 'side') { P.h = 0.8 - 0.07 * carve; P.hz = 0.05 + 0.2 * pull * (0.35 + 0.65 * carve); P.hf = -0.06 - 0.03 * carve; P.open = 0.28; P.st = 0.42; P.pp = 0.2; P.sb = 0.12; P.pr = -0.1 * pull * boatSide * -1; P.ss = (0.06 + 0.2 * pull * (0.4 + 0.6 * carve)) * boatSide; P.reach = 0.45 + 0.27 * pull; P.hu = 0.12; P.k = 0.28; }
    else if (st === 'front') { P.h = 0.78 - 0.08 * carve; P.hz = 0.17 + 0.1 * pull; P.open = 0; P.st = 0; P.pp = 0.1; P.sb = 0.02; P.reach = 0.48 + 0.12 * pull; P.hu = 0.2; P.k = 0.06; if (this.ride.id === 'barefoot') { P.hz += 0.16; P.h -= 0.05; P.pp = 0.02; } }
    else if (st === 'slalom') { P.h = 0.76 - 0.06 * carve; P.hz = 0.2 + 0.12 * pull; P.open = 0; P.st = 0.05; P.pp = 0.08; P.sb = 0.03; P.reach = 0.5 + 0.12 * pull; P.hu = 0.16; P.k = 0; }
    else if (st === 'stand') { P.h = 0.88; P.hz = 0.08 + 0.12 * pull; P.open = 0; P.st = 0; P.pp = 0.1; P.sb = 0.05; P.reach = 0.46 + 0.1 * pull; P.hu = 0.2; P.k = 0.15; }
    else if (st === 'sit') { P.h = 0; P.open = 0; P.st = 0; P.pp = -0.12; P.sb = 0.1; P.reach = 0.45 + 0.08 * pull; P.hu = 0.28; P.k = this.ride.feet.l[0] < -0.24 ? 0.7 : 0.16; P.lp = 0.02; }
    else { P.h = 0; P.open = 0; P.st = 0; P.pp = 0.12 - 0.1 * pull; P.sb = 0.1; P.reach = 0.42 + 0.1 * pull; P.hu = 0.12; P.k = 0.1; }
    // look where you are going: into the cut, and at the boat
    P.ly = clamp(r.vu * 0.035, -0.45, 0.45); P.ss += r.edge * 0.12 * (st === 'side' ? 0 : 1);
  }
  private signature(id: string, t: number, P: Pose, sg: number) {
    const e = env(t, 0.2, 0.22), w = t * PI * 2; if (e <= 0) return; const s = Math.sin, c = Math.cos;
    switch (id) {
      case 'starfish': mixIn(P, { h: 0.95, hl: 0, hr: 0, lR: -1.0, lU: 1.15, lF: 0.05, rR: 1.0, rU: 1.15, rF: 0.05, cl: 0, cr: 0, sl: 1, sr: 1, fl: 1, fr: 1, llR: -0.72, llU: -0.66, llF: 0.02, rrR: 0.72, rrU: -0.66, rrF: 0.02, k: 1, sb: -0.18, pp: -0.05, st: 0, open: 0, rf: 1, gR: 0.1, gU: -1.15 - 0.25 * s(t * PI), gF: 0.05, rw: w * 2, rp: 0.3 * s(w), byaw: 0.35 * s(w), broll: 0.5 * s(w), joy: 1, smile: 1 }, e); break;
      case 'helicopter': { const a = w * 3; mixIn(P, { h: 0.95, hl: 0, hr: 0, lR: -0.16 + 0.1 * c(a), lU: 1.72, lF: 0.1 + 0.1 * s(a), rR: 0.16 + 0.1 * c(a), rU: 1.72, rF: 0.1 + 0.1 * s(a), cl: 0.9, cr: 0.9, fl: 1, fr: 1, llR: -0.16, llU: -0.72, llF: 0.32 + 0.22 * s(a), rrR: 0.16, rrU: -0.72, rrF: 0.32 - 0.22 * s(a), sb: -0.1, open: 0, st: 0, rf: 1, gR: 0, gU: 1.05, gF: 0.05, rw: a, rp: 0, lp: 0.5, joy: 0.7, k: 0.1 }, e); break; }
      case 'lawnchair': mixIn(P, { h: 0.6, btip: -1.05, open: 0, st: 0, pp: 0.1, sb: 0.55, hl: 0, hr: 0, lR: -0.26, lU: 1.12, lF: -0.22, rR: 0.26, rU: 1.12, rF: -0.22, cl: 0.4, cr: 0.4, el: 1, er: 1, fl: 1, fr: 1, llR: 0.02, llU: -0.32, llF: 0.8, rrR: 0.02 - 0.05 * s(w * 2), rrU: -0.2 + 0.05 * s(w * 2), rrF: 0.72, tr: 0.4 * s(w * 2), k: 0.25, rf: 1, gR: 0, gU: -0.42, gF: 0.05, rp: 0.0, rw: PI / 2 * sg, lp: 0.35, smile: 1, blink: 0.95, joy: 0.1 }, e); break;
      case 'superman': mixIn(P, { h: 0.9, btip: 1.45, open: 1, st: 0, pp: 0, sb: -0.3, hl: 1, hr: 0, reach: 0.9, hu: 0.5, rR: 0.35, rU: 0.05, rF: -0.12, cr: 1, fl: 1, fr: 1, llR: -0.08, llU: -0.97, llF: -0.1, rrR: 0.08, rrU: -0.97, rrF: -0.1, tl: 1, tr: 1, k: 0, rf: 1, gR: 0, gU: -1.05, gF: -0.12, rp: PI / 2, rw: 0, lp: 1.1, effort: 0.5, joy: 0.5 }, e); break;
      case 'coffin': mixIn(P, { h: 0.98, btip: -1.42 * smoothstep(0, 0.3, t), open: 0, st: 0, pp: 0, sb: 0, hl: 0, hr: 0, lR: 0.12, lU: 0.62, lF: 0.22, rR: -0.12, rU: 0.6, rF: 0.25, cl: 0.1, cr: 0.1, el: -0.4, er: -0.4, fl: 1, fr: 1, llR: -0.17, llU: -0.97, llF: 0, rrR: 0.17, rrU: -0.97, rrF: 0, rf: 1, gR: 0, gU: -1.1, gF: 0.04, rw: PI / 2 * sg, k: 0, lp: 0, blink: 1, smile: 0, effort: 0 }, e); break;
      case 'moonwalk': { const a = w * 3.5, q = (x: number) => ({ u: -0.8 + 0.24 * Math.max(0, s(x)), f: 0.42 * c(x) }), L = q(a), R = q(a + PI); mixIn(P, { h: 0.92, btip: 0.12, open: 0, st: 0.3 * s(a), sb: 0.12, hl: 0, hr: 0, lR: -0.3, lU: 0.42, lF: -0.5 * c(a), rR: 0.3, rU: 0.42, rF: 0.5 * c(a), cl: 0.9, cr: 0.9, fl: 1, fr: 1, llR: -0.1, llU: L.u, llF: L.f, rrR: 0.1, rrU: R.u, rrF: R.f, tl: 0.5 * s(a), tr: -0.5 * s(a), k: 0.05, rf: 1, gR: -0.05, gU: -1.12, gF: 0.12, rw: 0, rp: 0.12 * s(a), effort: 0.35, joy: 0.45, lp: -0.05 }, e); break; }
      case 'windmill': { const a = w * 2.5; mixIn(P, { h: 0.9, open: 0, st: 0.45 * s(a), sb: 0.05, ss: 0.2 * c(a), hl: 0, hr: 0, lR: -0.55 + 0.35 * c(a + 1), lU: 0.62 + 0.75 * s(a + 1), lF: 0.35 * c(a), rR: 0.25 + 0.95 * c(a), rU: 0.68 + 0.95 * s(a), rF: 0.12 + 0.2 * s(a), cl: 0.3, cr: 1, k: 0.6, lp: 0.15 * s(a), ly: 0.4 * c(a), joy: 0.7 }, e); break; }
      case 'airguitar': { const a = w * 7; mixIn(P, { h: 0.82, open: 0, btip: -0.28, st: -0.15, sb: 0.12, hl: 0, hr: 0, lR: -0.78, lU: 0.62, lF: 0.5, rR: 0.12, rU: 0.1 + 0.13 * s(a), rF: 0.42, cl: 0.75, cr: 0.45, er: 0.5, fl: 1, fr: 1, llR: -0.42, llU: -0.7, llF: 0.25, rrR: 0.3, rrU: -0.42, rrF: -0.42, tr: 0.8, k: 0.9, rf: 1, gR: -0.2, gU: 0.1, gF: 0.26, rw: PI / 2, rr: PI / 2, rp: -0.42, lp: -0.25 + 0.3 * s(w * 5), lr: 0.2, joy: 1, effort: 0.3, blink: 0.6 }, e); break; }
      case 'boardflip': { const f = smoothstep(0.12, 0.85, t); mixIn(P, { h: 0.66, open: 0.1, sb: 0.3, hl: 1, hr: 0, rR: 0.95, rU: 0.95, rF: 0.1, cr: 0, sr: 1, fl: 1, fr: 1, llR: -0.24, llU: -0.6, llF: 0.16, rrR: 0.24, rrU: -0.6, rrF: 0.16, k: 0.9, rf: 1, gR: 0, gU: -0.98 - 0.15 * s(f * PI), gF: 0.02, rr: f * PI * 6, rw: f * PI * 2, lp: -0.75, joy: 0.6, panic: 0.25 }, e); break; }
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
    const { r } = s, dt = (this.dt = Math.min(0.05, s.dt)), g = this.rig, P = this.pose, air = r.mode === 'air', time = s.time;
    // --- riding switch: after a half spin the sim resets its yaw, so the turn moves over to us in the same frame
    if (r.switched !== this.lastSwitched) { this.lastSwitched = r.switched; const jump = Math.abs(r.yaw - this.lastYaw); if (jump > 2 || this.lastMode === 'air' || this.lastMode === 'rail') { this.sw = r.switched ? 1 : 0; this.swT = this.sw; } else this.swT = r.switched ? 1 : 0; }
    this.sw = damp(this.sw, this.swT, 9, dt); const yv = dt > 0 ? (r.yaw - this.lastYaw) / dt : 0; this.yawV = Math.abs(yv) > 40 ? this.yawV : damp(this.yawV, yv, 14, dt); this.lastYaw = r.yaw;
    // --- springs: knees soak up vertical jolts, landings push them deep
    if (dt > 0) { const acc = clamp((r.vy - this.lastVy) / dt, -40, 60); this.suspV += (-this.susp * 190 - this.suspV * 17 - (air ? 0 : acc * 0.55)) * dt; this.susp = clamp(this.susp + this.suspV * dt, -0.24, 0.12); } this.lastVy = r.vy;
    if (this.lastMode === 'air' && r.mode === 'water') this.land = clamp(0.25 + r.landImpact * 1.1, 0, 1); this.land = damp(this.land, 0, 5.5, dt); if (r.mode === 'air' && this.lastMode !== 'air') this.pop = 1; this.pop = damp(this.pop, 0, 6, dt); this.lastMode = r.mode;
    this.pass = damp(this.pass, r.pass, 20, dt); this.idle += dt;
    this.stance(P, s);
    const sg = this.goofy ? -1 : 1, spin = clamp(Math.abs(this.yawV) / 7, 0, 1), flipping = Math.min(1, Math.abs(Math.sin(r.flip / 2)) * 3) * (Math.abs(r.flip) > 0.15 ? 1 : 0);
    if (!this.seated) { P.h += this.susp; P.h -= 0.27 * r.crouch; P.sb += 0.28 * r.crouch; P.pp += 0.2 * r.crouch; P.hz += 0.05 * r.crouch; P.h -= 0.3 * this.land; P.sb += 0.3 * this.land; P.pp += 0.22 * this.land; } else { P.sb += 0.25 * r.crouch + 0.3 * this.land - this.susp * 0.6; }
    P.effort = clamp(Math.abs(r.edge) * 0.35 * r.tension + r.crouch * 0.8 + this.land * 0.9, 0, 1);
    // --- air: stretch out of the pop, gather, open up again for the water
    const up = air ? smoothstep(0.06, 0.32, r.airT) * smoothstep(0.05, 0.38, r.ttl) : 0; this.tuck = damp(this.tuck, up, 16, dt);
    if (air) { mixIn(P, { reach: 0.33, hu: 0.1, hz: 0, pr: 0, ss: 0, lp: -0.22 - 0.35 * smoothstep(0.9, 0.2, r.ttl) }, smoothstep(0, 0.2, r.airT)); if (!this.seated) { P.h += 0.16 * this.pop * (1 - this.tuck); P.sb -= 0.15 * this.pop; } }
    if (!this.seated) mixIn(P, { h: 0.68 - 0.16 * flipping - 0.05 * spin, sb: 0.3 + 0.42 * flipping, pp: 0.22 + 0.2 * flipping, k: 0.4 }, this.tuck); else mixIn(P, { sb: 0.3 + 0.35 * flipping, h: 0.08 * (1 - flipping) }, this.tuck);
    if (air) { P.st += Math.sign(this.yawV) * -0.38 * spin * sg * (this.ride.stance === 'side' ? 0 : 1); P.ly += clamp(this.yawV * 0.12, -0.85, 0.85); P.effort = Math.max(P.effort, 0.45 * Math.max(spin, flipping)); }
    // --- surface tricks, rails
    if (r.surface) this.surfId = r.surface; this.surfW = damp(this.surfW, r.surface ? 1 : 0, 9, dt);
    if (this.surfW > 0.01 && !this.seated) { const w = this.surfW, id = this.surfId; if (id === 'nosepress') mixIn(P, { hz: -0.34, h: 0.74, rp: -0.24, ry: 0.05, ss: -0.2 * sg, reach: 0.34, flex: 1 }, w); else if (id === 'tailpress') mixIn(P, { hz: 0.42, h: 0.72, rp: 0.26, ry: 0.05, reach: 0.66, flex: -1 }, w); else mixIn(P, { hz: 0.16, h: 0.68, rp: 0.12, st: (id === 'butterL' ? 0.5 : -0.5) * sg, ly: id === 'butterL' ? 0.8 : -0.8, hr: 0, rR: 0.85, rU: 0.62, rF: 0.1, cr: 0.1, sr: 0.5, flex: -0.6 }, w); P.smile = Math.max(P.smile, 0.7 * w); }
    if (r.mode === 'rail') { const b = r.railB, wv = Math.sin(time * 5.2) * 0.12; mixIn(P, { h: this.seated ? P.h : 0.72, hr: 0, hl: 1, rR: 0.95, rU: 0.72 + b * 0.55 + wv, rF: 0.1, cr: 0, sr: 0.6, ss: -b * 0.7, hx: b * 0.1, lp: -0.35, k: 0.5, panic: clamp(Math.abs(b) * 1.3 - 0.45, 0, 1) }, 1); }
    // --- grabs: one hand lets go and really takes the edge
    const G = this.grabW; if (r.grab) this.grabId = r.grab; this.grabW = damp(G, r.grab && r.ttl > 0.16 ? 1 : 0, r.grab ? 15 : 18, dt); if (this.grabW > 0.01 && !this.seated) mixIn(P, { h: 0.47, sb: 0.55, pp: 0.5, k: 0.3, open: 0.1, st: this.grabId === 'nose' ? 0.5 : this.grabId === 'tail' ? -0.45 : 0.05, hz: this.grabId === 'nose' ? -0.12 : this.grabId === 'tail' ? 0.12 : 0, rp: this.grabId === 'nose' ? 0.32 : this.grabId === 'tail' ? -0.32 : 0, rr: this.grabId === 'melon' ? -0.35 * sg : this.grabId === 'indy' ? 0.2 * sg : 0, lp: -0.3, smile: 0.8 }, this.grabW);
    // --- trouble
    this.wobT = damp(this.wobT, r.mode === 'water' ? r.wobble : 0, 12, dt); if (this.wobT > 0.03) { const w = clamp(this.wobT * 1.6, 0, 1), a = time * 15, S = Math.sin; mixIn(P, { hr: 0, rR: 0.7 + 0.25 * Math.cos(a), rU: 0.85 + 0.55 * S(a), rF: 0.3 * Math.cos(a * 0.9), cr: 0, sr: 1, h: this.seated ? P.h : 0.7 + 0.05 * S(a * 0.7), ss: 0.4 * S(a * 0.6), st: P.st + 0.3 * S(a * 0.5), hx: 0.09 * S(a * 0.6), lr: 0.3 * S(a * 0.6), panic: 1, smile: 0, k: 0.8 }, w); }
    // --- joy
    this.cel = Math.max(0, this.cel - dt); this.joy = Math.max(0, this.joy - dt); this.celW = damp(this.celW, this.cel > 0 && r.mode === 'water' && !r.surface && Math.abs(r.edge) < 0.75 && r.crouch < 0.3 && this.land < 0.35 && this.wobT < 0.1 ? 1 : 0, 9, dt); if (this.celW > 0.01) this.celebrateInto(P, this.celW, time); P.joy = Math.max(P.joy, clamp(this.joy, 0, 1) * 0.9); P.smile = Math.max(P.smile, 0.2 + 0.5 * r.flow);
    if (r.sig && r.sigLen > 0) this.signature(r.sig, clamp(r.sigT / r.sigLen, 0, 1), P, sg);
    this.apply(s, sg);
    // --- face
    this.blinkT -= dt; const bl = this.blinkT < 0.14 ? Math.sin(clamp(this.blinkT / 0.14, 0, 1) * PI) : 0; if (this.blinkT < 0) this.blinkT = 1.6 + ((Math.sin(time * 91.7) + 1) / 2) * 3.6; const X = this.expr, pan = P.panic, jo = P.joy * (1 - pan); X[0] = Math.max(bl, P.blink) * (1 - pan * 0.9); X[1] = damp(X[1], P.effort * (1 - pan) * (1 - jo * 0.7), 12, dt); X[2] = damp(X[2], jo, 10, dt); X[3] = damp(X[3], pan, 14, dt); X[4] = damp(X[4], P.smile * (1 - pan) * (1 - jo) * (1 - X[1] * 0.6), 8, dt);
  }

  private apply(s: AnimState, sg: number) {
    const { r } = s, g = this.rig, P = this.pose, st = this.ride.stance, leg = g.legLen, arm = g.armLen, side = st === 'side';
    this.groupQ.copy(r.quat).multiply(this.q.setFromAxisAngle(this.U, PI * this.sw * (this.goofy ? -1 : 1))); this.invQ.copy(this.groupQ).invert(); this.tow.copy(s.boatTow).sub(r.pos).applyQuaternion(this.invQ); // boat in ride space
    // body heading: sideways riders face the rail and open toward the boat
    const th = side ? -PI / 2 * sg * (1 - P.open) : 0; this.body.setFromAxisAngle(this.U, th + P.byaw); this.F.set(0, 0, -1).applyQuaternion(this.body); this.R.set(1, 0, 0).applyQuaternion(this.body);
    // in the air the board comes up to the rider: hips stay near the turning point of the flip
    this.foot('L', this.gl); this.foot('R', this.gr); const deck = (this.gl.y + this.gr.y) / 2, hipStand = g.hipY, tuckLift = this.seated ? 0 : this.tuck * Math.max(0, 0.95 - (deck + P.h * hipStand)) * 0.85;
    this.rideP.set(P.rx, P.ry + tuckLift, P.rz); this.rideQ.setFromAxisAngle(this.a.set(0, 1, 0), P.rw * (1 - P.rf)).multiply(this.q.setFromAxisAngle(this.a.set(1, 0, 0), P.rp * (1 - P.rf))).multiply(this.q.setFromAxisAngle(this.a.set(0, 0, 1), P.rr * (1 - P.rf)));
    if (st === 'kneel') this.hip.set(0, deck + 0.13 + 0.07 * P.h + this.susp * 0.2, this.gl.z + 0.3).add(this.rideP); else if (st === 'sit') this.hip.set(0, this.ride.feet.l[1] + 0.09 + this.susp * 0.15 + 0.12 * P.h, this.ride.feet.l[2] + 0.1).add(this.rideP);
    else { this.hip.set((this.gl.x + this.gr.x) / 2, deck + tuckLift + P.h * hipStand, (this.gl.z + this.gr.z) / 2 + P.hz * (leg / 0.86)); if (P.h > 0.97) this.hip.y -= 0; }
    this.hip.addScaledVector(this.F, P.hf).addScaledVector(this.R, P.hx); if (P.ry) this.hip.y += P.ry;
    // pelvis, spine and head rotations
    this.q2.copy(this.body).multiply(this.q.setFromAxisAngle(this.a.set(1, 0, 0), -(P.pp + P.btip))).multiply(this.q.setFromAxisAngle(this.a.set(0, 0, 1), -(P.pr + P.broll)));
    this.q3.setFromAxisAngle(this.a.set(0, 1, 0), P.st * (side ? sg : 1)).multiply(this.q.setFromAxisAngle(this.a.set(1, 0, 0), -P.sb)).multiply(this.q.setFromAxisAngle(this.a.set(0, 0, 1), -P.ss));
    this.look.set(0, 0, -1); const free = P.rf > 0.5 || Math.abs(P.btip) > 0.3; if (free) this.q.copy(this.q2).multiply(this.q3).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), P.lp)); else { this.q.setFromAxisAngle(this.U, -P.ly).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), P.lp)); } this.q.multiply(this.lastQ.setFromAxisAngle(this.a.set(0, 0, 1), -P.lr));
    g.trunk(this.hip, this.q2, this.q3, this.q);
    // where the ride really is
    if (P.rf > 0) { this.b.copy(this.hip).addScaledVector(this.a.set(1, 0, 0).applyQuaternion(this.q2), P.gR * leg).addScaledVector(this.a.set(0, 1, 0).applyQuaternion(this.q2), P.gU * leg * 0.98).addScaledVector(this.a.set(0, 0, -1).applyQuaternion(this.q2), P.gF * leg); this.rideP.lerp(this.b, P.rf); this.q.copy(this.q2).multiply(this.lastQ.setFromAxisAngle(this.a.set(0, 1, 0), P.rw)).multiply(this.lastQ.setFromAxisAngle(this.a.set(1, 0, 0), P.rp)).multiply(this.lastQ.setFromAxisAngle(this.a.set(0, 0, 1), P.rr)); this.rideQ.slerp(this.q, P.rf); }
    // --- hands: grabs may pull the ride toward the hand
    this.shift.set(0, 0, 0); const gw = this.seated ? 0 : this.grabW; let gSide: 'L' | 'R' = 'R'; const lead: 'L' | 'R' = this.goofy ? 'R' : 'L', trail: 'L' | 'R' = this.goofy ? 'L' : 'R';
    if (gw > 0.01) { gSide = this.grabId === 'indy' || this.grabId === 'tail' ? trail : lead; this.edge(this.grabId, sg, this.d); this.d.applyQuaternion(this.rideQ).add(this.rideP); g.clavicle(gSide, this.d); const S = g.pos[g.arm[gSide].up1]; this.c.copy(S).sub(this.d); const need = this.c.length() - arm * 0.9; if (need > 0) this.shift.copy(this.c).normalize().multiplyScalar(need * gw); this.rideP.add(this.shift); this.d.add(this.shift); }
    this.rideM.compose(this.rideP, this.rideQ, this.a.set(1, 1, 1));
    // --- legs
    for (const k of ['L', 'R'] as const) {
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
    this.c.copy(this.tow).sub(this.hip); this.c.y *= 0.8; this.c.normalize(); const passing = Math.sin(clamp(1 - r.pass, 0, 1) * PI) * (r.pass > 0.02 ? 1 : 0), fx = this.c.dot(this.F), rx = this.c.dot(this.R), phi = Math.atan2(-rx, fx); // + = boat on the rider's left
    const okL = phi > -0.95 || phi < -2.85, okR = phi < 0.95 || phi > 2.85; let wl = P.hl, wr = P.hr; if (!okL) wl = 0; if (!okR) wr = 0; if (side && r.mode !== 'air' && P.hl > 0.5 && P.hr > 0.5) { wl = 1; wr = 1; } if (wl < 0.5 && wr < 0.5 && P.hl > 0.5 && P.hr > 0.5) { if (phi > 0) wl = 1; else wr = 1; } if (this.goofy && P.hl !== P.hr && !r.sig) { const t = wl; wl = wr; wr = t; }
    if (gw > 0.3) { if (gSide === 'L') { wl = 0; wr = 1; } else { wr = 0; wl = 1; } } this.pullL = damp(this.pullL, wl, 18, this.dt); this.pullR = damp(this.pullR, wr, 18, this.dt); const anyHold = Math.max(this.pullL, this.pullR), sigOff = r.sig !== null && P.hl < 0.5 && P.hr < 0.5;
    this.holding = !sigOff || anyHold > 0.4; const reach = P.reach * (arm / 0.56) * (1 - 0.25 * passing), behind = Math.abs(phi) > 1.9 ? 0.05 : 0; this.handle.copy(this.hip).addScaledVector(this.U, P.hu + behind).addScaledVector(this.c, reach + 0.05); if (Math.abs(P.btip) > 0.6) this.handle.copy(g.pos[g.id.head]).addScaledVector(this.c, arm * 0.8);
    const rail = this.axis.crossVectors(this.c, this.U).normalize(); if (this.pullL > 0.5 && this.pullR < 0.5) rail.addScaledVector(this.U, 0.5).normalize(); else if (this.pullR > 0.5 && this.pullL < 0.5) rail.addScaledVector(this.U, -0.5).normalize();
    for (let it = 0; it < 3; it++) for (const k of ['L', 'R'] as const) { if ((k === 'L' ? this.pullL : this.pullR) < 0.5) continue; const S = g.pos[g.arm[k].up1]; this.a.copy(this.handle).addScaledVector(rail, k === 'L' ? -0.085 : 0.085).sub(S); const over = this.a.length() - (arm + 0.05) * 0.985; if (over > 0) this.handle.addScaledVector(this.a.normalize(), -over); }
    this.m.makeBasis(rail, this.a.crossVectors(rail, this.c).negate().normalize(), this.b.crossVectors(rail, this.a)); this.handleQ.setFromRotationMatrix(this.m);
    for (const k of ['L', 'R'] as const) {
      const L = g.arm[k], H = g.hand[k], w = k === 'L' ? this.pullL : this.pullR, sgn = k === 'L' ? -1 : 1, fR = k === 'L' ? P.lR : P.rR, fU = k === 'L' ? P.lU : P.rU, fF = k === 'L' ? P.lF : P.rF, el = k === 'L' ? P.el : P.er; const grabbing = gw > 0.01 && gSide === k;
      // free target
      this.b.copy(this.hip).addScaledVector(this.a.set(1, 0, 0).applyQuaternion(this.q2), fR * arm).addScaledVector(this.a.set(0, 1, 0).applyQuaternion(this.q2), fU * arm).addScaledVector(this.a.set(0, 0, -1).applyQuaternion(this.q2), fF * arm); let curl = k === 'L' ? P.cl : P.cr, spread = k === 'L' ? P.sl : P.sr;
      this.e.copy(this.b).sub(g.pos[L.up1]).normalize(); this.f.set(-sgn, 0, 0).applyQuaternion(this.q2).addScaledVector(this.a.set(0, -1, 0), 0.35); g.handRot(k, this.e, this.f, this.q);
      if (grabbing) { this.edge(this.grabId, sg, this.d); this.d.applyQuaternion(this.rideQ).add(this.rideP); this.b.lerp(this.d, gw); this.e.copy(this.d).sub(g.pos[L.up1]).normalize(); this.edgeIn(this.grabId, sg, this.f); this.f.applyQuaternion(this.rideQ).negate(); this.f.negate(); g.handRot(k, this.e, this.f, this.q3); this.q.slerp(this.q3, gw); curl += (0.72 - curl) * gw; spread *= 1 - gw; }
      if (w > 0.001) { this.d.copy(this.handle).addScaledVector(rail, sgn * 0.085); this.e.copy(this.c).addScaledVector(this.U, 0.25); this.a.copy(this.d).sub(g.pos[L.up1]).normalize(); this.e.addScaledVector(this.a, 0.9).normalize(); this.f.copy(this.U).negate().addScaledVector(this.c, 0.25); if (Math.abs(phi) > 1.9) this.f.negate(); g.handRot(k, this.e, this.f, this.q3); this.b.lerp(this.d, w); this.q.slerp(this.q3, w); curl += (1 - curl) * w; spread *= 1 - w; }
      const useGrip = Math.max(w, grabbing ? gw : 0); this.a.copy(H.grip).applyQuaternion(this.q); this.b.addScaledVector(this.a, -(0.35 + 0.65 * useGrip)); g.clavicle(k, this.b);
      this.f.set(sgn * (0.55 + 0.6 * el), -0.9 + 0.8 * Math.max(0, el), 0.35).applyQuaternion(this.q2); g.solve(L, this.b, this.f.normalize()); g.endRot(L, this.q); g.fingers(k, curl, spread, this.celebration === 'point' && this.celW > 0.5 && k === 'R' ? 1 : 0);
    }
    if (sigOff && P.rf < 0.5) this.handle.copy(g.pos[g.arm.R.end]); else if (sigOff) this.handle.copy(this.a.set(0, 0.055, -0.115).applyQuaternion(g.q[g.id.head])).add(g.pos[g.id.head]); g.extras(); // no hands? then the handle goes between the teeth
  }
  /** Grab points in ride space. sg = -1 for goofy. Toe edge is +x for regular riders. */
  private edge(id: string, sg: number, out: THREE.Vector3) { const { l, w, t } = this.dim; if (id === 'indy') out.set(w * sg, t * 0.4, 0.1); else if (id === 'melon') out.set(-w * sg, t * 0.4, -0.06); else if (id === 'tail') out.set(0.02 * sg, t, l * 0.97); else out.set(0.02 * sg, t, -l * 0.97); return out.setY(out.y + this.ride.feet.l[1] * 0.4); }
  private edgeIn(id: string, sg: number, out: THREE.Vector3) { if (id === 'indy') out.set(-sg, 0.2, 0); else if (id === 'melon') out.set(sg, 0.2, 0); else if (id === 'tail') out.set(0, 0.2, -1); else out.set(0, 0.2, 1); return out; }
}
