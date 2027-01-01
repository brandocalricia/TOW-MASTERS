// The benchmark behind Settings > Graphics: rides a fixed heavy scene, times real pictures on each rung and picks the best one this computer can hold.
// It draws pictures back to back and waits for the graphics chip, so it sees the true cost even on a screen that is locked to 60 Hz.
import type * as THREE from 'three/webgpu';
import type { Game, RunOptions } from './game.ts';
import type { Ctx, Quality, View } from '../render/types.ts';
import { LADDER, LadderSearch, RUNG_HIGH, TARGET_MS, verdict } from '../data/ladder.ts';
import { MAPS } from '../data/maps.ts';
import { createPacer } from '../data/pacer.ts';

interface FrameLike { setQuality?(ctx: Ctx, q: Quality): void; /** pictures are held back until the new quality is complete */ complete?(): Promise<void>; render(ctx: Ctx, view: View): void; setHour?(h: number, instant?: boolean): void }
export interface Step { rung: number; name: string; ms: number; cpu: number; worst: number }
export interface BenchResult { rung: number; name: string; ms: number; fps: number; ok: boolean; text: string; steps: Step[]; backend: string; pixels: [number, number]; when: number; /** every live ride on the guessed level: share of late pictures, mean and worst time */ tried: { late: number; ms: number; worst: number }[] }

/** The same ride for everybody, so results can be compared: sunset light, trees, spray, the strong autopilot. Load it before run(). */
export const BENCH_RUN: RunOptions = { map: 'pine', seed: 7, cls: 'board', rideBonus: 1, weather: 'mist', hour: MAPS.pine.startHour, ride: { edge: 9, pop: 10, spin: 10, stability: 7, glide: 10 }, boat: { engine: 9, ballast: 10, tower: 10, hull: 9 }, freeRide: true };

/** Resolves when the graphics chip has finished everything sent so far. */
export async function settle(r: THREE.WebGPURenderer): Promise<void> {
  const b = r.backend as any, q = b.device?.queue; if (q?.onSubmittedWorkDone) { await q.onSubmittedWorkDone(); return; }
  const gl: WebGL2RenderingContext | undefined = b.gl; if (!gl) return;
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) return;
  for (let i = 0; i < 400; i++) { const k = gl.clientWaitSync(s, 0, 0); if (k !== gl.TIMEOUT_EXPIRED) break; await new Promise((f) => setTimeout(f, 1)); } gl.deleteSync(s);
}
const middle = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

/**
 * The caller stops its own drawing loop first and starts it again after. progress: 0..1 with the name of the rung under test.
 * Leaves the scene on the chosen rung. Throws 'stopped' when the signal fires.
 */
export async function run(game: Game, frame: FrameLike, o: { progress?: (part: number, name: string) => void; signal?: AbortSignal; target?: number; start?: number; /** the level this kind of computer is known to hold: tried in a real ride when the back-to-back times say less */ guess?: number } = {}): Promise<BenchResult> {
  const ctx = game.ctx, r = game.renderer, target = o.target ?? TARGET_MS, search = new LadderSearch(o.start ?? RUNG_HIGH, target), steps: Step[] = [], total = Math.ceil(Math.log2(LADDER.length)) + 1;
  const stop = () => { if (o.signal?.aborted) throw new Error('stopped'); }, pause = () => new Promise<void>((f) => setTimeout(f, 0));
  const apply = (q: Quality) => { frame.setQuality?.(ctx, q); ctx.quality = q; for (const { m } of game.modules) m.setQuality?.(q, ctx); };
  // three.js draws a scene only once per picture, and it counts pictures in its own loop. Without a new count, five of every six pictures here would skip the world.
  const frames = ((r as any)._nodes ?? (r as any)._nodeManager).nodeFrame, draw = () => { frames.update(); game.frame(1 / 60); frame.render(ctx, game.view); };
  /** Batches of 6 pictures. Each batch ends with a wait for the chip, so nothing is hidden in a queue. */
  const time = async (batches: number) => {
    const all: number[] = [], cpu: number[] = [];
    for (let i = 0; i < batches; i++) { const t0 = performance.now(); for (let k = 0; k < 6; k++) draw(); const t1 = performance.now(); await settle(r); all.push((performance.now() - t0) / 6); cpu.push((t1 - t0) / 6); stop(); await pause(); }
    return { all, cpu };
  };
  for (let i = search.next(); i !== null; i = search.next()) {
    const rung = LADDER[i]; o.progress?.(Math.min(0.98, steps.length / total), rung.name); stop();
    game.restart({ ...BENCH_RUN }); game.autopilot(true, 'strong'); apply(rung.q); await frame.complete?.(); // every rung rides the same stretch
    await time(6); // new shaders and warm caches do not count
    const { all, cpu } = await time(24), ms = middle(all); steps.push({ rung: i, name: rung.name, ms, cpu: middle(cpu), worst: Math.max(...all) }); search.report(ms);
  }
  /**
   * Back to back, the processor waits for the chip after every batch. In a ride both work at the same time, so a fast computer holds more than those times say.
   * This rides the same stretch at 60 a second, at most three pictures in the line as in the game, and counts the late ones.
   */
  const live = async (pictures: number) => {
    const go = createPacer(60), q = (r.backend as any).device?.queue, gaps: number[] = []; let open = 0, last = 0;
    while (gaps.length < pictures) { const t = await new Promise<number>((f) => requestAnimationFrame(f)); stop(); if (open >= 3 || !go(t)) continue; draw(); if (q) { open++; const done = () => { open--; }; q.onSubmittedWorkDone().then(done, done); } if (last) gaps.push(t - last); last = t; }
    return { late: gaps.filter((g) => g > 25).length / gaps.length, ms: gaps.reduce((a, g) => a + g, 0) / gaps.length, worst: Math.max(...gaps) };
  };
  const best = search.result(); const tried: BenchResult['tried'] = []; let text = verdict(best);
  if (o.guess !== undefined && o.guess >= 0 && o.guess < best.rung) {
    const rung = LADDER[o.guess]; o.progress?.(0.98, rung.name); game.restart({ ...BENCH_RUN }); game.autopilot(true, 'strong'); apply(rung.q); await frame.complete?.(); await time(6); await live(120); let l = await live(300); tried.push(l); if (l.late >= 0.015) tried.push((l = await live(300))); /* the first seconds of a level still build a shader or two */ const i = steps.findIndex((s) => s.rung === o.guess), s = { rung: o.guess, name: rung.name, ms: l.ms, cpu: 0, worst: l.worst };
    if (l.late < 0.015 && l.ms < 17.2) { if (i < 0) steps.push(s); else steps[i] = s; best.rung = o.guess; best.ms = l.ms; best.ok = true; text = `Runs smoothly on ${rung.name}: it held ${Math.round(1000 / l.ms)} frames per second in a real ride.`; }
  }
  apply(LADDER[best.rung].q); await frame.complete?.(); await settle(r); o.progress?.(1, LADDER[best.rung].name);
  return { ...best, name: LADDER[best.rung].name, fps: Math.round(1000 / best.ms), text, steps, backend: (r.backend as any).isWebGPUBackend ? 'WebGPU' : 'WebGL', pixels: [r.domElement.width, r.domElement.height], when: Date.now(), tried };
}
