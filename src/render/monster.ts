// Old Hollowback. The simulation (sim/monster.ts) lays ramps, rails and a tail in the water; this draws one endless body through them,
// a head that hunts alongside, and the shadow that comes first.
import * as THREE from 'three/webgpu';
import { Fn, attribute, bumpMap, dot, float, floor, fract, fwidth, length, mix, mx_noise_float, normalView, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, uv, varying, vec2, vec3 } from 'three/tsl';
import type { Ctx, RenderModule, View } from './types.ts';
import { Land } from './landHeight.ts';
import { RISE, risen } from './signplace.ts';
import { River, archSpan, leapAt, monsterActs, neckLane, planLeap, type Act, type Leap, type Spot3 } from './eventPaths.ts';
import type { Feature } from '../sim/world.ts';
import { damp, smoothstep as ss, mulberry32 } from '../core/rng.ts';
import { G, skyIrradiance } from './shared.ts';
import { Puffs, hash, pack, still } from './fx.ts';
type N = any;

/** Overlapping scales, n across the body: three staggered rows can cover a point, the nearest one on top wins. */
const scales = (q: N) => { const cell = (o: number) => { const r = floor(q.y).add(o), x = fract(q.x.add(r.mul(0.5))).sub(0.5), y = q.y.sub(r), d = length(vec2(x.mul(1.12), y.sub(0.15))) as N; return smoothstep(0.98, 0.7, d).mul(float(0.55).add(y.mul(0.35)).sub(x.mul(x).mul(1.2))) as N; }; return cell(0).max(cell(-1).mul(0.62)) as N; };
/** How far apart scales of this size still are on the screen: 1 near, 0 where they would only shimmer. */
const near = (q: N) => float(1).sub(smoothstep(0.2, 0.65, fwidth(q.y))) as N;
const ROUND = 6.283 * 1.6; // uv.x once round the body; whole numbers of scales have to fit in it, or a seam runs down the ridge
/** The skin. body: the coils and neck, which wear saddles, big back plates and lather at the waterline; the head brings its own colours. */
function hide(body: boolean): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }), t = varying(attribute('tint', 'vec4') as N) as N, k = varying(attribute('matl', 'vec4') as N) as N, base = t.rgb.mul(t.rgb) as N, lum = dot(base, vec3(0.3, 0.6, 0.1)) as N, U = uv() as N;
  const flesh = float(1).sub(smoothstep(0.03, 0.09, base.r.sub(base.g))), q = U.mul(body ? vec2(20 / ROUND, 1.75) : vec2(2.9, 2.5)), Q = U.mul(vec2(8 / ROUND, 0.62)), skin = body ? k.z : float(1).sub(smoothstep(0.16, 0.3, lum)).mul(flesh) as N, on = skin.mul(near(q)) as N;
  const h = (Fn as N)(() => scales(q))() as N, big = mx_noise_float((positionWorld as N).mul(0.35) as N) as N, rim = float(1).sub(dot(normalView as N, positionViewDirection as N).abs()).pow(3) as N, sheen = mix(vec3(0.02, 0.5, 0.45), vec3(0.42, 0.12, 0.6), big.mul(0.7).add(rim).clamp(0, 1));
  let col = base.mul(mix(float(1), h.mul(1.7).add(0.25), on)) as N, bump = h.mul(0.055).mul(on) as N, foam = float(0) as N, deep = float(1) as N, rough = mix(float(0.34), float(0.52), h) as N;
  if (body) {
    const ac = U.x.min(float(ROUND).sub(U.x)).div(ROUND / 2) as N, H = (Fn as N)(() => scales(Q))() as N, plate = smoothstep(0.62, 0.42, ac).mul(near(Q)).mul(k.z) as N; // 0 on the ridge, 1 under the belly
    const wob = mx_noise_float(vec3(U.x.mul(0.9), U.y.mul(0.8), 3)) as N, saddle = smoothstep(-0.25, 0.35, (sin as N)(U.y.mul(2.05).add(ac.mul(5.5)).add(wob.mul(0.9)))) as N;
    const back = mix(vec3(0.007, 0.026, 0.03), vec3(0.022, 0.1, 0.092), saddle).mul(wob.mul(0.5).add(1)) as N, belly = vec3(0.4, 0.42, 0.32).mul(saddle.mul(0.25).add(0.75)) as N, paint = mix(back, belly, smoothstep(0.56, 0.74, ac.add(wob.mul(0.06)))) as N;
    col = mix(base, paint.mul(mix(float(1), h.mul(1.7).add(0.25), near(q))).mul(mix(float(1), H.mul(1.5).add(0.35), plate)), k.z) as N; bump = bump.add(H.mul(0.16).mul(plate)) as N; rough = mix(rough, float(0.6), saddle.mul(0.5)) as N;
    const P = positionWorld as N, l1 = mx_noise_float(vec3(P.x.mul(1.7), P.y.mul(1.1).sub((G.time as N).mul(0.9)), P.z.mul(1.7))) as N; foam = smoothstep(0.42, 0.05, P.y.add(l1.mul(0.4))).mul(smoothstep(-0.55, -0.1, P.y)).mul(smoothstep(-0.55, 0.1, l1.add(smoothstep(0.35, -0.1, P.y).mul(0.6)))) as N; // lather where it leaves the water
    deep = (P.y as N).min(0).mul(0.75).exp() as N; // the water swallows what dives, so no end of a coil shows
  }
  m.colorNode = mix(col.mul(big.mul(0.35).add(1)).add(sheen.mul(on).mul(rim.mul(0.3).add(0.012))), vec3(0.78, 0.84, 0.84), foam).mul(deep) as N;
  m.normalNode = bumpMap(bump.add(big.mul(0.03)) as N) as N; m.roughnessNode = mix(rough, float(0.9), foam) as N; m.metalnessNode = float(0) as N; m.aoNode = t.a as N;
  if (body) m.specularIntensityNode = mix(float(0.12), float(0.42), h.mul(near(q)).add(big.mul(0.4)).clamp(0, 1)).mul(float(1).sub(foam)) as N; // wet glints on the scales; a full mirror at a flat angle turned the back into a silver cup
  const pulse = (sin as N)(U.y.mul(0.8).sub((G.time as N).mul(3.6))).mul(0.45).add(0.65);
  m.emissiveNode = base.mul(k.y).mul((G.night as N).mul(6).add(2.6)).mul(pulse).add(vec3(0.02, 0.09, 0.08).mul(rim).mul((skyIrradiance(vec3(0, 1, 0)) as N).add(0.05))).mul(float(1).sub(foam)).mul(deep) as N; return m;
}

