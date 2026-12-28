// The sea monster encounter. It clears a stretch of water ahead, lays its body across it as ramps and rails, then leaves.
// Pure logic: render/monster.ts draws the body along these features. Always survivable: at most one solid at a time, wide apart.
import { clamp, hash2, mulberry32 } from '../core/rng.ts';
import type { Feature, World } from './world.ts';

export const MONSTER = { tease: 130, /** metres between pieces, shortest and longest */ gap: [40, 54], /** seconds */ chase: [17, 31], solidR: 1.5 };
export type MonsterPhase = 'waiting' | 'tease' | 'chase' | 'done';
interface Host { bd: number; d: number; speed: number; mode: string; world: World; fresh: Feature[]; events: unknown[]; eventsOn: boolean }

export class Monster {
  phase: MonsterPhase = 'waiting'; /** where its body starts and ends, metres into the run */ from = 0; to = 0; /** places between its pieces where the neck may arch over the river */ gates: number[] = [];
  parts: Feature[] = []; hurt = false; readonly seed: number; /** 0..1, small to large: longer encounter, taller leaps */ readonly size: number; private readonly at: number; private readonly seconds: number;
  /** Fixed by its seed and the metre it wakes at, so every player and every replay gets the same encounter. */
  constructor(seed: number, at = 0, size = 0.5) { this.seed = seed; this.at = at; this.size = size; const r = mulberry32(hash2(seed, 0x77a1)); this.seconds = MONSTER.chase[0] + (MONSTER.chase[1] - MONSTER.chase[0]) * (0.35 * size + 0.65 * r()); }
  step(s: Host): void {
    if (this.phase === 'done') return;
    if (this.phase === 'waiting') {
      if (s.bd < this.at) return;
      const len = clamp(s.speed * this.seconds, 250, 640), a = s.bd + MONSTER.tease, b = a + len;
      // never on top of a showpiece: wait until the water ahead is free
      for (const f of s.world.ensure(s.bd, b + 120 - s.bd)) s.fresh.push(f);
      for (const f of s.world.features) if (f.kind === 'show' && f.d > a - 140 && f.d < b + 120) return;
      if (s.mode === 'fall') return;
      this.from = a; this.to = b; this.lay(s); this.phase = 'tease'; if (s.eventsOn) s.events.push({ t: 'monster', phase: 'tease' }); return;
    }
    if (s.mode === 'fall') this.hurt = true;
    if (this.phase === 'tease' && s.d > this.from - 45) { this.phase = 'chase'; if (s.eventsOn) s.events.push({ t: 'monster', phase: 'chase' }); }
    if (this.phase === 'chase' && s.d > this.to + 12) { this.phase = 'done'; if (s.eventsOn) s.events.push({ t: 'monster', phase: 'end', survived: !this.hurt }); }
  }
  private lay(s: Host) {
    const w = s.world, r = mulberry32(hash2(this.seed, 0x4d0e)); let id = 8_000_000 + Math.floor(this.from) * 40, side = r() < 0.5 ? -1 : 1;
    // what was there sinks out of the way
    for (let i = w.features.length - 1; i >= 0; i--) { const f = w.features[i]; if (f.d + f.len / 2 > this.from - 28 && f.d - f.len / 2 < this.to + 30 && f.kind !== 'item' && f.kind !== 'power' && f.kind !== 'secret') { f.hidden = true; w.features.splice(i, 1); } }
    const add = (kind: Feature['kind'], skin: string, d: number, u: number, p: Partial<Feature>) => { const f: Feature = { id: id++, kind, skin, d, u, y: 0, len: 0, w: 0, h: 0, r: 0, rate: 0, variant: Math.floor(r() * 997), spot: kind === 'coin' ? '' : 'Old Hollowback', done: false, ...p }; let k = w.features.length; while (k > 0 && w.features[k - 1].d > d) k--; w.features.splice(k, 0, f); s.fresh.push(f); if (kind !== 'coin') this.parts.push(f); };
    const coins = (d: number, u: number, n: number, y: number, arc: number) => { for (let i = 0; i < n; i++) add('coin', 'coin', d + i * 3.2, u, { y: 0.9 + y + arc * Math.sin((i / Math.max(1, n - 1)) * Math.PI), r: 0.9 }); };
    // ramps, rails and solids in an order of their own: never a solid first, last or twice in a row, never the same thing three times, at least one of each
    const n = Math.max(5, Math.round((this.to - 24 - this.from) / ((MONSTER.gap[0] + MONSTER.gap[1]) / 2))), kinds: number[] = []; let solids = 0;
    for (let i = 0; i < n; i++) { const p = kinds[i - 1], pp = kinds[i - 2]; let k = r() < 0.42 ? 0 : r() < 0.55 ? 1 : 2; if (k === 2 && (i === 0 || i === n - 1 || p === 2 || solids * 3 > i)) k = r() < 0.5 ? 0 : 1; if (k === p && k === pp) k = k ? 0 : 1; if (k === 2) solids++; kinds.push(k); }
    for (const k of [0, 1, 2]) if (!kinds.includes(k)) { const i = 1 + Math.floor(r() * (n - 2)); if (kinds[i - 1] !== k && kinds[i + 1] !== k) kinds[i] = k; }
    const step = (this.to - 24 - this.from) / n; let d = this.from;
    for (let i = 0; i < n; i++) {
      const k = kinds[i], u = side * (4.6 + r() * 3.4);
      if (k === 0) { add('ramp', 'monster', d, u, { len: 8.5, w: 4.4, h: 2.3 }); coins(d + 9, u, 5, 3, 2.2); }
      else if (k === 1) { const len = 22 + r() * 8; add('rail', 'monster', d + 4, u, { len, w: 0.9, h: 1.15 }); coins(d - 6, u, 5, 1.7, 0.2); }
      else { add('solid', 'monster', d + 2, u, { r: MONSTER.solidR, h: 7 }); coins(d - 8, -u, 6, 0, 0); }
      if (i > 0 && i < n - 1) this.gates.push(d + step / 2);
      side = r() < 0.7 ? -side : side; d += step * (0.92 + r() * 0.16);
    }
    for (let i = this.gates.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = this.gates[i]; this.gates[i] = this.gates[j]; this.gates[j] = t; }
  }
}
