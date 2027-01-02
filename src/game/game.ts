// Runs the simulation at 120 Hz, draws at screen rate, and hands every module the same interpolated View.
import * as THREE from 'three/webgpu';
import { cutOf } from '../render/rider/cut.ts';
import { Sim, DT, noInput, type Input, type RideClass, type SimEvent } from '../sim/rider.ts';
import { Scorer } from '../sim/score.ts';
import { Bot, SKILLS } from '../sim/bot.ts';
import { sampleWaves } from '../sim/waves.ts';
import { swapFlips } from './input.ts';
import { MAPS, type MapId } from '../data/maps.ts';
import type { BoatStats, RideStats } from '../data/stats.ts';
import { G } from '../render/shared.ts';
import type { Ctx, Ghost, Quality, RenderModule, View } from '../render/types.ts';
import type { NetRide } from '../net/ride.ts';
import type { Shot } from '../net/protocol.ts';
import { STERN } from '../sim/rider.ts';
import { QUALITY } from '../render/types.ts';
import { Recorder, ReplayPlayer } from './replay.ts';
import { ChaseCam } from '../render/camera.ts';

export interface RunOptions { map: MapId; seed: number; ride: RideStats; boat: BoatStats; cls: RideClass; rideBonus: number; freeRide?: boolean; hazards?: boolean; weather?: string; landHelp?: number; hour?: number; safeUntil?: number; respawnAfter?: number; together?: boolean }
export type ModuleSet = { name: string; make: () => RenderModule }[];

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), v1 = new THREE.Vector3(), PIVOT = 0.95;

interface Snap { x: number; y: number; d: number; u: number; bd: number; by: number; yaw: number; flip: number; edge: number }
/** Fills in where a rider's feet are and how the body is turned. s: a simulation, or what the server said about another player. */
export function pose(r: View['rider'], s: Pick<Sim, 'mode' | 'vu' | 'speed' | 'wobble' | 'wobbleDir' | 'railB'>, t: number, x: number, y: number, d: number, hr: number) {
  const cut = cutOf(r, s, t), wob = s.wobble * (Math.sin(t * 13) * 0.2 + s.wobbleDir * 0.45); // rocks, and leans to the side he is about to fall to
  r.quat.setFromAxisAngle(Y, hr - cut).multiply(q1.setFromAxisAngle(Z, -r.edge * 0.62 - wob - (s.mode === 'rail' ? s.railB * 0.5 : 0))).multiply(q1.setFromAxisAngle(X, -r.flip)).multiply(q2.setFromAxisAngle(Y, -r.yaw));
  r.pos.set(0, -PIVOT, 0).applyQuaternion(r.quat); const w = s.mode === 'air' ? 1 : 0; // spin about the hips in the air, about the board on water
  r.pos.multiplyScalar(w); r.pos.y += w * PIVOT; v1.set(x, y, -d); r.pos.add(v1);
}
const noRider = (): View['rider'] => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), heading: 0, u: 0, vu: 0, vy: 0, d: 0, mode: 'water', edge: 0, tension: 0, crouch: 0, load: 0, yaw: 0, flip: 0, airT: 0, ttl: 0, landImpact: 0, wobble: 0, wobbleDir: 1, cut: 0, cutT: -1, grab: null, grabT: 0, surface: null, sig: null, sigT: 0, sigLen: 0, pass: 0, railB: 0, switched: false, foilH: 0, waterY: 0, fallT: 0, fallWhy: null, flow: 0, power: null, shield: false });
export const newGhost = (o: Pick<Ghost, 'slot' | 'name' | 'colour' | 'mate' | 'ride' | 'boatId' | 'look' | 'calm' | 'friend'>): Ghost => ({ ...o, shown: false, stale: false, speed: 0, rider: noRider(), boat: { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), yaw: 0, tow: new THREE.Vector3() } });
/** Numbers of a simulation that the server's picture of a rider can stand in for, when somebody watches. */
const SEEN = ['bd', 'u', 'y', 'd', 'r', 'by', 'vu', 'vy', 'yaw', 'flip', 'edge', 'crouch', 'load', 'tension', 'airT', 'landImpact', 'foilH', 'waterY', 'fallT', 'wobble', 'wobbleDir', 'railB', 'grabT', 'surfaceT', 'sigT', 'passAnim', 'speed', 'bpitch', 'broll', 'mode', 'switched', 'shield', 'grab', 'surface', 'sig', 'power'] as const;

