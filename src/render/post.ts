// From the raw picture to the screen: upscaling over time, bloom, motion blur, exposure, colour, lens.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, acesFilmicToneMapping, agxToneMapping, exp, exp2, float, fract, getViewPosition, int, ivec2, interleavedGradientNoise, log2, luminance, max, min, mix, modelViewMatrix, mrt, output, pass, positionLocal, positionPrevious, rtt, sRGBTransferOETF, screenCoordinate, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4, velocity } from 'three/tsl';
import { SteadyUpscaler, fromWork, toWork } from './taau.ts';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import type { Ctx, Quality } from './types.ts';
import { DENSE, G } from './shared.ts';
import GTAONode from 'three/examples/jsm/tsl/display/GTAONode.js';
import type { DayNight } from './daynight.ts';
import { fsq, type Sky } from './sky.ts';
import { GodRays } from './rays.ts';
type N = any;

const base = velocity as N, BaseVelocity = base.constructor as { new (): any };
/** three's own velocity ignores positionNode, which would smear every waving tree and all water. This one does not. */
class MotionNode extends BaseVelocity {
  static get type() { return 'TowMotionNode'; }
  update(f: N) { this.projectionMatrix = base.projectionMatrix; super.update(f); const o = f.object; if (o.userData.worldStatic || o.material?.userData?.worldStatic) this.previousModelWorldMatrix.value.copy(o.matrixWorld); }
  setup(b: N) {
    const moved = b.material.positionNode ? positionLocal : positionPrevious;
    const now: N = this.currentProjectionMatrix.mul(modelViewMatrix).mul(positionLocal), was: N = this.previousProjectionMatrix.mul(this.previousCameraViewMatrix.mul(this.previousModelWorldMatrix)).mul(moved);
    return now.xy.div(now.w).sub(was.xy.div(was.w));
  }
}

/** Contact shading is faded out at 26 m (see `mask` below), so nothing beyond that is worked out. */
class NearAO extends (GTAONode as N) {
  static get type() { return 'NearAO'; }
  setup(b: N) { const self = this as N, out = super.setup(b), all = self._ao, z = self.depthNode.sample(uv()).level(0).r; self._ao = Fn(() => { const o = vec4(1).toVar(); If(float(self._cameraNear).div(z.oneMinus().max(1e-7)).lessThan(30), () => { o.assign(vec4(all())); }); return o; }); self._material.fragmentNode = self._ao(); self._material.needsUpdate = true; return out; }
}

/** ACES filmic, with bright light rolled off as a whole first. Channel by channel the curve would turn a sunset yellow-green, a noon sky navy and the sun's reflection into a flat patch. */
const filmic = Fn(([c]: N[]) => {
  const top = max(c.r, max(c.g, c.b)).max(1e-4).toVar(), A = 0.55, B = 5, soft = top.greaterThan(A).select(float(A).add(float(B - A).mul(float(1).sub((exp as N)(top.sub(A).div(-(B - A)))))), top), kept = c.mul(soft.div(top)).toVar();
  const pale = smoothstep(1.2, 9, top).mul(0.55), blue = smoothstep(0, 0.6, kept.b.sub(kept.r).div(kept.b.max(1e-4))).mul(0.12); // hot light goes white like on film; blue keeps some green, so sky stays sky
  kept.assign(mix(kept, vec3(luminance(kept)), pale)); kept.g.addAssign(kept.b.sub(kept.g).max(0).mul(blue));
  return (acesFilmicToneMapping as N)(kept, float(1));
});

