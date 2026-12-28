// Learn by doing: one skill at a time. Every step waits until it works, shows the key, and helps when it takes too long.
import { h, type Kid } from './dom.ts';
import { keyEl, type Hud } from './hud.ts';
import { keyLabel, type Bindings } from '../game/input.ts';
import type { Action } from '../data/tricks.ts';
import type { Sim, SimEvent } from '../sim/rider.ts';
import type { Feature } from '../sim/world.ts';

interface Step { title: string; keys: Action[]; join?: string; text: string; hint: string; need: number; bring?: 'rail' | 'solid' | 'ramp'; tick?: (s: Sim, dt: number, t: Tutorial) => number; on?: (e: SimEvent, s: Sim, t: Tutorial) => number }
const good = (e: SimEvent) => e.t === 'land' && e.trick.grade !== 'sketchy' && e.trick.air > 0.35;
const STEPS: Step[] = [
  { title: 'Steer', keys: ['left', 'right'], join: 'and', text: 'Swing out to the left, then to the right.', hint: 'Hold the key down until you are outside the white wake.', need: 2, tick: (s, _d, t) => { if (s.u < -4.5 && !(t.mem & 1)) { t.mem |= 1; return 1; } if (s.u > 4.5 && !(t.mem & 2)) { t.mem |= 2; return 1; } return 0; } },
  { title: 'Cut for speed', keys: ['left', 'right'], join: 'or', text: 'Go far out to one side, then cut hard back across.', hint: 'Go right to the edge first. The rope pulls tight and throws you back.', need: 1, tick: (s, _d, t) => { if (Math.abs(s.u) > 8) t.mem = Math.sign(s.u); return t.mem && s.u * t.mem < 1.5 && Math.abs(s.vu) > 4.5 ? 1 : 0; } },
  { title: 'Pop', keys: ['jump'], text: 'Hold it as you come in, let go on top of the wake.', hint: 'The wake is the raised line of water behind the boat. Let go just as you climb it.', need: 2, on: (e) => (e.t === 'pop' && e.v > 2.6 ? 1 : 0) },
  { title: 'Land it', keys: ['jump'], text: 'Jump again and touch nothing else until you land.', hint: 'Point straight and wait. Cutting in faster gives you more air.', need: 1, on: (e) => (good(e) ? 1 : 0) },
  { title: 'Grab the board', keys: ['gUp', 'gDown', 'gLeft', 'gRight'], text: 'Hold any arrow in the air. Let go before you land.', hint: 'Press the arrow right after you leave the water, and let go on the way down.', need: 1, on: (e) => (e.t === 'land' && e.trick.grabs.length ? 1 : 0) },
  { title: 'Spin', keys: ['left', 'right'], join: 'or', text: 'Hold it in the air for a 180. Let go and it finishes by itself.', hint: 'Start turning the moment you are in the air. A short hold is enough.', need: 1, on: (e) => (good(e) && e.t === 'land' && Math.abs(e.trick.spin) >= 180 ? 1 : 0) },
  { title: 'Combo', keys: ['gDown'], text: 'Land a trick, then hold this on the water to link it to the next one.', hint: 'You have about a second and a half between tricks. The arrow keys keep the combo alive.', need: 1, tick: (_s, _d, t) => (t.mult() >= 2 ? 1 : 0) },
  { title: 'Ride a rail', keys: ['jump'], text: 'Get behind the rail and hop onto it.', hint: 'Get straight behind the rail, let go of the jump just before it starts. On top, tap left and right to balance.', need: 1, bring: 'rail', on: (e) => (e.t === 'railoff' && !e.fell && e.time > 0.25 ? 1 : 0) },
  { title: 'Dodge', keys: ['left', 'right'], join: 'or', text: 'Steer around three obstacles.', hint: 'Look past the boat, not at your feet. Move early.', need: 3, bring: 'solid', on: (e, _s, t) => { if (e.t === 'fall') t.count = 0; return 0; }, tick: (s, _d, t) => t.passed(s) },
];
export class Tutorial {
  mem = 0; count = 0; mult: () => number = () => 0; private i = 0; private t = 0; private wait = 0; private placedAt = -1; private mine: Feature[] = []; private hinted = false; private side = ''; done: () => void = () => {}; readonly hud: Hud; readonly bind: Bindings; onStep: () => void = () => {};
  constructor(hud: Hud, bind: Bindings) { this.hud = hud; this.bind = bind; }
  start() { this.i = 0; this.begin(); }
  private begin() { this.mem = 0; this.count = 0; this.t = 0; this.hinted = false; this.placedAt = -1; this.mine = []; this.side = ''; this.draw(''); }
  private draw(extra: Kid) {
    const s = STEPS[this.i], keys: Kid[] = []; s.keys.forEach((k, i) => { if (i && s.join) keys.push(s.join); keys.push(keyEl(keyLabel(this.bind[k]))); });
    this.hud.teach(h('h2', null, s.title), h('div', { class: 'keys' }, keys), h('div', null, this.hinted ? s.hint : s.text), this.side && h('div', { style: 'font-weight:800' }, `It is coming up on the ${this.side}.`), extra, h('div', { class: 'bar' }, h('i', { style: `transform:scaleX(${(this.i + this.count / s.need) / STEPS.length});display:block;height:100%;background:var(--pink);transform-origin:0 50%` })));
  }
  event(e: SimEvent, s: Sim) { const st = STEPS[this.i]; if (st && !this.wait) this.got(st.on?.(e, s, this) ?? 0); }
  private got(n: number) { if (!n) return; this.count += n; this.t = 0; if (this.count >= STEPS[this.i].need) { this.wait = 1.1; this.hud.teach(h('h2', null, ['Nice.', 'That is it.', 'Clean.', 'You have got it.'][this.i % 4])); this.onStep(); } else this.draw(''); }
  tick(s: Sim, dt: number) {
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) { this.wait = 0; this.i++; if (this.i >= STEPS.length) { this.hud.teach(); this.done(); } else this.begin(); } return; }
    const st = STEPS[this.i]; if (!st) return; this.t += dt; if (!this.hinted && this.t > 9) { this.hinted = true; this.draw(''); }
    if (st.bring) this.bring(st.bring, s); this.got(st.tick?.(s, dt, this) ?? 0);
  }
  private bring(k: 'rail' | 'solid' | 'ramp', s: Sim) {
    if (this.placedAt > s.d - 6) return; const d = s.bd + 45, side = s.u >= 0 ? 1 : -1, f = (kind: Feature['kind'], skin: string, o: Partial<Feature>): Feature => ({ id: 900000 + Math.round(d * 10) + this.mine.length, kind, skin, d, u: side * 6, y: 0, len: 0, w: 0, h: 0, r: 0, rate: 0, variant: 1, spot: '', done: false, ...o });
    const add: Feature[] = k === 'rail' ? [f('rail', s.map.rail, { len: 26, w: 1.5, h: 1.05, u: side * 6 })] : [0, 1, 2].map((i) => f('solid', 'buoy', { d: d + i * 26, u: (i % 2 ? -side : side) * 4, r: 0.55, h: 1.5, id: 900100 + Math.round(d * 10) + i }));
    const lo = add[0].d - 30, hi = add[add.length - 1].d + 30; s.world.features = s.world.features.filter((x) => x.d < lo || x.d > hi || x.kind === 'coin').concat(add).sort((a, b) => a.d - b.d); for (const x of add) s.fresh.push(x); this.mine = add; this.placedAt = add[add.length - 1].d; const where = k === 'rail' ? (side > 0 ? 'right' : 'left') : ''; if (where !== this.side) { this.side = where; this.draw(''); }
  }
  passed(s: Sim): number { let n = 0; for (let i = this.mine.length - 1; i >= 0; i--) if (this.mine[i].d < s.d - 1.2) { this.mine.splice(i, 1); if (s.mode !== 'fall') n++; } return n; }
}
