// The rider in the game: body, ride, rope and handle, poses, wipeouts, swinging hair. Three to four draws for the person plus the ride, handle and rope.
import * as THREE from 'three/webgpu';
import { attribute, cross, float, length, max, mix, normalize, normalView, positionLocal, sin, smoothstep, transformNormalToView, uniform, vec3 } from 'three/tsl';
import { ride as rideDef, type RideDef, type RideId } from '../../data/gear.ts';
import { NEUTRAL, type RiderLook } from '../../data/look.ts';
import type { SimEvent } from '../../sim/rider.ts';
import { damp } from '../../core/rng.ts';
import type { Ctx, RenderModule, View } from '../types.ts';
import { G, adds } from '../shared.ts';
import { loadRide } from '../rides.ts';
import { BOARD_GRAPHICS } from '../rides.ts';
import { buildRider, type RiderParts } from './create.ts';
import { Animator, type AnimState } from './pose.ts';
import { Flyer, Ragdoll, fallStart } from './ragdoll.ts';
import { Bumpers } from './bumpers.ts';
import { Boots, hasBoots } from './boots.ts';
import { Skis } from './skis.ts';
import { FarSwap, lensDistance } from './far.ts';
import { Rig } from './rig.ts';
import { takeoffIn } from './motion.ts';
import { rideDims } from './board.ts';
import { ropeFx } from './ropefx.ts';

type N = any;
/** What the garage last equipped, when the ui part is present. */
const LOADOUT = Object.values(import.meta.glob('../../game/loadout.ts', { eager: true }) as Record<string, any>)[0]?.loadout as { ride: RideId; look: RiderLook | null; graphic: number; rope: { color: number; color2: number; style?: string } } | undefined;
/** Test switches: ?ride=couch */
const URLP = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export interface RiderOptions { look?: RiderLook; ride?: RideId; graphic?: string; rope?: { color: number; color2: number; /** see ropefx.ts */ style?: string } }

