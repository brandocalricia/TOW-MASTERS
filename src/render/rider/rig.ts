// Forward and inverse kinematics on the rider's bones. All rest rotations are the identity, so a bone's rotation maps rest directions to posed ones.
// Everything works in rider space (metres, feet at the origin, front = -z) and allocates nothing after construction.
import * as THREE from 'three/webgpu';
import type { RiderParts } from './create.ts';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);
export interface Limb { up1: number; up2: number; lo1: number; lo2: number; end: number; l1: number; l2: number; d1: THREE.Vector3; d2: THREE.Vector3; /** rest bend normal */ n: THREE.Vector3; n2: THREE.Vector3; /** where the elbow or knee pointed last frame, and the limb's own direction then */ bend: THREE.Vector3; along: THREE.Vector3; known: boolean }
export interface Hand { fingers: number[][]; /** index to little finger */ knuckle: THREE.Vector3; out: THREE.Vector3; palm: THREE.Vector3; thumbAxis: THREE.Vector3; grip: THREE.Vector3 }

export const SIDES = ['L', 'R'] as const; // shared, so loops in update() make no garbage
const FOLLOW1 = ['eye.L', 'eye.R', 'clavicle.L', 'clavicle.R'], FOLLOW2 = ['shoulder01.L', 'shoulder01.R'], FOLLOW3 = ['toe2-1.L', 'toe2-1.R'];
/** Cosine of the tightest an elbow folds, 26 degrees. */
const FOLDED = 0.899;
export class Rig {
  readonly p: RiderParts; readonly n: number; readonly q: THREE.Quaternion[]; readonly pos: THREE.Vector3[]; readonly rest: THREE.Vector3[]; readonly off: THREE.Vector3[];
  readonly arm: { L: Limb; R: Limb }; readonly leg: { L: Limb; R: Limb }; readonly hand: { L: Hand; R: Hand }; readonly spine: number[]; readonly neck: number[]; readonly id: Record<string, number>;
  readonly legLen: number; readonly armLen: number; readonly hipY: number; readonly ankleY: number; readonly shoulderW: number; readonly torso: number;
  private m1 = new THREE.Matrix4(); private m2 = new THREE.Matrix4(); private a = V(); private b = V(); private c = V(); private e = V(); private q1 = Q(); private q2 = Q(); private q3 = Q();
  constructor(p: RiderParts) {
    this.p = p; this.id = p.boneId; const N = (this.n = p.bones.length), r = p.rest; this.rest = Array.from({ length: N }, (_, i) => new THREE.Vector3(r[i * 3], r[i * 3 + 1], r[i * 3 + 2])); this.pos = this.rest.map((x) => x.clone()); this.q = this.rest.map(Q);
    this.off = this.rest.map((x, i) => (p.parent[i] < 0 ? x.clone() : x.clone().sub(this.rest[p.parent[i]])));
    const id = this.id, limb = (a: string[], fwd: THREE.Vector3 | null): Limb => { const [u1, u2, l1, l2, e] = a.map((k) => id[k]), d1 = this.rest[l1].clone().sub(this.rest[u1]), d2 = this.rest[e].clone().sub(this.rest[l1]), L1 = d1.length(), L2 = d2.length(); d1.normalize(); d2.normalize(); const n = fwd ? V().crossVectors(d1, fwd).normalize() : V().crossVectors(d1, d2).normalize(), n2 = fwd ? V().crossVectors(d2, fwd).normalize() : n.clone(); return { up1: u1, up2: u2, lo1: l1, lo2: l2, end: e, l1: L1, l2: L2, d1, d2, n, n2, bend: V(), along: V(), known: false }; };
    const arm = (s: string) => limb(['upperarm01' + s, 'upperarm02' + s, 'lowerarm01' + s, 'lowerarm02' + s, 'wrist' + s], null), leg = (s: string) => limb(['upperleg01' + s, 'upperleg02' + s, 'lowerleg01' + s, 'lowerleg02' + s, 'foot' + s], new THREE.Vector3(0, 0, -1));
    this.arm = { L: arm('.L'), R: arm('.R') }; this.leg = { L: leg('.L'), R: leg('.R') };
    const hand = (s: string): Hand => {
      const fingers = [1, 2, 3, 4, 5].map((f) => [1, 2, 3].map((k) => id[`finger${f}-${k}${s}`])), w = this.rest[id['wrist' + s]], knuckle = this.rest[fingers[4][0]].clone().sub(this.rest[fingers[1][0]]).normalize(), out = this.rest[fingers[2][0]].clone().sub(w).normalize(), palm = V().crossVectors(knuckle, out).normalize(); if (s === '.L') palm.negate();
      out.crossVectors(palm, knuckle).normalize(); if (out.dot(V().subVectors(this.rest[fingers[2][0]], w)) < 0) out.negate();
      // fingers rest slightly curled toward the palm: make sure `palm` points that way
      const curl = this.rest[fingers[2][2]].clone().sub(this.rest[fingers[2][1]]).normalize(); if (curl.dot(palm) < 0) palm.negate();
      const t = this.rest[fingers[0][2]].clone().sub(this.rest[fingers[0][0]]).normalize(), thumbAxis = V().crossVectors(t, palm).normalize(), grip = this.rest[fingers[2][0]].clone().addScaledVector(out, 0.012).addScaledVector(palm, 0.03).sub(w); return { fingers, knuckle, out, palm, thumbAxis, grip };
    };
    this.hand = { L: hand('.L'), R: hand('.R') }; this.spine = [5, 4, 3, 2, 1].map((k) => id['spine0' + k]); this.neck = ['neck01', 'neck02', 'neck03', 'head'].map((k) => id[k]);
    this.legLen = this.leg.L.l1 + this.leg.L.l2; this.armLen = this.arm.L.l1 + this.arm.L.l2; this.hipY = this.rest[this.leg.L.up1].y; this.ankleY = this.rest[id['foot.L']].y; this.shoulderW = Math.abs(this.rest[id['upperarm01.L']].x); this.torso = this.rest[id.neck01].y - this.rest[id.root].y;
  }
  /** Place a child from its parent's current transform. */
  follow(i: number) { const pa = this.p.parent[i]; this.pos[i].copy(this.off[i]).applyQuaternion(this.q[pa]).add(this.pos[pa]); }
  /** Pelvis at hip-joint height point `at`, orientation q; then the spine bends by s (total rotation in pelvis space) and the head turns toward h. */
  trunk(at: THREE.Vector3, q: THREE.Quaternion, s: THREE.Quaternion, headQ: THREE.Quaternion) {
    const root = this.id.root, id = this.id; this.q[root].copy(q);
    this.a.copy(this.rest[this.leg.L.up1]).add(this.rest[this.leg.R.up1]).multiplyScalar(0.5).sub(this.rest[root]).applyQuaternion(q); this.pos[root].copy(at).sub(this.a);
    this.q1.identity().slerp(s, 0.2); let pa = root; for (const i of this.spine) { this.follow(i); this.q[i].copy(this.q[pa]).multiply(this.q1); pa = i; }
    // head: from the chest to the wanted world rotation, shared over the neck
    this.q2.copy(this.q[pa]).invert().multiply(headQ); if (this.q2.w < 0) this.q2.set(-this.q2.x, -this.q2.y, -this.q2.z, -this.q2.w); const an = 2 * Math.acos(Math.min(1, this.q2.w)), mx = 1.35; this.q1.identity().slerp(this.q2, (an > mx ? mx / an : 1) * 0.25);
    for (const i of this.neck) { this.follow(i); this.q[i].copy(this.q[pa]).multiply(this.q1); pa = i; }
    for (const k of FOLLOW1) { const i = id[k]; this.follow(i); this.q[i].copy(this.q[this.p.parent[i]]); }
    for (const k of FOLLOW2) { const i = id[k]; this.follow(i); this.q[i].copy(this.q[this.p.parent[i]]); }
    this.follow(this.arm.L.up1); this.follow(this.arm.R.up1); this.follow(this.leg.L.up1); this.follow(this.leg.R.up1);
  }
  /** Shrug toward a hand target so raised arms look right. */
  clavicle(side: 'L' | 'R', target: THREE.Vector3) {
    const id = this.id, c = id['clavicle.' + side], s = id['shoulder01.' + side], L = this.arm[side], pa = this.p.parent[c]; this.a.copy(target).sub(this.pos[L.up1]).normalize(); this.q1.copy(this.q[pa]).invert(); this.a.applyQuaternion(this.q1); const sg = side === 'L' ? -1 : 1, up = Math.max(0, this.a.y + 0.35), fw = -this.a.z;
    this.q2.setFromAxisAngle(this.b.set(0, 0, 1), sg * up * 0.42); this.q3.setFromAxisAngle(this.b.set(0, 1, 0), sg * Math.max(-0.2, fw) * 0.3); this.q[c].copy(this.q[pa]).multiply(this.q2).multiply(this.q3); this.follow(s); this.q[s].copy(this.q[c]); this.follow(L.up1);
  }
  private frame(out: THREE.Quaternion, d0: THREE.Vector3, n0: THREE.Vector3, d1: THREE.Vector3, n1: THREE.Vector3) {
    this.e.crossVectors(d0, n0); this.m1.makeBasis(d0, n0, this.e); this.c.crossVectors(d1, n1); this.m2.makeBasis(d1, n1, this.c); this.m2.multiply(this.m1.transpose()); out.setFromRotationMatrix(this.m2);
  }
  /** Seconds since the last pose. 0 = no memory: every pose stands alone (menus). */ dt = 0; private hands = { L: Q(), R: Q() }; private known = { L: false, R: false };
  forget() { this.arm.L.known = this.arm.R.known = this.leg.L.known = this.leg.R.known = false; this.known.L = this.known.R = this.bent.L = this.bent.R = false; }
  /** Elbows and knees swing round to a new direction, they never jump there. Straight limbs keep the direction they had. */
  private swing(L: Limb, d: THREE.Vector3, strong: number) {
    const pa = this.p.parent[L.up1], m = L.bend, w = L.along; this.q1.copy(this.q[pa]).invert(); this.da.copy(d).applyQuaternion(this.q1); this.nn.applyQuaternion(this.q1); // all in the frame of the hip or shoulder
    if (L.known && this.dt > 0) {
      this.q2.setFromUnitVectors(w, this.da); m.applyQuaternion(this.q2); m.addScaledVector(this.da, -m.dot(this.da)).normalize(); // carried along with the limb
      const an = Math.atan2(this.db.crossVectors(m, this.nn).dot(this.da), m.dot(this.nn)), most = 11 * this.dt * Math.min(1, strong * 2.5); m.applyAxisAngle(this.da, Math.max(-most, Math.min(most, an * (1 - Math.exp(-this.dt * 24))))); this.nn.copy(m);
    } else m.copy(this.nn);
    L.known = true; w.copy(this.da); this.nn.applyQuaternion(this.q[pa]);
  }
  /** Limits how fast a hand turns, seen from the chest. */
  softHand(side: 'L' | 'R', q: THREE.Quaternion) { const ch = this.q[this.spine[4]], m = this.hands[side]; this.q1.copy(ch).invert().multiply(q); if (!this.known[side] || this.dt <= 0) { if (!this.known[side]) { m.copy(this.q1); this.known[side] = true; } } else { const an = m.angleTo(this.q1); if (an > 1e-4) m.slerp(this.q1, Math.min((10 * this.dt) / an, 1 - Math.exp(-this.dt * 22))); } q.copy(ch).multiply(m); }
  private wrists = { L: new THREE.Quaternion(), R: new THREE.Quaternion() };
  /** The wrist joint itself also turns no faster than a hand can (30 rad/s), so a changed limit never makes it flick. */
  softWrist(side: 'L' | 'R', q: THREE.Quaternion) { const fore = this.q[this.arm[side].lo1], m = this.wrists[side]; this.q1.copy(fore).invert().multiply(q); if (this.dt <= 0 || !this.bent[side]) { m.copy(this.q1); this.bent[side] = true; } else { const an = m.angleTo(this.q1); if (an > 1e-4) m.slerp(this.q1, Math.min(1, (30 * this.dt) / an)); } q.copy(fore).multiply(m); }
  private bent = { L: false, R: false };
  private da = V(); private db = V(); private nn = V(); private mid = V(); private tt = V();
  /** Two-bone IK. pole = direction the elbow or knee should point. Returns how far the target is out of reach. */
  solve(L: Limb, target: THREE.Vector3, pole: THREE.Vector3): number {
    const S = this.pos[L.up1], d = this.tt.copy(target).sub(S); let len = d.length(); const max = (L.l1 + L.l2) * 0.998, min = L === this.arm.L || L === this.arm.R ? Math.sqrt(L.l1 * L.l1 + L.l2 * L.l2 - 2 * L.l1 * L.l2 * FOLDED) : Math.abs(L.l1 - L.l2) * 1.05 + 0.02, over = len - max; len = Math.min(max, Math.max(min, len)); d.normalize();
    const ca = (L.l1 * L.l1 + len * len - L.l2 * L.l2) / (2 * L.l1 * len), h = L.l1 * Math.sqrt(Math.max(0, 1 - ca * ca)); this.nn.copy(pole).addScaledVector(d, -pole.dot(d)); const strong = this.nn.length(); if (strong < 1e-3) this.nn.set(d.y, -d.x, 0.01); this.nn.normalize(); this.swing(L, d, strong);
    this.mid.copy(S).addScaledVector(d, L.l1 * ca).addScaledVector(this.nn, h); this.e.copy(S).addScaledVector(d, len); this.points(L, this.mid, this.e, this.nn); return Math.max(0, over);
  }
  /** Limb through given joint positions. bend = direction of the elbow or knee. */
  points(L: Limb, elbow: THREE.Vector3, end: THREE.Vector3, bend: THREE.Vector3) {
    const S = this.pos[L.up1]; this.da.copy(elbow).sub(S).normalize(); this.db.copy(end).sub(elbow).normalize(); const leg = L === this.leg.L || L === this.leg.R, n = this.b; // bend normal: for arms cross(upper, lower), for legs cross(upper, knee direction)
    if (leg) n.crossVectors(this.da, bend); else n.crossVectors(bend, this.da); if (n.lengthSq() < 1e-8) n.set(1, 0, 0); n.normalize(); this.a.copy(n);
    this.frame(this.q[L.up2], L.d1, L.n, this.da, this.a);
    this.b.copy(this.a); // both halves share the hinge axis, so a deep bend never flips the lower half
    this.b.addScaledVector(this.db, -this.b.dot(this.db)).normalize(); this.nn2.copy(this.b); this.frame(this.q[L.lo1], L.d2, L.n2, this.db, this.nn2);
    // first half of the upper limb takes half the twist
    const pa = this.p.parent[L.up1]; this.a.copy(L.d1).applyQuaternion(this.q[pa]); this.q1.setFromUnitVectors(this.a, this.da).multiply(this.q[pa]); this.q[L.up1].copy(this.q1).slerp(this.q[L.up2], leg ? 0.6 : 0.5);
    this.follow(L.up2); this.pos[L.lo1].copy(S).addScaledVector(this.da, L.l1); this.q[L.lo2].copy(this.q[L.lo1]); this.follow(L.lo2); this.pos[L.end].copy(this.pos[L.lo1]).addScaledVector(this.db, L.l2);
  }
  private nn2 = V();
  /** Wrist rotation, with the forearm taking half of the twist. */
  endRot(L: Limb, q: THREE.Quaternion) { this.q[L.end].copy(q); this.q1.copy(this.q[L.lo1]).invert().multiply(q); const d = L.d2, s = this.q1.x * d.x + this.q1.y * d.y + this.q1.z * d.z, l = Math.hypot(this.q1.w, s) || 1; this.q2.set((d.x * s) / l, (d.y * s) / l, (d.z * s) / l, this.q1.w / l); this.q3.identity().slerp(this.q2, 0.5); this.q[L.lo2].copy(this.q[L.lo1]).multiply(this.q3); }
  /** A wrist bends only so far away from the forearm. Changes q and says whether it had to. */
  limitHand(side: 'L' | 'R', q: THREE.Quaternion, most: number): boolean { const L = this.arm[side]; this.da.copy(L.d2).applyQuaternion(this.q[L.lo1]); this.db.copy(this.hand[side].out).applyQuaternion(q); const an = this.da.angleTo(this.db); if (an <= most) return false; this.q1.setFromUnitVectors(this.db, this.da); this.q2.identity().slerp(this.q1, 1 - most / an); q.premultiply(this.q2); return true; }
  /** Rotation that points the fingers along `out` with the palm facing `palm`. */
  handRot(side: 'L' | 'R', out: THREE.Vector3, palm: THREE.Vector3, res: THREE.Quaternion) { const h = this.hand[side]; this.da.copy(out).normalize(); this.db.copy(palm).addScaledVector(this.da, -palm.dot(this.da)).normalize(); this.frame(res, h.out, h.palm, this.da, this.db); return res; }
  /** curl 0 = flat, 1 = fist */
  fingers(side: 'L' | 'R', curl: number, spread = 0, point = 0) {
    const h = this.hand[side], w = this.arm[side].end, sg = 1; this.a.crossVectors(h.out, h.palm).normalize();
    for (let f = 0; f < 5; f++) { const F = h.fingers[f], c = f === 1 ? curl * (1 - point) : curl; for (let k = 0; k < 3; k++) { const i = F[k], pa = k ? F[k - 1] : w; this.follow(i); if (f === 0) this.q1.setFromAxisAngle(h.thumbAxis, sg * c * [0.25, 0.5, 0.7][k]); else { this.q1.setFromAxisAngle(this.a, c * [1.15, 1.45, 0.8][k] - (k ? 0 : 0.12 * (1 - c))); if (!k && spread) { this.q2.setFromAxisAngle(h.palm, (f - 3) * 0.16 * spread * (side === 'L' ? 1 : -1)); this.q1.multiply(this.q2); } } this.q[i].copy(this.q[pa]).multiply(this.q1); } }
  }
  /** After everything: extra bones default to following their parent. */
  extras() { for (let i = this.p.base.bones.length; i < this.n; i++) { this.follow(i); this.q[i].copy(this.q[this.p.parent[i]]); } for (const k of FOLLOW3) { const i = this.id[k]; this.follow(i); } }
  write() { const B = this.p.bones; for (let i = 0; i < this.n; i++) B[i].matrixWorld.compose(this.pos[i], this.q[i], ONE); }
}
