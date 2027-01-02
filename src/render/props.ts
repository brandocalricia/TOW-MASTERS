// Every object the rider can meet: ramps, rails, hazards, coins, power-ups, collectibles and secret markers.
// Models come from propbank.ts. Collision is owned by sim/world.ts; the models are built to those exact sizes.
import * as THREE from 'three/webgpu';
import { attribute, float, smoothstep, uniform, uv, varying, vec3, mix, fract, max, abs, length } from 'three/tsl';
import type { Ctx, Quality, RenderModule, View } from './types.ts';
import { World, type Feature } from '../sim/world.ts';
import { FLOATS, SQUARE, driftYaw, solidYaw } from '../sim/solid.ts';
import type { MapId } from '../data/maps.ts';
import { G, adds } from './shared.ts';
import { layerBank, loadPack, makePropMaterial, type PropModel } from './propbank.ts';
import { pickupLods } from './pickuplooks.ts';
import { Signs } from './signs.ts';
import { RISE, ROUGH, riseSign, risen, type SignKind } from './signplace.ts';
import { spoutModel, waveRampModel, waveMaterial, spoutMaterial } from './seaforms.ts';

type N = any;
export type HazardMarkers = 'off' | 'shape' | 'high';
const NEAR = 78, MAX = 640;
const RIM = { solid: new THREE.Color(1.9, 0.8, 0.22), ride: new THREE.Color(0.3, 0.27, 0.2), pick: new THREE.Color(0.5, 0.45, 0.3) };
const NONE = new THREE.Color(0, 0, 0);
/** Line of light along ramps and rails after dark, in the colour of the lamps people use on that map. */
const GUIDE: Record<string, [number, number, number]> = { pine: [0.187, 0.11, 0.0385], coral: [0.0275, 0.165, 0.176], redrock: [0.198, 0.0935, 0.0275], neon: [0.12, 0.018, 0.1], glacier: [0.066, 0.149, 0.22], sunken: [0.044, 0.187, 0.11], storm: [0.198, 0.121, 0.044] };
/** Share of the soft night light (shared.ts nightFill). Coins shine by themselves. */
const FILL = { solid: 1.05, ride: 0.95, pick: 2.4 };
/** Hazards that measured too close to the colours behind them, per map (tools/hazard-contrast.ts). */
const TINT: Record<string, [number, number, number]> = { sunken_column: [1.4, 1.32, 1.18], sunken_statue: [2.3, 2.25, 2.15], pine_rock: [0.72, 0.7, 0.74], pine_dock: [0.6, 0.56, 0.54], redrock_log: [1.55, 1.45, 1.25], glacier_icefloe: [0.72, 0.86, 1.02], redrock_pillar: [1.9, 1.2, 0.6], coral_sandbar: [1.3, 0.86, 0.46], coral_rock: [0.5, 0.4, 0.36], coral_catamaran: [1.15, 0.6, 0.34], neon_channelmark: [1.35, 1.3, 1.25], neon_buoy: [0.6, 0.42, 0.34], storm_buoy: [3.2, 2.3, 1.8], storm_mine: [1.7, 1.3, 1.1] };
/** These rise and tip with the water. Everything else stands on the bed. */
const PACK: Record<string, string> = { duck: 'pine', log: 'pine', buoy: 'pine', rock: 'pine', canoe: 'pine', jetski: 'neon', container: 'neon', ferry: 'ferry' };

