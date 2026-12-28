// Hidden areas: a small scenic pocket stands beside each secret marker. Dim until the player takes the marker, then it wakes up.
import * as THREE from 'three/webgpu';
import type { Ctx, RenderModule, View } from './types.ts';
import type { Feature } from '../sim/world.ts';
import type { SimEvent } from '../sim/rider.ts';
import { damp } from '../core/rng.ts';
import { makePropMaterial } from './propbank.ts';
import { Puffs, hash, pack } from './fx.ts';

const OUT = 26.5; // the pocket's centre, so its near edge clears the rider's corridor
const TINT: Record<string, number> = { pine: 0xffc070, coral: 0x70d8ff, redrock: 0xffb060, neon: 0xff70c0, glacier: 0x90e8ff, sunken: 0xa0ffc0, storm: 0xffe0a0 };
interface Spot { root: THREE.Group; f: Feature | null; lit: number; on: boolean; meshes: THREE.Mesh[]; spin: THREE.Mesh | null }

export class Areas implements RenderModule {
  g = new THREE.Group(); private spots: Spot[] = []; private q: Feature[] = []; private mats: THREE.Material[] = []; private motes!: Puffs; private warm = 0; private t = 0;
  async init(ctx: Ctx) {
    const w = await pack(`areas_${ctx.map.id}.bin`), uvm = makePropMaterial(), tri = makePropMaterial({ tri: true, ice: ctx.map.id === 'glacier' }); this.mats.push(uvm, tri);
    for (const k of [0, 1]) { const root = new THREE.Group(), meshes: THREE.Mesh[] = []; let spin: THREE.Mesh | null = null; for (const nm of [`area${k}`, `area${k}_spin`]) { const m = w.get(nm); if (!m) continue; const mesh = new THREE.Mesh(m.lods[0], m.tri ? tri : uvm); mesh.receiveShadow = true; mesh.castShadow = true; mesh.userData.lit = 0.3; root.add(mesh); meshes.push(mesh); if (nm.endsWith('spin')) { spin = mesh; mesh.position.set(-1.45, 1.7, -1); } } root.visible = false; this.g.add(root); this.spots.push({ root, f: null, lit: 0.3, on: false, meshes, spin }); }
    this.motes = new Puffs(80, { tint: TINT[ctx.map.id], density: 0.55, glow: 0.7 }); this.g.add(this.motes.mesh); ctx.scene.add(this.g);
  }
  reset() { this.q.length = 0; for (const s of this.spots) { s.f = null; s.root.visible = false; } }
  onFeatures(fs: readonly Feature[]) { for (const f of fs) if (f.kind === 'secret') this.q.push(f); }
  onEvent(e: SimEvent, v: View) { if (e.t === 'secret') for (const s of this.spots) if (s.f && Math.abs(s.f.d - v.rider.d) < 40) s.on = true; }
  update(v: View, ctx: Ctx) {
    this.warm++; if (this.warm < 10) for (const s of this.spots) s.root.visible = true; else if (this.warm === 10) for (const s of this.spots) if (!s.f) s.root.visible = false;
    if (this.q.length) { const f = this.q[0], s = this.spots[f.variant % 2]; if (!s.f) { this.q.shift(); s.f = f; s.on = f.done; s.lit = 0.3; const sg = Math.sign(f.u), d = f.d + 7; s.root.position.set(ctx.sim.path.centre(d) + sg * OUT, 0, -d); s.root.rotation.y = -ctx.sim.heading(d) + (sg < 0 ? Math.PI : 0); s.root.visible = true; s.root.updateMatrixWorld(); } }
    for (const s of this.spots) {
      const f = s.f; if (!f) continue; if (v.rider.d > f.d + 70) { s.f = null; s.root.visible = false; continue; } const near = Math.abs(f.d - v.rider.d);
      s.lit = damp(s.lit, s.on ? 1.25 : 0.3 + 0.12 * Math.sin(v.time * 1.7), s.on ? 2.2 : 3, v.dt); for (const m of s.meshes) m.userData.lit = s.lit; if (s.spin) s.spin.rotation.x += v.dt * (s.on ? 1.5 : 0.35);
      if (near < 90) for (this.t += v.dt * (s.on ? 34 : 3); this.t > 1; this.t--) { const a = hash(v.time * 31 + this.t) * 6.283, r = 9 * Math.sqrt(hash(v.time * 17 + this.t * 3)); this.motes.spawn(s.root.position.x + Math.cos(a) * r, 0.4 + hash(v.time * 7) * 2, s.root.position.z + Math.sin(a) * r, 0, s.on ? 2.2 : 0.5, 0, s.on ? 0.5 : 0.35, 2.6, 0.9); }
    }
    this.motes.update(v.dt, 0, 0.2);
  }
  dispose() { this.g.removeFromParent(); for (const m of this.mats) m.dispose(); this.motes.dispose(); }
}
