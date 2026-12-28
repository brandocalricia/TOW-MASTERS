// The three boat drivers. Same body system as the rider, seated at the boat's `driverSeat`, hands on the wheel, with a few opinions.
//   { name: 'driver', make: () => new Driver({ id: 'earl' }) }   after the boat in the module list
//   driver.react('cheer' | 'facepalm' | 'point' | 'look' | 'talk', seconds) from the voice lines; it also reacts to landings and falls by itself.
import * as THREE from 'three/webgpu';
import { makeLook, type RiderLook } from '../../data/look.ts';
import type { SimEvent } from '../../sim/rider.ts';
import { clamp, damp, smoothstep } from '../../core/rng.ts';
import { Springs, drift } from './motion.ts';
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

const LOOK = 0, CHEST = 1, HIPS = 2, ACT = 3, SWAY = 4, BOB = 5, NOD = 6, SEAT = 7, PALM = 8;
/** The seated body on its own, for menus too. Coordinates are the boat's own space. */
export class DriverBody {
  readonly parts: RiderParts; readonly rig: Rig; readonly id: DriverId; private kind: Reaction | null = null; private left = 0; private steer = 0; private hair: Chain; private at = V(); private t = V(); private p = V(); private o = V(); private f = V(); private q = Q(); private qs = Q(); private qh = Q(); private q1 = Q(); private wm = new THREE.Matrix4(); private wL = V(); private wR = V(); talk = 0; private faces: THREE.SkinnedMesh[];
  constructor(id: DriverId, parts: RiderParts) { this.id = id; this.parts = parts; this.rig = new Rig(parts); this.faces = [parts.body, parts.hair]; const R = this.rig, h2 = R.id.hair2; this.hair = new Chain(R, [R.id.hair1, h2], R.rest[h2].clone().add(this.t.set(0, -0.16, 0.05)), 130, 0.35, looseHair(DRIVER_LOOKS[id].hair.id)); }
  static async create(id: DriverId, hash = true) { return new DriverBody(id, await buildRider(DRIVER_LOOKS[id], { hash, lod: 1 })); }
  react(k: Reaction, sec = 1.8) { if (this.kind === 'cheer' && this.left > 0 && k === 'look') return; if (this.kind === k && this.left > 0) { this.left = Math.max(this.left, sec); return; } this.kind = k; this.left = sec; this.age = 0; if (k === 'facepalm') this.wince = 1; }
  private age = 9; private wince = 0; private lastBump = 0; private S = (() => { const k = new Springs(9); for (const [i, hz, z] of [[LOOK, 2.6, 0.85], [CHEST, 1.7, 0.8], [HIPS, 1.2, 0.9], [ACT, 2.6, 0.75], [SWAY, 1.3, 0.55], [BOB, 1.9, 0.4], [NOD, 1.7, 0.5], [SEAT, 2.2, 0.95], [PALM, 2.3, 0.85]]) k.set(i, hz, z); return k; })();
  /** seat = top of the cushion; wheel = its node or nothing. Eyes and head lead, chest and hips follow, so a look over the shoulder starts at the neck. One hand always stays with the wheel, except when Roxy is really happy. */
  update(dt: number, time: number, seat: THREE.Vector3, wheel: THREE.Object3D | null, wheelR: number, steer: number, speed: number, bump: number, world: THREE.Object3D) {
    const g = this.rig, s = Math.sin, glad = this.id === 'earl' ? 'fist' : this.id === 'nigel' ? 'wave' : 'arms', S = this.S, h = Math.min(dt, 0.05); this.left = Math.max(0, this.left - h); this.age += h; const u = this.age, act = this.kind, live = this.left > 0 && act !== null; g.dt = h; this.steer = damp(this.steer, steer, 5, h);
    // what he wants: a fall is first seen over the shoulder, winced at, and only then regretted into the palm
    const palmed = act === 'facepalm' ? smoothstep(0.75, 0.95, u) : 0, back = !live ? (s(time * 0.43 + 1) > 0.9 ? 0.75 : 0) : act === 'look' || act === 'cheer' || act === 'point' ? 1 : act === 'facepalm' ? 1 - palmed : 0, arm = live && act !== 'look' && act !== 'talk' && (act !== 'facepalm' || u > 0.75) && u > 0.18 ? 1 : 0;
    if (h > 0) { S.step(LOOK, back, h); S.step(CHEST, back, h); S.step(HIPS, back, h); S.step(ACT, arm, h); S.step(SEAT, back * (live && (act === 'cheer' || act === 'point') ? 0 : 1), h); S.step(PALM, live && act === 'facepalm' ? palmed : 0, h); S.step(SWAY, this.steer, h); const kick = clamp((bump - this.lastBump) / h, -6, 6); this.lastBump = bump; S.v[BOB] -= kick * 0.12; S.v[NOD] += kick * 0.35; S.step(BOB, 0, h); S.step(NOD, 0, h); this.wince = damp(this.wince, live && act === 'facepalm' && u < 1.1 ? 1 : 0, u < 0.3 ? 10 : 4, h); }
    const lk = S.x[LOOK], ch = S.x[CHEST], hp = S.x[HIPS], w = clamp(S.x[ACT], 0, 1.15), sw = S.x[SWAY], bob = clamp(S.x[BOB], -0.05, 0.05), nod = clamp(S.x[NOD], -0.3, 0.3), pm = S.x[PALM], wi = this.wince, breath = s(time * 1.7), beat = act === 'cheer' ? s(u * 11) * w : 0, talking = this.talk > 0 || (live && act === 'talk') ? 1 : 0;
    const reach = wheel ? clamp(seat.z - wheel.position.z - g.armLen * 0.86, 0, 0.3) : 0; this.at.set(seat.x + 0.015 * sw - 0.02 * hp, seat.y + 0.1 + bob + 0.012 * beat, seat.z + 0.02 - reach * 0.35);
    this.q.setFromAxisAngle(Y, 0.24 * hp).multiply(this.q1.setFromAxisAngle(X, 0.1 - reach * 0.55 - 0.16 * pm)).multiply(this.q1.setFromAxisAngle(Z, -0.05 * sw));
    this.qs.setFromAxisAngle(Y, 0.62 * ch + sw * 0.1 + 0.03 * drift(3, time * 0.4)).multiply(this.q1.setFromAxisAngle(X, -0.1 - reach * 0.7 * (1 - 0.5 * ch) + nod - 0.42 * pm - 0.14 * wi + 0.07 * beat + 0.016 * breath + 0.02 * drift(5, time * 0.5))).multiply(this.q1.setFromAxisAngle(Z, -sw * 0.14 + 0.05 * lk + 0.02 * drift(7, time * 0.4)));
    const glance = s(time * 0.71) > 0.82 && !live ? -0.38 : 0; this.glance = damp(this.glance, glance, 9, h); // a look at the mirror now and then
    this.qh.setFromAxisAngle(Y, 1.95 * lk * (1 - 0.6 * pm) + this.glance + sw * 0.3 * (1 - lk) + 0.05 * drift(11, time * 0.6) + pm * 0.16 * s(u * 5.5) * smoothstep(1.3, 1.7, u)).multiply(this.q1.setFromAxisAngle(X, -0.04 + 0.03 * drift(13, time * 0.6) + this.glance * -0.25 - nod * 0.6 - 0.6 * pm + 0.1 * wi + talking * 0.05 * (s(time * 13) + s(time * 7.7)) + 0.1 * beat)).multiply(this.q1.setFromAxisAngle(Z, 0.2 * wi + 0.05 * drift(17, time * 0.5) - 0.06 * sw)); g.trunk(this.at, this.q, this.qs, this.qh);
    if (wheel) { this.wm.compose(wheel.position, wheel.quaternion, wheel.scale); }
    for (const K of SIDES) {
      const sg = K === 'L' ? -1 : 1, L = g.leg[K], A = g.arm[K], hip = g.pos[L.up1], tap = K === 'R' ? 0.03 * smoothstep(0.3, 1, s(time * 0.9)) : 0; this.t.set(seat.x + sg * 0.16, Math.max(0.16, seat.y - 0.3) + tap, hip.z - g.legLen * 0.72); this.p.set(sg * (0.35 + 0.08 * drift(sg + 21, time * 0.35)), 1, -0.4).normalize(); g.solve(L, this.t, this.p); this.q1.setFromAxisAngle(Y, -sg * 0.15).multiply(this.qh.setFromAxisAngle(X, 0.25 + tap * 3)); g.endRot(L, this.q1); g.q[g.id[K === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(this.q1);
      const sh = g.pos[A.up1], T = K === 'L' ? this.wL : this.wR; if (wheel) { const an = sg * 1.25; T.set(s(an) * wheelR, 0, -Math.cos(an) * wheelR).applyMatrix4(this.wm); } else T.set(seat.x + sg * 0.17, seat.y + 0.33, seat.z - 0.45); this.t.copy(T); let curl = 1, spread = 0; this.f.set(-sg * 0.5, -0.8, 0.1); this.o.copy(T).sub(sh).normalize().addScaledVector(Y, 0.2);
      const st = K === 'L' ? clamp(S.x[SEAT], 0, 1) : 0; if (st > 0.01) { this.t.lerp(this.p.set(seat.x - 0.24, seat.y + 0.14, seat.z - 0.12), st); this.o.lerp(this.q1v.set(-0.25, -0.35, -0.8), st); this.f.lerp(this.q1v.set(0.1, -1, 0), st); curl = 1 - 0.75 * st; } // props himself up on the seat to turn around
      // One pumps a fist, one throws both arms up, the captain waves like royalty. All point back with the left, on the side they look over, and despair into the right.
const both = act === 'cheer' && glad === 'arms', mine = both || (act === 'facepalm' ? K === 'R' : K === 'L'), m = mine ? clamp(w, 0, 1) : 0; if (m > 0.01) { const H = g.pos[g.id.head], Hq = g.q[g.id.head];
        if (act === 'cheer' && glad === 'wave') { const turn = 0.45 * s(u * 6.5); this.p.set(sh.x - 0.24, sh.y + g.armLen * 0.5, sh.z + 0.06); this.o.lerp(this.q1v.set(-0.12 + 0.12 * turn, 1, 0.1), m); this.f.lerp(this.q1v.set(-0.5 + turn, 0, 0.85), m); curl = 1 - 0.78 * m; }
        else if (act === 'cheer') { const pump = 0.5 + 0.5 * s(u * 11 + (both && sg > 0 ? 1.1 : 0)); this.p.set(sh.x + sg * (0.27 - 0.05 * pump), sh.y + g.armLen * (glad === 'fist' ? 0.32 + 0.42 * pump : 0.72 + 0.2 * pump), sh.z - 0.1 - 0.06 * pump); this.o.lerp(this.q1v.set(0, 1, -0.15), m); this.f.lerp(this.q1v.set(-sg, 0, -0.2), m); curl = both ? 1 - 0.75 * m : 1; spread = both ? 0.6 * m : 0; }
        else if (act === 'facepalm') { this.p.set(0.02, 0.05, -0.15).applyQuaternion(Hq).add(H); this.o.lerp(this.q1v.set(-0.55, 0.75, -0.1).applyQuaternion(Hq), m); this.f.lerp(this.q1v.set(0, 0, 1).applyQuaternion(Hq), m); curl = 1 - 0.88 * m; }
        else { const jab = 0.04 * s(u * 9) * (u < 1 ? 1 : 0); this.p.set(sh.x - g.armLen * 0.72, sh.y + 0.2, sh.z + g.armLen * (0.5 + jab)); this.o.lerp(this.q1v.copy(this.p).sub(sh).normalize(), m); this.f.lerp(this.q1v.set(-0.3, -1, 0), m); curl = 1 - 0.05 * m; }
        this.t.lerp(this.p, m); this.t.y += 0.1 * 4 * m * (1 - m) * (act === 'facepalm' ? 0.4 : 1); }
      g.handRot(K, this.o.normalize(), this.f, this.q1); g.softHand(K, this.q1); this.p.copy(g.hand[K].grip).applyQuaternion(this.q1); this.t.addScaledVector(this.p, -1); g.clavicle(K, this.t); this.p.set(sg * 0.8, -0.8, 0.45).normalize(); g.solve(A, this.t, this.p); g.limitHand(K, this.q1, 1.25); g.softWrist(K, this.q1); g.endRot(A, this.q1); g.fingers(K, curl, spread, act === 'point' && K === 'R' ? m : 0);
    }
    g.extras(); this.hair.update(g, world, dt, speed * speed * 0.03, time); g.write();
    const bl = (time * 0.27 + 0.3) % 1, m1 = bl > 0.96 ? s(((bl - 0.96) / 0.04) * Math.PI) : 0; this.talk = Math.max(0, this.talk - dt); const chat = talking ? 0.3 + 0.3 * s(time * 17) * s(time * 7.3) : 0; for (const o of this.faces) { const f = o.morphTargetInfluences; if (!f) continue; f[0] = Math.max(m1, pm, 0.35 * wi); f[1] = 0.9 * wi * (1 - pm); f[2] = act === 'cheer' ? clamp(w, 0, 1) : 0; f[3] = Math.max(chat, act === 'point' ? 0.4 * w : 0); f[4] = 0.4 * (1 - clamp(w, 0, 1)) * (1 - wi); }
  }
  private glance = 0;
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