const HZ_WAIT = 600;
/** At the start line all riders stand on the same spot. Until Go the others are drawn beside it, metres to the side, and slide to their true place in the first second and a half. */
const LINE_UP = [-2.5, 2.5, -4.9], SLIDE = 180, /** steps after Go in which the server's first pictures arrive */ FIRST = 120;
const snap = (): Snap => ({ x: 0, y: 0, d: 0, u: 0, bd: 0, by: 0, yaw: 0, flip: 0, edge: 0 });

export class Game {
  sim!: Sim; score!: Scorer; ctx!: Ctx; bot: Bot | null = null; input: Input = noInput();
  modules: { name: string; m: RenderModule }[] = []; cam = new ChaseCam();
  view: View; hour = 12; dayMinutes = 60; timePaused = false; timeScale = 1; paused = false; private acc = 0; private a = snap(); private b = snap();
  private ws = { y: 0, sx: 0, sd: 0, side: 0 }; onEvent: (e: SimEvent) => void = () => {}; freeCam = false; opts!: RunOptions; fallWhy: View['rider']['fallWhy'] = null;
  readonly renderer: THREE.WebGPURenderer; readonly set: ModuleSet;
  recorder = new Recorder(); replay: ReplayPlayer | null = null; onReplayEnd: () => void = () => {};
  /** cost in ms per part of the frame, for the debug overlay */
  cost: Record<string, number> = {};

  constructor(renderer: THREE.WebGPURenderer, set: ModuleSet) {
    this.renderer = renderer; this.set = set;
    const V = () => new THREE.Vector3();
    this.view = {
      time: 0, dt: 0, simT: 0, hour: 12, weather: 'clear', speed: 0, boat: { pos: V(), quat: new THREE.Quaternion(), yaw: 0, tow: V(), stern: V(), d: 0 },
      rider: { pos: V(), quat: new THREE.Quaternion(), heading: 0, u: 0, vu: 0, vy: 0, d: 0, mode: 'water', edge: 0, tension: 0, crouch: 0, load: 0, yaw: 0, flip: 0, airT: 0, ttl: 0, landImpact: 0, wobble: 0, wobbleDir: 1, cut: 0, cutT: -1, grab: null, grabT: 0, surface: null, sig: null, sigT: 0, sigLen: 0, pass: 0, railB: 0, switched: false, foilH: 0, waterY: 0, fallT: 0, fallWhy: null, flow: 0, power: null, shield: false },
    };
  }

