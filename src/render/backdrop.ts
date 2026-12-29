// What closes the horizon: far ranges that keep their distance, a volcano, or a storm wall that flickers from inside.
// It travels with the camera, so it stands for things too far away to ever reach.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, dot, float, fract, mix, mx_fractal_noise_float, normalize, normalLocal, positionGeometry, positionLocal, positionWorld, transformNormalToView, uv, varying as varying_, vec2, vec3 } from 'three/tsl';
import type { Ctx, RenderModule, View } from './types.ts'; import { G, skyIrradiance } from './shared.ts'; import type { LandHost } from './terrain.ts'; import { soft } from './landMaterial.ts'; import { eroded, fbm, noise, sstep } from './landNoise.ts';
type N = any; const varying = varying_ as N, sst = soft;
type Shape = (ang: number, R: number) => { h: number; c: [number, number, number]; g?: number };
export class Backdrop implements RenderModule {
  group = new THREE.Group(); private host: LandHost; private gone: { dispose(): void }[] = [];
  constructor(host: LandHost) { this.host = host; }
  async init(ctx: Ctx) {
    const id = ctx.map.id, s = ctx.seed; this.group.name = 'backdrop'; ctx.scene.add(this.group);
    const range = (base: number, amp: number, snow: number, rock: [number, number, number], low: [number, number, number]): Shape => (a, R) => { const x = Math.sin(a) * R / 1000, z = Math.cos(a) * R / 1000, up = sstep(6100, 7500, R) * (1 - 0.35 * sstep(7900, 8800, R)), e = eroded(x * 0.95 + 5, z * 0.95, s + 3, 7, 0.9), ridge = 1 - Math.abs(noise(x * 0.62, z * 0.62 + 9, s + 8)); const h = -40 + up * (base + amp * (0.45 * ridge * ridge + 0.4 * (e + 0.5))); const k = sstep(snow, snow + 260, h + 160 * noise(x * 7, z * 7, s)), t = sstep(snow * 0.45, snow * 0.8, h); return { h, c: [0, 1, 2].map((i) => (low[i] * (1 - t) + rock[i] * t) * (1 - k) + 0.78 * k) as [number, number, number] }; };
    if (id === 'pine') this.ring(range(120, 1250, 650, [0.13, 0.125, 0.12], [0.03, 0.045, 0.02]), 6000, 8850);
    if (id === 'glacier') this.ring(range(160, 1500, 60, [0.07, 0.07, 0.075], [0.6, 0.64, 0.7]), 6000, 8850);
    if (id === 'sunken') this.ring(range(40, 420, 9e9, [0.05, 0.07, 0.025], [0.035, 0.055, 0.02]), 6000, 8850);
    if (id === 'redrock') this.ring((a, R) => { const x = Math.sin(a) * R / 1000, z = Math.cos(a) * R / 1000, m = noise(x * 0.8, z * 0.8, s + 2) + 0.35 * noise(x * 3, z * 3, s + 4), st = Math.max(sstep(0.02, 0.07, m) * 210, sstep(0.24, 0.29, m) * 400) + 60 * fbm(x * 2, z * 2, s, 4), b = noise(st / 38, 1, 4) * 0.06; return { h: st * sstep(6000, 6600, R) - 30, c: [0.36 + b, 0.15 + b * 0.6, 0.07 + b * 0.3] }; }, 6000, 8850);
    if (id === 'coral') this.volcano(s);
    G.farHaze.value = id === 'storm' ? 0.42 : 1; if (id === 'storm') this.stormWall();
    this.update(null as unknown as View, ctx);
  }
  private lit(): THREE.MeshStandardNodeMaterial { const m = new THREE.MeshStandardNodeMaterial({ roughness: 1 }); m.colorNode = attribute('color', 'vec3') as N; this.gone.push(m); return m; }
  private grid(nu: number, nv: number, f: (u: number, v: number) => { p: [number, number, number]; c: [number, number, number]; g?: number }, mat: THREE.Material, wind = 1) {
    const n = (nu + 1) * (nv + 1), P = new Float32Array(n * 3), C = new Float32Array(n * 3), H = new Float32Array(n), ix: number[] = []; for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) { const q = f(k / nu, j / nv); P.set(q.p, i * 3); C.set(q.c, i * 3); H[i] = q.g ?? 0; if (j < nv && k < nu) { const a = i, b = i + 1, c = i + nu + 1, d = c + 1; if (wind > 0) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('heat', new THREE.BufferAttribute(H, 1)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 11; m.name = 'backdrop'; this.group.add(m); this.gone.push(g); return m;
  }
  private ring(f: Shape, R0: number, R1: number) { this.grid(360, 14, (u, v) => { const a = (u - 0.5) * 2.5, R = R0 + (R1 - R0) * v, q = f(a, R); return { p: [Math.sin(a) * R, q.h, -Math.cos(a) * R], c: q.c }; }, this.lit()); }
  private volcano(s: number) {
    const m = this.lit(), heat: N = varying(attribute('heat', 'float')); m.emissiveNode = vec3(1, 0.16, 0.02).mul(heat).mul(G.night.mul(1.6).add(0.02));
    this.grid(200, 48, (u, v) => { // cone with a crater, gullies cut by water running down it
      const a = u * 6.2832, r = v * 2300, w = a + 0.14 * noise(Math.cos(a) * 3, Math.sin(a) * 3 + v * 2, s), gul = Math.abs(noise(Math.cos(w) * 7, Math.sin(w) * 7, s + 1)) + 0.5 * Math.abs(noise(Math.cos(w) * 17 + v, Math.sin(w) * 17, s + 2)), cone = 1010 * Math.pow(Math.max(0, 1 - r / 2300), 2.0), cr = sstep(95, 175, r), rim = 26 * noise(Math.cos(a) * 2.2, Math.sin(a) * 2.2, s + 5), h = -30 + (r < 175 ? 790 * cr * 0.2 + 690 + rim * cr : cone + rim * (1 - sstep(175, 500, r))) - 170 * (0.55 - gul) * sstep(200, 700, r) * sstep(2300, 1500, r);
      const gr = 1 - sstep(330, 620, h + 90 * noise(Math.cos(a) * 9, r / 200, s)), hot = r < 120 ? 1 : 1.1 * sstep(0.085, 0.01, gul) * sstep(170, 200, r) * (1 - sstep(420, 1000, r)); return { p: [Math.cos(a) * r - 2350, h, Math.sin(a) * r - 6300], c: [0.075 * (1 - gr) + 0.035 * gr, 0.062 * (1 - gr) + 0.065 * gr, 0.055 * (1 - gr) + 0.02 * gr], g: hot };
    }, m, -1);
    for (const [x, z, R, H] of [[2900, -7200, 900, 330], [900, -8000, 520, 170], [-5400, -5200, 800, 260], [5200, -4600, 700, 240]] as const) this.grid(60, 14, (u, v) => { const a = u * 6.2832, r = v * R * (1 + 0.3 * noise(Math.cos(a) * 1.4 + x, Math.sin(a) * 1.4, s)), h = -12 + H * Math.pow(1 - v, 1.35) * (0.75 + 0.5 * eroded((Math.cos(a) * r + x) / 330, (Math.sin(a) * r) / 330, s + 7, 5)); return { p: [x + Math.cos(a) * r * 1.5, h, z + Math.sin(a) * r], c: h < 6 ? [0.6, 0.52, 0.4] : [0.035, 0.062, 0.02] }; }, this.lit(), -1);
    // steam drifting from the crater
    const p = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }), u: N = (uv as N)(), t: N = G.time, bend: N = u.y.mul(u.y).mul(0.3), w: N = mix(float(0.07), float(0.36), u.y), c: N = u.x.sub(0.16).sub(bend).div(w), no: N = (mx_fractal_noise_float as N)(vec3(u.x.mul(9), u.y.mul(6).sub(t.mul(0.02)), t.mul(0.01)), 5); p.colorNode = (skyIrradiance as N)(vec3(0, 1, 0)).mul(0.9).add((G.sunColor as N).mul(0.13)).add(vec3(1, 0.2, 0.03).mul(sst(0.3, 0, u.y)).mul(G.night).mul(0.5)); p.opacityNode = sst(1, 0.1, c.abs().add(no.mul(0.55))).mul(sst(1, 0.45, u.y)).mul(sst(0, 0.04, u.y)).mul(0.5); this.gone.push(p);
    const g = new THREE.PlaneGeometry(1500, 1300), k = new THREE.Mesh(g, p); k.position.set(-2350 + 500, 1310, -6300); k.lookAt(0, 1310, 0); k.name = 'steam'; k.frustumCulled = false; this.group.add(k); this.gone.push(g);
  }
  private stormWall() {
    // a curved wall of towering cloud, lit from inside by its own lightning and by G.flash
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }), u: N = (uv as N)(), t: N = G.time, q: N = vec2(u.x.mul(39), u.y.mul(3.4)), warp: N = (mx_fractal_noise_float as N)(vec3(q.x.mul(0.45), q.y.mul(0.7), t.mul(0.008)), 3).toVar(), n0: N = (mx_fractal_noise_float as N)(vec3(q.x.add(warp.mul(0.4)), q.y.add(warp.mul(0.3)).sub(t.mul(0.012)), t.mul(0.011)), 4).toVar(), n1: N = (mx_fractal_noise_float as N)(vec3(q.x.add(warp.mul(0.4)).add(0.12), q.y.add(warp.mul(0.3)).add(0.2).sub(t.mul(0.012)), t.mul(0.011)), 4), top: N = float(0.62).add(warp.mul(0.34)).add((mx_fractal_noise_float as N)(vec2(u.x.mul(19), 3), 3).mul(0.2)), body: N = sst(top.add(0.1), top.sub(0.12), u.y.add(n0.mul(0.13)));
    const rel: N = n0.sub(n1).mul(0.8).add(n0.mul(0.25)).add(0.45).clamp(0, 1), sky: N = (skyIrradiance as N)(vec3(0, 1, 0)); let col: N = sky.mul(mix(vec3(0.24, 0.27, 0.31), vec3(0.95, 0.98, 1.05), rel.mul(u.y.mul(1.1).add(0.12)))).add((G.sunColor as N).mul(rel.mul(rel)).mul(u.y).mul(0.035));
    let flash: N = (G.flash as N).mul(0.5); for (let i = 0; i < 4; i++) { const per = 3.1 + i * 1.7, k: N = t.div(per).add(i * 0.37).floor(), f: N = fract(t.div(per).add(i * 0.37)), rx: N = fract(k.mul(0.618).add(i * 0.23).sin().mul(437.58)), ry: N = fract(k.mul(0.371).add(i).sin().mul(219.3)).mul(0.3).add(0.12), d: N = vec2(u.x.sub(rx).mul(9), u.y.sub(ry).mul(1.5)).length(), pulse: N = f.mul(-26).exp().add(sst(0.1, 0.12, f).mul(f.sub(0.12).max(0).mul(-34).exp()).mul(0.8)); flash = flash.add(pulse.mul(d.mul(d).mul(-9).exp()).mul(2.2)); }
    flash = flash.mul(G.flashAmt as N);
    col = col.add(vec3(0.55, 0.62, 1).mul(flash).mul(rel.mul(0.8).add(0.25)).mul(0.6)); const rain: N = sst(0.24, 0, u.y).mul((mx_fractal_noise_float as N)(vec3(u.x.mul(140).add(u.y.mul(6)), u.y.mul(1.5), t.mul(0.05)), 3).mul(0.35).add(0.75)); col = mix(col, sky.mul(0.3).add(vec3(0.3, 0.36, 0.6).mul(flash).mul(0.25)), rain.mul(0.65)); col = mix(col, (skyIrradiance as N)(vec3(0, 0.3, -1).normalize()).mul(0.55), sst(0.55, 0, u.y).mul(0.55).add(0.12)); m.colorNode = col; m.opacityNode = body.max(rain.mul(0.9)).mul(sst(-0.01, 0.02, u.y)).mul(sst(0, 0.2, u.x)).mul(sst(1, 0.8, u.x)); this.gone.push(m);
    const g = new THREE.CylinderGeometry(8300, 8300, 2500, 96, 1, true, Math.PI - 2.3, 4.6), w = new THREE.Mesh(g, m); w.position.y = 1240; w.frustumCulled = false; w.name = 'storm wall'; w.renderOrder = -5; this.group.add(w); this.gone.push(g);
  }
  update(_v: View, ctx: Ctx) { this.group.position.set(ctx.camera.position.x, 0, ctx.camera.position.z); }
  bakeList() { let tris = 0; for (const o of this.group.children as THREE.Mesh[]) tris += o.geometry.index!.count / 3; return { name: 'backdrop', tris, draws: this.group.children.length }; }
  dispose() { this.group.removeFromParent(); for (const g of this.gone) g.dispose(); }
}
void Fn; void cameraPosition; void dot; void normalize; void normalLocal; void positionGeometry; void positionLocal; void positionWorld; void transformNormalToView; void THREE;
