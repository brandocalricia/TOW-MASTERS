// The rider, rope and boat. Pure maths at a fixed 120 Hz: no three.js, no DOM, no Math.random.
import { clamp, damp, smoothstep, mulberry32, type Rng } from '../core/rng.ts';
import { tune, type BoatStats, type RideStats, type Tuning } from '../data/stats.ts';
import type { MapDef } from '../data/maps.ts';
import { GRABS, SIGNATURES, type GrabId, type Signature, type SurfaceId } from '../data/tricks.ts';
import { makeWaves, sampleWaves, type Wave, type WaveSample } from './waves.ts';
import { laneFactor, swellLane, wakeHeight, wakeWall } from './wake.ts';
import { Path } from './path.ts';
import { SOLID_SHAPE, World, breaks, type Feature, type PowerId, intensity } from './world.ts';
import { Monster } from './monster.ts';
import { FLOATS, SQUARE, driftYaw, probe, sizeSolid, solidYaw, touch } from './solid.ts';

export const DT = 1 / 120;
const PI = Math.PI, DEG = PI / 180;
const GAP: WaveSample = { y: 0, sx: 0, sd: 0, side: 0 };
/** How early a trick key may come. */
const EARLY = 0.25;
/** How long after the signature key its direction may still arrive. */
const LATE = 0.25;
export const ROPE = 18;
export const STERN = 3.2;
const G = 10.6;
export const U_MAX = 14.2;

/** Half the width of a ride and its rider, a little inside what is drawn. */
export const BODY: Record<RideClass, number> = { ski: 0.3, board: 0.3, knee: 0.3, skate: 0.3, foot: 0.25, foil: 0.3, hover: 0.35, heavy: 0.6, shark: 0.45 };
/** What hangs under the feet: the mast of a foil. */
export const MAST: Partial<Record<RideClass, number>> = { foil: 0.6 };
/** Push against a solid, in metres a second, that still only knocks: heavier rides take more. */
const KNOCK: Partial<Record<RideClass, number>> = { heavy: 4.6, shark: 4 };
export type RideClass = 'ski' | 'board' | 'knee' | 'skate' | 'foot' | 'foil' | 'hover' | 'heavy' | 'shark';
export interface Input {
  left: boolean; right: boolean; fwd: boolean; back: boolean; jump: boolean;
  gUp: boolean; gDown: boolean; gLeft: boolean; gRight: boolean; alt: boolean; sig: boolean;
}
export const noInput = (): Input => ({ left: false, right: false, fwd: false, back: false, jump: false, gUp: false, gDown: false, gLeft: false, gRight: false, alt: false, sig: false });

export type Grade = 'perfect' | 'clean' | 'sketchy';
export interface AirTrick {
  spin: number; flip: number; grabs: { id: GrabId; t: number }[]; passes: number; sig: Signature | null;
  /** sketchy only because a grab key was still down */ held?: boolean;
  air: number; height: number; switched: boolean; grade: Grade; wakeToWake: boolean; fromRail: boolean; fromRamp: boolean; spot: string; dist: number;
}
export type SimEvent =
  | { t: 'pop'; v: number; perfect: boolean } | { t: 'takeoff'; v: number } | { t: 'land'; trick: AirTrick }
  | { t: 'surface'; id: SurfaceId; time: number; spot: string } | { t: 'railon'; spot: string } | { t: 'railoff'; time: number; fell: boolean; spot: string }
  | { t: 'nosig'; flow: number } | { t: 'grab'; id: GrabId } | { t: 'pass' } | { t: 'sig'; id: string } | { t: 'coin'; n: number } | { t: 'power'; id: PowerId }
  | { t: 'item'; variant: number } | { t: 'secret'; area: string } | { t: 'show'; id: string } | { t: 'near'; skin: string; gap: number }
  | { t: 'bump'; skin: string; v: number; side: number }
  | { t: 'shield' } | { t: 'fall'; why: FallWhy; skin: string } | { t: 'respawn' } | { t: 'switch' } | { t: 'saved' } | { t: 'smash'; skin: string }
  | { t: 'monster'; phase: 'tease' | 'chase' | 'end'; survived?: boolean };
/** The highest edge a ride slips up onto, metres. */
const STEP = 0.25;
/** How far each kind of ramp sticks out past its deck: beams, rubble, ice. A breaking wave falls away softly instead. */
const WAVE_SIDE = 2.4, SKIRT: Record<string, number> = { rockramp: 0.75, ice: 0.35, stairs: 0.5, wave: WAVE_SIDE };
/** Half the width of a rail as drawn, every 0.2 m below its top down to 1.4 m: a barge's deck, a roof's slope, floats, legs (measured from the models, tests/collision.test.ts). */
export const RAIL_SIDE: Record<string, readonly number[]> = {
  lograil: [0.28, 0.41, 0.44, 0.45, 0.52, 0.52, 0.5, 0.45], pontoon: [0.28, 0.28, 0.28, 0.28, 0.28, 0.32, 0.32, 0.32], archrail: [0.28, 0.33, 0.37, 0.42, 0.47, 0.49, 0.51, 0.52], barge: [0.28, 0.28, 0.28, 0.6, 1.03, 1.03, 1.03, 1.03],
  cable: [0.28, 0.35, 0.4, 0.4, 0.3, 0.28, 0.28, 0.28], icerail: [0.28, 0.37, 0.43, 0.5, 0.54, 0.58, 0.59, 0.6], roof: [0.28, 0.45, 0.8, 1.1, 1.4, 1.66, 1.72, 1.72], mast: [0.28, 0.3, 0.36, 0.42, 0.44, 0.54, 0.68, 0.84], monster: [0.28, 0.8, 1.2, 1.38, 1.48, 1.52, 1.52, 1.52],
};
/** Half the width of a rail this far below its top. */
export const railHalf = (skin: string, below: number) => { const t = RAIL_SIDE[skin]; if (!t) return 0.28; const k = clamp(below / 0.2, 0, t.length - 1.001), i = Math.floor(k); return t[i] + (t[i + 1] - t[i]) * (k - i); };
/** The same for a hop beside it: the shoulder of a roof or a barge does not stop feet on their way up onto the rail. */
const hopHalf = (skin: string, below: number) => Math.min(railHalf(skin, below), 0.28 + (HOP[skin] ?? 0) * clamp(below / 0.9, 0, 1)), HOP: Record<string, number> = { barge: 0.57, roof: 0.92, icerail: 0.17, archrail: 0.12 };
/** Things a hoverboard glides over. */
const lowThing = (f: Feature) => (SOLID_SHAPE[f.skin as keyof typeof SOLID_SHAPE]?.h ?? 9) <= 0.5;
/** Soft ceiling on take-off speed: huge, never silly. */
const softCap = (v: number) => (v > 9 ? 9 + (v - 9) * 0.32 : v);
export type FallWhy = 'landing' | 'solid' | 'wobble' | 'signature' | 'rail';

export interface SimOptions {
  map: MapDef; seed: number; ride: RideStats; boat: BoatStats; cls: RideClass;
  freeRide?: boolean; hazards?: boolean; weather?: string; landHelp?: number; safeUntil?: number; speedScale?: number;
  /** Seconds a fall costs where the ride goes on after it. */ respawnAfter?: number;
  /** Riding with others: everyone's clock runs the same, so there is no slow motion to pick up. */ together?: boolean;
}