  private newSim(o: RunOptions) {
    this.opts = o; this.sim = new Sim({ ...o, map: MAPS[o.map] }); this.score = new Scorer(o.rideBonus); this.fallWhy = null; this.replay = null; this.recorder.reset();
    this.acc = 0; this.take(this.a); this.take(this.b); this.cam.snap(); this.view.weather = o.weather ?? 'clear'; if (o.hour !== undefined) this.hour = o.hour;
    this.uploadSea();
  }
  /** Loads a map: builds the scene and every module. */
  async load(o: RunOptions, quality: Quality = QUALITY.high) {
    this.unload(); this.newSim(o);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 9000);
    this.ctx = { renderer: this.renderer, scene, camera, map: MAPS[o.map], seed: o.seed, quality, sim: this.sim, waterY: (x, z) => this.waterY(x, z) };
    this.fillView(1, 0);
    // The land comes first, because others stand on it. The rider and the driver build their bodies in workers meanwhile. The list keeps its order.
    const parts = this.set.map((s) => ({ name: s.name, m: s.make() })), slow = parts.filter((p) => p.name === 'rider' || p.name === 'driver'), early = slow.map((p) => p.m.init(this.ctx)); for (const e of early) e.catch(() => {});
    for (const p of parts) { await (slow.includes(p) ? early[slow.indexOf(p)] : p.m.init(this.ctx)); this.modules.push(p); }
    this.pushFeatures(this.sim.world.features);
  }
  /** Joins an online match with the ride that was just loaded, or leaves it (null). */
  join(n: NetRide | null, ghosts: Ghost[] = []) { this.net = n; this.follow = -1; this.ghosts = ghosts; this.ctx.ghosts = ghosts; this.ctx.together = !!n; }
  /** Same map again: new run without rebuilding the scene. Modules see ctx.sim change. */
  restart(o: RunOptions) { this.ctx.reel = false; this.newSim(o); this.ctx.sim = this.sim; this.ctx.seed = o.seed; this.fillView(1, 0); for (const { m } of this.modules) (m as any).reset?.(this.ctx); this.pushFeatures(this.sim.world.features); }
  /** Sets the present run aside, so that another one can play in the same world. The result brings it back exactly as it was. */
  park(): () => void {
    const v = this.view, k = { opts: this.opts, sim: this.sim, score: this.score, bot: this.bot, fallWhy: this.fallWhy, recorder: this.recorder, hour: this.hour, paused: this.paused, timeScale: this.timeScale, freeCam: this.freeCam, acc: this.acc, a: this.a, b: this.b }, weather = v.weather;
    this.recorder = new Recorder(); this.a = snap(); this.b = snap(); this.replay = null;
    return () => { Object.assign(this, k); this.replay = null; v.weather = weather; this.ctx.sim = this.sim; this.ctx.seed = this.opts.seed; this.cam.snap(); this.fillView(1, 0); this.uploadSea(); for (const { m } of this.modules) (m as any).reset?.(this.ctx); this.pushFeatures(this.sim.world.features); };
  }
  /** Rides n steps ahead without drawing. */
  ahead(n: number) { for (let i = 0; i < n; i++) { this.sim.step(this.bot ? this.bot.step(this.sim) : this.input); this.sim.events.length = 0; } if (this.sim.fresh.length) this.pushFeatures(this.sim.fresh); this.acc = 0; this.take(this.a); this.take(this.b); this.cam.snap(); this.fillView(1, 0); }
  unload() { for (const { m } of this.modules) m.dispose(); this.modules.length = 0; }
  /** Plays the best trick of the finished run. Returns false if there is none worth showing. */
  startReplay(): boolean {
    this.recorder.flush(this.sim); const c = this.recorder.best; if (!c || c.pts < 200) return false;
    this.replay = new ReplayPlayer(c); this.ctx.reel = true; this.fallWhy = null; this.sim.world.features = c.features; this.replay.apply(this.sim, 0); this.take(this.a); this.take(this.b); this.fillView(1, 0);
    for (const { m } of this.modules) (m as any).reset?.(this.ctx); this.pushFeatures(c.features); return true;
  }
  stopReplay() { if (this.replay) { this.replay = null; this.ctx.reel = false; this.onReplayEnd(); } }
  private pushFeatures(f: readonly any[]) { if (f.length) for (const { m } of this.modules) m.onFeatures?.(f, this.ctx); this.sim.fresh.length = 0; }

  waterY(x: number, z: number): number {
    const s = this.sim, d = -z, u = x - s.path.centre(d), r = s.bd - 3.2 - d; void this.ws;
    return s.waterAt(u, r, d);
  }
  private take(o: Snap) { const s = this.sim; o.x = s.x; o.y = s.y; o.d = s.d; o.u = s.u; o.bd = s.bd; o.by = s.by; o.yaw = s.yaw; o.flip = s.flip; o.edge = s.edge; }

  /** Setting: forward and back trade places in the air. */
  invertFlips = false; private swapped = { ...this.input };
  /** the ride has read the keys */ onStepped: () => void = () => {};
  /** A controller moves the keys between the steps of a ride, see ui/pad.ts. */ beforeStep: () => void = () => {};
  private flipped() { this.beforeStep(); return this.invertFlips && this.sim.mode === 'air' ? swapFlips(this.input, this.swapped) : this.input; }
  /** One step of the ride with these keys, and everything that hears about it. */
  private once(inp: Input) {
    const v = this.view, t = this.a; this.a = this.b; this.b = t; this.sim.step(inp); this.take(this.b);
    if (Math.abs(this.b.yaw - this.a.yaw) > 1) this.a.yaw = this.b.yaw; if (Math.abs(this.b.flip - this.a.flip) > 1) this.a.flip = this.b.flip;
    this.score.tick(this.sim, DT); this.recorder.step(this.sim);
    for (const e of this.sim.events) { const n = this.score.done.length; this.score.handle(e, this.sim); this.cam.event(e); if (e.t === 'pop' || e.t === 'takeoff') this.recorder.takeoff(); if (this.score.done.length > n) { const q = this.score.done[n]; if (q.air) this.recorder.scored(q.name, q.pts, this.sim); } if (e.t === 'fall') this.fallWhy = e.why; if (e.t === 'respawn') { this.fallWhy = null; this.take(this.a); } for (const { m } of this.modules) m.onEvent?.(e, v, this.ctx); this.onEvent(e); }
    this.sim.events.length = 0;
  }
  frame(rawDt: number) {
    const dt = Math.min(rawDt, 0.1), v = this.view;
    const speed = this.timeScale * (this.paused || this.replay || this.freeCam ? 1 : this.cam.ramp(v, dt));
    v.dt = this.paused ? 0 : dt * speed; v.time += dt;
    if (this.replay && !this.paused) {
      this.replay.apply(this.sim, dt); this.take(this.a); this.take(this.b); this.fillView(1, dt); this.uploadSea();
      this.replay.camera(this.ctx.camera, v, this.ctx.waterY); this.ctx.camera.updateMatrixWorld();
      for (const { m } of this.modules) m.update(v, this.ctx);
      if (this.replay.done) this.stopReplay(); return;
    }
    if (this.net && !this.replay) { v.dt = dt; if (!this.timePaused) this.hour = (this.hour + (dt * 24) / (this.dayMinutes * 60)) % 24; const k = this.ride(dt), e = this.net.predict.shift; this.net.predict.fade(dt); this.fillView(k, dt); if (e.u || e.y || e.bd) { const f = -this.sim.heading(this.sim.d), x = e.u - Math.sin(f) * e.bd, z = -Math.cos(f) * e.bd; for (const p of [v.rider.pos, v.boat.pos, v.boat.tow, v.boat.stern]) { p.x += x; p.z += z; } v.rider.pos.y += e.y; } this.placeGhosts(dt); if (this.sim.fresh.length) this.pushFeatures(this.sim.fresh); this.uploadSea(); this.draw(v); return; }
    if (!this.paused) {
      if (!this.timePaused) this.hour = (this.hour + (dt * 24) / (this.dayMinutes * 60)) % 24;
      this.acc += dt * speed * (this.sim.power === 'slowmo' ? 0.62 : 1);
      let stepped = false;
      while (this.acc >= DT) {
        stepped = true;
        this.acc -= DT; this.once(this.bot ? this.bot.step(this.sim) : this.flipped());
      }
      if (stepped) this.onStepped();
      if (this.sim.fresh.length) this.pushFeatures(this.sim.fresh);
    }
    this.fillView(this.acc / DT, v.dt); this.uploadSea();
    this.draw(v);
  }
  /** Camera, then every module. */
  private draw(v: View) {
    if (v.rider.mode === 'fall') { if (!this.cam.body) for (const { name, m } of this.modules) if (name === 'rider') this.cam.body = (m as unknown as { where?: THREE.Vector3 }).where ?? null; } else this.cam.body = null;
    if (!this.freeCam) this.cam.update(this.ctx.camera, v, (d) => this.sim.path.centre(d), this.ctx.waterY);
    this.ctx.camera.updateMatrixWorld();
    for (const { name, m } of this.modules) { const t = performance.now(); m.update(v, this.ctx); this.cost[name] = (this.cost[name] ?? 0) * 0.95 + (performance.now() - t) * 0.05; }
  }

  private fillView(k: number, dt: number) {
    const v = this.view, s = this.sim, a = this.a, b = this.b, r = v.rider, L = (p: keyof Snap) => a[p] + (b[p] - a[p]) * k;
    v.simT = s.t; v.hour = this.hour; v.speed = s.speed;
    const bd = L('bd'), by = L('by'), hb = -s.heading(bd);
    v.boat.d = bd; v.boat.yaw = hb; v.boat.pos.set(s.path.centre(bd), by, -bd);
    v.boat.quat.setFromAxisAngle(Y, hb).multiply(q1.setFromAxisAngle(X, s.bpitch)).multiply(q2.setFromAxisAngle(Z, s.broll));
    v.boat.tow.set(0, 2.15 + 0.6 * (1 - s.tun.ropeG) / 0.24, 0.4).applyQuaternion(v.boat.quat).add(v.boat.pos);
    v.boat.stern.set(0, 0, 3.2).applyQuaternion(v.boat.quat).add(v.boat.pos);
    const d = L('d'), y = L('y'), x = L('x'), hr = -s.heading(d);
    r.d = d; r.u = L('u'); r.heading = hr; r.vu = s.vu; r.vy = s.vy; r.mode = s.mode; r.edge = L('edge'); r.tension = s.tension; r.crouch = s.crouch; r.load = s.load; r.yaw = L('yaw'); r.flip = L('flip');
    r.airT = s.airT; r.ttl = s.mode === 'air' ? s.timeToLand() : 0; r.landImpact = s.landImpact; r.wobble = s.wobble; r.wobbleDir = s.wobbleDir; r.grab = s.grab; r.grabT = s.grabT; r.surface = s.surface; r.sig = s.sig?.id ?? null; r.sigT = s.sigT; r.sigLen = s.sig?.time ?? 0;
    r.pass = s.passAnim; r.railB = s.railB; r.switched = s.switched; r.foilH = s.foilH; r.waterY = s.waterY; r.fallT = s.fallT; r.fallWhy = s.mode === 'fall' ? this.fallWhy : null; r.flow = s.flow; r.power = s.power; r.shield = s.shield;
    pose(r, s, s.t, x, y, d, hr); void dt;
  }
  /** The online match this ride is part of. */ net: NetRide | null = null; /** whose ride the picture shows; -1: the own one */ follow = -1; ghosts: Ghost[] = [];
  /** Puts the server's picture of another rider into the simulation, so everything else draws them as if they rode here. */
  private watch(o: Shot, time: number) { const s = this.sim as unknown as Record<string, unknown>; for (const k of SEEN) s[k] = o[k]; this.sim.t = Math.max(0, time) / 120; this.sim.x = this.sim.path.centre(o.d) + o.u; this.sim.distance = o.bd; for (const f of this.sim.world.ensure(o.bd)) this.sim.fresh.push(f); this.score.s.score = o.score; this.score.combo = o.mult ? o.combo / o.mult : 0; this.score.mult = o.mult; this.take(this.a); this.take(this.b); }
  /** One picture of an online ride. Returns how far the next step has begun. */
  private ride(dt: number): number {
    const N = this.net!, now = performance.now(); if (this.follow >= 0) { const T = N.clock(now), r = N.others.get(this.follow); if (r) this.watch(r.at(T, dt), T - r.delay); return 1; }
    let stepped = false; const k = N.advance(now, () => (this.bot ? this.bot.step(this.sim) : this.flipped()), (inp) => { stepped = true; this.once(inp); }); if (stepped) this.onStepped(); return k;
  }
  private placeGhosts(dt: number) {
    const N = this.net!, p = this.sim.path, left = Math.min(1, Math.max(0, 1 - (N.time - FIRST / 2) / SLIDE)), beside = left * left * (3 - 2 * left); let place = 0; for (const g of this.ghosts) {
      const R = N.others.get(g.slot); g.lined = N.time < 0; if (g.slot === this.follow) { g.shown = false; continue; } if (!R && !g.lined) { if (N.time > FIRST) g.shown = false; continue; /* stays as it stood at Go: the server's first picture starts from there too */ } const s = R ? R.at(N.time, dt) : (this.sim as unknown as Shot) /* the server says nothing before Go, and there everybody stands alike */, r = g.rider, hr = -Math.atan(p.slope(s.d)), hb = -Math.atan(p.slope(s.bd)); g.shown = N.time > -HZ_WAIT && !(s.out && s.fallT > 2.5); g.stale = !!R && (R.stale || !s.here); g.speed = s.speed;
      const up = R ? this.sim.seaGap(s.u, s.d, s.bd, g.calm ?? 0) : 0, upB = R ? this.sim.seaGap(0, s.bd, s.bd, g.calm ?? 0) : 0; // onto the water of this picture; before the server speaks they stand on it already
      g.boat.yaw = hb; g.boat.pos.set(p.centre(s.bd), s.by + upB, -s.bd); g.boat.quat.setFromAxisAngle(Y, hb).multiply(q1.setFromAxisAngle(X, s.bpitch)).multiply(q2.setFromAxisAngle(Z, s.broll)); g.boat.tow.set(0, 2.4, 0.4).applyQuaternion(g.boat.quat).add(g.boat.pos);
      r.d = s.d; r.u = s.u; r.heading = hr; r.vu = s.vu; r.vy = s.vy; r.mode = s.mode; r.edge = s.edge; r.tension = s.tension; r.crouch = s.crouch; r.load = s.load; r.yaw = s.yaw; r.flip = s.flip; r.airT = s.airT; r.ttl = s.mode === 'air' ? Math.max(0, (s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 21 * Math.max(0, s.y - s.waterY)))) / 10.6) : 0; r.landImpact = s.landImpact; r.wobble = s.wobble; r.wobbleDir = s.wobbleDir; r.grab = s.grab; r.grabT = s.grabT; r.surface = s.surface; r.sig = s.sig?.id ?? null; r.sigT = s.sigT; r.sigLen = s.sig?.time ?? 0; r.pass = s.passAnim; r.railB = s.railB; r.switched = s.switched; r.foilH = s.foilH; r.waterY = s.waterY + up; r.fallT = s.fallT; r.fallWhy = s.mode === 'fall' ? 'solid' : null; r.power = s.power; r.shield = s.shield;
      const aside = LINE_UP[place++ % 3] * beside; r.u += aside; pose(r, s, N.time / 120, p.centre(s.d) + s.u + aside, aside && s.mode === 'water' ? s.y + this.sim.waterAt(s.u + aside, s.r, s.d) - this.sim.waterAt(s.u, s.r, s.d) + up : s.y + up, s.d, hr);
    }
  }
  private uploadSea() {
    const s = this.sim, v = this.view;
    G.time.value = v.time; G.dt.value = v.dt; G.swellAmt.value = s.swellAmt; G.chopAmt.value = s.chopAmt; G.laneSmooth.value = s.tun.laneSmooth; G.laneSwell.value = s.tun.laneSwell; G.wakeH.value = s.wakeH(); G.boatSpeed.value = s.speed; G.boatD.value = v.boat.d;
    G.stern.value.copy(v.boat.stern); G.rider.value.copy(v.rider.pos); G.focus.value.set(v.rider.pos.x, 0, v.rider.pos.z);
    s.waves.forEach((w, i) => { (G.waveA as any).array[i].set(w.dx, -w.dd, w.k, (w.ph - w.w * s.t) % (Math.PI * 2)); (G.waveB as any).array[i].set(w.a, w.q, w.chop, 0); });
    const p = s.path as any; for (let i = 0; i < 4; i++) (G.pathA as any).array[i].set(p.a[i], p.k[i], p.p[i], Math.sin(p.p[i]));
  }
  autopilot(on: boolean, skill: keyof typeof SKILLS = 'strong') { this.bot = on ? new Bot(SKILLS[skill], this.opts.seed) : null; }
}
void sampleWaves;