/** Water on the lens: beads that sit, a few that run down. Returns uv offset (xy) and how much drop is here (z). */
const lensDrops = Fn(([at, aspect, wet]: N[]) => {
  const out = vec3(0).toVar(), h2 = (p: N) => fract((sin as N)(vec2(p.dot(vec2(127.1, 311.7)), p.dot(vec2(269.5, 183.3)))).mul(43758.5453));
  for (const [n, run, amt] of [[9, 0, 0.75], [19, 0, 0.6], [6, 1, 0.5]] as const) {
    const p: N = vec2(at.x.mul(aspect), at.y).mul(n), col = p.x.floor(), fall = run ? G.time.mul(h2(vec2(col, 7)).x.mul(0.35).add(0.12)) : float(0), q: N = vec2(p.x, p.y.sub(fall)).toVar(), id = q.floor(), r: N = (h2(id.add(n)) as N).toVar(), k: N = (h2(id.add(n * 3.7)) as N).toVar();
    const life = run ? float(1) : (sin as N)(G.time.mul(0.45).add(r.x.mul(6.28))).mul(0.5).add(0.5), size = k.x.mul(0.13).add(0.08).mul(smoothstep(k.y.mul(amt), k.y.mul(amt).add(0.25), wet)).mul(life.mul(0.35).add(0.65)), c = r.sub(0.5).mul(0.5).add(0.5), d: N = q.fract().sub(c).mul(vec2(1, run ? 0.7 : 0.88)).toVar(), l: N = d.length().div(size.max(1e-4)).toVar();
    If(l.lessThan(1), () => { const bulge = l.mul(l).oneMinus().sqrt(); out.assign(vec3(d.div(size.max(1e-4)).mul(-0.045).mul(bulge.oneMinus().add(0.35)), smoothstep(1, 0.8, l))); });
  }
  return out;
});

/** One for the whole game. A new one per map or preset has new numbers, which reorders the uniforms of every material and makes the browser build all of them again. */
let shared: N = null; const motion = (): N => (shared ??= new (MotionNode as N)());

export class Post {
  pipeline: THREE.RenderPipeline; private passNode: N; private taa: N = null; private bloomNode: N = null; private aoNode: N = null; private litNode: N = null; private rays: GodRays | null = null; private dropNode: N = null;
  private meter = [0, 1].map(() => new THREE.RenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); private flip = 0; private meterQuad: THREE.QuadMesh; private meterIn: N; private meterOld: N; private meterNow: N;
  private key = uniform(0.2); private lo = uniform(0.3); private hi = uniform(2); private rate = uniform(1); private gain = uniform(new THREE.Vector3(1, 1, 1)); private lift = uniform(new THREE.Vector3()); private sat = uniform(1); private con = uniform(1); private shutter = uniform(0.5); private aspect = uniform(1.6);
  /** 0 ACES (the game's look), 1 AgX. Only for comparing. */
  tone = uniform(0); snap = 3;

