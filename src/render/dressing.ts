// World dressing: the camps, bars, stalls, huts and wreckage people left along the water, and the people themselves.
// Little scenes picked from the seed, in clusters with empty stretches between. Nothing stands inside the riding lane.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, cross as cross_, float, floor, fract, mix, mx_noise_float, normalGeometry, normalize as normalize_, positionGeometry, positionPrevious, positionWorld, transformNormalToView, uniform, uv, varying as varying_, vec2 as vec2_, vec3 } from 'three/tsl';
import type { Ctx, View } from './types.ts'; import type { SimEvent } from '../sim/rider.ts'; import { G, skyIrradiance } from './shared.ts'; import { Structures, turnN, type Cell } from './landStructures.ts'; import { soft } from './landMaterial.ts'; import { loadTexture } from './foliage.ts'; import { KIT, person } from './dressingKit.ts'; import { mulberry32, hash2, type Rng } from '../core/rng.ts'; import { rnd2 } from './landNoise.ts';
type N = any; const at = attribute as N, sst = soft, varying = varying_ as N, vec2 = vec2_ as N, normalize = normalize_ as N, cross = cross_ as N;
/** Half width of the riding lane kept free of anything solid, metres from the boat's line. */
const LANE = 15.4;
/** model -> how far it is drawn, copies, floats on the water */
type Spec = [string, number, number, boolean?];
const SETS: Record<string, Spec[]> = {
  pine: [['rowboat', 700, 30, true], ['jetty', 800, 20], ['tent', 700, 30], ['fire', 400, 16], ['strings', 700, 14], ['table', 420, 20], ['woodpile', 420, 16], ['canoes', 560, 14], ['boathouse', 1500, 10], ['trail', 380, 20], ['laundry', 480, 12], ['fallen', 600, 16], ['lookout', 2600, 8], ['rod', 200, 20], ['flame', 500, 16]],
  coral: [['bar', 1200, 14], ['hammock', 420, 18], ['parasol', 700, 50], ['boards', 520, 16], ['sail', 2200, 20, true], ['tiki', 600, 60], ['stilt', 1600, 16], ['crabpots', 340, 16], ['drift', 400, 20], ['rowboat', 700, 16, true]],
  redrock: [['mine', 1200, 10], ['cart', 480, 14], ['bridge', 2200, 8], ['slab', 620, 14], ['tent', 600, 16], ['fire', 400, 12], ['flame', 500, 12], ['balanced', 1200, 18], ['raft', 520, 12], ['bunting', 800, 16], ['table', 380, 10], ['tiki', 500, 40]],
  neon: [['stall', 620, 60], ['board', 1600, 26], ['car', 560, 90], ['van', 620, 40], ['scaffold', 900, 20], ['vending', 420, 40], ['laundry', 380, 16], ['bunting', 420, 12]],
  glacier: [['station', 1800, 12], ['flag', 700, 40], ['sledge', 380, 20], ['snowcat', 700, 12], ['antenna', 1600, 12], ['fishrack', 700, 14], ['floe', 900, 26, true], ['tent', 700, 16], ['lantern', 420, 30]],
  sunken: [['bus', 900, 14], ['roadsign', 480, 22], ['balcony', 1000, 16], ['statue', 1000, 18], ['drape', 800, 16], ['furniture', 420, 24, true], ['market', 640, 14], ['roofgarden', 1200, 14], ['lantern', 420, 70]],
  storm: [['adrift', 1100, 40, true], ['navbuoy', 1800, 24, true], ['mastdown', 1200, 16, true], ['lighthouse', 6500, 6], ['freighter', 7000, 8, true], ['nets', 620, 20, true]],
};
/** Height of the sea's big waves at a floating thing: the same swells the boat rides. */
const swell = (a: N): N => { let y: N = float(0); for (let i = 0; i < 4; i++) { const A: N = G.waveA.element(i), B: N = G.waveB.element(i); y = y.add(A.x.mul(a.x).add(A.y.mul(a.z)).mul(A.z).add(A.w).sin().mul(B.x)); } return y.mul(G.swellAmt); };
export class Dressing extends Structures {
  private rad = new Map<string, number>(); private cheerAt = uniform(new THREE.Vector3(0, -999, 0)); private cheerT = uniform(-99); protected override label = 'dressing';
  override async init(ctx: Ctx) {
    ctx.scene.add(this.group); this.seed = ctx.seed; this.kind = ctx.map.id; this.storm = this.kind === 'storm'; this.ahead = this.storm ? 6500 : 2600; const still = this.dressed(false), float_ = this.dressed(true);
    for (const [name, reach, cap, floats] of SETS[this.kind]) { const g = KIT[name](); g.computeBoundingBox(); const b = g.boundingBox!; this.rad.set(name, Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)); this.model(name, g, floats ? float_ : still, cap, reach, !floats && reach < 1700 && name !== 'bridge'); }
    if (!this.storm) { const m = this.crowd(); this.model('stand', person(false), m, 420, 330); this.model('sit', person(true), m, 120, 260); }
    const quad = () => new THREE.PlaneGeometry(1, 1); this.model('halo', quad(), this.halo(), 420, this.storm ? 7000 : 1600); this.model('smoke', quad(), this.smoke(), 260, 1300);
    if (this.kind === 'neon') { const t = await loadTexture('signs.webp', true); this.tex.push(t); this.model('sign', quad(), this.signs(t), 60, 1600); }
    if (this.storm) this.model('beam', new THREE.PlaneGeometry(1, 1, 8, 2).translate(0.5, 0, 0), this.beam(), 12, 7000);
    this.refresh(-ctx.camera.position.z);
  }
  /** People near a well landed trick throw their arms up and jump. */
  onEvent(e: SimEvent, v: View) { if (e.t !== 'land' || e.trick.grade === 'sketchy') return; (this.cheerAt.value as THREE.Vector3).copy(v.rider.pos); this.cheerT.value = v.time; }

  protected override fill(key: number): Cell {
    const c: Cell = { key, items: new Map() }, L = this.host.land, r = mulberry32(hash2(this.seed * 11 + 5, key)); if (key < 0) return c;
    if (this.storm) { this.sea(c, r, key); return c; }
    for (const side of [-1, 1]) {
      if (this.kind === 'neon') { this.quay(c, r, key, side); continue; }
      const t = L.scene(key, side); if (!t) { if (this.kind === 'glacier' && r() < 0.6) this.wet(c, 'floe', key * 128 + r() * 128, side, -5 - r() * 6, r() * 6.28, 0.7 + r() * 0.6, r()); continue; }
      const g = (n: string, dd: number, s: number, rot = 0, sc = 1, sd = r()) => this.ground(c, n, t.d + dd, side, t.s + s, rot, sc, sd), w = (n: string, dd: number, s: number, rot = 0, sc = 1) => this.wet(c, n, t.d + dd, side, t.s + s, rot, sc, r()), who = (dd: number, s: number, sit = false, face = 0) => g(sit ? 'sit' : 'stand', dd, s, face + (r() - 0.5) * 0.7, 0.94 + r() * 0.12), lit = (dd: number, s: number, up: number, size: number, col = 0, beat = 0) => { const y = this.y(t.d + dd, side, t.s + s); if (y !== null) this.lamp(c, L.x(t.d + dd, side, this.inland(t.d + dd, side, t.s + s)), y + up, -(t.d + dd), size, col, beat); }, puff = (dd: number, s: number, up: number, size: number, tone: number) => { const y = this.y(t.d + dd, side, t.s + s); if (y !== null) this.puffs(c, L.x(t.d + dd, side, this.inland(t.d + dd, side, t.s + s)), y + up, -(t.d + dd), size, tone); }, k = t.pick;
      const torch = (dd: number, s: number) => { g('tiki', dd, s); lit(dd, s, 2.5, 3.4, 3, 2); };
      const camp = () => { g('fire', 0, 5.5); g('flame', 0, 5.5); lit(0, 5.5, 0.6, 10, 3, 2); puff(0, 5.5, 0.7, 1.1, 0); g('tent', -5.6, 9, -0.5); g('tent', 5.2, 9.6, 0.6); who(-1.7, 5.2, true, 1.9); who(1.6, 5.9, true, 4.4); };
      if (this.kind === 'pine') {
        if (k < 0.3) { camp(); g('strings', 0, 6.5); for (const q of [-4, 0, 4]) lit(q, 6.4, 3, 3.6); g('woodpile', 7.6, 5.4, 0.4); who(3.4, 2.6); w('rowboat', -4, -1.6, 0.3); }
        else if (k < 0.52) { g('jetty', 0, 0.4, 0, 1, 0.3); w('rowboat', 2.3, -4, 0.15); w('rowboat', -2.5, -3.2, -0.2); this.ground(c, 'stand', t.d + 0.2, side, t.s - 2.4, 0, 1, r(), 0.58); this.ground(c, 'rod', t.d + 0.2, side, t.s - 2.4, 0, 1, 0, 0.58); g('trail', 4.2, 4.2); g('table', -5, 6, 0.4); who(-4, 5, true, 0.5); }
        else if (k < 0.68) { g('boathouse', 0, 4.6); lit(0, 1.5, 4, 7); g('canoes', 7.6, 5.4, 0.15); who(4.6, 1.8); w('rowboat', -6, -1.8, 0.8); g('woodpile', -7.2, 6, -0.3); }
        else if (k < 0.8) { g('lookout', 0, 9.5); lit(0, 9.5, 16.6, 16); g('trail', -4, 3.4); g('table', 5, 4.6, 0.2); who(3, 3); who(4.1, 2.7); }
        else if (k < 0.95) { g('laundry', 0, 7, 0.1); g('tent', -6.4, 8, 0.2); g('canoes', 6.8, 5, 0.1); g('fallen', 1, 2.6, 1.4); who(-2, 4); who(3, 6.2); }
        else { g('fallen', -2, 2.4, 1.2); g('fallen', 5, 5, 0.5); this.ground(c, 'sit', t.d - 1, side, t.s + 2.2, 0, 1, r(), 0.18); this.ground(c, 'rod', t.d - 1, side, t.s + 2.2, 0, 1, 0, -0.1); g('trail', 7, 6); }
      } else if (this.kind === 'coral') {
        if (t.s < 900 && k < 0.78) {
          for (let i = 0; i < 6; i++) { const q = -8 + i * 3.2; g('tiki', q, 1 + (i % 2)); lit(q, 1 + (i % 2), 2.5, 2.8, 3, 2); }
          if (k < 0.3) { g('bar', 0, 8); lit(0, 4.8, 2.6, 9); g('boards', 6.4, 5, 0.3); g('parasol', -6.4, 3.8, 0.3); for (const q of [-1.6, 0.4, 2.3]) who(q, 3.7, false, Math.PI); who(-4.4, 2.4); who(5, 2); }
          else if (k < 0.5) { for (let i = 0; i < 4; i++) { g('parasol', -7 + i * 4.6, 4.4 + (i % 2) * 1.8, (r() - 0.5) * 0.5); if (r() < 0.7) who(-5.6 + i * 4.6, 2.6 + r() * 2); } g('boards', 8.6, 7, -0.2); g('hammock', -9, 9, 0.3); }
          else { g('hammock', -3, 6, 0.3); g('hammock', 4, 7.5, -0.4); g('crabpots', 0, 2.6, r() * 6); g('drift', 6.5, 1.8, 1.3); w('rowboat', -5, -3, 1.1); who(1.8, 3.4); }
          if (r() < 0.8) w('sail', 24, -9 - r() * 9, r() * 0.8 - 0.4);
        } else { const o = LANE + 17 - L.shore(t.d, side); this.wet(c, 'sail', t.d - 12, side, o - 6, 0.3, 1, r()); this.wet(c, 'stilt', t.d + 12, side, o, Math.PI * 0, 1, r(), true); this.lamp(c, L.x(t.d + 12, side, o - 3.5), 4.1, -(t.d + 12), 8, 0); if (r() < 0.6) this.wet(c, 'stilt', t.d + 30, side, o + 6, 0.25, 0.9, r(), true); this.wet(c, 'rowboat', t.d + 3, side, o - 4, 0.6, 1, r()); }
      } else if (this.kind === 'redrock') {
        if (k < 0.24) { g('mine', 0, 4.4); lit(0, 2.6, 2.3, 7); g('cart', 6.6, 2.6, 1.5); g('balanced', -8, 4.4, 0, 0.8); who(3, 1.8); }
        else if (k < 0.46) { g('fire', 0, 3); g('flame', 0, 3); lit(0, 3, 0.6, 9, 3, 2); puff(0, 3, 0.7, 1.1, 0); g('tent', -4.6, 4.2, -0.4); g('tent', 4.6, 4.4, 0.5); g('bunting', 0, 4.8); w('raft', 6, 0.4, 0.5); who(-1.6, 2.8, true, 1.9); who(1.5, 1.6); }
        else if (k < 0.66) { torch(-4.4, 2.2); torch(4.4, 2.2); who(1, 1.6); g('slab', 0, 4); g('balanced', 7, 4, 1, 1.1); g('bunting', -8, 3); }
        else if (k < 0.84) { g('raft', 0, 1.4, 0.7); g('fire', -2.8, 2.6); g('flame', -2.8, 2.6); lit(-2.8, 2.6, 0.6, 9, 3, 2); puff(-2.8, 2.6, 0.7, 1, 0); who(-4.4, 2.2, true, 1.9); g('balanced', -7, 3.6, 2, 1.3); g('balanced', 6, 4.2, 4, 0.75); who(2.6, 1.7); }
        else { g('cart', 0, 2.6, 1.6); g('slab', 8, 4, 0.2); torch(3.8, 2); torch(12, 2.4); g('table', -5, 2.6, 0.4); who(-4, 1.8); }
        if (side > 0 && key % 9 === 1) this.ropeBridge(c, key * 128 + 64, r);
      } else if (this.kind === 'glacier') {
        if (k < 0.4) { g('station', 0, 5.2); lit(0, 2.8, 3.9, 9); g('antenna', 9, 5.6); lit(9, 5.6, 17.3, 9, 2, 1); g('snowcat', -9, 3.4, 1.4); for (let i = 0; i < 4; i++) g('flag', -6 + i * 4, 1.2, 0, 0.7); who(2.6, 2.4); who(3.6, 2.2); puff(-2.6, 6.2, 5.3, 1, 1); }
        else if (k < 0.7) { g('fishrack', 0, 4.4, 0.1); g('sledge', 5, 2.4, 1.2); g('tent', -7, 4.6, 0.3); g('flag', 7.4, 3.4); g('lantern', 1.5, 2.6); lit(1.5, 2.6, 1.55, 5); who(3.4, 3); who(-3.6, 2.2); }
        else { g('lantern', -0.4, 3); lit(-0.4, 3, 1.55, 6); g('tent', -3, 4.4, 0.2); g('tent', 2.6, 5, -0.3); g('sledge', 0, 1.8, 1.5); g('flag', 6, 3); g('snowcat', 9.5, 4.4, 0.4); who(0.8, 2.6); }
        w('floe', -14, -6 - r() * 4, r() * 6, 0.9);
      } else if (this.kind === 'sunken') {
        for (const [q, u] of [[-6, 2.5], [-1.5, 5], [5, 3]]) { g('lantern', q, u); lit(q, u, 1.55, 4.2, q < 0 ? 4 : 0); } const s = L.shore(t.d, side) > 30 ? -7 : -3; const wade = (n: string, dd: number, q: number, rot: number, y: number, sc = 1) => this.wet(c, n, t.d + dd, side, q, rot, sc, r(), true, y);
        if (k < 0.26) { wade('bus', 0, s, 0.3, -0.35); g('roadsign', 7, 1.2, 0.2); w('furniture', -7.5, s, 1); wade('roadsign', -6, s - 1, -0.5, -1.2); }
        else if (k < 0.48) { g('market', 0, 3.4, 0, 1.1); w('furniture', 4, -2.6, 2); g('drape', -8.6, 2.6, 0.05); wade('statue', 9, s, 0, -0.6); who(3, 2.2); who(-2.4, 1.8); }
        else if (k < 0.7) { wade('balcony', 0, s + 2, 0.06, -1.2, 1.15); wade('drape', 8.6, s + 1, -0.1, -0.6, 1.1); w('furniture', -6, s, 0.6); }
        else if (k < 0.86) { wade('roofgarden', 0, s + 3, 0.12, -1.4); wade('statue', -9, s, 0.2, -0.8); this.ground(c, 'stand', t.d + 1, side, s + 1.6, 0, 1, r(), 3.3, 4.4 - 1.4); }
        else { for (const q of [-8, 0, 8]) wade('statue', q, s + 1, 0, -0.5, 0.9 + r() * 0.3); g('drape', 4, 5, 0.1); }
      }
    }
    return c;
  }
  // ---- helpers
  private spot = { s: 0, B: 0, A: 0, veg: 0, wet: 0 };
  /** Column q to metres inland (walls fold the two apart). */
  private inland(d: number, side: number, q: number) { return this.host.land.place(d, side, q, this.spot).s; }
  private y(d: number, side: number, q: number): number | null { const y = this.host.land.height(d, side, q); return y > 7 ? null : y; }
  private ground(c: Cell, name: string, d: number, side: number, q: number, rot: number, sc: number, sd: number, up = 0, fixed?: number) { const y = fixed ?? this.y(d, side, q); if (y === null) return; const s = this.inland(d, side, q), rad = name === 'jetty' ? 6.2 : name === 'rod' ? 5 : this.rad.get(name) ?? 0.5; if (this.host.land.shore(d, side) + s < LANE + rad * sc) return; this.put(c, name, this.host.land.x(d, side, s), (up && name !== 'sit' ? Math.max(0, fixed ?? 0) : y) + up - (up ? 0 : 0.06), -d, (side > 0 ? 0 : Math.PI) + rot - this.host.land.path.slope(d), sc, sc, sc, sd); }
  /** Something standing in or floating on the water: pushed outward until it clears the riding lane. */
  private wet(c: Cell, name: string, d: number, side: number, s: number, rot: number, sc: number, sd: number, stands = false, y = 0) { const L = this.host.land, rad = (this.rad.get(name) ?? 2) * sc, q = Math.max(s, LANE + rad - L.shore(d, side)); if (!stands && this.kind !== 'coral' && q > 1.5) return; if (!stands && this.kind === 'coral' && L.height(d, side, q) > -0.35) return; this.put(c, name, L.x(d, side, q), y, -d, (side > 0 ? 0 : Math.PI) + rot, sc, sc, sc, sd); }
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
  private sea(c: Cell, r: Rng, key: number) {
    const d0 = key * 128, x = (d: number, u: number) => this.host.land.path.centre(d) + u, side = r() < 0.5 ? -1 : 1, u = (n: string, lo: number, hi: number) => { const a = LANE + (this.rad.get(n) ?? 3); return a + lo + r() * (hi - lo); }, o = (n: string, d: number, q: number, sc = 1, y = 0, rot = r() * 6.28) => this.put(c, n, x(d, q), y, -d, rot, sc, sc, sc, r());
    const k = rnd2(key, 1, this.seed + 12); if (k < 0.3) { const n = 3 + Math.floor(r() * 4); for (let i = 0; i < n; i++) o('adrift', d0 + r() * 90, side * u('adrift', 2, 46)); o('nets', d0 + 50, side * u('nets', 0, 12)); } else if (k < 0.42) o('mastdown', d0 + 60, side * u('mastdown', 1, 26)); else if (k < 0.6) { const d = d0 + 40, q = -side * u('navbuoy', 6, 30); o('navbuoy', d, q); this.lamp(c, x(d, q), 4.9, -d, 12, 2, 1); }
    if (key % 23 === 4) { const d = d0 + 60, s = key % 46 === 4 ? 1 : -1, q = s * 118; o('lighthouse', d, q, 1.15, -2, s > 0 ? 0 : Math.PI); this.lamp(c, x(d, q), 31.8, -d, 46, 1); this.put(c, 'beam', x(d, q), 31.8, -d, 0, 330, 24, 1, 0); this.put(c, 'beam', x(d, q), 31.8, -d, Math.PI, 330, 24, 1, 0); }
    if (key % 13 === 7) { const d = d0, s = r() < 0.5 ? -1 : 1, q = s * (620 + r() * 700); o('freighter', d, q, 1, -1, r() * 1.2 - 0.6 + (r() < 0.5 ? Math.PI : 0)); this.lamp(c, x(d, q), 26, -d, 60, 1); }
  }
  // ---- materials
  /** Painted parts with per-copy colour, flapping cloth and, for anything afloat, a slow roll. */
  private dressed(afloat: boolean) {
    const m = this.keep(new THREE.MeshStandardNodeMaterial()) as THREE.MeshStandardNodeMaterial, iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), pr: N = at('prop', 'vec3'), t: N = G.time, sd: N = iB.w.mul(6.28), big: N = sst(4, 40, iB.x.mul(0).add(this.storm ? 20 : 4));
    const tip: N = t.mul(0.9).add(sd).sin().mul(this.storm ? 0.16 : 0.045), nod: N = t.mul(0.71).add(sd.mul(1.7)).sin().mul(this.storm ? 0.1 : 0.025); void big;
    const roll = (p: N): N => { if (!afloat) return p; const a: N = vec3(p.x.sub(p.y.mul(tip)), p.y.add(p.x.mul(tip)), p.z); return vec3(a.x, a.y.sub(a.z.mul(nod)), a.z.add(a.y.mul(nod))); };
    m.positionNode = Fn(() => { const q: N = (positionGeometry as N).toVar(), f: N = pr.z.min(0).negate(), w: N = (G.wind as N).length().mul(0.8).add(0.35), k: N = t.mul(4.3).add(q.z.mul(2.6)).add(q.y.mul(1.9)).add(sd); q.addAssign(vec3(k.sin().mul(f).mul(w), k.mul(0.7).cos().mul(f).mul(0.18), k.mul(0.83).add(1).sin().mul(f).mul(w).mul(0.45))); const p: N = turnN(roll(q.mul(iB.xyz)), iA.w).add(iA.xyz).toVar(); if (afloat) p.y.addAssign(swell(iA)); (positionPrevious as N).assign(p); return p; })();
    const n: N = normalize(varying(turnN((normalGeometry as N).div(iB.xyz), iA.w))), c0: N = varying(at('paint', 'vec3')), v: N = varying(pr), h: N = varying(iB.w), P: N = positionWorld, q: N = varying(positionGeometry as N);
    const pal: [number, number, number][] = [[0.5, 0.09, 0.04], [0.06, 0.24, 0.34], [0.58, 0.36, 0.05], [0.09, 0.26, 0.13], [0.55, 0.53, 0.48], [0.28, 0.09, 0.24], [0.6, 0.2, 0.04]]; let hue: N = vec3(...pal[0]); pal.forEach((c, i) => { if (i) hue = fract(h.mul(3.7)).greaterThan(i / pal.length).select(vec3(...c), hue); });
    const tint: N = v.y.lessThan(-0.5), c: N = tint.select(hue, c0), wear: N = (mx_noise_float as N)(q.mul(2.3).add(h.mul(9))).mul(0.16).add(0.92), foot: N = sst(0.55, 0.1, P.y).max(G.wet.mul(0.7)), lit: N = v.z.max(0); m.colorNode = c.mul(wear).mul(mix(float(1), float(0.55), foot)).mul(lit.greaterThan(0.01).select(float(0.3), float(1))); m.roughnessNode = mix(v.x, float(0.22), foot.mul(0.7)); m.metalnessNode = v.y.max(0); m.normalNode = transformNormalToView(n) as N; m.side = THREE.FrontSide;
    const fire: N = lit.greaterThan(4.5), flick: N = t.mul(11).add(h.mul(40)).sin().mul(t.mul(17.3).sin()).mul(0.22).add(0.85); m.emissiveNode = c0.mul(lit).mul(fire.select(flick.mul((G.night as N).mul(0.3).add(0.42)), (G.night as N).max(this.storm ? 0.5 : 0).mul(0.75).add(0.03))); return m;
  }
  private crowd() {
    const m = this.keep(new THREE.MeshStandardNodeMaterial({ roughness: 0.82 })) as THREE.MeshStandardNodeMaterial, iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), j: N = at('prop', 'vec3').x, s: N = iB.w, t: N = G.time, age: N = t.sub(this.cheerT), near: N = sst(130, 70, iA.xyz.sub(this.cheerAt).length()), joy: N = sst(0, 0.22, age.sub(s.mul(0.35))).mul(sst(4.6, 3.2, age)).mul(near), hello: N = sst(0.35, 0.6, t.mul(0.5).add(s.mul(50)).sin()).mul(s.greaterThan(0.6).select(float(1), float(0)));
    m.positionNode = Fn(() => {
      const p: N = (positionGeometry as N).toVar(), sit: N = positionGeometry, sd: N = j.greaterThan(1.5).select(float(-1), float(1)), isArm: N = j.greaterThan(0.5), up: N = j.greaterThan(1.5).select(joy, joy.max(hello)), a: N = up.mul(t.mul(11).add(s.mul(20)).sin().mul(0.32).add(2.55)).add(t.mul(1.1).add(s.mul(9)).sin().mul(0.05).add(0.08)), py: N = float(1.38), pz: N = sd.mul(0.2), ry: N = p.y.sub(py), rz: N = p.z.sub(pz); void sit;
      p.assign(isArm.select(vec3(p.x, py.add(ry.mul(a.cos())).add(rz.mul(a.sin()).mul(sd)), pz.add(rz.mul(a.cos())).sub(ry.mul(a.sin()).mul(sd))), p)); p.x.addAssign(p.y.mul(t.mul(0.9).add(s.mul(30)).sin().mul(0.018)));
      const w: N = turnN(p.mul(iB.x), iA.w).add(iA.xyz).toVar(); w.y.addAssign(t.mul(8.5).add(s.mul(17)).sin().abs().mul(0.42).mul(joy)); (positionPrevious as N).assign(w); return w;
    })();
    const part: N = varying(at('paint', 'vec3').x), h: N = varying(s), pick = (k: number, list: [number, number, number][]): N => { let o: N = vec3(...list[0]); list.forEach((c, i) => { if (i) o = fract(h.mul(k)).greaterThan(i / list.length).select(vec3(...c), o); }); return o; };
    const cold = this.kind === 'glacier', skin = pick(13.7, [[0.5, 0.3, 0.21], [0.32, 0.17, 0.1], [0.12, 0.06, 0.035], [0.42, 0.25, 0.15]]), top = pick(29.3, [[0.55, 0.07, 0.05], [0.07, 0.24, 0.42], [0.62, 0.44, 0.06], [0.6, 0.6, 0.57], [0.07, 0.3, 0.2], [0.6, 0.24, 0.05], [0.33, 0.1, 0.32]]), legs = cold ? top : pick(47.1, [[0.05, 0.07, 0.13], [0.2, 0.16, 0.11], [0.06, 0.06, 0.065], [0.14, 0.2, 0.26]]), hair = cold ? pick(17.9, [[0.6, 0.12, 0.05], [0.55, 0.5, 0.42], [0.08, 0.16, 0.3]]) : pick(17.9, [[0.03, 0.02, 0.015], [0.14, 0.07, 0.03], [0.34, 0.23, 0.1], [0.55, 0.14, 0.06]]);
    m.colorNode = part.lessThan(0.5).select(skin, part.lessThan(1.5).select(top, part.lessThan(2.5).select(legs, part.lessThan(3.5).select(hair, vec3(0.04, 0.035, 0.035))))); m.normalNode = transformNormalToView(normalize(varying(turnN(normalGeometry as N, iA.w)))) as N; return m;
  }
  /** Rising puffs. sy: 0 wood smoke, 1 steam. */
  private smoke() {
    const m = this.keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), age: N = fract((G.time as N).mul(0.13).add(iA.w).add(iB.w.mul(0.1))), c: N = iA.xyz.add(vec3((G.wind as N).x.mul(age.mul(age)).mul(3.2).add(age.mul(9).add(iB.w.mul(20)).sin().mul(0.25)), age.mul(6.5).mul(iB.x), (G.wind as N).y.mul(age.mul(age)).mul(3.2))), to: N = normalize(cameraPosition.sub(c)), r: N = normalize(cross(vec3(0, 1, 0), to)), up: N = cross(to, r), sz: N = iB.x.mul(age.mul(3).add(0.5));
    m.positionNode = Fn(() => { const q: N = positionGeometry, p: N = c.add(r.mul(q.x.mul(sz))).add(up.mul(q.y.mul(sz))).toVar(); (positionPrevious as N).assign(p); return p; })(); const u: N = (uv as N)().sub(0.5).mul(2), a: N = varying(age), n: N = (mx_noise_float as N)(vec3(u.mul(1.6), varying(iA.w).mul(9).add((G.time as N).mul(0.2)))).mul(0.45);
    m.colorNode = (skyIrradiance as N)(vec3(0, 1, 0)).mul(varying(iB.y).mul(0.35).add(0.5)).add((G.sunColor as N).mul(0.045)).add(varying(iB.y).mul(G.night).mul(vec3(0.07, 0.05, 0.08))); m.opacityNode = sst(1, 0.15, u.length().add(n)).mul(sst(0, 0.1, a)).mul(sst(1, 0.35, a)).mul(0.34); return m;
  }
  /** Lighthouse beam, turning. */
  private beam() {
    const m = this.keep(new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), a: N = iA.w.add((G.time as N).mul(0.55)), dir: N = vec3(a.cos(), -0.03, a.sin()), to: N = normalize(cameraPosition.sub(iA.xyz)), wide: N = normalize(cross(dir, to));
    m.positionNode = Fn(() => { const q: N = positionGeometry, p: N = iA.xyz.add(dir.mul(q.x.mul(iB.x))).add(wide.mul(q.y.mul(q.x.mul(iB.y).add(1.6)))).toVar(); (positionPrevious as N).assign(p); return p; })(); const u: N = (uv as N)(), e: N = u.y.mul(u.y.oneMinus()).mul(4); m.colorNode = vec3(1, 0.86, 0.6).mul(e.mul(e)).mul(u.x.oneMinus().pow(1.6)).mul(0.17).mul((G.night as N).mul(0.8).add(0.2)); return m;
  }
}
void THREE; void floor; void vec2;
