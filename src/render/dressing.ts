// World dressing: the camps, bars, stalls, huts and wreckage people left along the water, and the people themselves.
// Little scenes picked from the seed, in clusters with empty stretches between. Nothing stands inside the riding lane.
import { HEARD, ShoreSounds } from '../data/heard.ts';
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, cross as cross_, float, floor, fract, mix, mx_noise_float, normalGeometry, normalize as normalize_, positionGeometry, positionPrevious, positionWorld, transformNormalToView, uniform, uv, varying as varying_, vec2 as vec2_, vec3 } from 'three/tsl';
import type { Ctx, View } from './types.ts'; import type { SimEvent } from '../sim/rider.ts'; import { G, adds, skyIrradiance } from './shared.ts'; import { Structures, placed, turnN, type Cell } from './landStructures.ts'; import { soft } from './landMaterial.ts'; import { loadTexture } from './foliage.ts'; import { kitLook, kitTextures } from './kitSurface.ts'; import { KIT } from './dressingKit.ts'; import { CROWD_NEAR, crowd, crowdSeed } from './crowdKit.ts'; import { MACHINES, machineMaterial, machineSheet } from './kitShips.ts'; import { mulberry32, hash2, type Rng } from '../core/rng.ts'; import { rnd2 } from './landNoise.ts';
type N = any; const at = attribute as N, sst = soft, varying = varying_ as N, vec2 = vec2_ as N, normalize = normalize_ as N, cross = cross_ as N;
/** Half width of the riding lane kept free of anything solid, metres from the boat's line. */
const LANE = 15.4;
/** Boats, floes and cargo look like the things you must dodge, so they stay further out. */
const CLEAR = 25;
/** People step out of the way of these, toward the water. */
const BULKY = ['tent', 'table', 'cart', 'snowcat', 'canoes', 'woodpile', 'hammock', 'raft'];
/** model -> how far it is drawn, copies, floats on the water */
type Spec = [string, number, number, boolean?];
const SETS: Record<string, Spec[]> = {
  pine: [['rowboat', 700, 30, true], ['jetty', 800, 20], ['tent', 700, 30], ['fire', 400, 16], ['strings', 700, 14], ['table', 420, 20], ['woodpile', 420, 16], ['canoes', 560, 14], ['boathouse', 1500, 10], ['trail', 380, 20], ['laundry', 480, 12], ['fallen', 600, 16], ['lookout', 2600, 8], ['rod', 200, 20], ['flame', 500, 16], ['lantern', 420, 30], ['bunting', 700, 10]],
  coral: [['bar', 1200, 14], ['hammock', 420, 18], ['parasol', 700, 50], ['boards', 520, 16], ['sail', 2200, 20, true], ['tiki', 600, 60], ['stilt', 1600, 16], ['crabpots', 340, 16], ['drift', 400, 20], ['rowboat', 700, 16, true], ['jetty', 700, 8], ['lantern', 420, 20], ['fire', 400, 10], ['flame', 500, 10], ['bunting', 700, 12], ['laundry', 480, 8]],
  redrock: [['mine', 1200, 10], ['cart', 480, 14], ['bridge', 2200, 8], ['slab', 620, 14], ['tent', 600, 16], ['fire', 400, 12], ['flame', 500, 12], ['balanced', 1200, 18], ['raft', 520, 12], ['bunting', 800, 16], ['table', 380, 10], ['tiki', 700, 90], ['lantern', 700, 70], ['lookout', 2600, 6], ['woodpile', 420, 16]],
  neon: [['stall', 620, 60], ['board', 1600, 26], ['car', 560, 90], ['van', 620, 40], ['scaffold', 900, 20], ['vending', 420, 40], ['laundry', 380, 16], ['bunting', 420, 12]],
  glacier: [['station', 1800, 12], ['flag', 700, 40], ['sledge', 380, 20], ['snowcat', 700, 12], ['antenna', 1600, 12], ['fishrack', 700, 14], ['floe', 900, 26, true], ['tent', 700, 16], ['lantern', 420, 30], ['fire', 400, 8], ['flame', 500, 8]],
  sunken: [['bus', 900, 14], ['roadsign', 480, 22], ['balcony', 1000, 16], ['statue', 1000, 18], ['drape', 800, 16], ['furniture', 420, 24, true], ['market', 640, 14], ['roofgarden', 1200, 14], ['lantern', 700, 130], ['fire', 400, 8], ['flame', 500, 8]],
  storm: [['adrift', 1100, 40, true], ['navbuoy', 1800, 24, true], ['mastdown', 1200, 16, true], ['lighthouse', 6500, 8], ['freighter', 5000, 8, true], ['nets', 620, 20, true], ['raft', 420, 12, true], ['sail', 1400, 6, true], ['ship2', 2600, 4], ['platform', 4000, 6]],
};
/** Height of the sea's big waves at a floating thing: the same swells the boat rides. */
const swell = (a: N): N => { let y: N = float(0); for (let i = 0; i < 4; i++) { const A: N = G.waveA.element(i), B: N = G.waveB.element(i); y = y.add(A.x.mul(a.x).add(A.y.mul(a.z)).mul(A.z).add(A.w).sin().mul(B.x)); } return y.mul(G.swellAmt); };
export class Dressing extends Structures {
  private rad = new Map<string, number>(); private cheerAt = uniform(new THREE.Vector3(0, -999, 0)); private cheerT = uniform(-99); protected override label = 'dressing';
  override async init(ctx: Ctx) {
    ctx.scene.add(this.group); this.group.userData.farShadow = true; this.seed = ctx.seed; this.kind = ctx.map.id; this.storm = this.kind === 'storm'; this.ahead = this.storm ? 6500 : 2600; this.kit = await kitTextures(); const still = this.dressed(false), float_ = this.dressed(true);
    const sets = SETS[this.kind], mine = sets.filter(([n]) => MACHINES.includes(n)), pic = mine.length ? await machineSheet() : null, mats = pic && [machineMaterial(pic, { storm: this.storm }), machineMaterial(pic, { storm: this.storm, roll: (p) => this.roll(p), lift: () => swell(at('iA', 'vec4')) })].map((m) => this.keep(m));
    for (const [name, reach, cap, floats] of mine) { const b = await this.machine(name, mats![floats ? 1 : 0], cap, reach, !floats && reach < 1700); this.rad.set(name, Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)); }
    for (const [name, reach, cap, floats] of sets) { if (MACHINES.includes(name)) continue; const g = this.pair(name, KIT[name], floats ? float_ : still, cap, reach, !floats && reach < 1700 && name !== 'bridge'); g.computeBoundingBox(); const b = g.boundingBox!; this.rad.set(name, Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)); }
    if (!this.storm) { const c = await crowd(this.kind, this.cheerAt, this.cheerT); this.keep(c.mat); this.tex.push(...c.tex); for (const [n, cap, reach] of [['stand', 420, 330], ['sit', 120, 260]] as const) { const sit = n === 'sit'; this.couple(n, c.shape(sit, false), c.shape(sit, true), c.mat, cap, reach, !sit, CROWD_NEAR + 24); this.models.get(n + '~')!.mesh.castShadow = false; for (const k of [n, n + '~']) this.models.get(k)!.mesh.receiveShadow = true; } }
    const quad = () => new THREE.PlaneGeometry(1, 1); this.model('halo', quad(), this.halo(), 700, this.storm ? 7000 : 1600); this.model('smoke', quad(), this.smoke(), 260, 1300);
    if (this.kind === 'neon') { const t = await loadTexture('signs.webp', true); this.tex.push(t); this.model('sign', quad(), this.signs(t), 60, 1600); }
    if (this.storm) this.model('beam', new THREE.PlaneGeometry(1, 1, 8, 2).translate(0.5, 0, 0), this.beam(), 12, 7000);
    this.refresh(-ctx.camera.position.z);
  }
  /** What can be heard here: fires, bars, crowds, moored boats. */
  readonly sounds = new ShoreSounds();
  protected override put(c: Cell, name: string, x: number, y: number, z: number, rot: number, sx = 1, sy = 1, sz = 1, seed = 0) { const k = HEARD[name]; if (k) this.sounds.add(k, x, z); if (name === 'stand' || name === 'sit') seed = crowdSeed((c.items.get(name)?.length ?? 0) / 8 + (name === 'sit' ? 4 : 0) + Math.floor(-z / 128) * 2 + (x > 0 ? 1 : 0), seed); super.put(c, name, x, y, z, rot, sx, sy, sz, seed); }
  override reset(ctx: Ctx) { if (ctx.seed !== this.seed) this.sounds.clear(); super.reset(ctx); }
  /** People near a well landed trick throw their arms up and jump. */
  onEvent(e: SimEvent, v: View) { if (e.t !== 'land' || e.trick.grade === 'sketchy') return; (this.cheerAt.value as THREE.Vector3).copy(v.rider.pos); this.cheerT.value = v.time; }

  protected override salt = [11, 5]; protected override phase = 64; // half a cell out of step with Structures, so the two never build in the same frame
  protected override side(c: Cell, r: Rng, key: number, side: number) {
    const L = this.host.land; if (key < 0) return; if (this.storm) { if (side < 0) this.sea(c, r, key); return; }
    if (this.kind === 'neon') { this.quay(c, r, key, side); return; }
    const t = L.scene(key, side); if (!t) { this.between(c, r, key, side); return; }
    const g = (n: string, dd: number, s: number, rot = 0, sc = 1, sd = r()) => this.ground(c, n, t.d + dd, side, t.s + s, rot, sc, sd), w = (n: string, dd: number, s: number, rot = 0, sc = 1) => this.wet(c, n, t.d + dd, side, t.s + s, rot, sc, r()), who = (dd: number, s: number, face = 0) => g('stand', dd, s, face + (r() - 0.5) * 0.7, 0.94 + r() * 0.12), lit = (dd: number, s: number, up: number, size: number, col = 0, beat = 0) => { const y = this.y(t.d + dd, side, t.s + s); if (y !== null) this.lamp(c, L.x(t.d + dd, side, this.inland(t.d + dd, side, t.s + s)), y + up, -(t.d + dd), size, col, beat); }, puff = (dd: number, s: number, up: number, size: number, tone: number) => { const y = this.y(t.d + dd, side, t.s + s); if (y !== null) this.puffs(c, L.x(t.d + dd, side, this.inland(t.d + dd, side, t.s + s)), y + up, -(t.d + dd), size, tone); };
    const fire = (dd: number, s: number, ...logs: number[]) => { for (const l of logs) this.onLog(c, t.d + dd, side, t.s + s, l, r()); g('fire', dd, s); g('flame', dd, s); lit(dd, s, 0.7, 10, 3, 2); lit(dd, s, 2, 26, 6, 2); puff(dd, s, 0.7, 1.1, 0); }, torch = (dd: number, s: number) => { g('tiki', dd, s); lit(dd, s, 2.5, 3.2, 3, 2); lit(dd, s, 2.5, 15, 6, 2); }, lantern = (dd: number, s: number, col = 0) => { g('lantern', dd, s); lit(dd, s, 1.55, 4, col); lit(dd, s, 2, 16, col ? 7 : 6); }, strings = (dd: number, s: number) => { g('strings', dd, s); for (const q of [-4, 0, 4]) lit(dd + q, s - 0.1, 3, 3.4); lit(dd, s, 2.4, 22, 6); }, crowd = (n: number, wide: number, s = 2.4) => { for (let i = 0; i < n; i++) who((r() - 0.5) * 2 * wide, s + r() * 1.8); }, k = t.kind;
    if (this.kind === 'pine') switch (k) { // 0 is a cabin, built by Structures
      case 1: fire(0, 5.5, 0, 2); g('tent', -5.6, 9, -0.5); g('tent', 5.2, 9.6, 0.6); strings(0, 6.5); g('woodpile', 7.6, 5.4, 0.4); who(3.4, 2.6); break;
      case 2: g('jetty', 0, 0.4, 0, 1, 0.3); w('rowboat', 4, -1, 0.15); this.ground(c, 'stand', t.d + 0.2, side, t.s - 2.4, 0, 1, 1 + r(), 0.58); this.ground(c, 'rod', t.d + 0.2, side, t.s - 2.4, 0, 1, 0, 0.58); g('trail', 4.2, 4.2); g('table', -5, 6, 0.4); this.ground(c, 'sit', t.d - 5 - side * 0.31, side, t.s + 5.26, 0.4, 1, r(), 0.016, this.y(t.d - 5, side, t.s + 6) ?? undefined); /* on the bench */ lantern(-1.6, 1.4); break;
      case 3: g('boathouse', 0, 4.6); lit(0, 1.5, 4, 7); g('canoes', 7.6, 5.4, 0.15); who(4.6, 1.8); g('woodpile', -7.2, 6, -0.3); break;
      case 4: g('lookout', 0, 9.5); lit(0, 9.5, 16.6, 16); g('trail', -4, 3.4); g('table', 5, 4.6, 0.2); who(3, 3); who(4.1, 2.7); break;
      case 5: g('laundry', 0, 6, 0.1); g('laundry', 1.5, 9, -0.1); g('tent', -6.4, 7, 0.2); g('canoes', 7.5, 5, 0.1); lantern(-3.4, 4); who(-2, 4); who(3, 4.6); break;
      case 6: strings(-3, 5.5); strings(6, 5.5); g('table', -5, 5, 0.1); g('table', -1, 6.4, -0.2); g('table', 3.4, 5, 0.3); g('table', 7.4, 6.2, 0); crowd(8, 8, 2.6); break;
      case 7: g('canoes', -5, 4, 0); g('canoes', 1.5, 4.4, 0.08); g('canoes', 8, 4.2, -0.05); g('trail', -9, 3); w('rowboat', -2, -0.6, 1.2); lantern(4.8, 2); who(4.4, 2.4); who(-1.6, 2.6); break;
      case 8: g('woodpile', -6, 5, 0.1); g('woodpile', -1.5, 6.6, -0.1); g('woodpile', 4, 5.4, 0.2); g('fallen', 6, 9, 1.4); fire(1.6, 3, 0); who(-4, 3.2); break;
      default: g('jetty', -5, 0.4, 0, 1, 0.7); g('jetty', 5, 0.4, 0, 1, 0.2); strings(0, 4); g('bunting', 0, 7); crowd(6, 6, 2); this.ground(c, 'stand', t.d - 5, side, t.s - 2.8, 0, 1, r(), 0.58); this.ground(c, 'stand', t.d + 5, side, t.s - 2.2, 0, 1, r(), 0.58);
    } else if (this.kind === 'coral') switch (k) {
      case 0: for (let i = 0; i < 6; i++) torch(-8 + i * 3.2, 1 + (i % 2)); g('bar', 0, 8); lit(0, 4.8, 2.6, 9); g('boards', 6.4, 5, 0.3); g('parasol', -6.4, 3.8, 0.3); for (const q of [-1.6, 0.4, 2.3]) who(q, 3.7, Math.PI); who(-4.4, 2.4); break;
      case 1: for (let i = 0; i < 5; i++) { g('parasol', -9 + i * 4.5, 3.4 + (i % 2) * 2.4, (r() - 0.5) * 0.5); if (i % 2) who(-7.4 + i * 4.5, 2 + r()); } lantern(0, 7); break;
      case 2: g('hammock', -4, 5, 0.3); g('hammock', 2.5, 6.4, -0.4); g('hammock', 8, 5, 0.1); torch(-0.6, 3); torch(5.4, 3); g('crabpots', -8, 2.6, 1); who(0.6, 3.4); break;
      case 3: this.wet(c, 'stilt', t.d - 4, side, t.s - 1, 0, 1, r(), true); this.wet(c, 'stilt', t.d + 9, side, t.s + 1, 0.2, 0.92, r(), true); this.lamp(c, L.x(t.d - 4, side, t.s - 4.6), 4.1, -(t.d - 4), 8, 0); this.lamp(c, L.x(t.d + 9, side, t.s - 2.4), 3.8, -(t.d + 9), 8, 0); who(2.6, 4); break;
      case 4: g('boards', -5, 3.4, 0.2); g('boards', 0, 4, -0.1); g('boards', 5, 3.4, 0.1); fire(-1, 7.4, 0, 2); who(1.6, 2.6); who(2.6, 2.4); who(6.6, 2.2); break;
      case 5: for (let i = 0; i < 9; i++) torch(Math.cos(i * 0.7) * 6, 6.4 + Math.sin(i * 0.7) * 3.6); fire(0, 6.4); crowd(5, 4, 3.2); break;
      case 6: for (const [q, a] of [[-27, 0.3], [27, -0.4]] as const) this.wet(c, 'sail', t.d + q, side, t.s - 6, a, 1, r()); g('jetty', 0, 1.4, 0, 1, 0.4); g('drift', 5, 2, 1.3); g('parasol', -6, 4, 0); lantern(1.6, 2); who(-0.4, 2.2); break;
      case 7: for (const q of [-6, -1, 5]) g('crabpots', q, 2.8 + r(), r() * 6); g('drift', 9, 2, 1.2); g('laundry', 1, 7, 0.2); g('rowboat', -9.5, 2.4, 0.7); lantern(2, 3); who(-3, 3); break;
      case 8: g('bunting', -5, 4.4); g('bunting', 7, 4.4); g('bar', 1, 9.5); lit(1, 6.3, 2.6, 9); crowd(9, 9, 2.4); torch(-11, 2.4); torch(12.6, 2.4); break;
      default: this.wet(c, 'stilt', t.d, side, t.s - 1, 0, 1.12, r(), true); this.lamp(c, L.x(t.d, side, t.s - 5), 4.5, -t.d, 9, 0); g('hammock', -9, 4, 0.2); g('parasol', 8, 4, 0.2); who(6.4, 2.6); torch(-6.4, 2);
    } else if (this.kind === 'redrock') switch (k) {
      case 0: g('mine', 0, 4.4); lit(0, 2.6, 2.3, 7); lit(0, 3, 4, 30, 6); g('cart', 6.6, 2.6, 1.5); lantern(-3.4, 2.4); lantern(9.4, 2.6); who(3, 1.8); break;
      case 1: fire(0, 3, 0); g('tent', -4.6, 4.2, -0.4); g('tent', 4.6, 4.4, 0.5); g('bunting', 0, 5); who(1.5, 1.6); break;
      case 2: g('slab', 0, 4); torch(-4.6, 2.2); torch(4.6, 2.2); who(1, 1.6); break;
      case 3: g('raft', 0, 1.4, 0.7); fire(-3, 2.8, 0); who(2.6, 1.7); lantern(4, 2.4); break;
      case 4: g('cart', -5, 2.4, 1.6); g('cart', 2, 2.6, 1.5); g('cart', 9, 2.4, 1.6); lantern(-1.5, 1.8); lantern(5.6, 1.8); who(-1, 3); break;
      case 5: g('balanced', -7, 3.6, 2, 1.3); g('balanced', 0, 4.4, 1, 0.8); g('balanced', 6.5, 4, 4, 1.05); torch(-3.4, 2); torch(3.4, 2); break;
      case 6: for (const q of [-6.5, 6.5]) g('bunting', q, 3); for (const q of [-12, -4, 4, 12]) torch(q, 1.8); g('table', 0, 3, 0.1); crowd(6, 6, 1.5); break;
      case 7: this.ropeBridge(c, t.d, r); torch(-5, 2); torch(5, 2); who(1.6, 1.8); g('tent', 0, 4.4, 0.1); break;
      case 8: g('tent', -7, 4, 0.1); g('tent', 0, 4.4, -0.1); g('tent', 7, 4, 0.2); g('table', -3.4, 2.4, 0.2); for (const q of [-5, 3.4, 10]) lantern(q, 2); crowd(5, 7, 1.4); break;
      default: g('lookout', 0, 4.6, 0, 0.72); lit(0, 4.6, 12, 14); lit(0, 4.6, 11, 40, 6); g('woodpile', 5, 3, 0.2); g('raft', -5, 1.8, 0.5); lantern(3, 1.8); who(2.2, 1.6);
    } else if (this.kind === 'glacier') switch (k) {
      case 0: g('station', 0, 5.2); lit(0, 2.8, 3.9, 9); g('antenna', 9, 5.6); lit(9, 5.6, 17.3, 9, 2, 1); g('snowcat', -9, 3.4, 1.4); for (let i = 0; i < 4; i++) g('flag', -6 + i * 4, 1.2, 0, 0.7); who(2.6, 2.4); who(3.6, 2.2); puff(-2.6, 6.2, 5.3, 1, 1); break;
      case 1: g('fishrack', -4, 4.4, 0.1); g('fishrack', 5, 4.6, -0.1); lantern(0.4, 2.6); g('sledge', 0.8, 5, 1.2); who(2, 2.6); break;
      case 2: g('tent', -3, 4.4, 0.2); g('tent', 2.6, 5, -0.3); g('tent', 7.6, 4.4, 0.2); lantern(-0.4, 3); lantern(5, 3); g('sledge', 0, 1.8, 1.5); who(0.8, 2.6); break;
      case 3: for (let i = 0; i < 7; i++) g('flag', -11 + i * 3.6, 2 + (i % 2) * 0.8); g('sledge', -3, 4, 1.4); g('sledge', 3, 4.2, 1.7); lantern(0, 3); crowd(3, 5, 3); break;
      case 4: g('snowcat', -5, 3.6, 1.5); g('snowcat', 4, 3.4, 1.6); lit(-5, 2.6, 2.4, 5, 1); lit(4, 2.4, 2.4, 5, 1); g('flag', 9, 2); who(-0.6, 2.4); who(0.4, 2.6); break;
      case 5: g('antenna', -6, 5); g('antenna', 6, 5.4); lit(-6, 5, 17.3, 9, 2, 1); lit(6, 5.4, 17.3, 9, 2, 1); g('tent', 0, 4, 0.1); lantern(2.6, 2.4); who(1.8, 2.2); break;
      case 6: for (const [q, s] of [[-13, 1], [0, 0.8], [13, 1.05]] as const) w('floe', q, -1, r() * 6, s); g('flag', 0, 3); lantern(3, 2.6); who(1.6, 2.4); who(2.2, 2.2); break;
      case 7: fire(0, 4, 0, 2); g('tent', -5, 5, -0.4); g('snowcat', 7, 4, 0.5); g('flag', -8.6, 2.4); break;
      case 8: g('station', -5, 5.2); lit(-5, 2.8, 3.9, 9); g('station', 6, 5.6); lit(6, 3.2, 3.9, 9); puff(-7.6, 6.2, 5.3, 1, 1); for (const q of [-10, 0.6, 11]) g('flag', q, 1.6); break;
      default: g('fishrack', 0, 5, 0); g('snowcat', -8, 3.6, 1.4); g('sledge', 5.4, 2.4, 1.2); g('tent', 8, 4.6, 0.1); lantern(4, 3); who(3, 2.6);
    } else if (this.kind === 'sunken') {
      const s = -3.4, wade = (n: string, dd: number, q: number, rot: number, y: number, sc = 1) => this.wet(c, n, t.d + dd, side, q, rot, sc, r(), true, y);
      lantern(-7, 2); lantern(6, 2.4, 4); lantern(0.6, 3.6, k % 2 ? 4 : 0);
      switch (k) {
        case 0: wade('bus', 0, s, 0.3, -0.35); g('roadsign', 7, 1.2, 0.2); wade('roadsign', -7, s, -0.5, -1.2); break;
        case 1: g('market', 0, 3.4, 0, 1.1); g('drape', -8.6, 2.6, 0.05); who(3, 2.2); who(-2.4, 1.8); fire(5.4, 3.4); break;
        case 2: wade('balcony', 0, s + 2, 0.06, -1.2, 1.15); wade('drape', 9, s + 1, -0.1, -0.6, 1.1); break;
        case 3: wade('roofgarden', 0, s + 3, 0.12, -1.4); wade('statue', -9, s, 0.2, -0.8); this.ground(c, 'stand', t.d + 1, side, s + 1.6, 0, 1, r(), 3.3, 3); lit(0, 1.6, 6, 9); break;
        case 4: for (const q of [-8, 0, 8]) wade('statue', q, s + 1, 0, -0.5, 0.9 + r() * 0.3); break;
        case 5: g('drape', -8, 3, 0.05); g('drape', 0, 3.4, -0.05); g('drape', 8, 3, 0.1); who(-3.6, 2); who(4, 2.2); break;
        case 6: wade('bus', -6, s, 1.2, -0.5); wade('bus', 6, s + 1, 0.15, -0.2); g('roadsign', 0, 1.6, -0.2); break;
        case 7: for (let i = 0; i < 7; i++) lantern(-4.5 + i * 1.5, 1.4 + Math.abs(i - 3) * 0.6, i % 2 ? 4 : 0); g('statue', 0, 4.6, 0, 1.25); fire(4.8, 4.4); who(2.4, 3); break;
        case 8: wade('balcony', -7, s + 2, 0.02, -1.5, 1); wade('balcony', 2, s + 2, -0.03, -1, 1); who(9, 2); break;
        default: g('market', -4, 3, 0.1); g('market', 7, 3.6, -0.1); crowd(6, 8, 1.6); lit(-4, 3, 2, 9); fire(1.4, 2.6);
      }
    }
  }
  /** The quiet shore opposite a scene: one small thing, and enough light that the bank does not vanish at night. */
  private between(c: Cell, r: Rng, key: number, side: number) {
    const L = this.host.land, d = key * 128 + 40 + r() * 48, glow = (n: string, dd: number, q: number, up: number, col: number, wide: number) => { const y = this.y(d + dd, side, q); if (y === null || y < 0.2) return; this.ground(c, n, d + dd, side, q, r() * 6, 1, r()); const X = L.x(d + dd, side, this.inland(d + dd, side, q)); this.lamp(c, X, y + up, -(d + dd), 3.4, col, col === 3 ? 2 : 0); this.lamp(c, X, y + up, -(d + dd), wide, col === 4 ? 7 : 6, col === 3 ? 2 : 0); };
    if (this.kind === 'redrock') { glow('tiki', -28, 2, 2.5, 3, 20); glow('lantern', 4, 2.2, 1.55, 0, 20); glow('tiki', 36, 2, 2.5, 3, 20); this.ground(c, r() < 0.5 ? 'balanced' : 'woodpile', d + 8, side, 3.4, r() * 6, 0.8, r()); }
    else if (this.kind === 'sunken') { glow('lantern', -30, 1.6, 1.55, 4, 17); glow('lantern', 2, 2, 1.55, 0, 17); glow('lantern', 33, 1.6, 1.55, 4, 17); this.wet(c, 'furniture', d + 12, side, -3, r() * 6, 1, r()); }
    else if (this.kind === 'pine') { if (r() < 0.5) this.wet(c, 'rowboat', d, side, -2, r() * 6, 1, r()); else { this.ground(c, 'stand', d, side, 0.5, 0, 1, 1 + r()); this.ground(c, 'rod', d, side, 0.5, 0, 1, 0); this.ground(c, 'lantern', d + 1.4, side, 2.4, 0, 1, r()); this.lamp(c, L.x(d + 1.4, side, 2.4), (this.y(d + 1.4, side, 2.4) ?? 1) + 1.55, -(d + 1.4), 4, 0); } }
    else if (this.kind === 'coral') this.wet(c, r() < 0.45 ? 'sail' : 'rowboat', d, side, -4, r() * 6, 1, r()); else if (this.kind === 'glacier') this.wet(c, 'floe', d, side, -4, r() * 6, 0.7 + r() * 0.5, r());
  }
  // ---- helpers
  private spot = { s: 0, B: 0, A: 0, veg: 0, wet: 0 };
  /** Column q to metres inland (walls fold the two apart). */
  private inland(d: number, side: number, q: number) { return this.host.land.place(d, side, q, this.spot).s; }
  private y(d: number, side: number, q: number): number | null { const y = this.host.land.drawn(d, side, q); return y > 7 ? null : y; }
  /** The height for something with a wide foot: on a slope its low edge may hang 5 cm in the air at most, the high edge digs in. */
  private seat(name: string, d: number, side: number, q: number, sc = 1): number | null { const y = this.y(d, side, q), r = name === 'fire' ? 1.9 : Math.min(3, (this.rad.get(name) ?? 0.5) * sc * 0.62); /* the logs lie 1.8 m from the flames */ if (y === null || r < 0.5 || name === 'jetty' || name === 'boathouse') return y; const L = this.host.land; return Math.max(y - 0.85, Math.min(y, Math.min(L.drawn(d - r, side, q), L.drawn(d + r, side, q), L.drawn(d, side, q - r), L.drawn(d, side, q + r)) + 0.05)); }
  /** Is there something big in the way of a person here? */
  private blocked(c: Cell, x: number, z: number): boolean { for (const n of BULKY) { const l = c.items.get(n), r = (this.rad.get(n) ?? 1.5) * 0.8 + 0.25; if (l) for (let i = 0; i < l.length; i += 8) if (Math.hypot(l[i] - x, l[i + 2] - z) < r * l[i + 4]) return true; } return false; }
  /** Someone on one of the three logs around a fire, facing the flames. The logs are those of `fire` in dressingKit.ts: angle and distance. */
  private onLog(c: Cell, d: number, side: number, q: number, log: number, sd: number) { const y = this.seat('fire', d, side, q), s = this.inland(d, side, q), L = this.host.land; if (y === null || L.shore(d, side) + s < LANE + (this.rad.get('fire') ?? 2)) return; const [a, far] = [[0.5, 1.7], [2.6, 1.8], [4.4, 1.75]][log], rot = (side > 0 ? 0 : Math.PI) - L.path.slope(d) - a; this.put(c, 'sit', L.x(d, side, s) + Math.cos(rot) * far, y - 0.06, -d - Math.sin(rot) * far, rot, 1, 1, 1, sd); }
  private ground(c: Cell, name: string, d: number, side: number, q: number, rot: number, sc: number, sd: number, up = 0, fixed?: number) { if (name === 'stand' && !up && fixed === undefined) for (let n = 0; this.blocked(c, this.host.land.x(d, side, this.inland(d, side, q)), -d); n++) { if (n > 7) return; q -= 0.5; } const y = fixed ?? this.seat(name === 'flame' ? 'fire' : name, d, side, q, sc); if (y === null) return; const s = this.inland(d, side, q), rad = name === 'jetty' ? 6.2 : name === 'rod' ? 5 : this.rad.get(name) ?? 0.5; if (this.host.land.shore(d, side) + s < LANE + rad * sc) return; this.put(c, name, this.host.land.x(d, side, s), (up && name !== 'sit' ? Math.max(0, fixed ?? 0) : y) + up - (up ? 0 : 0.06), -d, (side > 0 ? 0 : Math.PI) + rot - this.host.land.path.slope(d), sc, sc, sc, sd); }
  /** Something standing in or floating on the water: pushed outward until it clears the riding lane. */
  private wet(c: Cell, name: string, d: number, side: number, s: number, rot: number, sc: number, sd: number, stands = false, y = 0) { const L = this.host.land, rad = (this.rad.get(name) ?? 2) * sc, q = Math.max(s, (stands ? LANE : CLEAR) + rad - L.shore(d, side)); if (!stands && this.kind !== 'coral' && q > 1.5) return; if (!stands && this.kind === 'coral' && L.height(d, side, q) > -0.35) return; this.put(c, name, L.x(d, side, q), y, -d, (side > 0 ? 0 : Math.PI) + rot, sc, sc, sc, sd); }
  private puffs(c: Cell, x: number, y: number, z: number, size: number, tone: number) { for (let i = 0; i < 6; i++) this.put(c, 'smoke', x, y, z, i / 6, size, tone, 1, rnd2(i, Math.round(x), 5)); }
  private ropeBridge(c: Cell, d: number, r: Rng) {
    const L = this.host.land, end = (side: number) => { let q = 6; while (q < 90 && L.height(d, side, q) < 27) q += 1; return L.x(d, side, this.inland(d, side, q) + 1.5); }, a = end(-1), b = end(1), span = b - a; if (span < 40 || span > 150) return; this.put(c, 'bridge', (a + b) / 2, 27.5, -d, 0, span, span * 0.8, 1.5, 0); for (const t of [0.36, 0.5, 0.58]) this.put(c, 'stand', a + span * t, 27.5 - 0.13 * 4 * t * (1 - t) * span * 0.8 + 0.08, -d + (r() - 0.5) * 0.5, -Math.PI / 2, 1, 1, 1, r());
  }
  private quay(c: Cell, r: Rng, key: number, side: number) {
    const L = this.host.land, d0 = key * 128, base = side > 0 ? 0 : Math.PI, g = (n: string, d: number, s: number, rot = 0, sd = r()) => this.put(c, n, L.x(d, side, s), 2.32, -d, base + rot - L.path.slope(d), 1, 1, 1, sd), glow = (d: number, s: number, up: number, size: number, col = 0) => this.lamp(c, L.x(d, side, s), 2.32 + up, -d, size, col); const kind = rnd2(key, side, this.seed + 8);
    if (((key + (side > 0 ? 3 : 0)) % 6 + 6) % 6 === 4) { g('van', d0 + 20, 6, 0.1); g('van', d0 + 27, 6.4, 0.05); this.crew(c, r, d0 + 24, side, 3, 4, 5); return; }
    if (kind < 0.46) { // night market
      const n = 4 + Math.floor(r() * 3), a = d0 + 14 + r() * 30; for (let i = 0; i < n; i++) { const d = a + i * 5.4; g('stall', d, 8.2, 0); glow(d, 6.6, 2.1, 6.5, i % 3 ? 0 : 5); if (i % 2) this.puffs(c, L.x(d, side, 8.2), 4, -d, 0.9, 1); } this.crew(c, r, a + n * 2.6, side, 5, n * 3.4, 18); g('bunting', a + n * 2.7, 5, 0); g('vending', a - 6, 10.6); glow(a - 6, 9.8, 1.3, 5, 4);
    } else if (kind < 0.8) { const a = d0 + 10 + r() * 20; for (let i = 0; i < 6; i++) if (r() < 0.8) g(r() < 0.72 ? 'car' : 'van', a + i * 6.4, 10.2, (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.06); this.crew(c, r, a + 18, side, 4, 20, 7); g('vending', a + 42, 11); glow(a + 42, 10.2, 1.3, 5, 4); if (r() < 0.6) g('scaffold', a + 58, 11.6); }
    else { this.crew(c, r, d0 + 60, side, 3, 40, 5); if (r() < 0.5) g('laundry', d0 + 84, 9); this.puffs(c, L.x(d0 + 40, side, 9), 2.4, -(d0 + 40), 1.5, 1); }
    if (rnd2(key, side, this.seed + 9) < 0.34) { const d = d0 + 112, x = L.x(d, side, 11.4), id = Math.floor(r() * 8); this.put(c, 'board', x, 2.3, -d, base, 1, 1, 1, 0); this.put(c, 'sign', x - side * 0.16, 13.5, -d, side > 0 ? -Math.PI / 2 : Math.PI / 2, 9.8, 4.9, 1, id + 0.2); this.lamp(c, x - side, 13.5, -d, 17, 4 + (id % 2)); }
  }
  private crew(c: Cell, r: Rng, d: number, side: number, s: number, wide: number, n: number) { const L = this.host.land; for (let i = 0; i < n; i++) { const q = d + (r() + r() - 1) * wide, w = s + (r() - 0.5) * 4; this.put(c, 'stand', L.x(q, side, Math.max(1.3, w)), 2.32, -q, (side > 0 ? 0 : Math.PI) + (r() - 0.5) * 1.6, 0.94 + r() * 0.12, 0.94 + r() * 0.12, 0.94, r()); } }
  /** Open sea: one sight per cell, left and right in turn, ten different ones. */
  private sea(c: Cell, r: Rng, key: number) {
    const L = this.host.land, d = key * 128 + 50 + r() * 28, s = ((key + this.seed) & 1) === 0 ? -1 : 1, x = (e: number, u: number) => L.path.centre(e) + u, o = (n: string, dd: number, far: number, sc = 1, y = 0, rot = r() * 6.28) => { const u = s * (CLEAR + 4 + (this.rad.get(n) ?? 3) * sc + far); this.put(c, n, x(d + dd, u), y, -(d + dd), rot, sc, sc, sc, r()); return u; }, light = (dd: number, u: number, y: number, size: number, col: number, beat = 0) => this.lamp(c, x(d + dd, u), y, -(d + dd), size, col, beat);
    const buoy = (dd: number, far: number) => light(dd, o('navbuoy', dd, far), 4.9, 12, 2, 1), cargo = (n: number, far: number) => { for (let i = 0; i < n; i++) o('adrift', -30 + (i / n) * 70 + r() * 8, far + r() * 26); };
    switch (L.sceneKind(key, 10)) {
      case 0: { const u = o('lighthouse', 0, 30, 1.15, -2, s > 0 ? 0 : Math.PI); light(0, u, 31.8, 40, 1); for (const a of [0, Math.PI]) this.put(c, 'beam', x(d, u), 31.8, -d, a, 260, 30, 1, 0); break; }
      case 1: cargo(6, 0); o('nets', 10, 4); break;
      case 2: buoy(-26, 0); buoy(0, 8); buoy(26, 0); break;
      case 3: o('mastdown', 0, 0); o('nets', 14, 8); buoy(-24, 14); break;
      case 4: { const a = 0.2 + (r() < 0.5 ? Math.PI : 0), u = o('freighter', 0, 60, 0.8, -1, a), at_ = (z: number, y: number, size: number, col: number) => light(-z * 0.8 * Math.cos(a), u + z * 0.8 * Math.sin(a), y * 0.8 - 1, size, col); at_(-50, 25, 24, 1); at_(41, 27, 28, 1); at_(36, 13, 34, 0); break; }
      case 5: { for (let i = 0; i < 3; i++) light(-9 + i * 9, o('raft', -9 + i * 9, 2 + (i % 2) * 7), 1.6, 5, 2, 1); break; }
      case 6: { const u = o('ship2', 0, 14, 0.9, -2.5, 1.2 + r()); light(0, u, 14, 18, 2, 1); cargo(2, 40); break; }
      case 7: cargo(3, 6); buoy(20, 0); o('mastdown', 34, 12); break;
      case 8: { const u = o('platform', 0, 34, 1, -4, r() * 6.28); light(0, u, 36, 60, 0); light(0, u, 80, 40, 2, 1); break; }
      default: o('sail', 0, 6, 1.5, 0, 0.5); light(0, s * (CLEAR + 16), 18.6, 9, 1); buoy(28, 2); o('nets', -22, 6);
    }
  }
  // ---- materials
  /** Painted parts with per-copy colour, flapping cloth and, for anything afloat, a slow roll. */
  /** The slow roll of anything afloat. */
  private roll(p: N): N { const t: N = G.time, sd: N = at('iB', 'vec4').w.mul(6.28), tip: N = t.mul(0.9).add(sd).sin().mul(this.storm ? 0.16 : 0.045), nod: N = t.mul(0.71).add(sd.mul(1.7)).sin().mul(this.storm ? 0.1 : 0.025), a: N = vec3(p.x.sub(p.y.mul(tip)), p.y.add(p.x.mul(tip)), p.z); return vec3(a.x, a.y.sub(a.z.mul(nod)), a.z.add(a.y.mul(nod))); }
  private dressed(afloat: boolean) {
    const m = this.keep(new THREE.MeshStandardNodeMaterial()) as THREE.MeshStandardNodeMaterial, iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), pr: N = at('prop', 'vec3'), t: N = G.time, sd: N = iB.w.mul(6.28), big: N = sst(4, 40, iB.x.mul(0).add(this.storm ? 20 : 4));
    const tip: N = t.mul(0.9).add(sd).sin().mul(this.storm ? 0.16 : 0.045), nod: N = t.mul(0.71).add(sd.mul(1.7)).sin().mul(this.storm ? 0.1 : 0.025); void big;
    const roll = (p: N): N => { if (!afloat) return p; const a: N = vec3(p.x.sub(p.y.mul(tip)), p.y.add(p.x.mul(tip)), p.z); return vec3(a.x, a.y.sub(a.z.mul(nod)), a.z.add(a.y.mul(nod))); };
    placed(m, (size) => Fn(() => { const q: N = (positionGeometry as N).toVar(), f: N = pr.z.min(0).negate(), w: N = (G.wind as N).length().mul(0.8).add(0.35), k: N = t.mul(4.3).add(q.z.mul(2.6)).add(q.y.mul(1.9)).add(sd); q.addAssign(vec3(k.sin().mul(f).mul(w), k.mul(0.7).cos().mul(f).mul(0.18), k.mul(0.83).add(1).sin().mul(f).mul(w).mul(0.45))); const p: N = turnN(roll(q.mul(iB.xyz).mul(size)), iA.w).add(iA.xyz).toVar(); if (afloat) p.y.addAssign(swell(iA)); (positionPrevious as N).assign(p); return p; })());
    const n: N = varying(turnN((normalGeometry as N).div(iB.xyz).normalize(), iA.w)), c0: N = varying(at('paint', 'vec3')), v: N = varying(pr), h: N = varying(iB.w), q: N = varying(positionGeometry as N);
    const pal: [number, number, number][] = [[0.5, 0.09, 0.04], [0.06, 0.24, 0.34], [0.58, 0.36, 0.05], [0.09, 0.26, 0.13], [0.55, 0.53, 0.48], [0.28, 0.09, 0.24], [0.6, 0.2, 0.04]]; let hue: N = vec3(...pal[0]); pal.forEach((c, i) => { if (i) hue = fract(h.mul(3.7)).greaterThan(i / pal.length).select(vec3(...c), hue); });
    const tint: N = v.y.lessThan(-0.5), c: N = tint.select(hue, c0), lit: N = v.z.max(0), k = kitLook(this.kit, c, v, n, q, h, this.host.tex?.macro ?? null); m.colorNode = k.color.mul(lit.greaterThan(0.01).select(float(0.3), float(1))); m.roughnessNode = k.rough; m.metalnessNode = k.metal; m.normalNode = k.normal; m.aoNode = k.ao; m.side = THREE.FrontSide;
    const fire: N = lit.greaterThan(4.5), flick: N = t.mul(11).add(h.mul(40)).sin().mul(t.mul(17.3).sin()).mul(0.22).add(0.85); m.emissiveNode = c0.mul(lit).mul(fire.select(flick.mul((G.night as N).mul(0.3).add(0.42)), (G.night as N).max(this.storm ? 0.5 : 0).mul(0.75).add(0.03))); return m;
  }
  /** Rising puffs. sy: 0 wood smoke, 1 steam. */
  private smoke() {
    const m = this.keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), age: N = fract((G.time as N).mul(0.13).add(iA.w).add(iB.w.mul(0.1))), c: N = iA.xyz.add(vec3((G.wind as N).x.mul(age.mul(age)).mul(3.2).add(age.mul(9).add(iB.w.mul(20)).sin().mul(0.25)), age.mul(6.5).mul(iB.x), (G.wind as N).y.mul(age.mul(age)).mul(3.2))), to: N = normalize(cameraPosition.sub(c)), r: N = normalize(cross(vec3(0, 1, 0), to)), up: N = cross(to, r), sz: N = iB.x.mul(age.mul(3).add(0.5));
    m.positionNode = Fn(() => { const q: N = positionGeometry, p: N = c.add(r.mul(q.x.mul(sz))).add(up.mul(q.y.mul(sz))).toVar(); (positionPrevious as N).assign(p); return p; })(); const u: N = (uv as N)().sub(0.5).mul(2), a: N = varying(age), n: N = (mx_noise_float as N)(vec3(u.mul(1.6), varying(iA.w).mul(9).add((G.time as N).mul(0.2)))).mul(0.45);
    m.colorNode = (skyIrradiance as N)(vec3(0, 1, 0)).mul(varying(iB.y).mul(0.35).add(0.5)).add((G.sunColor as N).mul(0.045)).add(varying(iB.y).mul(G.night).mul(vec3(0.07, 0.05, 0.08))); m.opacityNode = sst(1, 0.15, u.length().add(n)).mul(sst(0, 0.1, a)).mul(sst(1, 0.35, a)).mul(0.34); return m;
  }
  /** Lighthouse beam, turning. */
  private beam() {
    const m = this.keep(adds(new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }))), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), a: N = iA.w.add((G.time as N).mul(0.55)), dir: N = vec3(a.cos(), -0.03, a.sin()), to: N = normalize(cameraPosition.sub(iA.xyz)), wide: N = normalize(cross(dir, to));
    m.positionNode = Fn(() => { const q: N = positionGeometry, p: N = iA.xyz.add(dir.mul(q.x.mul(iB.x))).add(wide.mul(q.y.mul(q.x.mul(iB.y).add(1.6)))).toVar(); (positionPrevious as N).assign(p); return p; })(); const u: N = (uv as N)(), e: N = u.y.mul(u.y.oneMinus()).mul(4); const x: N = u.x, dust: N = (mx_noise_float as N)(positionWorld.mul(0.035).add(vec3((G.time as N).mul(0.12), 0, 0))).mul(0.35).add(0.8); // light in damp air: strongest at the lamp, gone before its end, no edge anywhere
    m.colorNode = vec3(1, 0.86, 0.6).mul(e.pow(3.2)).mul(x.oneMinus().pow(2.6)).mul(x.mul(9).add(1).reciprocal().mul(0.8).add(0.2)).mul(dust).mul(0.05).mul((G.night as N).mul(0.8).add(0.2)); return m;
  }
}
void THREE; void floor; void vec2;