const A = 30, p0 = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), n = new THREE.Vector3(), c0 = new THREE.Vector3();
/** One stretch of body. shape() is asked for the spine's top line, half width and up direction. */
class Coil {
  mesh: THREE.Mesh; g = new THREE.BufferGeometry(); f: Feature | null = null; rise = 0; d = 0; wet = false; private pos: Float32Array; private nor: Float32Array; private uvs: Float32Array; private tint: Uint8Array; readonly seg: number;
  pts: THREE.Vector3[]; ups: THREE.Vector3[]; rad: Float32Array; flat = 0.55; fin = 0.8; box: Float32Array;
  constructor(mat: THREE.Material, seg: number) {
    this.seg = seg; const nv = (seg + 1) * (A + 1) + (seg + 1) * 4, I: number[] = [], w = A + 1; this.pos = new Float32Array(nv * 3); this.nor = new Float32Array(nv * 3); this.uvs = new Float32Array(nv * 2); this.tint = new Uint8Array(nv * 4); const matl = new Uint8Array(nv * 4);
    for (let j = 0; j < seg; j++) for (let i = 0; i < A; i++) { const a = j * w + i; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const o = (seg + 1) * w; for (let j = 0; j < seg; j++) for (const s of [0, 2]) { const a = o + j * 4 + s; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    const put = (v: number, r: number, g: number, b: number, ao: number, e: number) => { this.tint[v * 4] = Math.sqrt(r) * 255; this.tint[v * 4 + 1] = Math.sqrt(g) * 255; this.tint[v * 4 + 2] = Math.sqrt(b) * 255; this.tint[v * 4 + 3] = ao * 255; matl[v * 4 + 1] = e * 255; matl[v * 4 + 2] = v < o && !e ? 255 : 0; };
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= A; i++) { const th = (i / A) * Math.PI * 2, up = Math.cos(th), side = Math.abs(Math.sin(th)), k = ss(-0.1, -0.75, up), band = 0.75 + 0.25 * Math.sin(j * 0.9) * side, spot = (i === Math.round(A * 0.27) || i === Math.round(A * 0.73)) && j % 4 === 1; if (spot) put(j * w + i, 0.12, 1, 0.75, 1, 0.9); else put(j * w + i, (0.03 + 0.03 * side) * band + 0.38 * k, (0.062 + 0.08 * side) * band + 0.4 * k, (0.066 + 0.07 * side) * band + 0.3 * k, 0.55 + 0.45 * ss(-1, 0.4, up), 0); }
    for (let j = 0; j <= seg; j++) for (let s = 0; s < 4; s++) { const tip = s & 1; put(o + j * 4 + s, tip ? 0.05 : 0.02, tip ? 0.42 : 0.09, tip ? 0.36 : 0.085, 1, tip ? 0.16 : 0.02); }
    const B = (a: ArrayLike<number> & ArrayBufferView, k: number, nrm = false) => new THREE.BufferAttribute(a as any, k, nrm); this.g.setAttribute('position', B(this.pos, 3)); this.g.setAttribute('normal', B(this.nor, 3)); this.g.setAttribute('uv', B(this.uvs, 2)); this.g.setAttribute('tint', B(this.tint, 4, true)); this.g.setAttribute('matl', B(matl, 4, true)); this.g.setIndex(I);
    this.mesh = new THREE.Mesh(this.g, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.userData.solid = true; /* see warm.ts */ this.pts = Array.from({ length: seg + 1 }, () => new THREE.Vector3()); this.ups = Array.from({ length: seg + 1 }, () => new THREE.Vector3(0, 1, 0)); this.rad = new Float32Array(seg + 1); this.box = new Float32Array(seg + 1).fill(1);
  }
  /** Rebuilds the skin from pts / ups / rad. Cheap enough for the neck to do it every frame. */
  skin() {
    const { pts, ups, rad, seg, pos, nor, uvs } = this, w = A + 1, o = (seg + 1) * w; let L = 0;
    for (let j = 0; j <= seg; j++) {
      const p = pts[j], R = rad[j]; T.subVectors(pts[Math.min(j + 1, seg)], pts[Math.max(j - 1, 0)]).normalize(); U.copy(ups[j]).addScaledVector(T, -ups[j].dot(T)).normalize(); S.crossVectors(T, U); if (j) L += p.distanceTo(pts[j - 1]); c0.copy(p).addScaledVector(U, -R);
      const ez = 1 - this.flat * this.box[j];
      for (let i = 0; i <= A; i++) {
        const th = (i / A) * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), as = Math.abs(s), ac = Math.abs(c), ex = c > 0 ? ez : 1, x = Math.sign(s) * as ** 0.86 * R * 1.02, y = Math.sign(c) * ac ** ex * R, v = (j * w + i) * 3;
        pos[v] = c0.x + S.x * x + U.x * y; pos[v + 1] = c0.y + S.y * x + U.y * y; pos[v + 2] = c0.z + S.z * x + U.z * y; n.set(0, 0, 0).addScaledVector(S, Math.sign(s) * as ** 1.14).addScaledVector(U, Math.sign(c) * ac ** (2 - ex)).normalize(); nor[v] = n.x; nor[v + 1] = n.y; nor[v + 2] = n.z; uvs[(j * w + i) * 2] = (i / A) * ROUND; uvs[(j * w + i) * 2 + 1] = L;
      }
      const jag = (L * 0.72) % 1, h = this.fin * (0.25 + 0.75 * jag ** 1.4) * Math.min(1, R);
      for (let q = 0; q < 2; q++) { const sg = q ? -1 : 1, v = (o + j * 4 + q * 2) * 3; p0.copy(c0).addScaledVector(S, sg * R * 0.97).addScaledVector(U, R * 0.5); pos[v] = p0.x; pos[v + 1] = p0.y; pos[v + 2] = p0.z; p0.addScaledVector(S, sg * h * 0.75).addScaledVector(U, h * 0.7).addScaledVector(T, -h * 0.55); pos[v + 3] = p0.x; pos[v + 4] = p0.y; pos[v + 5] = p0.z; n.copy(U).addScaledVector(S, -sg * 0.7).normalize(); for (const k of [0, 3]) { nor[v + k] = n.x; nor[v + k + 1] = n.y; nor[v + k + 2] = n.z; } const x = (o + j * 4 + q * 2) * 2; uvs[x] = 0; uvs[x + 1] = L; uvs[x + 2] = 0.4; uvs[x + 3] = L; }
    }
    for (const k of ['position', 'normal', 'uv']) this.g.attributes[k].needsUpdate = true;
  }
}

/** Long dark shape sliding under the surface. */
function shadowMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(1, 1, 60, 1).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), u = uv() as N;
  m.positionNode = still(() => { const p = positionGeometry as N; return vec3(p.x.mul(58), 0.06, p.z.mul(9).add((sin as N)(p.x.mul(13).sub((G.time as N).mul(2.2))).mul(float(0.55).sub(p.x)).mul(3.4))); });
  const x = u.x, y = u.y.sub(0.5).abs().mul(2), w = (sin as N)(x.pow(0.62).mul(3.14)).max(0).pow(0.6).mul(0.5).add(smoothstep(0.86, 0.93, x).mul(smoothstep(1, 0.95, x)).mul(0.22)), fl = smoothstep(0.1, 0.02, x).mul(0.75); m.opacityNode = float(1).sub(smoothstep(w.max(fl).mul(0.45), w.max(fl).add(0.05), y)).mul(0.8).mul(varying(attribute('fade', 'float') as N) as N) as N; m.colorNode = vec3(0.003, 0.012, 0.016) as N;
  g.setAttribute('fade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1)); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; return mesh;
}

