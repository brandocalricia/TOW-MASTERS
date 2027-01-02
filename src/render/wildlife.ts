// Small life around the river: birds by day, fireflies by night, fish shadows, ducks, seals, the odd dolphin or whale far out.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, length, normalize, positionGeometry, sin, smoothstep, uv, varying, vec3 } from 'three/tsl';
import type { Ctx, Quality, RenderModule, View } from './types.ts';
import { clamp, smoothstep as ss } from '../core/rng.ts';
import { G, adds } from './shared.ts';
import { Flock, Puffs, hash, pack, still, swimMaterial } from './fx.ts';
import { makePropMaterial, type PropModel } from './propbank.ts';
import type { MapId } from '../data/maps.ts'; import { ROLL, River, floatLane, planRoll } from './eventPaths.ts'; import { Land } from './landHeight.ts';
type N = any;

interface Life { bird: string | null; birds: number; scale: number; flies: number; flyTint: number; fish: number; seals: number; ducks: number; whales: boolean }
const LIFE: Record<MapId, Life> = {
  pine: { bird: 'goose', birds: 11, scale: 1.25, flies: 220, flyTint: 0xd8ff5a, fish: 14, seals: 0, ducks: 7, whales: false },
  coral: { bird: 'gull', birds: 14, scale: 1.1, flies: 0, flyTint: 0, fish: 26, seals: 0, ducks: 0, whales: true },
  redrock: { bird: 'raven', birds: 7, scale: 1.3, flies: 60, flyTint: 0xffb04a, fish: 6, seals: 0, ducks: 0, whales: false },
  neon: { bird: 'gull', birds: 10, scale: 1.05, flies: 0, flyTint: 0, fish: 5, seals: 0, ducks: 0, whales: false },
  glacier: { bird: 'gull', birds: 9, scale: 1.15, flies: 0, flyTint: 0, fish: 6, seals: 5, ducks: 0, whales: true },
  sunken: { bird: 'raven', birds: 9, scale: 1.0, flies: 180, flyTint: 0x9dffb0, fish: 18, seals: 0, ducks: 5, whales: false },
  storm: { bird: 'gull', birds: 12, scale: 1.2, flies: 0, flyTint: 0, fish: 0, seals: 0, ducks: 0, whales: false },
};

