// Floppy wipeouts: 14 verlet points, sticks between them, water that skips you like a stone. Seeded, so every fall differs but replays match.
import { SIDES } from './rig.ts';
import * as THREE from 'three/webgpu';
import { mulberry32, type Rng } from '../../core/rng.ts';
import type { Rig } from './rig.ts';

const N = 14, HL = 0, HR = 1, SL = 2, SR = 3, NK = 4, HD = 5, EL = 6, ER = 7, WL = 8, WR = 9, KL = 10, KR = 11, FL = 12, FR = 13;
export class Ragdoll {
  readonly p = new Float64Array(N * 3); private o = new Float64Array(N * 3); private links: [number, number, number, number][] = []; t = 0; skips = 0; private rng: Rng = mulberry32(1); private style = 'flail'; private acc = 0; private maxSkips = 3;
  /** splashes this step: strength of the hardest water hit, for the water helper's spray */ hit = 0; settled = 0;
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3(); private m = new THREE.Matrix4(); private q0 = new THREE.Quaternion(); private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private qr = new THREE.Quaternion(); private qc = new THREE.Quaternion(); private vL = new THREE.Vector3(); private vR = new THREE.Vector3(); readonly origin = new THREE.Vector3();
  private ids(r: Rig) { return [r.leg.L.up1, r.leg.R.up1, r.arm.L.up1, r.arm.R.up1, r.id.neck01, r.id.head, r.arm.L.lo1, r.arm.R.lo1, r.arm.L.end, r.arm.R.end, r.leg.L.lo1, r.leg.R.lo1, r.leg.L.end, r.leg.R.end]; }
  /** Start from the current pose. v = world velocity (m/s), spin = extra tumble (rad/s, world axes). */
  start(rig: Rig, group: THREE.Object3D, v: THREE.Vector3, spin: THREE.Vector3, seed: number, style: string) {
    this.rng = mulberry32(seed); this.style = style; this.t = 0; this.skips = 0; this.acc = 0; this.settled = 0; this.maxSkips = 2 + Math.floor(this.rng() * 3); const ids = this.ids(rig), cm = this.b.set(0, 0, 0), P = this.p; this.origin.copy(group.position);
    for (let i = 0; i < N; i++) { this.a.copy(rig.pos[ids[i]]); if (i === HD) this.a.addScaledVector(this.x.set(0, 1, 0).applyQuaternion(rig.q[ids[i]]), 0.12); this.a.applyQuaternion(group.quaternion).add(group.position); P[i * 3] = this.a.x; P[i * 3 + 1] = this.a.y; P[i * 3 + 2] = this.a.z; cm.addScaledVector(this.a, 1 / N); }
    const dt = 1 / 120; for (let i = 0; i < N; i++) { this.a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(cm); this.c.crossVectors(spin, this.a).add(v); this.c.x += (this.rng() - 0.5) * 2.5; this.c.y += (this.rng() - 0.4) * 2; this.c.z += (this.rng() - 0.5) * 2.5; this.o[i * 3] = P[i * 3] - this.c.x * dt; this.o[i * 3 + 1] = P[i * 3 + 1] - this.c.y * dt; this.o[i * 3 + 2] = P[i * 3 + 2] - this.c.z * dt; }
    const D = (i: number, j: number) => { const e = (k: number) => rig.rest[ids[k]], h = i === HD || j === HD ? 0.12 : 0; return Math.hypot(e(i).x - e(j).x, e(i).y - e(j).y + (i === HD ? h : -h), e(i).z - e(j).z); }; const stiff = (i: number, j: number) => this.links.push([i, j, D(i, j), 1]); this.links.length = 0;
    for (const [i, j] of [[HL, HR], [SL, SR], [HL, SL], [HR, SR], [HL, SR], [HR, SL], [NK, SL], [NK, SR], [NK, HL], [NK, HR], [NK, HD], [SL, EL], [SR, ER], [EL, WL], [ER, WR], [HL, KL], [HR, KR], [KL, FL], [KR, FR]]) stiff(i, j);
    const least = (i: number, j: number, k: number) => this.links.push([i, j, D(i, j) * k, 0]); least(HD, SL, 0.92); least(HD, SR, 0.92); least(HD, HL, 0.9); least(HD, HR, 0.9); least(SL, WL, 0.45); least(SR, WR, 0.45); least(HL, FL, 0.42); least(HR, FR, 0.42); this.links.push([KL, KR, 0.14, 0], [FL, FR, 0.12, 0], [WL, WR, 0.12, 0], [EL, ER, 0.3, 0], [KL, SL, 0.32, 0], [KR, SR, 0.32, 0], [EL, HL, 0.16, 0], [ER, HR, 0.16, 0]);
  }
  step(dt: number, water: (x: number, z: number) => number) { this.hit = 0; this.acc = Math.min(this.acc + dt, 0.06); while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.sub(1 / 120, water); } }
  private sub(h: number, water: (x: number, z: number) => number) {
    const { p, o } = this; this.t += h; const t = this.t, w = Math.sin; let vx = 0, vy = 0, vz = 0; for (let i = 0; i < N; i++) { vx += p[i * 3] - o[i * 3]; vy += p[i * 3 + 1] - o[i * 3 + 1]; vz += p[i * 3 + 2] - o[i * 3 + 2]; } const sp = Math.hypot(vx, vz) / N / h; let wet = 0, deep = 0;
    // muscle: a little silly acting on top of the physics
    const live = Math.max(0, 1 - t * 0.25), A = (i: number, x: number, y: number, z: number) => { o[i * 3] -= x * h * h; o[i * 3 + 1] -= y * h * h; o[i * 3 + 2] -= z * h * h; };
    const ax = p[SR * 3] - p[SL * 3], ay = p[SR * 3 + 1] - p[SL * 3 + 1], az = p[SR * 3 + 2] - p[SL * 3 + 2], al = Math.hypot(ax, ay, az) || 1; if (sp > 2.5 || t < 1.4) {
      if (this.style === 'flail') { const a = t * 17, k = 70 * live; A(WL, 0, w(a) * k, Math.cos(a) * k); A(WR, 0, w(a + 2.6) * k, Math.cos(a + 2.6) * k); A(FL, 0, w(a * 0.7) * k * 0.6, 0); A(FR, 0, -w(a * 0.7) * k * 0.6, 0); }
      else if (this.style === 'starfish' || this.style === 'superhero') { const k = 95 * live; for (const [i, s, u] of [[WL, -1, 0.6], [WR, 1, 0.6], [FL, -0.7, -0.8], [FR, 0.7, -0.8]] as const) { const nx = p[NK * 3] - (p[HL * 3] + p[HR * 3]) / 2, ny = p[NK * 3 + 1] - (p[HL * 3 + 1] + p[HR * 3 + 1]) / 2, nz = p[NK * 3 + 2] - (p[HL * 3 + 2] + p[HR * 3 + 2]) / 2, up = this.style === 'superhero' && u > 0 ? 2.4 : u, sd = this.style === 'superhero' ? s * 0.2 : s; A(i, (ax / al) * sd * k + nx * up * k * 2, (ay / al) * sd * k + ny * up * k * 2, (az / al) * sd * k + nz * up * k * 2); } }
      else if (this.style === 'ball') { const k = 260 * live; for (const i of [KL, KR, FL, FR, WL, WR]) { const j = i === WL || i === WR ? KL : i === FL ? HL : i === FR ? HR : NK; A(i, (p[j * 3] - p[i * 3]) * k, (p[j * 3 + 1] - p[i * 3 + 1]) * k, (p[j * 3 + 2] - p[i * 3 + 2]) * k); } }
      else if (this.style === 'plank') { const k = 300 * live, ux = p[NK * 3] - p[HL * 3], uy = p[NK * 3 + 1] - p[HL * 3 + 1], uz = p[NK * 3 + 2] - p[HL * 3 + 2]; for (const [i, j, L] of [[FL, HL, -1.7], [FR, HR, -1.7], [KL, HL, -0.85], [KR, HR, -0.85], [WL, SL, -1.05], [WR, SR, -1.05]] as const) A(i, (p[j * 3] + ux * L - p[i * 3]) * k, (p[j * 3 + 1] + uy * L - p[i * 3 + 1]) * k, (p[j * 3 + 2] + uz * L - p[i * 3 + 2]) * k); }
    }
    for (let i = 0; i < N; i++) { const k = i * 3, wy = water(p[k], p[k + 2]) - p[k + 1]; if (wy > 0) { wet++; deep = Math.max(deep, wy); } }
    // a flat, fast hit bounces the whole body off the surface
    if (wet >= 2 && sp > 5.5 && vy / N / h < -0.6 && this.skips < this.maxSkips) {
      this.skips++; this.hit = Math.max(this.hit, Math.min(1, sp / 14)); const up = (1.9 + this.rng() * 1.6 + sp * 0.13) * (1 - this.skips * 0.13), keep = 0.8, roll = (this.rng() - 0.35) * 7, yaw = (this.rng() - 0.5) * 8, cx = this.cm(0), cy = this.cm(1), cz = this.cm(2), dx = vx / (sp * N * h), dz = vz / (sp * N * h);
      for (let i = 0; i < N; i++) { const k = i * 3, rx = p[k] - cx, ry = p[k + 1] - cy, rz = p[k + 2] - cz; let ux = ((p[k] - o[k]) / h) * keep, uz = ((p[k + 2] - o[k + 2]) / h) * keep, uy = up + this.rng() * 1.4; ux += -yaw * rz + dx * ry * roll; uz += yaw * rx + dz * ry * roll; uy += -(dx * rx + dz * rz) * roll; o[k] = p[k] - ux * h; o[k + 1] = p[k + 1] - uy * h; o[k + 2] = p[k + 2] - uz * h; }
    } else if (wet > 3 && vy / N / h < -2) this.hit = Math.max(this.hit, 0.7);
    const calm = sp < 3 ? 1 : 0; if (calm && wet > 3) this.settled += h;
    for (let i = 0; i < N; i++) {
      const k = i * 3, wy = water(p[k], p[k + 2]) - p[k + 1], sub = Math.min(1, Math.max(0, wy / 0.16)); let dx = p[k] - o[k], dy = p[k + 1] - o[k + 1], dz = p[k + 2] - o[k + 2]; const drag = 1 - sub * (0.035 + Math.min(0.05, sp * 0.003)); dx *= drag * 0.9995; dz *= drag * 0.9995; dy *= 1 - sub * 0.075;
      const buoy = i === HD ? 34 : i === NK || i === SL || i === SR ? 24 : i >= KL ? 7.5 : 11.5; let g = -9.8 + sub * buoy; if (i === WR && this.settled > 0.7) g += 38 * Math.min(1, (this.settled - 0.7) * 2) * (0.75 + 0.35 * w(t * 11)); // "I'm fine!"
      o[k] = p[k]; o[k + 1] = p[k + 1]; o[k + 2] = p[k + 2]; p[k] += dx; p[k + 1] += dy + g * h * h; p[k + 2] += dz;
    }
    for (let it = 0; it < 6; it++) for (const [i, j, d, full] of this.links) { const a = i * 3, b = j * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], l = Math.hypot(dx, dy, dz) || 1e-6; if (!full && l >= d) continue; const s = ((l - d) / l) * 0.5; p[a] += dx * s; p[a + 1] += dy * s; p[a + 2] += dz * s; p[b] -= dx * s; p[b + 1] -= dy * s; p[b + 2] -= dz * s; }
  }
  cm(k: number) { let s = 0; for (let i = 0; i < N; i++) s += this.p[i * 3 + k]; return s / N; }
  private at(i: number, out: THREE.Vector3) { return out.set(this.p[i * 3] - this.origin.x, this.p[i * 3 + 1] - this.origin.y, this.p[i * 3 + 2] - this.origin.z); }
  /** Points -> bones. The group sits at the hips with no rotation, so numbers stay small far down the river. blend 0..1 eases out of the last pose. */
  apply(rig: Rig, group: THREE.Object3D) {
    const { a, b, c, x, y, z } = this; this.origin.set((this.p[HL * 3] + this.p[HR * 3]) / 2, (this.p[HL * 3 + 1] + this.p[HR * 3 + 1]) / 2, (this.p[HL * 3 + 2] + this.p[HR * 3 + 2]) / 2); group.position.copy(this.origin); group.quaternion.identity();
    this.at(HR, a).sub(this.at(HL, b)); x.copy(a).normalize(); this.at(SL, a).add(this.at(SR, b)).multiplyScalar(0.5); y.copy(a).normalize(); z.crossVectors(x, y).normalize(); x.crossVectors(y, z).normalize(); this.qr.setFromRotationMatrix(this.m.makeBasis(x, y, z)); c.copy(y);
    this.at(SR, a).sub(this.at(SL, b)); x.copy(a).normalize(); z.crossVectors(x, c).normalize(); y.crossVectors(z, x).normalize(); this.qc.setFromRotationMatrix(this.m.makeBasis(x, y, z));
    this.q0.copy(this.qr).invert().multiply(this.qc); this.at(HD, a).sub(this.at(NK, b)).normalize(); y.set(0, 1, 0).applyQuaternion(this.qc); this.q1.setFromUnitVectors(y, a).multiply(this.qc); rig.trunk(b.set(0, 0, 0), this.qr, this.q0, this.q1);
    for (const s of SIDES) {
      const A = rig.arm[s], L = rig.leg[s], e = s === 'L' ? EL : ER, w = s === 'L' ? WL : WR, k = s === 'L' ? KL : KR, f = s === 'L' ? FL : FR; this.at(w, this.vL); rig.clavicle(s, this.vL); this.at(e, a); a.sub(rig.pos[A.up1]).normalize().multiplyScalar(A.l1).add(rig.pos[A.up1]); this.at(w, b).sub(this.at(e, c)).normalize().multiplyScalar(A.l2).add(a); y.copy(a).sub(c.copy(rig.pos[A.up1]).add(b).multiplyScalar(0.5)); if (y.lengthSq() < 4e-4) y.set(0, -0.3, 1).applyQuaternion(this.qc); rig.points(A, a, b, y.normalize()); this.q2.copy(rig.q[A.lo1]); rig.endRot(A, this.q2); rig.fingers(s, 0.12, 0.8);
      this.at(k, a); a.sub(rig.pos[L.up1]).normalize().multiplyScalar(L.l1).add(rig.pos[L.up1]); this.at(f, b).sub(this.at(k, c)).normalize().multiplyScalar(L.l2).add(a); y.set(0, 0, -1).applyQuaternion(this.qr); this.vR.copy(a).sub(c.copy(rig.pos[L.up1]).add(b).multiplyScalar(0.5)); if (this.vR.lengthSq() > 9e-4 && this.vR.dot(y) > 0) y.lerp(this.vR.normalize(), 0.7); rig.points(L, a, b, y.normalize()); this.q2.setFromAxisAngle(x.set(1, 0, 0), -0.55); this.q2.premultiply(rig.q[L.lo1]); rig.endRot(L, this.q2); rig.q[rig.id[s === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(this.q2);
    }
    rig.extras();
  }
}
/** A loose object thrown clear: the board, a hat. */
export class Flyer { p = new THREE.Vector3(); v = new THREE.Vector3(); q = new THREE.Quaternion(); w = new THREE.Vector3(); on = false; private d = new THREE.Quaternion(); private a = new THREE.Vector3();
  launch(p: THREE.Vector3, q: THREE.Quaternion, v: THREE.Vector3, w: THREE.Vector3) { this.p.copy(p); this.q.copy(q); this.v.copy(v); this.w.copy(w); this.on = true; }
  step(dt: number, water: (x: number, z: number) => number, float = 0.03) { if (!this.on || dt <= 0) return; this.v.y -= 9.8 * dt; this.p.addScaledVector(this.v, dt); const y = water(this.p.x, this.p.z) + float; if (this.p.y < y) { const fast = Math.hypot(this.v.x, this.v.z) > 5 && this.v.y < -1; this.v.y = fast ? -this.v.y * 0.55 : Math.max(this.v.y, 0) + (y - this.p.y) * 9; this.p.y = Math.max(this.p.y, y - 0.12); const k = Math.exp(-dt * (fast ? 3 : 2.4)); this.v.x *= k; this.v.z *= k; this.w.multiplyScalar(Math.exp(-dt * 5)); this.a.set(0, 1, 0).applyQuaternion(this.q); const s = this.a.y < 0 ? -1 : 1; this.a.multiplyScalar(s); this.d.setFromUnitVectors(this.a, up); this.d.x *= dt * 3; this.d.y *= dt * 3; this.d.z *= dt * 3; this.d.normalize(); this.q.premultiply(this.d); } const l = this.w.length(); if (l > 1e-3) this.q.premultiply(this.d.setFromAxisAngle(this.a.copy(this.w).multiplyScalar(1 / l), l * dt)).normalize(); } }
const up = new THREE.Vector3(0, 1, 0);
