// Builds the shaders of maps the player may enter next while the menu is open. Only their text is needed, not the map: tools/shaders.ts records it from the
// finished game into public/shaders/. When the map is loaded, three asks for the same shaders and the browser has them already. A text that no longer fits
// the game does no harm, it is only of no use; the tool's --check tells how many still fit.
import type * as THREE from 'three/webgpu';
import type { Quality } from './types.ts';
type Any = any;

/** Levels that differ only in sharpness or in the number of plants share their shaders. */
export const shaderSet = (q: Quality): 'high' | 'medium' | 'low' => (q.water === 2 ? 'high' : q.water === 1 ? 'medium' : 'low');
/** File layout, gzipped lines: the number of shader texts, every text as JSON, then one line per pipeline that names its texts by number. */
export interface Recorded { /** entries of each bind group */ g: Any[][]; v: Any; f: Any | null; rest: Any }

export class Ahead {
  private readonly device: Any; private queue: string[] = []; private readonly kept = new Map<string, unknown[]>(); private running = false; private readonly free: () => boolean;
  /** `free` says whether there is time now: in the menu, with nothing loading. */
  constructor(renderer: THREE.WebGPURenderer, free: () => boolean) { const b = renderer.backend as Any; this.device = b.isWebGPUBackend ? b.device : null; this.free = free; }
  /** Maps in the order they are wanted. What is under way stops between two shaders when something else moves to the front. */
  want(maps: readonly string[], q: Quality) { this.queue = maps.map((m) => `${shaderSet(q)}-${m}`).filter((k) => !this.kept.has(k)); if (this.device && !this.running && this.queue.length) { this.running = true; void this.work().catch(() => {}).finally(() => { this.running = false; }); } }
  /** Maps that are completely prepared, for tests. */
  get done(): string[] { return [...this.kept.keys()]; }

  private readonly open = new Map<string, { lines: string[]; at: number; texts: number; modules: Map<number, unknown>; made: unknown[] }>();
  private async work() {
    const under = new Set<Promise<void>>();
    while (this.queue.length) {
      const k = this.queue[0]; let j = this.open.get(k);
      if (!j) { const lines = await this.read(k), n = Number(lines[0]) || 0; if (!n) { this.kept.set(k, []); this.queue = this.queue.filter((x) => x !== k); continue; } this.open.set(k, (j = { lines, at: n + 1, texts: n, modules: new Map(), made: [] })); }
      while (this.queue[0] === k && j.at < j.lines.length) {
        if (!this.free()) { await new Promise((ok) => setTimeout(ok, 150)); continue; }
        await new Promise((ok) => requestAnimationFrame(ok)); while (under.size >= 2) await Promise.race(under); const p = this.one(j).finally(() => { under.delete(p); }); under.add(p);
      }
      if (j.at >= j.lines.length) { await Promise.all(under); this.kept.set(k, j.made); this.open.delete(k); this.queue = this.queue.filter((x) => x !== k); }
    }
  }
  /** At most one new shader per picture and two under way, so the menu never waits for them. The finished ones are kept, or the browser would forget them. */
  private async one(j: { lines: string[]; at: number; modules: Map<number, unknown>; made: unknown[] }) {
    const d = this.device, q = JSON.parse(j.lines[j.at++]) as Recorded, text = (i: number) => { let m = j.modules.get(i); if (!m) j.modules.set(i, (m = d.createShaderModule({ code: JSON.parse(j.lines[i + 1]) }))); return m; }; d.pushErrorScope('validation');
    const p = d.createRenderPipelineAsync({ ...q.rest, layout: d.createPipelineLayout({ bindGroupLayouts: q.g.map((entries) => d.createBindGroupLayout({ entries })) }), vertex: { ...q.v, module: text(q.v.module) }, ...(q.f ? { fragment: { ...q.f, module: text(q.f.module) } } : {}) }) as Promise<unknown>;
    void d.popErrorScope().catch(() => {}); try { j.made.push(await p); } catch { /* not for this graphics card: the map builds it itself */ }
  }
  private async read(k: string): Promise<string[]> {
    try { const r = await fetch(`shaders/${k}.bin`); if (!r.ok) return []; return (await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).text()).split('\n'); } catch { return []; }
  }
}
