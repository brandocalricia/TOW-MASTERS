// One big set piece per map, placed on the 'show' zones the world generator lays out. Visual only: the rider's corridor stays clear.
import * as THREE from 'three/webgpu';
import { DOLPHIN, DolphinWater, River } from './eventPaths.ts'; import { Land } from './landHeight.ts';
import type { Ctx, RenderModule, View } from './types.ts';
import type { Feature } from '../sim/world.ts';
import { smoothstep } from '../core/rng.ts';
import { makePropMaterial } from './propbank.ts';
import { Puffs, bendInto, boilGeometry, boilMaterial, bendable, fallGeometry, fallMaterial, hash, pack, shaftGeometry, shaftMaterial, swimMaterial } from './fx.ts';
import { waveMaterial } from './seaforms.ts';
import { IceFall } from './calving.ts';

const V = THREE.Vector3;
interface Piece { /** scenery that is bent into place */ s?: Set3; place(d: number, ctx: Ctx): void; update(p: number, v: View, ctx: Ctx): void; dispose(): void }

/** Scenery that is bent along the river once, when the zone comes into range. */
class Set3 {
  parts: { mesh: THREE.Mesh; src: THREE.BufferGeometry }[] = []; mats: THREE.Material[] = []; readonly g: THREE.Group;
  constructor(g: THREE.Group) { this.g = g; }
  add(p: { mesh: THREE.Mesh; src: THREE.BufferGeometry }) { this.parts.push(p); this.g.add(p.mesh); return p; }
  geo(src: THREE.BufferGeometry, mat: THREE.Material, order = 0) { const g = src.clone(), mesh = new THREE.Mesh(g, mat); mesh.renderOrder = order; return this.add({ mesh, src }); }
  mat<T extends THREE.Material>(m: T): T { this.mats.push(m); return m; }
  private left = 0; private from = 0; private d = 0; private ctx: Ctx | null = null;
  /** Starts the bending; step() does it piece by piece, because a whole bridge at once cost one picture 18 ms. */
  place(d: number, ctx: Ctx) { this.d = d; this.ctx = ctx; this.left = this.parts.length; this.from = 0; }
  /** Bends the next points. True as soon as everything stands in its new place. */
  step(points: number): boolean {
    const path = this.ctx?.sim.path; if (!path) return true;
    while (this.left > 0 && points > 0) {
      const p = this.parts[this.left - 1], a = p.src.attributes.position.array as Float32Array, t = p.mesh.geometry.attributes.position, b = t.array as Float32Array, end = Math.min(a.length, this.from + points * 3), d = this.d;
      for (let i = this.from; i < end; i += 3) { b[i] = path.centre(d - a[i + 2]) + a[i]; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; }
      points -= (end - this.from) / 3; this.from = end; if (end < a.length) break;
      t.needsUpdate = true; p.mesh.position.set(0, 0, -d); p.mesh.geometry.computeBoundingSphere(); p.mesh.updateMatrixWorld(); this.left--; this.from = 0;
    }
    return this.left === 0;
  }
  dispose() { for (const p of this.parts) p.mesh.geometry.dispose(); for (const m of this.mats) m.dispose(); }
}