export class Sim {
  readonly map: MapDef; readonly path: Path; readonly world: World; readonly waves: Wave[]; readonly tun: Tuning;
  readonly cls: RideClass; readonly free: boolean; readonly rng: Rng; readonly landHelp: number; readonly respawnAfter: number;
  events: SimEvent[] = [];
  fresh: Feature[] = [];
  t = 0;
  // boat
  bd = 0; by = 0; bvy = 0; speed: number; bpitch = 0; broll = 0;
  // rider: u = sideways from the boat's line, r = distance behind the stern
  u = 0; vu = 0; y = 0; vy = 0; r = ROPE + 1; d = 0; x = 0;
  mode: 'water' | 'air' | 'rail' | 'fall' = 'water';
  edge = 0; tension = 0; load = 0; loading = false;
  yaw = 0; yawV = 0; flip = 0; flipV = 0; switched = false;
  airT = 0; airY0 = 0; airU0 = 0; airD0 = 0; airTop = 0; airRail = false; airRamp = false; airSpot = ''; /** he slipped off a rail: the turn on the way down is no trick */ airSlid = false;
  grab: GrabId | null = null; grabT = 0; grabs: { id: GrabId; t: number }[] = []; passes = 0; passCool = 0; passAnim = 0;
  sig: Signature | null = null; sigT = 0;
  surface: SurfaceId | null = null; surfaceT = 0; surfaceSpot = '';
  wobble = 0; wobbleDir = 1; wobbleT = 0;
  rail: Feature | null = null; railB = 0; railBV = 0; railT = 0;
  flow = 0; power: PowerId | null = null; powerT = 0; shield = false; invuln = 0; slow = 0;
  foilH = 0.45; fallT = 0; fallV = { x: 0, y: 0, d: 0 }; crouch = 0; landImpact = 0;
  latePop = 0; popBuf = 0; spunAt = 0; launchRaw = 0; popTiming = 0; wasJump = false; wasAlt = false; wasSig = false; prevSurf = 0; surfV = 0; lastAirSince = 9; swellAmt = 1; chopAmt = 1;
  distance = 0; topSpeed = 0; stretch = 0; waterY = 0; brakeT = 0; signatureOK = true; eventsOn = true; shipLift = 0;
  private ws: WaveSample = { y: 0, sx: 0, sd: 0, side: 0 };
  private ls: WaveSample = { y: 0, sx: 0, sd: 0, side: 0 };
  private predicted = 1;
  /** The sea monster, once summoned. */
  monster: Monster | null = null;
  summon(seed = this.world.seed + Math.floor(this.bd), at = 0, size = 0.5) { if (!this.monster || this.monster.phase === 'done') this.monster = new Monster(seed, at, size); }

  constructor(o: SimOptions) {
    this.map = o.map; this.cls = o.cls; this.free = !!o.freeRide; this.landHelp = o.landHelp ?? 1; this.respawnAfter = o.respawnAfter ?? 1.7;
    this.tun = tune(o.ride, o.boat);
    this.path = new Path(o.seed, o.map.path.amp, o.map.path.len);
    this.waves = makeWaves(o.map.sea, o.seed);
    this.world = new World(o.map, o.seed, o.hazards ?? true, o.safeUntil ?? 150, !!o.together, !!o.together && !o.freeRide);
    this.rng = mulberry32(o.seed ^ 0x77);
    this.speed = this.tun.vStart;
    if (o.weather === 'swell' || o.weather === 'squall') { this.swellAmt = 1.25; this.chopAmt = 1.15; }
    if (o.weather === 'eye') { this.swellAmt = 0.7; this.chopAmt = 0.5; }
    this.fresh = this.world.ensure(0);
    this.place();
    this.y = this.waterY = this.surfaceAt(this.u, this.r, this.d);
    this.by = this.surfaceBoat();
  }

  get foil() { return this.cls === 'foil' || this.cls === 'hover'; }
  get airborne() { return this.mode === 'air'; }
  heading(d: number) { return Math.atan(this.path.slope(d)); }

  /** Water height with the wake and calm lane, matching the GPU. */
  waterAt(u: number, r: number, d: number): number {
    const x = this.path.centre(d) + u;
    const lane = laneFactor(u, r) * this.tun.laneSmooth;
    sampleWaves(this.waves, x, d, this.t, this.swellAt(u, r), this.chopAmt * (1 - lane), this.ws);
    return this.ws.y + wakeHeight(u, r, this.wakeH());
  }
  /** How high the swell stands here, 1 = open sea on a normal day: a good hull flattens it behind the boat. */
  private swellAt(u: number, r: number) { return this.swellAmt * (1 - swellLane(u, r) * this.tun.laneSwell); }
  /** Another rider's water was calmed by their own hull. This is how far to move them up or down so they stand on the sea of this ride. */
  seaGap(u: number, d: number, theirBd: number, theirSwell: number): number {
    const mine = this.swellAt(u, this.bd - STERN - d), theirs = this.swellAmt * (1 - swellLane(u, theirBd - STERN - d) * theirSwell); if (Math.abs(mine - theirs) < 1e-3) return 0;
    const x = this.path.centre(d) + u, y = sampleWaves(this.waves, x, d, this.t, mine, 0, GAP).y; return y - sampleWaves(this.waves, x, d, this.t, theirs, 0, GAP).y;
  }
  wakeH() { return this.tun.wakeH * (0.86 + 0.14 * smoothstep(9, 18, this.speed)); }
  /** The ramp the rider is on or above, and the one whose side he is against. */
  over: Feature | null = null; private beside: Feature | null = null;
  /** Water plus any ramp under this point. A ramp only carries what comes over its foot, a low edge or from above; everything else meets its side. */
  private surfaceAt(u: number, r: number, d: number): number {
    const w = this.waterAt(u, r, d);
    this.waterY = w; this.sideSlope = this.ws.side; this.beside = null;
    const f = this.rampUnder(u, d);
    if (!f) { this.over = null; return w; }
    const top = this.rampTop(f, d), side = Math.abs(u - f.u) - f.w / 2;
    if (f.skin === 'wave') { this.over = f; return side <= 0 ? Math.max(w, top) : Math.max(w, w + (top - w) * (0.5 + 0.5 * Math.cos(Math.min(1, side / WAVE_SIDE) * PI))); }
    if (this.over !== f && top > w + STEP && this.y - this.under() < top - STEP) { this.beside = f; return w; }
    if (side > 0.12) { this.over = null; return w; }
    this.over = f; return Math.max(w, top);
  }
  /** How steep the swell under the rider is, sideways. */
  private sideSlope = 0;
  /** What hangs below the board right now. */
  private under() { return this.cls === 'foil' ? 0.6 : this.cls === 'hover' ? 0.3 : 0; }
  /** Where the sea is big, ramps and rails float: they rise and tip with the swell under their centre. Slope is left in liftSlope. */
  liftSlope = 0;
  liftOf(f: Feature, d: number): number {
    if (this.map.sea.swell < 0.6) { this.liftSlope = 0; return 0; }
    sampleWaves(this.waves, this.path.centre(f.d) + f.u, f.d, this.t, this.swellAt(f.u, this.bd - STERN - f.d), 0, this.ls);
    this.liftSlope = this.ls.sd; return this.ls.y + this.ls.sd * (d - f.d);
  }
  rampTop(f: Feature, d: number) { const t = clamp((d - (f.d - f.len / 2)) / f.len, 0, 1); return f.h * (0.35 * t + 0.65 * t * t) + this.liftOf(f, d); }
  /** Ramps, rails and solids around the rider, picked out once a step. */
  private hard: Feature[] = []; private hardN = 0;
  private gather() {
    this.hardN = 0; const d = this.d;
    for (const f of this.world.features) { if (f.d > d + 32) break; if (f.d > d - 20 && (f.kind === 'ramp' || f.kind === 'rail' || f.kind === 'solid')) this.hard[this.hardN++] = f; }
  }
  private rampUnder(u: number, d: number): Feature | null {
    for (let i = 0; i < this.hardN; i++) {
      const f = this.hard[i];
      if (f.kind === 'ramp' && Math.abs(u - f.u) < f.w / 2 + (SKIRT[f.skin] ?? 0.2) && d > f.d - f.len / 2 && d < f.d + f.len / 2) return f;
    }
    return null;
  }
  private surfaceBoat() { sampleWaves(this.waves, this.path.centre(this.bd), this.bd, this.t, this.swellAmt * 0.85, 0.35, this.ws); return this.ws.y; }