/** Glowing insects that wander around points beside the river. All motion is in the shader. */
class Fireflies {
  mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private n: number;
  constructor(n: number, tint: number) {
    this.n = n; const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('ia', this.a); for (let i = 0; i < n; i++) this.a.setXYZW(i, 0, -50, 1e6, i);
    const m = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), ia = attribute('ia', 'vec4') as N, t = G.time as N, c = new THREE.Color(tint), s = ia.w;
    m.positionNode = still(() => { const w = (k: number, f: number) => (sin as N)(t.mul(f).add(s.mul(k))), o = ia.xyz.add(vec3(w(1.7, 0.7).mul(1.4).add(w(3.1, 1.9).mul(0.4)), w(2.3, 0.9).mul(0.7), w(4.1, 0.6).mul(1.4))) as N, f = normalize(cameraPosition.sub(o)) as N, r = normalize(vec3(f.z, 0, f.x.negate())) as N, p = positionGeometry as N, k = length((cameraPosition as N).sub(o)).mul(0.004).add(0.09); return o.add(r.mul(p.x.mul(k))).add(f.cross(r).mul(p.y.mul(k))); });
    const blink = varying((sin as N)(t.mul(1.7).add(s.mul(5.3))).mul(0.5).add(0.5).pow(3)) as N, d = float(1).sub(length((uv() as N).sub(0.5)).mul(2)).max(0);
    m.colorNode = vec3(c.r, c.g, c.b).mul(d.pow(2.2)).mul(blink.mul(0.95).add(0.05)).mul((G.night as N).mul(5)) as N; m.fog = false; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 13;
  }
  update(v: View, ctx: Ctx) {
    this.mesh.visible = G.night.value > 0.12; if (!this.mesh.visible) return; let ch = false; const a = this.a.array as Float32Array;
    for (let i = 0; i < this.n; i++) { const d = -a[i * 4 + 2]; if (d > v.rider.d - 15 && d < v.rider.d + 170) continue; const k = v.rider.d + hash(i * 3.7 + v.time) * 160, sd = i & 1 ? 1 : -1, u = sd * (15 + hash(i * 1.3 + v.time) ** 2 * 26); a[i * 4] = ctx.sim.path.centre(k) + u; a[i * 4 + 1] = 0.7 + hash(i * 2.1 + v.time) * 2.6; a[i * 4 + 2] = -k; ch = true; }
    if (ch) this.a.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
/** How far out fish go. Every shore is further away, but on Coral a sand islet can stand nearer: there they keep to water a metre deep. */ const FISH_OUT = 18, fishOut = (w: River, d: number) => Math.max(0, Math.min(FISH_OUT, w.bank(d, 1) - 1.5, w.bank(d, -1) - 1.5));
/** Dark fish gliding just under the surface; drawn as soft shapes on the water. */
class FishShadows {
  mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private p: Float32Array; private n: number;
  constructor(n: number) {
    this.n = n; const q = new THREE.PlaneGeometry(1, 1, 10, 1).rotateX(-Math.PI / 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('ia', this.a); g.setAttribute('ib', b); this.p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { b.setXY(i, 0.55 + hash(i * 7) * 0.9 + (i % 9 === 0 ? 1.2 : 0), i); this.p[i * 3 + 1] = -1e6; }
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), ia = attribute('ia', 'vec4') as N, ib = attribute('ib', 'vec2') as N, u = uv() as N;
    m.positionNode = still(() => { const p = positionGeometry as N, c = (sin as N)(ia.w.add(1.5708)), s = (sin as N)(ia.w), wag = (sin as N)((G.time as N).mul(7).add(ib.y.mul(3)).sub(p.x.mul(5))).mul(float(0.5).sub(p.x)).mul(0.13), x = p.x.mul(ib.x), z = p.z.mul(0.42).add(wag).mul(ib.x); return ia.xyz.add(vec3(x.mul(c).add(z.mul(s)), 0, z.mul(c).sub(x.mul(s)))); });
    const x = u.x, y = u.y.sub(0.5).abs().mul(2), body = (sin as N)(x.sub(0.16).div(0.84).clamp(0, 1).mul(3.14)).pow(0.8).mul(0.36), tail = smoothstep(0.2, 0.02, x).mul(smoothstep(-0.02, 0.05, x)).mul(0.34), d = float(1).sub(smoothstep(body.max(tail).mul(0.25), body.max(tail).add(0.1), y));
    m.opacityNode = d.mul(0.34).mul(float(1).sub((G.night as N).mul(0.75))) as N; m.colorNode = vec3(0.004, 0.014, 0.018) as N; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  update(v: View, ctx: Ctx, river: River) {
    const p = this.p, dt = v.dt; for (let i = 0; i < this.n; i++) {
      const k = i * 3; if (p[k + 1] < v.rider.d - 12 || p[k + 1] > v.rider.d + 120) { const s = Math.floor(i / 5); p[k + 1] = v.rider.d + 35 + hash(s * 3.3 + Math.floor(v.time / 9)) * 70 + hash(i * 5) * 5; p[k] = (hash(s * 9.1 + Math.floor(v.time / 9)) - 0.5) * 26 + hash(i * 3) * 4; const most = fishOut(river, p[k + 1]); p[k] = clamp(p[k], -most, most); p[k + 2] = hash(s) * 6.28; }
      const near = Math.hypot(p[k + 1] - v.rider.d, p[k] - v.rider.u), dart = near < 11 ? 5 : 1; p[k + 2] += Math.sin(v.time * 0.7 + i * 2) * dt * 0.8; const a = p[k + 2] + (near < 11 ? Math.sign(p[k] - v.rider.u) * 0 : 0); const most = Math.max(fishOut(river, p[k + 1]), Math.abs(p[k]) - dt * 6); /* turns away from a bank, never jumps */ p[k] = clamp(p[k] + Math.cos(a) * dt * 1.1 * dart, -most, most); p[k + 1] += Math.sin(a) * dt * 1.1 * dart; const x = ctx.sim.path.centre(p[k + 1]) + p[k], z = -p[k + 1]; this.a.setXYZW(i, x, ctx.waterY(x, z) + 0.03, z, a);
    } this.a.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

export class Wildlife implements RenderModule {
  g = new THREE.Group(); private L!: Life; private flock: Flock | null = null; private flies: Fireflies | null = null; private fish: FishShadows | null = null; private floaters: { m: THREE.Mesh; d: number; u: number; k: number; seal: boolean; max: number }[] = []; private whale: THREE.Mesh | null = null; private blow = new Puffs(40, { density: 0.7 });
  private mats: THREE.Material[] = []; private wd = -1e6; private we = 0; private wu = 0; private low = -1.9; private bs = 0; private river!: River;
  async init(ctx: Ctx) {
    this.river = new River(new Land(ctx.map.id, ctx.seed)); const L = (this.L = LIFE[ctx.map.id]), [w, pine] = await Promise.all([pack('wild.bin'), L.ducks ? pack('pine.bin') : Promise.resolve(new Map<string, PropModel>())]), g = this.g;
    if (L.bird) { this.flock = new Flock(w.get(L.bird)!, L.birds); g.add(this.flock.mesh); }
    if (L.flies) { this.flies = new Fireflies(L.flies, L.flyTint); g.add(this.flies.mesh); } if (L.fish) { this.fish = new FishShadows(L.fish); g.add(this.fish.mesh); }
    if (L.ducks || L.seals) { const mat = makePropMaterial(); this.mats.push(mat); for (let i = 0; i < L.ducks + L.seals; i++) { const seal = i >= L.ducks, m = new THREE.Mesh((seal ? w.get('seal')! : pine.get(`solid_duck_${i % 2}`)!).lods[1], mat); m.scale.setScalar(seal ? 1.15 : i % 4 ? 0.2 : 0.36); m.castShadow = false; g.add(m); this.floaters.push({ m, d: -1e6, u: 0, k: i, seal, max: 0 }); } }
    if (L.whales) { const mat = swimMaterial(13.4); this.mats.push(mat); this.whale = new THREE.Mesh(w.get('whale')!.lods[0], mat); this.whale.frustumCulled = false; this.whale.userData.flex = [0, 0.4]; g.add(this.whale); } g.add(this.blow.mesh); ctx.scene.add(g);
  }
  reset(ctx?: Ctx) { if (ctx && ctx.seed !== this.river.land.seed) this.river = new River(new Land(ctx.map.id, ctx.seed)); for (const f of this.floaters) f.d = -1e6; this.wd = -1e6; }
  update(v: View, ctx: Ctx) {
    const t = v.time, rd = v.rider.d, day = 1 - G.night.value;
    if (this.flock) { // one skein that crosses, circles and comes back
      const F = this.flock, L = this.L; F.begin(); const k = Math.floor(t / 34), q = (t / 34 - k) * 34, side = hash(k * 3) < 0.5 ? -1 : 1, h = 9 + hash(k) * 13, vee = L.bird === 'goose';
      if (day > 0.25 || ctx.map.id === 'neon') for (let i = 0; i < L.birds; i++) {
        let x: number, y: number, d: number, yaw: number, bank: number; const row = Math.ceil(i / 2), s = i & 1 ? 1 : -1;
        if (vee) { const a = side * (-70 + q * 5.2); d = rd + 95 - q * 1.1 - row * 1.7; x = ctx.sim.path.centre(rd + 60) + a + s * row * 1.5; y = h + 6 + Math.sin(t * 0.7 + i) * 0.3; yaw = -side * 0.95; x -= side * row * 1.2; bank = 0; }
        else { const a = t * (0.32 + 0.06 * hash(i)) * side + i * 2.4, r = 11 + hash(i * 3) * 13; d = rd + 58 + Math.sin(a) * r + Math.sin(t * 0.13 + k) * 14; x = ctx.sim.path.centre(rd + 58) + side * 23 + Math.cos(a) * r; y = h + Math.sin(t * 0.5 + i * 1.7) * 2.2 + hash(i) * 5; yaw = side > 0 ? -a + Math.PI : -a; bank = side * -0.42; }
        const beat = vee ? 0.55 : 0.12 + 0.5 * ss(0.1, 0.8, Math.sin(t * 0.45 + i * 1.9)); F.put(x, y, -d, L.scale * (0.9 + hash(i * 7) * 0.25), yaw, bank, t * (vee ? 9 : 10.5) + i * 1.3, beat);
      } F.end();
    }
    this.flies?.update(v, ctx); this.river.ahead(rd); this.fish?.update(v, ctx, this.river);
    for (const f of this.floaters) {
      if (f.d < rd - 15 || f.d > rd + 260) { const grp = Math.floor(f.k / 4), b = Math.floor(rd / 230); f.d = rd + 120 + hash(b * 3 + grp) * 90 + (f.k % 4) * 1.1; f.u = (hash(b * 7 + grp) < 0.5 ? -1 : 1) * (16.5 + hash(b + grp * 5) * 6 + (f.k % 4 ? 0.7 * (f.k % 2) : 0)); f.max = Math.abs(floatLane(this.river, f.d, f.u + Math.sign(f.u) * 9, f.seal ? 1.2 : 0.5)); }
      const x = ctx.sim.path.centre(f.d) + f.u, y = ctx.waterY(x, -f.d); f.u += Math.sign(f.u) * v.dt * 0.22; if (Math.abs(f.u) > f.max) f.u = Math.sign(f.u) * f.max; const dip = f.seal ? Math.max(0, Math.sin(t * 0.35 + f.k * 2)) * 0.45 - 0.2 : 0; f.m.position.set(x, y - (f.seal ? 0.18 + dip : 0.015), -f.d); f.m.rotation.set(f.seal ? 0.35 : Math.sin(t * 2 + f.k) * 0.04, f.k * 1.3 + Math.sin(t * 0.3 + f.k), Math.sin(t * 1.7 + f.k) * 0.05); f.m.visible = f.d < rd + 170;
    }
    if (this.whale) { // rolls at the surface off to the side now and then, where the river has room for it
      if (this.wd < rd - 60) { const k = Math.floor(rd), at = rd + 260 + hash(k) * 420, p = planRoll(this.river, at, hash(k + 1) < 0.5 ? -1 : 1, 44 + hash(rd) * 14); this.wd = p ? p.d : at; this.we = this.wd + ROLL.way; this.wu = p ? p.u : 0; this.low = p ? Math.max(-1.9, 1.2 - p.depth) : 0; this.bs = 0; } // wu 0: too narrow, no whale this time
      const on = this.wu !== 0 && this.wd - rd < 170; this.whale.visible = on; if (on) { this.bs += v.dt; const c = this.bs % 9, x = ctx.sim.path.centre(this.wd) + this.wu, a = clamp(c / 6, 0, 1); this.wd = Math.min(this.we, this.wd + v.dt * ROLL.speed); this.whale.position.set(x, this.low + (0.4 - this.low) * Math.sin(a * Math.PI), -this.wd); this.whale.rotation.set(0.34 - 0.75 * a, -ctx.sim.heading(this.wd), 0); (this.whale.userData.flex as number[])[0] = t * 1.6; if (c > 1.6 && c < 2.3 && hash(t * 50) < 0.5) this.blow.spawn(x, 1.1, -this.wd - 4.4, (hash(t) - 0.5) * 0.8, 6.5, 0, 1.6 + hash(t * 3), 1.9, 0.75); }
    }
    this.blow.update(v.dt, 3.2, 1.6);
  }
  setQuality(_q: Quality) {}
  dispose() { this.g.removeFromParent(); this.flock?.dispose(); this.flies?.dispose(); this.fish?.dispose(); this.blow.dispose(); for (const m of this.mats) m.dispose(); }
}
