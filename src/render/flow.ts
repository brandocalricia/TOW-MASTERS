// Which way the water runs. A 256x256 map over the same window as the foam holds the current (bent round rocks, pushed by
// the propeller, the wake and landings) and how far the surface pattern has been carried by it. Beyond the window the
// plain current along the river takes over with the same numbers, so there is no edge. Looks only: physics never sees it.
//
// Surface patterns cannot be dragged for ever without smearing, so there are two copies, half a cycle apart: each is carried
// for CYCLE seconds, fades out while the other is at full strength, and starts again somewhere else in the pattern.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { G } from './shared.ts';
import { wakeCoords, wakeWallN } from './wakeNode.ts';
import type { WaterLook } from '../data/waterlooks.ts';

type N = any;
const { uniform, uniformArray, texture, uv, float, vec2, vec4, mix, exp, abs, smoothstep, min, max, step, fract, floor, dot, length, property, mrt, Fn } = TSL as N; // three's shader types change between releases; this side stays loose
export const FLOW_RES = 256, CYCLE = 1.3, ROCKS = 12, PUSHES = 6;

export const FLOW = {
  /** along the river, across it (m/s, tide already applied), share kept at the shore, half width */ current: uniform(new THREE.Vector4(0, 0, 0.25, 40)) as N,
  wind: uniform(new THREE.Vector2()) as N, swirl: uniform(0) as N, rapids: uniform(0) as N, time: uniform(0) as N,
};
export function setFlow(l: WaterLook['flow'], half: number, dir: number, time: number) {
  const tide = 1 + l.tide * Math.sin(time * 0.045); FLOW.current.value.set(l.along * tide, l.across * tide, l.edge, half);
  FLOW.wind.value.set(Math.sin(dir) * l.wind, -Math.cos(dir) * l.wind); FLOW.swirl.value = l.swirl; FLOW.rapids.value = l.rapids; FLOW.time.value = time;
}
/** Direction of travel along the river at a point where the path has this slope. */
export const forward = (bend: N): N => vec2(bend, -1).normalize();
/** The undisturbed current, xz in m/s. */
export const currentAt = (u: N, bend: N): N => {
  const f = forward(bend).toVar(), c = FLOW.current, mid = mix(c.z, float(1), smoothstep(1, 0.12, abs(u).div(c.w)));
  return f.mul(c.x).add(vec2(f.y.negate(), f.x).mul(c.y)).mul(mid).add(FLOW.wind);
};
/** Cycle position, different from place to place so the whole river never breathes together. w = world xz. */
export const phaseAt = (w: N, t: N): N => t.div(CYCLE).add(w.x.mul(0.113).add(w.y.mul(0.071).sin().mul(1.3)).sin().mul(0.42)).add(w.y.mul(0.137).add(w.x.mul(0.059).sin().mul(1.7)).sin().mul(0.42));
/** Rapids: 0 on the tongues of flat water, 1 where the river steps down. w = world xz. */
export const rapidsAt = (d: N, u: N, w: N): N => smoothstep(0.35, 1.15, d.mul(0.0262).add(1).sin().add(d.mul(0.0671).add(2.1).sin().mul(0.55)).add(w.x.mul(0.31).add(w.y.mul(0.17)).sin().mul(0.22))).mul(smoothstep(1.02, 0.55, abs(u).div(FLOW.current.w))).mul(FLOW.rapids);

export interface Drift { o1: N; o2: N; w1: N; w2: N; j1: N; j2: N; gain: N; turb: N; calm: N }

export class FlowMap {
  private rt: THREE.RenderTarget[]; private quad: THREE.QuadMesh; private mat: THREE.NodeMaterial; private flip = 0; private prev: N; readonly vel: N; readonly off: N;
  readonly origin = uniform(new THREE.Vector2()) as N; private world = uniform(new THREE.Vector2()) as N; private shift = uniform(new THREE.Vector2()) as N; private dt = uniform(0) as N; private keep = uniform(0) as N; /** seconds the cycle clock went on since the last time: more than dt after a slow frame */ private gone = uniform(0) as N; private last = 0;
  /** x, z from the window centre, radius, strength */ readonly rocks = uniformArray(Array.from({ length: ROCKS }, () => new THREE.Vector4()), 'vec4') as N;
  private pushes: N; private size: number;

