import { FLIP_PTS, GRABS, PASS_PTS, RAIL_PTS, SURFACE, spinPts } from '../data/tricks.ts';
import type { AirTrick, SimEvent, Sim } from './rider.ts';

export interface Scored { name: string; key: string; base: number; pts: number }

/** Spin side: turning toward the boat first is frontside. Riding switch mirrors it. */
export function trickName(a: AirTrick): string {
  const deg = Math.abs(a.spin), parts: string[] = [];
  if (a.sig) parts.push(a.sig.name);
  const n = Math.abs(a.flip), mult = ['', '', 'Double ', 'Triple ', 'Quad '][Math.min(4, n)];
  if (n && deg >= 180) parts.push(`${mult}${a.flip < 0 ? 'Cork' : 'Misty'} ${deg}`);
  else {
    if (n) parts.push(`${mult}${a.flip < 0 ? 'Back Flip' : 'Front Flip'}`);
    if (deg) parts.push(`${(a.spin < 0) !== a.switched ? 'Frontside' : 'Backside'} ${deg}`);
  }
  for (const g of a.grabs) parts.push(GRABS[g.id].name);
  if (a.passes) parts.push(a.passes > 1 ? `Handle Pass x${a.passes}` : 'Handle Pass');
  if (!parts.length) return a.air > 0.75 ? 'Straight Air' : '';
  return (a.switched ? 'Switch ' : '') + parts.join(' ');
}
export function trickPoints(a: AirTrick): number {
  const n = Math.abs(a.flip);
  let p = spinPts(a.spin) + (n ? FLIP_PTS * (n + (n > 1 ? 0.5 * (n - 1) : 0)) : 0) + (n && a.spin ? 150 : 0);
  for (const g of a.grabs) p += GRABS[g.id].pts + Math.round(g.t * 140);
  p += a.passes * PASS_PTS + (a.sig ? a.sig.pts : 0);
  if (a.switched && p) p *= 1.1;
  if (a.wakeToWake) p += 60;
  if (a.air > 0.75) p += Math.round(40 * a.air * a.air);
  return Math.round(p);
}
export const REPEAT = [1, 0.75, 0.5, 0.25];

export interface RunStats {
  score: number; bestCombo: number; bestTrick: string; bestTrickPts: number; longestAir: number; coins: number; tricks: number; perfects: number;
  nears: number; items: number; rails: number; surfaceTime: number; railTime: number; spins: number; flips: number; grabs: number; sigs: number; saves: number; distance: number; time: number; maxMult: number; secrets: string[]; shows: string[]; topSpeed: number; passes: number; switchTricks: number; longestJump: number; kinds: number;
}
export interface TrickDone { name: string; key: string; pts: number; grade: string; air: AirTrick | null; spot: string; extra: string }

export class Scorer {
  combo = 0; mult = 0; hold = 0; last = ''; lastPts = 0; lastGrade = ''; /** what to do better, when the reason is known */ lastWhy = ''; lastT = 0; /** when a landing last went wrong over a held grab, and what it cost */ heldT = -99; heldLost = 0; comboNames: string[] = [];
  counts = new Map<string, number>();
  itemSet = new Set<number>();
  done: TrickDone[] = [];
  banked: number[] = []; lost = 0;
  s: RunStats = { score: 0, bestCombo: 0, bestTrick: '', bestTrickPts: 0, longestAir: 0, coins: 0, tricks: 0, perfects: 0, nears: 0, items: 0, rails: 0, surfaceTime: 0, railTime: 0, spins: 0, flips: 0, grabs: 0, sigs: 0, saves: 0, distance: 0, time: 0, maxMult: 0, secrets: [], shows: [], topSpeed: 0, passes: 0, switchTricks: 0, longestJump: 0, kinds: 0 };
  readonly rideBonus: number;
  /** 2 while the score boost runs, else 1. */
  boost = 1;
  /** The part of the combo earned without the boost. It is doubled if the combo is banked while the boost runs, so nothing is ever doubled twice. */
  private plain = 0;
  /** What the combo would bring right now, before its multiplier. */
  get worth() { return this.combo + (this.boost > 1 ? this.plain : 0); }
  private see(sim: Sim) { this.boost = sim.power === 'boost' ? 2 : 1; }
  /** Points that go straight to the score. */
  private pay(n: number) { this.s.score += n * this.boost; }
  constructor(rideBonus = 1) { this.rideBonus = rideBonus; }