  constructor(renderer: THREE.WebGPURenderer) {
    this.pipeline = new THREE.RenderPipeline(renderer); this.pipeline.outputColorTransform = false;
    const blank = this.meter[0].texture; this.meterIn = texture(blank); this.meterOld = texture(blank); this.meterNow = texture(blank);
    this.meterQuad = fsq('Exposure meter', Fn(() => {
      const sum = float(0).toVar(), wsum = float(0).toVar();
      Loop({ start: int(0), end: int(10), name: 'j' } as N, { start: int(0), end: int(16), name: 'i' } as N, (({ i, j }: N) => {
        const p = vec2(float(i).add(0.5).div(16), float(j).add(0.5).div(10)), q = p.sub(vec2(0.5, 0.52)), w = float(1).sub(q.dot(q).mul(1.6)).max(0.15), l = luminance(fromWork(this.meterIn.sample(p).level(0).rgb)).clamp(1e-4, 40);
        sum.addAssign(log2(l).mul(w)); wsum.addAssign(w);
      }) as N);
      const want = this.key.div(exp2(sum.div(wsum))).clamp(this.lo, this.hi), old = this.meterOld.sample(vec2(0.5)).level(0).r;
      return vec4(exp2(mix(log2(old.max(1e-3)), log2(want), this.rate)), 0, 0, 1);
    })());
  }
  build(ctx: Ctx, q: Quality, sky: Sky) {
    this.taa?.dispose?.(); this.aoNode?.dispose?.(); this.litNode?.dispose?.(); this.rays?.dispose(); this.rays = null; this.aoNode = this.litNode = null; this.bloomNode?.dispose?.(); this.passNode?.dispose?.();
    const p = this.passNode = (pass as N)(ctx.scene, ctx.camera); p.setMRT((mrt({ output, velocity: motion() }) as N).setBlendMode('velocity', new THREE.BlendMode(THREE.MaterialBlending))); // see-through spray must not overwrite the motion behind it
    const scale = Math.min(1, q.scale * DENSE.keep); p.setResolutionScale(scale);
    const colour = p.getTextureNode('output'), vel = p.getTextureNode('velocity'), depth = p.getTextureNode('depth');
    let shade: N = float(1);
    if (q.ao) { // contact shading, only close to the camera so it never dirties the haze
      const a = this.aoNode = new (NearAO as N)(depth, null, ctx.camera); a.resolutionScale = scale * 0.5; a.useTemporalFiltering = true; a.samples.value = 9; a.radius.value = 0.7; a.thickness.value = 1.2; a.distanceExponent.value = 1.2; a.scale.value = 1.25;
      const mask = smoothstep(26, 9, p.getViewZNode().negate()) as N; 
      const T = a.getTextureNode(), Z = (at: N): N => float(ctx.camera.near).div(depth.sample(at).r.oneMinus().max(1e-7)); // distance, near enough for comparing neighbours
      const even = (Fn as N)(() => { // its few rays leave a grain that shows on plain light cloth: average the neighbours that lie on the same surface
        const at = uv(), px = vec2(1).div(vec2(T.size())), z = Z(at).toVar(), sum = T.sample(at).r.toVar(), w = float(1).toVar();
        const wide = (x: number, y: number): N => T.sample(at.add(px.mul(vec2(x, y)))).r;
        // open water and clean ground have no contact shade at all: four wide reads tell, and the other fourteen are left out
        If(z.lessThan(26).and(min(min(wide(1.5, 1.5), wide(-1.5, 1.5)), min(min(wide(1.5, -1.5), wide(-1.5, -1.5)), sum)).lessThan(0.985)), () => { for (const [x, y] of [[1.4, 0.5], [-0.5, 1.4], [-1.4, -0.5], [0.5, -1.4], [2.6, -1.6], [1.6, 2.6], [-2.6, 1.6], [-1.6, -2.6]] as const) { const q = at.add(px.mul(vec2(x, y))), k = float(1).sub(Z(q).sub(z).abs().div(z.mul(0.02).add(0.03))).max(0).toVar(); sum.addAssign(T.sample(q).r.mul(k)); w.addAssign(k); } });
        return sum.div(w);
      })();
      shade = mix(float(1), even, mask.mul(0.85));
    }
    if (q.godRays || q.fog) this.rays = new GodRays(ctx, sky, depth, scale, q.godRays, q.fog);
    const inv: N = uniform(ctx.camera.projectionMatrixInverse), lit = this.litNode = (rtt as N)(Fn(() => { let c: N = colour.rgb.mul(shade); if (this.rays) { const plain = c; c = mix(this.rays.over(c, uv(), getViewPosition(uv(), depth.r, inv).length().min(20000)), plain, vel.z.clamp(0, 1).mul(0.85)); } /* the other riders leave no depth behind: their mark in the motion picture keeps the fog of the world behind them off them */ return vec4(toWork(c), 1); })(), null, null, { resolutionScale: scale });
    let img: N = lit; this.taa = null; if (q.taa) { this.taa = new (SteadyUpscaler as N)(lit, depth, vel, ctx.camera); img = this.taa.getTextureNode(); }
    const ev = () => this.meterNow.sample(vec2(0.5)).level(0).r;
    this.bloomNode = null; if (q.bloom) { this.bloomNode = (bloom as N)(vec4(fromWork(img.rgb).mul(ev()).min(12), 1), 0.2, 0.75, 1.0); this.bloomNode.smoothWidth.value = 0.6; this.bloomNode.setResolutionScale(0.2); }
    // the drops are smooth, so a quarter of the size is plenty, and on a dry lens nothing is worked out at all: inside the last pass they cost 1.3 ms per picture, wet or not
    this.dropNode?.dispose?.(); this.dropNode = q.lensDrops ? (rtt as N)(Fn(() => { const at = uv(); /* the middle stays clear: drops never hide a hazard */ return vec4((lensDrops as N)(at, this.aspect, G.lensWet.mul(smoothstep(0.16, 0.6, at.sub(0.5).mul(vec2(1.1, 1)).length()).mul(0.8))), 1); })(), null, null, { resolutionScale: 0.3, type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false }) : null;
    this.pipeline.outputNode = Fn(() => {
      const at = uv().toVar(), drop = vec3(0).toVar(); if (q.lensDrops) If(G.lensWet.greaterThan(0.01), () => { drop.assign(this.dropNode.sample(at).level(0).rgb); at.assign(at.add(drop.xy.mul(drop.z)).clamp(0.001, 0.999)); });
      const px = vec2(1).div(vec2(img.size())), e = ev().toVar();
      const mid = img.sample(at).rgb.toVar(), col = mid.toVar();
      // sharpen: only as much as the neighbours allow, so edges never ring
      const a = img.sample(at.add(vec2(px.x, 0))).rgb, b = img.sample(at.sub(vec2(px.x, 0))).rgb, c = img.sample(at.add(vec2(0, px.y))).rgb, d = img.sample(at.sub(vec2(0, px.y))).rgb, lo = min(min(a, b), min(min(c, d), mid)), hi = max(max(a, b), max(max(c, d), mid));
      col.assign(mid.mul(this.crisp.mul(4).add(1)).sub(a.add(b).add(c).add(d).mul(this.crisp)).clamp(lo, hi));
      if (q.motionBlur) {
        const T: N = this.taa?.boxA ? this.taa : null, cell = T ? ivec2(at.mul(vec2(colour.size()))) : null, near = float(1).toVar(), v0 = (T ? vec2(T.boxA.load(cell).w, T.boxB.load(cell).w) : vel.sample(at).xy).toVar(), lp = vec2(1).div(vec2(colour.size()));
        if (!T) near.assign(depth.sample(at).r); if (!T) for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) { const s = at.add(lp.mul(vec2(x, y))), z = depth.sample(s).r.toVar(); If(z.lessThan(near), () => { near.assign(z); v0.assign(vel.sample(s).xy); }); } // the closest surface decides, so the blur stops at the rider's outline
        const mv = v0.mul(vec2(0.5, -0.5)).mul(this.shutter).mul(float(1).sub(vel.sample(at).z.clamp(0, 1))).toVar() /* warning signs carry a 1 here and stay sharp to read */, len = mv.length().toVar(); mv.mulAssign(min(float(1), float(0.022).div(len.max(1e-6))));
        If(len.greaterThan(0.0012), () => {
          const sum = col.toVar(), w = float(1).toVar(), j = interleavedGradientNoise(screenCoordinate).sub(0.5), n = 7;
          Loop(n, ({ i }: N) => {
            const s = at.add(mv.mul(float(i).add(0.5).add(j).div(n).sub(0.5))), sm = vel.sample(s).toVar(), sv = sm.xy.mul(vec2(0.5, -0.5)).mul(this.shutter).length(), k = smoothstep(0.2, 0.7, sv.div(len)).mul(float(1).sub(sm.z.clamp(0, 1))); // things that hold still in the picture (rider, boat) never bleed into the blur
            sum.addAssign(img.sample(s).rgb.mul(k)); w.addAssign(k);
          });
          col.assign(sum.div(w));
        });
      }
      col.assign(fromWork(col).mul(e)); if (this.bloomNode) col.addAssign(this.bloomNode.getTextureNode().sample(at).rgb);
      if (q.lensDrops) col.mulAssign(float(1).add(drop.z.mul(0.12))); const v = uv().sub(0.5).mul(vec2(this.aspect, 1)), vig = float(1).sub(v.dot(v).mul(0.2)); col.mulAssign(vig);
      col.mulAssign(this.gain); const grey = luminance(col), old = this.tone.greaterThan(0.5).toVar(); // ACES brings its own punch, so it needs less of the lift
      col.assign(mix(vec3(grey), col, this.sat.mul(old.select(float(1), float(0.86)))).max(0)); col.assign(col.div(0.18).max(1e-6).pow(vec3(this.con.mul(old.select(float(1), float(0.82))))).mul(0.18));
      const mapped = vec3(0).toVar(); If(old, () => { mapped.assign((agxToneMapping as N)(col, float(1.25))); }).Else(() => { mapped.assign((filmic as N)(col)); }); mapped.assign(mapped.add(this.lift).clamp(0, 1));
      const noise = fract(interleavedGradientNoise(screenCoordinate).add(G.time.mul(7.13))).sub(0.5).div(255);
      return vec4((sRGBTransferOETF as N)(mapped).add(noise), 1);
    })();
    this.pipeline.needsUpdate = true; this.snap = 12;
  }
  private reel = 1;
  render(ctx: Ctx, sky: Sky, dt: number) {
    const d = sky.dn; this.rays?.update(ctx, sky); if (this.dropNode) this.dropNode.autoUpdate = this.snap > 0 || G.lensWet.value > 0.01;
    const r = ctx.renderer, reel = ctx.reel ? 1 + 1.3 * Math.min(1, Math.max(d.night, 1 - G.sunDir.value.y / 0.3)) : 1; if (reel !== this.reel) { this.reel = reel; this.snap = Math.max(this.snap, 12); } this.key.value = d.key * reel; this.lo.value = d.evMin; this.hi.value = d.evMax * reel; this.gain.value.copy(d.gain); this.lift.value.copy(d.lift); this.sat.value = d.sat; this.con.value = d.con; this.aspect.value = ctx.camera.aspect; this.shutter.value = dt > 0 ? Math.min(1, 0.5 * (1 / 60 / dt)) : 0;
    if (this.bloomNode) this.bloomNode.strength.value = 0.045 + 0.155 * d.night; /* lamps and neon glow at night; a bright day sky must not lay a veil over the rider */ this.meterNow.value = this.meter[this.flip].texture; this.pipeline.render();
    this.rate.value = this.snap > 0 ? 1 : 1 - Math.exp(-dt * (d.fading > 0 ? 30 : 1.6)); if (this.snap > 0) this.snap--;
    this.meterIn.value = this.taa ? this.taa._resolveRenderTarget.texture : this.litNode.renderTarget.texture; this.meterOld.value = this.meter[this.flip].texture; this.flip ^= 1;
    G.lensWet.value = Math.max(0, G.lensWet.value - dt * (0.12 + G.lensWet.value * 0.3));
    r.setRenderTarget(this.meter[this.flip]); this.meterQuad.render(r); r.setRenderTarget(null); G.exposure.value = Math.min(d.evMax, Math.max(d.evMin, 0.8 + 3 * d.night));
  }
  /** After pictures nobody was meant to see: exposure and upscaler start anew. */
  fresh() { this.snap = 12; this.taa?.forget(); }
  /** Size of the inner picture as a share of the screen, with everything that hangs on it. Only textures change, no shader. */
  /** How much is sharpened. */ readonly crisp: N = uniform(0.175);
  setScale(share: number) { if (!this.passNode) return; const s = Math.min(1, share * DENSE.keep); this.passNode.setResolutionScale(s); this.litNode.setResolutionScale(s); if (this.aoNode) this.aoNode.resolutionScale = s * (this.coarse > 0 ? 0.35 : 0.5); this.rays?.setScale(this.coarse > 1 ? s * 0.8 : s); }
  /** On a hot computer: 1 = coarser contact shading, 2 = coarser fog and sun rays too. Counts from the next setScale on. */
  coarse = 0;
}
