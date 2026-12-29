// The sea and wake on the GPU. Same maths as sim/waves.ts and sim/wake.ts; water.ts `checkSea` compares the two.
// All positions here are metres from SEA.origin, a point near the camera that the CPU folds into the phases in double
// precision, so waves stay exact and rock steady fifteen kilometres into a run.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { G, pathCentre } from './shared.ts';
import { MAX_WAVES } from '../sim/waves.ts';
import { SWELL_LANE, WAKE } from '../sim/wake.ts';
import { STERN } from '../sim/rider.ts';

type N = any;
const { uniform, uniformArray, float, vec2, vec3, vec4, exp, abs, smoothstep, Fn, nodeObject } = TSL as N; // three's shader types change between releases; this side stays loose
/** The picture and its depth as they were before the water went on. One node each: every extra one costs a copy. Not three's viewportSharedTexture: that one copies again for every place it is read. */
class BehindColor extends (THREE.ViewportTextureNode as N) {
  static get type() { return 'BehindColor'; }
  updateBefore(frame: N) { if (!frame.renderer.backend.isWebGPUBackend) super.updateBefore(frame); } // copied by the depth node below
  copyNow(frame: N) { super.updateBefore(frame); }
}
/**
 * Copies depth and colour in one go. three stops the picture for every copy, writes all of it to memory, copies, and reads it back in; for these two one after the other
 * that was twice, with 2.5 million pixels in three layers each time. Both copies fit into one stop.
 */
class BehindDepth extends (THREE.ViewportDepthTextureNode as N) {
  static get type() { return 'BehindDepth'; }
  updateBefore(frame: N) {
    const b = frame.renderer.backend; if (!b.isWebGPUBackend || frame.renderer._precompilationState !== null) return super.updateBefore(frame); let colour: N = null, from: N = null;
    b.copyFramebufferToTexture = (t: N, c: N) => { colour = t; from = c.renderTarget ? b.get(c.textures[0]).texture : b.context.getCurrentTexture(); }; try { behindColor.copyNow(frame); } finally { delete b.copyFramebufferToTexture; }
    b._copyFramebufferToTexture = function (this: N, encoder: N, ...rest: N[]) { Object.getPrototypeOf(b)._copyFramebufferToTexture.call(b, encoder, ...rest); const to = colour && b.get(colour).texture; if (to && to.format === from.format) encoder.copyTextureToTexture({ texture: from }, { texture: to }, [Math.min(to.width, from.width), Math.min(to.height, from.height)]); };
    try { return super.updateBefore(frame); } finally { delete b._copyFramebufferToTexture; }
  }
}
export const behindColor: N = nodeObject(new (BehindColor as N)()), behindDepth: N = nodeObject(new (BehindDepth as N)());
const SWELLS = 4; // makeWaves lists the long swells first, then the chop
export const SEA = {
  origin: uniform(new THREE.Vector2()), originD: 0,
  /** dirX, dirZ, k, phase at the origin */ a: uniformArray(Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()), 'vec4') as N,
  /** amplitude (weather included), steepness, angular speed, wavelength */ b: uniformArray(Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()), 'vec4') as N,
  /** r (distance behind the stern) at the origin */ r0: uniform(0),
};
/** View-projection of this frame and the last with the camera at zero, and how far the camera moved: motion vectors for water and spray. */
export const MOTION = { now: uniform(new THREE.Matrix4()) as N, old: uniform(new THREE.Matrix4()) as N, cam: uniform(new THREE.Vector3()) as N };
/** Screen motion of a point `rel` metres from the camera that moves at `vel`. */
export const motionOf = (rel: N, vel: N): [N, N] => [MOTION.now.mul(vec4(rel, 1)), MOTION.old.mul(vec4(rel.add(MOTION.cam).sub(vel.mul(G.dt)), 1))];
const TAU = Math.PI * 2;
/** Call after the game has uploaded the sea for this frame. */
export function updateSea(ox: number, oz: number, boatD: number) {
  SEA.origin.value.set(ox, oz); SEA.r0.value = boatD - STERN + oz;
  const A = (G.waveA as N).array, B = (G.waveB as N).array, a = SEA.a.array, b = SEA.b.array;
  for (let i = 0; i < MAX_WAVES; i++) {
    const w = A[i], q = B[i], k = w.z;
    a[i].set(w.x, w.y, k, (w.w + k * (w.x * ox + w.y * oz)) % TAU);
    b[i].set(q.x * (i < SWELLS ? G.swellAmt.value : G.chopAmt.value), q.y, Math.sqrt(9.81 * k), TAU / Math.max(k, 1e-4));
  }
}

