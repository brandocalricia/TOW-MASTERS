// Creates the renderer and draws a frame. Owner: sky helper (passes, upscaling, post).
import * as THREE from 'three/webgpu';
import { Aside, early, warm, type WarmOptions } from './warm.ts';
import type { Ctx, Quality, View } from './types.ts';
import { Sky } from './sky.ts';
import { Post } from './post.ts';
import { Mirror } from './mirror.ts';
import { DENSE, HEAT, RIM } from './shared.ts';
import { Backlog } from '../data/ladder.ts';

/**
 * Screen pixels per CSS pixel for the finished picture. Everything after the scene (upscaling, sharpening, blur, colour) is paid for by these pixels, and beyond about
 * five million nobody sees them: a MacBook Air in its "more space" setting asks for 3420 across and shows 2880. `DENSE.keep` hands what is saved here back to the inner
 * picture, so the scene itself is drawn with exactly as many pixels as before.
 */
const MOST = 5.1e6;
export function density(w = innerWidth, h = innerHeight, dpr = devicePixelRatio) { const full = Math.min(dpr, 2), k = Math.min(full, Math.max(1, Math.sqrt(MOST / Math.max(1, w * h)))); DENSE.keep = Math.min(1.3, full / k); return k; }

export async function createRenderer(forceWebGL = false): Promise<THREE.WebGPURenderer> {
  // more textures per shader than the bare minimum, where the machine has them (water needs many)
  const requiredLimits: Record<string, number> = {};
  if (!forceWebGL && (navigator as any).gpu) { const a = await (navigator as any).gpu.requestAdapter({ powerPreference: 'high-performance' }); if (a) for (const k of ['maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage']) requiredLimits[k] = Math.min(a.limits[k], 48); }
  const r = new THREE.WebGPURenderer({ antialias: false, forceWebGL, powerPreference: 'high-performance', requiredLimits } as any);
  await r.init(); r.setPixelRatio(density()); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  return r;
}

/** Even pacing: on a 120 Hz screen every second tick draws, on 60 Hz every tick. Returns true when this tick should draw. */
export function createPacer(target = 60) {
  let last = -1, hz = 60, n = 0, seen = 0;
  return (t: number): boolean => {
    if (last >= 0) { const d = t - last; if (d > 2 && d < 40) { const k = seen < 30 ? 0.2 : 0.02; hz += (1000 / d - hz) * k; seen++; } }
    last = t; const every = Math.max(1, Math.round(hz / target)); if (++n >= every) { n = 0; return true; } return false;
  };
}

/** The line of pictures in front of the graphics chip, see Backlog. An answer that takes longer than a quarter second (a shader being built, a sleeping computer) is not waited for. */
export class Line {
  private open = 0; private since = 0; private readonly log = new Backlog(); private readonly queue: { onSubmittedWorkDone(): Promise<unknown> } | null; private readonly at = new Float64Array(16); private put = 0; private got = 0; private last = 0; private readonly done = () => { const now = performance.now(); if (this.open > 0) this.open--; const given = this.at[this.got++ & 15]; HEAT.wait = now - given; HEAT.busy = now - Math.max(given, this.last); this.last = now; this.since = now; };
  constructor(renderer: THREE.WebGPURenderer) { this.queue = (renderer.backend as unknown as { device?: GPUDevice }).device?.queue ?? null; }
  /** Room for one more picture. WebGL has no answer to wait for, there it always has. */
  room() { if (this.open < this.log.most) return true; if (performance.now() - this.since > 250) { this.open = 0; return true; } /* the answers still come, in order, so the times stay right */ return false; }
  /** dt: seconds since the picture before. */
  sent(dt: number) { if (!this.queue) return; if (HEAT.easing) this.log.open(); else this.log.frame(dt * 1000); const now = performance.now(); if (this.open === 0) this.since = now; this.at[this.put++ & 15] = now; this.open++; this.queue.onSubmittedWorkDone().then(this.done, this.done); }
}

