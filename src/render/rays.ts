// God rays. Light is followed through the real shadow map (trees, towers, canyon walls, arches) so shafts stand still in the world, work with the light outside the picture and never pop. A second
// march goes from each view direction to the light across the cloud dome and the picture's outlines: rays past clouds and far ridges.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, exp, float, fract, getViewPosition, interleavedGradientNoise, luminance, mix, normalize, pow, rtt, screenCoordinate, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { Ctx } from './types.ts';
import { G } from './shared.ts';
import type { Sky } from './sky.ts';
type N = any;

const blank = new THREE.DepthTexture(4, 4); blank.compareFunction = THREE.LessEqualCompare; blank.minFilter = blank.magFilter = THREE.LinearFilter;
export class GodRays {
  node: N; private map: N = texture(blank); private toMap: N = uniform(new THREE.Matrix4()); private has = uniform(0); private cam: N = uniform(new THREE.Vector3()); private world: N; private toScreen: N = uniform(new THREE.Matrix4()); private light: N = uniform(new THREE.Color()); private sky: Sky; private roll = uniform(0); private depth: N;

  constructor(ctx: Ctx, sky: Sky, depth: N, scale: number) {
    this.sky = sky;
    const inv: N = uniform(ctx.camera.projectionMatrixInverse); this.world = uniform(ctx.camera.matrixWorld); this.depth = depth;
    this.node = (rtt as N)(Fn(() => {
      const at = uv(), z = depth.sample(at).level(0).r.toVar(), vp = getViewPosition(at, z, inv).toVar(), dist = vp.length().toVar(), dir = normalize(this.world.mul(vec4(vp.div(dist), 0)).xyz).toVar(), open = z.greaterThanEqual(0.999999) as N, out = float(0).toVar();
      const L = G.sunDir as N, c = dir.dot(L), hg = (g: number) => float((1 - g * g) / (4 * Math.PI)).div(float(1 + g * g).sub(c.mul(2 * g)).pow(1.5)), phase = hg(0.7).add(hg(0.2).mul(0.35)).toVar(), j = fract(interleavedGradientNoise(screenCoordinate).add(this.roll)).toVar();
      const air = (h: N): N => G.fogDensity.mul(exp(h.max(0).div(G.fogHeight).negate())).mul(1.5).add(2.6e-5);
      // near: things that throw shadows
      const n = 14, end = dist.min(260).toVar(), prevN = float(0).toVar(), sum = float(0).toVar();
      If(this.has.greaterThan(0.5), () => {
        Loop(n, ({ i }: N) => {
          const f1 = float(i).add(1).div(n), t = end.mul(f1.mul(f1).mul(0.7).add(f1.mul(0.3))).toVar(), w = t.sub(prevN).toVar(), p = this.cam.add(dir.mul(prevN.add(w.mul(j)))).toVar(), s = this.toMap.mul(vec4(p, 1)).xyz.toVar(), q = vec2(s.x, s.y.oneMinus()), inside = s.x.sub(0.5).abs().max(s.y.sub(0.5).abs()).lessThan(0.495).and(s.z.lessThan(1));
          sum.addAssign(inside.select(this.map.sample(q).compare(s.z).r, float(1)).sub(0.9).mul(air(p.y)).mul(w).mul(smoothstep(260, 110, t))); prevN.assign(t); // the haze already holds the average light, so shaded air takes some away
        });
        out.addAssign(sum.mul(5));
      });
      out.assign(out.mul(phase)); out.divAssign(out.abs().mul(7).add(1)); // near shadows shape the air, they never black it out
      // far: walk from here to the light across the sky. Real clouds and, where they are in the picture, real outlines block it.
      const k = 14, way = vec3(L).sub(dir).toVar(), sum2 = float(0).toVar(), wsum = float(0).toVar();
      Loop(k, ({ i }: N) => {
        const g = float(i).add(j).div(k), d = normalize(dir.add(way.mul(g.mul(0.97)))).toVar(), up = normalize(vec3(d.x, d.y.max(0.012), d.z)), gap = this.sky.clouds.dome(up).a.oneMinus().max(0).pow(0.5); // thin cloud lets some light through
        const h = this.toScreen.mul(vec4(d, 0)).toVar(), s = vec2(h.x.div(h.w).mul(0.5).add(0.5), h.y.div(h.w).mul(-0.5).add(0.5)).toVar(), inner = smoothstep(0.5, 0.42, s.x.sub(0.5).abs().max(s.y.sub(0.5).abs())).mul(h.w.greaterThan(0.01).select(1, 0));
        const block = depth.sample(s.clamp(0.001, 0.999)).level(0).r.lessThan(0.999999).select(inner, float(0)), wt = g.mul(g).mul(0.9).add(0.1); // what stands close to the light decides, that is what makes the fan
        sum2.addAssign(gap.mul(block.oneMinus()).mul(wt)); wsum.addAssign(wt);
      });
      const seen = sum2.div(wsum).toVar(), mean = this.usual(), wide = exp(c.clamp(-1, 1).acos().mul(-1.7));
      const rel = seen.sub(mean).div(mean.add(0.22)).toVar(), fan: N = rel.mul(1.15).div(rel.abs().mul(0.8).add(1)).mul(wide).mul(0.4).toVar(); // soft limit: one gap in a closed sky must not become a searchlight
      return vec4(out, dist.min(20000), fan, 1);
    })(), null, null, { resolutionScale: scale * 0.3, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }
  /** How open the sky around the light is on average, so shafts brighten and darken about evenly in any weather. */
  private usual(): N {
    const L = vec3(G.sunDir as N), a = normalize(vec3(0, 1, 0).cross(L)), b = L.cross(a); let s: N = float(0);
    for (let i = 0; i < 8; i++) { const r = i & 1 ? 0.12 : 0.3, t = i * 0.7854, d = normalize(L.add(a.mul(Math.cos(t) * r)).add(b.mul(Math.sin(t) * r))); s = s.add(this.sky.clouds.dome(vec3(d.x, d.y.abs().max(0.02), d.z)).a.oneMinus().max(0).pow(0.5)); }
    return s.div(8).mul(0.92).toVar();
  }
  /** Puts the shafts over a picture colour. The small picture is blended by distance, so shafts keep the outlines in front of them. */
  over(col: N, p: N, dist: N): N {
    const px = vec2(1).div(vec2(this.node.size())).toVar(), sum = vec2(0).toVar(), w = float(0).toVar();
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { // four soft reads cover 4x4 small pixels, which cancels the march's dither
      const s = this.node.sample(p.add(px.mul(vec2(x, y)))).level(0).toVar(), k: N = float(1).div(s.g.sub(dist).abs().div(dist.max(1)).mul(14).add(0.06)).toVar();
      sum.addAssign(vec2(s.r, s.b).mul(k)); w.addAssign(k);
    }
    sum.divAssign(w); const broad = this.node.sample(p).level(4.8).b, fan = sum.y.sub(broad.mul(0.85)).mul(3.6).mul(dist.greaterThan(8000).select(float(1), float(1).sub(exp(dist.mul(G.fogDensity.mul(3).add(0.0011)).negate())))); // only air can glow: nothing on the rider, a little on the trees, all of it on the sky
    // the wide glow is already in the sky: keep the shafts, drop the wash
    const add = vec3(this.light).mul(G.fogTint).mul(sum.x.add(fan)).mul(G.rays).toVar(), up = add.max(0).toVar(), top = luminance(up).mul(G.exposure);
    const less = luminance(add.min(0).negate()).div(luminance(col).add(0.02).mul(1.3)).toVar(); // shaded air only gets darker, it keeps its colour
    return col.mul(float(1).div(less.add(1)).max(0.62)).add(up.div(top.mul(1.3).add(1))); // soft ceiling and floor: shafts never bury a hazard
  }
  update(ctx: Ctx, sky: Sky) {
    const cam = ctx.camera, ring = sky.shadow.rings[2], sh = ring?.light.shadow, tex = (sh?.map as N)?.depthTexture; this.roll.value = (this.roll.value + 0.61803) % 1; this.cam.value.copy(cam.position); this.light.value.copy(G.sunColor.value).multiplyScalar(1 / Math.max(0.3, sky.dn.w.sun)); // shafts are the light that does get through
    this.has.value = tex ? 1 : 0; if (tex) { this.map.value = tex; this.toMap.value.copy(sh!.matrix); }
    this.toScreen.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  dispose() { this.node.dispose(); void this.depth; }
}
