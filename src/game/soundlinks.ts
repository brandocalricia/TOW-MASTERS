// Ties sounds to things only the picture knows: fires, bars and crowds on the shore, lightning, rare events. No allocation while riding.
import { audio } from '../audio/audio.ts';
import { HEARD, ShoreSounds } from '../data/heard.ts';
import type { Game } from './game.ts';

const KINDS = [...new Set(Object.values(HEARD))];

interface Bolts { struck: number; boltNear: number }
export class SoundLinks {
  private wait = 0; private bolts = 0; private readonly best = new Float32Array(KINDS.length); private readonly side = new Float32Array(KINDS.length);
  /** Call every frame of a run. sky: the day and night module, for lightning. */
  tick(game: Game, sky: Bolts | undefined, dt: number) {
    if (sky && sky.struck !== this.bolts) { if (sky.struck > this.bolts) audio.thunder(sky.boltNear); this.bolts = sky.struck; }
    if ((this.wait -= dt) > 0) return; this.wait = 0.12;
    const shore = (game.modules.find((m) => m.name === 'land')?.m as { sounds?: ShoreSounds } | undefined)?.sounds; if (!shore) return;
    const p = game.view.rider.pos, h = game.view.rider.heading, c = Math.cos(h), s = Math.sin(h); this.best.fill(1e9);
    for (let i = 0; i < ShoreSounds.SIZE; i++) {
      const k = shore.kind[i]; if (k === null) continue; const dx = shore.x[i] - p.x, dz = shore.z[i] - p.z, d = Math.hypot(dx, dz), n = KINDS.indexOf(k);
      if (d < this.best[n]) { this.best[n] = d; this.side[n] = Math.max(-1, Math.min(1, (dx * c - dz * s) / Math.max(8, d))); }
    }
    for (let n = 0; n < KINDS.length; n++) if (this.best[n] < 1e8) audio.near(KINDS[n], this.best[n], this.side[n]);
  }
  /** After a map is loaded. */
  attach(game: Game) { const e = game.modules.find((m) => m.name === 'events')?.m as { onStart?: (e: { id: string }) => void } | undefined; if (e) e.onStart = (x) => audio.cue('event:' + x.id); }
}
