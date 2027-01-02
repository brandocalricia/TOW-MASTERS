// The moving picture in the Trick Book: the trick is ridden in the real world, with the real camera, in the player's own clothes.
// A run that is paused is set aside and comes back exactly as it was.
import type { Game, RunOptions } from './game.ts';
import { DemoBot, demoOptions, findDemo, type DemoClip } from './demo.ts';
import type { RideId } from '../data/gear.ts';
import { damp } from '../core/rng.ts';
import { DT } from '../sim/rider.ts';

export interface DemoHost {
  game(): Game;
  /** The player's ride: the demo shows the trick on it. */
  ride(): RideId;
  /** Starts a run for a demo (true) or puts the player's run back (false), rebuilding what changed. */
  swap(o: RunOptions, demo: boolean): Promise<void>;
  setHour(h: number): void;
}
/** Every loop fades in and out. The ride starts this much earlier, so the wake and the picture history are there when it shows. */
const FADE_IN = 0.55, FADE_OUT = 0.22, SLOW = 0.8, LEAD = Math.round((FADE_IN * SLOW) / DT);
export class TrickDemo {
  private readonly host: DemoHost; private back: (() => void) | null = null; private clip: DemoClip | null = null; private id = ''; private want = ''; private line: Promise<void> = Promise.resolve(); private base!: RunOptions; private hour = 0; private lit = 15;
  constructor(host: DemoHost) { this.host = host; }
  /** True while the world shows a demo. */
  get on() { return !!this.back; }
  show(id: string) { this.want = id; this.line = this.line.then(() => this.open(id)).catch((e) => console.error('trick demo', e)); return this.line; }
  /** Puts everything back as it was before the first show(). */
  close() { this.want = ''; this.line = this.line.then(() => (this.back ? new Promise<void>((f) => requestAnimationFrame(() => setTimeout(f, 0))) : undefined)).then(() => (this.want ? undefined : this.shut())).catch((e) => console.error('trick demo', e)); return this.line; }
  private async open(id: string) {
    if (this.want !== id) return; const g = this.host.game();
    if (!this.back) {
      this.base = g.opts; this.hour = g.hour; this.back = g.park(); const h = this.hour, dark = h < 7 || h > 18.4; this.lit = dark ? 15 : h; if (dark) this.host.setHour(15); // a trick has to be seen
      g.paused = false; await this.host.swap(this.options(this.base.seed, dark ? 15 : h), true);
    }
    const clip = findDemo(id, this.options(this.base.seed, this.lit)); if (!clip || this.want !== id) return; this.id = id; this.clip = clip; this.rewind();
  }
  private async shut() {
    if (!this.back) return; const back = this.back, g = this.host.game(); this.clip = null; this.fading?.cancel(); this.fading = null; g.bot = null; await this.host.swap(this.base, false); back(); this.back = null; this.host.setHour(this.hour);
  }
  private options(seed: number, hour: number): RunOptions { return { ...demoOptions(seed, this.host.ride()), map: this.base.map, weather: this.base.weather, hour }; }
  private rewind() { const g = this.host.game(), c = this.clip!; g.restart(this.options(c.seed, this.lit)); if (Math.abs(g.hour - this.lit) > 0.2) this.host.setHour(this.lit); /* the evening does not fall while somebody reads */ g.bot = new DemoBot(this.id) as unknown as Game['bot']; g.freeCam = true; g.ahead(Math.max(0, c.from - LEAD)); g.timeScale = SLOW; this.at = NaN; this.fade(0, 1, FADE_IN); this.ending = false; }
  private ending = false; private fading: Animation | null = null;
  private fade(a: number, b: number, sec: number) { this.fading?.cancel(); this.fading = this.host.game().renderer.domElement.animate(a < b ? [{ opacity: a }, { opacity: a, offset: 0.35 }, { opacity: b }] : [{ opacity: a }, { opacity: b }], { duration: sec * 1000, easing: 'ease-in-out', fill: 'forwards' }); }
  private at = NaN;
  /** After every step, before it is drawn. The game view from behind, but close and always on the rider, because the pages cover both sides. */
  tick(dt: number) {
    const g = this.host.game(), r = g.view.rider, c = g.ctx.camera; this.at = Number.isNaN(this.at) ? r.pos.x : damp(this.at, r.pos.x, 7, dt);
    c.position.set(this.at, Math.max(r.waterY + 1.3, r.waterY + 1.9 + (r.pos.y - r.waterY) * 0.72), r.pos.z + 6.4); c.up.set(0, 1, 0); c.lookAt(r.pos.x, r.pos.y + 0.75, r.pos.z - 1); c.fov = 47; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (!this.clip) return; const left = this.clip.to * DT - g.sim.t; if (left <= 0) this.rewind(); else if (!this.ending && left < FADE_OUT * SLOW) { this.ending = true; this.fade(1, 0, FADE_OUT); } }
}
