// Shaders are built at the side, never in the middle of a picture. Every pass (shadows, mirror, sky, post) asks for its own, and one built on the spot
// stops the browser's whole graphics process, in Brave for ten seconds and more. three leaves out what is not ready yet. The browser builds one after
// the other however many are asked for, so what the first picture does not need (mirror, hidden things) waits until the game is running.
import type * as THREE from 'three/webgpu';
import type { Ctx } from './types.ts';
type N = any;
/** Pictures drawn after the last shader arrived: shadow rings and sky parts take turns, and everything must have been drawn once with all its parts. */
const CLEAN = 9;

/** Called by the first module that has the new scene in hand, while the others still load. The frame puts its own work here: sky and picture need nothing of the world. */
export const early: { begin: ((ctx: Ctx) => void) | null } = { begin: null };

/** Obstacles, ramps and rails carry userData.solid: what the rider can hit is never left out of a picture. Their mirror images and shadows may come later. */
const solid = (o: N, m: N): boolean => o.userData.solid === true && !/^(mirrored|Shadow)/.test(m.name || m.type);

/** Draws with one renderer while missing shaders are built at the side. */
export class Aside {
  /** Shaders being built now, shaders asked for so far, when something last moved on, and whether the last picture lacked anything. */
  open = 0; built = 0; moved = 0; missing = false; /** The last picture left something out because its time was used up. */ held = false; /** Name of the last thing left out. */ last = ''; /** Solid things whose shader is under way, and whether one was left out of the last picture. */ solids = 0; solidOut = false;
  private readonly r: N; private readonly make: N; private readonly one: N; private spent = 0; private inner = 0; private slice = 0; private wide = 0; private quads = false;
  constructor(renderer: THREE.WebGPURenderer) { this.r = renderer; this.make = Object.getPrototypeOf(this.r.backend).createRenderPipeline; this.one = Object.getPrototypeOf(this.r)._renderObjectDirect; let k = Aside.drawn.get(renderer); if (!k) Aside.drawn.set(renderer, (k = new Set())); this.known = k; }
  private readonly waiting = new Map<Promise<void>, string>(); names() { return [...this.waiting.values()].join(', '); }
  private readonly build = (o: N, jobs: Promise<void>[] | null) => {
    const hard = solid(o.object, o.material); if (jobs || ((hard || o.object.isQuadMesh) && (this.quads || !this.r.backend.isWebGPUBackend))) { this.make.call(this.r.backend, o, jobs); return; }
    const l: Promise<void>[] = []; this.make.call(this.r.backend, o, l); this.built++; this.missing = true; this.moved = performance.now(); for (const p of l) { this.open++; if (hard) this.solids++; this.waiting.set(p, `${o.material.name || o.material.type} on ${o.object.name || o.object.type}`); const done = () => { this.waiting.delete(p); this.open--; if (hard) this.solids--; this.moved = performance.now(); }; void p.then(done, done); }
  };
  /** Materials this renderer has drawn before in each pass: those are there and are never held back. Shared by loading screen, game and mirror. */
  private readonly known: Set<number>; private static readonly drawn = new WeakMap<object, Set<number>>(); private first: ((o: THREE.Object3D) => boolean) | null = null;
  private readonly careful = (o: N, m: N, c: N, d: N, e: N, f: N, g: N, h: N) => {
    if (this.first && !o.isQuadMesh && !this.first(o)) return; const key = m.id * 4096 + (this.r._currentRenderContext.id % 4096), old = this.known.has(key), quad = o.isQuadMesh === true;
    if (!old && !(this.quads && (quad || solid(o, m)))) { if (this.spent > this.slice || this.open >= this.wide) { this.missing = this.held = true; if (solid(o, m)) this.solidOut = true; this.last = o.name || m.name || m.type; return; } }
    const t = performance.now(), outer = this.inner; this.inner = 0; this.one.call(this.r, o, m, c, d, e, f, g, h); const all = performance.now() - t, own = all - this.inner; this.inner = outer + all; // the last quad of a picture draws the whole scene inside itself, so only the time of its own counts
    if (!old) { this.spent += own; if (this.known.size > 60000) this.known.clear(); this.known.add(key); }
  };
  /** Behind a loading screen or into a hidden target: at most `slice` ms of building and `wide` shaders under way; everything after that is left out of this picture. Things that are not `first` are left out altogether. */
  budget(draw: () => void, slice: number, wide: number, first: ((o: THREE.Object3D) => boolean) | null = null) { this.slice = slice; this.wide = wide; this.first = first; this.quads = false; this.run(draw); }
  /** In the running game: a new thing shows up as soon as its shader is there. Full-screen passes are still built on the spot, the picture would be black without them. */
  live(draw: () => void, wide = 2) { this.slice = 5; this.wide = wide; this.first = null; this.quads = true; this.run(draw); }
  private run(draw: () => void) {
    const r = this.r, b = r.backend, own = Object.prototype.hasOwnProperty.call(b, 'createRenderPipeline'), m = b.createRenderPipeline, o = r._renderObjectDirect; this.missing = this.held = this.solidOut = false; this.spent = this.inner = 0; // the mirror runs inside the picture of the game, so put back what was there
    b.createRenderPipeline = this.build; r._renderObjectDirect = this.careful; try { draw(); } finally { if (own) { b.createRenderPipeline = m; r._renderObjectDirect = o; } else { delete b.createRenderPipeline; delete r._renderObjectDirect; } } if (this.open > 0) this.missing = true;
  }
}

