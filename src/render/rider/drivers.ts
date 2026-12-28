// The three boat drivers. Same body system as the rider, seated at the boat's `driverSeat`, hands on the wheel, with a few opinions.
//   { name: 'driver', make: () => new Driver({ id: 'earl' }) }   after the boat in the module list
//   driver.react('cheer' | 'facepalm' | 'point' | 'look' | 'talk', seconds) from the voice lines; it also reacts to landings and falls by itself.
import * as THREE from 'three/webgpu';
import { makeLook, type RiderLook } from '../../data/look.ts';
import type { SimEvent } from '../../sim/rider.ts';
import { clamp, damp } from '../../core/rng.ts';
import type { Ctx, RenderModule, View } from '../types.ts';
import { buildRider, type RiderParts } from './create.ts';
import { FarSwap, lensDistance } from './far.ts';
import { SIDES, Rig } from './rig.ts';
import { Chain, looseHair } from './rider.ts';

const LOADOUT = Object.values(import.meta.glob('../../game/loadout.ts', { eager: true }) as Record<string, any>)[0]?.loadout as { driver?: DriverId } | undefined;
export type DriverId = 'earl' | 'roxy' | 'nigel'; export type Reaction = 'cheer' | 'facepalm' | 'point' | 'look' | 'talk';
export const DRIVER_LOOKS: Record<DriverId, RiderLook> = {
  earl: makeLook({ name: 'Earl', base: [0, 0, 1], skin: '#cf8f68', eyes: '#86a9c4', wrinkles: 1, blush: 1, body: { height: 0.45, weight: 0.72, muscle: 0.45, age: 0.95 }, shape: { belly: 0.6, neck: 0.2 }, face: { noseD: 0.7, noseTipW: 0.7, noseW: 0.4, earS: 0.6, browD: 0.4, cheekV: 0.2, eyeBag: 0.6, chin2: 0.5 }, hair: { id: 'bald', color: '#d8d6cf' }, beard: { id: 'long', color: '#e8e8e6' }, brows: { id: 'bushy', color: '#e8e8e6' }, outfit: { full: { id: 'overalls', c: ['#2c4a5e'] }, head: { id: 'bucket', c: ['#7a6f4c', '#4b5a3a'] } } }),
  roxy: makeLook({ name: 'Roxy', base: [0.1, 0, 1], skin: '#dba57c', eyes: '#3d7f8c', blush: 0.7, body: { height: 0.62, weight: 0.42, muscle: 0.75, gender: 0, age: 0.34 }, shape: { shoulders: 0.2, waist: -0.3 }, face: { cheekB: 0.6, jawW: 0.15, eyeS: 0.25, lipU: 0.3, lipL: 0.25, browA: 0.4, eyeOut: 0.3 }, hair: { id: 'highpony', color: '#c39a5c' }, brows: { id: 'arched', color: '#6b4527' }, paint: { id: 'none' }, outfit: { suit: { id: 'retrosuit', c: ['#d6338a', '#f4f1e8', '#25b7d3'] }, head: { id: 'headband', c: ['#25b7d3', '#ffd23e'] }, neck: { id: 'chain', c: ['#e2ae2e'] } } }),
  nigel: makeLook({ name: 'Captain Nigel', base: [0, 0, 1], skin: '#ecbd9f', eyes: '#4a7fb5', wrinkles: 0.8, blush: 0.9, body: { height: 0.74, weight: 0.5, muscle: 0.5, age: 0.8 }, face: { noseL: 0.6, noseD: 0.4, noseHump: 0.4, chinD: 0.5, chinW: -0.2, browA: 0.5, browH: 0.3, cheekB: 0.4, headH: 0.3, headW: -0.2 }, hair: { id: 'crew', color: '#dcdad4' }, beard: { id: 'handlebar', color: '#f1efe8' }, brows: { id: 'thick', color: '#dcdad4' }, outfit: { full: { id: 'tuxedo', c: ['#15264a', '#f4f1e8', '#e2ae2e'] }, head: { id: 'captain', c: ['#f4f1e8', '#17243c', '#e8b62c'] } } }),
};
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** The seated body on its own, for menus too. Coordinates are the boat's own space. */
export class DriverBody {
  readonly parts: RiderParts; readonly rig: Rig; readonly id: DriverId; private kind: Reaction | null = null; private left = 0; private w = 0; private lookW = 0; private steer = 0; private hair: Chain; private at = V(); private t = V(); private p = V(); private o = V(); private f = V(); private q = Q(); private qs = Q(); private qh = Q(); private q1 = Q(); private wm = new THREE.Matrix4(); private wL = V(); private wR = V(); private lean = 0; talk = 0; private faces: THREE.SkinnedMesh[];
  constructor(id: DriverId, parts: RiderParts) { this.id = id; this.parts = parts; this.rig = new Rig(parts); this.faces = [parts.body, parts.hair]; const R = this.rig, h2 = R.id.hair2; this.hair = new Chain(R, [R.id.hair1, h2], R.rest[h2].clone().add(this.t.set(0, -0.16, 0.05)), 130, 0.35, looseHair(DRIVER_LOOKS[id].hair.id)); }
  static async create(id: DriverId, hash = true) { return new DriverBody(id, await buildRider(DRIVER_LOOKS[id], { hash, lod: 1 })); }
  react(k: Reaction, sec = 1.8) { if (this.kind === 'cheer' && k === 'look') return; this.kind = k; this.left = sec; }
  /** seat = top of the cushion; wheel = its node or nothing. riderDir = where the rider is in boat space (for looking back). */
  update(dt: number, time: number, seat: THREE.Vector3, wheel: THREE.Object3D | null, wheelR: number, steer: number, speed: number, bump: number, world: THREE.Object3D) {
    const g = this.rig, s = Math.sin, a = time * 9; this.left = Math.max(0, this.left - dt); this.steer = damp(this.steer, steer, 5, dt); this.lean = damp(this.lean, clamp(bump, -0.2, 0.2), 9, dt); const k = this.left > 0 ? this.kind : null, on = k && k !== 'look' && k !== 'talk' ? 1 : 0; this.w = damp(this.w, on, 9, dt); this.lookW = damp(this.lookW, k === 'look' || k === 'cheer' || k === 'point' ? 1 : !k && Math.sin(time * 0.43) > 0.86 ? 0.8 : 0, 6, dt); const w = this.w, act = this.kind, lk = this.lookW;
    const reach = wheel ? clamp(seat.z - wheel.position.z - g.armLen * 0.86, 0, 0.3) : 0; this.at.set(seat.x, seat.y + 0.1 + this.lean * 0.12, seat.z + 0.02 - reach * 0.35); this.q.setFromAxisAngle(X, 0.1 - reach * 0.55 + (act === 'facepalm' ? -0.25 * w : 0)); this.qs.setFromAxisAngle(Y, 0.32 * lk + this.steer * 0.1).multiply(this.q1.setFromAxisAngle(X, -0.1 - reach * 0.7 + this.lean - (act === 'facepalm' ? 0.35 * w : 0) + (act === 'cheer' ? 0.08 * s(a) * w : 0))).multiply(this.q1.setFromAxisAngle(Z, -this.steer * 0.12)); this.qh.setFromAxisAngle(Y, 1.95 * lk + 0.12 * s(time * 0.8)).multiply(this.q1.setFromAxisAngle(X, -0.04 + 0.05 * s(time * 1.3) - (act === 'facepalm' ? 0.55 * w : 0) + (this.talk > 0 ? 0.06 * s(time * 13) : 0))); g.trunk(this.at, this.q, this.qs, this.qh);
    if (wheel) { this.wm.compose(wheel.position, wheel.quaternion, wheel.scale); this.q1.copy(wheel.quaternion); }
    for (const S of SIDES) {
      const sg = S === 'L' ? -1 : 1, L = g.leg[S], A = g.arm[S], hip = g.pos[L.up1]; this.t.set(seat.x + sg * 0.16, Math.max(0.16, seat.y - 0.3), hip.z - g.legLen * 0.72); this.p.set(sg * 0.35, 1, -0.4).normalize(); g.solve(L, this.t, this.p); this.q1.setFromAxisAngle(Y, -sg * 0.15).multiply(this.qh.setFromAxisAngle(X, 0.25)); g.endRot(L, this.q1); g.q[g.id[S === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(this.q1);
      const sh = g.pos[A.up1], T = S === 'L' ? this.wL : this.wR; if (wheel) { const an = S === 'L' ? -1.25 : 1.25; T.set(s(an) * wheelR, 0, -Math.cos(an) * wheelR).applyMatrix4(this.wm); } else T.set(seat.x + sg * 0.17, seat.y + 0.33, seat.z - 0.45); this.t.copy(T); let curl = 1; this.f.set(-sg * 0.5, -0.8, 0.1); this.o.copy(T).sub(sh).normalize().addScaledVector(Y, 0.2);
      if (S === 'L' && lk > 0.01) { this.t.lerp(this.p.set(seat.x - 0.2, seat.y + 0.17, seat.z - 0.3), lk); this.o.lerp(this.q1v.set(0.15, -0.2, -1), lk); this.f.lerp(this.q1v.set(0, -1, 0), lk); curl = 1 - 0.75 * lk; }
      const free = S === 'R' || act === 'cheer'; if (free && w > 0.01) { const H = g.pos[g.id.head]; if (act === 'cheer') this.p.set(sh.x + sg * 0.18, sh.y + g.armLen * (0.75 + 0.16 * s(a + (S === 'L' ? 1.5 : 0))), sh.z - 0.05); else if (act === 'facepalm') { this.p.set(0.02, 0.05, -0.15).applyQuaternion(g.q[g.id.head]).add(H); } else this.p.set(sh.x + 0.38, sh.y + 0.2, sh.z + g.armLen * 0.45); this.t.lerp(this.p, w); this.o.lerp(act === 'facepalm' ? this.q1v.set(-0.55, 0.75, -0.1) : this.q1v.copy(this.p).sub(sh).normalize(), w); this.f.lerp(act === 'facepalm' ? this.q1v.set(0, 0, 1).applyQuaternion(g.q[g.id.head]) : this.q1v.set(-sg, 0, 0), w); curl = 1 - w * (act === 'facepalm' ? 0.88 : act === 'point' ? 0.05 : 0.1); }
      g.handRot(S, this.o.normalize(), this.f, this.q1); this.p.copy(g.hand[S].grip).applyQuaternion(this.q1); this.t.addScaledVector(this.p, -1); g.clavicle(S, this.t); this.p.set(sg * 0.8, -0.8, 0.45).normalize(); g.solve(A, this.t, this.p); g.endRot(A, this.q1); g.fingers(S, curl, 0, act === 'point' && S === 'R' ? w : 0);
    }
    g.extras(); this.hair.update(g, world, dt, speed * speed * 0.03, time); g.write();
    const bl = (time * 0.27 + 0.3) % 1, m1 = bl > 0.96 ? s(((bl - 0.96) / 0.04) * Math.PI) : 0; this.talk = Math.max(0, this.talk - dt); const chat = this.talk > 0 || k === 'talk' ? 0.3 + 0.3 * s(time * 17) * s(time * 7.3) : 0; for (const o of this.faces) { const f = o.morphTargetInfluences; if (!f) continue; f[0] = act === 'facepalm' ? Math.max(m1, w) : m1; f[1] = 0; f[2] = Math.max(act === 'cheer' ? w : 0, 0); f[3] = chat; f[4] = 0.4 * (1 - w); }
  }
  private q1v = V();
}
export class Driver implements RenderModule {
  body!: DriverBody; readonly id: DriverId; private boat: THREE.Object3D | null = null; private seat = V(); private wheel: THREE.Object3D | null = null; private wheelR = 0.175; private yaw = 0; private lastY = 0; private steer = 0;
  constructor(o: { id?: DriverId } = {}) { const u = new URLSearchParams(location.search).get('driver'); this.id = o.id ?? (u && u in DRIVER_LOOKS ? (u as DriverId) : undefined) ?? LOADOUT?.driver ?? 'earl'; }
  private swap: FarSwap | null = null; private eye = V();
  async init(ctx: Ctx) { this.body = await DriverBody.create(this.id, ctx.quality.taa); this.swap = new FarSwap(this.body.parts, ctx.camera); this.attach(ctx.scene); }
  /** Finds the boat already in the scene. Works before or after the boat module, as long as both exist by the first frame. */
  private attach(scene: THREE.Object3D) { let seat: THREE.Object3D | null = null; for (const o of scene.children) if (o.name.startsWith('boat-')) { this.boat = o; o.traverse((c) => { if (c.name === 'driverSeat') seat = c; else if (c.name === 'wheel') this.wheel = c; }); } if (this.boat) { if (seat) { this.seat.copy((seat as THREE.Object3D).position); this.wheelR = (seat as THREE.Object3D).userData.wheelR ?? 0.175; } else this.seat.set(0.38, 0.43, 2.05); this.boat.add(this.body.parts.group); } }
  react(k: Reaction, sec?: number) { this.body.react(k, sec); } talk(sec: number) { this.body.talk = sec; }
  onEvent(e: SimEvent) { if (e.t === 'land' && (e.trick.grade === 'perfect' || e.trick.sig || Math.abs(e.trick.spin) >= 540)) this.react('cheer', 1.8); else if (e.t === 'land' && e.trick.grade === 'sketchy') this.react('look', 1.4); else if (e.t === 'fall') this.react(e.why === 'solid' ? 'look' : 'facepalm', 3.2); else if (e.t === 'pop' || e.t === 'sig') this.react('look', 1.6); else if (e.t === 'near') this.react('point', 1); }
  update(v: View, ctx: Ctx) { if (!this.boat) { this.attach(ctx.scene); if (!this.boat) return; } const dt = v.dt; if (dt > 0) { this.steer = damp(this.steer, clamp(((v.boat.yaw - this.yaw) / dt) * 8, -1, 1), 4, dt); } this.yaw = v.boat.yaw; const bump = dt > 0 ? clamp((v.boat.pos.y - this.lastY) / dt, -3, 3) * 0.05 : 0; this.lastY = v.boat.pos.y; this.body.update(dt, v.time, this.seat, this.wheel, this.wheelR, -this.steer, v.speed, bump, this.boat); this.swap?.at(lensDistance(ctx.camera as THREE.PerspectiveCamera, this.eye.copy(this.boat.position))); }
  dispose() { this.swap?.dispose(); this.body.parts.dispose(); this.body.parts.atlas.dispose(); }
}
