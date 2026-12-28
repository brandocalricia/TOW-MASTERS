// Night sky: stars, Milky Way, northern lights, moon face, and the rainbow of a sun shower.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, acos, atan, attribute, cos, exp, float, fract, interleavedGradientNoise, mix, modelViewProjection, mrt, normalize, positionLocal, pow, screenCoordinate, sin, smoothstep, sqrt, texture, texture3D, uniform, uv, vec2, vec3, vec4, varying } from 'three/tsl';
import { mulberry32 } from '../core/rng.ts';
import { G } from './shared.ts';
import { warm } from './warm.ts';
import type { DayNight } from './daynight.ts';
import { fsq } from './sky.ts';
type N = any;

const POLE = new THREE.Vector3(0.42, 0.56, 0.71).normalize(), CORE = new THREE.Vector3(0.79, -0.6, 0).normalize(); // axis of the Milky Way and its bright middle, in star space
const AW = 640, AH = 224;
export class NightSky {
  mesh!: THREE.Mesh; private on = uniform(0); private turn = uniform(new THREE.Matrix3()); private m4 = new THREE.Matrix4(); private noise!: THREE.Data3DTexture;
  private band = new THREE.RenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); private bandTex: N = texture(this.band.texture);
  private aur = new THREE.RenderTarget(AW, AH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); private aurTex: N = texture(this.aur.texture); private aurQuad!: THREE.QuadMesh; private aurOn = uniform(0); private aurClear = false; private bow = uniform(0); private moonGain = uniform(0);

  async init(r: THREE.WebGPURenderer, noise: THREE.Data3DTexture, hidden: (dir: N) => N) {
    this.noise = noise; const n3 = (p: N) => (texture3D as N)(noise, p, 0).rg;
    const q = fsq('Milky Way', Fn(() => {
      const p = uv(), az = p.x.sub(0.5).mul(Math.PI * 2), el = p.y.sub(0.5).mul(Math.PI), d = vec3(cos(az).mul(cos(el)), sin(el), sin(az).mul(cos(el))).toVar();
      const warp = n3(d.mul(0.23).add(0.3)).r.sub(0.5), g = d.dot(vec3(POLE.x, POLE.y, POLE.z)).add(warp.mul(0.12)).toVar(), core = d.dot(vec3(CORE.x, CORE.y, CORE.z)).mul(0.5).add(0.5).pow(3).toVar();
      const cloud = n3(d.mul(0.55)).r.mul(0.55).add(n3(d.mul(1.3).add(0.4)).r.mul(0.3)).add(n3(d.mul(3.1)).g.mul(0.35)), glow = exp(g.div(core.mul(0.13).add(0.13)).pow(2).negate()).mul(core.mul(1.5).add(0.3)).mul(cloud.mul(cloud).mul(1.4).add(0.12));
      const dust = smoothstep(0.42, 0.85, n3(d.mul(0.8).add(0.17)).r.mul(0.6).add(n3(d.mul(2.4).add(0.6)).r.mul(0.45))).mul(exp(g.add(0.015).div(0.075).pow(2).negate())).mul(0.88);
      return vec4(mix(vec3(0.62, 0.78, 1.1), vec3(1.12, 0.86, 0.66), core.mul(0.8)).mul(glow).mul(dust.oneMinus()).add(vec3(0.5, 0.16, 0.22).mul(glow).mul(smoothstep(0.75, 1, n3(d.mul(1.9).add(0.8)).r)).mul(0.4)), 1);
    })());
    await warm(r, () => { r.setRenderTarget(this.band); q.render(r); r.setRenderTarget(null); }, { clean: 1 }); (q.material as THREE.Material).dispose();

    this.aurQuad = fsq('Northern lights', Fn(() => {
      const p = uv(), az = p.x.sub(0.5).mul(Math.PI * 2), el = p.y.mul(p.y).mul(Math.PI / 2), d = vec3(cos(az).mul(cos(el)), sin(el), sin(az).mul(cos(el))).toVar(), sum = vec3(0).toVar(), n = 26, j = interleavedGradientNoise(screenCoordinate);
      const t = G.time.mul(0.006);
      Loop(n, ({ i }: N) => {
        const f = float(i).add(j).div(n).toVar(), h = f.mul(f).mul(150).add(95), s = h.div(d.y.add(0.09)), x = vec2(d.x, d.z).mul(s).toVar(); // km
        const w = n3(vec3(x.x.div(900).add(t), t.mul(0.7), x.y.div(900))).r, w2 = n3(vec3(x.x.div(260), t.mul(1.8).add(0.4), x.y.div(260))).r, line = x.x.mul(0.35).add(x.y).div(210).add(w.mul(2.6)).add(w2.mul(0.35)).toVar();
        const cur = pow(float(1).sub(fract(line).sub(0.5).abs().mul(2)).clamp(0, 1), 9).toVar(), ray = n3(vec3(x.x.div(48), t.mul(5), x.y.div(48))).g.mul(1.3).add(0.15), part = smoothstep(0.42, 0.85, n3(vec3(x.x.div(1500), t.add(0.6), x.y.div(1500))).r);
        const col = mix(vec3(0.1, 1, 0.42), vec3(0.62, 0.16, 0.85), smoothstep(0.25, 0.85, f)).mul(exp(f.mul(-2.3))).mul(smoothstep(0, 0.06, f));
        sum.addAssign(col.mul(cur).mul(ray).mul(part));
      });
      return vec4(sum.div(n).mul(7).mul(smoothstep(0.015, 0.16, d.y)), 1);
    })());

    // stars: small quads on a unit sphere, more of them along the Milky Way
    const count = 5200, R = mulberry32(77), pos = new Float32Array(count * 12), cor = new Float32Array(count * 8), tint = new Float32Array(count * 16), idx = new Uint32Array(count * 6), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      for (;;) { const y = R() * 2 - 1, p = R() * Math.PI * 2, s = Math.sqrt(1 - y * y); v.set(Math.cos(p) * s, y, Math.sin(p) * s); const g = v.dot(POLE); if (R() < 0.3 + 0.7 * Math.exp(-g * g * 22)) break; }
      const m = Math.pow(R(), -0.62), lum = Math.min(m * 0.12, 5), size = 0.0016 + 0.0011 * Math.min(1.6, Math.sqrt(lum)), t = R(), warm = t < 0.22 ? 1 : t > 0.7 ? -1 : 0; // few bright, many faint
      a.set(0, 1, 0).cross(v).normalize(); b.crossVectors(v, a);
      for (let k = 0; k < 4; k++) {
        const x = k & 1 ? 1 : -1, y = k & 2 ? 1 : -1, o = i * 4 + k; pos[o * 3] = v.x + (a.x * x + b.x * y) * size; pos[o * 3 + 1] = v.y + (a.y * x + b.y * y) * size; pos[o * 3 + 2] = v.z + (a.z * x + b.z * y) * size; cor[o * 2] = x; cor[o * 2 + 1] = y;
        tint[o * 4] = lum * (warm > 0 ? 1.15 : warm < 0 ? 0.8 : 1); tint[o * 4 + 1] = lum * (warm > 0 ? 0.88 : 0.96); tint[o * 4 + 2] = lum * (warm > 0 ? 0.66 : warm < 0 ? 1.25 : 1); tint[o * 4 + 3] = R() * 6.28;
      }
      const o = i * 4, e = i * 6; idx[e] = o; idx[e + 1] = o + 1; idx[e + 2] = o + 2; idx[e + 3] = o + 2; idx[e + 4] = o + 1; idx[e + 5] = o + 3;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('corner', new THREE.BufferAttribute(cor, 2)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); m.name = 'Stars'; m.fog = false; m.lights = false; (m as N).mrtNode = mrt({ velocity: vec4(0) });
    const dir: N = varying((normalize as N)((this.turn as N).mul(positionLocal)));
    m.colorNode = Fn(() => {
      const c = attribute('corner', 'vec2') as N, t = attribute('tint', 'vec4') as N, r2 = c.dot(c), y = dir.y, tw = sin(G.time.mul(5.1).add(t.a.mul(7))).mul(sin(G.time.mul(3.3).add(t.a.mul(3)))).mul(0.35).mul(exp(y.max(0).mul(-3))).add(0.9);
      const moon = smoothstep(0.99985, 0.9997, dir.dot(G.moonDir)); return vec3(t.rgb).mul(exp(r2.mul(-4.5)).sub(0.011).max(0)).mul(tw).mul(this.on).mul(smoothstep(0, 0.22, y)).mul(hidden(dir).oneMinus()).mul(moon);
    })();
    m.vertexNode = Fn(() => { const p = (modelViewProjection as N).toVar(); return vec4(p.xy, p.w.mul(0.9999995), p.w); })();
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'Stars'; this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000; this.mesh.scale.setScalar(100);
  }
  /** Added to the clear sky, behind all clouds. */
  glow = Fn(([dir, detail]: N[]) => {
    const col = vec3(0).toVar();
    If(this.on.greaterThan(0.003), () => {
      const d = dir.mul(this.turn).toVar(), at = vec2((atan as N)(d.z, d.x).div(Math.PI * 2).add(0.5), d.y.clamp(-1, 1).asin().div(Math.PI).add(0.5)); // vector * matrix = turned back
      col.addAssign(this.bandTex.sample(at).level(float(1).sub(detail)).rgb.mul(0.11).mul(this.on).mul(smoothstep(0, 0.35, dir.y)));
    });
    If(this.aurOn.greaterThan(0.003), () => { const el = dir.y.clamp(0, 1).asin(); col.addAssign(this.aurTex.sample(vec2((atan as N)(dir.z, dir.x).div(Math.PI * 2).add(0.5), sqrt(el.div(Math.PI / 2)))).level(0).rgb.mul(this.aurOn)); });
    return col;
  });
  /** The moon's face. rgb to add, a = how much it covers. */
  moon = Fn(([dir]: N[]) => {
    const R = 0.0125, out = vec4(0).toVar(), M = vec3(G.moonDir as N), c = dir.dot(M);
    If(c.greaterThan(Math.cos(R * 1.2)), () => {
      const a = normalize(vec3(0, 1, 0).cross(M)), b = M.cross(a), x = dir.dot(a).div(R), y = dir.dot(b).div(R), r2 = x.mul(x).add(y.mul(y)), z = sqrt(r2.oneMinus().max(0)), n = normalize(a.mul(x).add(b.mul(y)).sub(M.mul(z))).toVar();
      const q = vec3(x, y, z), seas = smoothstep(0.35, 0.75, (texture3D as N)(this.noise, q.mul(0.13).add(0.62), 0).r), pits = (texture3D as N)(this.noise, q.mul(0.31).add(0.2), 0).g, day = smoothstep(-0.04, 0.22, n.dot(G.trueSunDir));
      const alb = mix(float(1), float(0.5), seas).mul(pits.mul(0.5).add(0.72)), edge = smoothstep(1, 0.93, r2);
      out.assign(vec4(vec3(1, 0.96, 0.88).mul(alb).mul(day.mul(0.98).add(0.015)).mul(this.moonGain).mul(edge), edge));
    });
    return out;
  });
  /** Rainbow opposite the sun, with its faint second bow. */
  rainbow = Fn(([dir]: N[]) => {
    const a = acos(dir.dot(G.trueSunDir).negate().clamp(-1, 1)).mul(180 / Math.PI).toVar(), hump = (c: number, w: number) => exp(a.sub(c).div(w).pow(2).negate());
    return vec3(hump(42.1, 0.62), hump(41.3, 0.6), hump(40.5, 0.6)).add(vec3(hump(50.6, 0.9), hump(51.7, 0.9), hump(52.8, 0.9)).mul(0.3)).add(smoothstep(42, 34, a).mul(0.05)).mul(this.bow).mul(smoothstep(-0.02, 0.1, dir.y));
  });
  update(d: DayNight, dt: number, cam: THREE.Vector3) {
    const w = d.w, clear = 1 - w.gloom; this.on.value = d.starsOn * clear * (1 - 0.65 * d.def.city); this.turn.value.setFromMatrix4(this.m4.makeRotationFromQuaternion(d.stars)); this.mesh.visible = this.on.value > 0.003; this.mesh.position.copy(cam); this.mesh.quaternion.copy(d.stars); this.mesh.updateMatrixWorld();
    this.aurOn.value = d.def.aurora * d.starsOn * clear * 0.16; this.bow.value = w.bow * Math.max(0, Math.min(1, d.sun.y * 12)) * 0.3; this.moonGain.value = (0.35 + 0.9 * d.night) * (1 - 0.9 * w.gloom); void dt;
  }
  render(r: THREE.WebGPURenderer) { if (this.aurOn.value > 0.003) { r.setRenderTarget(this.aur); this.aurQuad.render(r); r.setRenderTarget(null); } }
  dispose() { this.mesh?.removeFromParent(); }
}
