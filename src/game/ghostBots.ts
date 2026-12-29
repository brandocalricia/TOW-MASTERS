// Only for tests and pictures: other riders without a network. Each has a simulation of its own on the same river, steered by the autopilot.
// The game never loads this file; tests/browser/ghosts.ts does.
import * as THREE from 'three/webgpu';
import { Sim } from '../sim/rider.ts';
import { Bot } from '../sim/bot.ts';
import { MAPS } from '../data/maps.ts';
import { boat, ride, type BoatId, type RideId } from '../data/gear.ts';
import type { Ghost, View } from '../render/types.ts';
import { newGhost, pose, type Game } from './game.ts';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), HZ = 120, COLOURS = [0x3d7dff, 0xffe14a, 0xff6a3d, 0x9dffe0];
export interface BotSetup { ride?: string; boat?: string; look?: unknown; name?: string; /** metres their boat is ahead of the own one; the whole ride is moved there */ ahead?: number; /** same, across */ aside?: number; mate?: boolean; skill?: { [k: string]: number } }
export class GhostBots {
  readonly ghosts: Ghost[]; readonly sims: Sim[]; readonly bots: (Bot | null)[]; readonly setup: BotSetup[]; private acc = 0; private readonly game: Game; /** false: they stand still in time */ running = true;
  constructor(game: Game, list: BotSetup[], skill: ConstructorParameters<typeof Bot>[0]) {
    this.setup = list; this.game = game; const o = game.opts;
    this.sims = list.map((b) => { const r = ride((b.ride ?? 'proboard') as RideId); return new Sim({ ...o, map: MAPS[o.map], ride: r.stats, cls: r.cls, boat: boat((b.boat ?? 'wakeboat') as BoatId).base, respawnAfter: 3, freeRide: true } as ConstructorParameters<typeof Sim>[0]); });
    this.bots = list.map((_, i) => new Bot(skill, o.seed + 17 * (i + 1))); this.ghosts = list.map((b, i) => newGhost({ slot: i + 1, name: b.name ?? ['Mara', 'Ozzy', 'Longest_Name_Here'][i % 3], colour: COLOURS[(i + 1) & 3], mate: !!b.mate, ride: b.ride ?? 'proboard', boatId: b.boat ?? 'wakeboat', look: b.look ?? null }));
  }
  /** Rides on by dt seconds and writes down where everybody is, the way Game does it for an online ride. */
  step(dt: number) {
    if (this.running) this.acc += Math.min(dt, 0.1); while (this.acc >= 1 / HZ) { this.acc -= 1 / HZ; this.sims.forEach((s, i) => { const b = this.bots[i]; if (b) s.step(b.step(s)); s.events.length = 0; s.fresh.length = 0; }); }
    this.sims.forEach((s, i) => {
      const g = this.ghosts[i], r = g.rider, p = s.path, dd = this.game.view.boat.d + (this.setup[i].ahead ?? 0) - s.bd, du = this.setup[i].aside ?? 0, d = s.d + dd, bd = s.bd + dd, hr = -Math.atan(p.slope(d)), hb = -Math.atan(p.slope(bd)); g.shown = !(s.mode === 'fall' && s.fallT > 2.5); g.speed = s.speed;
      g.boat.yaw = hb; g.boat.pos.set(p.centre(bd) + du, s.by, -bd); g.boat.quat.setFromAxisAngle(Y, hb).multiply(q.setFromAxisAngle(X, s.bpitch)).multiply(q.setFromAxisAngle(Z, s.broll)); g.boat.tow.set(0, 2.4, 0.4).applyQuaternion(g.boat.quat).add(g.boat.pos);
      r.d = d; r.u = s.u; r.heading = hr; r.fallWhy = s.mode === 'fall' ? 'solid' : null; r.ttl = s.mode === 'air' ? s.timeToLand() : 0; r.sig = s.sig?.id ?? null; r.sigLen = s.sig?.time ?? 0; r.pass = s.passAnim; const A = r as unknown as Record<string, unknown>, S = s as unknown as Record<string, unknown>; for (const k of SAME) A[k] = S[k];
      pose(r as View['rider'], s, s.t, p.centre(d) + s.u + du, s.y, d, hr);
    });
  }
}
const SAME = ['vu', 'vy', 'mode', 'edge', 'tension', 'crouch', 'load', 'yaw', 'flip', 'airT', 'landImpact', 'wobble', 'wobbleDir', 'grab', 'grabT', 'surface', 'sigT', 'railB', 'switched', 'foilH', 'waterY', 'fallT', 'power', 'shield'] as const;
