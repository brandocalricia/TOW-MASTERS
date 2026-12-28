// Upscaling over time. Keeps three's bookkeeping (jitter, history, reprojection) but resolves the picture its own way: three's
// version falls back to raw low-resolution pixels as soon as something moves, which shows as stair-stepped edges and speckled water.
import { Fn, OnAfterRenderPipeline, exp, float, ivec2, max, min, mix, select, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import TAAUNode from 'three/examples/jsm/tsl/display/TAAUNode.js';
import { G } from './shared.ts';
type N = any;

/** Pictures between the scene and the screen are kept in this form: it is what the upscaler, sharpening and blur need, and it is only worked out once. */
export const toWork = (c: N): N => { // exposed, highlights compressed, then brightness and two colour differences
  const x = c.rgb.max(0).min(400).mul(G.exposure).toVar(), t = x.div(max(x.r, max(x.g, x.b)).add(1)).toVar();
  return vec3(t.r.mul(0.25).add(t.g.mul(0.5)).add(t.b.mul(0.25)), t.r.mul(0.5).sub(t.b.mul(0.5)), t.g.mul(0.5).sub(t.r.mul(0.25)).sub(t.b.mul(0.25)));
};
export const fromWork = (y: N): N => { const a = y.x.sub(y.z), t = vec3(a.add(y.y), y.x.add(y.z), a.sub(y.y)).max(0).toVar(); return t.div(float(1).sub(max(t.r, max(t.g, t.b))).max(0.0025)).div(G.exposure); };

export class SteadyUpscaler extends (TAAUNode as N) {
  static get type() { return 'SteadyUpscaler'; }
  setup(builder: N) {
    const out = super.setup(builder); void OnAfterRenderPipeline;
    const colour: N = this.beautyNode, depthN: N = this.depthNode, velN: N = this.velocityNode, hist: N = this._historyTextureNode;
    this._resolveMaterial.fragmentNode = Fn(() => {
      const at = uv(), size = vec2(colour.size()).toVar(), last = ivec2(colour.size()).sub(1), outSize = vec2(hist.size()).toVar(), scale: N = outSize.div(size).toVar();
      const p = at.mul(size).toVar(), nearF: N = p.sub(vec2(0.5).add(this._jitterOffset)).round().toVar(), near: N = ivec2(nearF).toVar();
      // one walk over the 3x3 low-resolution neighbours: colour spread, smooth estimate, closest surface
      const sum = vec3(0).toVar(), sum2 = vec3(0).toVar(), lo = vec3(9).toVar(), hi = vec3(-9).toVar(), soft = vec3(0).toVar(), softW = float(0).toVar(), tight = vec3(0).toVar(), tightW = float(0).toVar(), best = float(9).toVar(), bestAt = ivec2(near).toVar(), cover = float(0).toVar();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const tap: N = (near as N).add(ivec2(x, y)).clamp(ivec2(0), last).toVar(), c = colour.load(tap).rgb.toVar(), d = p.sub(nearF.add(vec2(x + 0.5, y + 0.5)).add(this._jitterOffset)), r2 = d.dot(d).toVar(), o = d.mul(scale), wide = exp(r2.mul(-1.9)), small = exp(o.dot(o).mul(-1.3)).toVar();
        sum.addAssign(c); sum2.addAssign(c.mul(c)); lo.assign(min(lo, c)); hi.assign(max(hi, c)); soft.addAssign(c.mul(wide)); softW.addAssign(wide); tight.addAssign(c.mul(small)); tightW.addAssign(small); cover.assign(max(cover, small));
        if (x === 0 || y === 0 ? x === y : true) { const z = depthN.load(tap).r.toVar(); bestAt.assign((select as N)(z.lessThan(best), tap, bestAt)); best.assign(min(best, z)); }
      }
      soft.divAssign(softW); tight.assign(mix(soft, tight.div(tightW.max(1e-4)), smoothstep(0.05, 0.4, tightW)));
      const mv = velN.load(bestAt).xy.mul(vec2(0.5, -0.5)).toVar(), from = at.sub(mv).toVar(), inside = from.greaterThan(0).all().and(from.lessThan(1).all());
      // history with a sharp five-tap filter, so moving things do not melt
      const hp = from.mul(outSize).toVar(), c1 = hp.sub(0.5).floor().add(0.5).toVar(), f = hp.sub(c1).toVar(), f2 = f.mul(f), f3 = f2.mul(f), w0 = f2.sub(f3.add(f).mul(0.5)), w1 = f3.mul(1.5).sub(f2.mul(2.5)).add(1), w3 = f3.sub(f2).mul(0.5), w2 = float(1).sub(w0).sub(w1).sub(w3), w12 = w1.add(w2).toVar();
      const u0 = c1.sub(1).div(outSize), u3 = c1.add(2).div(outSize), u12 = c1.add(w2.div(w12)).div(outSize), H = (u: N): N => hist.sample(u).level(0).rgb;
      const a = w12.x.mul(w0.y).toVar(), b = w0.x.mul(w12.y).toVar(), m = w12.x.mul(w12.y).toVar(), c = w3.x.mul(w12.y).toVar(), d = w12.x.mul(w3.y).toVar(), centre = H(u12).toVar();
      const old = H(vec2(u12.x, u0.y)).mul(a).add(H(vec2(u0.x, u12.y)).mul(b)).add(centre.mul(m)).add(H(vec2(u3.x, u12.y)).mul(c)).add(H(vec2(u12.x, u3.y)).mul(d)).div(a.add(b).add(m).add(c).add(d)).toVar();
      const h = (select as N)(old.r.greaterThanEqual(0), old, centre).toVar(); // also catches broken numbers
      // keep the past only as far as the present neighbourhood allows
      const mean = sum.div(9).toVar(), dev = sum2.div(9).sub(mean.mul(mean)).max(0).sqrt().toVar(), px = mv.mul(outSize).length().toVar(), g = mix(float(1.5), float(1.05), px.div(24).clamp(0, 1));
      const bmin = max(mean.sub(dev.mul(g)), lo).toVar(), bmax = min(mean.add(dev.mul(g)), hi).toVar(), mid = bmin.add(bmax).mul(0.5), half = bmax.sub(bmin).mul(0.5).add(1e-4), off = h.sub(mid).toVar(), q = off.abs().div(half), over = max(q.x, max(q.y, q.z)).toVar();
      const kept = mid.add(off.div(max(over, 1))).toVar();
      // where the past was wrong, lean on the smooth estimate instead of single pixels
      const wrong = smoothstep(1.2, 4, over).toVar(), rate = cover.mul(0.12).add(0.012).toVar(); rate.assign(mix(rate, float(0.3), wrong.mul(0.6)));
      const slip = smoothstep(0.7, 4, velN.load(near).xy.mul(vec2(0.5, -0.5)).sub(mv).mul(outSize).length()).toVar(); // just outside the outline of something that moves differently: its past belongs to the other surface
      rate.assign(max(rate, slip.mul(0.32))); const fresh = mix(tight, soft, max(wrong, slip));
      const res = (select as N)(inside, mix(kept, fresh, rate), soft);
      return vec4(res, 1);
    })();
    return out;
  }
}
