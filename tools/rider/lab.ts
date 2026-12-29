// Runs the rider's movement in Node, without a browser: real simulation, real skeleton, real pose code. Draws stick films and measures joints.
//   node tools/rider/lab.ts film out.png "ride=proboard&do=jump180&fps=10&view=side&cols=10&n=30&from=0.4&gear=start&preset=0"
//   node tools/rider/lab.ts measure "seconds=60&ride=proboard&gear=end"
import { readFileSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { Sim, noInput, type Input, type SimEvent } from '../../src/sim/rider.ts';
import { Bot, SKILLS } from '../../src/sim/bot.ts';
import { DemoBot } from '../../src/game/demo.ts';
import { loadShape } from './shape.ts';
import { SIGNATURES } from '../../src/data/tricks.ts';
import { MAPS } from '../../src/data/maps.ts';
import { type RiderLook } from '../../src/data/look.ts';
import { TEST_LOOKS as PRESETS } from './testLooks.ts';
import { ride as rideDef, type RideId } from '../../src/data/gear.ts';
import { loadBase, shapeBody } from '../../src/render/rider/body.ts';
import { Ragdoll, fallStart } from '../../src/render/rider/ragdoll.ts';
import { Rig } from '../../src/render/rider/rig.ts';
import { cutOf } from '../../src/render/rider/cut.ts';
import { takeoffIn } from '../../src/render/rider/motion.ts';
import { Animator, type AnimState } from '../../src/render/rider/pose.ts';
import { BOAT1, BOAT10, RIDE1, RIDE10 } from '../bots/harness.ts';

const root = new URL('../../public/', import.meta.url);
globalThis.fetch = (async (u: any) => new Response(readFileSync(new URL(String(u).replace(/^\//, ''), root)))) as any;
const EXTRA = 8, Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
/** The skeleton of one look, with no meshes. Same numbers as buildRider in create.ts. */
export async function skeleton(look: RiderLook): Promise<Rig> {
  const base = await loadBase(), s = shapeBody(base, look), nb = base.bones.length, N = nb + EXTRA, id: Record<string, number> = { ...base.boneId }; ['hair1', 'hair2', 'dyn1', 'dyn2', 'dyn3', 'cape1', 'cape2', 'cape3'].forEach((n, i) => (id[n] = nb + i));
  const rest = new Float32Array(N * 3), parent = new Int16Array(N); rest.set(s.heads); base.bones.forEach((b, i) => (parent[i] = b.p)); parent[nb] = id.head; parent[nb + 1] = nb; parent[nb + 2] = id.root; parent[nb + 3] = nb + 2; parent[nb + 4] = nb + 3; parent[nb + 5] = id.spine01; parent[nb + 6] = nb + 5; parent[nb + 7] = nb + 6; for (let i = 0; i < EXTRA; i++) rest.set([0, 1, 0.1 * i], (nb + i) * 3);
  const bones = Array.from({ length: N }, () => new THREE.Bone()); return new Rig({ look, base, shaped: s, bones, rest, parent, boneId: id } as any);
}
export interface Shot { name: string; map?: string; warm?: number; input: (s: Sim, t: number, i: Input) => void }
/** Scripted rides. The script looks at the simulation, so the same trick works on every gear level. */
const approach = (s: Sim, i: Input, side = 1) => { const air = s.mode === 'air'; if (air) return; const cut = (s as any).__in; if (!cut) { i.right = side > 0; i.left = !i.right; if (s.u * side > 8.5) (s as any).__in = 1; } else if (cut === 1) { i.left = side > 0; i.right = !i.left; const w = Math.abs(s.u) - 3.4; i.jump = w < 2.6 && w > 0.2; if (s.u * side < 1.5) (s as any).__in = 2; } };
const jump = (f: (s: Sim, i: Input) => void, side = 1) => (s: Sim, _t: number, i: Input) => { approach(s, i, side); if (s.mode === 'air' && s.airT > 0.05) f(s, i); };
const yawTo = (deg: number) => (s: Sim, i: Input) => { const left = Math.abs(deg) * Math.PI / 180 - Math.abs(s.yaw); if (left > 1.5) { i.right = deg > 0; i.left = deg < 0; } };
const grab = (k: keyof Input) => (s: Sim, i: Input) => { if (s.airT > 0.2 && s.timeToLand() > 0.35) (i as any)[k] = true; };
export const DO: Record<string, (s: Sim, t: number, i: Input) => void> = {
  ride: () => {}, carve: (_s, t, i) => { const k = t % 4; i.right = k < 1.6; i.left = k > 2 && k < 3.6; }, left: (_s, _t, i) => { i.left = true; }, right: (_s, _t, i) => { i.right = true; },
  jump: jump(() => {}), jumpT: jump(() => {}, -1), jump180: jump(yawTo(180)), jump360: jump(yawTo(360)), jump720: jump(yawTo(-720)), back: jump((s, i) => { i.back = Math.abs(s.flip) < 4.2; }), front: jump((s, i) => { i.fwd = Math.abs(s.flip) < 4.2; }),
  indy: jump(grab('gRight')), melon: jump(grab('gLeft')), nose: jump(grab('gUp')), tail: jump(grab('gDown')), hop: (_s, t, i) => { i.jump = t > 0.4 && t < 0.75; },
  press: (_s, t, i) => { i.gDown = t > 0.5 && t < 2.2; i.gUp = t > 2.6 && t < 4; }, butterL: (_s, t, i) => { i.gLeft = t > 0.5 && t < 2.2; }, pass: jump((s, i) => { yawTo(360)(s, i); i.alt = Math.abs(s.yaw) > 1.6 && Math.abs(s.yaw) < 2.6; }),
  rail: (s, t, i) => { const q = s as any; if (t >= 0.8 && !q.__r) { q.__r = 1; s.y = 1.6; q.mountRail({ kind: 'rail', id: 3, d: s.d + 26, u: s.u, h: 1.1, len: 50, w: 0.9, r: 0.45, skin: 'log', spot: '', done: false }); } if (s.mode === 'rail') { i.left = s.railB > 0.12; i.right = s.railB < -0.12; i.gLeft = q.railT > 1.2 && q.railT < 2; } },
  wobble: (s, t) => { if (t > 0.6 && !(s as any).__w) { (s as any).__w = 1; s.wobble = 0.62; s.wobbleDir = 1; } },
  ...Object.fromEntries(SIGNATURES.map((g) => ['sig_' + g.id, jump((s, i) => { if (s.airT < 0.1) { s.flow = 1; return; } if (!s.sig && s.airT < 0.3) { i.sig = true; if (g.key) (i as any)[g.key] = true; } })])),
  butter: (_s, t, i) => { i.gRight = t > 0.5 && t < 2.2; }, alt: (_s, t, i) => { i.alt = t > 0.5 && t < 0.6; },
};
const PIVOT = 0.95, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3();
/** Same maths as Game.fillView. */
export function fill(s: Sim, r: AnimState['r'], tow: THREE.Vector3) {
  const hb = -s.heading(s.bd), hr = -s.heading(s.d), Q = q1.setFromAxisAngle(Y, hb); tow.set(0, 2.15, 0.4).applyQuaternion(Q).add(v1.set(s.path.centre(s.bd), s.by, -s.bd));
  Object.assign(r, { d: s.d, u: s.u, heading: hr, vu: s.vu, vy: s.vy, mode: s.mode, edge: s.edge, tension: s.tension, crouch: s.crouch, load: s.load, yaw: s.yaw, flip: s.flip, airT: s.airT, ttl: s.mode === 'air' ? s.timeToLand() : 0, landImpact: s.landImpact, wobble: s.wobble, wobbleDir: s.wobbleDir, grab: s.grab, grabT: s.grabT, surface: s.surface, sig: s.sig?.id ?? null, sigT: s.sigT, sigLen: s.sig?.time ?? 0, pass: s.passAnim, railB: s.railB, switched: s.switched, foilH: s.foilH, waterY: s.waterY, fallT: s.fallT, fallWhy: null, flow: s.flow, power: s.power, shield: s.shield });
  const cut = cutOf(r, s, s.t), wob = s.wobble * Math.sin(s.t * 13) * 0.35; r.quat.setFromAxisAngle(Y, hr - cut).multiply(q1.setFromAxisAngle(Z, -s.edge * 0.62 - wob - (s.mode === 'rail' ? s.railB * 0.5 : 0))).multiply(q1.setFromAxisAngle(X, -s.flip)).multiply(q2.setFromAxisAngle(Y, -s.yaw));
  const w = s.mode === 'air' ? 1 : 0; r.pos.set(0, -PIVOT, 0).applyQuaternion(r.quat).multiplyScalar(w); r.pos.y += w * PIVOT; r.pos.add(v1.set(s.x, s.y, -s.d));
}
export interface RunOpt { /** performs a Trick Book entry with the ride's own numbers on the best boat (or boat: 'start') */ book?: string; boat?: string; ride?: string; gear?: string; preset?: number; do?: string; seed?: number; map?: string; goofy?: boolean; look?: RiderLook; hz?: number; bot?: string; hazards?: boolean; /** true: gets up again like Free Ride */ free?: boolean; /** wipeout style */ style?: string; /** seconds until a fall is forced, and why */ fallAt?: number; why?: string }
export interface Frame { sim: Sim; rig: Rig; anim: Animator; st: AnimState; t: number; ev: SimEvent[]; grp: THREE.Object3D; doll: Ragdoll; falling: boolean }
export async function* run(o: RunOpt): AsyncGenerator<Frame> {
  const def = rideDef((o.ride ?? 'proboard') as RideId), end = o.gear === 'end', look = o.look ?? PRESETS[o.preset ?? 0], rig = await skeleton(look), anim = new Animator(rig, def, o.goofy ?? look.goofy, look.celebration), hz = o.hz ?? 60, dt = 1 / hz;
  const mk = (seed: number) => new Sim({ map: (MAPS as any)[o.map ?? 'pine'], seed, ride: o.book ? def.stats : end ? RIDE10 : o.gear === 'mid' ? { edge: 5, pop: 6, spin: 6, stability: 6, glide: 5 } : RIDE1, boat: end || (o.book && o.boat !== 'start') ? BOAT10 : BOAT1, cls: def.cls, hazards: o.hazards ?? !!o.bot, freeRide: o.free ?? true });
  const sim = mk(o.seed ?? 5), bot = o.book ? new DemoBot(o.book) : o.bot ? new Bot((SKILLS as any)[o.bot], o.seed ?? 5) : null, inp = noInput(), tow = new THREE.Vector3(), r: any = { cut: 0, cutT: -1, pos: new THREE.Vector3(), quat: new THREE.Quaternion() }, st: AnimState = { speed: 10, popIn: 9, r, dt, time: 0, boatTow: tow }, act = DO[o.do ?? 'ride'], fr: Frame = { sim, rig, anim, st, t: 0, ev: [], grp: new THREE.Object3D(), doll: new Ragdoll(), falling: false }, A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), cause = { trip: 0, yaw: 0, flip: 0 }, waterY = (x: number, z: number) => { const d = -z; return sim.waterAt(x - sim.path.centre(d), sim.bd - 3.2 - d, d); }; { const S = await loadShape(def.id); if (S) Object.assign(anim.dim, S.dim); } for (let i = 0; i < 120 * 3; i++) sim.step(noInput()); sim.events.length = 0; let t = 0;
  for (let n = 0; ; n++) { fr.ev.length = 0; for (let k = 0; k < Math.round(120 / hz); k++) { for (const q in inp) (inp as any)[q] = false; if (o.fallAt !== undefined && t >= o.fallAt && t < o.fallAt + 0.01 && sim.mode !== 'fall') sim.fall((o.why ?? 'landing') as any, ''); if (!bot) act(sim, t, inp); sim.step(bot ? bot.step(sim) : inp); for (const e of sim.events) { fr.ev.push(e); if (e.t === 'land') { const T = e.trick, big = T.grade === 'perfect' || !!T.sig || Math.abs(T.flip) > 1; anim.landed(T.grade !== 'sketchy' && (Math.abs(T.spin) >= 180 || T.flip !== 0 || big), big && (Math.abs(T.spin) > 180 || T.flip !== 0 || !!T.sig)); } if (e.t === 'respawn') { anim.getUp(); fr.falling = false; } if (e.t === 'fall') { const sd = ((o.seed ?? 5) * 7919 + Math.floor(sim.distance * 13)) >>> 0; fallStart(sd, e.why, sim, A3, B3, cause); fr.doll.start(rig, fr.grp, A3, B3, sd, o.style ?? look.wipeout, cause); fr.falling = true; } } sim.events.length = 0; sim.fresh.length = 0; t += 1 / 120; } fill(sim, r, tow); st.dt = dt; st.speed = sim.speed; st.popIn = sim.mode === 'water' ? takeoffIn(sim.u, sim.vu, sim.d, sim.bd - 3.2 - sim.d, sim.speed, sim.load > 0.15, sim.world.features) : 9; st.time = t; fr.t = t; if (fr.falling) { fr.doll.boat.set(sim.path.centre(sim.bd), sim.by, -sim.bd); fr.doll.step(dt, waterY); fr.doll.apply(rig, fr.grp); } else { anim.update(st); fr.grp.position.copy(anim.groupP); fr.grp.quaternion.copy(anim.groupQ); } yield fr; }
}
/** The joints that are measured. */
export const JOINTS = (g: Rig): [string, number][] => [['hips', g.id.root], ['spine', g.spine[2]], ['chest', g.spine[4]], ['neck', g.neck[1]], ['head', g.id.head], ['shoulder L', g.arm.L.up2], ['shoulder R', g.arm.R.up2], ['elbow L', g.arm.L.lo1], ['elbow R', g.arm.R.lo1], ['wrist L', g.arm.L.end], ['wrist R', g.arm.R.end], ['hip L', g.leg.L.up2], ['hip R', g.leg.R.up2], ['knee L', g.leg.L.lo1], ['knee R', g.leg.R.lo1], ['ankle L', g.leg.L.end], ['ankle R', g.leg.R.end]];
const parentOf = (g: Rig, name: string, i: number) => name === 'hips' ? -1 : name === 'head' || name === 'neck' ? g.spine[4] : name === 'chest' || name === 'spine' ? g.id.root : name.startsWith('shoulder') ? g.spine[4] : name.startsWith('elbow') ? (name.endsWith('L') ? g.arm.L.up2 : g.arm.R.up2) : name.startsWith('wrist') ? (name.endsWith('L') ? g.arm.L.lo1 : g.arm.R.lo1) : name.startsWith('hip ') ? g.id.root : name.startsWith('knee') ? (name.endsWith('L') ? g.leg.L.up2 : g.leg.R.up2) : name.endsWith('L') ? g.leg.L.lo1 : g.leg.R.lo1;
/** Joint angles over time: speed of each joint against its parent (deg/s). */
export class Speeds { j: [string, number][]; pa: number[]; last: THREE.Quaternion[]; v: number[]; q = new THREE.Quaternion(); fresh = true; constructor(g: Rig) { this.j = JOINTS(g); this.pa = this.j.map(([n, i]) => parentOf(g, n, i)); this.last = this.j.map(() => new THREE.Quaternion()); this.v = this.j.map(() => 0); }
  step(g: Rig, dt: number) { this.j.forEach(([, i], k) => { if (this.pa[k] >= 0) this.q.copy(g.q[this.pa[k]]).invert().multiply(g.q[i]); else this.q.copy(g.q[i]); const d = Math.min(1, Math.abs(this.q.dot(this.last[k]))); this.v[k] = this.fresh ? 0 : (2 * Math.acos(d) * 180) / Math.PI / dt; this.last[k].copy(this.q); }); this.fresh = false; return this.v; } }
/** How far each joint is bent away from rest (degrees): total turn of spine and neck, bend without twist at hip, shoulder, wrist and ankle. */
const relQ = new THREE.Quaternion(), relV = new THREE.Vector3();
export function bends(g: Rig, out: Record<string, number>) {
  const turn = (a: number, b: number) => (2 * Math.acos(Math.min(1, Math.abs(relQ.copy(g.q[a]).invert().multiply(g.q[b]).w))) * 180) / Math.PI, bend = (a: number, b: number, d: THREE.Vector3) => { relQ.copy(g.q[a]).invert().multiply(g.q[b]); relV.copy(d).applyQuaternion(relQ); return (Math.acos(Math.max(-1, Math.min(1, relV.dot(d)))) * 180) / Math.PI; }, chest = g.spine[4]; const put = (k: string, x: number) => { out[k] = Math.max(out[k] ?? 0, x); };
  put('spine', turn(g.id.root, chest)); put('neck', turn(chest, g.id.head)); for (const k of ['L', 'R'] as const) { const A = g.arm[k], L = g.leg[k]; put('shoulder', bend(chest, A.up2, A.d1)); put('wrist', bend(A.lo2, A.end, g.hand[k].out)); put('hip', bend(g.id.root, L.up2, L.d1)); put('ankle', bend(L.lo2, L.end, FWD)); }
}
const FWD = new THREE.Vector3(0, 0, -1);
export interface Air { t: number; dur: number; peak: number[]; still: number[]; /** how much the joints speed up and slow down together, 1 = one block */ step: number }
export async function measure(o: RunOpt & { seconds?: number; still?: number }) {
  let sp: Speeds | null = null, airs: Air[] = [], cur: { v: number[][]; t0: number } | null = null, top: number[] = [], topAt: string[] = [], n = 0, knee = [180, 0], elbow = [180, 0], bad = 0, ms = 0; const hz = o.hz ?? 60, dt = 1 / hz, lim = o.still ?? 3, a = new THREE.Vector3(), b = new THREE.Vector3();
  const bent: Record<string, number> = {}; let sinceReset = 0;
  for await (const f of run(o)) {
    if (f.t > (o.seconds ?? 60)) break; const g = f.rig; if (!sp) { sp = new Speeds(g); top = sp.j.map(() => 0); topAt = sp.j.map(() => ''); } if (f.sim.mode === 'fall') { cur = null; sp.fresh = true; sinceReset = 0; continue; } const v = sp.step(g, dt); n++; sinceReset++; bends(g, bent); for (const p of g.pos) if (!Number.isFinite(p.x)) bad++; for (const q of g.q) if (!Number.isFinite(q.x)) bad++;
    if (sinceReset > 20) v.forEach((x, k) => { if (x > top[k]) { top[k] = x; topAt[k] = `${f.t.toFixed(2)} ${f.sim.mode}${f.sim.sig ? ' ' + f.sim.sig.id : ''}${f.sim.grab ? ' ' + f.sim.grab : ''} air ${f.sim.airT.toFixed(2)}`; } });
    for (const k of ['L', 'R'] as const) { for (const [L, r] of [[g.leg[k], knee], [g.arm[k], elbow]] as const) { a.copy(g.pos[L.up1]).sub(g.pos[L.lo1]).normalize(); b.copy(g.pos[L.end]).sub(g.pos[L.lo1]).normalize(); const d = (Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180) / Math.PI; r[0] = Math.min(r[0], d); r[1] = Math.max(r[1], d); } }
    if (f.sim.mode === 'air') { cur ??= { v: [], t0: f.t }; cur.v.push(v.slice()); }
    else if (cur) { const c = cur; cur = null; const dur = c.v.length * dt; if (dur > 0.5) { const J = sp.j.length, peak: number[] = [], still: number[] = []; for (let k = 0; k < J; k++) { let m = 0, at = 0, run = 0, best = 0; c.v.forEach((row, i) => { if (row[k] > m) { m = row[k]; at = i; } if (row[k] < lim) best = Math.max(best, ++run); else run = 0; }); peak.push(at / c.v.length); still.push(best * dt); } airs.push({ t: c.t0, dur, peak, still, step: together(c.v) }); } }
  }
  void ms; return { bent, joints: sp!.j.map((x) => x[0]), airs, top, topAt, frames: n, knee, elbow, bad };
}
/** Mean correlation between the speed curves of all pairs of joints (hips left out: they carry the spin itself). */
function together(v: number[][]) { const J = v[0].length, m: number[] = [], d: number[] = []; for (let k = 1; k < J; k++) { const a = v.reduce((s, r) => s + Math.min(r[k], 2000), 0) / v.length; m[k] = a; d[k] = Math.sqrt(v.reduce((s, r) => s + (Math.min(r[k], 2000) - a) ** 2, 0)) || 1; } let sum = 0, n = 0; for (let i = 1; i < J; i++) for (let j = i + 1; j < J; j++) { sum += v.reduce((s, r) => s + (Math.min(r[i], 2000) - m[i]) * (Math.min(r[j], 2000) - m[j]), 0) / (d[i] * d[j]); n++; } return sum / n; }
/** Spread of the moments at which the joints move fastest, as a share of the jump (0 = all together). */
export const spread = (a: Air) => { const s = [...a.peak].sort((x, y) => x - y); return s[Math.floor(s.length * 0.85)] - s[Math.floor(s.length * 0.15)]; };

// --- drawing
const LIMB: [string, string, number, string][] = [];
function draw(f: Frame, view: string, W: number, H: number, zoom: number): string {
  const g = f.rig, r = f.st.r, GQ = f.grp.quaternion, GP = f.grp.position, out: { z: number; s: string }[] = [], P = (i: number) => w3(g.pos[i]), w3 = (p: THREE.Vector3) => p.clone().applyQuaternion(GQ).add(GP); void LIMB;
  const yaw = r.heading + (view === 'side' ? -Math.PI / 2 : view === 'left' ? Math.PI / 2 : view === 'front' ? Math.PI : view === 'q' ? -0.7 : 0), pitch = view === 'chase' ? 0.18 : 0.08, C = new THREE.Vector3(r.pos.x, Math.max(f.sim.y, f.sim.waterY) + 0.85, r.pos.z), fw = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), rt = new THREE.Vector3().crossVectors(fw, Y).normalize(), up = new THREE.Vector3().crossVectors(rt, fw); C.x = f.sim.x; C.z = -f.sim.d; if (f.falling) C.set(GP.x, Math.max(f.sim.waterY + 0.35, GP.y), GP.z);
  const pr = (p: THREE.Vector3): [number, number, number] => { const d = p.clone().sub(C); return [W / 2 + d.dot(rt) * zoom, H / 2 - d.dot(up) * zoom, d.dot(fw)]; };
  const cap = (a: THREE.Vector3, b: THREE.Vector3, w: number, c: string) => { const p = pr(a), q = pr(b); out.push({ z: (p[2] + q[2]) / 2, s: `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="#111" stroke-width="${(w * zoom + 2).toFixed(1)}" stroke-linecap="round"/><line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${c}" stroke-width="${(w * zoom).toFixed(1)}" stroke-linecap="round"/>` }); };
  for (const [k, ca, cl] of [['L', '#f0a35c', '#4a7fd0'], ['R', '#ffd9a8', '#8fc0ff']] as const) { const A = g.arm[k], L = g.leg[k]; cap(P(A.up1), P(A.lo1), 0.085, ca); cap(P(A.lo1), P(A.end), 0.07, ca); cap(P(A.end), P(g.hand[k].fingers[2][0]), 0.075, '#fff'); cap(P(L.up1), P(L.lo1), 0.15, cl); cap(P(L.lo1), P(L.end), 0.105, cl); cap(P(L.end), w3(new THREE.Vector3(0, -0.03, -0.17).applyQuaternion(g.q[L.end]).add(g.pos[L.end])), 0.08, '#222'); }
  const s0 = P(g.id.root), s1 = P(g.spine[2]), s2 = P(g.spine[4]), nk = P(g.id.neck01), hd = P(g.id.head); cap(s0, s1, 0.25, '#2d3f8a'); cap(s1, s2, 0.26, '#c8402f'); cap(s2, nk, 0.27, '#c8402f'); cap(P(g.arm.L.up1), P(g.arm.R.up1), 0.13, '#c8402f'); cap(nk, hd, 0.1, '#ffd9a8'); const top = w3(new THREE.Vector3(0, 0.1, 0).applyQuaternion(g.q[g.id.head]).add(g.pos[g.id.head])); cap(hd, top, 0.17, '#ffd9a8'); const nose = w3(new THREE.Vector3(0, 0.05, -0.12).applyQuaternion(g.q[g.id.head]).add(g.pos[g.id.head])); cap(nose, nose, 0.05, '#d22');
  if (!f.falling) { const D = f.anim.dim, B = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => pr(w3(new THREE.Vector3(x * D.w * 0.9, f.anim.ride.feet.l[1] - 0.02, z * D.l).applyMatrix4(f.anim.rideM)))), N = pr(w3(new THREE.Vector3(0, f.anim.ride.feet.l[1], -D.l * 0.9).applyMatrix4(f.anim.rideM))); out.push({ z: (B[0][2] + B[2][2]) / 2 + 0.05, s: `<polygon points="${B.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="#7a3fb0" stroke="#111" stroke-width="3" stroke-linejoin="round"/><circle cx="${N[0]}" cy="${N[1]}" r="3" fill="#ff0"/>` });
  const h = w3(f.anim.handle), t = pr(h), e = pr(h.clone().add(f.st.boatTow.clone().sub(h).normalize().multiplyScalar(2))); out.push({ z: t[2] - 0.05, s: `<line x1="${t[0]}" y1="${t[1]}" x2="${e[0]}" y2="${e[1]}" stroke="#ff0" stroke-width="1.5"/><circle cx="${t[0]}" cy="${t[1]}" r="3.5" fill="#ff0" stroke="#000"/>` }); }
  const wl = H / 2 - (f.sim.waterY - C.y) * zoom; out.sort((a, b) => b.z - a.z); return `<rect width="${W}" height="${H}" fill="#aebfc4"/><rect y="${wl}" width="${W}" height="${H}" fill="#5d8790"/>${out.map((x) => x.s).join('')}<text x="4" y="13" font-size="12" font-family="monospace" fill="#000">${f.t.toFixed(2)} ${f.sim.mode}${f.sim.mode === 'air' ? ` ${f.sim.airT.toFixed(2)}/${f.sim.timeToLand().toFixed(2)}` : ''} ${f.sim.grab ?? f.sim.sig?.id ?? ''}</text>`;
}
async function film(out: string, q: URLSearchParams) {
  const sharp = (await import('sharp')).default, fps = Number(q.get('fps') ?? 10), n = Number(q.get('n') ?? 30), cols = Number(q.get('cols') ?? 10), W = Number(q.get('w') ?? 190), H = Number(q.get('h') ?? 230), zoom = Number(q.get('zoom') ?? 92), views = (q.get('view') ?? 'side').split(','), from = q.get('from') ?? '0', o: RunOpt = { ride: q.get('ride') ?? undefined, gear: q.get('gear') ?? undefined, preset: Number(q.get('preset') ?? 0), do: q.get('do') ?? undefined, seed: Number(q.get('seed') ?? 5), map: q.get('map') ?? undefined, bot: q.get('bot') ?? undefined, free: q.get('free') !== '0', style: q.get('style') ?? undefined, why: q.get('why') ?? undefined, fallAt: q.has('fall') ? Number(q.get('fall')) : undefined }, tiles: string[] = []; let next = -1, start = -1;
  // from=air:-0.4 starts 0.4 s before the first take-off, from=land:-0.2 before the first landing: a dry run finds the moment
  let t0 = Number(from); if (from.includes(':')) { const [w, d] = from.split(':'); let was = 'water'; for await (const f of run(o)) { if (w === 'air' ? f.sim.mode === 'air' : was === 'air' && f.sim.mode !== 'air') { t0 = f.t + Number(d); break; } was = f.sim.mode; if (f.t > 60) throw new Error('no jump'); } }
  for await (const f of run(o)) { if (f.t < t0 - 1e-6) continue; if (start < 0) { start = f.t; next = f.t; } if (f.t >= next - 1e-6) { next += 1 / fps; tiles.push(views.map((v, k) => `<svg x="0" y="${k * H}" width="${W}" height="${H}">${draw(f, v, W, H, zoom)}</svg>`).join('')); } if (tiles.length >= n) break; }
  const rh = H * views.length, rows = Math.ceil(tiles.length / cols); await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * W}" height="${rows * rh}">${tiles.map((s, i) => `<svg x="${(i % cols) * W}" y="${Math.floor(i / cols) * rh}" width="${W - 2}" height="${rh - 2}">${s}</svg>`).join('')}</svg>`)).png().toFile(out);
}
if (process.argv[1]?.endsWith('lab.ts')) {
  const [, , cmd, a, b] = process.argv; if (cmd === 'film') await film(a, new URLSearchParams(b));
  else { const q = new URLSearchParams(a), m = await measure({ ride: q.get('ride') ?? undefined, gear: q.get('gear') ?? undefined, bot: q.get('bot') ?? 'strong', seconds: Number(q.get('seconds') ?? 60), preset: Number(q.get('preset') ?? 0), seed: Number(q.get('seed') ?? 5), hz: Number(q.get('hz') ?? 60) }), avg = (x: number[]) => x.reduce((s, y) => s + y, 0) / Math.max(1, x.length);
    console.log(`${m.frames} frames, ${m.airs.length} jumps, air ${avg(m.airs.map((x) => x.dur)).toFixed(2)} s, peak spread ${avg(m.airs.map(spread)).toFixed(2)} (worst ${Math.min(...m.airs.map(spread)).toFixed(2)}), in step ${avg(m.airs.map((x) => x.step)).toFixed(2)}, knee ${m.knee.map((x) => x.toFixed(0))}, elbow ${m.elbow.map((x) => x.toFixed(0))}, bad ${m.bad}\nmost bent: ${Object.entries(m.bent).map(([k, x]) => k + ' ' + x.toFixed(0)).join(', ')}`);
    m.joints.forEach((j, k) => console.log(j.padEnd(11), 'longest still in air', Math.max(...m.airs.map((x) => x.still[k])).toFixed(2), 'mean', avg(m.airs.map((x) => x.still[k])).toFixed(2), ' fastest', m.top[k].toFixed(0).padStart(5), 'deg/s at', m.topAt[k])); }
}