export interface WaveSum { D: N; y: N; vel: N; slope: N; jxx: N; jzz: N; jxz: N; lost: N }
/** One group of Gerstner waves at source point p. `fade(i, wavelength)` may drop waves too small to draw; their slope energy goes to `lost`. */
export function sumWaves(p: N, chop: boolean, want: { geom?: boolean; slope?: boolean }, fade?: (len: N) => N): WaveSum {
  const o: WaveSum = { D: vec2(0).toVar(), y: float(0).toVar(), vel: vec3(0).toVar(), slope: vec2(0).toVar(), jxx: float(0).toVar(), jzz: float(0).toVar(), jxz: float(0).toVar(), lost: float(0).toVar() };
  for (let i = chop ? SWELLS : 0; i < (chop ? MAX_WAVES : SWELLS); i++) {
    const A = SEA.a.element(i).toVar(), B = SEA.b.element(i).toVar(), th = A.z.mul(A.xy.dot(p)).add(A.w).toVar(), s = th.sin().toVar(), c = th.cos().toVar();
    const f: N = fade ? (fade(B.w) as N).toVar() : float(1), amp = B.x.mul(f).toVar(), qa = B.y.mul(amp).toVar();
    if (want.geom) {
      o.D.addAssign(A.xy.mul(qa.mul(c))); o.y.addAssign(amp.mul(s));
      // speed of the water itself, for motion vectors: d/dt of the offset, phase runs at -w t
      o.vel.addAssign(vec3(A.x.mul(qa).mul(s), amp.mul(c).negate(), A.y.mul(qa).mul(s)).mul(B.z));
    }
    if (want.slope) {
      const ak = amp.mul(A.z).toVar(), qs = qa.mul(A.z).mul(s).toVar();
      o.slope.addAssign(A.xy.mul(ak.mul(c))); o.jxx.addAssign(A.x.mul(A.x).mul(qs)); o.jzz.addAssign(A.y.mul(A.y).mul(qs)); o.jxz.addAssign(A.x.mul(A.y).mul(qs));
      if (fade) o.lost.addAssign(B.x.mul(A.z).mul(float(1).sub(f)).pow(2).mul(0.5));
    }
  }
  return o;
}

export const wakeWallN = (r: N): N => r.mul(WAKE.spread).add(WAKE.wall0);
/** Same as sim/wake.ts wakeHeight. */
export const wakeHeightN = Fn(([u, r, h]: N[]) => {
  const wall = wakeWallN(r).toVar(), amp = h.mul(smoothstep(WAKE.rise0, WAKE.rise1, r)).mul(exp(r.max(0).negate().div(WAKE.fade))), k = r.mul(0.012).add(1).mul(h.mul(0.35).add(0.8)).toVar();
  const one = (e: N) => exp(e.div(smoothstep(-0.9, 0.9, e).mul(WAKE.outer - WAKE.inner).add(WAKE.inner).mul(k)).pow(2).negate()), t = u.div(wall.mul(0.55));
  return amp.mul(one(u.sub(wall)).add(one(u.negate().sub(wall))).sub(exp(t.mul(t).negate()).mul(0.14)));
});
/** Same as sim/wake.ts laneFactor. */
export const laneFactorN = Fn(([u, r]: N[]) => {
  const wall = wakeWallN(r).toVar();
  return float(1).sub(smoothstep(wall.mul(0.92), wall.add(2.4), abs(u))).mul(smoothstep(-3, 2, r)).mul(exp((r as N).sub(24).max(0).div(55).negate()));
});

