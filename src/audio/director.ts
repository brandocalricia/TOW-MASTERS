// Decides whether the driver talks and which line it is. No sound in here, so tests can run it for hours in a second.
import { LINES, type Line, type LineTag } from '../data/lines.ts';
import type { DriverId } from './audio.ts';

/** p: 3 interrupts chatter, 2 must be said soon, 1 normal, 0 filler. chance: at medium talkativeness. cool: seconds before the same tag again. */
interface Rule { p: 0 | 1 | 2 | 3; chance: number; cool: number }
const R = (p: Rule['p'], chance: number, cool: number): Rule => ({ p, chance, cool });
export const RULES: Record<LineTag, Rule> = {
  start: R(2, 0.8, 20), respawn: R(1, 0.45, 25), bigair: R(1, 0.55, 14), perfect: R(1, 0.45, 18), combo: R(2, 0.7, 20), signature: R(3, 0.95, 8), nearmiss: R(1, 0.4, 20),
  hazard: R(2, 0.5, 26), hazardL: R(2, 0.5, 26), hazardR: R(2, 0.5, 26), rail: R(1, 0.45, 22), sketchy: R(1, 0.45, 18), saved: R(1, 0.7, 16),
  'fall:solid': R(3, 0.95, 2), 'fall:landing': R(3, 0.95, 2), 'fall:wobble': R(3, 0.95, 2), 'fall:signature': R(3, 0.95, 2), 'fall:rail': R(3, 0.95, 2),
  record: R(3, 1, 5), goal: R(2, 0.8, 10), secret: R(3, 1, 5), show: R(2, 0.8, 30), monster: R(3, 1, 12), monsterfight: R(3, 1, 12), rareevent: R(3, 1, 10),
  'map:pine': R(2, 1, 60), 'map:coral': R(2, 1, 60), 'map:redrock': R(2, 1, 60), 'map:neon': R(2, 1, 60), 'map:glacier': R(2, 1, 60), 'map:sunken': R(2, 1, 60), 'map:storm': R(2, 1, 60),
  rain: R(1, 0.8, 120), snow: R(1, 0.8, 120), fog: R(1, 0.8, 120), wind: R(1, 0.8, 120), squall: R(1, 0.8, 90), night: R(1, 0.8, 150), golden: R(1, 0.8, 200), idle: R(0, 1, 16),
  power: R(1, 0.35, 40), shield: R(2, 0.8, 20), smash: R(1, 0.5, 30),
};
/** When a tag has nothing fresh left, one of these may stand in. */
const FALLBACK: Partial<Record<LineTag, LineTag>> = { 'fall:wobble': 'fall:landing', 'fall:signature': 'fall:landing', 'fall:rail': 'fall:landing', hazardL: 'hazard', hazardR: 'hazard' };
export const NO_REPEAT = 600;
/** clean: no swearing. medium: some. wild: the Unhinged set, adults only. */
export type Lang = 'clean' | 'medium' | 'wild';
export interface Pick { line: Line; id: string; text: string; interrupt: boolean }

export class Director {
  driver: DriverId = 'earl'; on = true; lang: Lang = 'clean';
  /** 0 = only the big moments, 0.5 = normal, 1 = never shuts up */
  frequency = 0.5;
  /** when the line now playing ends, and how important it is */
  until = -99; level = 0;
  private last = -99; private said = new Map<string, number>(); private tags = new Map<LineTag, number>(); private rnd: () => number;
  private by = new Map<string, Line[]>(); private wild = new Map<string, Line[]>();
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; for (const l of LINES) { const k = l.driver + l.tag; const a = this.by.get(k); if (a) a.push(l); else this.by.set(k, [l]); } }
  gap(p: number) { const f = this.frequency; return p >= 3 ? 1.2 : p === 2 ? 6 - 4 * f : p === 1 ? 17 - 13 * f : 34 - 26 * f; }
  /** Hands over the Unhinged lines; until then, and for a tag that has none, medium lines are used. */
  addWild(lines: readonly Line[]) { this.wild.clear(); for (const l of lines) { const k = l.driver + l.tag, a = this.wild.get(k); if (a) a.push(l); else this.wild.set(k, [l]); } }
  /** The recordings of one Unhinged part cannot be fetched: medium lines take their place. */
  dropWild(who: DriverId, part: number) { for (const [k, a] of this.wild) if (a[0].driver === who && a[0].part === part) this.wild.delete(k); }
  get hasWild() { return this.wild.size > 0; }
  lines(tag: LineTag, who: DriverId = this.driver): readonly Line[] { const k = who + tag; return (this.lang === 'wild' ? this.wild.get(k) : undefined) ?? this.by.get(k) ?? []; }

  /** Ask for a line at time now (seconds, any clock that only goes up). Returns null when silence is better. */
  ask(tag: LineTag, now: number, sure = false): Pick | null {
    const r = RULES[tag]; if (!this.on || !r) return null;
    const busy = now < this.until;
    if (busy && !(r.p === 3 && this.level < 2)) return null;
    if (now - Math.max(this.last, this.until) < this.gap(r.p) && !busy) return null;
    if (now - (this.tags.get(tag) ?? -1e9) < r.cool) return null;
    const c = r.chance >= 1 ? 1 : Math.min(1, r.chance * (r.p >= 3 ? 1 : 0.35 + 1.3 * this.frequency));
    if (!sure && this.rnd() > c) { if (r.p < 2) this.tags.set(tag, now - r.cool * 0.8); return null; }
    let line = this.fresh(tag, now); if (!line && FALLBACK[tag]) line = this.fresh(FALLBACK[tag]!, now);
    if (!line) return null;
    this.said.set(line.id, now); this.tags.set(tag, now); this.last = now; this.level = r.p;
    const c2 = this.lang === 'clean' && line.clean !== null;
    return { line, id: c2 ? line.id + 'c' : line.id, text: c2 ? line.clean! : line.text, interrupt: busy };
  }
  /** Tell the director how long the chosen line lasts. */
  playing(now: number, seconds: number) { this.until = now + seconds; }
  private fresh(tag: LineTag, now: number): Line | null {
    const l = this.lines(tag); let n = 0, old = Infinity;
    for (const x of l) { const t = this.said.get(x.id); if (t !== undefined && now - t < NO_REPEAT) continue; const age = t === undefined ? -1e9 : t; if (age < old - 1) { old = age; n = 1; } else if (Math.abs(age - old) <= 1) n++; }
    if (!n) return null;
    let k = Math.floor(this.rnd() * n);
    for (const x of l) { const t = this.said.get(x.id); if (t !== undefined && now - t < NO_REPEAT) continue; const age = t === undefined ? -1e9 : t; if (Math.abs(age - old) <= 1 && k-- === 0) return x; }
    return null;
  }
}
