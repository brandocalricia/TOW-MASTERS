// Turns what the Scorer recorded into plain facts that goals, the Trick Book and the payout read.
import type { Scorer, RunStats, TrickDone } from '../sim/score.ts';
import { TRICK_BOOK } from '../data/tricks.ts';
import type { MapId } from '../data/maps.ts';
import type { BoatId, RideId } from '../data/gear.ts';

export interface RunFacts {
  map: MapId; ride: RideId; boat: BoatId; hour: number; free: boolean; stats: RunStats;
  /** trick book id -> times landed and best points */
  book: Record<string, { n: number; best: number }>;
  /** named spot -> tags landed there */
  spots: Record<string, string[]>;
  tags: Record<string, number>; items: number[];
}

/** Trick Book entries this trick counts for. Direction follows the name on screen, so a switch trick counts for what you read. */
export function bookIds(t: TrickDone): string[] {
  if (!t.air) return [t.key === 'rail' ? 'rail' : t.key];
  const a = t.air, out: string[] = [], deg = Math.abs(a.spin);
  if (deg && !a.flip) out.push((/Frontside/.test(t.name) ? 'fs' : 'bs') + deg);
  if (a.flip) for (const b of TRICK_BOOK) if (b.match.flip === a.flip && (b.match.spin ? Math.abs(b.match.spin) : 0) === deg) out.push(b.id);
  for (const g of a.grabs) out.push(g.id);
  if (a.passes) out.push('pass'); if (a.passes >= 2) out.push('pass2');
  if (a.sig) out.push(a.sig.id);
  if (a.fromRail && deg >= 180) out.push('railspin');
  return out;
}
/** A lesson asks for keys, not for a stance: after a half turn the same keys give the same trick under its other name. */
export const taught = (t: TrickDone, id: string): boolean => { const ids = bookIds(t); return ids.includes(id) || (!!t.air?.switched && ids.includes(id.startsWith('fs') ? 'bs' + id.slice(2) : id.startsWith('bs') ? 'fs' + id.slice(2) : '')); };
export function tagsOf(t: TrickDone): string[] {
  const out = bookIds(t), a = t.air;
  if (!a) return out;
  const deg = Math.abs(a.spin), n = Math.abs(a.flip);
  out.push('air'); for (const s of [180, 360, 540, 720, 900, 1080]) if (deg >= s) out.push('spin' + s); if (deg % 360 === 180) out.push('halfturn');
  if (n) out.push('flip'); if (n > 1) out.push('flip2'); if (n && deg) out.push('cork');
  if (a.grabs.length) out.push('grab'); if (n && a.grabs.length) out.push('flipgrab');
  if (a.sig) out.push('sig'); if (a.switched) out.push('switch'); if (a.grade === 'perfect') out.push('perfect');
  return out;
}
export class FactTracker {
  private seen = 0; readonly f: RunFacts; private readonly sc: Scorer;
  constructor(sc: Scorer, meta: { map: MapId; ride: RideId; boat: BoatId; hour: number; free: boolean }) {
    this.sc = sc; this.f = { ...meta, stats: sc.s, book: {}, spots: {}, tags: {}, items: [] };
  }
  /** Takes in tricks landed since the last call. Cheap when nothing happened. Returns book ids that are new in this run. */
  pull(): string[] {
    const fresh: string[] = [], f = this.f;
    for (; this.seen < this.sc.done.length; this.seen++) {
      const t = this.sc.done[this.seen];
      for (const id of bookIds(t)) { const b = f.book[id]; if (b) { b.n++; b.best = Math.max(b.best, t.pts); } else { f.book[id] = { n: 1, best: t.pts }; fresh.push(id); } }
      const tags = tagsOf(t); for (const g of tags) f.tags[g] = (f.tags[g] ?? 0) + 1;
      if (t.spot) { const s = (f.spots[t.spot] ??= []); for (const g of tags) if (!s.includes(g)) s.push(g); }
    }
    if (f.items.length !== this.sc.itemSet.size) f.items = [...this.sc.itemSet];
    return fresh;
  }
}