/** Same as sim/wake.ts swellLane. */
export const swellLaneN = Fn(([u, r]: N[]) => {
  const wall = wakeWallN(r).toVar();
  return float(1).sub(smoothstep(wall.mul(SWELL_LANE.inner), wall.add(SWELL_LANE.outer), abs(u))).mul(smoothstep(SWELL_LANE.from, SWELL_LANE.to, r)).mul(exp((r as N).sub(24).max(0).div(55).negate()));
});

/** Sideways and lengthways wake coordinates (u, r) plus the path slope, at an offset from the origin. */
export function wakeCoords(X: N): { u: N; r: N; bend: N } {
  const d = SEA.origin.y.add(X.y).negate().toVar(), c = (pathCentre as N)(d).toVar();
  return { u: X.x.add(SEA.origin.x).sub(c), r: SEA.r0.add(X.y), bend: (pathCentre as N)(d.add(0.5)).sub((pathCentre as N)(d.sub(0.5))) };
}

export interface Surface { S: WaveSum; X: N; y: N; vel: N; u: N; r: N; bend: N; lane: N; wake: N; swellY: N; /** what is left of the swell here, 0..1 */ swell: N }
/** Where the water that rests at source point p is right now, wake and calm lane included. X and p are xz offsets from the origin. */
export function surfaceAt(p: N, fade?: (len: N) => N, swellSlope = false): Surface {
  const S = sumWaves(p, false, { geom: true, slope: swellSlope }), C = sumWaves(p, true, { geom: true }, fade), mid = float(1).sub((G.laneSwell as N).mul(0.5)).toVar();
  const w0 = wakeCoords(p.add(S.D.mul(mid)).add(C.D.mul(0.5))), bend = w0.bend.toVar(), wu = w0.u.toVar(), wr = w0.r.toVar(), k = float(1).toVar(), q = float(1).toVar(), off = vec2(0).toVar(), u = wu.toVar(), r = wr.toVar();
  // The calm lane scales the waves, and the waves move the point in the lane: settle it in a few short steps.
  const at = () => { off.assign(S.D.mul(q.sub(mid)).add(C.D.mul(k.sub(0.5)))); u.assign(wu.add(off.x).add(bend.mul(off.y))); r.assign(wr.add(off.y)); };
  for (let i = 0; i < 4; i++) { at(); k.assign(float(1).sub((laneFactorN as N)(u, r).mul(G.laneSmooth))); q.assign(float(1).sub((swellLaneN as N)(u, r).mul(G.laneSwell))); }
  at(); const X = p.add(S.D.mul(q)).add(C.D.mul(k)).toVar(), wake = (wakeHeightN as N)(u, r, G.wakeH).toVar(), swellY = S.y.mul(q).toVar();
  return { S, X, y: swellY.add(C.y.mul(k)).add(wake), vel: S.vel.mul(q).add(C.vel.mul(k)), u, r, bend, lane: float(1).sub(k), wake, swellY, swell: q };
}
/** Slope of the swell in world x and z with the calm lane in it: lower waves, and the way up to the open sea at its edges. Needs a surface with `swellSlope`. */
export function swellSlope(s: Surface): N {
  const l = (a: N, b: N) => (swellLaneN as N)(a, b), E = 0.5, du = l(s.u.add(E), s.r).sub(l(s.u.sub(E), s.r)).toVar(), dr = l(s.u, s.r.add(E)).sub(l(s.u, s.r.sub(E)));
  return s.S.slope.mul(s.swell).sub(vec2(du, dr.add(du.mul(s.bend))).mul(s.S.y).mul(G.laneSwell));
}
/** Slope of the wake alone in world x and z. */
export function wakeSlope(u: N, r: N, bend: N): N {
  const E = 0.03, h = (a: N, b: N) => (wakeHeightN as N)(a, b, G.wakeH), hu = h(u.add(E), r).sub(h(u.sub(E), r)).div(2 * E).toVar(), hr = h(u, r.add(E * 2)).sub(h(u, r.sub(E * 2))).div(4 * E);
  return vec2(hu, hr.add(hu.mul(bend)));
}
