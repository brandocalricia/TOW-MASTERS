// Standing around like a person: weight on one leg, breathing, looking about, a hand on the hip now and then, and the celebrations. For the creator, menus and results.
// The pose is a set of goals chased by springs (motion.ts), so hips move first, shoulders follow, arms swing in last.
import { SIDES, type Rig } from './rig.ts';
import * as THREE from 'three/webgpu';
import { isWide } from '../../data/outfits.ts';
import type { RiderLook } from '../../data/look.ts';
import type { RiderParts } from './create.ts';
import { clamp, hash2, smoothstep } from '../../core/rng.ts';
import { Springs, drift } from './motion.ts';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), at = V(), t = V(), p = V(), o = V(), a = V(), h = V(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = Q(), qs = Q(), qh = Q(), q1 = Q(), qe = Q(), qf = Q(), EYES = ['eye.L', 'eye.R'] as const;
/** channels: hips, spine, head, then six per arm */
const C = { sx: 0, drop: 1, roll: 2, yaw: 3, pitch: 4, sb: 5, ss: 6, st: 7, hy: 8, hp: 9, hr: 10, act: 11, fwd: 12, heelL: 13, heelR: 14, L: 15, R: 22 } as const, NCH = 29;
const HZ: [number, number, number][] = [[C.sx, 0.75, 0.85], [C.drop, 1.1, 0.75], [C.roll, 0.8, 0.8], [C.yaw, 0.7, 0.85], [C.pitch, 0.9, 0.8], [C.sb, 0.8, 0.75], [C.ss, 0.65, 0.72], [C.st, 0.7, 0.75], [C.hy, 1.5, 0.85], [C.hp, 1.3, 0.8], [C.hr, 1, 0.75], [C.act, 2.4, 1], [C.fwd, 0.8, 0.8], [C.heelL, 1, 0.9], [C.heelR, 1, 0.9]];
class Stand {
  s = new Springs(NCH); last = -1; seg = -1; side = 1; gL = 0; gR = 0; on = 0; was = 0; readonly seed: number; look = 0; lookT = 0; yawTo = 0; pitchTo = 0; blinkAt = 2; blink = 0;
  constructor(seed: number) { this.seed = seed; for (const [i, hz, z] of HZ) this.s.set(i, hz, z); for (const b of [C.L, C.R]) { for (let i = 0; i < 3; i++) this.s.set(b + i, i === 1 ? 1.15 : 1, 0.62); this.s.set(b + 3, 1.2, 0.9); this.s.set(b + 4, 1.2, 0.9); this.s.set(b + 5, 1.5, 1); this.s.set(b + 6, 1.1, 0.8); } }
}
const all = new WeakMap<Rig, Stand>();
/** gaze = where the camera is, seen from the rider (yaw 0 = straight ahead, + = to the rider's right); smile 0..1. act > 0 plays the celebration (seconds left). */
export function idlePose(rig: Rig, parts: RiderParts, look: RiderLook, time: number, act = 0, gaze: { yaw: number; pitch: number } | null = null, smile = 0) {
  let S = all.get(rig); if (!S) { S = new Stand(Math.round(rig.hipY * 1e4)); all.set(rig, S); }
  const M = Math.sin, K = S.s, snap = S.last < 0 || time < S.last - 1e-6 || time - S.last > 0.5, dt = snap ? 0 : Math.min(0.05, time - S.last), arm = rig.armLen, W = look.body.weight; S.last = time; rig.dt = dt;
  const hit = act > 0 ? 1 : 0; if (hit && !S.was) S.on = 0; S.was = hit; S.on += dt; const u = S.on, cel = look.celebration;
  // --- every few seconds the weight goes to the other leg, and sometimes a hand finds something to do
  const clock = time / 6.2 + (S.seed % 97) / 97, n = Math.floor(clock); if (n !== S.seg) { S.seg = n; const r = hash2(S.seed, n) & 1023, g = (hash2(S.seed + 5, n) & 1023) / 1023; if (r > 150) S.side = -S.side; S.gL = S.gR = 0; /* hands folded in front would go through the hips */ if (g > 0.62) { if (S.side > 0) S.gR = 1; else S.gL = 1; } else if (g > 0.56) S.gL = S.gR = 1; else if (g > 0.48 && !gaze) S.gR = 3; }
  const w = S.side, br = M(time * 1.55) + 0.18 * M(time * 3.1 + 0.6), go = (i: number, x: number, k = 1) => { if (snap) { K.put(i, x); return x; } return K.step(i, x, dt, k); };
  // --- goals of the trunk
  const G = goals; G.sx = w * (0.052 + 0.006 * drift(1, time * 0.4)); G.drop = 0.012; G.roll = w * 0.075; G.yaw = -w * 0.09; G.pitch = -0.03; G.sb = 0.05; G.ss = w * 0.1; G.st = w * 0.07 + 0.04 * drift(4, time * 0.25); G.fwd = 0; G.hr = -w * 0.035 + 0.03 * drift(7, time * 0.3); G.hp = -0.02; G.heelL = 0; G.heelR = 0;
  if (dt > 0 && (S.lookT -= dt) < 0) { const e = hash2(S.seed + 11, Math.round(time * 60)), r = (e & 1023) / 1023, r2 = ((e >> 10) & 1023) / 1023; S.lookT = 1.1 + 2.6 * r2; S.yawTo = gaze ? (r < 0.8 ? 0 : (r - 0.9) * 5) : r < 0.35 ? 0 : (r - 0.67) * 2; S.pitchTo = (r2 - 0.55) * 0.22; }
  G.hy = S.yawTo; G.hp += S.pitchTo; let quick = 1;
  // --- celebrations: the whole body joins in, with a small dip before anything goes up
  const A = armGoal; let hop = 0; if (hit) {
    quick = 2.5; const b = u * 6.2832, dip = smoothstep(0, 0.12, u) * (1 - smoothstep(0.14, 0.32, u)); G.drop += 0.07 * dip; G.ss *= 0.4;
    if (cel === 'fist') { const pump = M(b * 1.9); G.drop += 0.03 * (1 - pump); G.st = -0.22 + 0.12 * pump; G.sb = -0.04 - 0.05 * pump; hop = 0.5; }
    else if (cel === 'wave') { G.ss = -0.14; G.roll = -0.05; G.st = -0.1; G.hr = 0.08 * M(b * 1.1); hop = 0.4; }
    else if (cel === 'flex') { const sq = smoothstep(0.35, 0.5, u % 0.8); G.sb = -0.1 - 0.05 * sq; G.st = 0.3 * M(b * 0.45); G.hy = 0.5 * M(b * 0.45); G.drop += 0.03 * sq; }
    else if (cel === 'bow') { const d = smoothstep(0.15, 0.5, u) * (1 - smoothstep(1.1, 1.6, u)); G.sb = 0.62 * d; G.pitch = 0.62 * d; G.fwd = 0.1 * d; G.hp = 0.12 * d; G.sx = 0; G.roll = 0; G.ss = 0; G.hy = 0; }
    else if (cel === 'dance') { const d = M(b * 1.05); G.sx = 0.085 * d; G.roll = 0.13 * d; G.ss = 0.2 * d; G.st = 0.28 * M(b * 1.05 + 0.9); G.drop = 0.035 + 0.03 * M(b * 2.1); G.hr = 0.12 * M(b * 1.05 - 0.6); G.heelL = d > 0 ? 0.35 * d : 0; G.heelR = d < 0 ? -0.35 * d : 0; }
    else if (cel === 'horns') { G.hp = -0.12 - 0.28 * M(b * 1.8); G.sb = 0.06 - 0.07 * M(b * 1.8 + 0.5); G.drop += 0.025 * (1 + M(b * 1.8)); }
    else if (cel === 'kiss') { const c = M(b * 0.62 - 1.3); G.fwd = 0.03 * c; G.pitch = 0.06 * c; G.hy = 0.35 * M(b * 0.31); G.st = -0.18 * c; }
    else { G.sb = -0.16; G.hp = 0.42; G.st = -0.12; G.ss = -0.08; }
  }
  const actW = go(C.act, hit, 1.2); if (gaze && hit && cel !== 'flex' && cel !== 'kiss') G.hy = 0;
  const sx = go(C.sx, G.sx, hit ? 3 : 1), drop = go(C.drop, G.drop, hit ? 2.6 : 1), roll = go(C.roll, G.roll, hit ? 3 : 1), yaw = go(C.yaw, G.yaw, quick), pitch = go(C.pitch, G.pitch, quick), sb = go(C.sb, G.sb, quick * 1.2), ss = go(C.ss, G.ss, hit ? 3.4 : 1), st = go(C.st, G.st, hit ? 3 : 1), hy = go(C.hy, G.hy, quick), hp = go(C.hp, G.hp, hit ? 3 : 1), hr = go(C.hr, G.hr, hit ? 2.6 : 1), fwd = go(C.fwd, G.fwd, quick), hL = go(C.heelL, G.heelL, 3), hR = go(C.heelR, G.heelR, 3); void hop;
  const slow = drift(2, time * 0.3) * 0.006; at.set(sx + slow, rig.hipY - 0.014 - Math.max(0, drop) - 0.0025 * br, fwd * 0.5 + 0.004 * drift(3, time * 0.35) - 0.018);
  q.setFromAxisAngle(Y, yaw).multiply(q1.setFromAxisAngle(X, -pitch)).multiply(q1.setFromAxisAngle(Z, roll)); qs.setFromAxisAngle(Y, st).multiply(q1.setFromAxisAngle(X, -sb + 0.017 * br)).multiply(q1.setFromAxisAngle(Z, -roll - ss * 0.55));
  // head: level and calm on top of it all, turned to the camera when there is one
  const gy = gaze ? clamp(gaze.yaw, -1.1, 1.1) : 0, gp = gaze ? gaze.pitch : 0; qh.setFromAxisAngle(Y, -(hy + gy * 0.62) - 0.02 * drift(6, time * 0.4)).multiply(q1.setFromAxisAngle(X, hp - pitch * 0.5 * actW + 0.012 * M(time * 1.55 - 0.7))).multiply(q1.setFromAxisAngle(Z, hr)); rig.trunk(at, q, qs, qh);
  { const j = Math.floor(time * 1.1), e = 0.035, dx = gaze ? e * (((j * 37) % 11) / 5 - 1) : 0.1 * M(j * 2.4), dy = gaze ? e * 0.6 * (((j * 53) % 7) / 3 - 1) : 0, lead = clamp((G.hy - hy) * 0.8, -0.4, 0.4); q1.setFromAxisAngle(Y, -clamp(gy * 0.38 + (gaze ? -hy * 0.75 : 0) + lead, -0.5, 0.5) - dx).multiply(qe.setFromAxisAngle(X, gp * 0.8 + dy - 0.085 - (gaze ? hp * 0.5 : 0))); for (const k of EYES) rig.q[rig.id[k]].multiply(q1); }
  const cloth = isWide(look) ? 0.05 : 0, hipW = Math.abs(rig.rest[rig.leg.L.up1].x);
  for (const side of SIDES) {
    const g = side === 'L' ? -1 : 1, L = rig.leg[side], Ar = rig.arm[side], sh = rig.pos[Ar.up1], foot = rig.rest[L.end], free = clamp(0.5 - (g * sx) / 0.1, 0, 1), heel = side === 'L' ? hL : hR; // free = this leg carries nothing: soft knee, foot out in front
    const out = 0.24 + 0.1 * (side === 'L' ? 1 : 0); q1.setFromAxisAngle(Y, -g * out).multiply(qf.setFromAxisAngle(X, -heel)); t.set(g * Math.max(0.105, hipW * 1.18), foot.y + Math.sin(heel) * 0.12, foot.z + (side === 'L' ? -0.075 : 0.045)); p.set(g * (0.3 + 0.22 * free), 0, -1).normalize(); rig.solve(L, t, p); rig.endRot(L, q1); rig.q[rig.id[side === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(q1).multiply(qf.setFromAxisAngle(X, heel));
    // --- where this hand wants to be: right, up, back from its shoulder in arm lengths, how far the elbow points out, palm, curl
    const G2 = side === 'L' ? S.gL : S.gR, b = side === 'L' ? C.L : C.R; let elbow = 0.22, palmF = 0.1, curl = 0.42 + 0.06 * drift(20 + g, time * 0.3), kq = 1; const hang = (hipW + 0.075 + 0.07 * W + 0.03 * (1 - look.body.gender) + cloth - Math.abs(rig.rest[Ar.up1].x)) / arm;
    A.set(g * Math.max(0.03, hang) - 0.35 * roll * (g * w > 0 ? 1 : 0.4), -0.945 + 0.004 * br, -0.1 + 0.018 * drift(9 + g, time * 0.35) + 0.12 * st * g); let mode = 0;
    if (!hit && G2 === 1) { h.copy(rig.pos[L.up1]); A.set((h.x + g * (0.055 + 0.055 * W + cloth) - sh.x) / arm, (h.y + 0.1 - sh.y) / arm, (h.z + 0.0 - sh.z) / arm); elbow = 1; curl = 0.4; mode = 1; }
    else if (!hit && G2 === 2) { h.copy(rig.pos[rig.id.root]); A.set((h.x + g * 0.035 - sh.x) / arm, (h.y - 0.05 - sh.y) / arm, (h.z - 0.17 - 0.1 * W - cloth + (g > 0 ? -0.03 : 0) - sh.z) / arm); elbow = 0.7; curl = 0.45; mode = 2; }
    else if (!hit && G2 === 3) { const f = clock - n, on = smoothstep(0.1, 0.25, f) * (1 - smoothstep(0.55, 0.7, f)); if (on > 0.02) { h.copy(rig.pos[rig.id.neck01]); t.set((h.x + g * 0.035 - sh.x) / arm, (h.y + 0.04 + 0.012 * M(time * 9) - sh.y) / arm, (h.z + 0.09 - sh.z) / arm); if (on > 0.5) { A.copy(t); elbow = 1; palmF = -0.8; mode = 3; kq = 1.7; } } }
    if (hit) { kq = 3.1; const b2 = u * 6.2832, up = smoothstep(0.08, 0.2, u), R = g > 0; mode = 4; curl = 0.35;
      if (cel === 'fist' && R) { A.set(0.2, 0.55 * up + 0.32 * M(b2 * 1.9), -0.2); curl = 1; elbow = 0.7; } else if (cel === 'wave' && R) { A.set(0.42 + 0.26 * M(b2 * 1.7), 0.82 * up, -0.12); curl = 0.05; elbow = 0.9; }
      else if (cel === 'flex') { const sq = smoothstep(0.35, 0.5, u % 0.8); A.set(g * (0.46 - 0.05 * sq), 0.36 + 0.06 * sq, -0.08); curl = 1; elbow = 1.2; } else if (cel === 'bow') { if (R) A.set(-0.38, -0.42, -0.42); else A.set(-0.62, -0.5, 0.35); curl = 0.15; elbow = 0.8; }
      else if (cel === 'dance') { A.set(g * 0.3, 0.02 + 0.3 * M(b2 * 1.05 + (R ? 0 : Math.PI)), -0.45 + 0.1 * M(b2 * 2.1)); curl = 0.8; elbow = 0.8; } else if (cel === 'horns' && R) { A.set(0.3, 0.8 * up + 0.06 * M(b2 * 1.8), -0.18); curl = 0.9; elbow = 0.6; }
      else if (cel === 'kiss' && R) { const c = (M(b2 * 0.62 - 1.3) + 1) / 2; h.set(0.075, -0.075, -0.2).applyQuaternion(rig.q[rig.id.head]).add(rig.pos[rig.id.head]); A.copy(h).sub(sh).multiplyScalar(1 / arm); A.lerp(t.set(0.3, 0.02, -0.86), c); curl = 0.12; elbow = 0.8; } else if (cel === 'point' && R) { A.set(0.14, 0.9 * up - 0.16 * Math.max(0, M(b2 * 1.25 - 1.2)), -0.1); curl = 0.95; elbow = 0.4; }
      else { A.x += g * 0.06; A.z -= 0.05; } }
    const rx = go(b, A.x, kq), ry = go(b + 1, A.y, kq), rz = go(b + 2, A.z, kq), el = go(b + 3, elbow, kq), pf = go(b + 4, palmF, kq), cu = go(b + 5, curl, kq), tip = go(b + 6, mode === 1 ? 1 : 0, kq); t.set(sh.x + rx * arm, sh.y + ry * arm, sh.z + rz * arm);
    rig.clavicle(side, t); p.set(g * el, ry > 0.1 ? -0.55 : -0.12, 1 - 0.55 * Math.min(1, el)).normalize(); rig.solve(Ar, t, p);
    // hand follows the forearm, a little loose; on the hip the fingers point forward and in
    o.copy(rig.pos[Ar.end]).sub(rig.pos[Ar.lo1]).normalize(); if (ry < -0.6) o.addScaledVector(Y, -1.1 * (1 - tip)); o.lerp(h.set(-g * 0.25, -0.5, -0.85), tip * 0.75).normalize(); a.set(-g, 0, pf); if (hit && cel === 'kiss' && g > 0) { const c = (M(u * 6.2832 * 0.62 - 1.3) + 1) / 2; o.lerp(h.set(-0.35 + 0.35 * c, 0.85 - 0.75 * c, 0.25 - 1.1 * c), 0.85).normalize(); a.set(0, c, 1 - c); } rig.handRot(side, o, a, q1); rig.softHand(side, q1); rig.endRot(Ar, q1); rig.fingers(side, clamp(cu, 0, 1), cu < 0.2 ? 0.15 : -0.45, hit && cel === 'point' && g > 0 ? actW : 0);
  }
  rig.extras(); rig.write();
  if (dt > 0) { S.blinkAt -= dt; if (S.blinkAt < 0) S.blinkAt = 1.4 + ((hash2(S.seed, Math.round(time * 90)) & 255) / 255) * 4; } const bl = S.blinkAt < 0.15 ? M((S.blinkAt / 0.15) * Math.PI) : 0; for (const m of [parts.body, parts.hair]) { const f = m?.morphTargetInfluences; if (f) { f[0] = bl; f[1] = cel === 'flex' ? 0.4 * actW : 0; f[2] = Math.max(0.75 * actW, smile * 0.42); f[3] = 0; f[4] = 0.12 + 0.06 * M(time * 0.4) + smile * 0.35; } }
}
const armGoal = V(), goals = { sx: 0, drop: 0, roll: 0, yaw: 0, pitch: 0, sb: 0, ss: 0, st: 0, hy: 0, hp: 0, hr: 0, fwd: 0, heelL: 0, heelR: 0 };
