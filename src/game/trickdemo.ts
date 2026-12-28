// The moving picture in the Trick Book: the trick is ridden in the real world, with the real camera, in the player's own clothes.
// A run that is paused is set aside and comes back exactly as it was.
import type { Game, RunOptions } from './game.ts';
import { DemoBot, demoOptions, findDemo, type DemoClip } from './demo.ts';
import { damp } from '../core/rng.ts';
import { DT } from '../sim/rider.ts';

export interface DemoHost {
  game(): Game;
  /** Starts a run with the demo board (true) or with the player's own ride (false), rebuilding what changed. */
  swap(o: RunOptions, demo: boolean): Promise<void>;
  setHour(h: number): void;
}
export class TrickDemo {
  private readonly host: DemoHost; private back: (() => void) | null = null; private clip: DemoClip | null = null; private id = ''; private want = ''; private line: Promise<void> = Promise.resolve(); private base!: RunOptions; private hour = 0;
  constructor(host: DemoHost) { this.host = host; }
  /** True while the world shows a demo. */
  get on() { return !!this.back; }
  show(id: string) { this.want = id; this.line = this.line.then(() => this.open(id)).catch((e) => console.error('trick demo', e)); return this.line; }
  /** Puts everything back as it was before the first show(). */
  close() { this.want = ''; this.line = this.line.then(() => this.shut()).catch((e) => console.error('trick demo', e)); return this.line; }
  private async open(id: string) {
    if (this.want !== id) return; const g = this.host.game();
    if (!this.back) {
      this.base = g.opts; this.hour = g.hour; this.back = g.park(); const h = this.hour, dark = h < 7 || h > 18.4; if (dark) this.host.setHour(15); // a trick has to be seen
      g.paused = false; await this.host.swap(this.options(this.base.seed, dark ? 15 : h), true);
    }
    const clip = findDemo(id, this.options(this.base.seed, g.hour)); if (!clip || this.want !== id) return; this.id = id; this.clip = clip; this.rewind();
  }
  private async shut() {
    if (!this.back) return; const back = this.back, g = this.host.game(); this.clip = null; g.bot = null; await this.host.swap(this.base, false); back(); this.back = null; this.host.setHour(this.hour);
  }
  private options(seed: number, hour: number): RunOptions { return { ...demoOptions(seed), map: this.base.map, weather: this.base.weather, hour }; }
  private rewind() { const g = this.host.game(), c = this.clip!; g.restart(this.options(c.seed, g.hour)); g.bot = new DemoBot(this.id) as unknown as Game['bot']; g.freeCam = true; g.ahead(c.from); g.timeScale = 0.8; this.at = NaN; }
  private at = NaN;
  /** After every step, before it is drawn. The game view from behind, but close and always on the rider, because the pages cover both sides. */
  tick(dt: number) {
    const g = this.host.game(), r = g.view.rider, c = g.ctx.camera; this.at = Number.isNaN(this.at) ? r.pos.x : damp(this.at, r.pos.x, 7, dt);
    c.position.set(this.at, Math.max(r.waterY + 1.3, r.waterY + 1.9 + (r.pos.y - r.waterY) * 0.72), r.pos.z + 6.4); c.up.set(0, 1, 0); c.lookAt(r.pos.x, r.pos.y + 0.75, r.pos.z - 1); c.fov = 47; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (this.clip && this.host.game().sim.t >= this.clip.to * DT) this.rewind(); }
}
