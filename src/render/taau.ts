// Upscaling over time. Keeps three's bookkeeping (jitter, history, reprojection) but resolves the picture its own way: three's
// version falls back to raw low-resolution pixels as soon as something moves, which shows as stair-stepped edges and speckled water.
import * as THREE from 'three/webgpu';
import { Fn, OnAfterRenderPipeline, exp, float, ivec2, max, min, mix, mrt, property, select, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import TAAUNode from 'three/examples/jsm/tsl/display/TAAUNode.js';
import { G } from './shared.ts';
type N = any;

/** Pictures between the scene and the screen are kept in this form: it is what the upscaler, sharpening and blur need, and it is only worked out once. */
export const toWork = (c: N): N => { // exposed, highlights compressed, then brightness and two colour differences
  const x = c.rgb.max(0).min(400).mul(G.exposure).toVar(), t = x.div(max(x.r, max(x.g, x.b)).add(1)).toVar();
  return vec3(t.r.mul(0.25).add(t.g.mul(0.5)).add(t.b.mul(0.25)), t.r.mul(0.5).sub(t.b.mul(0.5)), t.g.mul(0.5).sub(t.r.mul(0.25)).sub(t.b.mul(0.25)));
};
export const fromWork = (y: N): N => { const a = y.x.sub(y.z), t = vec3(a.add(y.y), y.x.add(y.z), a.sub(y.y)).max(0).toVar(); return t.div(float(1).sub(max(t.r, max(t.g, t.b))).max(0.0025)).div(G.exposure); };

/** The walk over the 3x3 neighbours happens once per rendered pixel, in a small picture of its own: how far the past may stray (a: low end, b: high end) and, in both alphas, the motion of the closest surface. */
const boxQuad = new THREE.QuadMesh(undefined as N); boxQuad.name = 'Upscaler limits';

export class SteadyUpscaler extends (TAAUNode as N) {
  static get type() { return 'SteadyUpscaler'; }
  private box = new THREE.RenderTarget(1, 1, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); private boxMaterial = new THREE.NodeMaterial();
  /** xyz: limits, w: motion of the closest surface near this rendered pixel (x in a, y in b). Read with load(). */
  boxA: N; boxB: N;
  constructor(colour: N, depth: N, vel: N, camera: THREE.Camera) {
    super(colour, depth, vel, camera); this.box.textures[0].name = 'a'; this.box.textures[1].name = 'b'; this.boxA = texture(this.box.textures[0]); this.boxB = texture(this.box.textures[1]);
    const R = this._reprojection as N; R.needsHistoryReset = () => false; R.update = () => {}; // three keeps a copy of the last depth for a test this version does not make
    const out = uniform(new THREE.Vector2()) as N; this.outSize = out; const m = this.boxMaterial; m.name = 'Upscaler limits'; m.depthTest = m.depthWrite = false;
    const hold = property('vec4', 'boxHigh');
    m.fragmentNode = mrt({ a: Fn(() => {
      const near = ivec2(uv().mul(vec2(colour.size()))).toVar(), last = ivec2(colour.size()).sub(1), sum = vec3(0).toVar(), sum2 = vec3(0).toVar(), lo = vec3(9).toVar(), hi = vec3(-9).toVar(), best = float(9).toVar(), bestAt = ivec2(near).toVar();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const tap: N = (near as N).add(ivec2(x, y)).clamp(ivec2(0), last).toVar(), c = colour.load(tap).rgb.toVar(); sum.addAssign(c); sum2.addAssign(c.mul(c)); lo.assign(min(lo, c)); hi.assign(max(hi, c));
        if (x === 0 || y === 0 ? x === y : true) { const z = depth.load(tap).r.toVar(); bestAt.assign((select as N)(z.lessThan(best), tap, bestAt)); best.assign(min(best, z)); }
      }
      const v = vel.load(bestAt).xy.toVar(), px = v.mul(0.5).mul(out).length(), g = mix(float(1.5), float(1.05), px.div(24).clamp(0, 1)), mean = sum.div(9).toVar(), dev = sum2.div(9).sub(mean.mul(mean)).max(0).sqrt().mul(g).toVar();
      hold.assign(vec4(min(mean.add(dev), hi), v.y)); return vec4(max(mean.sub(dev), lo), v.x);
    })(), b: hold }) as N;
  }
  updateBefore(frame: N) {
    const r = frame.renderer, t = this.beautyNode.value, old = r.getRenderTarget(), m = r.getMRT(); this.box.setSize(t.image?.width ?? t.width, t.image?.height ?? t.height); r.getDrawingBufferSize(this.outSize.value);
    r.setMRT(null); r.setRenderTarget(this.box); boxQuad.material = this.boxMaterial; boxQuad.render(r); r.setRenderTarget(old); r.setMRT(m); super.updateBefore(frame);
  }
  /** The next picture starts from itself instead of from what was drawn before (three seeds the past anew when its size does not fit). */
  forget() { this._historyRenderTarget.setSize(1, 1); }
  dispose() { this.box.dispose(); this.boxMaterial.dispose(); super.dispose(); }
  setup(builder: N) {
    const out = super.setup(builder); void OnAfterRenderPipeline;
    const colour: N = this.beautyNode, velN: N = this.velocityNode, hist: N = this._historyTextureNode;
    this._resolveMaterial.fragmentNode = Fn(() => {
      const at = uv(), size = vec2(colour.size()).toVar(), last = ivec2(colour.size()).sub(1), outSize = vec2(hist.size()).toVar(), scale: N = outSize.div(size).toVar();
      const p = at.mul(size).toVar(), nearF: N = p.sub(vec2(0.5).add(this._jitterOffset)).round().toVar(), near: N = ivec2(nearF).toVar(), side: N = p.sub(nearF.add(0.5).add(this._jitterOffset)).toVar(), turn = vec2(side.x.lessThan(0).select(-1, 1), side.y.lessThan(0).select(-1, 1)).toVar();
      // the four rendered pixels around this one; weights reach zero before a pixel leaves the set, so nothing jumps
      // At full resolution a wide reach only blurs: there each pixel has its own sample, so the reach shrinks to about one pixel.
      const reach = mix(float(-1.7), float(-0.8), smoothstep(1.02, 1.5, scale.x)).toVar(), soft = vec3(0).toVar(), softW = float(0).toVar(), tight = vec3(0).toVar(), tightW = float(0).toVar(), cover = float(0).toVar();
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const step: N = turn.mul(vec2(x, y)), tap: N = near.add(ivec2(step)).clamp(ivec2(0), last), c = colour.load(tap).rgb.toVar(), d: N = side.sub(step).toVar(), e: N = vec2(1).sub(d.mul(d)).max(0).toVar(), wide = e.x.mul(e.y).toVar(), o = d.mul(scale), small = exp(o.dot(o).mul(reach)).mul(wide).toVar(); wide.mulAssign(wide);
        soft.addAssign(c.mul(wide)); softW.addAssign(wide); tight.addAssign(c.mul(small)); tightW.addAssign(small); cover.assign(max(cover, small));
      }
      soft.divAssign(softW.max(1e-4)); tight.assign(mix(soft, tight.div(tightW.max(1e-4)), smoothstep(0.05, 0.4, tightW)));
      const A = this.boxA.load(near.clamp(ivec2(0), last)).toVar(), B = this.boxB.load(near.clamp(ivec2(0), last)).toVar(), mv = vec2(A.w, B.w).mul(vec2(0.5, -0.5)).toVar(), from = at.sub(mv).toVar(), inside = from.greaterThan(0).all().and(from.lessThan(1).all());
      // history with a sharp five-tap filter, so moving things do not melt
      const hp = from.mul(outSize).toVar(), c1 = hp.sub(0.5).floor().add(0.5).toVar(), f = hp.sub(c1).toVar(), f2 = f.mul(f), f3 = f2.mul(f), w0 = f2.sub(f3.add(f).mul(0.5)), w1 = f3.mul(1.5).sub(f2.mul(2.5)).add(1), w3 = f3.sub(f2).mul(0.5), w2 = float(1).sub(w0).sub(w1).sub(w3), w12 = w1.add(w2).toVar();
      const u0 = c1.sub(1).div(outSize), u3 = c1.add(2).div(outSize), u12 = c1.add(w2.div(w12)).div(outSize), H = (u: N): N => hist.sample(u).level(0).rgb;
      const a = w12.x.mul(w0.y).toVar(), b = w0.x.mul(w12.y).toVar(), m = w12.x.mul(w12.y).toVar(), c = w3.x.mul(w12.y).toVar(), d = w12.x.mul(w3.y).toVar(), centre = H(u12).toVar();
      const old = H(vec2(u12.x, u0.y)).mul(a).add(H(vec2(u0.x, u12.y)).mul(b)).add(centre.mul(m)).add(H(vec2(u3.x, u12.y)).mul(c)).add(H(vec2(u12.x, u3.y)).mul(d)).div(a.add(b).add(m).add(c).add(d)).toVar();
      const h = (select as N)(old.r.greaterThanEqual(0), old, centre).toVar(); // also catches broken numbers
      // keep the past only as far as the present neighbourhood allows
      const bmin = A.xyz, bmax = B.xyz, mid = bmin.add(bmax).mul(0.5), half = bmax.sub(bmin).mul(0.5).add(1e-4), off = h.sub(mid).toVar(), q = off.abs().div(half), over = max(q.x, max(q.y, q.z)).toVar();
      const kept = mid.add(off.div(max(over, 1))).toVar();
      // where the past was wrong, lean on the smooth estimate instead of single pixels
      const wrong = smoothstep(1.2, 4, over).toVar(), rate = cover.mul(0.12).add(0.012).toVar(); rate.assign(mix(rate, float(0.3), wrong.mul(0.6)));
      const slip = smoothstep(0.7, 4, velN.load(near.clamp(ivec2(0), last)).xy.mul(vec2(0.5, -0.5)).sub(mv).mul(outSize).length()).toVar(); // just outside the outline of something that moves differently: its past belongs to the other surface
      rate.assign(max(rate, slip.mul(0.32))); const fresh = mix(tight, mix(soft, mid, 0.6), max(wrong, slip)); // the middle of the neighbourhood smooths edges that have no usable past, such as mirror images on moving water
      const res = (select as N)(inside, mix(kept, fresh, rate), soft);
      return vec4(res, 1);
    })();
    return out;
  }
}
