// Streams the land: asks workers for blocks ahead, uploads one per frame, slides vertices between detail levels so nothing pops.
import * as THREE from 'three/webgpu';
import type { Ctx, Quality, RenderModule, View } from './types.ts'; import { BIOMES, type Biome } from '../data/biomes.ts'; import { MAPS } from '../data/maps.ts';
import { Land } from './landHeight.ts'; import { bandTexture, landMaterial, landU, type LandTextures } from './landMaterial.ts'; import { landRange } from '../data/viewdist.ts'; import { VIEW, setView, stepView } from './viewDist.ts'; import { blockIndex, blockSpec, blockVerts, type BlockKind, type BlockLists } from '../workers/terrain.worker.ts';

interface Slot { mesh: THREE.Mesh; kind: BlockKind; d0: number; busy: boolean; shown: boolean }
interface Cell { d0: number; cur: Slot | null; want: number }
const AHEAD = 8800, FINE = 1536, url = (f: string) => new URL(`./textures/land/${f}`, document.baseURI).href;
export interface PlantMsg { d0: number; outer: boolean; trees: Float32Array; small: Float32Array; rocks: Float32Array; /** plants under water, nearest first */ weeds: Float32Array }
/** Texture arrays shared by the ground, boulders and ruins. */
export class LandHost {
  workers: Worker[] = []; gen = 0; tex!: LandTextures; biome!: Biome; land!: Land; inbox: any[] = []; onPlants: (p: PlantMsg) => void = () => {}; private turn = 0; private pending = 0; private idle: (() => void) | null = null;
  async open(ctx: Ctx) {
    const b = this.biome = BIOMES[ctx.map.id]; this.land = new Land(ctx.map.id, ctx.seed); if (!b.layers) return;
    const n = Math.min(3, Math.max(2, (navigator.hardwareConcurrency || 4) - 3)), tile = b.land === 'mountain' || b.land === 'ice' || b.land === 'ruins' || b.land === 'canyon' || b.land === 'islets' ? url('alps.bin') : url('alps.bin');
    const size = 1024, bytes = size * size * 4, col = new Uint8Array(bytes * 5), nrm = new Uint8Array(bytes * 5); let macro: Float32Array | null = null;
    await new Promise<void>((done, fail) => {
      let left = n + 10; const one = () => { if (--left === 0) done(); };
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('../workers/terrain.worker.ts', import.meta.url), { type: 'module' }); w.onerror = (e) => fail(new Error('terrain worker: ' + e.message));
        w.onmessage = (e) => { const m = e.data; if (m.t === 'ready') { if (m.tex) macro = m.tex; one(); } else if (m.t === 'image') { (m.id < 5 ? col : nrm).set(m.px, (m.id % 5) * bytes); one(); } else if (m.gen < 0) this.stored(m); else { if (m.gen === this.gen) this.inbox.push(m); this.pending--; if (!this.pending) this.idle?.(); } };
        w.postMessage({ t: 'init', map: ctx.map.id, seed: ctx.seed, tile, wantTile: i === 0 }); this.workers.push(w);
      }
      b.layers!.forEach((l, i) => { this.workers[i % n].postMessage({ t: 'image', id: i, url: url(l[0] + '_c.webp') }); this.workers[(i + 1) % n].postMessage({ t: 'image', id: i + 5, url: url(l[0] + '_n.webp') }); });
    });
    const arr = (px: Uint8Array, srgb: boolean) => { const t = new THREE.DataArrayTexture(px as any, size, size, 5); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = srgb ? 4 : 2; /* colours show it, bumps do not */ t.needsUpdate = true; return t; };
    const half = new Uint16Array(macro!.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(macro![i]);
    const mt = new THREE.DataTexture(half, 1024, 1024, THREE.RGBAFormat, THREE.HalfFloatType); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.magFilter = THREE.LinearFilter; mt.minFilter = THREE.LinearMipmapLinearFilter; mt.generateMipmaps = true; mt.anisotropy = 2; mt.needsUpdate = true;
    this.tex = { col: arr(col, true), nrm: arr(nrm, false), macro: mt, bands: bandTexture() };
  }
  // The opening of the next run is built while this one is ridden, one piece at a time, so a new run starts with its land in place.
  private next = { seed: -1, list: [] as Record<string, unknown>[], got: new Map<string, any>(), left: -1 }; private static key(m: any): string { return `${m.t}${m.t === 'block' ? m.kind : m.outer}${m.d0}`; }
  prepare(seed: number, list: Record<string, unknown>[]) { if (this.next.seed === seed || !this.workers.length) return; this.next = { seed, list, got: new Map(), left: list.length }; this.more(); }
  prepared(seed: number): boolean { return this.next.seed === seed && this.next.left === 0; }
  private more() { const m = this.next.list.shift(); if (m) { m.gen = -1; m.seed = this.next.seed; this.workers[this.turn++ % this.workers.length].postMessage(m); } }
  private stored(m: any) { if (m.seed !== this.next.seed) return; this.next.got.set(LandHost.key(m), m); this.next.left--; this.more(); }
  /** True if this piece was built ahead; it is in the inbox then. */
  take(m: Record<string, unknown>): boolean { const k = LandHost.key(m), g = this.land.seed === this.next.seed ? this.next.got.get(k) : undefined; if (!g) return false; this.next.got.delete(k); this.inbox.push(g); return true; }
  ask(m: Record<string, unknown>, give: ArrayBufferLike[] = []) { if (this.take(m)) return; m.gen = this.gen; m.seed = this.land.seed; this.pending++; this.workers[this.turn++ % this.workers.length].postMessage(m, give as Transferable[]); }
  settled() { return this.pending ? new Promise<void>((r) => { this.idle = () => { this.idle = null; r(); }; }) : Promise.resolve(); }
  reseed(seed: number) { this.gen++; this.inbox.length = 0; this.land = new Land(this.land.map, seed); }
  /** Behind a cover everything that arrived is put in place at once. */
  hurry = false;
  get waiting(): number { return this.pending + this.inbox.length; }
  close() { for (const w of this.workers) w.terminate(); this.workers.length = 0; if (this.tex) for (const t of Object.values(this.tex)) t.dispose(); }
}

