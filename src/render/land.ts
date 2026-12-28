// The whole landscape as one module: ground, plants, far scenery.
import type { Ctx, Quality, RenderModule, View } from './types.ts'; import type { SimEvent } from '../sim/rider.ts'; import { LandHost, Terrain } from './terrain.ts'; import { Foliage } from './foliage.ts'; import { Dressing } from './dressing.ts'; import { Backdrop } from './backdrop.ts'; import { Structures } from './landStructures.ts';

export class LandModule implements RenderModule {
  host = new LandHost(); terrain = new Terrain(this.host); foliage = new Foliage(this.host); structures = new Structures(this.host); dressing = new Dressing(this.host); backdrop = new Backdrop(this.host); parts: RenderModule[] = [];
  async init(ctx: Ctx) { await this.host.open(ctx); this.parts = [this.terrain, this.foliage, this.structures, this.dressing, this.backdrop]; for (const p of this.parts) await p.init(ctx); }
  /** Nothing of the land is on its way any more. */
  get whole(): boolean { return this.host.waiting + this.foliage.waiting === 0; }
  set hurry(v: boolean) { this.host.hurry = v; }
  /** Builds the opening of the run with this seed in the background. */
  prepared(seed: number): boolean { return !this.host.workers.length || this.host.prepared(seed); }
  prepare(seed: number) { this.host.prepare(seed, this.terrain.opening()); }
  update(v: View, ctx: Ctx) { for (const p of this.parts) p.update(v, ctx); }
  onEvent(e: SimEvent, v: View) { this.dressing.onEvent(e, v); }
  setQuality(q: Quality, ctx: Ctx) { for (const p of this.parts) p.setQuality?.(q, ctx); }
  get sounds() { return this.dressing.sounds; }
  reset(ctx: Ctx) { for (const p of this.parts) (p as any).reset?.(ctx); }
  bakeList() { return this.parts.map((p) => (p as any).bakeList?.()).filter(Boolean); }
  dispose() { for (const p of this.parts) p.dispose(); this.host.close(); }
}
