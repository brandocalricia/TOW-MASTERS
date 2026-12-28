// A relaxed standing pose with breathing, weight shifts and celebrations, for the creator, menus and results.
import { SIDES } from './rig.ts';
import * as THREE from 'three/webgpu';
import type { RiderLook } from '../../data/look.ts';
import type { RiderParts } from './create.ts';
import type { Rig } from './rig.ts';
const V = () => new THREE.Vector3(), at = V(), t = V(), p = V(), o = V(), a = V(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), qh = new THREE.Quaternion(), q1 = new THREE.Quaternion();
/** act > 0 plays the celebration (seconds left). */
export function idlePose(rig: Rig, parts: RiderParts, look: RiderLook, time: number, act = 0) {
  const s = Math.sin, br = s(time * 1.7), sw = s(time * 0.55), arm = rig.armLen, k = Math.min(1, act * 3), W = look.body.weight, wide = 0.02 + 0.05 * W + (look.outfit.full ? 0.06 : 0); at.set(sw * 0.022, rig.hipY - 0.012 - 0.004 * br, 0);
  q.setFromAxisAngle(Z, -sw * 0.035); qs.setFromAxisAngle(X, 0.03 + 0.012 * br).multiply(q1.setFromAxisAngle(Z, sw * 0.05)); qh.setFromAxisAngle(Y, 0.22 * s(time * 0.37)).multiply(q1.setFromAxisAngle(X, -0.02 + 0.03 * s(time * 0.71))); rig.trunk(at, q, qs, qh);
  for (const S of SIDES) {
    const g = S === 'L' ? -1 : 1, L = rig.leg[S], A = rig.arm[S], sh = rig.pos[A.up1], foot = rig.rest[L.end]; t.set(g * Math.max(0.1, Math.abs(rig.rest[L.up1].x) * 1.15), foot.y, foot.z + (S === 'L' ? -0.03 : 0.03)); p.set(g * 0.25, 0, -1).normalize(); rig.solve(L, t, p); q1.setFromAxisAngle(Y, -g * 0.22); rig.endRot(L, q1); rig.q[rig.id[S === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(q1);
    t.set(sh.x + g * (0.09 + wide), sh.y - arm * 0.955, sh.z - 0.07 - 0.01 * br); let c = 0.3; if (k > 0 && (S === 'R' || look.celebration === 'flex' || look.celebration === 'dance' || look.celebration === 'kiss')) { const w = time * 9, m = { wave: [0.35 + 0.16 * s(w), 0.95, -0.1], flex: [0.42, 0.42, -0.1], bow: [-0.25, -0.4, -0.35], dance: [0.3, 0.2 + 0.3 * s(w + g), -0.45], horns: [0.3, 0.85, -0.15], kiss: [-0.1 + 0.3 * (s(w * 0.5) + 1) * 0.5, 0.18, -0.35 - 0.2 * (s(w * 0.5) + 1)], point: [0.12, 1, -0.05], fist: [0.22, 0.75 + 0.2 * s(w), -0.15] }[look.celebration] ?? [0.3, 0.8, 0]; a.set(sh.x + g * m[0] * arm, sh.y + m[1] * arm * 0.92, sh.z + m[2] * arm); t.lerp(a, k); c += ((look.celebration === 'wave' ? 0 : 0.95) - c) * k; }
    rig.clavicle(S, t); p.set(g * 0.5, k > 0 ? -0.6 : -0.1, 1).normalize(); rig.solve(A, t, p); o.copy(t).sub(rig.pos[A.lo1]).normalize(); a.set(-g, 0.0, 0.25); rig.handRot(S, o, a, q1); rig.endRot(A, q1); rig.fingers(S, c, 0.1);
  }
  rig.extras(); rig.write(); const bl = (time * 0.31) % 1, blink = bl > 0.965 ? s(((bl - 0.965) / 0.035) * Math.PI) : 0; for (const m of [parts.body, parts.hair]) { const f = m.morphTargetInfluences; if (f) { f[0] = blink; f[1] = 0; f[2] = 0.75 * k; f[3] = 0; f[4] = 0.35 + 0.1 * sw; } }
}