/** One model drawn many times, near version and far version. */
class Batch {
  near: THREE.InstancedMesh; far: THREE.InstancedMesh; n = 0; f = 0; readonly cap: number;
  constructor(m: PropModel, mat: THREE.Material, cap: number, rim: THREE.Color, parent: THREE.Object3D, shadow: boolean) {
    this.cap = cap; const mk = (g: THREE.BufferGeometry, s: boolean) => { const i = new THREE.InstancedMesh(g, mat, cap); i.frustumCulled = false; i.castShadow = s; i.receiveShadow = true; i.userData.rim = rim; i.count = 1; i.instanceMatrix.array.fill(0); parent.add(i); return i; };
    this.near = mk(m.lods[0], shadow); this.far = mk(m.lods[1] ?? m.lods[0], false);
  }
  begin() { this.n = this.f = 0; }
  put(m: THREE.Matrix4, near: boolean) { if (near) { if (this.n < this.cap) m.toArray(this.near.instanceMatrix.array, this.n++ * 16); } else if (this.f < this.cap) m.toArray(this.far.instanceMatrix.array, this.f++ * 16); }
  end(warm: boolean) { this.fin(this.near, this.n, warm); this.fin(this.far, this.f, warm); }
  private fin(m: THREE.InstancedMesh, n: number, warm: boolean) { if (warm && !n) { m.instanceMatrix.array.fill(0, 0, 16); n = 1; } m.visible = n > 0; m.count = Math.max(n, 1); if (n) m.instanceMatrix.needsUpdate = true; }
}
/** The rocks are modelled as posts that go down to the bed. Under water they widen and get lumps, so that in clear water they look like the top of a boulder. What sticks out, and with it what a rider can hit, stays as it is. */
function widen(g: THREE.BufferGeometry) {
  if (g.userData.wide) return; g.userData.wide = true; const P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), deep = -0.45 - y; if (deep <= 0) continue; const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), lump = 1 + 0.16 * Math.sin(a * 3 + y * 1.1) + 0.1 * Math.sin(a * 5 - y * 2.3 + 1.7), k = 1 + 0.62 * Math.pow(deep, 0.85) * lump; P.setX(i, x * k); P.setZ(i, z * k); const nx = N.getX(i), nz = N.getZ(i), ny = N.getY(i) + 0.75 * Math.min(1, deep * 2) * Math.hypot(nx, nz), q = 1 / Math.hypot(nx, ny, nz); N.setXYZ(i, nx * q, ny * q, nz * q); }
  P.needsUpdate = N.needsUpdate = true; g.computeBoundingSphere();
}
interface Item { f: Feature | null; b: Batch | null; x: number; z: number; yaw: number; tilt: number; y: number; sx: number; sz: number; kind: number; gone: number; ph: number; mark: number; h: number; pitch: number; roll: number; seen: boolean; mx: number; my: number; /** drawn in by the magnet */ pull?: number }
const K = { solid: 0, ramp: 1, rail: 2, coin: 3, pick: 4, secret: 5 };

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), s3 = new THREE.Vector3();