/** What a shader depends on besides the material: which data the geometry has, and how it is repeated. */
const layout = (o: THREE.Mesh) => Object.keys(o.geometry.attributes).join() + ((o as THREE.InstancedMesh).isInstancedMesh ? 'i' : '') + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
/** The same kind of thing with the same material and the same data, but nothing of it is drawn. */
function double(o: THREE.Mesh): THREE.Mesh {
  const m = o.clone(false), g = o.geometry, e = (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); e.attributes = g.attributes; e.index = g.index; e.morphAttributes = g.morphAttributes; e.setDrawRange(0, 0); if ((e as THREE.InstancedBufferGeometry).isInstancedBufferGeometry) (e as THREE.InstancedBufferGeometry).instanceCount = 0;
  m.geometry = e; m.visible = true; m.frustumCulled = false; return m;
}
/** three sends every buffer flagged as dynamic to the graphics chip again each time it is drawn, changed or not: 9 MB and 12 ms of processor time per picture here.
 *  All our buffers say needsUpdate when they change, so the flag is taken off and only real changes travel. */
const quiet = (o: THREE.Object3D) => { const g = (o as THREE.Mesh).geometry; if (!g) return; for (const k in g.attributes) { const a = g.attributes[k] as any, b = a.data ?? a; if (b.usage === THREE.DynamicDrawUsage) b.usage = THREE.StaticDrawUsage; } };

const at = new THREE.Vector3();

