// Best-trick replay. Records what the simulation needs to be redrawn, then plays it back through the real engine with film cameras.
import * as THREE from 'three/webgpu';
import type { Sim } from '../sim/rider.ts';
import type { Feature } from '../sim/world.ts';
import type { View } from '../render/types.ts';
import { clamp, damp, lerp, smoothstep } from '../core/rng.ts';

const NUM = ['t', 'bd', 'by', 'bpitch', 'broll', 'speed', 'x', 'y', 'd', 'u', 'r', 'vu', 'vy', 'edge', 'tension', 'crouch', 'load', 'yaw', 'flip', 'airT', 'landImpact', 'wobble', 'wobbleDir', 'railB', 'foilH', 'sigT', 'passAnim', 'surfaceT', 'grabT', 'flow', 'waterY'] as const;
const OBJ = ['mode', 'grab', 'surface', 'sig', 'switched', 'power', 'shield'] as const;
const N = NUM.length, HZ = 60, RING = HZ * 16;
const LERP_FROM = new Set(['yaw', 'flip']);

export interface Clip { n: number; num: Float32Array; obj: unknown[][]; takeoff: number; land: number; name: string; pts: number; features: Feature[]; seconds: number }

export class Recorder {
  private num = new Float32Array(RING * N); private obj: unknown[][] = Array.from({ length: RING }, () => new Array(OBJ.length)); private head = 0; private count = 0; private tick = 0; private takeAt = 0; private want: { at: number; name: string; pts: number; take: number; land: number } | null = null;
  best: Clip | null = null;
  reset() { this.head = 0; this.count = 0; this.best = null; this.want = null; this.takeAt = 0; }
  /** Once per simulation step; keeps every second one. */
  step(s: Sim) {
    if (this.tick++ & 1) return;
    const i = (this.head % RING) * N, a = s as unknown as Record<string, number>;
    for (let k = 0; k < N; k++) this.num[i + k] = a[NUM[k]];
    const o = this.obj[this.head % RING]; for (let k = 0; k < OBJ.length; k++) o[k] = (s as unknown as Record<string, unknown>)[OBJ[k]];
    this.head++; this.count = Math.min(RING, this.count + 1);
    if (this.want && this.head >= this.want.at) { this.cut(s); this.want = null; }
  }
  takeoff() { this.takeAt = this.head; }
  /** Call when a trick has just been scored. Keeps it if it beats the best so far. */
  scored(name: string, pts: number, s: Sim) {
    if (this.best && pts <= this.best.pts) return; if (this.want && pts <= this.want.pts) return;
    if (this.want) this.cut(s);
    this.want = { at: this.head + HZ * 1.1, name, pts, take: this.takeAt, land: this.head };
  }
  /** The run ended before the tail was recorded: keep what there is. */
  flush(s: Sim) { if (this.want) { this.cut(s); this.want = null; } }
  private cut(s: Sim) {
    const w = this.want!, from = Math.max(this.head - this.count, w.take - Math.round(HZ * 1.5)), n = this.head - from;
    if (n < 20) return;
    const num = new Float32Array(n * N), obj: unknown[][] = [];
    for (let k = 0; k < n; k++) { const i = ((from + k) % RING) * N; num.set(this.num.subarray(i, i + N), k * N); obj.push(this.obj[(from + k) % RING].slice()); }
    const d0 = num[8] - 30, d1 = num[(n - 1) * N + 8] + 260;
    this.best = { n, num, obj, takeoff: w.take - from, land: w.land - from, name: w.name, pts: w.pts, features: s.world.features.filter((f) => f.d > d0 && f.d < d1).map((f) => ({ ...f })), seconds: 0 };
  }
}

const tmp = new THREE.Vector3(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class ReplayPlayer {
  clip: Clip; private p = 0; private clock = 0; done = false; private pos = new THREE.Vector3(); private look = new THREE.Vector3(); private started = false; private shot = -1; private sgn: number;
  constructor(clip: Clip) { this.clip = clip; const u = clip.num[clip.takeoff * N + 9]; this.sgn = u > 0 ? -1 : 1; clip.features.forEach((f) => { if (f.kind !== 'solid') f.done = false; }); }
  /** Playback speed: quick run-in, slow at the top of the air, real time for the landing. */
  private rate(): number { const c = this.clip, k = (this.p - c.takeoff) / Math.max(1, c.land - c.takeoff); return k < 0 || k > 0.8 ? 1.05 : lerp(1.05, 0.3, smoothstep(0.08, 0.3, k) * (1 - smoothstep(0.66, 0.78, k))); }
  /** Writes the recorded moment into the simulation (the run is over, so this is safe). */
  apply(s: Sim, dt: number) {
    const c = this.clip; let rate = this.rate(); const air = (c.land - c.takeoff) / HZ; if (air > 2) rate *= lerp(1, 1.7, clamp((air - 2) / 2, 0, 1));
    this.p += dt * HZ * rate; this.clock += dt; if (this.p >= c.n - 2 || this.clock > 8) { this.p = Math.min(this.p, c.n - 2); this.done = true; }
    const i = Math.floor(this.p), f = this.p - i, a = s as unknown as Record<string, unknown>, A = i * N, B = A + N;
    for (let k = 0; k < N; k++) { const x = c.num[A + k], y = c.num[B + k]; a[NUM[k]] = LERP_FROM.has(NUM[k]) && Math.abs(y - x) > 1 ? y : x + (y - x) * f; }
    for (let k = 0; k < OBJ.length; k++) a[OBJ[k]] = c.obj[i][k];
  }
  camera(cam: THREE.PerspectiveCamera, v: View, waterY: (x: number, z: number) => number) {
    const c = this.clip, r = v.rider, k = (this.p - c.takeoff) / Math.max(1, c.land - c.takeoff), shot = k < 0.12 ? 0 : k < 0.78 ? 1 : 2;
    side.set(Math.cos(r.heading), 0, -Math.sin(r.heading)).multiplyScalar(this.sgn); tmp.set(-Math.sin(r.heading), 0, -Math.cos(r.heading));
    const P = r.pos;
    if (shot === 0) { this.pos.copy(P).addScaledVector(tmp, 7.5).addScaledVector(side, 3.2); this.pos.y = lerp(r.waterY + 0.6, P.y + 1, 0.7); this.look.copy(P); this.look.y += 0.9; cam.fov = 42; }
    else if (shot === 1) { const a = smoothstep(0.1, 0.8, k) * 1.5 - 0.35; this.pos.copy(P).addScaledVector(side, Math.cos(a) * 5.6).addScaledVector(tmp, Math.sin(a) * 5.6); this.pos.y = P.y + 1.7 + Math.max(0, P.y - r.waterY) * 0.12; this.look.copy(P); this.look.y += 0.35; cam.fov = 42; }
    else { this.pos.copy(P).addScaledVector(side, 3.4).addScaledVector(tmp, 6.2); this.pos.y = r.waterY + 1.0; this.look.copy(P); this.look.y += 0.7; cam.fov = 46; }
    this.pos.y = Math.max(this.pos.y, waterY(this.pos.x, this.pos.z) + 0.3);
    if (shot !== this.shot || !this.started) { cam.position.copy(this.pos); this.shot = shot; this.started = true; }
    else { cam.position.x = damp(cam.position.x, this.pos.x, 16, v.dt); cam.position.y = damp(cam.position.y, this.pos.y, 9, v.dt); cam.position.z = damp(cam.position.z, this.pos.z, 16, v.dt); }
    cam.up.copy(UP); cam.lookAt(this.look); cam.updateProjectionMatrix();
  }
}