/** A chain of soft links (hair, tails) that lag behind the body, feel the wind and hang down. World space, no allocation. */
export class Chain {
  private ids: number[]; private p: THREE.Vector3[]; private v: THREE.Vector3[]; private len: number[]; private dir: THREE.Vector3[]; stiff: number; private a = new THREE.Vector3(); private b = new THREE.Vector3(); private q = new THREE.Quaternion(); private qi = new THREE.Quaternion(); private fresh = true; private o = new THREE.Vector3(); drag: number; private most: number; /** the chest bone that loose hair lies on, and the outline of the back from y0 up */ private wall: number; private back: Float32Array; private y0 = 0;
  constructor(rig: Rig, ids: number[], end: THREE.Vector3, stiff: number, drag = 0.35, /** cosine of the widest bend per link: loose hair must not stream out like a tail */ most = -1) { this.ids = ids; this.most = most; this.stiff = stiff; this.drag = drag; const pts = [...ids.map((i) => rig.rest[i]), end]; this.wall = most > 0 ? rig.id.spine01 : -1; this.back = new Float32Array(48).fill(-1); if (this.wall >= 0) { const C = rig.p.shaped.p, T = rig.p.base.armT, top = rig.rest[rig.id.neck02].y; this.y0 = top - 0.6; for (let i = 0; i < 13380; i++) { if (T[i] >= 0 || Math.abs(C[i * 3]) > 0.11 || C[i * 3 + 1] > top) continue; const k = (C[i * 3 + 1] - this.y0) / 0.0125; for (let c = Math.max(0, Math.floor(k) - 1); c <= Math.min(47, Math.floor(k) + 2); c++) this.back[c] = Math.max(this.back[c], C[i * 3 + 2]); } } this.dir = ids.map((_, i) => pts[i + 1].clone().sub(pts[i])); this.len = this.dir.map((d) => d.length()); this.dir.forEach((d) => d.normalize()); this.p = ids.map(() => new THREE.Vector3()); this.v = ids.map(() => new THREE.Vector3()); }
  /** Loose hair lies on the back, it never sinks in. P = end of link k in the world. */
  private onBack(rig: Rig, g: THREE.Object3D, P: THREE.Vector3) { const w = this.wall; this.b.copy(P).sub(g.position).applyQuaternion(this.qi).sub(rig.pos[w]).applyQuaternion(this.q.copy(rig.q[w]).invert()).add(rig.rest[w]); const z = this.back[Math.max(0, Math.min(47, Math.floor((this.b.y - this.y0) / 0.0125)))] + 0.03; if (this.b.z >= z) return; this.b.z = z; P.copy(this.b).sub(rig.rest[w]).applyQuaternion(rig.q[w]).add(rig.pos[w]).applyQuaternion(g.quaternion).add(g.position); }
  reset() { this.fresh = true; }
  update(rig: Rig, g: THREE.Object3D, dt: number, windZ: number, time: number) {
    this.qi.copy(g.quaternion).invert(); if (this.most > 0.7) windZ *= 0.35;
    for (let k = 0; k < this.ids.length; k++) {
      const i = this.ids[k], pa = rig.p.parent[i]; rig.follow(i); this.b.copy(this.dir[k]).applyQuaternion(rig.q[pa]); this.a.copy(this.b).multiplyScalar(this.len[k]).add(rig.pos[i]).applyQuaternion(g.quaternion).add(g.position); // where it would hang if stiff
      const P = this.p[k], v = this.v[k]; if (this.fresh || P.distanceToSquared(this.a) > 4) { P.copy(this.a); v.set(0, 0, 0); }
      if (dt > 0) { const s = this.stiff, h = Math.min(dt, 1 / 30); v.x += (this.a.x - P.x) * s * h; v.y += ((this.a.y - P.y) * s - 7) * h; v.z += ((this.a.z - P.z) * s + windZ * (0.8 + 0.35 * Math.sin(time * 11 + k * 2))) * h; v.x += Math.sin(time * 7.3 + k) * windZ * 0.12 * h; const d = Math.exp(-h * s * this.drag * 0.25 - h * 3); v.multiplyScalar(d); P.addScaledVector(v, h); }
      if (this.wall >= 0) this.onBack(rig, g, P); this.a.copy(rig.pos[i]).applyQuaternion(g.quaternion).add(g.position); P.sub(this.a); P.setLength(this.len[k]); this.b.copy(P).normalize().applyQuaternion(this.qi); P.add(this.a); this.a.copy(this.dir[k]).applyQuaternion(rig.q[pa]); const c = this.a.dot(this.b); if (c < this.most) { this.b.addScaledVector(this.a, -c).setLength(Math.sqrt(1 - this.most * this.most)).addScaledVector(this.a, this.most); P.copy(this.b).applyQuaternion(g.quaternion).multiplyScalar(this.len[k]).add(this.o.copy(rig.pos[i]).applyQuaternion(g.quaternion).add(g.position)); } this.q.setFromUnitVectors(this.a, this.b); rig.q[i].copy(this.q).multiply(rig.q[pa]);
    } this.fresh = false;
  }
}
export const looseHair = (id: string) => (/pony|plait|braids|locs/.test(id) ? -1 : 0.8);
/** Tow handle: foam grips on a bar, a float, and the V of rope that ends 0.36 m ahead. Bar along x, rope toward -z. */
export function handleMesh(color: number, color2: number, style = ''): THREE.Mesh {
  const P: number[] = [], C: number[] = [], D: number[] = [], I: number[] = [], c1 = new THREE.Color(color), c2 = new THREE.Color(color2), tube = (a: number[], b: number[], ra: number, rb: number, c: THREE.Color, n = 10, caps = true) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const w = new THREE.Vector3().crossVectors(d, u), base = P.length / 3; for (const [q, r] of [[a, ra], [b, rb]] as [number[], number][]) for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, x = Math.cos(t) * r, y = Math.sin(t) * r; P.push(q[0] + u.x * x + w.x * y, q[1] + u.y * x + w.y * y, q[2] + u.z * x + w.z * y); C.push(c.r, c.g, c.b); D.push(c === c1 || c === c2 ? 1 : 0); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(base + i, base + j, base + n + i, base + j, base + n + j, base + n + i); } if (caps) for (const o of [0, n]) for (let i = 1; i < n - 1; i++) I.push(...(o ? [base + o, base + o + i, base + o + i + 1] : [base, base + i + 1, base + i])); };
  const dark = new THREE.Color(0x101114), foam = new THREE.Color(0x24262b); for (const s of [-1, 1]) { tube([s * 0.02, 0, 0], [s * 0.15, 0, 0], 0.0165, 0.0165, foam); for (let i = 0; i < 5; i++) tube([s * (0.035 + i * 0.025), 0, 0], [s * (0.04 + i * 0.025), 0, 0], 0.0182, 0.0182, c1); tube([s * 0.15, 0, 0], [s * 0.178, 0, 0], 0.021, 0.019, dark); tube([s * 0.165, 0, 0], [s * 0.028, 0, -0.27], 0.0055, 0.0055, c1, 6); }
  tube([-0.02, 0, 0], [0.02, 0, 0], 0.013, 0.013, dark); tube([0, 0, -0.24], [0, 0, -0.27], 0.012, 0.026, c2, 12); tube([0, 0, -0.27], [0, 0, -0.35], 0.026, 0.026, c2, 12); tube([0, 0, -0.35], [0, 0, -0.38], 0.026, 0.01, c2, 12);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('dyed', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); g.dispose(); const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.62 }), p: N = positionLocal, fx = ropeFx(style, p.z.negate().add(p.x.abs()).mul(2), float(0), color, color2);
  if (fx) { const on: N = attribute('dyed', 'float'); mat.vertexColors = false; mat.colorNode = mix(attribute('color', 'vec3') as N, fx.col, on); if (fx.glow) mat.emissiveNode = fx.glow.mul(on).mul(0.6); if (fx.metal) { mat.metalnessNode = on.mul(fx.metal); mat.roughnessNode = mix(float(0.62), float(fx.rough!), on); } }
  const m = new THREE.Mesh(f, mat); m.castShadow = true; m.frustumCulled = false; return m;
}
export class Rope {
  mesh: THREE.Mesh; readonly to: N = uniform(new THREE.Vector3(0, 0, -1)); readonly sag: N = uniform(0); readonly wave: N = uniform(0); readonly eye: N = uniform(new THREE.Vector3()); readonly px: N = uniform(0.0012); private readonly t: N = uniform(0);
  constructor(color: number, color2: number, style = '') {
    const S = 40, R = 5, P: number[] = [], I: number[] = []; for (let i = 0; i <= S; i++) for (let j = 0; j < R; j++) P.push(i / S, (j / R) * Math.PI * 2, 0); for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + ((j + 1) % R); I.push(a, b, a + R, b, b + R, a + R); }
    const g = new THREE.BufferGeometry(); g.setAttribute('rp', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.7 }), rp: N = attribute('rp', 'vec3'), t: N = rp.x, d: N = normalize(this.to), u: N = normalize(cross(d, vec3(0, 1, 0))), w: N = cross(u, d), c: N = (this.to as N).mul(t).add(vec3(0, -1, 0).mul(this.sag).mul(t.mul(float(1).sub(t)).mul(4))).add(u.mul(sin(t.mul(24).sub(this.t.mul(38))).mul(this.wave).mul(t.mul(float(1).sub(t)))));
    const o: N = u.mul((rp.y as N).cos()).add(w.mul((rp.y as N).sin())), rad: N = max(float(style === 'chain' ? 0.013 : 0.0065), length(c.sub(this.eye)).mul(this.px).mul(1.35).min(0.06)); /* never thinner than about three dots on the screen, or it breaks into dashes */ this.mesh = new THREE.Mesh(g, m); m.positionNode = c.add(o.mul(rad)); m.normalNode = transformNormalToView(o); const L: N = length(this.to), far: N = smoothstep(5, 12, length(c.sub(this.eye))), k: N = mix(smoothstep(0.42, 0.58, (t.mul(L).mul(9).add(rp.y.div(6.2832)) as N).fract().sub(0.5).abs().mul(2)), float(0.5), far); /* far off the strands are smaller than a dot of the screen and broke the rope into dashes */ m.colorNode = mix(vec3((uniform as N)(new THREE.Color(color))), vec3((uniform as N)(new THREE.Color(color2))), k.mul(0.55)); const fx = ropeFx(style, t.mul(L), rp.y.div(6.2832), color, color2); if (fx) { m.colorNode = fx.col; if (fx.glow) m.emissiveNode = fx.glow; m.roughness = fx.rough ?? 0.7; m.metalness = fx.metal ?? 0; } this.mesh.frustumCulled = false; this.mesh.castShadow = true; 
  }
  set(time: number) { this.t.value = time; }
}