  /** Taut rope: the rider sits on an arc behind the boat. */
  private place() {
    const dy = Math.max(0, this.y - this.by - 1.5);
    const reach = Math.sqrt(Math.max(4, (ROPE + this.stretch) ** 2 - this.u * this.u * 0.82 - dy * dy * 0.7));
    this.r = reach; this.d = this.bd - STERN - reach;
    this.x = this.path.centre(this.d) + this.u;
  }
  private emit(e: SimEvent) { if (this.eventsOn) this.events.push(e); }

  step(inp: Input): void {
    const dt = DT;
    this.t += dt;
    this.stepBoat(dt);
    this.crouch = damp(this.crouch, this.loading ? 1 : 0, 14, dt);
    this.landImpact = damp(this.landImpact, 0, 5, dt);
    this.passCool = Math.max(0, this.passCool - dt); this.passAnim = Math.max(0, this.passAnim - dt * 2.4);
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.power) { this.powerT -= dt; if (this.powerT <= 0) this.power = null; }
    this.lastAirSince += dt;
    this.gather(); this.presses(inp, dt);
    if (this.mode === 'water') this.stepWater(inp, dt);
    else if (this.mode === 'air') this.stepAir(inp, dt);
    else if (this.mode === 'rail') this.stepRail(inp, dt);
    else this.stepFall(dt);
    if (this.mode !== 'fall') { this.place(); this.collide(); }
    this.steerWas = (inp.right ? 1 : 0) - (inp.left ? 1 : 0); this.wasJump = inp.jump; this.wasAlt = inp.alt; this.wasSig = inp.sig;
    const f = this.world.ensure(this.bd); for (const x of f) this.fresh.push(x);
    if (this.monster) this.monster.step(this);
  }

  private stepBoat(dt: number) {
    const ramp = smoothstep(0, 2600, this.bd);
    const target = this.mode === 'fall' && this.fallT > 0.3 ? 2.5 : this.tun.vStart + (this.tun.vTop - this.tun.vStart) * (0.75 * ramp + 0.25 * clamp(intensity(this.bd), 0, 1) * smoothstep(100, 900, this.bd));
    this.speed = damp(this.speed, target, this.mode === 'fall' ? 1.6 : 0.6, dt);
    this.topSpeed = Math.max(this.topSpeed, this.speed);
    this.bd += this.speed * dt * Math.cos(this.heading(this.bd));
    if (this.mode !== 'fall') this.distance = this.bd;
    const h = this.surfaceBoat();
    this.bvy = damp(this.bvy, (h - this.by) * 7, 9, dt);
    this.by += this.bvy * dt;
    this.bpitch = damp(this.bpitch, clamp(this.ws.sd, -0.3, 0.3) * this.tun.boatSway + 0.05, 4, dt);
    this.broll = damp(this.broll, clamp(-this.ws.sx, -0.3, 0.3) * this.tun.boatSway - this.path.slope(this.bd) * 0.5, 4, dt);
  }

  private stepWater(inp: Input, dt: number) {
    const T = this.tun, heavy = this.cls === 'heavy' ? 0.72 : 1;
    const steer = this.t - this.knockT < 0.12 ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0); // a knock costs an instant of control
    // Edge: jumps a third of the way on the very first step so the response is visible on the next frame.
    if (steer !== 0 && Math.sign(this.edge) !== steer) this.edge = steer * 0.3;
    this.edge = damp(this.edge, steer * (this.surface ? 0.35 : 1), steer ? 10 : 7, dt);
    const out = this.edge * Math.sign(this.u || this.edge) > 0;
    const lim = out ? 1 - (Math.abs(this.u) / U_MAX) ** 4 : 1 + 0.42 * this.tension;
    const lean = inp.fwd ? 1.12 : inp.back ? 0.5 : 1;
    const target = this.edge * T.cutMax * clamp(lim, -0.4, 1.5) * lean * heavy * (0.8 + 0.2 * clamp(this.speed / 14, 0, 1.3));
    const rate = T.cutRate * (this.cls === 'heavy' ? 0.6 : this.foil ? 0.8 : 1) * (steer ? 1 : 0.62);
    this.vu = damp(this.vu, steer ? target : -this.u * 0.2, rate, dt);
    if (!this.over) this.vu -= this.sideSlope * G * T.drift * dt; // down the side of a swell; nothing on calm water
    if (Math.abs(this.u) > U_MAX) this.vu -= Math.sign(this.u) * (Math.abs(this.u) - U_MAX) * 60 * dt;
    // Tension builds while cutting away from the boat and stays for a moment on the way back in.
    const cutting = Math.abs(this.edge) * clamp(Math.abs(this.vu) / T.cutMax, 0, 1);
    this.tension = clamp(this.tension + (out && cutting > 0.3 ? cutting * 1.15 : steer ? -0.16 : -0.75) * dt * (inp.fwd ? 1.3 : 1), 0, 1);
    this.stretch = damp(this.stretch, this.tension * 0.45 * cutting - (inp.back ? 0.5 : 0), 6, dt);
    if (this.bounce) { const by = this.bounce - this.vu; if (Math.abs(by) <= 0.9) { this.vu = this.bounce; this.bounce = 0; } else this.vu += Math.sign(by) * 0.9; }
    this.u += this.vu * dt;
    this.place();

    // Surface tricks
    const s: SurfaceId | null = inp.gUp ? 'nosepress' : inp.gDown ? 'tailpress' : inp.gLeft ? 'butterL' : inp.gRight ? 'butterR' : null;
    if (s !== this.surface) this.endSurface(s);
    if (this.surface) this.surfaceT += dt;
    const yawT = this.surface === 'butterL' ? -1.25 : this.surface === 'butterR' ? 1.25 : 0;
    this.yaw = damp(this.yaw, yawT, 9, dt); this.yawV = 0; this.flip = damp(this.flip, 0, 12, dt);
    if (inp.alt && !this.wasAlt && !this.loading && this.popBuf <= 0) { this.switched = !this.switched; this.emit({ t: 'switch' }); }

    if (this.railOnWater()) return;

    // Height
    const was = this.over, feet = this.y - (this.foil ? this.rampLift : 0);
    let surf = this.surfaceAt(this.u, this.r, this.d);
    if (this.beside) { if (this.hitSide(this.beside, this.beside.w / 2 + (SKIRT[this.beside.skin] ?? 0.2))) return; surf = this.surfaceAt(this.u, this.r, this.d); }
    // over the side of a ramp, or past its end within a single step: a fall, never a snap to the water
    if (was && this.over !== was && feet > surf + 0.25) { this.y = Math.max(this.y, surf + 0.01); this.launch(Math.max(this.surfV, 0), 0, true, was.spot, true); return; }
    if (this.over && !was) this.prevSurf = Math.max(this.prevSurf, surf - this.speed * dt * 0.4); // slipping up a low edge is no jump
    const v = (surf - this.prevSurf) / dt; this.prevSurf = surf;
    const prevV = this.surfV;
    this.surfV = damp(this.surfV, clamp(v, -14, 14), 45, dt);
    if (this.foil) {
      this.foilH = clamp(this.foilH + ((inp.fwd ? -1 : 0) + (inp.back ? 1 : 0)) * dt * 1.4 + (0.45 - this.foilH) * dt * (inp.fwd || inp.back ? 0 : 0.8), 0.05, 1);
      let lift = this.cls === 'hover' ? 0.35 + this.foilH * 0.4 : 0.25 + this.foilH * 0.75;
      if (this.cls === 'hover') for (let i = 0; i < this.hardN; i++) { const f = this.hard[i]; if (f.kind !== 'solid' || !lowThing(f)) continue; const dd = this.d - f.d, half = f.len / 2; if (dd > -half - this.speed * 0.4 && dd < half + 0.3 && Math.abs(this.u + this.vu * 0.2 - World.offsetAt(f, this.bd)) < f.r + 0.6) lift = Math.max(lift, f.h + 0.15); }
      const on = this.over && surf > this.waterY + 0.02;
      // the mast stands on a ramp: rise to its length just before the foot, then follow the deck exactly
      const foot = !on && this.rampUnder(this.u, this.d + this.speed * 0.35); if ((on || foot) && this.cls === 'foil') lift = Math.max(lift, 0.75);
      if (on) { if (!was) this.rampLift = Math.max(0.05, this.y - surf); this.rampLift = damp(this.rampLift, lift, 9, dt); this.y = surf + this.rampLift; }
      else { this.y = damp(this.y, surf + lift, 7, dt); this.rampLift = this.y - surf; } // glides over the chop
    } else { const edge = this.over && !was ? surf - this.y : 0; if (edge > 0.03) this.edgeUp = edge; this.edgeUp = damp(this.edgeUp, 0, 22, dt); this.y = surf - (this.edgeUp > 0.01 ? this.edgeUp : 0); }
    this.vy = this.surfV;

    // Wobble: steer against it to save it. It grows slowly and any correct input wins.
    if (this.wobble > 0) {
      this.wobbleT += dt;
      const fix = steer === -this.wobbleDir;
      this.wobble += (fix ? -1.9 : steer === this.wobbleDir ? (this.t - this.knockT < 0.3 ? 0 /* the key that steered him into it is still down */ : 1.1) : 0.42) * dt;
      if (this.wobble <= 0) { this.wobble = 0; this.emit({ t: 'saved' }); }
      else if (this.wobble >= 1 && this.shield && this.wobbleBy) { this.wobble = 0; this.shield = false; this.invuln = 1.5; this.emit({ t: 'shield' }); } // a knock that would have thrown him is a hit too
      else if (this.wobble >= 1) { this.fall('wobble', this.wobbleBy); return; }
    }

    // Pop. Release fires it; a release a little early waits for the top of the wake, a little late still counts.
    if (inp.jump) { this.loading = true; this.load = clamp(this.load + dt / 0.32, 0, 1); }
    if (!inp.jump && this.wasJump && this.loading) { this.popBuf = 0.13; this.loading = false; }
    const rp = this.rampUnder(this.u, this.d);
    if (this.popBuf > 0) {
      this.popBuf -= dt;
      const rising = this.surfV > 0.9 && this.surfV >= prevV - 0.02;
      if (!rising || this.popBuf <= 0) { const sweet = this.surfV > 1.4 && this.popBuf > 0.055; this.popTiming = sweet ? 1 : 0; this.launch(Math.max(this.surfV, 0), this.popPower() * (sweet ? 1.14 : 1), !!rp, rp?.spot ?? ''); return; }
    } else if (!inp.jump) this.load = 0;
    // Riding off the end of a ramp, or fast over the wake crest, throws you even with no pop.
    const nextRamp = this.rampUnder(this.u, this.d + this.speed * dt * 1.5);
    if (rp && !nextRamp && this.d > rp.d) { this.launch(Math.max(this.surfV, this.speed * rp.h / rp.len * 0.95), 0, true, rp.spot); return; }
    // Knees soak up the wake unless the rider is loading a jump, so crossing it is a choice, never an accident.
    if (prevV > 1.9 && this.surfV < prevV - 0.12 && !rp && this.loading && this.load > 0.3) this.launch(prevV, 0, false, '');
  }

  /** The board hangs this far over the deck (foils), or still has this far to rise after a low edge. */
  rampLift = 0; private edgeUp = 0;
  /** Against the side of a ramp or rail: pushed off with a stumble, or down when the hit is hard. True when it ended the ride. */
  private hitSide(f: Feature, half: number, side = Math.sign(this.u - f.u) || 1): boolean {
    const vn = -this.vu * side, out = f.u + side * (half + 0.01);
    if (f.kind === 'ramp' && vn > 6 + (KNOCK[this.cls] ?? 3.2) && this.invuln <= 0) { // a rail is low and gives: it trips, a ramp is a building
      if (this.shield) { this.shield = false; this.invuln = 1.5; this.emit({ t: 'shield' }); }
      else { this.hitU = side; this.hitD = 0; this.fall('solid', f.skin); return true; }
    }
    this.u += clamp(out - this.u, -0.08, 0.08); if (Math.abs(this.u - out) < 0.02) this.u = out;
    if (vn > 0 && !this.bounce) this.bounce = side * (0.6 + 0.35 * vn);
    this.knock(f.skin, vn, side); return false;
  }
  /** Sideways speed he is being pushed to: reached within a few hundredths of a second, so body and picture do not snap round. 0 = none. */
  private bounce = 0;
  /** The rail just ahead, below or beside, or null. */
  private railAt(ahead: number, wide: number): Feature | null {
    for (let i = 0; i < this.hardN; i++) {
      const f = this.hard[i];
      if (f.kind === 'rail' && f !== this.railSkip && Math.abs(this.u - f.u) < wide && this.d > f.d - f.len / 2 - ahead && this.d < f.d + f.len / 2) return f;
    }
    return null;
  }
  /** The side of a rail the rider was last clear of it on. Whatever happens at the rail, he ends on that side. */
  private railFrom = 0; private railFromId = 0;
  private fromSide(f: Feature, du: number, half: number): number { if (Math.abs(du) >= half || this.railFromId !== f.id) { this.railFromId = f.id; this.railFrom = Math.sign(du || this.vu) || 1; } return this.railFrom; }
  /** The rail he just fell off; it does not catch him again on the way down. */
  private railSkip: Feature | null = null;
  /** On the water a rail is a wall: its side turns the rider away, its front end trips him or, met squarely at speed, stops him. True when it ended the ride. */
  private railOnWater(): boolean {
    const f = this.railAt(this.speed * 0.3, 2.6); if (!f) return false;
    const low = f.h - this.under(), half = railHalf(f.skin, low) + BODY[this.cls] + 0.05, from = this.fromSide(f, this.u - f.u, half); if (f.d - f.len / 2 - this.d > this.speed * 0.12 * Math.min(2.5, (hopHalf(f.skin, low) + BODY[this.cls] * 0.6) / 0.46)) return false;
    if (f.h + this.liftOf(f, this.d) < this.y - this.under() + STEP) return false; // a big swell lifts him over
    const du = this.u - f.u, ahead = f.d - f.len / 2 - this.d;
    if (ahead <= 0) return du * from >= half ? false : this.endOn === f.id && this.invuln <= 0 && !this.shield ? ((this.hitU = from * 0.4), (this.hitD = -0.92), (this.vu *= Math.sign(this.vu) === from ? 1 : -0.3), this.fall('solid', f.skin), true) : this.hitSide(f, half, from);
    const t = Math.max(ahead / this.speed, DT * 2), at = du + this.vu * t; if (Math.abs(at) >= half) return false; // crosses in front of it
    if (this.speed > 17 && Math.abs(at) < 0.15 && this.invuln <= 0) { this.endOn = f.id; return false; }
    // always back to the side he came from
    this.endOn = -1; this.knock(f.skin, 1 + this.speed * 0.2 * (1 - Math.abs(at) / half), from);
    this.vu += from * Math.min(9, (half - at * from) / t + 0.3); return false;
  }
  private endOn = -1;
  /** In the air: a hop that is nearly high enough gets there, the way down is steered onto the middle, contact from above locks on, contact from the side does not. */
  private railInAir(): boolean {
    const f = this.railAt(this.speed * 0.45, 2.4); if (!f) return false;
    const g = this.gravity(), front = f.d - f.len / 2, back = f.d + f.len / 2, du = this.u - f.u, reach = 1.15 + railHalf(f.skin, f.h) - hopHalf(f.skin, f.h) + BODY[this.cls] * 0.4 + 0.05, top = f.h + this.liftOf(f, clamp(this.d, front, back)), feet = this.y - this.under(), ahead = front - this.d;
    if (Math.abs(du) < 1.15 && ahead > 0 && this.vy > 0 && feet < top) { const t = Math.max(ahead / this.speed, DT), need = (top + 0.06 - feet) / t + 0.5 * g * t; if (need > this.vy && need < this.vy + 3) this.vy = need; }
    if (feet >= top - STEP) {
      if (this.vy >= 2.2) return false;
      const T = (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * g * Math.max(0, feet - top)))) / g, at = this.d + T * this.speed;
      if (Math.abs(du) < reach && T < 0.45 && at > front - 0.3 && at < back - 0.15) this.u -= clamp(du * DT / Math.max(T, DT), -0.05, 0.05); // at most 6 m/s, so it reads as steering
      if (feet <= top + 0.06 && ahead < 0.3 && this.d < back - 0.15 && Math.abs(this.u - f.u) < 0.5) { this.mountRail(f); return true; }
      return false;
    }
    const half = (this.vy > 0 ? hopHalf : railHalf)(f.skin, top - feet) + BODY[this.cls] * 0.6, from = this.fromSide(f, du, half); return ahead <= 0 && Math.abs(du) < half && this.hitSide(f, half, from);
  }
  /** A glancing touch: balance suffers with the strength of it. */
  private knock(skin: string, v: number, side: number) {
    if (this.t - this.knockT < 0.4) { this.knockT = this.t; return; } this.knockT = this.t;
    if (this.mode === 'water') { this.wobbleBy = skin; if (this.wobble <= 0) this.wobbleT = 0; this.wobble = Math.max(this.wobble, Math.min(0.62, 0.2 + 0.06 * Math.max(0, v))); this.wobbleDir = -side; /* he tips onto what he touched, so steering away from it saves him */ }
    this.emit({ t: 'bump', skin, v, side: -side });
  }
  private knockT = -9; /** what started the wobble; '' = a rough landing */ private wobbleBy = '';

  /** Presses made a moment early wait here, so a trick key hit just before take-off is not lost. Seconds left. */
  private sigBuf = 0; private passBuf = 0;
  /** A steering key still down from the cut when the board left the water; let go soon, it was no spin. */
  private carried = 0; private steerWas = 0;
  /** The grab keys in the order they went down; the newest one counts. */
  private grabKeys: GrabId | null = null; private hadGrab = 0;
  private presses(inp: Input, dt: number) {
    this.sigBuf = inp.sig && !this.wasSig ? EARLY : Math.max(0, this.sigBuf - dt); this.passBuf = inp.alt && !this.wasAlt ? EARLY : Math.max(0, this.passBuf - dt);
    const now = (inp.gUp ? 1 : 0) | (inp.gDown ? 2 : 0) | (inp.gLeft ? 4 : 0) | (inp.gRight ? 8 : 0), fresh = now & ~this.hadGrab; this.hadGrab = now;
    if (this.sig && this.sigT <= this.sig.time) this.grabKeys = null; // an arrow that chose the signature trick is not a grab afterwards
    else if (fresh) this.grabKeys = fresh & 1 ? 'nose' : fresh & 2 ? 'tail' : fresh & 4 ? 'melon' : 'indy';
    else if (!now) this.grabKeys = null; else if (this.grabKeys && !(now & (this.grabKeys === 'nose' ? 1 : this.grabKeys === 'tail' ? 2 : this.grabKeys === 'melon' ? 4 : 8))) this.grabKeys = now & 1 ? 'nose' : now & 2 ? 'tail' : now & 4 ? 'melon' : 'indy';
  }
  /** The signature trick the held keys ask for. A steering key left over from the cut does not count until `late`. */
  private wanted(inp: Input, late: boolean): Signature {
    for (const q of SIGNATURES) if (q.key && q.key !== 'left' && q.key !== 'right' && inp[q.key as keyof Input]) return q;
    for (const q of SIGNATURES) if ((q.key === 'left' && inp.left && (late || this.carried >= 0)) || (q.key === 'right' && inp.right && (late || this.carried <= 0))) return q;
    return SIGNATURES[0];
  }

  private popPower() { return this.tun.popV * (0.55 + 0.45 * Math.max(this.load, 0.25)) * (1 + 0.35 * this.tension) * (this.cls === 'heavy' ? 0.92 : 1); }

  private launch(surfV: number, pop: number, ramp: boolean, spot: string, drop = false) {
    this.endSurface(null);
    const raw = surfV * this.tun.launchGain + pop + (this.foil ? this.foilH * 1.6 : 0);
    const v = softCap(raw); this.edgeUp = 0;
    this.launchRaw = raw;
    if (v < 1.2 && !drop) { this.popBuf = 0; this.load = 0; return; }
    this.vy = v; this.mode = 'air'; this.airT = 0; this.airY0 = this.y; this.airTop = this.y; this.airU0 = this.u; this.airD0 = this.d;
    this.airRail = this.airSlid = false; this.airRamp = ramp; this.airSpot = spot;
    this.spinBack = false; this.carried = 0; this.latePop = pop > 0 ? 0 : 0.14; this.popBuf = 0;
    this.yaw = 0; this.yawV = 0; this.flip = 0; this.flipV = 0; this.grab = null; this.grabs = []; this.passes = 0; this.sig = null; this.sigT = 0;
    this.spunAt = 0;
    if (pop > 0) { this.emit({ t: 'pop', v, perfect: this.popTiming > 0 }); this.load = 0; this.loading = false; } else this.emit({ t: 'takeoff', v });
  }

  gravity() { return G * this.tun.glideG * this.tun.ropeG * (this.power === 'slowmo' ? 0.86 : 1); }

  /** Seconds until the water, ignoring waves. Used for landing help and the camera. */
  timeToLand(): number {
    const g = this.gravity(), h = Math.max(0, this.y - this.waterY);
    return (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * g * h))) / g;
  }

  private stepAir(inp: Input, dt: number) {
    this.airT += dt; this.stretch = damp(this.stretch, 0, 9, dt); // the rope gives its slack back over a third of a second
    this.vy -= this.gravity() * dt;
    if (this.latePop > 0) {
      this.latePop -= dt;
      if (this.wasJump && !inp.jump) { const sweet = this.airT < 0.075, p = this.popPower() * (sweet ? 1.14 : 1); this.vy += softCap(this.launchRaw + p) - softCap(this.launchRaw); this.launchRaw += p; this.latePop = 0; this.load = 0; this.loading = false; this.emit({ t: 'pop', v: this.vy, perfect: sweet && this.airTop > 0 }); }
      else if (inp.jump) { this.loading = true; this.load = clamp(this.load + dt / 0.32, 0, 1); }
    } else { this.loading = false; this.load = 0; }
    this.y += this.vy * dt;
    this.airTop = Math.max(this.airTop, this.y);
    this.vu = damp(this.vu, 0, 0.22, dt);
    if (Math.abs(this.u) > U_MAX - 1.5) this.vu -= Math.sign(this.u) * 14 * dt;
    if (this.bounce) { const by = this.bounce - this.vu; if (Math.abs(by) <= 0.9) { this.vu = this.bounce; this.bounce = 0; } else this.vu += Math.sign(by) * 0.9; }
    this.u += this.vu * dt;
    this.edge = damp(this.edge, 0, 4, dt);
    const ttl = this.timeToLand(); this.predicted = ttl;

    // Signature
    if (this.airT <= DT * 1.5) { this.carried = this.steerWas > 0 && inp.right ? 1 : this.steerWas < 0 && inp.left ? -1 : 0; if (inp.sig) this.sigBuf = EARLY; }
    else if ((this.carried > 0 && !inp.right) || (this.carried < 0 && !inp.left)) { if (this.airT < 0.2) this.spinBack = true; this.carried = 0; }
    else if (this.airT > 0.3) this.carried = 0; // still down by now: it is meant
    if (this.sigBuf > 0 && !this.sig && this.signatureOK) {
      this.sigBuf = 0;
      if (this.flow >= 1) { this.sig = this.wanted(inp, false); this.sigT = 0; this.flow = 0; this.emit({ t: 'sig', id: this.sig.id }); this.sigLift(); }
      else this.emit({ t: 'nosig', flow: this.flow });
    } else if (this.sig && this.sigT <= LATE) {
      // the direction may come a moment after the signature key; the trick has begun and only now shows which one it is
      const w = this.wanted(inp, this.sigT > LATE - DT); if (w.key && w !== this.sig && (!this.sig.key || ((this.sig.key === 'left' || this.sig.key === 'right') && w.key !== 'left' && w.key !== 'right'))) { this.sig = w; this.sigLift(); }
    }
    if (this.sig) this.sigT += dt;
    const free = !this.sig || this.sigT > this.sig.time;

    // Spin and flip: immediate, constant speed while held. On release the turn finishes itself to the nearest clean angle.
    this.rotate(free ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0, free ? (inp.fwd ? 1 : 0) - (inp.back ? 1 : 0) : 0, ttl, dt);

    const g: GrabId | null = free ? this.grabKeys : null;
    if (g !== this.grab) { this.grab = g; this.grabT = 0; if (g) { this.emit({ t: 'grab', id: g }); } }
    if (g) {
      this.grabT += dt;
      if (this.grabT > 0.1) { const e = this.grabs.find((q) => q.id === g); if (e) e.t += dt; else this.grabs.push({ id: g, t: 0.1 }); }
    }
    if (this.passBuf > 0 && this.passCool <= 0 && Math.abs(this.yawV) > 2) { this.passBuf = 0; this.passes++; this.passCool = 0.2; this.passAnim = 1; this.emit({ t: 'pass' }); }

    if (this.railInAir()) return;
    this.place();
    const from = this.prevSurf, had = this.over; let surf = this.surfaceAt(this.u, this.r, this.d);
    if (this.beside) { if (this.hitSide(this.beside, this.beside.w / 2 + (SKIRT[this.beside.skin] ?? 0.2))) return; this.place(); surf = this.surfaceAt(this.u, this.r, this.d); }
    if (this.over && had === this.over && this.y < surf) { const up = Math.min((surf - from) / dt, this.vy + 3) /* a deck that slides in under the feet is a step in height, not a speed */; if (this.vy < up && this.vy >= 1) { this.y = surf; this.vy = up; } } // still in touch with the deck while it rises
    this.prevSurf = surf; this.surfV = 0;
    const mast = this.over && this.foil ? this.under() : 0;
    if (this.y <= surf + mast && this.vy < 1) { if (mast) this.rampLift = Math.max(0.05, this.y - surf); this.land(surf); if (mast && (this.mode as string) === 'water') this.y = surf + this.rampLift; }
  }

  /** A signature trick always gets enough air to finish. */
  private sigLift() { const need = this.sig!.time + 0.3 - this.sigT; if (this.timeToLand() < need) this.vy = Math.max(this.vy, this.gravity() * need / 2 - Math.max(0, this.y - this.waterY) / need); }
  private spinBack = false;

  private rotate(sy: number, sf: number, ttl: number, dt: number) {
    const T = this.tun, help = this.landHelp;
    if (sy) this.spinBack = false;
    const auto = (angle: number, vel: number, step: number, rate: number) => {
      // Finish to the next multiple in the direction of travel, unless barely past the last one.
      const q = angle / step; let goal = Math.round(q) * step;
      const ahead = (vel >= 0 ? Math.ceil(q) : Math.floor(q)) * step;
      const togo = Math.abs(ahead - angle);
      if (Math.abs(vel) > 0.5 && togo < step * 0.72 && togo / rate < ttl + 0.05) goal = ahead;
      if (this.spinBack && step < 4) goal = 0; // a cut key let go right after take-off
      const err = goal - angle;
      const need = Math.abs(err) / Math.max(0.06, ttl * 0.8);
      const v = clamp(err * 11, -1, 1) * clamp(Math.max(rate * 0.8, need), 0, rate * (1 + 0.45 * help));
      return Math.abs(err) < 0.004 ? 0 : v;
    };
    if (Math.abs(this.yawV) > 1.5 || Math.abs(this.flipV) > 1.5) this.spunAt = this.airT;
    if (sy) this.yawV = damp(this.yawV, sy * T.spinRate, 26, dt); else this.yawV = damp(this.yawV, auto(this.yaw, this.yawV, PI, T.spinRate), 30, dt);
    if (sf) this.flipV = damp(this.flipV, sf * T.flipRate, 20, dt); else this.flipV = damp(this.flipV, auto(this.flip, this.flipV, PI * 2, T.flipRate), 30, dt);
    this.yaw += this.yawV * dt; this.flip += this.flipV * dt;
  }

  private land(surf: number) {
    const T = this.tun;
    const ny = Math.round(this.yaw / PI), nf = Math.round(this.flip / (PI * 2));
    const ey = Math.abs(this.yaw - ny * PI), ef = Math.abs(this.flip - nf * PI * 2);
    let err = Math.max(ey, ef * 0.85);
    if (this.airT < 0.25) err = Math.min(err, 0.1);
    const sigShort = this.sig && this.sigT < this.sig.time * 0.8;
    const canFall = this.invuln <= 0;
    const limit = this.landHelp > 1.2 ? T.landSketchy * 1.25 : T.landSketchy;
    this.landImpact = clamp(-this.vy / 12, 0, 1);
    if ((err > limit || sigShort) && canFall && this.airT > 0.25) { this.y = surf; this.fall(sigShort ? 'signature' : 'landing', ''); return; }
    // Perfect has to be earned: finish the turn late, or land on the back slope of the wake like a real transition.
    const timed = !this.airSlid && (ny !== 0 || nf !== 0) && this.airT - this.spunAt < 0.32;
    const over = Math.abs(this.u) - wakeWall(this.r);
    const slope = over > -0.3 && over < 1.9 && this.vu * this.u > 0;
    let grade: Grade = err < 9 * DEG && (timed || slope) ? 'perfect' : err < T.landClean ? 'clean' : 'sketchy';
    let held = false; if (this.grab && grade !== 'sketchy' && this.grabT > 0.1 && this.airT > 0.5) { held = grade === 'clean'; grade = held ? 'sketchy' : 'clean'; }
    const trick: AirTrick = {
      spin: this.airSlid && !nf && Math.abs(ny) === 1 ? 0 : ny * 180, flip: nf, grabs: this.grabs.slice(), passes: this.passes, sig: sigShort ? null : this.sig,
      air: this.airT, height: this.airTop - Math.min(this.airY0, surf), switched: this.switched, grade, held,
      wakeToWake: Math.sign(this.airU0) !== Math.sign(this.u) && Math.abs(this.airU0) > 2 && Math.abs(this.u) > 2, fromRail: this.airRail, fromRamp: this.airRamp, spot: this.airSpot, dist: this.d - this.airD0,
    };
    if (Math.abs(ny) % 2 === 1) this.switched = !this.switched;
    const slip = this.yaw - ny * PI;
    this.railSkip = null;
    this.mode = 'water'; this.y = surf; this.prevSurf = surf; this.surfV = 0; this.vy = 0; this.lastAirSince = 0;
    this.yaw = slip; this.yawV = 0; this.flip = this.flip - nf * PI * 2; this.grab = null; this.sig = null; this.load = 0; this.loading = false; this.popBuf = 0;
    this.edge *= 0.5;
    if (this.airT > 0.3) {
      if (grade === 'sketchy') { this.wobbleBy = ''; this.wobble = 0.42; /* a crooked board tips to its own side; a straight one never to the side of a key that is already down */ this.wobbleDir = Math.abs(slip) > 0.1 ? Math.sign(slip) : -this.steerWas || (this.vu >= 0 ? 1 : -1); this.wobbleT = 0; this.vu *= 0.6; }
      else this.wobble = 0; // a good landing steadies him
      const big = Math.min(1, this.airT / 2);
      if (grade !== 'sketchy') this.addFlow((grade === 'perfect' ? 0.13 : 0.075) * (0.7 + big));
      this.emit({ t: 'land', trick });
    }
  }
  addFlow(v: number) { this.flow = clamp(this.flow + v, 0, 1); }

  private mountRail(f: Feature) { this.bounce = 0;
    if (this.airT > 0.3) {
      // A trick onto the rail is scored as a landing without touching the water.
      const ny = Math.round(this.yaw / PI), nf = Math.round(this.flip / (PI * 2));
      if (ny || nf || this.grabs.length || this.sig) this.emit({ t: 'land', trick: { spin: ny * 180, flip: nf, grabs: this.grabs.slice(), passes: this.passes, sig: this.sig, air: this.airT, height: this.airTop - this.airY0, switched: this.switched, grade: 'clean', wakeToWake: false, fromRail: this.airRail, fromRamp: this.airRamp, spot: f.spot, dist: this.d - this.airD0 } });
      if (Math.abs(ny) % 2 === 1) this.switched = !this.switched;
    }
    this.mode = 'rail'; this.rail = f; this.railT = 0; this.railB = clamp((this.u - f.u) * 0.3, -0.3, 0.3); this.railBV = 0;
    this.vy = 0; this.vu = 0; this.grab = null; this.sig = null; this.load = 0; this.flip = 0; this.yaw = 0; this.yawV = 0; this.flipV = 0;
    this.emit({ t: 'railon', spot: f.spot });
  }
  private stepRail(inp: Input, dt: number) {
    const f = this.rail!;
    this.railT += dt; this.stretch = damp(this.stretch, 0, 9, dt);
    const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const lean = Math.sin(this.t * 2.1 + f.id) * 0.5 + Math.sin(this.t * 3.7) * 0.25;
    const ease = 1 - 0.45 * clamp((this.tun.landClean / DEG - 24) / 14, 0, 1);
    this.railBV += (this.railB * 3.6 * ease + lean * 1.3 * ease + steer * 6.5 - this.railBV * 2.2) * dt;
    this.railB += this.railBV * dt;
    this.u = damp(this.u, f.u, 14, dt); this.y = damp(this.y, f.h + this.liftOf(f, this.d) + (this.foil ? this.under() + 0.12 : 0.02), 22, dt);
    this.yaw = damp(this.yaw, (inp.gLeft ? -1 : inp.gRight ? 1 : 0.9) * PI / 2, 8, dt);
    if (inp.jump) { this.loading = true; this.load = clamp(this.load + dt / 0.32, 0, 1); }
    const done = this.d > f.d + f.len / 2 - 0.1;
    if ((!inp.jump && this.wasJump) || done || Math.abs(this.railB) > 1) {
      const fell = Math.abs(this.railB) > 1;
      const pop = !fell && !inp.jump && this.wasJump ? this.popPower() * 0.95 : !fell ? 2.4 : 1.4;
      this.emit({ t: 'railoff', time: this.railT, fell, spot: f.spot });
      if (!fell) this.addFlow(0.06 + 0.04 * this.railT);
      this.rail = null; this.mode = 'water'; this.surfV = 0; this.popBuf = 0;
      this.launch(0, Math.max(pop, 1.3), false, f.spot); this.airRail = !fell; this.airSlid = fell;
      if (fell) { this.vu = Math.sign(this.railB) * 3; this.railSkip = f; }
      this.latePop = 0;
    }
  }

  private endSurface(next: SurfaceId | null) {
    if (this.surface && this.surfaceT > 0.25) this.emit({ t: 'surface', id: this.surface, time: this.surfaceT, spot: this.surfaceSpot });
    this.surface = next; this.surfaceT = 0;
  }

  private collide() {
    const magnet = this.power === 'magnet' ? 6.5 : 0;
    const midY = this.y + 0.8;
    for (const f of this.world.features) {
      if (f.d - 12 > this.d) break;
      if (f.done || f.d < this.d - 12) continue;
      const fu = World.offsetAt(f, this.bd);
      const du = this.u - fu, dd = this.d - f.d;
      if (f.kind === 'coin' || f.kind === 'power' || f.kind === 'item' || f.kind === 'secret') {
        const rr = f.r + 0.75 + (f.kind === 'coin' ? magnet : f.kind === 'secret' ? 0.6 : 0.3);
        if (du * du + dd * dd < rr * rr && Math.abs(midY - f.y - this.waterY * 0.5) < rr + 0.7) {
          f.done = true;
          if (f.kind === 'coin') this.emit({ t: 'coin', n: 1 });
          else if (f.kind === 'item') this.emit({ t: 'item', variant: f.variant });
          else if (f.kind === 'secret') { this.emit({ t: 'secret', area: f.skin }); this.addFlow(0.5); }
          else { const id = f.skin as PowerId; if (id === 'shield') this.shield = true; else { this.power = id; this.powerT = id === 'slowmo' ? 6 : 10; } this.emit({ t: 'power', id }); }
        }
      } else if (f.kind === 'solid') {
        if (f.shape === undefined) sizeSolid(this.map.id, f);
        const half = f.len ? f.len / 2 : f.r;
        if (Math.abs(dd) < half + 1.5 && this.solid(f, du, dd)) return;
        if (dd > half + 0.5) { f.done = true; const side = f.gap ?? 9; if (side > 0 && side < 1.35 && this.mode !== 'rail') { this.emit({ t: 'near', skin: f.skin, gap: side }); this.addFlow(0.05); } }
      } else if (f.kind === 'show' && !f.done && this.d > f.d - 80) { f.done = true; this.emit({ t: 'show', id: f.skin }); }
    }
  }

  /** One solid against the rider. True when it ended the ride. */
  private solid(f: Feature, du: number, dd: number): boolean {
    const mast = MAST[this.cls] ?? 0, y = Math.max(0, this.y - (FLOATS.has(f.skin) || !f.shape ? this.waterY : 0) - mast);
    const low = this.cls === 'hover' && lowThing(f);
    const square = SQUARE.has(f.skin); if (square) du += this.path.centre(this.d) - this.path.centre(f.d); // its outline lies in the world, not along the river
    const g = probe(f, solidYaw(f) + driftYaw(f, this.bd) - (square ? 0 : this.heading(f.d)), du, dd, y + 0.12) - BODY[this.cls];
    if (g > 0 || low) { f.gap = Math.min(f.gap ?? 9, Math.max(0.01, g)); return false; }
    if (this.invuln > 0 || this.mode === 'rail') { f.gap = 9; return false; }
    // how hard the two push together, along the way out
    const across = this.vu - f.rate * this.speed, vn = -(across * touch.nu + this.speed * touch.nd), knock = KNOCK[this.cls] ?? 3.2;
    if (vn < knock && Math.abs(touch.nu) > 0.5) {
      const out = Math.sign(touch.nu); this.u += out * Math.min(0.08, -g / Math.abs(touch.nu));
      if (vn > 0.2) { this.vu += touch.nu * (1.4 * vn + 0.3); this.knock(f.skin, vn, out); }
      f.gap = -1; this.place(); return false;
    }
    f.done = true; const throws = this.world.last && f.rate !== 0; /* last one riding: what drifts across the middle throws everybody, or a couch could wait there for ever */ const shape = SOLID_SHAPE[f.skin as keyof typeof SOLID_SHAPE] ?? f;
    if (!throws && ((this.cls === 'shark' && shape.r < 1.2) || (this.cls === 'heavy' && breaks(f.skin)))) { this.emit({ t: 'smash', skin: f.skin }); this.landImpact = 0.6; this.vu *= 0.6; return false; }
    if (this.shield) { this.shield = false; this.invuln = 1.5; this.emit({ t: 'shield' }); return false; }
    this.hitU = touch.nu; this.hitD = touch.nd; this.fall('solid', f.skin); return true;
  }

  /** Way out of whatever stopped the rider: across, and along the river. */
  private hitU = 0; private hitD = -1;
  fall(why: FallWhy, skin: string) {
    if (this.mode === 'fall') return;
    this.endSurface(null);
    const h = this.heading(this.d);
    this.fallV = { x: this.vu * 0.7 + Math.sin(h) * this.speed, y: why === 'solid' ? 4.6 : 3.2 + Math.min(3, Math.abs(this.vy) * 0.25), d: this.speed * (why === 'solid' ? 0.55 : 0.95) };
    if (why === 'solid') { // the speed into the thing is lost but for a small bounce, the rest scrapes on along it; a heavy ride bounces less
      const nu = this.hitU, nd = this.hitD, vn = Math.max(0, -(this.vu * nu + this.speed * nd)), back = this.cls === 'heavy' ? 1.08 : 1.2;
      const x = (this.vu + nu * vn * back) * 0.8, d = (this.speed + nd * vn * back) * 0.8; this.fallV.x = x + Math.sin(h) * d; this.fallV.d = d; this.fallV.y = 2.4 + Math.min(3.2, vn * 0.17);
    }
    this.mode = 'fall'; this.fallT = 0; this.wobble = 0; this.rail = null; this.loading = false; this.sig = null; this.grab = null;
    this.emit({ t: 'fall', why, skin });
  }
  private stepFall(dt: number) {
    this.fallT += dt;
    if (this.free && this.fallT > this.respawnAfter) this.respawn();
  }
  respawn() {
    this.bounce = 0;
    this.mode = 'water'; this.switched = false; /* he comes back facing the boat */ this.stretch = 0; this.over = this.railSkip = null; this.u = 0; this.vu = 0; this.edge = 0; this.yaw = 0; this.flip = 0; this.yawV = 0; this.flipV = 0; this.tension = 0; this.load = 0; this.popBuf = 0; this.wobble = 0;
    this.invuln = 3; this.place(); this.y = this.prevSurf = this.surfaceAt(0, this.r, this.d); this.surfV = 0; this.vy = 0; this.speed = Math.max(this.speed, this.tun.vStart * 0.8);
    this.emit({ t: 'respawn' });
  }
}