/** Settings the picture passes do not depend on: the screen keeps its picture when only these change. */
const PLAIN = new Set<keyof Quality>(['name', 'viewDist', 'foliage', 'particles', 'caustics', 'aerial']);
export class Frame {
  private ticks = 0;
  private timer?: THREE.GPUTimer; private times = { sky: 0, picture: 0 } as Record<string, number>; private slot = 0; private busy = false; timing = false;
  /** Smoothed GPU milliseconds: sky (tables, clouds, reflection map), picture (shadows, scene, post). Set timing = true first. skyBest and pictureBest are the lowest seen, the honest number when other programs share the GPU. Zero where the browser has no timestamps. */
  gpuTimes() { return this.times; }
  private measure(r: THREE.WebGPURenderer, name: string, work: () => void) {
    if (!this.timing || this.busy) { work(); return; }
    this.timer ??= new (THREE as any).GPUTimer(r) as THREE.GPUTimer; this.busy = true; this.timer.begin(); work();
    (this.timer.end() as Promise<any>).then((v) => { this.busy = false; const ms = v?.delta ?? 0; if (ms > 0) { const k = name + 'Best'; this.times[k] = Math.min(this.times[k] || 1e9, ms); } if (ms > 0) this.times[name] = this.times[name] ? this.times[name] * 0.9 + ms * 0.1 : ms; }, () => { this.busy = false; this.timing = false; });
  }
  sky!: Sky; post!: Post; mirror = new Mirror();
  /** Draw calls and triangles of the last frame, shadow maps and every pass included. three clears its own counter on each screen tick, so it reads 0 from outside. */
  readonly counts = { draws: 0, triangles: 0 };
  async setup(ctx: Ctx, view: View) {
    if (this.begun?.scene !== ctx.scene || this.begun.quality !== ctx.quality) this.begin(ctx); await this.begun!.done; this.begun = null;
    this.sky.dn.setWeather(view.weather, true); this.sky.dn.setHour(view.hour, true); this.resize(ctx); this.sky.update(view, ctx); this.sky.render(ctx.renderer, -1); await this.ready(ctx, view);
  }
  private begun: { scene: THREE.Scene; quality: Quality; done: Promise<void> } | null = null;
  constructor() { early.begin = (ctx) => this.begin(ctx); }
  /** Sky and full-screen passes, built while the world is still loading. */
  private begin(ctx: Ctx) {
    const work = async () => {
      const view = { dt: 1 / 60, weather: ctx.map.weather[0], hour: 12 } as View, r = ctx.renderer; this.mirror.reset(); this.sky?.dispose(); this.sky ??= new Sky(); this.post ??= new Post(r);
      await this.sky.setup(ctx, view.weather, view.hour); this.post.build(ctx, ctx.quality, this.sky); if (this.share !== 1) this.size(this.share, ctx.quality); this.resize(ctx); this.sky.update(view, ctx); await warm(r, () => this.sky.render(r, -1), { clean: 1 }); await this.ready(ctx, view, () => false);
    }, done = work(); done.catch(() => {}); this.begun = { scene: ctx.scene, quality: ctx.quality, done }; // setup() waits for it and meets the error there
  }
  /** Every shader of the next picture. What is out of view, the mirror and hidden things follow while the game runs. */
  private async warmUp(ctx: Ctx, draw: () => void, first: (o: THREE.Object3D) => boolean, more: WarmOptions = {}) {
    const all = this.whole && this.everything ? this.unmet(ctx.scene).splice(0).map((o) => { this.meet(o); const d = double(o); ctx.scene.add(d); return d; }) : []; if (all.length) this.mirror.look();
    this.warming = true; try { await warm(ctx.renderer, draw, { first, ...more }); } finally { for (const d of all) d.removeFromParent(); this.warming = false; this.calm = this.whole ? 0 : 30; if (!this.whole) this.post.fresh(); } // the first pictures go out alone, without new shaders to build beside them
    const seen = new Set<THREE.Material>(); this.later.length = 0; ctx.scene.traverseVisible((o) => { const m = o as THREE.Mesh, a = m.material as THREE.Material; if (m.isMesh && m.frustumCulled && !seen.has(a)) { seen.add(a); this.later.push(m); } });
    this.unmet(ctx.scene);
  }
  /** Land with its buildings, water, sky, the boat with its driver, and the rider. People, grass, loose rocks, animals, flies, props and showpieces come one after the other during the title. */
  private first(o: THREE.Object3D, camera: THREE.Camera) {
    if (/^(Sky|Stars|water|deep|spray|land|backdrop|trees-mid|trees-far)/.test(o.name)) return true; const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined; if (!g) return false;
    if (g.isInstancedBufferGeometry || (o as THREE.InstancedMesh).isInstancedMesh) return o.name !== '' && !/^(fly|smoke|stand|sit|tufts|boulders|trees-near)/.test(o.name); // everything the land places has a name, props and showpieces have none
    if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere!, d = at.copy(b.center).applyMatrix4(o.matrixWorld).distanceTo(camera.position), size = b.radius * o.matrixWorld.getMaxScaleOnAxis(); if (size < d * 0.018) return false; if (d < 14) return size < 3;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name.startsWith('boat-')) return true; return false;
  }
  private later: THREE.Mesh[] = []; private guest: THREE.Mesh | null = null;
  /** Things that are not there yet: showpieces, areas, events. A double that draws nothing stands in the scene for a moment, so their first appearance in a ride does not hold up a picture. */
  private hidden: THREE.Mesh[] = []; private stand: THREE.Mesh | null = null; private since = 0; private readonly met = new WeakMap<THREE.Material, Set<string>>();
  /** Set by the game while the menu is open and no key was pressed: time for one thing after the other. */ idle = false;
  /** Set before a new map is shown: everything hidden is met behind the loading screen, because there is no menu time in between. */ everything = false;
  private meet(o: THREE.Mesh) { const a = o.material as THREE.Material, s = this.met.get(a); if (s) s.add(layout(o)); else this.met.set(a, new Set([layout(o)])); }
  private unmet(scene: THREE.Scene): THREE.Mesh[] {
    this.hidden.length = 0; const plain = (o: THREE.Object3D) => { const m = o as THREE.Mesh; return m.isMesh && !Array.isArray(m.material) && !(m as THREE.SkinnedMesh).isSkinnedMesh; }; scene.traverseVisible((o) => { if (plain(o) && !o.frustumCulled) this.meet(o as THREE.Mesh); }); // the others may be out of view, or show for a few pictures only
    const now = new Map<THREE.Material, Set<string>>(); scene.traverse((o) => { if (!plain(o)) return; const m = o as THREE.Mesh, a = m.material as THREE.Material, k = layout(m); if (this.met.get(a)?.has(k) || now.get(a)?.has(k)) return; const s = now.get(a); if (s) s.add(k); else now.set(a, new Set([k])); this.hidden.push(m); }); return this.hidden;
  }
  /** One thing after the other is drawn although it is out of view, so its shader is there before the camera turns to it. */
  private introduce() { if (this.guest) { this.guest.frustumCulled = true; this.guest = null; } if (this.stand && this.ticks - this.since > 4) { this.stand.removeFromParent(); this.stand = null; }
    if (this.idle && !this.stand && !this.later.length && this.hidden.length && this.aside!.open === 0) { const o = this.hidden.pop()!; this.meet(o); this.stand = double(o); this.since = this.ticks; this.ctx.scene.add(this.stand); this.mirror.look(); } if (this.later.length && this.ticks % 4 === 0 && this.aside!.open === 0) { this.guest = this.later.pop()!; this.guest.frustumCulled = false; } }
  private warming = false; private calm = 0; private aside: Aside | null = null;
  private holding: Promise<void> | null = null; private again = false; private inside = false; private changed = false;
  /**
   * At the start, and after setQuality (frame and modules): builds the shaders of the new level at the side. Until then the last picture stays on the screen and render() does nothing, so menus keep moving.
   * WebGL has one canvas only and would show unfinished pictures: put a loading screen over it.
   */
  ready(ctx: Ctx, view: View, first = (o: THREE.Object3D) => this.first(o, ctx.camera), more: WarmOptions = {}): Promise<void> {
    if (this.holding) { this.again = true; return this.holding; } const r = ctx.renderer as THREE.WebGPURenderer & { getCanvasTarget(): THREE.CanvasTarget; setCanvasTarget(t: THREE.CanvasTarget): void }, gpu = !!(r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend, off = gpu ? new THREE.CanvasTarget(document.createElement('canvas')) : null, size = new THREE.Vector2();
    const draw = () => { const seen = r.getCanvasTarget(); this.inside = true; this.stepping?.(); if (off) { r.getSize(size); const k = r.getPixelRatio(), c = off.domElement as HTMLCanvasElement; r.setCanvasTarget(off); /* first: three hears a change of size only from the canvas in use, else its depth buffer keeps the old size */ if (c.width !== Math.floor(size.x * k) || c.height !== Math.floor(size.y * k)) off.setDrawingBufferSize(size.x, size.y, k); } try { this.render(ctx, view); } finally { r.setCanvasTarget(seen); this.inside = false; } };
    return (this.holding = (async () => { try { do { this.again = false; await this.warmUp(ctx, draw, first, more); } while (this.again); } finally { this.holding = null; off?.dispose(); } })());
  }
  /**
   * Before a run or the menu becomes visible: land in place, every shader there (mirror too), the upscaler's memory fresh. The last picture stays on the screen meanwhile.
   * `step` moves the modules on without moving the run, `busy` says whether land is still on its way. Returns the milliseconds it took.
   */
  async settle(ctx: Ctx, view: View, step: () => void, busy: () => boolean): Promise<number> {
    const from = performance.now(); if (this.holding) await this.holding; step(); this.sky.dn.setWeather(view.weather, true); this.sky.dn.setHour(view.hour, true); this.sky.update(view, ctx); this.sky.render(ctx.renderer, -1); // a new run starts in its own weather instead of gliding there
    this.whole = this.mirror.hurry = true; this.stepping = step; const wait = () => busy() || (ctx.quality.ssr && !this.mirror.whole && ctx.camera.position.y >= 0.2);
    try { await this.ready(ctx, view, () => true, { clean: 8, whole: () => this.post.fresh(), busy: wait, land: busy, other: () => this.mirror.aside, limit: 25000 }); } finally { this.whole = this.mirror.hurry = false; this.stepping = null; }
    for (const t of ((ctx.renderer as unknown as { _frameBufferTargets?: Map<unknown, THREE.RenderTarget> })._frameBufferTargets ?? new Map()).values()) t.dispose(); // the shop's picture at full size, 64 MB: three makes it again when the shop opens
    // the chip still works on the pictures nobody saw; shown on top of them, the first moment of the ride would stumble
    const queue = (ctx.renderer.backend as unknown as { device?: GPUDevice }).device?.queue; this.render(ctx, view); if (queue) await Promise.race([queue.onSubmittedWorkDone(), new Promise((ok) => setTimeout(ok, 400))]);
    return performance.now() - from;
  }
  private whole = false; private stepping: (() => void) | null = null;
  resize(ctx: Ctx) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); const was = DENSE.keep, k = density(); if (ctx.renderer.getPixelRatio() !== k) ctx.renderer.setPixelRatio(k); ctx.renderer.setSize(innerWidth, innerHeight); if (was !== DENSE.keep) this.size(this.share, ctx.quality); }
  setQuality(ctx: Ctx, q: Quality) { const old = ctx.quality, whole = (Object.keys(q) as (keyof Quality)[]).some((k) => old[k] !== q[k] && !PLAIN.has(k)), s = ctx.quality.shadows !== q.shadows, c = ctx.quality.clouds !== q.clouds; ctx.quality = q; if (s) this.sky.setShadows(q, ctx.scene); if (c) { this.sky.clouds.setLevel(q.clouds); this.sky.clouds.fill(ctx.renderer, this.sky.dn); } if (whole) { this.post.build(ctx, q, this.sky); if (this.share !== 1) this.size(this.share, q); }
    if ((whole || old.caustics !== q.caustics) && this.view && this.ctx === ctx) { this.changed = true; queueMicrotask(() => { this.changed = false; void this.ready(ctx, this.view, () => true); }); } } // once the modules have changed too: the last picture stays until the new one is whole
  /** Waits until a change of quality is complete and pictures are drawn again. */
  async complete() { await null; while (this.changed || this.holding) await this.holding; }
  /** Size of the inner picture as a share of what the level asks for, see Breather in data/ladder.ts. Costs no shader and keeps the picture memory. */
  share = 1;
  size(share: number, q: Quality) { this.share = share; this.post.coarse = share < 0.8 ? 2 : this.resting ? 1 : 0; this.post.setScale(q.scale * share); this.post.crisp.value = 0.175 + Math.max(0, 0.9 - share) * 0.4; /* a softer picture is sharpened a little more */ }
  /** Draws the mirror, the sky maps, the far shadows and the foam map less often, see REST in data/ladder.ts. Call before size(). */
  rest(on: boolean) { this.resting = HEAT.rest = on; this.mirror.every = on ? 3 : 2; this.sky.slow = on; }
  private resting = false;
  /** Jump to a time of day. The sky glides there in 1.5 s unless instant. The caller also sets game.hour. */
  setHour(h: number, instant = false) { this.sky.dn.setHour(h, instant); }
  render(ctx: Ctx, view: View) {
    if ((this.holding || this.changed) && !this.inside) return; this.ctx = ctx; this.view = view; if (this.warming) this.picture(); else { (this.aside ??= new Aside(ctx.renderer)).live(this.picture, this.calm > 0 ? 0 : 2); if (this.calm > 0) this.calm--; else this.introduce(); }
  }
  private ctx!: Ctx; private view!: View;
  private readonly picture = () => {
    const ctx = this.ctx, view = this.view;
    const r = ctx.renderer, n = r.info.render, d0 = n.drawCalls, t0 = n.triangles; if (this.ticks++ % 20 === 0) ctx.scene.traverse(quiet); this.sky.update(view, ctx); if (this.whole || (!this.warming && (this.calm < 1 || this.mirror.whole))) this.mirror.render(ctx, ctx.quality.ssr, view.dt); RIM.value = ctx.quality.rim ? 1 : 0; this.slot ^= 1;
    if (this.slot) { this.measure(r, 'sky', () => this.sky.render(r, view.dt)); this.post.render(ctx, this.sky, view.dt); } else { this.sky.render(r, view.dt); this.measure(r, 'picture', () => this.post.render(ctx, this.sky, view.dt)); }
    this.counts.draws = n.drawCalls - d0; this.counts.triangles = n.triangles - t0;
  };
}
