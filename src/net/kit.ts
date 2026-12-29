// Turns what a player says they ride with into numbers. Used by the server, which never takes a number from a page: only names of things that exist.
import { BOATS, RIDES } from '../data/gear.ts';
import type { BoatStats } from '../data/stats.ts';
import type { Gear } from './match.ts';
import type { Kit } from './lobby.ts';

/** null: something in it does not exist, or a level is out of range. */
export function gearOf(k: Kit): Gear | null {
  const r = RIDES.find((x) => x.id === k?.ride), b = BOATS.find((x) => x.id === k?.boat); if (!r || !b || !k.levels || typeof k.levels !== 'object') return null;
  const boat = {} as BoatStats; for (const s of Object.keys(b.base) as (keyof BoatStats)[]) { const l = k.levels[s] ?? 0; if (!Number.isInteger(l) || l < 0 || l > 5) return null; boat[s] = Math.min(10, b.base[s] + l * b.perLevel); }
  return { ride: r.stats, cls: r.cls, bonus: r.bonus, boat };
}
/** One number for how strong the gear is, about 4 to 80. Only for finding fair opponents. */
export const strength = (g: Gear) => Object.values(g.boat).reduce((a, b) => a + b, 0) + Object.values(g.ride).reduce((a, b) => a + b, 0);
/** Looks are free, but not endless: this is all that is passed on to others. */
export const fitLook = (l: unknown): unknown => { try { const s = JSON.stringify(l); return s && s.length < 6000 ? l : null; } catch { return null; } };
/** A kit with nothing in it but what belongs there. null: it cannot be ridden. */
export const cleanKit = (k: Kit): Kit | null => { if (!gearOf(k)) return null; const l = k.levels, n = (x: unknown) => (typeof x === 'number' ? x : 0); return { ride: k.ride, boat: k.boat, levels: { engine: n(l.engine), ballast: n(l.ballast), tower: n(l.tower), hull: n(l.hull) }, look: fitLook(k.look) }; };