export class Props implements RenderModule {
  group = new THREE.Group(); private bat = new Map<string, Batch>(); private items: Item[] = []; private n = 0; private frame = 0; private dark = 0; private packs = new Map<string, Map<string, PropModel>>();
  private uvMat!: THREE.Material; private extra: THREE.Material[] = []; private triMat!: THREE.Material; private marks!: Markers | Signs; private glow!: Glow; private uni = 0;
  markers: HazardMarkers = 'shape'; private map: MapId = 'pine';
  async init(ctx: Ctx) {
    this.map = ctx.map.id;
    const need = new Set<string>([ctx.map.id]); for (const [s] of ctx.map.solids) if (PACK[s]) need.add(PACK[s]); for (const s of ctx.map.movers) if (PACK[s]) need.add(PACK[s]);
    const names = [...need]; const got = await Promise.all([...names.map((f) => loadPack(f + '.bin')), loadPack('pickups.bin')]); names.forEach((f, i) => this.packs.set(f, got[i])); this.packs.set('pickups', got[got.length - 1]);
    this.uvMat = makePropMaterial({ stand: true }); this.triMat = makePropMaterial({ stand: true, tri: true, ice: ctx.map.id === 'glacier' });
    for (let i = 0; i < MAX; i++) this.items.push({ f: null, b: null, x: 0, z: 0, yaw: 0, tilt: 0, y: 0, sx: 1, sz: 1, kind: 0, gone: -1, ph: 0, mark: 0, h: 0, pitch: 0, roll: 0, seen: false, mx: 0, my: NaN });
    const skins = [...new Set([...ctx.map.solids.map((s) => s[0]), ...ctx.map.movers])];
    for (const s of skins) for (let v = 0; v < 3; v++) this.make(this.packs.get(ctx.map.id)!.has(`solid_${s}_${v}`) ? ctx.map.id : PACK[s] ?? ctx.map.id, `solid_${s}_${v}`, 32, RIM.solid, true, TINT[`${ctx.map.id}_${s}`]);
    if (ctx.map.ramp === 'wave') { this.extra.push(waveMaterial()); for (const [s, l, w, h] of [['s', 6.5, 4.4, 1.6], ['b', 8.5, 4.4, 2.3], ['x', 9, 6, 2.6]] as const) for (let v = 0; v < 2; v++) this.bat.set(`ramp_wave_${s}${v}`, new Batch(waveRampModel(l, w, h, v), this.extra[0], 32, NONE, this.group, false)); }
    if (skins.includes('spout')) { const m = spoutMaterial(), g = spoutModel(); this.extra.push(m); for (let v = 0; v < 3; v++) { const b = new Batch(g, m, 32, NONE, this.group, false); b.near.renderOrder = b.far.renderOrder = 6; this.bat.set(`solid_spout_${v}`, b); } /* after the water (5): drawn before it, the water painted over the foot and left it only where a coin stood in front, which made the coins white */ }
    for (const s of ['s', 'b', 'x']) for (let v = 0; v < 2; v++) this.make(ctx.map.id, `ramp_${ctx.map.ramp}_${s}${v}`, 32, RIM.ride, true);
    for (const r of ctx.map.id === 'neon' ? [ctx.map.rail, 'cable'] : [ctx.map.rail]) for (const v of ['m0', 'm1', 'm2', 'e0']) this.make(ctx.map.id, `rail_${r}_${v}`, 64, RIM.ride, true);
    this.make('pickups', 'coin', 256, RIM.pick, true); for (const k of ['magnet', 'boost', 'slowmo', 'shield']) this.make('pickups', 'power_' + k, 32, RIM.pick, true); this.make('pickups', 'secret', 32, RIM.pick, true); this.make(ctx.map.id, 'item_' + ctx.map.id, 32, RIM.pick, true);
    for (const [k, b] of this.bat) if (/^(solid|ramp|rail)_/.test(k)) b.near.userData.solid = b.far.userData.solid = true; // never left out of a picture, see warm.ts
    this.marks = ctx.map.sea.swell > ROUGH ? new Signs(ctx.map.sea.swell) : new Markers(); this.glow = new Glow(); this.group.add(this.marks.mesh, this.glow.mesh); ctx.scene.add(this.group);
  }
  private make(pack: string, name: string, cap: number, rim: THREE.Color, shadow: boolean, tint?: [number, number, number]) {
    let m = this.packs.get(pack)?.get(name); if (!m) return; if (/^solid_rock_/.test(name) && (pack === 'pine' || pack === 'coral')) m.lods.forEach(widen); if (pack === 'pickups') m = { ...m, lods: pickupLods(this.map, name, m.lods, layerBank().names.indexOf('plain')) }; const b = new Batch(m, m.tri ? this.triMat : this.uvMat, cap, rim, this.group, shadow); const fill = rim === RIM.solid ? FILL.solid : rim === RIM.ride ? FILL.ride : FILL.pick, c = GUIDE[this.map], guide = rim === RIM.ride && c ? [...c, name.startsWith('rail') ? -1 : /_x\d$/.test(name) ? 3 : 2.2] : null; for (const x of [b.near, b.far]) { x.userData.fill = fill; if (rim === RIM.solid) x.userData.stand = 1.3; if (guide) x.userData.guide = guide; } if (tint) b.near.userData.tint = b.far.userData.tint = new THREE.Color().setRGB(...tint); this.bat.set(name, b);
  }
  reset() { for (let i = 0; i < this.n; i++) this.items[i].f = null; this.n = 0; }
  setHazardMarkers(v: HazardMarkers) { this.markers = v; }

