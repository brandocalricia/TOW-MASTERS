// Shaders are built at the side, never in the middle of a picture. Every pass (shadows, mirror, sky, post) asks for its own, and one built on the spot
// stops the browser's whole graphics process, in Brave for ten seconds and more. three leaves out what is not ready yet. The browser builds one after
// the other however many are asked for, so what the first picture does not need (mirror, hidden things) waits until the game is running.
import type * as THREE from 'three/webgpu';
type N = any;
/** Pictures drawn after the last shader arrived: shadow rings and sky parts take turns, and everything must have been drawn once with all its parts. */
const CLEAN = 9;

/** Draws with one renderer while missing shaders are built at the side. */
export class Aside {
  /** Shaders being built now, shaders asked for so far, when something last moved on, and whether the last picture lacked anything. */
  open = 0; built = 0; moved = 0; missing = false;
  private readonly r: N; private readonly make: N; private readonly one: N; private spent = 0; private inner = 0; private slice = 0; private wide = 0; private quads = false;
  constructor(renderer: THREE.WebGPURenderer) { this.r = renderer; this.make = Object.getPrototypeOf(this.r.backend).createRenderPipeline; this.one = Object.getPrototypeOf(this.r)._renderObjectDirect; }
  private readonly done = () => { this.open--; this.moved = performance.now(); };
  private readonly build = (o: N, jobs: Promise<void>[] | null) => {
    if (jobs || (this.quads && o.object.isQuadMesh)) { this.make.call(this.r.backend, o, jobs); return; }
    const l: Promise<void>[] = []; this.make.call(this.r.backend, o, l); this.built++; this.missing = true; this.moved = performance.now(); for (const p of l) { this.open++; void p.then(this.done, this.done); }
  };
  private readonly careful = (a: N, b: N, c: N, d: N, e: N, f: N, g: N, h: N) => {
    if (this.spent > this.slice || this.open >= this.wide) { this.missing = true; return; } const n = this.built, t = performance.now(), outer = this.inner; this.inner = 0; this.one.call(this.r, a, b, c, d, e, f, g, h);
    const all = performance.now() - t, own = all - this.inner; this.inner = outer + all; if (own > 3 || this.built > n) this.spent += own; // the last quad of a picture draws the whole scene inside itself, so only the time of its own counts
  };
  /** Behind a loading screen or into a hidden target: at most `slice` ms of building and `wide` shaders under way; everything after that is left out of this picture. */
  budget(draw: () => void, slice: number, wide: number) { this.slice = slice; this.wide = wide; this.quads = false; this.spent = this.inner = 0; this.run(draw, true); }
  /** In the running game: a new thing shows up as soon as its shader is there. Full-screen passes are still built on the spot, the picture would be black without them. */
  live(draw: () => void) { this.quads = true; this.run(draw, false); }
  private run(draw: () => void, careful: boolean) {
    const r = this.r, b = r.backend, own = Object.prototype.hasOwnProperty.call(b, 'createRenderPipeline'), m = b.createRenderPipeline, o = r._renderObjectDirect; this.missing = false; // the mirror runs inside the picture of the game, so put back what was there
    b.createRenderPipeline = this.build; r._renderObjectDirect = careful ? this.careful : this.one; try { draw(); } finally { if (own) { b.createRenderPipeline = m; r._renderObjectDirect = o; } else { delete b.createRenderPipeline; delete r._renderObjectDirect; } } if (this.open > 0) this.missing = true;
  }
}

export interface WarmOptions { /** Pictures without a missing part before it is done. */ clean?: number; /** Milliseconds of building per picture. */ slice?: number; /** Shaders under way at once. */ wide?: number; /** Milliseconds without any progress after which the rest is built on the spot. */ patience?: number }
/** Draws whole pictures until nothing is missing any more. */
export async function warm(renderer: THREE.WebGPURenderer, draw: () => void, { clean = CLEAN, slice = 24, wide = 12, patience = 20000 }: WarmOptions = {}): Promise<number> {
  const w = new Aside(renderer), r = renderer as N, from = performance.now(), frames = (r._nodes ?? r._nodeManager).nodeFrame; let pics = 0; w.moved = from;
  for (let good = 0; good < clean && performance.now() - w.moved < patience;) {
    pics++; const waited = w.open > 0, n = w.built; frames.update(); w.budget(draw, slice, wide);
    if (w.missing && w.built === n && w.open === 0) slice *= 1.5; /* a busy computer: known things alone fill the slice */ good = w.missing || waited ? 0 : good + 1;
    await new Promise<void>((ok) => { if (document.hidden) setTimeout(ok, 4); else requestAnimationFrame(() => ok()); });
  }
  if (new URLSearchParams(location.search).get('warm')) console.info(`warm: ${w.built} shaders in ${Math.round(performance.now() - from)} ms, slice ${slice.toFixed(0)}, ${w.open} open, ${pics} pictures`);
  return w.built;
}