class Waterfall implements Piece {
  s: Set3; mist = new Puffs(130, { density: 0.5 }); private t = 0; private d = 0; private feet: [number, number][] = [];
  constructor(g: THREE.Group, m: Map<string, any>) {
    const s = this.s = new Set3(g); s.add(bendable(m.get('cliff'), s.mat(makePropMaterial({ tri: true })))); s.add(bendable(m.get('timber'), s.mat(makePropMaterial()), false));
    const f = s.mat(fallMaterial(0.95)), veil = s.mat(fallMaterial(0.75)), boil = s.mat(boilMaterial());
    for (const [sd, y0, w, top] of [[-1, 0, 15, 20.5], [1, 9, 13, 20.5], [-1, 24, 8, 18.5], [1, -11, 7, 18.5]] as const) { s.geo(fallGeometry((k, o) => o.set(sd * (19.2 + Math.sin(k * 9) * 0.3), top + Math.sin(k * 13) * 0.25, -(y0 + (k - 0.5) * w)), (k, o) => o.set(sd * (15.1 + Math.sin(k * 7) * 0.35), -1.5, -(y0 + (k - 0.5) * w * 1.15))), f, 9); s.geo(boilGeometry(new V(sd * 15.1, 0, -(y0 - w * 0.6)), new V(sd * 15.1, 0, -(y0 + w * 0.6)), 1.7), boil, 10); this.feet.push([sd * 15.4, y0 - w * 0.25], [sd * 15.6, y0 + w * 0.25]); }
    for (const [a, b] of [[-14.5, -8.5], [-4, 1.5], [8, 14.5]] as const) { s.geo(fallGeometry((k, o) => o.set(a + (b - a) * k, 17.2 + Math.sin(k * 11 + a) * 0.4, -15.2), (k, o) => o.set(a + (b - a) * k, -1.5, -14.4)), veil, 9); s.geo(boilGeometry(new V(a - 0.4, 0, -14.4), new V(b + 0.4, 0, -14.4), 0.9), boil, 10); this.feet.push([(a + b) / 2, 14.4]); }
    g.add(this.mist.mesh);
  }
  place(d: number, ctx: Ctx) { this.d = d; this.s.place(d, ctx); }
  update(p: number, v: View, ctx: Ctx) {
    if (p > -190 && p < 60) for (this.t += v.dt * 40; this.t > 1; this.t--) { const k = Math.floor(hash(v.time * 61 + this.t) * this.feet.length), f = this.feet[k], a = hash(v.time * 17 + this.t * 3), d = this.d + f[1] + (a - 0.5) * 6, veil = Math.abs(f[0]) < 15; this.mist.spawn(ctx.sim.path.centre(d) + f[0] + (a - 0.5) * 3, 0.3, -d, -Math.sign(f[0]) * (veil ? 0 : 1.4) * a, 1.2 + a * 1.6, (a - 0.5) * 2, veil ? 3.5 : 6 + a * 3, 2.6 + a * 1.6, veil ? 0.3 : 0.62); }
    this.mist.update(v.dt, 0.25, 0.9);
  }
  dispose() { this.s.dispose(); this.mist.dispose(); }
}
class Dolphins implements Piece {
  m: { mesh: THREE.Mesh; ph: number; u: number; off: number; T: number; h: number; last: number }[] = []; spray = new Puffs(120, { density: 0.9 }); mat = swimMaterial(2.6); private river: River | null = null; private water = new DolphinWater(); private on = 0; private f = new V();
  constructor(g: THREE.Group, w: Map<string, any>) {
    for (let i = 0; i < 9; i++) { const mesh = new THREE.Mesh(w.get('dolphin').lods[0], this.mat); mesh.castShadow = true; mesh.scale.setScalar(1.3); mesh.frustumCulled = false; mesh.userData.flex = [0, 0]; g.add(mesh); const s = i % 2 ? 1 : -1; this.m.push({ mesh, ph: hash(i + 3) * 2, u: s * DOLPHIN.out(i), off: 4 + (i % 5) * 4.2 + hash(i) * 2, T: 2.1 + hash(i + 9) * 0.5, h: 2.1 + hash(i + 5) * 1.4, last: 0 }); }
    g.add(this.spray.mesh);
  }
  place(d: number, ctx: Ctx) { this.on = 0; if (this.river?.land.seed !== ctx.seed) this.river = new River(new Land(ctx.map.id, ctx.seed)); this.water.place(d); }
  update(p: number, v: View, ctx: Ctx) {
    const all = smoothstep(-85, -45, p) * (1 - smoothstep(120, 165, p)); this.on = all; this.water.step(this.river!, p > -130 ? 1e3 : 1);
    for (let i = 0; i < 9; i++) {
      const o = this.m[i];
      const t = (v.time + o.ph) % (o.T + 0.8), air = t / o.T, d = v.rider.d + o.off + v.speed * 0.12 * Math.sin(v.time * 0.5 + o.ph * 5), uu = o.u + Math.sin(v.time * 0.6 + o.ph) * DOLPHIN.sway, x = ctx.sim.path.centre(d) + uu, w = ctx.waterY(x, -d);
      const act = all * this.water.up(i, d), h = act * o.h, up = air < 1 ? 4 * air * (1 - air) : 0, y = w - 0.55 - (1 - act) * 3 + (air < 1 ? up * (h + 0.6) : -1.2 * Math.sin((t - o.T) / 0.8 * Math.PI)); o.mesh.visible = act > 0.02 && y > w - 1.4;
      const pitch = air < 1 ? Math.atan2((4 * (1 - 2 * air) * h) / o.T, v.speed) * 1.25 : Math.cos((t - o.T) / 0.8 * Math.PI) * -0.7; o.mesh.position.set(x, y, -d); o.mesh.rotation.set(pitch, -ctx.sim.heading(d), Math.sin(o.ph * 9) * 0.25 * up, 'YXZ'); (o.mesh.userData.flex as number[])[0] = v.time * 7 + o.ph * 9; (o.mesh.userData.flex as number[])[1] = air < 1 ? 0.55 : 1;
      const inW = y > w ? 1 : 0; if (inW !== o.last && act > 0.3) for (let k = 0; k < 7; k++) { const a = hash(v.time + k * 3.3), b = hash(v.time * 2 + k); this.spray.spawn(x + (a - 0.5) * 0.8, w + 0.1, -d + (b - 0.5), (a - 0.5) * 3, 2 + b * 2.6, -v.speed * 0.45, 0.7 + a * 0.9, 0.6 + b * 0.4, 0.75); } o.last = inW;
    }
    this.spray.update(v.dt, 7, 1.2); void this.f;
  }
  dispose() { this.mat.dispose(); this.spray.dispose(); }
}
/** The three stones high up in the slot: first and last point, and how far the walls are from the middle there. The model has them too small to touch both walls, so they hung in the air. */
const STONES = [[41301, 45419, -6.8, 10.5], [45420, 49649, -6.9, 5], [49650, 53756, -9.4, 7]] as const, STONED = new WeakSet<THREE.BufferGeometry>();
function wedge(g: THREE.BufferGeometry) {
  const p = g.attributes.position, a = p.array as Float32Array; if (STONED.has(g) || p.count !== 54566) return; STONED.add(g); // another model: leave it alone
  for (const [from, to, l, r] of STONES) {
    let lo = 1e9, hi = -1e9, y = 0, z = 0; for (let i = from; i <= to; i++) { lo = Math.min(lo, a[i * 3]); hi = Math.max(hi, a[i * 3]); y += a[i * 3 + 1]; z += a[i * 3 + 2]; } y /= to - from + 1; z /= to - from + 1; const k = (r - l + 3.2) / (hi - lo);
    for (let i = from; i <= to; i++) { a[i * 3] = l - 1.6 + (a[i * 3] - lo) * k; a[i * 3 + 1] = y + (a[i * 3 + 1] - y) * 1.2; a[i * 3 + 2] = z + (a[i * 3 + 2] - z) * 1.3; }
  }
  p.needsUpdate = true;
}
class Slot implements Piece {
  s: Set3; dust = new Puffs(30, { tint: 0xe8b080, density: 0.22 }); private t = 0; private d = 0;
  constructor(g: THREE.Group, m: Map<string, any>) {
    const s = this.s = new Set3(g); wedge(m.get('slot').lods[0]); s.add(bendable(m.get('slot'), s.mat(makePropMaterial({ tri: true })))); const l = []; for (let k = 0; k < 6; k++) l.push({ a: [-2 + hash(k) * 4, 37, 44 - k * 17] as [number, number, number], b: [-7 + hash(k + 4) * 5, 0, 36 - k * 17] as [number, number, number], w: 3.5 + hash(k + 8) * 2 });
    s.geo(shaftGeometry(l), s.mat(shaftMaterial(0xffc890, 1.1)), 11); g.add(this.dust.mesh);
  }
  place(d: number, ctx: Ctx) { this.d = d; this.s.place(d, ctx); }
  update(p: number, v: View, ctx: Ctx) { if (p > -120 && p < 60) for (this.t += v.dt * 5; this.t > 1; this.t--) { const a = hash(v.time * 7), d = this.d - 50 + hash(v.time * 3) * 100; this.dust.spawn(ctx.sim.path.centre(d) + (a - 0.5) * 24, 3 + a * 14, -d, 0.5, -0.4, 0.4, 7, 5, 0.5); } this.dust.update(v.dt); }
  dispose() { this.s.dispose(); this.dust.dispose(); }
}
class Bridge implements Piece {
  s: Set3; near: THREE.Mesh; far: THREE.Mesh; constructor(g: THREE.Group, m: Map<string, any>) { const s = this.s = new Set3(g); const t = s.mat(makePropMaterial()); this.near = s.add(bendable(m.get('bridge'), t, false)).mesh; this.far = s.add(bendable(m.get('bridge_far'), t, false)).mesh; }
  place(d: number, ctx: Ctx) { this.s.place(d + 14, ctx); }
  update(p: number) { this.near.visible = p > -150; this.far.visible = !this.near.visible; }
  dispose() { this.s.dispose(); }
}
/** A long ridge of water beside the river, used by the rogue wave. */
function ridge(side: number, u0: number, u1: number, L: number, H: (u: number) => number, curl: number, nu = 60, nv = 70): THREE.BufferGeometry {
  const P: number[] = [], F: number[] = [], I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = u0 + ((u1 - u0) * i) / nu, h = H(u), t = j / nv, w = Math.sin(u * 0.31) * 2.2 + Math.sin(u * 0.83 + 1) * 0.8; let d: number, y: number, f: number; if (t < 0.6) { const k = t / 0.6; d = -L * 0.62 + L * 0.62 * k; y = h * (0.2 * k + 0.8 * k ** 2.2); f = Math.max(0, k * 6 - 5.1); } else { const k = (t - 0.6) / 0.4, a = k * Math.PI; d = Math.sin(a) * h * curl * (1 - k * 0.3) + L * 0.12 * k; y = h * (0.5 + 0.5 * Math.cos(Math.min(1, k * 1.05) * Math.PI)); f = k < 0.5 ? 1 - k * 0.4 : 0.55 - k * 0.3; } P.push(side * u, y - 0.5 * (1 - Math.min(1, h)) - (j === 0 || j === nv ? 5 : 0) - (i === 0 ? 3 : 0), -(d + w * Math.min(1, h / 4))); F.push(f * Math.min(1, h / 3), (y / Math.max(h, 0.01)) * Math.min(1, h / 3)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; if (side > 0) I.push(a, b, c, b, e, c); else I.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(F, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
class Calving implements Piece {
  s: Set3; ice: IceFall;
  constructor(g: THREE.Group, m: Map<string, any>) { const s = this.s = new Set3(g); s.add(bendable(m.get('face'), s.mat(makePropMaterial({ tri: true, ice: true })))); this.ice = new IceFall(m); g.add(this.ice.mesh, this.ice.bore.mesh, this.ice.jets.mesh, this.ice.spray.mesh); }
  place(d: number, ctx: Ctx) { this.s.place(d, ctx); this.ice.place(d, ctx); }
  update(p: number, v: View, ctx: Ctx) { this.ice.update(p, v, ctx); }
  dispose() { this.s.dispose(); this.ice.dispose(); }
}
class Cathedral implements Piece {
  s: Set3;
  constructor(g: THREE.Group, m: Map<string, any>) { const s = this.s = new Set3(g); s.add(bendable(m.get('nave'), s.mat(makePropMaterial({ tri: true })))); const l = []; for (let k = 0; k < 8; k++) l.push({ a: [22.6, 11, 35 - k * 10] as [number, number, number], b: [-9, -0.2, 41 - k * 10] as [number, number, number], w: 3.6 }); l.push({ a: [0, 25.8, -45] as [number, number, number], b: [-3, 0, 22] as [number, number, number], w: 8 }); s.geo(shaftGeometry(l), s.mat(shaftMaterial(0xffe2b0, 1.25)), 11); }
  place(d: number, ctx: Ctx) { this.s.place(d, ctx); }
  update() {}
  dispose() { this.s.dispose(); }
}
class Rogue implements Piece {
  s: Set3; spray = new Puffs(130, { density: 0.8 }); private d = 0; private t = 0;
  constructor(g: THREE.Group) { const s = this.s = new Set3(g), m = s.mat(waveMaterial()), H = (u: number) => 15 * smoothstep(14.8, 30, u) * (1 - 0.35 * smoothstep(48, 85, u)) * (1 - smoothstep(80, 118, u)); for (const k of [-1, 1]) s.geo(ridge(k, 14.8, 120, 46, H, 0.42, 110, 84), m); g.add(this.spray.mesh); }
  place(d: number, ctx: Ctx) { this.d = d + 4; this.s.place(this.d, ctx); }
  update(p: number, v: View, ctx: Ctx) {
    const lift = ctx.waterY(ctx.sim.path.centre(this.d), -this.d); for (const q of this.s.parts) { q.mesh.position.y = lift * 0.8; q.mesh.updateMatrixWorld(); }
    if (p > -220 && p < 40) for (this.t += v.dt * 30; this.t > 1; this.t--) { const a = hash(v.time * 23 + this.t), b = hash(v.time * 41 + this.t * 5), s = b < 0.5 ? -1 : 1, u = 18 + a * 46, h = 15 * smoothstep(14.8, 30, u); this.spray.spawn(ctx.sim.path.centre(this.d) + s * u, h * 0.98 + lift, -this.d - 1, (b - 0.5) * 3, 2.4 + 3 * b, -4 - 5 * a, 3.5 + 4 * b, 1.6 + a, 0.7); }
    this.spray.update(v.dt, 6, 1.1);
  }
  dispose() { this.s.dispose(); this.spray.dispose(); }
}

export class Showpieces implements RenderModule {
  group = new THREE.Group(); private piece!: Piece; private q: Feature[] = []; private at: Feature | null = null; private warm = 0;
  async init(ctx: Ctx) {
    const id = ctx.map.showpiece.id, m = id === 'dolphins' ? await pack('wild.bin') : id === 'rogue' ? new Map() : await pack(`show_${ctx.map.id}.bin`), g = this.group;
    this.piece = id === 'waterfall' ? new Waterfall(g, m) : id === 'dolphins' ? new Dolphins(g, m) : id === 'slot' ? new Slot(g, m) : id === 'bridge' ? new Bridge(g, m) : id === 'calving' ? new Calving(g, m) : id === 'cathedral' ? new Cathedral(g, m) : new Rogue(g);
    this.piece.place(400, ctx); this.piece.s?.step(Infinity); ctx.scene.add(g);
  }
  reset() { this.q.length = 0; this.at = null; }
  onFeatures(fs: readonly Feature[]) { for (const f of fs) if (f.kind === 'show') this.q.push(f); }
  update(v: View, ctx: Ctx) {
    if (this.at && v.rider.d > this.at.d + 230) this.at = null;
    if (!this.at && this.q.length) { this.at = this.q.shift()!; this.piece.place(this.at.d, ctx); }
    const stands = this.piece.s?.step(6000) ?? true; /* 400 m ahead of the rider, so nobody sees the few pictures it takes */ this.group.visible = (!!this.at && stands) || this.warm++ < 10; if (this.at) this.piece.update(v.rider.d - this.at.d, v, ctx);
  }
  dispose() { this.group.removeFromParent(); this.piece.dispose(); }
}
