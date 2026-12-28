// Wipeouts: 14 weighted points, sticks between them, muscles that fight back, and water that skips you like a stone.
// Order of a fall: the body is still tense and startled, arms fly out, then the rider acts (the chosen wipeout style), covers the head just before the water,
// goes limp at the hit, tumbles with real weight, and at the end floats upright, treads water and waves. Seeded, so every fall differs but replays match.
import type { Bumpers } from './bumpers.ts';
import { SIDES } from './rig.ts';
import * as THREE from 'three/webgpu';
import { clamp, mulberry32, smoothstep, type Rng } from '../../core/rng.ts';
import type { Rig } from './rig.ts';

const N = 14, HL = 0, HR = 1, SL = 2, SR = 3, NK = 4, HD = 5, EL = 6, ER = 7, WL = 8, WR = 9, KL = 10, KR = 11, FL = 12, FR = 13;
/** how easily each point is pushed: hips and shoulders are heavy, hands and feet light */
const LIGHT = [0.42, 0.42, 0.5, 0.5, 0.5, 0.85, 1.25, 1.25, 1.7, 1.7, 0.95, 0.95, 1.35, 1.35], TRUNK = [HL, HR, SL, SR, NK];
export interface FallCause { /** 0..1: how hard the feet are stopped while the body flies on */ trip: number; /** turn and flip the rider had (rad/s) */ yaw: number; flip: number }
export class Ragdoll {
  readonly p = new Float64Array(N * 3); private o = new Float64Array(N * 3); private links: [number, number, number, number][] = []; t = 0; skips = 0; private rng: Rng = mulberry32(1); private style = 'flail'; private acc = 0; private maxSkips = 3;
  /** splashes this step: strength of the hardest water hit, for the water helper's spray */ hit = 0; settled = 0; /** seconds since the last hard hit */ private since = 9; private hits = 0; private phase = 0; private arm = 0.55; private leg = 0.85; private wave = 0;
  /** where the rider looks once the head is above water */ readonly boat = new THREE.Vector3();
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3(); private m = new THREE.Matrix4(); private q0 = new THREE.Quaternion(); private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private qr = new THREE.Quaternion(); private qc = new THREE.Quaternion(); private vL = new THREE.Vector3(); private vR = new THREE.Vector3(); readonly origin = new THREE.Vector3();
  // body frame of this step: X right, Y up the spine, Z backwards; and the first pose seen from it
  private X = new THREE.Vector3(); private Y = new THREE.Vector3(); private Z = new THREE.Vector3(); private C = new THREE.Vector3(); private V = new THREE.Vector3(); private first = new Float64Array(N * 3); private fix = Array.from({ length: 7 }, () => new THREE.Quaternion()); private fresh = false; private push = new THREE.Vector3(); private look = new THREE.Quaternion();
  private ids(r: Rig) { return [r.leg.L.up1, r.leg.R.up1, r.arm.L.up1, r.arm.R.up1, r.id.neck01, r.id.head, r.arm.L.lo1, r.arm.R.lo1, r.arm.L.end, r.arm.R.end, r.leg.L.lo1, r.leg.R.lo1, r.leg.L.end, r.leg.R.end]; }
  /** Start from the current pose. v = world velocity (m/s), spin = extra tumble (rad/s, world axes). */
  start(rig: Rig, group: THREE.Object3D, v: THREE.Vector3, spin: THREE.Vector3, seed: number, style: string, cause: FallCause = { trip: 0.6, yaw: 0, flip: 0 }) {
    const r = (this.rng = mulberry32(seed)); this.style = style; this.t = 0; this.skips = this.hits = 0; this.acc = 0; this.settled = 0; this.since = 9; this.phase = r() * 6.28; this.wave = r(); this.maxSkips = 2 + Math.floor(r() * 3); this.arm = rig.armLen; this.leg = rig.legLen; const ids = this.ids(rig), cm = this.b.set(0, 0, 0), P = this.p; this.origin.copy(group.position);
    for (let i = 0; i < N; i++) { this.a.copy(rig.pos[ids[i]]); if (i === HD) this.a.addScaledVector(this.x.set(0, 1, 0).applyQuaternion(rig.q[ids[i]]), 0.12); this.a.applyQuaternion(group.quaternion).add(group.position); P[i * 3] = this.a.x; P[i * 3 + 1] = this.a.y; P[i * 3 + 2] = this.a.z; cm.addScaledVector(this.a, 1 / N); }
    // the turn the rider had goes on: about the head-to-toe axis and about the sideways axis
    this.x.set(0, 1, 0).applyQuaternion(group.quaternion); this.push.copy(spin).addScaledVector(this.x, -cause.yaw * 0.7); this.x.set(1, 0, 0).applyQuaternion(group.quaternion); this.push.addScaledVector(this.x, -cause.flip * 0.7);
    const dt = 1 / 120; for (let i = 0; i < N; i++) {
      this.a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(cm); this.c.crossVectors(this.push, this.a); const k = 1 - cause.trip * (i >= FL ? 1 : i >= KL ? 0.55 : i <= HR ? 0.12 : 0); // a caught edge stops the feet, everything above pitches over them
      this.c.x += v.x * k + (r() - 0.5) * 1.2; this.c.y += v.y * (i >= FL ? 0.8 : 1) + (r() - 0.5) * 1.2; this.c.z += v.z * k + (r() - 0.5) * 1.2; this.o[i * 3] = P[i * 3] - this.c.x * dt; this.o[i * 3 + 1] = P[i * 3 + 1] - this.c.y * dt; this.o[i * 3 + 2] = P[i * 3 + 2] - this.c.z * dt; }
    const D = (i: number, j: number) => { const e = (k: number) => rig.rest[ids[k]], h = i === HD || j === HD ? 0.12 : 0; return Math.hypot(e(i).x - e(j).x, e(i).y - e(j).y + (i === HD ? h : -h), e(i).z - e(j).z); }; const stiff = (i: number, j: number) => this.links.push([i, j, D(i, j), 1]); this.links.length = 0;
    for (const [i, j] of [[HL, HR], [SL, SR], [HL, SL], [HR, SR], [HL, SR], [HR, SL], [NK, SL], [NK, SR], [NK, HL], [NK, HR], [NK, HD], [SL, EL], [SR, ER], [EL, WL], [ER, WR], [HL, KL], [HR, KR], [KL, FL], [KR, FR]]) stiff(i, j);
    const least = (i: number, j: number, k: number) => this.links.push([i, j, D(i, j) * k, 0]); least(HD, SL, 0.92); least(HD, SR, 0.92); least(HD, HL, 0.9); least(HD, HR, 0.9); least(SL, WL, 0.45); least(SR, WR, 0.45); least(HL, FL, 0.42); least(HR, FR, 0.42); this.links.push([KL, KR, 0.14, 0], [FL, FR, 0.12, 0], [WL, WR, 0.12, 0], [EL, ER, 0.3, 0], [KL, SL, 0.32, 0], [KR, SR, 0.32, 0], [EL, HL, 0.16, 0], [ER, HR, 0.16, 0], [WL, HD, 0.17, 0], [WR, HD, 0.17, 0]);
    this.frame(); for (let i = 0; i < N; i++) { this.a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(this.C); this.first[i * 3] = this.a.dot(this.X); this.first[i * 3 + 1] = this.a.dot(this.Y); this.first[i * 3 + 2] = this.a.dot(this.Z); }
    // remember how the pose differs from what the points alone would give, and let that melt away
    this.fresh = true; const F = this.fix, G = group.quaternion; F[0].copy(G).multiply(rig.q[rig.id.root]); F[1].copy(G).multiply(rig.q[rig.spine[4]]); F[2].copy(G).multiply(rig.q[rig.id.head]); let k = 3; for (const S of SIDES) for (const L of [rig.arm[S], rig.leg[S]]) F[k++].copy(rig.q[L.lo1]).invert().multiply(rig.q[L.end]);
  }
  /** what else is in the way */ bump: Bumpers | null = null; private out = new Float64Array(3);
  step(dt: number, water: (x: number, z: number) => number) { this.hit = 0; this.bump?.update(water); this.acc = Math.min(this.acc + dt, 0.06); while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.sub(1 / 120, water); } }
  /** Chest frame from the points: middle of the shoulders, velocity of the trunk. */
  private frame() {
    const p = this.p, o = this.o, h = 1 / 120; this.X.set(p[SR * 3] - p[SL * 3], p[SR * 3 + 1] - p[SL * 3 + 1], p[SR * 3 + 2] - p[SL * 3 + 2]).normalize(); this.Y.set(p[NK * 3] - (p[HL * 3] + p[HR * 3]) / 2, p[NK * 3 + 1] - (p[HL * 3 + 1] + p[HR * 3 + 1]) / 2, p[NK * 3 + 2] - (p[HL * 3 + 2] + p[HR * 3 + 2]) / 2).normalize(); this.Z.crossVectors(this.X, this.Y).normalize(); this.X.crossVectors(this.Y, this.Z).normalize();
    this.C.set((p[SL * 3] + p[SR * 3]) / 2, (p[SL * 3 + 1] + p[SR * 3 + 1]) / 2, (p[SL * 3 + 2] + p[SR * 3 + 2]) / 2); this.V.set(0, 0, 0); for (const i of TRUNK) { this.V.x += (p[i * 3] - o[i * 3]) / h / 5; this.V.y += (p[i * 3 + 1] - o[i * 3 + 1]) / h / 5; this.V.z += (p[i * 3 + 2] - o[i * 3 + 2]) / h / 5; }
  }
  /** Muscle: pulls point i toward a place seen from the chest (right, up, back in metres). The trunk feels the opposite pull, so a body in the air cannot swim. */
  private pull(i: number, x: number, y: number, z: number, k: number) {
    if (k <= 0.01) return; const { p, o, X, Y, Z, C, V } = this, h = 1 / 120, j = i * 3, c = 2 * Math.sqrt(k) * 0.55; let ax = (C.x + X.x * x + Y.x * y + Z.x * z - p[j]) * k - ((p[j] - o[j]) / h - V.x) * c, ay = (C.y + X.y * x + Y.y * y + Z.y * z - p[j + 1]) * k - ((p[j + 1] - o[j + 1]) / h - V.y) * c, az = (C.z + X.z * x + Y.z * y + Z.z * z - p[j + 2]) * k - ((p[j + 2] - o[j + 2]) / h - V.z) * c; const l = Math.hypot(ax, ay, az), most = 190; if (l > most) { ax *= most / l; ay *= most / l; az *= most / l; }
    o[j] -= ax * h * h; o[j + 1] -= ay * h * h; o[j + 2] -= az * h * h; const s = (0.47 / LIGHT[i] / 5) * h * h; for (const q of TRUNK) { o[q * 3] += ax * s; o[q * 3 + 1] += ay * s; o[q * 3 + 2] += az * s; }
  }
  /** What the rider tries to do, 0..1 strong. All places in arm or leg lengths from the shoulder or hip of that side. */
  private act(h: number, high: number) {
    const t = this.t, S = Math.sin, K = Math.cos, A = this.arm, L = this.leg, f = this.first, st = this.style, sh = this.dist(SL, SR) / 2, hw = this.dist(HL, HR) / 2, torso = -this.dist(NK, HL) * 0.93; void h;
    const awake = this.hits ? smoothstep(0.25, 0.9, this.since) * 0.55 : 1, start = 1 - smoothstep(0.08, 0.36, t), play = smoothstep(0.1, 0.38, t) * awake * (1 - smoothstep(0.2, 0.7, this.settled)), near = this.V.y < 0.5 ? smoothstep(1.15, 0.35, high) * (this.hits < 2 ? 1 : 0.6) : 0, bold = st === 'starfish' || st === 'superhero' || st === 'plank' ? 0.25 : 1, guard = near * bold * play, tread = smoothstep(0.35, 1, this.settled), a = t * 11 + this.phase;
    for (let s = -1; s <= 1; s += 2) { const R = s > 0 ? 1 : 0, w = R ? WR : WL, e = R ? ER : EL, ft = R ? FR : FL, kn = R ? KR : KL, ph = R ? 2.4 : 0;
      if (start > 0.01) { for (let q = 0; q < 4; q++) { const i = q === 0 ? w : q === 1 ? e : q === 2 ? ft : kn; this.pull(i, f[i * 3], f[i * 3 + 1] + (i === w ? 0.25 * smoothstep(0, 0.2, t) : 0), f[i * 3 + 2], 330 * start); } }
      const act = play * (1 - guard); if (act > 0.02) {
        if (st === 'flail') { this.pull(w, s * (sh + A * (0.55 + 0.25 * K(a * 0.5 + ph))), A * 0.85 * S(a + ph), -A * 0.8 * K(a + ph), 430 * act); this.pull(ft, s * (hw + L * 0.16), torso - L * (0.74 + 0.1 * S(a * 0.62 + ph)), -L * 0.46 * K(a * 0.62 + ph * 1.3), 230 * act); }
        else if (st === 'starfish') { this.pull(w, s * (sh + A * 0.8), A * (0.62 + 0.06 * S(a)), 0, 240 * act); this.pull(ft, s * (hw + L * 0.55), torso - L * 0.8, 0.02, 200 * act); }
        else if (st === 'superhero') { this.pull(w, R ? 0.1 : -(sh + 0.02), R ? A * 1.05 : -A * 0.72, R ? -0.1 : -0.12, 260 * act); this.pull(ft, s * (hw * 0.6 + (R ? 0 : 0.05)), torso - L * (R ? 0.98 : 0.8), R ? 0.05 : 0.22, 210 * act); }
        else if (st === 'ball') { this.pull(kn, s * hw * 0.9, torso + 0.12, -0.42, 300 * act); this.pull(ft, s * hw * 0.8, torso - 0.24, -0.32, 260 * act); this.pull(w, s * 0.1, torso + 0.02, -0.5, 240 * act); }
        else if (st === 'plank') { this.pull(w, s * (sh + 0.04), -A * 0.97, 0, 330 * act); this.pull(ft, s * hw * 0.7, torso - L * 0.99, 0.02, 330 * act); this.pull(kn, s * hw * 0.8, torso - L * 0.5, 0, 200 * act); }
        else { this.pull(w, s * (sh + A * 0.35), -A * 0.5, -A * 0.35, 14 * act); this.pull(ft, s * hw, torso - L * 0.8, -L * 0.15, 14 * act); }
      }
      if (guard > 0.02) { // just before the water: one arm reaches down to catch, the other covers the face, knees come up
        const lead = s * Math.sign(this.wave - 0.5) > 0; if (lead) this.pull(w, s * sh * 0.8, A * 0.3, -A * 0.88, 230 * guard); else { this.pull(w, s * 0.06, 0.24, -0.24, 230 * guard); this.pull(e, s * (sh + 0.1), 0.12, -A * 0.45, 120 * guard); } this.pull(ft, s * (hw + 0.04), torso - L * 0.6, -L * 0.22, 90 * guard); }
      if (tread > 0.01) { const b = t * 3.4 + (R ? 0.8 : 0), up = R ? smoothstep(0.8, 1.3, this.settled) * (1 - smoothstep(3.2, 3.8, this.settled % 6.5)) : 0; // treading water: hands scull, legs cycle; the right hand waves: all fine
        this.pull(w, s * (sh + A * (0.62 + 0.2 * S(b)) * (1 - up) + A * (0.18 + 0.2 * S(t * 8)) * up), -A * (0.3 + 0.08 * K(b * 2)) * (1 - up) + A * 0.92 * up, -A * (0.5 + 0.16 * K(b)) * (1 - up) - 0.06 * up, (34 + 70 * up) * tread); this.pull(ft, s * (hw + 0.07), torso - L * (0.82 + 0.05 * S(b * 1.3)), -L * (0.12 + 0.26 * S(b * 1.3 + ph)), 22 * tread); }
    }
    // the neck is never without tone; chin to the chest when the water comes
    const tone = 60 + 330 * Math.max(start, play * 0.7, guard, tread * 0.7); this.pull(HD, 0, 0.23 - 0.05 * guard, -0.03 - 0.15 * guard + (st === 'superhero' ? 0.08 * play : 0), tone);
  }
  private dist(i: number, j: number) { const p = this.p; return Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]); }
  /** Knees only bend backwards, thighs do not swing far behind the hips. */
  private hinge(H: number, Kn: number, F: number) {
    const p = this.p, Z = this.Z; let ux = p[F * 3] - p[H * 3], uy = p[F * 3 + 1] - p[H * 3 + 1], uz = p[F * 3 + 2] - p[H * 3 + 2]; const l2 = ux * ux + uy * uy + uz * uz || 1, kx = p[Kn * 3] - p[H * 3], ky = p[Kn * 3 + 1] - p[H * 3 + 1], kz = p[Kn * 3 + 2] - p[H * 3 + 2], q = (kx * ux + ky * uy + kz * uz) / l2; const fwd = -((kx - ux * q) * Z.x + (ky - uy * q) * Z.y + (kz - uz * q) * Z.z), need = 0.012 - fwd;
    const straight = -(ux * this.Y.x + uy * this.Y.y + uz * this.Y.z); if (need > 0 && straight > 0) { const m = Math.min(need, 0.06) * 0.4; p[Kn * 3] -= Z.x * m; p[Kn * 3 + 1] -= Z.y * m; p[Kn * 3 + 2] -= Z.z * m; p[F * 3] += Z.x * m; p[F * 3 + 1] += Z.y * m; p[F * 3 + 2] += Z.z * m; }
    const back = kx * Z.x + ky * Z.y + kz * Z.z - 0.2; if (back > 0) { const m = Math.min(back, 0.06) * 0.35; p[Kn * 3] -= Z.x * m; p[Kn * 3 + 1] -= Z.y * m; p[Kn * 3 + 2] -= Z.z * m; p[H * 3] += Z.x * m * 0.4; p[H * 3 + 1] += Z.y * m * 0.4; p[H * 3 + 2] += Z.z * m * 0.4; }
    ux = uy = uz = 0;
  }
  private sub(h: number, water: (x: number, z: number) => number) {
    const { p, o } = this; this.t += h; this.since += h; let vx = 0, vy = 0, vz = 0; for (let i = 0; i < N; i++) { vx += p[i * 3] - o[i * 3]; vy += p[i * 3 + 1] - o[i * 3 + 1]; vz += p[i * 3 + 2] - o[i * 3 + 2]; } const sp = Math.hypot(vx, vz) / N / h; let wet = 0;
    this.frame(); this.act(h, this.C.y - water(this.C.x, this.C.z)); for (let i = 0; i < N; i++) { const k = i * 3; if (water(p[k], p[k + 2]) > p[k + 1]) wet++; }
    // a flat, fast hit bounces the whole body off the surface
    if (wet >= 2 && sp > 5.5 && vy / N / h < -0.6 && this.skips < this.maxSkips) {
      this.skips++; this.hits++; this.since = 0; this.hit = Math.max(this.hit, Math.min(1, sp / 14)); const up = (1.9 + this.rng() * 1.6 + sp * 0.13) * (1 - this.skips * 0.13), keep = 0.8, roll = (this.rng() - 0.35) * 7, yaw = (this.rng() - 0.5) * 8, cx = this.cm(0), cy = this.cm(1), cz = this.cm(2), dx = vx / (sp * N * h), dz = vz / (sp * N * h);
      for (let i = 0; i < N; i++) { const k = i * 3, rx = p[k] - cx, ry = p[k + 1] - cy, rz = p[k + 2] - cz, low = clamp(0.5 - ry * 1.2, 0, 1); let ux = ((p[k] - o[k]) / h) * (keep - 0.25 * low), uz = ((p[k + 2] - o[k + 2]) / h) * (keep - 0.25 * low), uy = up * (0.75 + 0.5 * low); ux += -yaw * rz + dx * ry * roll; uz += yaw * rx + dz * ry * roll; uy += -(dx * rx + dz * rz) * roll; o[k] = p[k] - ux * h; o[k + 1] = p[k + 1] - uy * h; o[k + 2] = p[k + 2] - uz * h; } // the parts that touch are stopped, the rest swings over them
    } else if (wet > 3 && vy / N / h < -2) { this.hit = Math.max(this.hit, 0.7); if (this.since > 0.3) { this.since = 0; this.hits++; } }
    if (sp < 3 && wet > 3) this.settled += h; const lie = smoothstep(0, 0.55, this.settled);
    for (let i = 0; i < N; i++) {
      const k = i * 3, wy = water(p[k], p[k + 2]) - p[k + 1], sub = Math.min(1, Math.max(0, wy / 0.16)); let dx = p[k] - o[k], dy = p[k + 1] - o[k + 1], dz = p[k + 2] - o[k + 2]; const lt = LIGHT[i], drag = 1 - sub * (0.028 + Math.min(0.05, sp * 0.003)) * (0.6 + 0.5 * lt); dx *= drag * 0.9995; dz *= drag * 0.9995; dy *= 1 - sub * 0.075;
      const buoy = i === HD ? 24 + 10 * lie : i === NK || i === SL || i === SR ? 22 + 24 * lie : i >= KL ? 9.8 - 3.4 * lie : i <= HR ? 11.5 - 3 * lie : 11.5 - 1.7 * lie, g = -9.8 + sub * buoy;
      o[k] = p[k]; o[k + 1] = p[k + 1]; o[k + 2] = p[k + 2]; p[k] += dx; p[k + 1] += dy + g * h * h; p[k + 2] += dz;
      if (this.bump) this.rebound(k);
    }
    if (lie > 0) for (let i = HL; i <= HR; i++) { const k = i * 3, m = 16 * lie * h * h; p[k] += (this.C.x - p[k]) * m; p[k + 2] += (this.C.z - p[k + 2]) * m; } // the vest rights the body
    const L = this.links; for (let it = 0; it < 7; it++) { for (let n = 0; n < L.length; n++) { const q = L[n], a = q[0] * 3, b = q[1] * 3, d = q[2], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dy, dz) || 1e-6; if (!q[3] && l >= d) continue; const wa = LIGHT[q[0]], wb = LIGHT[q[1]], s = (l - d) / l / (wa + wb), sa = s * wa, sb = s * wb; p[a] += dx * sa; p[a + 1] += dy * sa; p[a + 2] += dz * sa; p[b] -= dx * sb; p[b + 1] -= dy * sb; p[b + 2] -= dz * sb; } if (it < 5) { this.hinge(HL, KL, FL); this.hinge(HR, KR, FR); } }
  }
  /** A point inside something solid is put back on its surface; it loses its speed into it, keeps a fifth as bounce and scrapes along. */
  private rebound(k: number) {
    const { p, o, out: q } = this; if (!this.bump!.push(p[k], p[k + 1], p[k + 2], q)) return; const l = Math.hypot(q[0], q[1], q[2]); if (l < 1e-6) return; const x = q[0] / l, y = q[1] / l, z = q[2] / l, m = Math.min(l, 0.12);
    let vx = p[k] - o[k], vy = p[k + 1] - o[k + 1], vz = p[k + 2] - o[k + 2]; const n = vx * x + vy * y + vz * z; if (n < 0) { vx = (vx - n * x) * 0.96 - 0.2 * n * x; vy = (vy - n * y) * 0.96 - 0.2 * n * y; vz = (vz - n * z) * 0.96 - 0.2 * n * z; }
    p[k] += x * m; p[k + 1] += y * m; p[k + 2] += z * m; o[k] = p[k] - vx; o[k + 1] = p[k + 1] - vy; o[k + 2] = p[k + 2] - vz;
  }
  cm(k: number) { let s = 0; for (let i = 0; i < N; i++) s += this.p[i * 3 + k]; return s / N; }
  private at(i: number, out: THREE.Vector3) { return out.set(this.p[i * 3] - this.origin.x, this.p[i * 3 + 1] - this.origin.y, this.p[i * 3 + 2] - this.origin.z); }
  /** Points -> bones. The group sits at the hips with no rotation, so numbers stay small far down the river. */
  apply(rig: Rig, group: THREE.Object3D) {
    const { a, b, c, x, y, z, fix: F } = this, keep = 1 - smoothstep(0.02, 0.3, this.t); this.origin.set((this.p[HL * 3] + this.p[HR * 3]) / 2, (this.p[HL * 3 + 1] + this.p[HR * 3 + 1]) / 2, (this.p[HL * 3 + 2] + this.p[HR * 3 + 2]) / 2); group.position.copy(this.origin); group.quaternion.identity();
    this.at(HR, a).sub(this.at(HL, b)); x.copy(a).normalize(); this.at(SL, a).add(this.at(SR, b)).multiplyScalar(0.5); y.copy(a).normalize(); z.crossVectors(x, y).normalize(); x.crossVectors(y, z).normalize(); this.qr.setFromRotationMatrix(this.m.makeBasis(x, y, z)); c.copy(y);
    this.at(SR, a).sub(this.at(SL, b)); x.copy(a).normalize(); z.crossVectors(x, c).normalize(); y.crossVectors(z, x).normalize(); this.qc.setFromRotationMatrix(this.m.makeBasis(x, y, z));
    // head: along the neck, and once afloat it turns to the boat
    this.at(HD, a).sub(this.at(NK, b)).normalize(); y.set(0, 1, 0).applyQuaternion(this.qc); this.q1.setFromUnitVectors(y, a).multiply(this.qc); const see = smoothstep(0.5, 1.2, this.settled); if (see > 0) { a.copy(this.boat).sub(this.origin).setY(0).normalize().applyQuaternion(this.q0.copy(this.qc).invert()); const yaw = clamp(Math.atan2(a.x, -a.z), -1.15, 1.15) + 0.12 * Math.sin(this.t * 0.9); this.q1.multiply(this.look.setFromAxisAngle(y.set(0, 1, 0), -yaw * see)).multiply(this.look.setFromAxisAngle(y.set(1, 0, 0), 0.12 * see)); }
    if (this.fresh) { this.fresh = false; F[0].premultiply(this.q0.copy(this.qr).invert()); F[1].premultiply(this.q0.copy(this.qc).invert()); F[2].premultiply(this.q0.copy(this.q1).invert()); }
    if (keep > 0) { this.look.identity(); this.qr.multiply(this.q0.copy(this.look).slerp(F[0], keep)); this.qc.multiply(this.q0.copy(this.look).slerp(F[1], keep)); this.q1.multiply(this.q0.copy(this.look).slerp(F[2], keep)); }
    this.q0.copy(this.qr).invert().multiply(this.qc); rig.trunk(b.set(0, 0, 0), this.qr, this.q0, this.q1); const fist = this.style === 'superhero' || this.style === 'ball' ? 0.85 * (1 - Math.min(1, this.settled)) : 0.18; let n = 3;
    for (const s of SIDES) {
      const A = rig.arm[s], L = rig.leg[s], e = s === 'L' ? EL : ER, w = s === 'L' ? WL : WR, k = s === 'L' ? KL : KR, f = s === 'L' ? FL : FR; this.at(w, this.vL); rig.clavicle(s, this.vL); this.at(e, a); a.sub(rig.pos[A.up1]).normalize().multiplyScalar(A.l1).add(rig.pos[A.up1]); this.at(w, b).sub(this.at(e, c)).normalize().multiplyScalar(A.l2).add(a); y.copy(a).sub(c.copy(rig.pos[A.up1]).add(b).multiplyScalar(0.5)); x.set(0, -0.3, 1).applyQuaternion(this.qc); { const l = y.length(); y.multiplyScalar(1 / Math.max(l, 1e-4)).lerp(x.normalize(), 1 - smoothstep(0.01, 0.06, l)); } rig.points(A, a, b, y.normalize()); this.q2.copy(rig.q[A.lo1]); if (keep > 0) this.q2.multiply(this.look.identity().slerp(F[n], keep)); n++; rig.endRot(A, this.q2); rig.fingers(s, fist, 0.7);
      this.at(k, a); a.sub(rig.pos[L.up1]).normalize().multiplyScalar(L.l1).add(rig.pos[L.up1]); this.at(f, b).sub(this.at(k, c)).normalize().multiplyScalar(L.l2).add(a); y.set(0, 0, -1).applyQuaternion(this.qr); this.vR.copy(a).sub(c.copy(rig.pos[L.up1]).add(b).multiplyScalar(0.5)); { const l = this.vR.length(); if (l > 0.02 && this.vR.dot(y) > 0) y.lerp(this.vR.multiplyScalar(1 / l), 0.8 * smoothstep(0.02, 0.09, l)); } rig.points(L, a, b, y.normalize()); this.look.setFromAxisAngle(x.set(1, 0, 0), -0.55 - 0.25 * smoothstep(0.3, 1, this.settled)); if (keep > 0) this.look.slerp(F[n], keep); n++; this.q2.copy(rig.q[L.lo1]).multiply(this.look); rig.endRot(L, this.q2); rig.q[rig.id[s === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(this.q2);
    }
    rig.extras();
  }
}
/** How a fall begins, from what went wrong. v = velocity, spin = extra tumble, both world. Every number comes from the seed. */
export function fallStart(sd: number, why: string, sim: { fallV: { x: number; y: number; d: number }; yawV: number; flipV: number; wobbleDir: number }, v: THREE.Vector3, spin: THREE.Vector3, c: FallCause) {
  const r = (k: number) => ((Math.imul(sd ^ (k * 0x9e3779b1), 0x85ebca6b) >>> 8) & 0xffff) / 65535, f = sim.fallV, solid = why === 'solid', tip = why === 'wobble' || why === 'rail'; v.set(f.x, f.y + (solid ? 0.9 : tip ? -0.8 : 0.2), -f.d * 0.82);
  c.trip = solid ? 0.95 : tip ? 0.35 + 0.3 * r(1) : 0.55 + 0.4 * r(1); c.yaw = sim.yawV; c.flip = sim.flipV; spin.set((solid ? -2.5 : -1) * (0.5 + r(2)), (r(3) - 0.5) * 6, (r(4) - 0.5) * 4 - (tip ? sim.wobbleDir * 3.5 : 0)); // solid: thrown over the front; lost balance: tips over sideways
}
/** A loose object thrown clear: the board, a hat. */
export class Flyer { p = new THREE.Vector3(); v = new THREE.Vector3(); q = new THREE.Quaternion(); w = new THREE.Vector3(); on = false; private d = new THREE.Quaternion(); private a = new THREE.Vector3();
  launch(p: THREE.Vector3, q: THREE.Quaternion, v: THREE.Vector3, w: THREE.Vector3) { this.p.copy(p); this.q.copy(q); this.v.copy(v); this.w.copy(w); this.on = true; }
  bump: Bumpers | null = null; private out = new Float64Array(3);
  step(dt: number, water: (x: number, z: number) => number, float = 0.03) { if (!this.on || dt <= 0) return; this.v.y -= 9.8 * dt; this.p.addScaledVector(this.v, dt); if (this.bump && this.bump.push(this.p.x, this.p.y, this.p.z, this.out)) { const o = this.out, l = Math.hypot(o[0], o[1], o[2]) || 1; this.a.set(o[0] / l, o[1] / l, o[2] / l); const n = this.v.dot(this.a); if (n < 0) this.v.addScaledVector(this.a, -1.35 * n).multiplyScalar(0.92); this.p.addScaledVector(this.a, Math.min(l, 0.3)); } const y = water(this.p.x, this.p.z) + float; if (this.p.y < y) { const fast = Math.hypot(this.v.x, this.v.z) > 5 && this.v.y < -1; this.v.y = fast ? -this.v.y * 0.55 : Math.max(this.v.y, 0) + (y - this.p.y) * 9; this.p.y = Math.max(this.p.y, y - 0.12); const k = Math.exp(-dt * (fast ? 3 : 2.4)); this.v.x *= k; this.v.z *= k; this.w.multiplyScalar(Math.exp(-dt * 5)); this.a.set(0, 1, 0).applyQuaternion(this.q); const s = this.a.y < 0 ? -1 : 1; this.a.multiplyScalar(s); this.d.setFromUnitVectors(this.a, up); this.d.x *= dt * 3; this.d.y *= dt * 3; this.d.z *= dt * 3; this.d.normalize(); this.q.premultiply(this.d); } const l = this.w.length(); if (l > 1e-3) this.q.premultiply(this.d.setFromAxisAngle(this.a.copy(this.w).multiplyScalar(1 / l), l * dt)).normalize(); } }
const up = new THREE.Vector3(0, 1, 0);