export interface WarmOptions { /** Pictures without a missing part before it is done. */ clean?: number; /** Milliseconds of building per picture. */ slice?: number; /** Shaders under way at once. */ wide?: number; /** Milliseconds without any progress after which the rest is built on the spot. */ patience?: number; /** What the first picture cannot do without; all else is left out. */ first?: (o: THREE.Object3D) => boolean; /** Something else is still on its way (land from the workers). */ busy?: () => boolean; /** Called at the first picture without a missing part: what is remembered from then on is right. */ whole?: () => void; /** Only the land of that: it needs pictures to be put in place. */ land?: () => boolean; /** The mirror's own builder. */ other?: () => Aside | null; /** Milliseconds after which it goes on whatever is missing. */ limit?: number }
/** Draws whole pictures until nothing is missing any more. */
export async function warm(renderer: THREE.WebGPURenderer, draw: () => void, { clean = CLEAN, slice = 24, wide = 400, patience = 15000, first, busy, land, other, whole, limit = 30000 }: WarmOptions = {}): Promise<number> {
  const w = new Aside(renderer), r = renderer as N, from = performance.now(), frames = (r._nodes ?? r._nodeManager).nodeFrame; let pics = 0; w.moved = from; if (!r.backend.isWebGPUBackend) patience = Math.min(patience, 4000); // WebGL never answers for a shader that was replaced while it was built; passes are, so they are built on the spot there
  // Never endless: long only while shaders are really being built, a while for land on its way, and hardly at all when nothing moves any more.
  // Something the rider can hit is worth waiting for longer than anything else.
  const hard = () => w.solids > 0 || w.solidOut, waits = (t: number) => (hard() && t - from < 90000) || t - from < limit && (t - w.moved < (w.open + (other?.()?.open ?? 0) > 0 ? patience : 2500) || (t - from < 8000 && !!busy?.())); let good = 0;
  for (; good < clean && waits(performance.now());) {
    // Hand over everything there is, then leave the computer to the browser's compiler: pictures drawn while waiting doubled the time.
    const o = other?.(), building = w.open + (o?.open ?? 0); if (o && o.moved > w.moved) w.moved = o.moved;
    if (building > 0 && !w.held && !o?.held && !land?.()) { await new Promise<void>((ok) => setTimeout(ok, 12)); continue; }
    pics++; const waited = w.open > 0, n = w.built; frames.update(); w.budget(draw, slice, wide, first);
    if (w.missing && w.built === n && w.open === 0) slice *= 1.5; /* a busy computer: known things alone fill the slice */ good = w.missing || waited || busy?.() ? 0 : good + 1; if (good === 1) whole?.();
    await new Promise<void>((ok) => { if (document.hidden) setTimeout(ok, 4); else requestAnimationFrame(() => ok()); });
  }
  if (good < clean) console.info(`not ready after ${Math.round(performance.now() - from)} ms, the game goes on: ${w.open > 0 ? w.names() : busy?.() ? 'land or mirror' : `last left out ${w.last}`}`);
  if (new URLSearchParams(location.search).get('warm')) console.info(`warm: ${w.built} shaders in ${Math.round(performance.now() - from)} ms, slice ${slice.toFixed(0)}, ${w.open} open, ${pics} pictures`);
  return w.built;
}