  private add(f: Feature, model: string, kind: number, d: number, u: number, ctx: Ctx): Item | null {
    const b = this.bat.get(model); if (!b || this.n >= MAX) return null; const i = this.items[this.n++];
    i.f = f; i.b = b; i.kind = kind; i.x = ctx.sim.path.centre(d) + u; i.z = -d; i.yaw = -ctx.sim.heading(d); i.y = f.y; i.sx = i.sz = 1; i.tilt = 0; i.gone = -1; i.pull = 0; i.ph = 0; i.mark = 0; i.h = f.h; i.pitch = i.roll = 0; i.seen = false; i.my = NaN; return i;
  }
  /** Only the sign: the sea monster draws its own body (monster.ts), but the waves hide it like anything else. */
  private sign(f: Feature, mark: SignKind, ctx: Ctx) {
    if (this.n >= MAX) return; const i = this.items[this.n++], d = mark === 3 ? f.d - f.len / 2 + 2 : f.d; i.f = f; i.b = null; i.kind = mark === 1 ? K.solid : mark === 2 ? K.ramp : K.rail; i.mark = mark; i.x = ctx.sim.path.centre(d) + f.u; i.z = -d; i.y = f.y; i.h = f.h; i.gone = -1; i.ph = 0; i.my = NaN;
  }
  onFeatures(fs: readonly Feature[], ctx: Ctx) {
    for (const f of fs) {
      if (f.hidden) continue; if (f.skin === 'monster') { if (this.marks instanceof Signs) this.sign(f, f.kind === 'solid' ? 1 : f.kind === 'ramp' ? 2 : 3, ctx); continue; }
      if (f.kind === 'solid') { const i = this.add(f, `solid_${f.skin}_${f.variant % 3}`, K.solid, f.d, f.u, ctx); if (i) { i.mark = 1; i.tilt = FLOATS.has(f.skin) ? 1 : 0; i.yaw = SQUARE.has(f.skin) ? solidYaw(f) : i.yaw + solidYaw(f); } }
      else if (f.kind === 'ramp') { const i = this.add(f, `ramp_${f.skin}_${f.w > 5 ? 'x' : f.len > 7 ? 'b' : 's'}${f.variant % 2}`, K.ramp, f.d, f.u, ctx); if (i) { i.mark = 2; i.sz = 1 / Math.cos(i.yaw); i.sx = Math.cos(i.yaw); } } // the river runs at an angle, lengths are measured along it
      else if (f.kind === 'rail') {
        const n = Math.max(1, Math.round(f.len / 4)), l = f.len / n;
        for (let k = 0; k < n; k++) { const i = this.add(f, `rail_${f.skin}_m${(f.variant + k * 2 + (k >> 1)) % 3}`, K.rail, f.d - f.len / 2 + (k + 0.5) * l, f.u, ctx); if (i) { i.y = f.h; i.sz = l / 4 / Math.cos(i.yaw) + 0.004;  if (!k) i.mark = 3; } }
        for (const s of [-1, 1]) { const i = this.add(f, `rail_${f.skin}_e0`, K.rail, f.d + (s * f.len) / 2, f.u, ctx); if (i) { i.y = f.h; if (s < 0) i.yaw += Math.PI; } }
      } else if (f.kind === 'coin') this.add(f, 'coin', K.coin, f.d, f.u, ctx);
      else if (f.kind === 'power') this.add(f, 'power_' + f.skin, K.pick, f.d, f.u, ctx);
      else if (f.kind === 'item') this.add(f, 'item_' + ctx.map.id, K.pick, f.d, f.u, ctx);
      else if (f.kind === 'secret') this.add(f, 'secret', K.secret, f.d, f.u, ctx);
    }
  }
  update(v: View, ctx: Ctx) {
    const n0 = Math.min(1, (G.night.value as number) / 0.5); this.dark = n0 * n0 * (3 - 2 * n0); const warm = this.frame++ < 12, t = v.time, bd = ctx.sim.bd, rd = v.rider.d, sm = 1 - Math.exp(-9 * v.dt);
    for (const b of this.bat.values()) b.begin(); this.marks.begin(this.markers, ctx.sim.swellAmt); this.glow.begin();
    for (let k = this.n - 1; k >= 0; k--) {
      const i = this.items[k], f = i.f!, dd = -i.z - rd;
      if (dd < -40) { const last = --this.n; this.items[k] = this.items[last]; this.items[last] = i; i.f = null; continue; }
      let x = i.x, y = i.y, z = i.z, sc = 1; if (f.rate) x += World.offsetAt(f, bd) - f.u;
      if (f.hidden) { i.gone = i.gone < 0 ? 0 : i.gone + v.dt; if (i.gone > 3) { const last = --this.n; this.items[k] = this.items[last]; this.items[last] = i; i.f = null; continue; } y -= i.gone * i.gone * 1.2; }
      if (!i.b) { // a piece of the sea monster: its sign comes up with it
        const ahead = f.d - rd; i.ph += ((ctx.sim.monster?.phase === 'done' && ahead > 0 ? 0 : risen(ahead)) - i.ph) * (1 - Math.exp(-RISE * v.dt)); if (!f.done && dd > 6) this.marks.put(x, y + ctx.sim.liftOf(f, -i.z) + Math.min(i.h, 9.5), i.z, i.mark, 0, dd, i, riseSign(i.ph)); continue;
      }
      const near = dd < NEAR;
      if (i.kind === K.solid) {
        if (i.tilt && (dd < 150 || !i.seen || ((this.frame + k) & 7) === 0)) {
          const square = SQUARE.has(f.skin), w = ctx.waterY(x, i.z), a = i.seen ? (dd < 150 ? sm : 0.5) : 1; i.pitch += (w - i.pitch) * a; // pitch holds the smoothed water height for floaters
          if (near) { const sx = ctx.waterY(x + 1, i.z) - w, sz = ctx.waterY(x, i.z + 1) - w; i.roll += (sx - i.roll) * a; i.ph += (sz - i.ph) * a; if (square) this.lie(i, x, w, a, ctx); } i.seen = true;
        }
        y += i.pitch; const sway = i.tilt ? 0.035 * Math.sin(t * 1.3 + f.variant) : 0;
        if (f.skin === 'spout') i.ph = i.roll = 0; if (f.skin === 'mine' && this.dark > 0.02 && dd < 110 && dd > -4) this.glow.put(x, y + 1.25, i.z, 2.7, 4, this.dark * Math.min(1, (110 - dd) / 25)); // its lamp: a floating mine sits so low that the swell hides the rest
        if (SQUARE.has(f.skin)) { const b = i.yaw < 0 ? 1 : -1; e.set(i.roll * b * 0.7, i.yaw, i.ph * b * 0.3 + sway * 0.5); } else e.set(i.tilt ? -i.ph * 0.8 + sway : 0, i.yaw + driftYaw(f, bd), i.tilt ? i.roll * 0.8 + sway * 0.7 : 0);
      } else if (i.kind >= K.coin) {
        if (f.done && !f.hidden) { if (i.gone < 0) i.gone = 0; i.gone += v.dt; const far = i.kind === K.coin && Math.abs(x - v.rider.pos.x) + Math.abs(z - v.rider.pos.z) > 2.6, g = i.gone / (far ? 0.42 : 0.28); if (g >= 1) continue; if (far || i.pull) { i.pull = 1; const k = g * g * (3 - 2 * g); x += (v.rider.pos.x - x) * k; z += (v.rider.pos.z - z) * k; y += (v.rider.pos.y + 1 - i.pitch - y) * k; sc = 1 - 0.75 * k * k; } else { y += g * 1.5; sc = 1 + g * 0.7 - g * g * 1.7; } } /* the magnet draws them in */
        if (dd < 160 || !i.seen) { i.pitch = ctx.waterY(x, i.z) * 0.5; i.seen = true; }
        y += i.pitch + Math.sin(t * 2.2 + i.z * 0.35) * 0.07; e.set(0, i.yaw + t * (i.kind === K.coin ? 2.8 : 1.5) + i.z * 0.22, 0);
        if (i.kind === K.coin) { if (this.dark > 0.02 && dd < 90 && dd > -4) this.glow.put(x, y, z, 1.7, 3, this.dark * Math.min(1, (90 - dd) / 25) * (sc > 1 ? 0 : 1)); }
        else this.glow.put(x, y, i.z, i.kind === K.secret ? 3 : f.kind === 'item' ? 2 : 1.6, i.kind === K.secret ? 2 : f.kind === 'item' ? 1 : f.skin === 'boost' ? 1 : 0);
      } else { y += ctx.sim.liftOf(f, -i.z); const sl = Math.atan(ctx.sim.liftSlope); e.set(Math.abs(i.yaw - -ctx.sim.heading(-i.z)) > 1.6 ? -sl : sl, i.yaw, 0); }
      i.b.put(m4.compose(p.set(x, y, z), q.setFromEuler(e), s3.set(i.sx * sc, sc, i.sz * sc)), near);
      if (i.mark && !f.done && dd > 6) this.marks.put(x, y + (i.kind === K.rail ? 0 : Math.min(i.h, 9.5)), i.z, i.mark, i.kind === K.ramp ? f.w : f.r * 2, dd, i, i.gone > 0 ? Math.max(0, 1 - i.gone * 2.5) : 1);
    }
    for (const b of this.bat.values()) b.end(warm); this.marks.end(warm, ctx.camera.position); this.glow.end();
  }
  /** A long hull lying across the river rests on the water under its whole length, not on one wave. */
  private lie(i: Item, x: number, w: number, a: number, ctx: Ctx) { const r = ctx.waterY(x + 3.2, i.z), l = ctx.waterY(x - 3.2, i.z); i.pitch += ((r + l - 2 * w) / 3) * a; i.roll += ((r - l) / 6.4 - ctx.waterY(x + 1, i.z) + w) * a; }
  setQuality(_q: Quality) {}
  dispose() { this.group.removeFromParent(); for (const b of this.bat.values()) { b.near.dispose(); b.far.dispose(); } this.uvMat.dispose(); for (const m of this.extra) m.dispose(); this.triMat.dispose(); this.marks.dispose(); this.glow.dispose(); }
}