  constructor(size: number, pattern: N, pushes: N) {
    this.size = size; this.pushes = pushes;
    const make = (n: string) => { const t = new THREE.RenderTarget(FLOW_RES, FLOW_RES, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); t.textures[0].name = 'vel'; t.textures[1].name = 'off'; void n; return t; };
    this.rt = [make('a'), make('b')]; this.prev = texture(this.rt[0].textures[1]); this.vel = texture(this.rt[1].textures[0]); this.off = texture(this.rt[1].textures[1]);
    const carried = property('vec4', 'flowCarried'), m = this.mat = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false;
    m.fragmentNode = mrt({ vel: Fn(() => this.build(pattern, carried))(), off: carried }); this.quad = new THREE.QuadMesh(m);
  }

  private build(pattern: N, carried: N): N {
    const q = uv(), L = q.sub(0.5).mul(this.size).toVar(), X = L.add(this.origin).toVar(), W = L.add(this.world).toVar();
    const c = wakeCoords(X), u = c.u.toVar(), r = c.r.toVar(), bend = c.bend.toVar(), au = abs(u).toVar(), fw = forward(bend).toVar(), side = vec2(fw.y.negate(), fw.x).toVar();
    const rim = smoothstep(0.5, 0.42, abs(q.x.sub(0.5))).mul(smoothstep(0.5, 0.42, abs(q.y.sub(0.5)))).toVar(), base = currentAt(u, bend).toVar(), v = base.toVar(), turb = float(0).toVar(), calm = float(0).toVar();
    // slow boils and eddies that belong to the river bed
    const n = pattern.sample(W.div(41)).rg.sub(0.5).toVar(); v.addAssign(vec2(n.y, n.x.negate()).mul(FLOW.swirl).mul(2).mul(rim));
    const rap = rapidsAt(W.y.negate(), u, W).toVar(); v.mulAssign(rap.mul(0.45).add(1)); turb.assign(rap.mul(0.55));
    const v0 = v.toVar(), sp = length(v0).max(0.02).toVar(), dir = v0.div(sp).toVar(), strong = smoothstep(0.2, 1.3, sp).toVar(), add = vec2(0).toVar(), hold = float(1).toVar();
    // Around a rock: the flow parts, speeds up at the sides, and leaves a calm V with slow whirls and two foam lines behind
    for (let i = 0; i < ROCKS; i++) {
      const s = this.rocks.element(i), p = L.sub(s.xy).toVar(), R = s.z.max(0.2).toVar(), l = length(p).max(1e-3).toVar(), nr = p.div(l).toVar(), k = R.mul(R).div(l.max(R).pow(2)).mul(s.w).toVar();
      add.addAssign(v0.sub(nr.mul(dot(v0, nr)).mul(2)).mul(k));
      const al = dot(p, dir).toVar(), ac = p.y.mul(dir.x).sub(p.x.mul(dir.y)).toVar(), wide = R.mul(0.85).add(al.max(0).mul(0.16)).toVar(), on = smoothstep(0, R, al).mul(s.w).toVar(), lee = on.mul(exp(ac.div(wide).pow(2).negate())).mul(exp(al.max(0).div(R.mul(-7)))).toVar();
      hold.mulAssign(lee.mul(-0.82).add(1)); calm.assign(max(calm, lee.mul(strong)));
      add.addAssign(vec2(dir.y.negate(), dir.x).mul(al.div(R.mul(1.4)).sub(FLOW.time.mul(sp).div(R).mul(0.55)).add(i * 2.1).sin()).mul(lee).mul(sp).mul(0.6));
      const arm = exp(abs(ac).sub(R.mul(0.95).add(al.mul(0.3))).div(R.mul(0.2).add(0.16)).pow(2).negate()).mul(smoothstep(R.negate(), R.mul(0.2), al)).mul(exp(al.max(0).div(R.mul(-6)))), pillow = exp(l.sub(R.mul(1.08)).div(0.35).pow(2).negate()).mul(smoothstep(0, -0.7, al.div(l)));
      turb.assign(max(turb, max(arm, pillow).mul(strong).mul(s.w)));
    }
    v.assign(v0.mul(hold).add(add));
    // The boat: a jet straight back from the propeller, water shouldered outward by the wake
    const run = G.boatSpeed.div(12).toVar(), jet = exp(au.div(r.max(0).mul(0.05).add(0.5)).pow(2).negate()).mul(smoothstep(-0.4, 0.3, r)).mul(exp(r.max(0).div(-6))), wall = wakeWallN(r), sh = exp(au.sub(wall).div(1.1).pow(2).negate()).mul(smoothstep(0.5, 3, r)).mul(exp(r.max(0).div(-13)));
    v.addAssign(fw.mul(jet.mul(run).mul(-1.9))); v.addAssign(side.mul(u.sign()).mul(sh).mul(run).mul(G.wakeH).mul(1.3)); turb.assign(max(turb.mul(float(1).sub(jet)), 0));
    const steady = v.toVar(); // what carries the pattern: without the landings, which wound it into rings
    // landings shove it aside for a moment
    for (let i = 0; i < PUSHES; i++) { const s = this.pushes.element(i), p = L.sub(s.xy).toVar(), l = length(p).max(0.05).toVar(); v.addAssign(p.div(l).mul(exp(l.sub(s.z.mul(0.7)).div(s.z.mul(0.55).add(0.1)).pow(2).negate())).mul(s.w).mul(3)); }
    // carry both pattern copies; new water at the front edge starts where the plain current would have put it
    const old = q.add(this.shift).toVar(), known = step(0, old.x).mul(step(old.x, 1)).mul(step(0, old.y)).mul(step(old.y, 1)).mul(this.keep).toVar(), was = this.prev.sample(old).toVar(), a = phaseAt(W, FLOW.time).toVar(), b = phaseAt(W, FLOW.time.sub(this.gone)).toVar();
    // The pattern goes only part of the way with jets and eddies: carried all the way it was folded into zigzags and fingerprints.
    // Where the flow changes too much from one place to the next (right at a big rock), it goes with the plain current instead.
    const more = steady.sub(base).mul(0.4).toVar(), far = float(this.size / FLOW_RES), bendy = max(length(more.dFdx()), length(more.dFdy())).div(far).mul(CYCLE / 2).toVar(), go = base.add(more.mul(float(0.3).div(bendy.max(0.3)))).toVar(), copy = (o: N, h: number): N => { const now = a.add(h), born = floor(now).notEqual(floor(b.add(h))).select(1, 0), start = go.mul(fract(now).sub(0.5).mul(CYCLE)); return mix(start, o.add(go.mul(this.dt)), known.mul(float(1).sub(born))); };
    carried.assign(vec4(copy(was.xy, 0), copy(was.zw, 0.5))); return vec4(v, min(turb, 1), calm);
  }