/** The Shield power-up: a soap bubble round the rider. Always in the scene, only tiny while there is none, so nothing is built in the middle of a ride. */
function bubbleMesh() {
  const m = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })) as any, rim = float(1).sub(normalView.z.abs()).clamp(0, 1) as any, w = sin(positionLocal.y.mul(5).add(positionLocal.x.mul(3)).add((G.time as any).mul(1.6))).mul(0.5).add(0.5) as any;
  m.colorNode = mix(vec3(0.25, 0.75, 1), vec3(0.95, 0.5, 0.95), w).mul(rim.pow(2.2).mul(1.5).add(0.06)).mul(float(1).sub(rim).smoothstep(0.02, 0.2)) /* fades out just before its edge, which nothing else would smooth */.mul(mix(float(1), float(0.17), (G.night as any).mul(1.8).clamp(0, 1))); /* the eye opens at night */ m.opacityNode = float(1);
  const b = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), m); b.scale.setScalar(0.001); b.castShadow = b.receiveShadow = false; b.frustumCulled = false; b.renderOrder = 20; return b;
}
export class Rider implements RenderModule {
  private bubble = bubbleMesh(); private puff = 0;
  parts!: RiderParts; rig!: Rig; anim!: Animator; def!: RideDef; readonly opts: RiderOptions; ride!: THREE.Group; private board!: THREE.Group; private handle!: THREE.Mesh; private rope!: Rope; private doll = new Ragdoll(); private falling = false; private bumpers = new Bumpers(); private fly = new Flyer(); private hatFly = new Flyer(); private hat: THREE.Mesh | null = null; private hatC = new THREE.Vector3(); private chains: Chain[] = []; private wet = 0.35;
  private st!: AnimState; private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3(); private q = new THREE.Quaternion(); private m = new THREE.Matrix4(); private s = new THREE.Vector3(1, 1, 1); private hq = new THREE.Quaternion(); private look: RiderLook; private seed = 1; private shift = 0; private extra: ((v: View, r: Rider) => void) | null = null;
  /** World position of the body, also during a wipeout. The camera and the driver can follow it. */ readonly where = new THREE.Vector3();
  private swap: FarSwap | null = null; private boots: Boots | null = null; private skis: Skis | null = null;
  constructor(o: RiderOptions = {}) { this.opts = o; if (URLP.has('ride')) o.ride ??= URLP.get('ride') as RideId; this.look = o.look ?? LOADOUT?.look ?? NEUTRAL; }
  async init(ctx: Ctx) {
    const cls: Partial<Record<string, RideId>> = { ski: 'woodskis', board: 'proboard', knee: 'kneeboard', skate: 'wakeskate', foot: 'barefoot', foil: 'hydrofoil', hover: 'hoverboard', heavy: 'couch', shark: 'shark' }, id = this.opts.ride ?? LOADOUT?.ride ?? cls[ctx.sim.cls] ?? 'proboard', rope = this.opts.rope ?? LOADOUT?.rope ?? { color: 0xffe14a, color2: 0x222222 }; this.def = rideDef(id); this.seed = ctx.seed;
    const [parts, ride] = await Promise.all([buildRider(this.look, { hash: ctx.quality.taa, run: true }), loadRide(id, { graphic: this.opts.graphic ?? (URLP.get('graphic') ?? undefined) ?? (LOADOUT?.graphic ? BOARD_GRAPHICS[LOADOUT.graphic]?.id : undefined), bare: hasBoots(id) })]);
    this.parts = parts; this.rig = new Rig(parts); this.anim = new Animator(this.rig, this.def, this.look.goofy, this.look.celebration); this.anim.seed = ctx.seed; this.ride = ride; Object.assign(this.anim.dim, rideDims(ride)); if (ride.userData.displayOnly) ride.visible = false;
    this.board = new THREE.Group(); this.board.matrixAutoUpdate = false; this.board.add(ride); this.handle = handleMesh(rope.color, rope.color2, rope.style); this.rope = new Rope(rope.color, rope.color2, rope.style); ctx.scene.add(parts.group, this.board, this.handle, this.rope.mesh, this.bubble);
    const R = this.rig, h1 = R.id.hair1, h2 = R.id.hair2, d1 = R.id.dyn1; this.chains = [new Chain(R, [h1, h2], R.rest[h2].clone().add(this.a.set(0, -0.16, 0.05)), 130, 0.35, looseHair(this.look.hair.id))]; if (parts.swings.cape) { const k = R.id.cape1; this.chains.push(new Chain(R, [k, k + 1, k + 2], R.rest[k + 2].clone().multiplyScalar(2).sub(R.rest[k + 1]), 70, 0.4, 0.45)); } if (parts.swings.tail) this.chains.push(new Chain(R, [d1, d1 + 1, d1 + 2], R.rest[d1 + 2].clone().multiplyScalar(2).sub(R.rest[d1 + 1]), 190, 0.3));
    this.boots = hasBoots(id) ? await Boots.make(parts, R, this.def, this.look.goofy) : null; if (this.boots) this.board.add(this.boots.mesh); if (id === 'woodskis' || id === 'trickskis') this.skis = new Skis(this.board); this.swap = new FarSwap(parts, ctx.camera); this.extra = (parts as any).tick ?? null;
    if (parts.gear && parts.loose) { this.hat = new THREE.Mesh(parts.gear.geometry, parts.gear.material); this.hat.matrixAutoUpdate = false; this.hat.matrix.makeScale(0, 0, 0); this.hat.frustumCulled = false; this.hatC.copy(R.rest[R.id.head]).add(this.a.set(0, 0.12, 0)); ctx.scene.add(this.hat); }
  }
  reset(ctx: Ctx) { this.seed = this.anim.seed = ctx.seed; this.getUp(); this.anim.reset(); for (const c of this.chains) c.reset(); this.wet = 0.35; }
  private getUp() { this.falling = false; this.boots?.wear(true); this.fly.on = this.hatFly.on = false; if (this.parts.gear) this.parts.gear.visible = true; this.hat?.matrix.makeScale(0, 0, 0); for (const c of this.chains) c.reset(); }
  onEvent(e: SimEvent, v: View, ctx: Ctx) {
    void v; if (e.t === 'land') { const big = e.trick.grade === 'perfect' || !!e.trick.sig || Math.abs(e.trick.flip) > 1; this.anim.landed(e.trick.grade !== 'sketchy' && (Math.abs(e.trick.spin) >= 180 || e.trick.flip !== 0 || big), big && (Math.abs(e.trick.spin) > 180 || e.trick.flip !== 0 || !!e.trick.sig)); this.wet = Math.min(1, this.wet + 0.25); }
    if (e.t === 'near' || e.t === 'saved') this.anim.landed(true, false); if (e.t === 'item' || e.t === 'secret') this.anim.celebrate(1.3); if (e.t === 'fall') this.fall(ctx, e.why); if (e.t === 'respawn') { this.getUp(); this.anim.getUp(); }
  }
  private fall(ctx: Ctx, why: string) {
    const f = ctx.sim.fallV, sd = (this.seed * 7919 + Math.floor(ctx.sim.distance * 13)) >>> 0, r = (k: number) => ((Math.imul(sd ^ (k * 0x9e3779b1), 0x85ebca6b) >>> 8) & 0xffff) / 65535; this.falling = true; this.bumpers.gather(ctx.sim); this.doll.bump = this.fly.bump = this.bumpers; this.boots?.wear(false); this.wet = 1; fallStart(sd, why, ctx.sim, this.a, this.b, this.cause);
    this.doll.start(this.rig, this.parts.group, this.a, this.b, sd, this.look.wipeout, this.cause); this.board.matrix.decompose(this.c, this.q, this.s); this.b.copy(this.a).multiplyScalar(0.8); this.b.x += (r(5) - 0.5) * 7; this.b.y += 2.4 + r(6) * 2.5; if (!this.ride.userData.displayOnly) this.fly.launch(this.c, this.q, this.b, this.a.set((r(7) - 0.5) * 16, (r(8) - 0.5) * 12, (r(9) - 0.5) * 16)); this.s.set(1, 1, 1);
    if (this.hat && this.parts.gear) { const g = this.parts.group, h = this.rig.id.head; this.q.copy(g.quaternion).multiply(this.rig.q[h]); this.a.set(0, 0.12, 0).applyQuaternion(this.rig.q[h]).add(this.rig.pos[h]).applyQuaternion(g.quaternion).add(g.position); this.hatFly.launch(this.a, this.q, this.c.set(f.x + (r(10) - 0.5) * 5, f.y + 4 + r(11) * 3, -f.d * 0.55), this.b.set((r(12) - 0.5) * 20, (r(13) - 0.5) * 14, (r(14) - 0.5) * 20)); this.parts.gear.visible = false; }
  }
  private cause = { trip: 0, yaw: 0, flip: 0 };
  /** Moves a body or a face influence onto the meshes. */
  private faces: THREE.SkinnedMesh[] = [];
  private face(x: readonly number[]) { if (!this.faces.length) this.faces.push(this.parts.body, this.parts.hair); for (const o of this.faces) { const m = o.morphTargetInfluences; if (m) for (let i = 0; i < 5; i++) m[i] = x[i]; } }
  update(v: View, ctx: Ctx) {
    const r = v.rider, P = this.parts, g = P.group, A = this.anim, dt = v.dt; if (!this.st) this.st = { speed: v.speed, popIn: 9, r, dt, time: 0, boatTow: v.boat.tow }; this.puff = damp(this.puff, r.shield && !this.falling ? 1 : 0, 9, dt); this.bubble.position.copy(this.where); this.bubble.scale.setScalar(Math.max(0.001, this.puff * (1.28 + 0.03 * Math.sin(v.time * 3)))); this.st.dt = dt; this.st.speed = v.speed; this.st.popIn = r.mode === 'water' ? takeoffIn(r.u, r.vu, r.d, v.boat.d - 3.2 - r.d, v.speed, r.load > 0.15, ctx.sim.world.features) : 9; this.st.time = v.time;
    if (this.falling) {
      this.doll.boat.copy(v.boat.pos); this.doll.step(dt, ctx.waterY); this.doll.apply(this.rig, g); this.fly.step(dt, ctx.waterY, 0.02); this.hatFly.step(dt, ctx.waterY, 0.02); if (this.fly.on) { this.board.matrix.compose(this.fly.p, this.fly.q, this.s); this.skis?.part(dt); } if (this.hat && this.hatFly.on) { this.hat.matrix.compose(this.hatFly.p, this.hatFly.q, this.s).multiply(this.m.makeTranslation(-this.hatC.x, -this.hatC.y, -this.hatC.z)); }
      const x = A.expr, calm = Math.min(1, this.doll.settled); x[0] = damp(x[0], 0, 9, dt); x[1] = damp(x[1], 0, 9, dt); x[3] = damp(x[3], 1 - calm, 12, dt); x[2] = damp(x[2], calm * 0.8, 6, dt); x[4] = 0; this.face(x);
      this.b.set(v.boat.stern.x - v.boat.tow.x, 0, 0); this.shift = Math.min(18, this.shift + dt * 14); const hz = v.boat.stern.z + 15.5; this.a.set(v.boat.stern.x + (this.handle.position.x - v.boat.stern.x) * Math.exp(-dt * 0.7), 0, hz); this.a.y = ctx.waterY(this.a.x, this.a.z) + 0.05 + 0.12 * Math.abs(Math.sin(v.time * 6)); this.handle.position.lerp(this.a, 1 - Math.exp(-dt * 5)); this.handle.quaternion.slerp(this.q.setFromAxisAngle(this.b.set(0, 0, 1), Math.sin(v.time * 5) * 0.5), 1 - Math.exp(-dt * 6)); this.where.copy(g.position);
    } else {
      this.shift = 0; A.update(this.st); g.position.copy(A.groupP); g.quaternion.copy(A.groupQ); this.face(A.expr); this.m.compose(g.position, g.quaternion, this.s); this.board.matrix.multiplyMatrices(this.m, A.rideM); this.skis?.follow(A);
      this.hq.copy(g.quaternion).multiply(A.handleQ); this.a.copy(A.handle).applyQuaternion(g.quaternion).add(g.position); this.handle.position.copy(this.a); this.handle.quaternion.copy(this.hq); this.where.copy(this.a.set(0, 1, 0).applyQuaternion(g.quaternion)).add(g.position);
    }
    const wind = v.speed * v.speed * 0.045 * (this.falling ? 0.1 : 1); for (const c of this.chains) c.update(this.rig, g, dt, wind, v.time); this.extra?.(v, this); this.rig.write(); if (!this.falling && this.boots) { this.boots.wear(!A.barefooted); if (this.skis) this.boots.follow(this.rig, A.skiQ, A.skiP); else this.boots.follow(this.rig, A.rideQ, A.rideP); }
    // rope from the front of the handle to the boat
    this.a.set(0, 0, -0.37).applyQuaternion(this.handle.quaternion).add(this.handle.position); this.rope.mesh.position.copy(this.a); (this.rope.to.value as THREE.Vector3).copy(v.boat.tow).sub(this.a); const slack = this.falling ? 0.55 : r.mode === 'air' ? 0.22 : 0.3 * (1 - r.tension) + 0.04; this.rope.sag.value = damp(this.rope.sag.value, slack, 5, dt || 0.001); this.rope.wave.value = damp(this.rope.wave.value, r.mode === 'air' ? 0.05 : 0.02 + 0.05 * r.landImpact, 6, dt || 0.001); this.rope.set(v.time); { const cam = ctx.camera as THREE.PerspectiveCamera; (this.rope.eye.value as THREE.Vector3).copy(cam.position).sub(this.a); this.rope.px.value = (1.1 * Math.tan((cam.fov * Math.PI) / 360) * 2) / Math.max(360, innerHeight); }
    this.wet = damp(this.wet, this.falling ? 1 : 0.42 + 0.2 * Math.abs(r.edge), this.falling ? 6 : 0.25, dt); P.uni.wet.value = this.wet; this.swap?.at(this.hatFly.on ? 0 : lensDistance(ctx.camera as THREE.PerspectiveCamera, g.position));
  }
  dispose() { this.swap?.dispose(); this.skis?.dispose(); this.boots?.dispose(); this.parts.dispose(); this.parts.atlas.dispose(); this.ride.userData.dispose?.(); for (const o of [this.board, this.handle, this.rope.mesh, this.hat, this.bubble]) o?.removeFromParent(); this.bubble.geometry.dispose(); this.bubble.material.dispose(); this.handle.geometry.dispose(); (this.handle.material as THREE.Material).dispose(); this.rope.mesh.geometry.dispose(); (this.rope.mesh.material as THREE.Material).dispose(); }
}