/** Screen-facing signs above things. Shape and pattern carry the meaning, colour only helps: striped triangle = hazard, rising bars = ramp, double line = rail. */
class Markers {
  mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private n = 0; private mode: HazardMarkers = 'shape'; private hi = uniform(0);
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1); this.a = new THREE.InstancedBufferAttribute(new Float32Array(128 * 2), 2); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('info', this.a);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), info = varying(attribute('info', 'vec2') as N) as N, kind = info.x, u = (uv() as N).sub(0.5).mul(2), px = float(0.05);
    const fill = (d: N, w: N = px) => float(1).sub(smoothstep(w.negate(), w, d));
    const tri = max(abs(u.x).mul(0.866).add(u.y.mul(0.5)), u.y.negate()).sub(0.44), triIn = tri.add(0.13), stripes = smoothstep(0.42, 0.5, fract(u.x.add(u.y).mul(1.6))).mul(float(1).sub(smoothstep(0.92, 1, fract(u.x.add(u.y).mul(1.6)))));
    const bang = max(fill(length(u.sub(vec3(0, -0.26, 0).xy)).sub(0.075)), fill(max(abs(u.x).sub(0.055), abs(u.y.sub(0.08)).sub(0.2)), float(0.03)));
    const chev = (o: number) => fill(abs(u.y.sub(o).add(abs(u.x).mul(0.75))).sub(0.1)).mul(fill(abs(u.x).sub(0.62)));
    const rmp = max(chev(0.55), max(chev(0.15), chev(-0.25))), bars = max(fill(abs(abs(u.y).sub(0.22)).sub(0.09)), 0).mul(fill(abs(u.x).sub(0.7)));
    const isH = float(1).sub(smoothstep(1.4, 1.6, kind)), isR = smoothstep(2.4, 2.6, kind), isP = float(1).sub(isH).sub(isR);
    const hzA = fill(tri).mul(mix(float(1).sub(fill(triIn)).max(bang), float(1), this.hi)), hzC = mix(vec3(1, 0.5, 0.05), mix(mix(vec3(0.02), vec3(1, 0.85, 0.05), max(stripes, fill(triIn))), vec3(0.01), bang.mul(fill(triIn))), this.hi);
    m.colorNode = hzC.mul(isH).add(vec3(0.35, 0.8, 1).mul(isP)).add(vec3(0.75, 0.9, 1).mul(isR)).mul((G.night as N).mul(0.2).add(1.5)) as N;
    m.opacityNode = hzA.mul(isH).add(rmp.mul(isP)).add(bars.mul(isR)).mul(info.y) as N; m.fog = false;
    this.mesh = new THREE.InstancedMesh(g, m, 128); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.count = 1;
  }
  begin(mode: HazardMarkers, _swell: number) { this.n = 0; this.mode = mode; this.hi.value = mode === 'high' ? 1 : 0; }
  put(x: number, y: number, z: number, kind: number, _w: number, dd: number, _was?: unknown, _k = 1) {
    if (this.mode === 'off' || dd > 125 || this.n >= 128 || (this.mode === 'shape' && kind !== 1)) return; const high = this.mode === 'high';
    const a = Math.min(1, (125 - dd) / 25) * Math.min(1, (dd - 6) / 10) * (high ? 0.95 : 0.5), s = (high ? 0.7 : 0.42) * (1 + dd * (high ? 0.016 : 0.011));
    m4.compose(p.set(x, y + 0.55 + s * 0.6, z), q.identity(), s3.set(s, s, s)); m4.toArray(this.mesh.instanceMatrix.array, this.n * 16); this.a.setXY(this.n++, kind, a);
  }
  end(_warm: boolean, _eye?: THREE.Vector3) { this.mesh.visible = this.n > 0; this.mesh.count = Math.max(1, this.n); if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; } }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const GLOWS = 96;
