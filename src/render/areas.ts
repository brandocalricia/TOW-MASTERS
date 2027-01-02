// Hidden areas. The shore folds back into a cove behind a headland (data/places.ts); a trail of markers leads round the point, a beam
// stands over the trees, and the pocket has its own light. Birds go up as the rider comes near. Taking the marker wakes the place.
import * as THREE from 'three/webgpu';
import { cameraPosition, dot, float, length, mx_noise_float, normalWorld, normalize, positionWorld, sin, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import type { Ctx, RenderModule, View } from './types.ts';
import type { Feature } from '../sim/world.ts';
import type { SimEvent } from '../sim/rider.ts';
import { damp, smoothstep as ss } from '../core/rng.ts';
import { AREA_AHEAD, AREA_OUT } from '../data/places.ts';
import { makePropMaterial } from './propbank.ts';
import { areaLight } from './areaLight.ts';
import { Flock, Puffs, hash, pack, shaftGeometry } from './fx.ts';
import { Land } from './landHeight.ts';
import { G, adds } from './shared.ts';
type N = any;

const TINT: Record<string, [number, number]> = { pine: [0xffb050, 0xffa030], coral: [0x40c8ff, 0x60e0d0], redrock: [0xff9040, 0xffb040], neon: [0xff50b0, 0x40d0ff], glacier: [0x60d0ff, 0x60ffb0], sunken: [0x90ffb0, 0xffd080], storm: [0xffd080, 0x70ffb0] };
const BIRD: Record<string, string> = { pine: 'goose', coral: 'gull', redrock: 'raven', neon: 'gull', glacier: 'gull', sunken: 'raven', storm: 'gull' };
const GUIDES = 6, BIRDS = 14;
interface Spot { root: THREE.Group; f: Feature | null; lit: number; on: number; meshes: THREE.Mesh[]; spin: THREE.Mesh | null; guides: THREE.InstancedMesh; beam: THREE.Mesh; pool: THREE.Mesh; color: THREE.Color; up: number }

/** For sound: where the nearest hidden area is, how near (0..1), which one, and whether it has been woken. id is '' when there is none. */
export const areaCue = { id: '', x: 0, y: 2, z: 0, level: 0, awake: false };

/** Light in dusty air: no edge anywhere, fades in from the sky and out above the ground, and each sheet vanishes as it turns edge-on. */
function beamMaterial(c: THREE.Color, k: N): THREE.MeshBasicNodeMaterial {
  const m = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), u = uv() as N, t = G.time as N, x = u.x.sub(0.5).mul(2), away = (cameraPosition as N).sub(positionWorld) as N;
  const across = (x.mul(x).mul(-5).exp() as N).sub(0.0067).max(0), along = smoothstep(0, 0.6, u.y).mul(float(1).sub(smoothstep(0.72, 1, u.y))), dust = mx_noise_float((positionWorld as N).mul(vec3(0.22, 0.07, 0.22)).add(vec3(0, t.mul(-0.05), t.mul(0.04))) as N) as N, fine = mx_noise_float((positionWorld as N).mul(vec3(1.1, 0.25, 1.1)).add(vec3(t.mul(0.1), t.mul(-0.12), 0)) as N) as N;
  const face = (dot(normalWorld as N, normalize(away)) as N).abs(); m.colorNode = vec3(c.r, c.g, c.b).mul(across).mul(along).mul(dust.mul(0.8).add(fine.mul(0.35)).add(0.6).max(0)).mul(face.mul(face)).mul(smoothstep(2, 14, length(away))).mul(k) as N; m.fog = false; return m;
}
export class Areas implements RenderModule {
  g = new THREE.Group(); private spots: Spot[] = []; private q: Feature[] = []; private mats: THREE.Material[] = []; private motes!: Puffs; private birds!: Flock; private warm = 0; private t = 0; private land!: Land;
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private E = new THREE.Euler(); private S = new THREE.Vector3(1, 1, 1);
  /** ring: seconds since the place woke */ private ring = uniform(99); private beamK = uniform(0); private poolK = uniform(0); private poolC = uniform(new THREE.Color());
  async init(ctx: Ctx) {
    const id = ctx.map.id, [w, wild] = await Promise.all([pack(`areas_${id}.bin`), pack('wild.bin')]), uvm = makePropMaterial({ glow: true }), tri = makePropMaterial({ tri: true, ice: id === 'glacier', glow: true }), gm = w.get('guide')!; this.land = new Land(id, ctx.seed);
    const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pm = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pm.fog = false;
    { const p = (uv() as N).sub(0.5).mul(2), r = length(p) as N, rip = (mx_noise_float((positionWorld as N).mul(vec3(0.9, 0, 0.35)).add(vec3(0, (G.time as N).mul(0.35), 0)) as N) as N).mul(0.9).add((mx_noise_float((positionWorld as N).mul(vec3(2.6, 0, 1.1)).sub(vec3(0, (G.time as N).mul(0.5), 0)) as N) as N).mul(0.5)).add(0.6).max(0.05), R = this.ring.mul(0.55) as N;
      pm.colorNode = (this.poolC as N).mul(float(1).sub(r).max(0).pow(2.2).mul(rip).mul(this.poolK).add(smoothstep(0.1, 0, r.sub(R).abs()).mul(float(1).sub(R).max(0)).mul(rip).mul(0.8))) as N; }
    this.mats.push(uvm, tri, pm);
    for (const k of [0, 1]) {
      const root = new THREE.Group(), meshes: THREE.Mesh[] = []; let spin: THREE.Mesh | null = null;
      for (const nm of [`area${k}`, `area${k}_spin`]) { const m = w.get(nm); if (!m) continue; const mesh = new THREE.Mesh(m.lods[0], m.tri ? tri : uvm); mesh.receiveShadow = true; mesh.castShadow = true; mesh.userData.lit = 0.3; root.add(mesh); meshes.push(mesh); if (m.lods[1]) { const f = new THREE.Mesh(m.lods[1], mesh.material); f.receiveShadow = true; f.userData.lit = 0.3; f.userData.far = true; root.add(f); meshes.push(f); } if (nm.endsWith('spin')) { spin = mesh; mesh.position.set(-1.45, 1.7, -1); } }
      const guides = new THREE.InstancedMesh(gm.lods[0], gm.tri ? tri : uvm, GUIDES); guides.castShadow = true; guides.frustumCulled = false; guides.userData.lit = 1;
      const color = new THREE.Color(TINT[id][k]), bm = beamMaterial(color.clone().lerp(new THREE.Color(1, 1, 1), 0.3), this.beamK); this.mats.push(bm); const beam = new THREE.Mesh(shaftGeometry([{ a: [-1, 32, 5], b: [0, 0.5, 0], w: 13 }, { a: [4, 27, -4], b: [2, 0.5, -2], w: 8 }]), bm); beam.renderOrder = 11;
      const pool = new THREE.Mesh(disc, pm); pool.scale.setScalar(28); /* ends before the wake: a flat light cut off by a higher wave shows a hard line */ pool.renderOrder = 7; pool.position.set(-4, 0.16, 0); root.add(beam, pool);
      root.visible = guides.visible = false; this.g.add(root, guides); this.spots.push({ root, f: null, lit: 0.3, on: -1, meshes, spin, guides, beam, pool, color, up: -1 });
    }
    this.motes = new Puffs(80, { tint: TINT[id][0], density: 0.55, glow: 0.7 }); this.birds = new Flock(wild.get(BIRD[id])!, BIRDS); this.g.add(this.motes.mesh, this.birds.mesh); ctx.scene.add(this.g); this.reset(ctx);
  }
  reset(ctx: Ctx) { this.q.length = 0; for (const s of this.spots) { s.f = null; s.root.visible = s.guides.visible = false; } if (ctx.seed !== this.land.seed) this.land = new Land(ctx.map.id, ctx.seed); areaCue.id = ''; areaCue.level = 0; areaLight.color.value.setRGB(0, 0, 0); this.ring.value = 99; }
  onFeatures(fs: readonly Feature[]) { for (const f of fs) if (f.kind === 'secret') this.q.push(f); }
  onEvent(e: SimEvent, v: View) { if (e.t === 'secret') for (const s of this.spots) if (s.f && Math.abs(s.f.d - v.rider.d) < 40) { s.on = 0; this.ring.value = 0; } }
  private place(s: Spot, f: Feature, ctx: Ctx) {
    s.f = f; s.on = f.done ? 9 : -1; s.lit = 0.3; s.up = -1; const sg = Math.sign(f.u), d = f.d + AREA_AHEAD, C = ctx.sim.path; s.root.position.set(C.centre(d) + sg * AREA_OUT, 0, -d); s.root.rotation.y = -ctx.sim.heading(d) + (sg < 0 ? Math.PI : 0); s.root.visible = s.guides.visible = true; s.root.updateMatrixWorld();
    const storm = ctx.map.id === 'storm', neon = ctx.map.id === 'neon'; // markers follow the waterline round the point
    for (let i = 0; i < GUIDES; i++) { const q = f.d - 74 + i * 12.5, u = storm ? 19 + (GUIDES - i) * 1.6 : Math.max(17.2, this.land.shore(q, sg) - (neon ? 1.6 : 0.7)); this.E.set(0, -ctx.sim.heading(q) + (sg < 0 ? Math.PI : 0) + (neon ? 0 : hash(i + f.d) * 0.8 - 0.4), 0); this.M.compose(this.P.set(C.centre(q) + sg * u, storm ? -0.1 : 0, -q), this.Q.setFromEuler(this.E), this.S.setScalar(1 + 0.25 * hash(i * 3 + f.d))); s.guides.setMatrixAt(i, this.M); }
    s.guides.instanceMatrix.needsUpdate = true;
  }
  update(v: View, ctx: Ctx) {
    this.warm++; if (this.warm < 10) for (const s of this.spots) s.root.visible = s.guides.visible = true; else if (this.warm === 10) for (const s of this.spots) if (!s.f) s.root.visible = s.guides.visible = false;
    if (this.q.length) { const f = this.q[0], s = this.spots[f.variant % 2]; if (!s.f) { this.q.shift(); this.place(s, f, ctx); } }
    const night = G.night.value as number, k0 = 1 - Math.exp(-v.dt * 2); let best: Spot | null = null, bd = 1e9; this.birds.begin(); if (this.ring.value < 90) this.ring.value += v.dt;
    for (const s of this.spots) {
      const f = s.f; if (!f) continue; if (v.rider.d > f.d + 80) { s.f = null; s.root.visible = s.guides.visible = false; continue; } const near = Math.abs(f.d - v.rider.d); if (near < bd) { bd = near; best = s; }
      if (s.on >= 0) s.on += v.dt; const awake = s.on >= 0;
      s.lit = damp(s.lit, awake ? 1.35 : 0.55 + 0.1 * Math.sin(v.time * 1.7), awake ? 2.2 : 3, v.dt); const close = near < 85 || s.meshes.length < 2 || !s.meshes[1].userData.far; for (const m of s.meshes) { m.userData.lit = s.lit; m.visible = m === s.spin || close !== !!m.userData.far; } if (s.spin) s.spin.rotation.x += v.dt * (awake ? 1.5 : 0.35);
      if (near < 90) for (this.t += v.dt * (awake ? 34 : 5); this.t > 1; this.t--) { const a = hash(v.time * 31 + this.t) * 6.283, r = 9 * Math.sqrt(hash(v.time * 17 + this.t * 3)); this.motes.spawn(s.root.position.x + Math.cos(a) * r, 0.4 + hash(v.time * 7) * 2, s.root.position.z + Math.sin(a) * r, 0, awake ? 2.2 : 0.5, 0, awake ? 0.5 : 0.35, 2.6, 0.9); }
      // birds sit on the water in the cove and all go up at once
      if (s.up < 0 && f.d - v.rider.d < 44) s.up = 0; if (s.up >= 0) s.up += v.dt; const sg = Math.sign(f.u);
      if (near < 150 && s.up < 9) for (let i = 0; i < BIRDS; i++) { const h = hash(i * 3.1 + f.d), g = hash(i * 7.7), t = Math.max(0, s.up - g * 0.5), fly = ss(0, 0.5, t), a = 2.4 * h - 1.2, x = s.root.position.x + sg * (-10 + h * 5), z = s.root.position.z + (g - 0.5) * 17, sp = 7 + 4 * h, px = x + sg * (-0.35 + a * 0.55) * sp * t, pz = z - Math.cos(a) * sp * t * 1.1; this.birds.put(px, ctx.waterY(x, z) + 0.1 + (3.2 * t + 0.5 * t * t * (1 - t * 0.05)) * fly * (0.8 + g * 0.5), pz, 1.15, sg * (-0.4 + a * 0.6), Math.sin(t * 2 + i) * 0.3 * fly, v.time * (13 + 3 * g) + i * 2, 0.05 + 0.75 * fly); }
    }
    this.birds.end();
    if (best) {
      const s = best, p = s.root.position, awake = s.on >= 0, flash = awake ? 1 + 1.6 * Math.exp(-s.on * 1.3) : 0.55, e = ss(200, 90, bd); const cave = ctx.map.id === 'redrock' && s === this.spots[0]; areaLight.at.value.set(p.x, cave ? 3 : 5, p.z, cave ? 24 : 32); const L = areaLight.color.value, tgt = flash * (0.3 + 1.15 * night); L.r += (s.color.r * tgt - L.r) * k0; L.g += (s.color.g * tgt - L.g) * k0; L.b += (s.color.b * tgt - L.b) * k0;
      this.beamK.value = e * flash * (0.1 - 0.045 * night) /* a hint of light in the air, not a column of fire and no stain on the cliff by day */; this.poolK.value = e * flash * (0.12 + 0.42 * night); this.poolC.value.copy(s.color); areaCue.id = ctx.map.areas[s.f!.variant % 2]; areaCue.x = p.x; areaCue.z = p.z; areaCue.level = ss(130, 15, bd); areaCue.awake = awake;
    } else { areaCue.id = ''; areaCue.level = 0; }
    this.motes.update(v.dt, 0, 0.2);
  }
  dispose() { this.g.removeFromParent(); for (const m of this.mats) m.dispose(); this.motes.dispose(); this.birds.dispose(); for (const s of this.spots) s.guides.dispose(); }
}