export class Terrain implements RenderModule {
  group = new THREE.Group(); private host: LandHost; private pools: Slot[][] = [[], [], [], [], []]; private mats: THREE.MeshStandardNodeMaterial[] = []; private index: THREE.BufferAttribute[] = [];
  private near = new Map<number, Cell>(); private outer = new Map<number, Cell>(); private lastKey = NaN; private sizes: number[] = []; private seed = 0; private rush = 0; private spare: BlockLists[][] = [[], [], [], [], []]; caustics?: (p: any, much?: any) => any;
  constructor(host: LandHost) { this.host = host; }
  async init(ctx: Ctx) {
    ctx.scene.add(this.group); this.seed = ctx.seed; setView(ctx.quality.viewDist, true); this.range(); const b = this.host.biome; if (!b.layers) return;
    const pool = [4, 9, 14, 6, 22];
    for (let k = 0; k < 5; k++) { const s = blockSpec(b.land, k as BlockKind); this.sizes[k] = blockVerts(s); this.index[k] = new THREE.BufferAttribute(blockIndex(s), 1); this.mats[k] = landMaterial(b, this.host.tex, k, this.caustics); for (let i = 0; i < pool[k]; i++) this.grow(k as BlockKind); }
    this.plan(-ctx.camera.position.z, true); await this.host.settled(); this.take(1e9); for (const p of this.pools) for (const s of p) s.mesh.visible = s.shown;
  }
  private grow(k: BlockKind): Slot {
    const g = new THREE.BufferGeometry(), n = this.sizes[k], add = (name: string, a: any, i: number, norm = false) => { const t = new THREE.BufferAttribute(a, i, norm); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, t); };
    add('position', new Float32Array(n * 3), 3); add('morph', new Float32Array(n * 3), 3); add('nrm', new Int16Array(n * 4), 4, true); add('aux', new Uint8Array(n * 4), 4, true); g.setIndex(this.index[k]); g.boundingSphere = new THREE.Sphere(); g.boundingBox = new THREE.Box3();
    const mesh = new THREE.Mesh(g, this.mats[k]); mesh.visible = false; mesh.receiveShadow = k < 2; mesh.matrixAutoUpdate = false; mesh.name = 'land' + k; mesh.renderOrder = [3, 5, 7, 9, 10][k]; this.group.add(mesh); const s = { mesh, kind: k, d0: 0, busy: false, shown: false }; this.pools[k].push(s); return s;
  }
  private free(s: Slot | null) { if (s) { s.busy = false; s.shown = s.mesh.visible = false; } }
  /** Asks for a block and sends used vertex lists along to be filled again. */
  private order(kind: BlockKind, d0: number) { if (this.host.take({ t: 'block', kind, d0 })) return; const old = this.spare[kind].pop(); this.host.ask({ t: 'block', kind, d0, old }, old && [old.pos.buffer, old.mor.buffer, old.nrm.buffer, old.aux.buffer]); }
  /** What plan() asks for first in a new run that starts at camera distance d, nearest first. */
  opening(d = this.start): Record<string, unknown>[] {
    const o: Record<string, unknown>[] = [], b0 = Math.floor((d - 420) / 512), b1 = Math.floor((d + AHEAD) / 512), f1 = Math.floor((d + FINE) / 512); if (!this.host.biome.layers) return o;
    for (let b = b0; b <= b1; b++) { const fine = b <= f1; o.push({ t: 'block', kind: fine ? 3 : 4, d0: b * 512 }); if (!fine) continue; o.push({ t: 'plants', d0: b * 512, outer: true });
      for (let i = 0; i < 4; i++) { const d0 = (b * 4 + i) * 128, gap = d0 > d ? d0 - d : d > d0 + 128 ? 400 + d - d0 : 0; o.push({ t: 'plants', d0, outer: false }, { t: 'block', kind: gap < landU.range[0] + 50 ? 0 : gap < landU.range[1] + 60 ? 1 : 2, d0 }); } }
    return o;
  }
  private shown = NaN; private loaded = NaN;
  setQuality(q: Quality) { setView(q.viewDist); }
  /** Follows the view distance: blocks are asked for first, their vertices slide after. */
  private range() {
    if (this.loaded !== VIEW.need) { this.loaded = VIEW.need; const r = landRange(VIEW.need); landU.range[0] = r[0]; landU.range[1] = r[1]; this.lastKey = NaN; }
    if (this.shown !== VIEW.now) { this.shown = VIEW.now; const r = landRange(VIEW.now); for (let i = 0; i < 2; i++) (landU.ease[i].value as THREE.Vector2).set(r[i] * 0.72, r[i] * 0.97); }
  }
  private start = 0; private fresh = true;
  /** Which blocks should exist for a camera at distance d. */
  private plan(d: number, all = false) {
    if (this.fresh) { this.fresh = false; this.start = d; }
    const b0 = Math.floor((d - 420) / 512), b1 = Math.floor((d + AHEAD) / 512), f1 = Math.floor((d + FINE) / 512);
    for (const [k, c] of this.outer) if (k < b0 || k > b1) { this.free(c.cur); this.outer.delete(k); }
    for (const [k, c] of this.near) if (k < b0 * 4 || k >= (b1 + 1) * 4) { this.free(c.cur); this.near.delete(k); }
    for (let b = b0; b <= b1; b++) {
      let c = this.outer.get(b); if (!c) this.outer.set(b, (c = { d0: b * 512, cur: null, want: -1 })); const fine = b <= f1, k = fine ? 3 : 4;
      if (c.want < 0 || (fine && c.want === 4)) { c.want = k; this.order(k, c.d0); if (fine) this.host.ask({ t: 'plants', d0: c.d0, outer: true }); }
      if (fine) for (let i = 0; i < 4; i++) {
        const nk = b * 4 + i, d0 = nk * 128; let n = this.near.get(nk); if (!n) { this.near.set(nk, (n = { d0, cur: null, want: -1 })); this.host.ask({ t: 'plants', d0, outer: false }); }
        const gap = d0 > d ? d0 - d : d > d0 + 128 ? 400 + d - d0 : 0, w = gap < landU.range[0] + 50 ? 0 : gap < landU.range[1] + 60 ? 1 : 2; if (n.want !== w) { n.want = w; this.order(w, d0); }
      }
    }
    void all;
  }
  private take(max: number) {
    const q = this.host.inbox; let done = 0;
    while (q.length && done < max) {
      const m = q.shift(); if (m.t === 'plants') { this.host.onPlants(m); done++; continue; }
      const c = m.kind < 3 ? this.near.get(m.d0 / 128) : this.outer.get(m.d0 / 512); if (!c || c.want !== m.kind) continue;
      const s = this.pools[m.kind].find((x) => !x.busy) ?? this.grow(m.kind), g = s.mesh.geometry; s.busy = true; s.d0 = m.d0;
      const old = {} as Record<string, unknown>; for (const [n, at, a] of [['pos', 'position', m.pos], ['mor', 'morph', m.mor], ['nrm', 'nrm', m.nrm], ['aux', 'aux', m.aux]] as const) { const t = g.attributes[at] as THREE.BufferAttribute; (old as any)[n] = t.array; t.array = a; t.needsUpdate = true; }
      this.spare[m.kind].push(old as unknown as BlockLists);
      const len = m.kind < 3 ? 128 : 512, w = m.kind < 3 ? 420 : 3500, cx = this.host.land.path.centre(m.d0 + len / 2); g.boundingSphere!.center.set(cx, (m.lo + m.hi) / 2, -(m.d0 + len / 2)); g.boundingSphere!.radius = Math.hypot(w, len / 2, (m.hi - m.lo) / 2);
      this.free(c.cur); c.cur = s; done++; this.show();
    }
  }
  private show() {
    for (const [b, c] of this.outer) {
      let ready = c.cur !== null; const fine = c.cur?.kind === 3; if (fine) for (let i = 0; i < 4; i++) if (!this.near.get(b * 4 + i)?.cur) ready = false;
      if (c.cur) c.cur.shown = ready || !fine; for (let i = 0; i < 4; i++) { const n = this.near.get(b * 4 + i); if (n?.cur) n.cur.shown = fine; }
    }
  }
  private look = new THREE.Vector3();
  /** Blocks entirely behind the camera are not drawn. */
  private hideBehind(cam: THREE.Camera, d: number) { cam.getWorldDirection(this.look); const f = -this.look.z, on = Math.abs(f) > 0.55; for (const p of this.pools) for (const s of p) if (s.busy) { const l = s.kind < 3 ? 128 : 512; s.mesh.visible = s.shown && !(on && (f > 0 ? s.d0 + l < d - 12 : s.d0 > d + 12)); } }
  update(v: View, ctx: Ctx) {
    stepView(v.time, ctx.camera); this.range();
    if (!this.host.biome.layers) return; const d = -ctx.camera.position.z; landU.camD.value = d;
    const key = Math.floor(d / 32); if (key !== this.lastKey) { this.lastKey = key; this.plan(d); } if (this.rush > 0) this.rush--; this.take(this.host.hurry ? 1e9 : this.rush > 0 ? 8 : 1); this.hideBehind(ctx.camera, d);
  }
  reset(ctx: Ctx) { this.fresh = true; if (ctx.seed !== this.seed) { this.seed = ctx.seed; for (const m of [this.near, this.outer]) { for (const c of m.values()) this.free(c.cur); m.clear(); } this.host.reseed(ctx.seed); this.rush = 90; } this.lastKey = NaN; }
  /** Triangles and draws right now. */
  bakeList() { let tris = 0, draws = 0; for (const p of this.pools) for (const s of p) if (s.mesh.visible) { draws++; tris += s.mesh.geometry.index!.count / 3; } return { name: 'terrain', tris, draws }; }
  dispose() { this.group.removeFromParent(); for (const p of this.pools) for (const s of p) s.mesh.geometry.dispose(); for (const m of this.mats) m.dispose(); }
}
void MAPS;
export type { Quality };
