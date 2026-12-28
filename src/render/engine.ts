// Creates the renderer and draws a frame. Owner: sky helper (passes, upscaling, post).
import * as THREE from 'three/webgpu';
import { warm } from './warm.ts';
import type { Ctx, Quality, View } from './types.ts';
import { Sky } from './sky.ts';
import { Post } from './post.ts';
import { Mirror } from './mirror.ts';
import { RIM } from './shared.ts';

export async function createRenderer(forceWebGL = false): Promise<THREE.WebGPURenderer> {
  // more textures per shader than the bare minimum, where the machine has them (water needs many)
  const requiredLimits: Record<string, number> = {};
  if (!forceWebGL && (navigator as any).gpu) { const a = await (navigator as any).gpu.requestAdapter({ powerPreference: 'high-performance' }); if (a) for (const k of ['maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage']) requiredLimits[k] = Math.min(a.limits[k], 48); }
  const r = new THREE.WebGPURenderer({ antialias: false, forceWebGL, powerPreference: 'high-performance', requiredLimits } as any);
  await r.init(); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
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

/** three sends every buffer flagged as dynamic to the graphics chip again each time it is drawn, changed or not: 9 MB and 12 ms of processor time per picture here.
 *  All our buffers say needsUpdate when they change, so the flag is taken off and only real changes travel. */
const quiet = (o: THREE.Object3D) => { const g = (o as THREE.Mesh).geometry; if (!g) return; for (const k in g.attributes) { const a = g.attributes[k] as any, b = a.data ?? a; if (b.usage === THREE.DynamicDrawUsage) b.usage = THREE.StaticDrawUsage; } };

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
    this.mirror.reset(); this.sky?.dispose(); this.sky ??= new Sky(); this.post ??= new Post(ctx.renderer);
    await this.sky.setup(ctx, view.weather, view.hour); this.post.build(ctx, ctx.quality, this.sky); this.resize(ctx);
    this.sky.update(view, ctx); await warm(ctx.renderer, () => this.sky.render(ctx.renderer, -1), { clean: 1 }); await this.warmUp(ctx, view);
  }
  /** Every shader of every pass, also of what is hidden, beside or behind the camera now and turns up a second later. */
  private async warmUp(ctx: Ctx, view: View) {
    const shy: THREE.Object3D[] = [], hidden: THREE.Object3D[] = [], empty: THREE.InstancedBufferGeometry[] = [], p = ctx.camera.position, y = p.y; ctx.scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; shy.push(o); } const n = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined; if (n?.instanceCount === Infinity) { n.instanceCount = 1; empty.push(n); } /* no copies placed yet */ if (!o.visible) { o.visible = true; hidden.push(o); } }); if (y < 1.5) p.y = 1.5; ctx.camera.updateMatrixWorld(); // the mirror sleeps below the surface
    try { await warm(ctx.renderer, () => this.render(ctx, view)); } finally { for (const o of shy) o.frustumCulled = true; for (const o of hidden) o.visible = false; for (const n of empty) n.instanceCount = Infinity; p.y = y; this.post.snap = 12; }
  }
  resize(ctx: Ctx) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); ctx.renderer.setSize(innerWidth, innerHeight); }
  setQuality(ctx: Ctx, q: Quality) { const s = ctx.quality.shadows !== q.shadows, c = ctx.quality.clouds !== q.clouds; ctx.quality = q; if (s) this.sky.setShadows(q, ctx.scene); if (c) { this.sky.clouds.setLevel(q.clouds); this.sky.clouds.fill(ctx.renderer, this.sky.dn); } this.post.build(ctx, q, this.sky); }
  /** Jump to a time of day. The sky glides there in 1.5 s unless instant. The caller also sets game.hour. */
  setHour(h: number, instant = false) { this.sky.dn.setHour(h, instant); }
  render(ctx: Ctx, view: View) {
    const r = ctx.renderer, n = r.info.render, d0 = n.drawCalls, t0 = n.triangles; if (this.ticks++ % 20 === 0) ctx.scene.traverse(quiet); this.sky.update(view, ctx); this.mirror.render(ctx, ctx.quality.ssr); RIM.value = ctx.quality.rim ? 1 : 0; this.slot ^= 1;
    if (this.slot) { this.measure(r, 'sky', () => this.sky.render(r, view.dt)); this.post.render(ctx, this.sky, view.dt); } else { this.sky.render(r, view.dt); this.measure(r, 'picture', () => this.post.render(ctx, this.sky, view.dt)); }
    this.counts.draws = n.drawCalls - d0; this.counts.triangles = n.triangles - t0;
  }
}
