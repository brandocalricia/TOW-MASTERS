// God rays. Light is followed through the real shadow map (trees, towers, canyon walls, arches) so shafts stand still in the world, work with the light outside the picture and never pop. A second
// march goes from each view direction to the light across the cloud dome and the picture's outlines: rays past clouds and far ridges.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, exp, float, fract, getViewPosition, luminance, mix, normalize, pow, rtt, screenCoordinate, smoothstep, texture, texture3D, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Ctx } from './types.ts';
import { G, skyIrradiance } from './shared.ts';
import type { Sky } from './sky.ts';
type N = any;
/** size of the shafts' own picture against the inner picture */ const SMALL = 0.25;

/** 0 to 3 in the order that spreads best over a square of 2x2 */ const four = (c: N): N => c.x.mul(2).add(c.y.mul(3)).mod(4);
const blank = new THREE.DepthTexture(4, 4); blank.compareFunction = THREE.LessEqualCompare; blank.minFilter = blank.magFilter = THREE.LinearFilter;
export class GodRays {
  node: N; private raw: N = null; private map: N = texture(blank); private toMap: N = uniform(new THREE.Matrix4()); private has = uniform(0); private cam: N = uniform(new THREE.Vector3()); private world: N; private toScreen: N = uniform(new THREE.Matrix4()); private light: N = uniform(new THREE.Color()); private sky: Sky; private roll = uniform(0); private depth: N;

  private bank: N = uniform(new THREE.Vector4()); private bankTint: N = uniform(new THREE.Vector3(1, 1, 1)); private lamp: N = uniform(new THREE.Vector3()); private fog: boolean;

