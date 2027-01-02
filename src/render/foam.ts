// Foam that stays where it was made. A window of water around the rider is painted every frame into a ping-pong map:
// red = lacy foam that lingers, green = churned white water that settles within a second. The window moves in whole
// texels, so foam is nailed to the world. What foam looks like (lace, bubbles) is decided in water.ts.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { World } from '../sim/world.ts';
import { G } from './shared.ts';
import { SEA, sumWaves, wakeCoords, wakeWallN } from './wakeNode.ts';
import { FLOW, FLOW_RES, FlowMap, ROCKS, forward } from './flow.ts';
import type { View, Ctx } from './types.ts';

type N = any;
const { uniform, uniformArray, texture, uv, float, vec2, vec4, mix, exp, abs, smoothstep, max, min, step, Fn } = TSL as N; // three's shader types change between releases; this side stays loose
export const FOAM_SIZE = 116; // metres
const RINGS = 12, SPLATS = 6, VEIL = [[-14.5, -8.5], [-4, 1.5], [8, 14.5]] as const, WATERFALL = (f: { kind: string; skin: string }) => f.kind === 'show' && f.skin === 'waterfall';

/** Lets other parts of the picture (falling ice) leave foam on the water. Set by the map in use. */
export const WATER_FOAM: { burst: ((x: number, z: number, r: number, s: number) => void) | null } = { burst: null };

export class FoamMap {
  private rt: THREE.RenderTarget[]; private quad: THREE.QuadMesh; private mat: THREE.NodeMaterial; private flip = 0; private prev: N;
  /** foam texture node to sample, and the window centre relative to SEA.origin */
  readonly tex: N; readonly centre = uniform(new THREE.Vector2()); private cx = 0; private cz = 0; private lx = NaN; private lz = 0;
  private shift = uniform(new THREE.Vector2()); private dt = uniform(0); private fromOrigin = uniform(new THREE.Vector2());
  private rings = uniformArray(Array.from({ length: RINGS }, () => new THREE.Vector4()), 'vec4') as N; private splats = uniformArray(Array.from({ length: SPLATS }, () => new THREE.Vector4()), 'vec4') as N;
  private trail = uniform(new THREE.Vector4()); private trailW = uniform(new THREE.Vector4()); private patOff = uniform(new THREE.Vector2()); private fade = uniform(1); private drift = uniform(0) as N; private streaks = uniform(0) as N;
  /** null on low quality */ readonly flow: FlowMap | null;
  private splat: { x: number; z: number; r: number; s: number; age: number }[] = Array.from({ length: SPLATS }, () => ({ x: 0, z: 0, r: 0, s: 0, age: 9 })); private nextSplat = 0; private tx = NaN; private tz = 0;
  readonly res: number;