/** Soft additive halos behind pickups, and behind coins after dark. */
class Glow {
  mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private n = 0;
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1); this.a = new THREE.InstancedBufferAttribute(new Float32Array(GLOWS * 3), 3); g.setAttribute('glow', this.a);
    const m = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), r = length((uv() as N).sub(0.5)).mul(2), k = float(1).sub(r).max(0);
    const c = varying(attribute('glow', 'vec3') as N) as N; m.colorNode = c.mul(k.pow(3).mul(0.55).add(smoothstep(0.1, 0, abs(r.sub(0.72))).mul(0.05).mul(c.z.mul(7).min(1).sub(0.35).max(0).mul(1.54)))).mul((G.night as N).mul(0.5).add(0.5)) as N; m.fog = false;
    this.mesh = new THREE.InstancedMesh(g, m, GLOWS); this.mesh.frustumCulled = false; this.mesh.renderOrder = 19;
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, s: number, c: number, k = 1) {
    if (this.n >= GLOWS) return; m4.compose(p.set(x, y, z - 0.1), q.identity(), s3.set(s, s, s)); m4.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    if (c === 0) this.a.setXYZ(this.n++, 0.2, 0.75, 1); else if (c === 1) this.a.setXYZ(this.n++, 1, 0.55, 0.15); else if (c === 3) this.a.setXYZ(this.n++, 0.42 * k, 0.24 * k, 0.05 * k); else if (c === 4) this.a.setXYZ(this.n++, 1.1 * k, 0.2 * k, 0.06 * k); else this.a.setXYZ(this.n++, 0.6, 0.25, 1);
  }
  end() { this.mesh.visible = this.n > 0; this.mesh.count = Math.max(1, this.n); if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; } }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