  /** shafts: light between clouds, trees and walls. fog: drifting banks low over the water. Both share one march. */
  constructor(ctx: Ctx, sky: Sky, depth: N, scale: number, shafts = true, fog = true) {
    this.fog = fog;
    this.sky = sky;
    const inv: N = uniform(ctx.camera.projectionMatrixInverse); this.world = uniform(ctx.camera.matrixWorld); this.depth = depth;
    this.node = (rtt as N)(Fn(() => {
      const at = uv(), z = depth.sample(at).level(0).r.toVar(), vp = getViewPosition(at, z, inv).toVar(), dist = vp.length().toVar(), dir = normalize(this.world.mul(vec4(vp.div(dist), 0)).xyz).toVar(), open = z.greaterThanEqual(0.999999) as N, out = float(0).toVar();
      const L = G.sunDir as N, c = dir.dot(L), hg = (g: number) => float((1 - g * g) / (4 * Math.PI)).div(float(1 + g * g).sub(c.mul(2 * g)).pow(1.5)), phase = hg(0.7).add(hg(0.2).mul(0.35)).toVar(), cell = screenCoordinate.floor().mod(2) as N, j = fract(four(cell).mul(4).add(four(screenCoordinate.floor().div(2).floor().mod(2))).div(16).add(this.roll)).toVar();
      const air = (h: N): N => G.fogDensity.mul(exp(h.max(0).div(G.fogHeight).negate())).mul(1.5).add(2.6e-5);
      // near: things that throw shadows
      const n = 12, end = dist.min(fog ? 420 : 260).toVar(), prevN = float(0).toVar(), sum = float(0).toVar(), lit = float(0).toVar(), tau = float(0).toVar();
      // drifting banks: billows some 70 m across, thinner upward, pushed along by the wind
      const bank = (p: N): N => { const q = p.sub(vec3((G.drift as N).x, 0, (G.drift as N).y).mul(1.6)), k = (texture3D as N)(sky.clouds.noise, vec3(q.x.div(290), q.y.div(110).add(G.time.mul(0.004)), q.z.div(290)), 0).rg.toVar(); return smoothstep(0.28, 0.85, k.r.mul(0.75).add(k.g.mul(0.35))).mul(2.1).add(0.12).mul(exp(p.y.max(0).div(this.bank.y).negate())).mul(this.bank.x); };
      {
        Loop(n, ({ i }: N) => {
          const f1 = float(i).add(1).div(n), t = end.mul(f1.mul(f1).mul(0.7).add(f1.mul(0.3))).toVar(), w = t.sub(prevN).toVar(), p = this.cam.add(dir.mul(prevN.add(w.mul(j)))).toVar(), s = this.toMap.mul(vec4(p, 1)).xyz.toVar(), q = vec2(s.x, s.y.oneMinus()), inside = this.has.greaterThan(0.5).and(s.x.sub(0.5).abs().max(s.y.sub(0.5).abs()).lessThan(0.495).and(s.z.lessThan(1))), clear = float(1).toVar();
          If(inside, () => { clear.assign(this.map.sample(q).level(0).compare(s.z).r); });
          if (fog) { const d = bank(p).mul(w).toVar(); lit.addAssign(d.mul(clear.mul(0.25).add(0.75)).mul(exp(tau.add(d.mul(0.5)).negate()))); tau.addAssign(d); }
          sum.addAssign(clear.sub(0.9).mul(air(p.y)).mul(w).mul(smoothstep(260, 110, t))); prevN.assign(t); // the haze already holds the average light, so shaded air takes some away
        });
        if (shafts) out.addAssign(sum.mul(5));
      }
      out.assign(out.mul(phase)); out.divAssign(out.abs().mul(7).add(1)); // near shadows shape the air, they never black it out
      if (fog) out.assign(out.max(0).add(out.min(0).mul(0.35).mul(exp(tau.mul(-8))))); // in thick haze the shade must not also eat the glow of the banks: that left dark holes over the quays
      if (fog) out.addAssign(lit.mul(phase.min(0.32).mul(0.9).add(0.035))); // sunlight caught by the banks, with the shadows of trees and walls cut into it. Light scattered around a corner keeps those from being holes in the haze
      if (!shafts) return vec4(out, dist.min(20000), 0, exp(tau.negate()));
      // far: walk from here to the light across the sky. Real clouds and, where they are in the picture, real outlines block it.
      const k = 10, way = vec3(L).sub(dir).toVar(), sum2 = float(0).toVar(), wsum = float(0).toVar();
      Loop(k, ({ i }: N) => {
        const g = float(i).add(j).div(k), d = normalize(dir.add(way.mul(g.mul(0.97)))).toVar(), up = normalize(vec3(d.x, d.y.max(0.012), d.z)), gap = this.sky.clouds.dome(up).a.oneMinus().max(0).pow(0.5); // thin cloud lets some light through
        const h = this.toScreen.mul(vec4(d, 0)).toVar(), s = vec2(h.x.div(h.w).mul(0.5).add(0.5), h.y.div(h.w).mul(-0.5).add(0.5)).toVar(), inner = smoothstep(0.5, 0.42, s.x.sub(0.5).abs().max(s.y.sub(0.5).abs())).mul(h.w.greaterThan(0.01).select(1, 0));
        const block = depth.sample(s.clamp(0.001, 0.999)).level(0).r.lessThan(0.999999).select(inner, float(0)), wt = g.mul(g).mul(0.9).add(0.1); // what stands close to the light decides, that is what makes the fan
        sum2.addAssign(gap.mul(block.oneMinus()).mul(wt)); wsum.addAssign(wt);
      });
      const seen = sum2.div(wsum).toVar(), mean = (varying as N)(this.usual()), wide = exp(c.clamp(-1, 1).acos().mul(-1.7));
      const rel = seen.sub(mean).div(mean.add(0.22)).toVar(), fan: N = rel.mul(1.15).div(rel.abs().mul(0.8).add(1)).mul(wide).mul(0.4).mul(float(1).sub((G.night as N).mul(0.8))).toVar(); // soft limit: one gap in a closed sky must not become a searchlight
      return vec4(out, dist.min(20000), fan, exp(tau.negate()));
    })(), null, null, { resolutionScale: scale * SMALL, type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter });
    // Every 4x4 pixels hold all 16 starts of the march once: their plain average is one march in 16 times finer steps, without any pattern. Kept apart at outlines.
    const raw = (this.raw = this.node); this.node = (rtt as N)(Fn(() => {
      const at = uv(), px = vec2(1).div(vec2(raw.size())).toVar(), mid = raw.sample(at).level(0).g.toVar(), sum = vec4(0).toVar(), w = float(0).toVar();
      for (const [x, y] of [[-0.5, -0.5], [1.5, -0.5], [-0.5, 1.5], [1.5, 1.5]] as const) { const s = raw.sample(at.add(px.mul(vec2(x, y)))).level(0).toVar(), k: N = float(1).div(s.g.sub(mid).abs().div(mid.max(1)).mul(14).add(0.06)).toVar(); sum.addAssign(s.mul(k)); w.addAssign(k); }
      const o = sum.div(w).toVar(); return vec4(o.r, mid, o.b, o.a);
    })(), null, null, { resolutionScale: scale * SMALL, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  }
  /** How open the sky around the light is on average, so shafts brighten and darken about evenly in any weather. */
  private usual(): N {
    const L = vec3(G.sunDir as N), a = normalize(vec3(0, 1, 0).cross(L)), b = L.cross(a); let s: N = float(0);
    for (let i = 0; i < 8; i++) { const r = i & 1 ? 0.12 : 0.3, t = i * 0.7854, d = normalize(L.add(a.mul(Math.cos(t) * r)).add(b.mul(Math.sin(t) * r))); s = s.add(this.sky.clouds.dome(vec3(d.x, d.y.abs().max(0.02), d.z)).a.oneMinus().max(0).pow(0.5)); }
    return s.div(8).mul(0.92); // the same for the whole picture, so it is worked out at the corners only
  }
  /** Puts the shafts over a picture colour. The small picture is blended by distance, so shafts keep the outlines in front of them. */
  over(col: N, p: N, dist: N): N {
    const px = vec2(1).div(vec2(this.node.size())).toVar(), sum = vec3(0).toVar(), w = float(0).toVar();
    // Where the four small pixels around lie equally far away, one soft read gives the same as four. Only outlines need the careful way.
    const g: N = this.node.gather(1).sample(p).toVar(), lowest = g.x.min(g.y).min(g.z.min(g.w)), highest = g.x.max(g.y).max(g.z.max(g.w)), flat = highest.sub(lowest).lessThan(dist.max(1).mul(0.05)).and(g.x.sub(dist).abs().lessThan(dist.max(1).mul(0.08))).toVar();
    If(flat, () => { const s = this.node.sample(p).level(0).toVar(); sum.assign(vec3(s.r, s.b, s.a)); w.assign(1); }).Else(() => { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { // four soft reads half a pixel out: every small pixel around counts evenly wherever this one lies between them
      const s = this.node.sample(p.add(px.mul(vec2(x, y).mul(0.5)))).level(0).toVar(), k: N = float(1).div(s.g.sub(dist).abs().div(dist.max(1)).mul(14).add(0.06)).toVar();
      sum.addAssign(vec3(s.r, s.b, s.a).mul(k)); w.addAssign(k);
    } });
    sum.divAssign(w); const broad = this.node.sample(p).level(4.4).b, dev = sum.y.sub(broad).toVar(), fan = dev.div(dev.abs().mul(6).add(1)).mul(2).mul(dist.greaterThan(8000).select(float(1), float(1).sub(exp(dist.mul(G.fogDensity.mul(3).add(0.0011)).negate())))); // only air can glow: nothing on the rider, a little on the trees, all of it on the sky
    // the wide glow is already in the sky: keep the shafts, drop the wash
    const add = vec3(this.light).mul(G.fogTint).mul(sum.x.add(fan)).mul(G.rays).toVar(), up = add.max(0).toVar(), top = luminance(up).mul(G.exposure);
    const less = luminance(add.min(0).negate()).div(luminance(col).add(0.02).mul(1.3)).toVar(); // shaded air only gets darker, it keeps its colour
    const pale = this.fog ? (skyIrradiance as N)(vec3(0, 1, 0)).mul(0.85).add(vec3(this.lamp)).mul(vec3(this.bankTint)) : vec3(0), thin = this.fog ? sum.z.max(0.3) : float(1); // never thicker than this: what is coming stays in sight
    return mix(pale, col, thin).mul(float(1).div(less.add(1)).max(0.62)).add(up.div(top.mul(1.3).add(1))); // soft ceiling and floor: shafts never bury a hazard
  }
  setScale(s: number) { this.node.setResolutionScale(s * SMALL); this.raw?.setResolutionScale(s * SMALL); }
  update(ctx: Ctx, sky: Sky) {
    const cam = ctx.camera, ring = sky.shadow.rings[2], sh = ring?.light.shadow, tex = (sh?.map as N)?.depthTexture; this.roll.value = (this.roll.value + 0.61803) % 1; this.cam.value.copy(cam.position); this.light.value.copy(G.sunColor.value).multiplyScalar(1 / Math.max(0.3, sky.dn.w.sun)); // shafts are the light that does get through
    this.has.value = tex ? 1 : 0; if (tex) { this.map.value = tex; this.toMap.value.copy(sh!.matrix); }
    const d = sky.dn, t = d.def.bankTint, l = d.def.lamp; this.bank.value.set(d.bank, d.bankH, 0, 0); this.bankTint.value.set(t[0], t[1], t[2]); this.lamp.value.set(l[0], l[1], l[2]).multiplyScalar(d.night);
    this.toScreen.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  dispose() { this.node.dispose(); this.raw?.dispose(); void this.depth; }
}