  constructor(res: number, pattern: N, whitecaps: number, flow: boolean, streaks: number) {
    WATER_FOAM.burst = (x, z, r, s) => this.burst(x, z, r, s); this.res = res; this.streaks.value = streaks; this.flow = flow ? new FlowMap(FOAM_SIZE, pattern, this.splats) : null;
    const o = { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.rt = [new THREE.RenderTarget(res, res, o), new THREE.RenderTarget(res, res, o)]; this.rt[0].texture.name = 'foamA'; this.rt[1].texture.name = 'foamB';
    this.prev = texture(this.rt[0].texture); this.tex = texture(this.rt[1].texture);
    this.mat = new THREE.NodeMaterial(); this.mat.depthTest = this.mat.depthWrite = false; this.mat.fragmentNode = Fn(() => this.build(pattern, whitecaps))(); this.quad = new THREE.QuadMesh(this.mat);
  }
  /** uv in the foam map for a point given as an offset from SEA.origin */
  uvOf(X: N): N { return X.sub(this.centre).div(FOAM_SIZE).add(0.5); }

  /** Cubic read in 5 samples. Plain linear reads would blur drifting foam away within a second. */
  private crisp(q: N): N {
    const p = q.mul(this.res).toVar(), c = p.sub(0.5).floor().add(0.5).toVar(), f = p.sub(c).toVar(), w0 = f.mul(f.mul(float(1).sub(f.mul(0.5))).sub(0.5)).toVar(), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1).toVar(), w2 = f.mul(f.mul(float(2).sub(f.mul(1.5))).add(0.5)).toVar(), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)).toVar();
    const m = w1.add(w2).toVar(), a = c.sub(1).div(this.res).toVar(), b = c.add(w2.div(m)).div(this.res).toVar(), d = c.add(2).div(this.res).toVar(), s = (x: N, y: N, w: N) => this.prev.sample(vec2(x, y)).rg.mul(w), k = [m.x.mul(w0.y), w0.x.mul(m.y), m.x.mul(m.y), w3.x.mul(m.y), m.x.mul(w3.y)].map((q2) => q2.toVar());
    return s(b.x, a.y, k[0]).add(s(a.x, b.y, k[1])).add(s(b.x, b.y, k[2])).add(s(d.x, b.y, k[3])).add(s(b.x, d.y, k[4])).div(k[0].add(k[1]).add(k[2]).add(k[3]).add(k[4])).clamp(0, 1);
  }
  private build(pattern: N, whitecaps: number): N {
    const q = uv() as N, L = q.sub(0.5).mul(FOAM_SIZE).toVar(), X = L.add(this.fromOrigin).toVar(), dt = this.dt as N, P = L.add(this.patOff).toVar();
    // The current carries the foam, and it tears a little as it ages.
    const vel = (this.flow ? this.flow.vel.sample(q) : vec4(0)).toVar();
    const w1 = pattern.sample(P.div(17).add(vec2((G.time as N).mul(0.013), 0))).rg.sub(0.5), old = q.add(this.shift).add(w1.mul(0.5).sub(vel.xy).mul(dt).div(FOAM_SIZE)).toVar();
    const inside = step(0, old.x).mul(step(old.x, 1)).mul(step(0, old.y)).mul(step(old.y, 1));
    const was = (this.flow ? mix(this.prev.sample(old).rg, this.crisp(old), 0.55) : this.prev.sample(old).rg).mul(inside).toVar();
    const c = wakeCoords(X), u = c.u.toVar(), r = c.r.toVar(), au = (abs as N)(u).toVar(), wall = wakeWallN(r).toVar(), e = au.sub(wall).toVar(), sp = smoothstep(2, 9, G.boatSpeed).toVar();
    const na = pattern.sample(P.div(3.1)).b.toVar(), nb = pattern.sample(P.div(7.3).add(0.37)).a.toVar(), streak = pattern.sample(vec2(u.mul(0.42), P.y.mul(0.035)).add(vec2(0.2, 0))).a.toVar();
    // Lingering foam goes slowly, thin parts first; churn goes quickly. Inside the lane everything calms sooner.
    const lane = float(1).sub(smoothstep(wall.mul(0.9), wall.add(1), au)).mul(smoothstep(3, 9, r)).mul(exp(r.sub(24).max(0).div(40).negate())).toVar();
    const f = was.x.mul(exp(dt.negate().div(float(5.5).sub(lane.mul(3.4))))).sub(dt.mul(0.022)).max(0).toVar(), g = was.y.mul(exp(dt.negate().mul(1.35).mul((G.boatSpeed as N).div(12).clamp(0.6, 1.8)))).sub(dt.mul(0.05)).max(0).toVar();
    const put = (lace: N, churn: N) => { f.assign(max(f, lace)); g.assign(max(g, churn)); };
    // Behind the propeller: a narrow boiling strip.
    const prop = smoothstep(0.62, 0.22, au.sub(r.mul(0.05)).sub(nb.sub(0.5).mul(0.35))).mul(smoothstep(-0.5, 0.1, r)).mul(smoothstep(3.4, 1, r)).mul(sp).toVar();
    put(prop.mul(streak.mul(0.62).add(0.2)), prop.mul(1.1));
    // Hull sides and transom corners
    const edge = exp((abs as N)(au.sub(r.mul(0.3).add(1.02))).div(0.2).negate()).mul(smoothstep(-5.2, -2, r)).mul(smoothstep(2.6, 0.4, r)).mul(sp).toVar(); put(edge.mul(0.4).mul(na.add(0.3)), edge.mul(0.8));
    // Wake crest: breaks near the boat, then only thin, patchy lines
    const crest = exp(e.add(0.1).div(0.24).pow(2).negate()).mul(smoothstep(1, 3, r)).mul(sp).toVar(), brk = exp(r.sub(2).max(0).div(6.5).negate()).toVar();
    const ragged = smoothstep(float(0.72).sub(brk.mul(0.62)), float(0.95).sub(brk.mul(0.4)), na.mul(0.55).add(nb.mul(0.45))).toVar(), size = (G.wakeH as N).div(0.9).clamp(0.55, 1.35);
    put(crest.mul(ragged).mul(brk.mul(0.5).add(exp(r.max(0).div(30).negate()).mul(0.42))).mul(size), crest.mul(ragged).mul(brk.mul(0.85).add(0.12)).mul(size));
    // The board's own line
    const tl = this.trail as N, tw = this.trailW as N, a = tl.xy, ab = tl.zw.sub(a).toVar(), t = L.sub(a).dot(ab).div(ab.dot(ab).max(1e-4)).clamp(0, 1), dist = L.sub(a.add(ab.mul(t))).length();
    const tr = smoothstep(tw.x, tw.x.mul(0.35), dist.add(na.sub(0.5).mul(0.1))).toVar(); put(tr.mul(tw.y).mul(na.mul(0.5).add(0.5)), tr.mul(tw.z));
    // Landings: a white burst that opens into a ring
    for (let i = 0; i < SPLATS; i++) { const s = this.splats.element(i), d = L.sub(s.xy).length().add(nb.sub(0.5).mul(s.z).mul(0.5)); const k = smoothstep(s.z, s.z.mul(0.45), d).mul(s.w).toVar(); put(k.mul(na.mul(0.5).add(0.45)), k); }
    // Collars around buoys and rocks (round) and ramps (square: w holds minus the half length)
    const rf = forward(c.bend).toVar();
    for (let i = 0; i < RINGS; i++) { const s = this.rings.element(i), o = L.sub(s.xy).toVar(), bx = (abs as N)(vec2(o.x.mul(rf.y).sub(o.y.mul(rf.x)), o.x.mul(rf.x).add(o.y.mul(rf.y)))).sub(vec2(s.z, s.w.negate())).toVar(), d = s.w.lessThan(0).select(bx.max(0).length().add(max(bx.x, bx.y).min(0)), o.length().sub(s.z)).toVar(), lap = (G.time as N).mul(1.7).add(i * 1.9).sin().mul(0.1); const k = smoothstep(lap.add(0.55), 0.02, d.add(nb.sub(0.5).mul(0.5))).mul(smoothstep(-0.6, -0.1, d)).mul(s.w.lessThan(0).select(0.6, s.w)).toVar(); put(k.mul(na.mul(0.6).add(0.2)), k.mul(0.35)); }
    if (this.flow) {
      // White water where the river breaks: V arms and cushions round rocks, rapids. The current then carries it off.
      const boil = vel.z.mul(float(1).sub(lane)).toVar(); put(boil.mul(na.mul(0.55).add(0.5)), smoothstep(0.3, 0.8, boil.add(nb.sub(0.5).mul(0.5))).mul(0.8));
      // Thin lines of old foam drift down the river; the source moves with the water, so they do not crawl
      const along = P.sub(forward(c.bend).mul(this.drift)).toVar(), sl = pattern.sample(vec2(u.add(w1.x.mul(5)).mul(0.055), along.y.mul(0.0085))).toVar(), line = smoothstep(0.055, 0.012, (abs as N)(sl.r.sub(0.5))).mul(smoothstep(0.3, 0.75, sl.g)).mul(float(1).sub(lane)); put(line.mul(this.streaks).mul(na.mul(0.6).add(0.6)).min(0.5), 0);
    }
    if (whitecaps > 0.3) {
      const S0 = sumWaves(X, false, { geom: true }), ps = X.sub(S0.D).toVar(), S = sumWaves(ps, false, { slope: true }), C = sumWaves(ps, true, { slope: true });
      const J = float(1).sub(S.jxx).sub(C.jxx).mul(float(1).sub(S.jzz).sub(C.jzz)).sub(S.jxz.add(C.jxz).pow(2)); const w = smoothstep(0.86, 0.52, J.add(nb.sub(0.5).mul(0.3))).mul(float(1).sub(lane)).mul(whitecaps).toVar();
      put(w.mul(na.mul(0.55).add(0.35)), w.mul(0.7));
    }
    return vec4(min(f, 1).mul(this.fade), min(g, 1).mul(this.fade), 0, 1);
  }

  /** White burst on the water, radius in metres, strength 0..1. */
  burst(x: number, z: number, r: number, s: number) { const q = this.splat[this.nextSplat++ % SPLATS]; q.x = x; q.z = z; q.r = r; q.s = s; q.age = 0; }
  clear() { this.owed = 0; this.drift.value = 0; this.lx = NaN; this.tx = NaN; for (const s of this.splat) s.age = 9; }

  /** Paint only every second picture, on a hot computer. Nothing is lost: time, board track and splashes wait for the next one. */
  slow = false; private odd = false; private owed = 0;
  update(v: View, ctx: Ctx) {
    if (this.slow && v.dt > 0 && !Number.isNaN(this.lx) && this.fade.value === 1 && (this.odd = !this.odd)) { this.owed += v.dt; const x = this.lx - SEA.origin.value.x, z = this.lz - SEA.origin.value.y; this.centre.value.set(x, z); this.flow?.origin.value.set(x, z); return; }
    const dt = v.dt + this.owed; this.owed = 0;
    const cell = FOAM_SIZE / FLOW_RES, r = v.rider, sim = ctx.sim;
    this.cx = Math.round(r.pos.x / cell) * cell; this.cz = Math.round((-r.d - 4) / cell) * cell;
    if (Number.isNaN(this.lx)) { this.lx = this.cx; this.lz = this.cz; this.fade.value = 0; }
    this.centre.value.set(this.cx - SEA.origin.value.x, this.cz - SEA.origin.value.y);
    this.shift.value.set((this.cx - this.lx) / FOAM_SIZE, (this.cz - this.lz) / FOAM_SIZE);
    if (v.dt <= 0 && this.fade.value === 1) return;
    this.lx = this.cx; this.lz = this.cz; this.dt.value = Math.min(dt, 0.05);
    this.fromOrigin.value.copy(this.centre.value); this.patOff.value.set(this.cx % 384.71, this.cz % 384.71); this.drift.value = (this.drift.value + (FLOW.current.value.x as number) * 0.8 * dt) % 2000;
    // board trail: from where the sole was last frame to where it is now
    const px = r.pos.x - this.cx, pz = r.pos.z - this.cz, on = r.mode === 'water' && sim.cls !== 'hover', cut = Math.min(1, Math.abs(r.edge) * 0.8 + Math.abs(r.vu) * 0.05);
    if (!on || Number.isNaN(this.tx)) { this.trailW.value.set(0.1, 0, 0, 0); if (r.mode === 'fall') this.trailW.value.set(0.7, 0.5, 0.8 * Math.max(0, 1 - r.fallT), 0); }
    else this.trailW.value.set((sim.foil ? 0.1 : 0.2) + cut * 0.38, sim.foil ? 0.25 : 0.34 + cut * 0.4, sim.foil ? 0.15 : 0.3 + cut * 0.7, 0);
    if (!Number.isNaN(this.tx) && Math.abs(this.tx - r.pos.x) + Math.abs(this.tz - r.pos.z) < 14) this.trail.value.set(this.tx - this.cx, this.tz - this.cz, px, pz); else this.trail.value.set(px, pz, px, pz);
    this.tx = r.pos.x; this.tz = r.pos.z;
    for (let i = 0; i < SPLATS; i++) { const s = this.splat[i]; s.age += dt; const k = Math.max(0, 1 - s.age / 0.4); this.splats.array[i].set(s.x - this.cx, s.z - this.cz, s.r * (0.45 + 0.55 * Math.min(1, s.age / 0.35)) + 0.01, s.s * k); }
    let n = 0, m = 0; const fs = sim.world.features, fall = ctx.map.id === 'pine' ? fs.find(WATERFALL) : undefined; // the veil of the falls beats the water white
    if (fall && Math.abs(fall.d + 14.4 - r.d - 12) < 60) for (const [a, b] of VEIL) { const d = fall.d + 14.4; this.rings.array[n++].set(sim.path.centre(d) + (a + b) / 2 - this.cx, -d - this.cz, (b - a) / 2, -0.35); }
    const rocks = this.flow?.rocks.array;
    for (let i = 0; i < fs.length && n < RINGS; i++) {
      const f = fs[i]; if (f.done || f.d < r.d - 40 || f.d > r.d + 64 || f.skin === 'waterfall' || (f.kind !== 'solid' && f.kind !== 'ramp' && f.kind !== 'rail')) continue;
      const fu = World.offsetAt(f, sim.bd);
      if (rocks && m < ROCKS && f.kind !== 'rail') rocks[m++].set(sim.path.centre(f.d) + fu - this.cx, -f.d - this.cz, f.kind === 'ramp' ? f.w * 0.5 : f.skin === 'ferry' ? 1.8 : f.r, 1);
      if (f.skin === 'ferry') { /* long and narrow: foam at bow, side and propeller, which stays behind as its wake */ for (let e = -1; e <= 1 && n < RINGS; e++) this.rings.array[n++].set(sim.path.centre(f.d) + fu + e * 2.9 - this.cx, -f.d - this.cz, 1.5, e * f.rate < 0 ? 1 : 0.75); continue; }
      if (f.kind === 'solid') this.rings.array[n++].set(sim.path.centre(f.d) + fu - this.cx, -f.d - this.cz, f.r * 0.92, 0.75);
      else if (f.kind === 'ramp' || f.skin === 'monster') this.rings.array[n++].set(sim.path.centre(f.d) + fu - this.cx, -f.d - this.cz, f.kind === 'rail' ? 1.35 : f.w * 0.5, -f.len * 0.5);
      else for (let e = -1; e <= 1 && n < RINGS; e += 2) { const d = f.d + e * f.len * 0.4; this.rings.array[n++].set(sim.path.centre(d) + fu - this.cx, -d - this.cz, 0.3, 0.6); }
    }
    for (; n < RINGS; n++) this.rings.array[n].w = 0; if (rocks) for (; m < ROCKS; m++) rocks[m].w = 0;
    this.draw(ctx.renderer);
  }
  /** One step of the map. The water also calls it before the first picture, so its shaders are ready. */
  draw(R: THREE.WebGPURenderer) {
    const target = R.getRenderTarget(), mrt = R.getMRT(); this.flip ^= 1; this.prev.value = this.rt[this.flip ^ 1].texture;
    R.setMRT(null); this.flow?.update(R, this.cx, this.cz, SEA.origin.value.x, SEA.origin.value.y, this.shift.value.x, this.shift.value.y, this.dt.value as number, this.fade.value === 1); R.setRenderTarget(this.rt[this.flip]); this.quad.render(R); R.setRenderTarget(target); R.setMRT(mrt); this.tex.value = this.rt[this.flip].texture; this.fade.value = 1;
  }
  dispose() { this.flow?.dispose(); this.rt[0].dispose(); this.rt[1].dispose(); this.mat.dispose(); }
}