  private add(name: string, key: string, base: number, grade: string, air: AirTrick | null, spot: string, extra = '') {
    const n = this.counts.get(key) ?? 0; this.counts.set(key, n + 1);
    const pts = Math.round(base * REPEAT[Math.min(3, n)] * this.rideBonus) * this.boost;
    this.combo += pts; if (this.boost === 1) this.plain += pts; this.mult++; this.hold = 1.5; this.last = name; this.lastPts = pts; this.lastGrade = grade; this.lastT = this.s.time; this.comboNames.push(name);
    this.s.tricks++; this.s.maxMult = Math.max(this.s.maxMult, this.mult); this.s.kinds = this.counts.size;
    if (pts > this.s.bestTrickPts) { this.s.bestTrickPts = pts; this.s.bestTrick = name; }
    this.done.push({ name, key, pts, grade, air, spot, extra });
  }
  private bank() {
    if (this.mult > 0) { const v = Math.round(this.worth * this.mult); this.s.score += v; this.s.bestCombo = Math.max(this.s.bestCombo, v); this.banked.push(v); }
    this.clear();
  }
  private clear() { this.combo = this.plain = 0; this.mult = 0; this.hold = 0; this.comboNames = []; }

  handle(e: SimEvent, sim: Sim) {
    const s = this.s, speedBonus = 1 + Math.max(0, sim.speed - 10) * 0.022;
    this.see(sim);
    switch (e.t) {
      case 'land': {
        const a = e.trick; s.longestAir = Math.max(s.longestAir, a.air); s.longestJump = Math.max(s.longestJump, a.dist);
        if (a.grade === 'sketchy') { this.lost = Math.round(this.worth * this.mult); this.clear(); this.lastGrade = 'sketchy'; this.lastWhy = a.held ? 'Let go of the arrow before you land' : ''; if (a.held) { this.heldT = s.time; this.heldLost = this.lost; } this.lastT = s.time; return; }
        if (a.grade === 'perfect') s.perfects++;
        const name = trickName(a);
        if (!name) return;
        if (a.spin) s.spins++; if (a.flip) s.flips++; if (a.sig) s.sigs++; s.grabs += a.grabs.length; s.passes += a.passes; if (a.switched) s.switchTricks++;
        const key = name.replace(/^Switch /, '');
        this.add(name, key, trickPoints(a) * (a.grade === 'perfect' ? 1.25 : 1) * speedBonus, a.grade, a, a.spot, a.fromRail ? 'railspin' : '');
        break;
      }
      case 'surface': s.surfaceTime += e.time; this.add(SURFACE[e.id].name, e.id, (SURFACE[e.id].pts + Math.min(e.time, 3) * 90) * speedBonus, 'clean', null, e.spot, e.id); break;
      case 'railoff': s.railTime += e.time; if (e.fell) { this.lost = Math.round(this.worth * this.mult); this.clear(); break; } if (e.time > 0.15) { s.rails++; this.add('Rail Slide', 'rail', (RAIL_PTS + e.time * 170) * speedBonus, 'clean', null, e.spot, 'rail'); } break;
      case 'near': s.nears++; if (this.mult) { this.combo += 40 * this.boost; if (this.boost === 1) this.plain += 40; this.hold = Math.max(this.hold, 0.8); } else this.pay(40); break;
      case 'coin': s.coins += e.n; break;
      case 'item': if (!this.itemSet.has(e.variant)) { this.itemSet.add(e.variant); s.items = this.itemSet.size; } break;
      case 'secret': if (!s.secrets.includes(e.area)) s.secrets.push(e.area); this.pay(2500); break;
      case 'show': if (!s.shows.includes(e.id)) s.shows.push(e.id); break;
      case 'saved': s.saves++; break;
      case 'smash': this.pay(150); break;
      case 'fall': this.lost = Math.round(this.worth * this.mult); this.clear(); break;
    }
  }
  tick(sim: Sim, dt: number) {
    this.s.time += dt; this.s.distance = sim.distance; this.s.topSpeed = sim.topSpeed; this.see(sim);
    if (this.mult === 0) return;
    // Air, rails and surface tricks keep the combo alive. Clean riding counts it down and banks it.
    if (sim.mode === 'water' && !sim.surface) { this.hold -= dt; if (this.hold <= 0) this.bank(); }
  }
  finish() { /* an unbanked combo is lost in a fall; quitting a run banks it */ this.bank(); }
}
