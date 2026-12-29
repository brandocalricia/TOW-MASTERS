// Another rider with ride, handle, boat and rope in two draws, posed by the same animation as the own rider. Used by ghosts.ts.
// The body is the simple rider of far.ts, made once from the finished full one, so clothes and hair keep their outline.
import * as THREE from 'three/webgpu';
import { NEUTRAL, cleanLook, type RiderLook } from '../../data/look.ts';
import { ride as rideDef, type BoatId, type RideId } from '../../data/gear.ts';
import type { Ctx, Ghost, View } from '../types.ts';
import { damp } from '../../core/rng.ts';
import { loadRide } from '../rides.ts';
import { makeBoat } from '../boat.ts';
import { buildRider } from './create.ts';
import { farRider } from './far.ts';
import { Rig } from './rig.ts';
import { Animator, type AnimState } from './pose.ts';
import { Flyer, Ragdoll, fallStart } from './ragdoll.ts';
import { rideDims } from './board.ts';
import { handleMesh } from './rider.ts';
import { takeoffIn } from './motion.ts';

/** Plain lists of one merged shape. */
interface Pile { p: number[]; n: number[]; c: number[]; b: number[]; i: number[] }
const pile = (): Pile => ({ p: [], n: [], c: [], b: [], i: [] });
/** Adds everything solid below `o` to the pile, in the space of `o`. bone: which one moves a triangle, by the side it is on. */
function gather(o: THREE.Object3D, out: Pile, bone: (x: number) => number, tint: THREE.Color) {
  o.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  o.traverseVisible((q) => {
    const m = q as THREE.Mesh; if (!m.isMesh || m.userData.fx) return; const mat = m.material as THREE.Material, g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, S = g.attributes.aS; if (mat.transparent || !P || !N) return;
    M.multiplyMatrices(inv, m.matrixWorld); const map = new Map<number, number>(), n = g.index ? g.index.count : P.count, painted = /graphic|flake/.test(mat.name), gel = mat.name === 'gel';
    const add = (i: number, b: number) => { const k = i * 128 + b; let r = map.get(k); if (r === undefined) { r = out.b.length; map.set(k, r); v.fromBufferAttribute(P, i).applyMatrix4(M); out.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).transformDirection(M); out.n.push(v.x, v.y, v.z); out.b.push(b); const dyed = painted || (gel && S && S.getX(i) > 0.5), sq = C?.itemSize === 4; /* the kits store square roots */ for (let a = 0; a < 3; a++) { const c = C ? C.getComponent(i, a) : 0.5; out.c.push((sq ? c * c : c) * (dyed ? tint.toArray()[a] : 1)); } } return r; };
    for (let t = 0; t < n; t += 3) { const a = g.index ? g.index.getX(t) : t, b = g.index ? g.index.getX(t + 1) : t + 1, c = g.index ? g.index.getX(t + 2) : t + 2, k = bone((v.fromBufferAttribute(P, a).applyMatrix4(M).x + v.fromBufferAttribute(P, b).applyMatrix4(M).x + v.fromBufferAttribute(P, c).applyMatrix4(M).x) / 3); out.i.push(add(a, k), add(b, k), add(c, k)); }
  });
}
const RIDE = 0, SKI_L = 1, SKI_R = 2, HANDLE = 3, EXTRA = 4, ONE = new THREE.Vector3(1, 1, 1);
/** Rope: this many pieces with this many sides. */ const PIECES = 32, SIDES = 5;

export class GhostBody {
  /** rider, ride and handle */ readonly body: THREE.SkinnedMesh; /** rope first, then the boat, so that the boat can be left out */ readonly craft: THREE.Mesh; readonly ropeCount: number; readonly boatCount: number;
  /** middle of the body in the world, also during a fall */ readonly where = new THREE.Vector3();
  /** the rope in the space of the boat, read by the shader */ readonly rope = { from: new THREE.Vector3(), to: new THREE.Vector3(), sag: 0, wave: 0, eye: new THREE.Vector3() };
  private readonly rig: Rig; private readonly anim: Animator; private readonly look: RiderLook; private readonly extra: THREE.Bone[]; private readonly skis: boolean; private readonly bare: boolean; private readonly def: ReturnType<typeof rideDef>; private readonly inner: { dispose(): void }[]; private readonly slot: number;
  private readonly doll = new Ragdoll(); private readonly fly = new Flyer(); private falling = false; private st: AnimState | null = null; private fresh = true; private readonly fallV = { x: 0, y: 0, d: 0 }; private readonly sim = { fallV: this.fallV, yawV: 0, flipV: 0, wobbleDir: 1 }; private readonly cause = { trip: 0, yaw: 0, flip: 0 }; private yaw = 0; private flip = 0;
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly s = new THREE.Vector3(1, 1, 1); private readonly q = new THREE.Quaternion(); private readonly m = new THREE.Matrix4(); private readonly inv = new THREE.Matrix4(); private readonly grip = new THREE.Vector3(); private readonly gripQ = new THREE.Quaternion();

