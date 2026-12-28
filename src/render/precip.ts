// Falling rain and snow around the camera, one draw. Everything moves in the vertex shader: a box of drops travels with the camera and wraps round,
// so nothing is sent per picture but a few numbers. Drops draw out along their path as the camera sees it, which makes speed readable.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { G, aerial, skyIrradiance } from './shared.ts';
import { motionOf } from './wakeNode.ts';
import { mulberry32 } from '../core/rng.ts';
import type { Ctx, Quality, RenderModule, View } from './types.ts';

type N = any;
const { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, float, length, max, mix, mod, mrt, normalize, smoothstep, sin, uniform, uv, varying, vec2, vec3, vec4 } = TSL as N;
const MAX = 3600, BOX = new THREE.Vector3(26, 13, 32), wrap = (v: number, m: number) => ((v % m) + m) % m;

export class Precipitation implements RenderModule {
  private mesh!: THREE.Mesh; private geo!: THREE.InstancedBufferGeometry; private mat!: THREE.MeshBasicNodeMaterial; private amount = 1; private at = new THREE.Vector3(); private was = new THREE.Vector3(); private cam = new THREE.Vector3(); private fwd = new THREE.Vector3(); private fresh = true;
  private shift = uniform(new THREE.Vector3()); private off = uniform(new THREE.Vector3()); private vel = uniform(new THREE.Vector3()); private seen = uniform(new THREE.Vector3()); private snow = uniform(0); private strength = uniform(0);
  async init(ctx: Ctx) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), r = mulberry32(91), s = new Float32Array(MAX * 4); for (let i = 0; i < s.length; i++) s[i] = r();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('drop', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
    this.mat = this.build(); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'rain and snow'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 14; this.mesh.visible = false; this.setQuality(ctx.quality); ctx.scene.add(this.mesh);
  }
  private build() {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }); m.toneMapped = false; m.forceSinglePass = true;
    const q = (attribute('position', 'vec3') as N).xy, d = attribute('drop', 'vec4') as N, B = vec3(BOX.x, BOX.y, BOX.z), half = B.mul(0.5), sway = vec3(sin(d.w.mul(40).add((G.time as N).mul(1.7))), 0, sin(d.w.mul(71).add((G.time as N).mul(1.3)))).mul(this.snow).mul(0.3);
    const p = mod(d.xyz.mul(B).add(this.shift), B).sub(half).toVar(), rel = p.add(this.off).add(sway).toVar(), dist = length(rel).max(0.2);
    const v = (cameraViewMatrix as N).mul(vec4(rel, 0)).xyz.toVar(), w = (cameraViewMatrix as N).mul(vec4(rel.add((this.seen as N).mul(mix(float(0.03), float(0.011), this.snow))), 0)).xyz.toVar(); // where it was a blink ago, as the camera saw it
    const a = v.xy.div(v.z.min(-0.2)), b = w.xy.div(w.z.min(-0.2)), run = b.sub(a), len = length(run), ax = run.div(len.max(1e-5)), side = vec2(ax.y, ax.x.negate());
    const size = mix(float(0.0045), d.w.mul(d.w).mul(0.022).add(0.013), this.snow).max(dist.mul(0.0009)), reach = len.mul(0.5).mul(dist).min(1.2).add(size);
    m.vertexNode = cameraProjectionMatrix.mul(vec4(v.add(vec3(side.mul(q.x).mul(size).add(ax.mul(q.y).mul(reach)), 0)), 1));
    const edge = max(max(p.x.abs().div(half.x), p.y.abs().div(half.y)), p.z.abs().div(half.z)), fade = varying(smoothstep(1, 0.75, edge).mul(smoothstep(0.7, 2.6, dist)).mul(smoothstep(0, 0.2, v.z.negate())).mul(d.w.mul(0.6).add(0.4)).mul(size.div(reach).mul(3).clamp(0.45, 1))) as N, vo = varying(rel) as N;
    const c = (uv() as N).sub(0.5).mul(2), soft = float(1).sub(c.x.abs()).mul(float(1).sub(c.y.mul(c.y))).max(0), up = (skyIrradiance as N)(vec3(0, 1, 0)), light = up.mul(mix(mix(float(1.5), float(2.6), G.night), float(1.25), this.snow)).add((G.sunColor as N).mul(0.1));
    m.colorNode = (aerial as N)(light, vo.add(cameraPosition)); const alpha = soft.mul(fade).mul(this.strength); m.opacityNode = alpha;
    const [vn, vp] = motionOf(rel, this.vel), now = varying(vn) as N, old = varying(vp) as N; (m as N).mrtNode = mrt({ velocity: vec4(now.xy.div(now.w).sub(old.xy.div(old.w)), 0, alpha) }); return m;
  }
  setQuality(q: Quality) { this.amount = Math.min(1, q.particles); }
  reset() { this.fresh = true; }
  update(v: View, ctx: Ctx) {
    const rain = G.rain.value as number, snow = G.snow.value as number, k = Math.max(rain, snow); this.mesh.visible = k > 0.02; if (!this.mesh.visible) { this.fresh = true; return; }
    const isSnow = snow > rain, w = G.wind.value as THREE.Vector2, V = this.vel.value as THREE.Vector3, c = ctx.camera.position, dt = v.dt; this.snow.value = isSnow ? 1 : 0; if (isSnow) V.set(w.x * 2.6, -1.3 - 0.25 * Math.abs(w.x), w.y * 2.6); else V.set(w.x * 2.2, -10.5, w.y * 2.2);
    if (this.fresh) { this.fresh = false; this.was.copy(c); this.cam.set(0, 0, 0); }
    if (dt > 0) { const f = 1 / dt, a = 1 - Math.exp(-10 * dt); this.fwd.subVectors(c, this.was).multiplyScalar(f); if (this.fwd.length() < 60) this.cam.lerp(this.fwd, a); this.at.addScaledVector(V, dt); } this.was.copy(c); // a cut of the camera is not a speed
    this.at.set(wrap(this.at.x, BOX.x), wrap(this.at.y, BOX.y), wrap(this.at.z, BOX.z)); (this.seen.value as THREE.Vector3).subVectors(this.cam, V); ctx.camera.getWorldDirection(this.fwd);
    const o = (this.off.value as THREE.Vector3).copy(this.fwd).multiplyScalar(BOX.z * 0.36); o.y *= 0.4; (this.shift.value as THREE.Vector3).set(wrap(this.at.x - c.x - o.x, BOX.x), wrap(this.at.y - c.y - o.y, BOX.y), wrap(this.at.z - c.z - o.z, BOX.z));
    this.strength.value = isSnow ? 0.85 : 0.5; this.geo.instanceCount = Math.round((isSnow ? 3600 : 2600) * this.amount * Math.min(1, 0.25 + 0.75 * k));
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}