export class SeaMonster implements RenderModule {
  g = new THREE.Group(); private mat!: THREE.MeshStandardNodeMaterial; private headMat!: THREE.MeshStandardNodeMaterial; private pool: Coil[] = []; private gate!: Coil; private neck!: Coil; private head = new THREE.Group(); private jaw!: THREE.Mesh; private shadow!: THREE.Mesh; private spray = new Puffs(260, { density: 0.9 });
  private seen: unknown = null; private todo: Feature[] = []; private t = 0; private k = 0; private open = 0; private warm = 0; private gateUp = 0; private hp = new THREE.Vector3(); private look = new THREE.Vector3(); private base = new THREE.Vector3(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  /** 0..1, how loud and close it is. For sound, camera shake and the driver's lines. */
  menace = 0; roaring = false; private land!: Land; private river!: River; private gateD = -1; private span = 0; private acts: Act[] = []; private act: Act | null = null; private plan: Leap | null = null; private leapT = 0; private last = false; private up = 0; private rnd: () => number = Math.random; private lane = { foot: 0, head: 0 }; private pt: Spot3 = { d: 0, u: 0, y: 0 }; private wet = false; private from = 1; private sideA = 1; private footU = 0; private headU = 20; private duck = 0;
  async init(ctx: Ctx) {
    this.land = new Land(ctx.map.id, ctx.seed); this.river = new River(this.land); const w = await pack('monster.bin'); this.mat = hide(true); this.headMat = hide(false); for (let i = 0; i < 14; i++) { const c = new Coil(this.mat, 110); this.pool.push(c); this.g.add(c.mesh); } this.gate = new Coil(this.mat, 110); this.neck = new Coil(this.mat, 44); this.neck.flat = 0.12; this.gate.flat = 0.2; this.g.add(this.gate.mesh, this.neck.mesh);
    const h = new THREE.Mesh(w.get('head')!.lods[0], this.headMat); this.jaw = new THREE.Mesh(w.get('jaw')!.lods[0], this.headMat); h.castShadow = this.jaw.castShadow = true; h.frustumCulled = this.jaw.frustumCulled = false; /* or its shader is only made when it first shows, and the neck stands there without it */ this.jaw.position.set(0, -0.25, 0.7); this.head.add(h, this.jaw); this.head.scale.setScalar(1.55); this.head.visible = false; this.shadow = shadowMesh(); this.g.add(this.head, this.shadow, this.spray.mesh); ctx.scene.add(this.g);
  }
  reset(ctx?: Ctx) { if (ctx && ctx.seed !== this.land.seed) { this.land = new Land(ctx.map.id, ctx.seed); this.river = new River(this.land); } this.act = null; this.plan = null; this.last = false; this.up = 0; this.seen = null; this.todo.length = 0; for (const c of this.pool) { c.f = null; c.mesh.visible = false; } this.gate.mesh.visible = this.neck.mesh.visible = this.head.visible = this.shadow.visible = false; this.menace = 0; }

  private shape(c: Coil, f: Feature, ctx: Ctx) {
    c.f = f; c.rise = 0; c.box.fill(1); c.wet = false; c.d = f.d; const S_ = c.seg, X = (d: number) => ctx.sim.path.centre(d) + f.u;
    for (let j = 0; j <= S_; j++) {
      const s = j / S_, p = c.pts[j], up = c.ups[j].set(0, 1, 0);
      if (f.kind === 'ramp') { const d = f.d - f.len / 2 - 9 + s * (f.len + 19), a = d - (f.d - f.len / 2), t = a / f.len; let y: number; if (t < 0) y = 0.095 * a - 0.055 * a * a; else if (t <= 1) y = f.h * (0.35 * t + 0.65 * t * t); else { const e = a - f.len; y = f.h + ((f.h * 1.65) / f.len) * e - 0.135 * e * e; } p.set(X(d), y, -(d - f.d)); const e = Math.max(0, -a / 9, (a - f.len) / 10); c.rad[j] = 2.3 * (1 - 0.35 * e) * Math.sqrt(Math.max(0.0004, 1 - e ** 6)); c.box[j] = 1 - ss(0.05, 0.6, e); }
      else if (f.kind === 'rail') { const L = f.len + 18, a = (s - 0.5) * L, e = Math.max(0, Math.abs(a) - f.len / 2); p.set(X(f.d + a) + (e > 0 ? Math.sin(e * 0.2) * 0.6 : 0), f.h - 0.075 * e * e, -a); c.rad[j] = (1.35 + 0.25 * Math.sin(s * Math.PI)) * Math.sqrt(Math.max(0.0004, 1 - (e / 9) ** 6)); }
      else { const y = -4 + s * 11.4, b = Math.max(0, y) / 7.4; p.set(X(f.d) + Math.sin(b * 2.6) * 0.7, y, -b * b * 1.6 + 0.9); up.set(0, 0.3, 1).normalize(); c.rad[j] = 1.25 * (1 - b * 0.82) + 0.05; }
    }
    c.flat = f.kind === 'ramp' ? 0.72 : f.kind === 'rail' ? 0.42 : 0.1; c.fin = f.kind === 'solid' ? 2.4 : f.kind === 'ramp' ? 1.0 : 0.85; c.skin(); c.mesh.position.set(0, -9, -f.d); c.mesh.visible = true;
  }
  private splash(x: number, y: number, z: number, n_: number, sp: number, size: number) { for (let i = 0; i < n_; i++) { const a = hash(this.t * 7 + i * 1.3) * 6.283, b = hash(this.t * 3 + i * 2.1); this.spray.spawn(x + Math.cos(a) * size * 0.4, y, z + Math.sin(a) * size * 0.4, Math.cos(a) * sp * 0.45, sp * (0.5 + b), Math.sin(a) * sp * 0.45, size * (0.6 + b * 0.7), 1.3 + b * 0.8, 0.85); } }

  update(v: View, ctx: Ctx) {
    if (this.warm < 10) { this.warm++; const on = this.warm < 10; this.pool[0].mesh.visible = this.head.visible = this.shadow.visible = on; if (on) { this.head.position.set(0, -60, -v.rider.d - 40); this.pool[0].mesh.position.set(0, -80, -v.rider.d); } }
    const M = ctx.sim.monster; if (!M || M.phase === 'waiting') { this.menace = 0; if (this.spray.live) this.spray.update(v.dt, 8, 1); return; }
    this.t += v.dt; const rd = v.rider.d;
    if (this.seen !== M) {
      this.reset(); this.seen = M; this.t = 0; this.k = 0; this.gateUp = 0; for (const f of M.parts) this.todo.push(f); this.rnd = mulberry32(M.seed ^ 0x2f19); this.acts = monsterActs(M.seed, (M.to - M.from) / Math.max(8, v.speed)); this.from = this.rnd() < 0.6 ? 1 : -1;
      this.gateD = -1; if (this.rnd() < 0.8) for (const g of M.gates) { const sp = archSpan(this.river, g); if (sp) { this.gateD = g; this.span = sp; break; } } // it arches over only where the river is wide enough
      if (this.gateD > 0) { const c = this.gate, sp = this.span, hi = 20 + sp * 0.26; for (let j = 0; j <= c.seg; j++) { const q = (j / c.seg) * 2 - 1, y = hi * Math.max(0, 1 - q * q) ** 0.62 - 4 - (Math.abs(q) > 0.98 ? 3 : 0); c.pts[j].set(ctx.sim.path.centre(this.gateD) + q * sp, y, Math.sin(q * 2.4) * 3); c.ups[j].set(q * 1.1, 1, 0).normalize(); c.rad[j] = 2.5; } c.fin = 1.7; c.skin(); }
    }
    if (this.todo.length) { const c = this.pool.find((q) => !q.f); if (c) this.shape(c, this.todo.shift()!, ctx); } // one per frame
    const chase = M.phase === 'chase', done = M.phase === 'done'; if (chase || (done && this.plan)) this.k += v.dt;
    // the shadow slides under the boat before anything breaks the surface
    const st = this.t; this.shadow.visible = st < 9.5 && !done; if (this.shadow.visible) { const d = this.from > 0 ? rd - 40 + st * 15 : rd + 110 - st * 14, w = Math.sin(st * 0.5) * 7 - 2, u = Math.max(5.5 - this.river.least(d - 28, d + 28, -1), Math.min(w, this.river.least(d - 28, d + 28, 1) - 5.5)), x = ctx.sim.path.centre(d) + u; this.shadow.position.set(x, ctx.waterY(x, -d) + 0.24, -d); this.shadow.rotation.y = Math.PI / 2 - ctx.sim.heading(d) + Math.cos(st * 0.5) * 0.12; const f = this.shadow.geometry.attributes.fade as THREE.BufferAttribute, e = ss(0, 1.5, st) * (1 - ss(7.5, 9.5, st)); (f.array as Float32Array).fill(e); f.needsUpdate = true; if (hash(st * 71) < 0.3) this.spray.spawn(x + (hash(st) - 0.5) * 5, 0.1, -d - 24, 0, 0.8, 0, 3.5, 1.4, 0.35); }
    for (const c of this.pool) {
      const f = c.f; if (!f) continue; const dd = f.d - rd; if (dd < -46) { c.f = null; c.mesh.visible = false; continue; }
      const up = done && dd > 0 ? 0 : risen(dd), was = c.rise; c.rise = damp(c.rise, up, RISE, v.dt); if (dd < 40 && up > 0.9) c.rise = Math.max(c.rise, 0.985); const lift = ctx.sim.liftOf(f, f.d), sl = Math.atan(ctx.sim.liftSlope), low = f.kind === 'solid' ? 9 : 7; c.mesh.position.y = lift - low * (1 - c.rise) * (c.rise > 0.984 ? 0 : 1); c.mesh.rotation.x = sl; c.mesh.visible = c.rise > 0.03;
      if (c.rise > 0.05 && c.rise < 0.9 && c.rise > was && hash(this.t * 53 + f.d) < 0.75) { const x = ctx.sim.path.centre(f.d) + f.u, a = hash(this.t * 19 + f.d); this.spray.spawn(x + (a - 0.5) * 6, 0.3, -f.d + (hash(this.t * 23) - 0.5) * (f.len || 5), (a - 0.5) * 3, 3 + a * 4, 0, 3 + 2 * a, 1.5, 0.75); }
    }
    if (this.gateD > 0) { const c = this.gate, D = this.gateD, dd = D - rd, want = dd < 95 && dd > -30 && !done ? 1 : 0, C = ctx.sim.path.centre(D), hi = 20 + this.span * 0.26; if (want && this.gateUp < 0.02) this.splash(C + this.span - 1, 0.5, -D, 14, 9, 6); this.gateUp = damp(this.gateUp, want, want ? 1.5 : 1.2, v.dt); c.mesh.visible = this.gateUp > 0.01; c.mesh.position.set(0, -34 * (1 - ss(0, 0.93, this.gateUp)) + Math.sin(this.t * 1.1) * 0.5, -D); if (this.gateUp > 0.3 && dd > -12) { const a = hash(this.t * 41) * 2 - 1; if (Math.abs(a) < 0.93) this.spray.spawn(C + a * this.span, (hi * (1 - a * a) ** 0.62 - 9) * ss(0, 0.93, this.gateUp), -D + (hash(this.t * 13) - 0.5) * 3, 0, -1, 0, 1.8, 2, 0.4); } }
    this.hunt(v, ctx, M.to); this.spray.update(v.dt, 8, 1);
  }
  /** Rears up beside the river, rests, leaps along it: the acts and their order come from the encounter's seed, the last leap says farewell. */
  private hunt(v: View, ctx: Ctx, to: number) {
    const k = this.k, left = (to - v.rider.d) / Math.max(8, v.speed), M = ctx.sim.monster!;
    if (this.plan) { this.leaping(v, ctx); return; }
    if (!this.last && k > 3 && left < 3) { this.last = true; this.act = null; this.jump(v, ctx, M.parts, M.size); if (this.plan) return; }
    const now = this.last || M.phase !== 'chase' ? null : this.acts.find((a) => k >= a.at && k < a.at + a.len) ?? null;
    if (now && now !== this.act) { this.act = now; if (now.kind === 'leap') { this.up = 0; this.jump(v, ctx, M.parts, M.size); if (this.plan) return; } }
    this.rear(v, ctx, now && now.kind === 'rear' ? now : null);
  }
  private jump(v: View, ctx: Ctx, parts: readonly Feature[], size: number) {
    this.plan = planLeap(this.river, v.boat.d, v.speed, this.rnd, parts, 0.9 + 0.2 * size); this.leapT = 0; this.wet = true; if (this.plan) this.splash(ctx.sim.path.centre(this.plan.d0) + this.plan.u0, 0.4, -this.plan.d0, 40, 13, 7);
  }
  private at(s: number, ctx: Ctx, o: THREE.Vector3) { const q = leapAt(this.plan!, s, this.pt); return o.set(ctx.sim.path.centre(q.d) + q.u, q.y, -q.d); }
  private leaping(v: View, ctx: Ctx) {
    const l = this.plan!, nk = this.neck; this.leapT += v.dt; const t = this.leapT / l.time; if (t > 1.08 + l.body) { this.plan = null; this.neck.mesh.visible = this.head.visible = false; this.menace = 0; this.roaring = false; return; }
    nk.mesh.visible = true; this.head.visible = t < 1.05; const fat = (0.9 + 0.2 * (ctx.sim.monster?.size ?? 0.5)) * 1.95;
    for (let j = 0; j <= nk.seg; j++) { this.at(t - l.body * (1 - j / nk.seg), ctx, nk.pts[j]); nk.pts[j].y += 1.9; nk.ups[j].set(0, 1, 0); nk.rad[j] = fat * Math.min(1, 0.03 + (j / nk.seg) * 2.4); } nk.fin = 1.6; nk.skin();
    this.at(t, ctx, this.hp); this.at(t + 0.03, ctx, this.look); this.m.lookAt(this.hp, this.look, U.set(0, 1, 0)); this.head.quaternion.setFromRotationMatrix(this.m); this.head.position.copy(this.hp); this.open = damp(this.open, t < 0.8 ? 0.75 : 0.1, 6, v.dt); this.jaw.rotation.x = -this.open; this.roaring = t < 0.5; this.menace = 1 - ss(1, 1.7, t);
    const e = l.d0 + l.dir * l.len, x = ctx.sim.path.centre(e) + l.u1; if (this.wet && t > 0.94) { this.wet = false; this.splash(x, 0.5, -e, 46, 15, 7); } else if (t > 0.94 && t < 1 + l.body && hash(this.t * 47) < 0.5) this.splash(x, 0.4, -e, 1, 8, 5);
  }
  private rear(v: View, ctx: Ctx, act: Act | null) {
    const k = this.k, rd = v.rider.d, C = (d: number) => ctx.sim.path.centre(d), nk = this.neck; if (act) this.sideA = act.side; const a = this.sideA, q = act ? (k - act.at) / act.len : 1, st = act?.strike ?? 0, strike = st ? ss(st, st + 0.06, q) * (1 - ss(st + 0.1, st + 0.2, q)) : 0, roar = !!act && q > act.roar && q < act.roar + 0.3;
    const d = rd + 20 + Math.sin(k * 0.7) * 4 + strike * 5; neckLane(this.river, d, a, this.lane); const under = this.river.covered(d, 10), want = act && this.lane.foot > 0 && q < 0.82 ? 1 : 0; this.up = damp(this.up, want, want ? 1.9 : 2.6, v.dt); const e = ss(0.02, 0.96, this.up);
    this.menace = Math.max(e, this.t > 1 && !this.last ? 0.25 : 0); this.roaring = roar && e > 0.5; const vis = e > 0.01; nk.mesh.visible = this.head.visible = vis; if (!vis) { this.footU = 0; return; }
    const tf = this.lane.foot || 16.4, s0 = this.footU ? 1 - Math.exp(-3 * v.dt) : 1; this.footU += (tf - this.footU) * s0; this.headU += (Math.max(9, this.lane.head) - this.headU) * s0; const low = this.duck = damp(this.duck, under ? 1 : 0, 3, v.dt); // it ducks under bridges
    const u = a * (Math.min(this.headU, this.headU - 1 + Math.sin(k * 0.9)) - strike * 2.6), y = (9.6 - low * 4.5 + Math.sin(k * 1.3) * 0.9 - strike * 6.2 * (1 - low * 0.6)) * e - 7 * (1 - e);
    this.hp.set(C(d) + u, y, -d); this.look.set(v.rider.pos.x * 0.8 + C(rd) * 0.2 + a * (3 + strike * 9), 1.5 + strike * 0.5 + (roar ? 3.5 : 0), -(rd + 5 + strike * 7)); this.m.lookAt(this.hp, this.look, U.set(Math.sin(k * 1.1) * 0.12, 1, 0)); this.q.setFromRotationMatrix(this.m); this.head.quaternion.slerp(this.q, 1 - Math.exp(-7 * v.dt)); this.head.position.copy(this.hp);
    this.open = damp(this.open, strike > 0.2 ? 0.95 * (1 - ss(0.75, 1, strike)) + 0.05 : roar ? 0.72 + 0.08 * Math.sin(k * 31) : 0.12 + 0.06 * Math.sin(k * 2), 10, v.dt); this.jaw.rotation.x = -this.open;
    // neck: a smooth S from under the water to the back of the skull
    T.set(0, 0, 1).applyQuaternion(this.head.quaternion); const h0 = p0.copy(this.hp).addScaledVector(T, 4.2), bx = C(d + 9) + a * (this.footU - 0.7 + Math.sin(k * 0.5) * 0.7), bz = -(d + 10); const c1x = bx, c1y = Math.max(1, y + 3.5), c1z = bz + 1.5, c2x = h0.x + T.x * 5, c2y = h0.y + T.y * 5 + 1.6, c2z = h0.z + T.z * 5;
    for (let j = 0; j <= nk.seg; j++) { const s = j / nk.seg, i = 1 - s, A0 = i * i * i, A1 = 3 * i * i * s, A2 = 3 * i * s * s, A3 = s * s * s, R = 1.75 + 0.55 * i, p = nk.pts[j]; p.set(bx * A0 + c1x * A1 + c2x * A2 + h0.x * A3, -7 * A0 + c1y * A1 + c2y * A2 + h0.y * A3, bz * A0 + c1z * A1 + c2z * A2 + h0.z * A3); const U2 = nk.ups[j].set(-a * 0.25, 1, -0.9).normalize(); if (s > 0.6) U2.lerp(n.set(0, 1, 0).applyQuaternion(this.head.quaternion), (s - 0.6) / 0.4).normalize(); nk.rad[j] = R; }
    for (let j = 0; j <= nk.seg; j++) { const q = Math.min(1, j / nk.seg); nk.pts[j].addScaledVector(nk.ups[j], nk.rad[j] * (0.4 + 0.6 * q)); } nk.fin = 1.25; nk.skin();
    if (hash(this.t * 37) < 0.55) { const q = hash(this.t * 11); this.spray.spawn(bx + (q - 0.5) * 6, 0.3, bz + (hash(this.t * 29) - 0.5) * 6, (q - 0.5) * 3, 2.5 + 2 * q, -2, 3 + 2 * q, 1.4, 0.65); this.spray.spawn(this.hp.x + (q - 0.5) * 3, y - 1, this.hp.z, 0, -1, 0, 1.2, 1.2, 0.3); }
  }
  dispose() { this.g.removeFromParent(); for (const c of [...this.pool, this.gate, this.neck]) c.g.dispose(); this.mat.dispose(); this.headMat.dispose(); this.spray.dispose(); this.shadow.geometry.dispose(); (this.shadow.material as THREE.Material).dispose(); }
}