  /** x, z: window centre in the world; sx, sz: how far it moved, in map widths. */
  update(R: THREE.WebGPURenderer, x: number, z: number, ox: number, oz: number, sx: number, sz: number, dt: number, keep: boolean) {
    this.origin.value.set(x - ox, z - oz); this.world.value.set(x, z); this.shift.value.set(sx, sz); const now = FLOW.time.value as number, gone = now - this.last; this.last = now; this.gone.value = gone > 0 && gone < CYCLE * 0.9 ? gone : dt; this.dt.value = dt; this.keep.value = keep && gone < CYCLE * 0.9 ? 1 : 0;
    this.flip ^= 1; const t = this.rt[this.flip]; this.prev.value = this.rt[this.flip ^ 1].textures[1]; R.setRenderTarget(t); this.quad.render(R); this.vel.value = t.textures[0]; this.off.value = t.textures[1];
  }
  dispose() { this.rt[0].dispose(); this.rt[1].dispose(); this.mat.dispose(); }

  /** For the water's own shader: how far to shift each pattern copy at this point and how much of each to show. 2 texture reads. */
  drift(fuv: N, inside: N, w: N, u: N, bend: N): Drift {
    const a = phaseAt(w, FLOW.time).toVar(), f1 = fract(a).toVar(), f2 = fract(a.add(0.5)).toVar(), plain = currentAt(u, bend).toVar(), m = this.off.sample(fuv).level(0).toVar(), v = this.vel.sample(fuv).level(0).toVar();
    const o1 = mix(plain.mul(f1.sub(0.5).mul(CYCLE)), m.xy, inside).toVar(), o2 = mix(plain.mul(f2.sub(0.5).mul(CYCLE)), m.zw, inside).toVar(), w1 = float(1).sub(abs(f1.mul(2).sub(1))).toVar(), w2 = float(1).sub(w1).toVar();
    const jump = (n: N) => vec2(n.mul(3.77).add(n.mul(1.7).sin().mul(2)), n.mul(2.31)).mod(97); // each cycle uses a fresh piece of the pattern
    return { o1, o2, w1, w2, j1: jump(floor(a)).toVar(), j2: jump(floor(a.add(0.5)).add(0.5)).toVar(), gain: float(1).div(w1.mul(w1).add(w2.mul(w2)).sqrt()).toVar(), turb: v.z.mul(inside).toVar(), calm: v.w.mul(inside).toVar() };
  }
}