  /** Takes a second or two per rider: call it behind a cover. */
  static async make(g: Ghost, body: THREE.Material, craft: THREE.Material): Promise<GhostBody> {
    let look: RiderLook; try { look = g.look ? cleanLook(g.look) : NEUTRAL; } catch { look = NEUTRAL; }
    const id = g.ride as RideId, [parts, ride, boat] = await Promise.all([buildRider(look, { run: true }), loadRide(id), makeBoat({ id: g.boatId as BoatId, towY: 2.4 })]);
    return new GhostBody(g, look, parts, ride, boat, body, craft);
  }
  private constructor(g: Ghost, look: RiderLook, P: Awaited<ReturnType<typeof buildRider>>, ride: THREE.Group, boat: Awaited<ReturnType<typeof makeBoat>>, bodyMat: THREE.Material, craftMat: THREE.Material) {
    this.look = look; this.slot = g.slot; this.def = rideDef(g.ride as RideId); this.rig = new Rig(P); this.anim = new Animator(this.rig, this.def, look.goofy, look.celebration); this.anim.seed = g.slot * 977 + 5; Object.assign(this.anim.dim, rideDims(ride)); this.skis = g.ride === 'woodskis' || g.ride === 'trickskis'; this.bare = !!ride.userData.displayOnly;
    const colour = new THREE.Color(g.colour), far = farRider(P, 8000), F = far.geometry, nb = P.bones.length, add = pile();
    if (!this.bare) gather(ride, add, (x) => nb + (this.skis ? (x < 0 ? SKI_L : SKI_R) : RIDE), colour); const h = handleMesh(g.colour, 0x222222); gather(h, add, () => nb + HANDLE, colour); h.geometry.dispose(); (h.material as THREE.Material).dispose();
    const n0 = F.attributes.position.count, n1 = add.b.length, n = n0 + n1, geo = new THREE.BufferGeometry(), join = (k: string, more: number[]) => { const o = new Float32Array(n * 3); o.set(F.attributes[k].array as Float32Array); o.set(more, n0 * 3); geo.setAttribute(k, new THREE.BufferAttribute(o, 3)); }; join('position', add.p); join('normal', add.n); join('color', add.c);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); si.set(F.attributes.skinIndex.array as Uint16Array); sw.set(F.attributes.skinWeight.array as Float32Array); for (let i = 0; i < n1; i++) { si[(n0 + i) * 4] = add.b[i]; sw[(n0 + i) * 4] = 1; } geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    const ix = F.index!.array, all = new Uint32Array(ix.length + add.i.length); all.set(ix); for (let i = 0; i < add.i.length; i++) all[ix.length + i] = add.i[i] + n0; geo.setIndex(new THREE.BufferAttribute(n > 65535 ? all : new Uint16Array(all), 1));
    this.extra = Array.from({ length: EXTRA }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); const inv = [...P.skeleton.boneInverses, ...this.extra.map(() => new THREE.Matrix4())];
    const skeleton = new THREE.Skeleton([...P.bones, ...this.extra], inv); this.body = new THREE.SkinnedMesh(geo, bodyMat); this.body.bindMode = 'detached'; this.body.bind(skeleton, new THREE.Matrix4());
    // the full rider and its pictures are not needed any more; the bones stay
    F.dispose(); (far.material as THREE.Material).dispose(); P.dispose(); P.atlas.dispose(); ride.userData.dispose?.();
    // --- rope and boat
    boat.setLod(2); const B = pile(); gather(boat.group, B, () => 0, colour); boat.dispose(); const r = (PIECES + 1) * SIDES, m = r + B.b.length, pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), col = new Float32Array(m * 3).fill(0.6), part = new Float32Array(m), idx: number[] = [];
    for (let i = 0; i <= PIECES; i++) for (let j = 0; j < SIDES; j++) { const k = i * SIDES + j; pos[k * 3] = i / PIECES; pos[k * 3 + 1] = (j / SIDES) * Math.PI * 2; nor[k * 3 + 1] = 1; part[k] = 1; if (i < PIECES) { const l = i * SIDES + ((j + 1) % SIDES); idx.push(k, l, k + SIDES, l, l + SIDES, k + SIDES); } }
    pos.set(B.p, r * 3); nor.set(B.n, r * 3); col.set(B.c, r * 3); this.ropeCount = idx.length; this.boatCount = B.i.length; const ci = new Uint32Array(this.ropeCount + this.boatCount); ci.set(idx); for (let i = 0; i < B.i.length; i++) ci[this.ropeCount + i] = B.i[i] + r;
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); cg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); cg.setAttribute('color', new THREE.BufferAttribute(col, 3)); cg.setAttribute('part', new THREE.BufferAttribute(part, 1)); cg.setIndex(new THREE.BufferAttribute(m > 65535 ? ci : new Uint16Array(ci), 1)); this.craft = new THREE.Mesh(cg, craftMat);
    for (const o of [this.body, this.craft]) { o.frustumCulled = false; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.userData.ghost = this; } this.inner = [geo, cg, skeleton];
  }
  /** Pose, fall, handle and rope for this picture. */
  update(g: Ghost, v: View, ctx: Ctx) {
    const r = g.rider, dt = v.dt, A = this.anim, R = this.rig, M = this.body.matrixWorld, E = this.extra; if (!this.st) this.st = { speed: g.speed, popIn: 9, r, dt, time: 0, boatTow: g.boat.tow };
    if (!g.shown && this.fresh) return; const st = this.st; st.dt = dt; st.speed = g.speed; st.time = v.time; st.popIn = r.mode === 'water' ? takeoffIn(r.u, r.vu, r.d, -g.boat.pos.z - 3.2 - r.d, g.speed, r.load > 0.15, ctx.sim.world.features) : 9;
    if (r.mode === 'fall' && !this.falling && !this.fresh) this.fall(ctx); else if (r.mode !== 'fall' && this.falling) { this.falling = false; this.fly.on = false; A.reset(); A.getUp(); }
    if (this.falling) {
      this.doll.boat.copy(g.boat.pos); this.doll.step(dt, ctx.waterY); this.doll.apply(R, this.body); this.fly.step(dt, ctx.waterY, 0.02); this.where.copy(this.body.position);
      M.compose(this.body.position, this.body.quaternion, ONE); this.inv.copy(M).invert(); if (this.fly.on) E[RIDE].matrixWorld.compose(this.fly.p, this.fly.q, this.s).premultiply(this.inv);
      this.a.set(this.grip.x + (g.boat.pos.x - this.grip.x) * Math.min(1, dt * 0.7), 0, g.boat.pos.z + 18.7); this.a.y = ctx.waterY(this.a.x, this.a.z) + 0.1; this.grip.lerp(this.a, 1 - Math.exp(-dt * 5));
    } else {
      A.update(st); this.body.position.copy(A.groupP); this.body.quaternion.copy(A.groupQ); M.compose(A.groupP, A.groupQ, ONE); this.inv.copy(M).invert(); E[RIDE].matrixWorld.copy(A.rideM); if (this.skis) { E[SKI_L].matrixWorld.copy(A.skiM.L); E[SKI_R].matrixWorld.copy(A.skiM.R); }
      this.gripQ.copy(A.groupQ).multiply(A.handleQ); this.grip.copy(A.handle).applyQuaternion(A.groupQ).add(A.groupP); this.where.set(0, 1, 0).applyQuaternion(A.groupQ).add(A.groupP);
      if (dt > 0) { const s = this.sim, f = this.fallV, k = 1 - Math.exp(-dt * 20); s.yawV += (this.turn(r.yaw - this.yaw) / dt - s.yawV) * k; s.flipV += (this.turn(r.flip - this.flip) / dt - s.flipV) * k; s.wobbleDir = r.wobbleDir; f.x = r.vu - g.speed * Math.sin(r.heading); f.y = r.vy; f.d = g.speed; this.yaw = r.yaw; this.flip = r.flip; } this.fresh = false;
    }
    if (this.skis && this.falling) { E[SKI_L].matrixWorld.copy(E[RIDE].matrixWorld); E[SKI_R].matrixWorld.copy(E[RIDE].matrixWorld); }
    E[HANDLE].matrixWorld.compose(this.grip, this.gripQ, ONE).premultiply(this.inv); if (!this.falling) R.extras(); R.write();
    // rope, seen from the boat
    const o = this.rope, C = this.craft.matrixWorld; C.compose(g.boat.pos, g.boat.quat, ONE); this.m.copy(C).invert(); o.from.copy(g.boat.tow).applyMatrix4(this.m); this.a.set(0, 0, -0.37).applyQuaternion(this.gripQ).add(this.grip); o.to.copy(this.a).applyMatrix4(this.m); o.eye.copy(ctx.camera.position).applyMatrix4(this.m); const air = r.mode === 'air'; o.sag = damp(o.sag, this.falling ? 0.55 : air ? 0.22 : 0.3 * (1 - r.tension) + 0.04, 5, dt || 0.001); o.wave = damp(o.wave, air ? 0.05 : 0.02 + 0.05 * r.landImpact, 6, dt || 0.001);
  }
  private turn(a: number) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  private fall(ctx: Ctx) {
    this.falling = true; const sd = (this.slot * 7919 + Math.floor(-this.body.position.z)) >>> 0; fallStart(sd, 'solid', this.sim, this.a, this.b, this.cause); this.doll.start(this.rig, this.body, this.a, this.b, sd, this.look.wipeout, this.cause); void ctx;
    this.m.multiplyMatrices(this.body.matrixWorld, this.extra[RIDE].matrixWorld).decompose(this.b, this.q, this.s); this.a.multiplyScalar(0.8); this.a.x += ((sd % 7) - 3) * 1.1; this.a.y += 3.2; if (!this.bare) this.fly.launch(this.b, this.q, this.a, this.b.set((sd % 5) - 2, ((sd >> 3) % 5) - 2, (sd % 3) * 3 - 3).multiplyScalar(2.4)); this.s.set(1, 1, 1);
  }
  /** Leave the boat out of the picture. */
  boat(on: boolean) { this.craft.geometry.setDrawRange(0, on ? Infinity : this.ropeCount); }
  dispose() { for (const o of this.inner) o.dispose(); this.body.removeFromParent(); this.craft.removeFromParent(); }
}
