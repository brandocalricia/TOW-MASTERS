// Goals in words the player can act on: their own keys in the text, what is counted, and the sign that points at what is coming up during a ride.
import { h, fill, num, type Kid } from './dom.ts';
import { keyEl, type Hud } from './hud.ts';
import { keyLabel, type Bindings } from '../game/input.ts';
import { COLLECT, spotFile, type Goal } from '../data/goals.ts';
import { goalProgress } from '../game/progress.ts';
import type { Save } from '../game/save.ts';
import type { RunFacts } from '../game/facts.ts';
import type { Action } from '../data/tricks.ts';
import type { Sim } from '../sim/rider.ts';
import type { Feature } from '../sim/world.ts';
import type { MapId } from '../data/maps.ts';

const GRAB: Action[] = ['gUp', 'gDown', 'gLeft', 'gRight'];
/** Puts the player's own keys where the text says {left}, {jump} or {grab}. */
export function keyText(text: string, b: Bindings): Kid[] {
  return text.split(/\{(\w+)\}/).map((t, i): Kid => (i % 2 === 0 ? t : t === 'grab' ? ['any of ', h('span', { class: 'keyset' }, GRAB.map((a) => keyEl(keyLabel(b[a]))))] : keyEl(keyLabel(b[t as Action]))));
}
export const goalText = (g: Goal, b: Bindings): Kid[] => keyText(g.text, b);
export const spotImg = (place: string) => h('img', { src: `${import.meta.env.BASE_URL}spots/${spotFile(place)}`, alt: place, loading: 'lazy' });
/** "3 of 5 lost lures", "4,200 of 5,000 points". */
export function countText(g: Goal, q: [number, number]): string {
  const unit = g.unit ?? (g.req.k === 'items' ? COLLECT[g.map].many : g.req.k === 'stat' && g.req.stat === 'score' ? 'points' : ''); return unit === 'combo' ? `Combo x${q[0]} of x${q[1]}` : `${num(q[0])} of ${num(q[1])} ${unit}`.trim();
}
/** What to press at a named place, short enough to read at speed. */
const DO: Record<string, string> = { spin360: 'Turn all the way round: hold {left} or {right}', grab: 'Hold {grab} in the air', flip: 'Flip: hold {fwd} or {back}', cork: 'Flip and turn: hold {back} and {left}', flipgrab: 'Flip and hold your board', flip2: 'Two flips: hold {fwd} or {back} at once', sig: 'Full Flow? Press {sig} in the air', rail: 'Hop on: {jump}', item: 'Ride over it to pick it up' };

const SEE = 9, LAST = 1.1;
/** Watches the water ahead for whatever the open goals need, and counts along. Nothing is built while a sign stays the same. */
export class Guide {
  private hud: Hud; private spots = new Map<string, Goal>(); private rail: Goal | null = null; private item: Goal | null = null; private have = new Set<number>(); private counted: { g: Goal; last: number }[] = []; private binds!: Bindings;
  private wait = 0; private id = -1; private from = 1; private rails = 0; private note = 0; private side = 9; private arrow = h('i', { class: 'arrow', html: '<svg viewBox="0 0 40 40"><path d="M20 3L37 23H27V37H13V23H3Z"/></svg>' }); private near = h('i'); private box: HTMLElement;
  constructor(hud: Hud) { this.hud = hud; this.box = hud.part('ahead'); this.hide(); }
  start(goals: Goal[], s: Save, f: RunFacts, b: Bindings) {
    this.binds = b; this.spots.clear(); this.rail = this.item = null; this.counted.length = 0; this.rails = 0; this.have = new Set(s.items[f.map] ?? []); this.hide();
    for (const g of goals) { if (s.goals.includes(g.id)) continue; if (g.req.k === 'spot') this.spots.set(g.req.spot, g); else if (g.req.k === 'count' && g.req.tag === 'rail') this.rail = g; else if (g.req.k === 'items') this.item = g; if (g.req.k === 'count' || (g.req.k === 'stat' && ['maxMult', 'nears', 'perfects'].includes(g.req.stat))) this.counted.push({ g, last: g.req.k === 'stat' && g.req.stat === 'maxMult' ? 2 : 0 }); }
  }
  done(g: Goal) { if (g.req.k === 'spot') this.spots.delete(g.req.spot); if (g === this.rail) this.rail = null; if (g === this.item) this.item = null; this.counted = this.counted.filter((c) => c.g !== g); this.hide(); }
  picked(v: number) { this.have.add(v); this.hide(); }
  /** After something happened: has one of the counted goals moved on? */
  count(s: Save, f: RunFacts) { for (const c of this.counted) { const q = goalProgress(c.g, s, f); if (!q || q[0] <= c.last || q[0] >= q[1]) continue; c.last = q[0]; if (this.id >= 0) continue; fill(this.box, h('div', { class: 'tm-panel ink' }, h('b', null, c.g.name), h('span', null, countText(c.g, q)))); this.box.style.opacity = '1'; this.note = 2; } }
  hide() { this.id = -1; this.note = 0; this.box.style.opacity = '0'; }
  private wants(f: Feature): Goal | null { if (f.done) return null; if (f.kind === 'ramp' && f.spot) return this.spots.get(f.spot) ?? null; if (f.kind === 'item') return this.item && !this.have.has(f.variant) ? this.item : null; return f.kind === 'rail' && this.rail && (this.rails < 3 || f.id === this.id) ? this.rail : null; }
  tick(sim: Sim, dt: number) {
    if (this.note > 0 && (this.note -= dt) <= 0) this.hide(); if ((this.wait -= dt) > 0) return; this.wait = 0.08;
    let hit: Feature | null = null, goal: Goal | null = null; const reach = sim.speed * SEE;
    if (sim.mode !== 'fall') for (const f of sim.world.features) { const a = f.d - f.len / 2 - sim.d; if (a > reach) break; if (a < sim.speed * LAST * 0.4) continue; const g = this.wants(f); if (g && (!hit || (goal!.req.k === 'count' && g.req.k !== 'count'))) { hit = f; goal = g; } }
    if (!hit || !goal) { if (this.id >= 0) this.hide(); return; } const a = hit.d - hit.len / 2 - sim.d;
    if (hit.id !== this.id) { this.id = hit.id; this.note = 0; this.from = Math.max(20, a); this.side = 9; if (hit.kind === 'rail') this.rails++; this.build(hit, goal); }
    const du = hit.u - sim.u, side = Math.abs(du) < 1.8 ? 0 : du > 0 ? 1 : -1; if (side !== this.side) { this.side = side; this.arrow.style.transform = `rotate(${side * 78}deg)`; } this.near.style.transform = `scaleX(${Math.min(1, Math.max(0, 1 - a / this.from)).toFixed(3)})`;
  }
  private build(f: Feature, g: Goal) {
    const place = g.req.k === 'spot' ? g.req.spot : f.kind === 'rail' ? f.spot || 'Rail' : '', name = f.kind === 'item' ? cap(COLLECT[g.map as MapId].one) : place, todo = DO[f.kind === 'item' ? 'item' : g.req.k === 'spot' ? g.req.tag : 'rail'] ?? '';
    fill(this.box, h('div', { class: 'tm-panel yellow' }, this.arrow, g.place && f.kind !== 'item' && spotImg(place === 'Rail' ? g.place : place), h('div', null, h('b', null, `${name} ahead`), h('span', null, keyText(todo, this.binds)), h('div', { class: 'meter' }, this.near)))); this.box.style.opacity = '1';
  }
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
