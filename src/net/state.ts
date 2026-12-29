// Saves and restores the exact state of a ride: for corrections from the server, for coming back after a broken connection, and for tests.
// The world itself is never saved. It follows from the map and the seed; only what the rider changed in it is written down.
import type { Sim } from '../sim/rider.ts';
import type { Scorer } from '../sim/score.ts';
import type { Feature } from '../sim/world.ts';
import { SIGNATURES } from '../data/tricks.ts';

/** Fixed for the whole ride, or worked out again in every step. */
const FIXED = new Set(['map', 'path', 'world', 'waves', 'tun', 'cls', 'free', 'rng', 'landHelp', 'events', 'fresh', 'hard', 'hardN', 'monster', 'eventsOn', 'respawnAfter']);
/** Things of the world the rider holds on to: saved by their number. */
const LINKS = new Set(['rail', 'over', 'beside', 'railSkip']);
/** How far around the boat the world is compared, metres. Nothing farther back can matter again. */
const BACK = 70, AHEAD = 60;

export interface SavedSim { v: Record<string, number | string | boolean | null>; o: Record<string, unknown>; links: Record<string, number>; sig: string; /** numbers of the things already hit or picked up near the rider */ done: number[]; gaps: [number, number][] }

export function saveSim(sim: Sim): SavedSim {
  const s = sim as unknown as Record<string, unknown>, out: SavedSim = { v: {}, o: {}, links: {}, sig: sim.sig?.id ?? '', done: [], gaps: [] };
  for (const k of Object.keys(s)) {
    if (FIXED.has(k) || k === 'sig') continue; const x = s[k];
    if (LINKS.has(k)) { out.links[k] = (x as Feature | null)?.id ?? 0; continue; }
    if (x === null || typeof x === 'number' || typeof x === 'string' || typeof x === 'boolean') out.v[k] = x; else if (typeof x === 'object') out.o[k] = structuredClone(x);
  }
  for (const f of sim.world.features) { if (f.d < sim.bd - BACK) continue; if (f.d > sim.bd + AHEAD) break; if (f.done) out.done.push(f.id); if (f.gap !== undefined && f.kind === 'solid') out.gaps.push([f.id, f.gap]); }
  return out;
}

/** Puts a saved state into a simulation of the same run (same map, seed and gear), whether it is new, ahead or behind. */
export function loadSim(sim: Sim, s: SavedSim): void {
  const t = sim as unknown as Record<string, unknown>, bd = s.v.bd as number; for (const f of sim.world.ensure(Math.max(bd, sim.bd))) sim.fresh.push(f);
  for (const k in s.v) t[k] = s.v[k];
  for (const k in s.o) { const from = s.o[k], to = t[k]; if (to && typeof to === 'object' && !Array.isArray(to) && !Array.isArray(from)) Object.assign(to, from); else t[k] = structuredClone(from); }
  const done = new Set(s.done), gaps = new Map(s.gaps), links = new Map<number, string[]>(); for (const k in s.links) { t[k] = null; const id = s.links[k]; if (id) links.set(id, [...(links.get(id) ?? []), k]); }
  for (const f of sim.world.features) { for (const k of links.get(f.id) ?? []) t[k] = f; if (f.d < bd - BACK || f.d > bd + AHEAD) continue; f.done = done.has(f.id); if (f.kind === 'solid') { if (gaps.has(f.id)) f.gap = gaps.get(f.id); else delete f.gap; } }
  sim.sig = SIGNATURES.find((x) => x.id === s.sig) ?? null; t.hardN = 0; sim.events.length = 0;
}

export interface SavedScore { v: Record<string, number | string>; s: Record<string, unknown>; counts: [string, number][]; items: number[]; names: string[]; done: number; banked: number }
const PLAIN = ['combo', 'mult', 'hold', 'last', 'lastPts', 'lastGrade', 'lastWhy', 'lastT', 'lost', 'boost', 'plain'] as const;
export function saveScore(c: Scorer): SavedScore {
  const a = c as unknown as Record<string, number | string>, v: Record<string, number | string> = {}; for (const k of PLAIN) v[k] = a[k];
  return { v, s: structuredClone(c.s) as unknown as Record<string, unknown>, counts: [...c.counts], items: [...c.itemSet], names: [...c.comboNames], done: c.done.length, banked: c.banked.length };
}
/** The lists of tricks for the display stay the player's own; they are only cut back to where the saved moment was. */
export function loadScore(c: Scorer, s: SavedScore): void {
  const a = c as unknown as Record<string, unknown>; for (const k of PLAIN) a[k] = s.v[k];
  Object.assign(c.s, structuredClone(s.s)); c.counts = new Map(s.counts); c.itemSet = new Set(s.items); c.comboNames = [...s.names]; if (c.done.length > s.done) c.done.length = s.done; if (c.banked.length > s.banked) c.banked.length = s.banked;
}
