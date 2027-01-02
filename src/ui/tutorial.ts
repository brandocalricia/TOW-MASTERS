// Learn by doing: one skill at a time. Every step waits until it works, shows the key, helps when it takes too long, and can be skipped.
import { h, type Kid } from './dom.ts';
import { keyEl } from './hud.ts';
import { keyText } from './goal.ts';
import { keyLabel, type Bindings } from '../game/input.ts';
import type { Action } from '../data/tricks.ts';
import { pad, keysOf, grabKeys, PAD_KEYS } from '../game/padkeys.ts';
import type { Sim, SimEvent } from '../sim/rider.ts';
import { Course, catchFall, flipHold, spinHold, steady, type Card } from '../game/lesson.ts';
import { seconds } from '../data/tricks.ts';

/** The card on the screen, for the tutorial and for "Try it". */
export function cardView(c: Card, b: Bindings): Kid[] {
  if (pad.on && c.title === 'Combo') b = keysOf(b, 'Surface');
  const keys: Kid[] = []; c.keys?.forEach((k, i) => { if (i && c.join) keys.push(c.join); keys.push(keyEl(keyLabel(b[k]))); });
  return [h('h2', null, c.title), keys.length > 0 && h('div', { class: 'keys' }, keys), c.steps.length > 1 ? h('ol', null, c.steps.map((s) => h('li', null, ...keyText(s, b)))) : h('p', null, ...keyText(c.steps[0], b)), c.note && h('p', { class: 'note' }, ...keyText(c.note, b)),
    c.bar !== undefined && h('div', { class: 'bar' }, h('i', { style: `transform:scaleX(${c.bar});display:block;height:100%;background:var(--pink);transform-origin:0 50%` })), h('div', { class: 'feet' }, h('span', null, pad.on ? keyEl(keyLabel(b.camera)) : keyEl('Enter'), ' ', c.foot.enter), c.foot.back && h('span', null, keyEl(keyLabel(b.pause)), ' ', c.foot.back))];
}

interface Step { title: string; keys: Action[]; join?: string; text: string | ((s: Sim) => string); hint: string; need: number; /** the same with a controller, where it is done differently */ pad?: { keys?: Action[]; text?: string; hint?: string }; bring?: 'rail' | 'solid'; flow?: number; /** what the card asks once part of it is done */ left?: (t: Tutorial) => { keys: Action[]; text: string }; tick?: (s: Sim, dt: number, t: Tutorial) => number; on?: (e: SimEvent, s: Sim, t: Tutorial) => number }
const good = (e: SimEvent) => e.t === 'land' && e.trick.grade !== 'sketchy' && e.trick.air > 0.35;
export const STEPS: Step[] = [
  { title: 'Steer', keys: ['left', 'right'], join: 'and', text: 'Swing out to the left, then to the right.', hint: 'Hold the key down until you are outside the white wake.', need: 2, left: (t) => (t.mem & 1 ? { keys: ['right'], text: 'Good. Now swing out to the right.' } : { keys: ['left'], text: 'Good. Now swing out to the left.' }), tick: (s, _d, t) => { if (s.u < -3.5 && !(t.mem & 1)) { t.mem |= 1; return 1; } if (s.u > 3.5 && !(t.mem & 2)) { t.mem |= 2; return 1; } return 0; } },
  { title: 'Cut for speed', keys: ['left', 'right'], join: 'or', text: 'Go far out to one side, then cut hard back across.', hint: 'Go right to the edge first. The rope pulls tight and throws you back.', need: 1, tick: (s, _d, t) => { if (Math.abs(s.u) > 8) t.mem = Math.sign(s.u); return t.mem && s.u * t.mem < 1.5 && Math.abs(s.vu) > 4.5 ? 1 : 0; } },
  { title: 'Jump', keys: ['jump'], text: 'Hold it as you come in, let go on top of the wake. Then touch nothing until you land.', hint: 'The wake is the raised line of water behind the boat. Let go just as you climb it.', need: 1, pad: { text: 'Pull it down as you come in, flick it up on top of the wake. Then touch nothing until you land.', hint: 'The wake is the raised line of water behind the boat. Flick just as you climb it.' }, on: (e) => (good(e) && e.t === 'land' && e.trick.air > 0.8 ? 1 : 0) /* a hop on flat water lasts 0.7 s at most */ },
  { title: 'Grab', keys: ['gUp', 'gDown', 'gLeft', 'gRight'], text: 'Hold any arrow in the air. Let go before landing.', hint: 'Press the arrow right after you leave the water, and let go on the way down.', need: 1, pad: { keys: grabKeys(PAD_KEYS), text: 'Hold a trigger in the air. Let go before landing.', hint: 'Pull the trigger right after you leave the water, and let go on the way down.' }, on: (e) => (good(e) && e.t === 'land' && e.trick.grabs.length ? 1 : 0) },
  { title: 'Spin', keys: ['left', 'right'], join: 'or', text: (s) => `In the air hold it for ${seconds(spinHold(180, s.tun))} seconds. Let go and the half turn finishes by itself.`, hint: 'Let go of the steering as you jump, then press again in the air. A short hold is enough.', need: 1, on: (e) => (good(e) && e.t === 'land' && Math.abs(e.trick.spin) >= 180 ? 1 : 0) },
  { title: 'Flip', keys: ['fwd', 'back'], join: 'or', text: (s) => `Cut hard into the wake and jump high. In the air hold it for ${seconds(flipHold(1, s.tun))} seconds, then let go.`, hint: 'A flip needs a big jump: a small hop ends on your head. Press it as soon as you are in the air.', need: 1, on: (e) => (good(e) && e.t === 'land' && e.trick.flip ? 1 : 0) },
  { title: 'Combo', keys: ['gDown'], text: 'Land a trick. Once you are down, hold this to link it to the next one.', hint: 'You have about a second and a half between tricks. The arrow keys keep the combo alive.', need: 1, pad: { text: 'Land a trick. Once you are down, hold the stick about halfway to link it to the next one.', hint: 'You have about a second and a half between tricks. Halfway presses the tail, all the way loads a jump.' }, tick: (_s, _d, t) => (t.mult() >= 2 ? 1 : 0) },
  { title: 'Flow', keys: [], text: 'The bar at the bottom is your Flow. Clean landings fill it, and it turns yellow when it is full. Land one more jump.', hint: 'Any clean jump will do. Rails and close passes fill it too.', need: 1, flow: 0.92, on: (e, _s, t) => { if (good(e) && e.t === 'land') t.mem = 1; return 0; }, tick: (s, _d, t) => (t.mem && s.flow >= 1 ? 1 : 0) /* also with a bar that is full already */ },
  { title: 'Signature trick', keys: ['sig'], text: 'Flow is full. Jump, then press this in the air and touch nothing else.', hint: 'Let go of every other key first. The trick takes over and gives you the air it needs.', need: 1, flow: 1, on: (e) => (e.t === 'land' && e.trick.sig ? 1 : 0) },
  { title: 'Ride a rail', keys: ['jump'], text: 'Follow the coins to the rail. Let go of the jump half a second before it starts.', hint: 'Be straight behind it before you jump. On top, tap left and right to stay up.', need: 1, bring: 'rail', on: (e) => (e.t === 'railoff' && !e.fell && e.time > 0.6 ? 1 : 0) /* falling off is explained by the note about the fall */ },
  { title: 'Dodge', keys: ['left', 'right'], join: 'or', text: 'Steer around three things in the water.', hint: 'Look past the boat, not at your feet. Move early.', need: 3, bring: 'solid', on: (e, _s, t) => { if (e.t === 'fall') t.count = 0; return 0; }, tick: (s, _d, t) => t.clear(s) },
];
export class Tutorial {
  mem = 0; count = 0; mult: () => number = () => 0; private i = 0; private t = 0; private all = 0; private wait = 0; private hinted = false; private said = ''; private stuck = false; private boxes: { d: number }[] = []; readonly course = new Course(); done: () => void = () => {}; onStep: () => void = () => {}; private readonly show: (c: Card | null) => void; private sim: Sim | null = null;
  constructor(show: (c: Card | null) => void) { this.show = show; }
  get step() { return STEPS[this.i]; }
  /** For tests: the rail or the buoys of this step. */
  get mine() { return this.course.mine; }
  start(s: Sim) { this.sim = s; this.i = 0; this.begin(); }
  private begin() { this.mem = 0; this.count = 0; this.t = this.all = 0; this.hinted = this.stuck = false; this.boxes = []; this.said = ''; this.course.reset(); this.draw(); }
  private draw() {
    const own = STEPS[this.i], s = pad.on && own.pad ? { ...own, ...own.pad } : own, left = this.count > 0 ? s.left?.(this) : undefined, text = left ? left.text : this.hinted ? s.hint : typeof s.text === 'string' ? s.text : s.text(this.sim!);
    this.show({ title: s.title, keys: left?.keys ?? s.keys, join: s.join, steps: [text], note: this.said || undefined, bar: (this.i + this.count / s.need) / STEPS.length, foot: { enter: 'Skip this step' } });
  }
  event(e: SimEvent, s: Sim) { const st = STEPS[this.i]; if (st && !this.wait) this.got(st.on?.(e, s, this) ?? 0); }
  private got(n: number) { if (!n) return; this.count += n; this.t = 0; if (this.count >= STEPS[this.i].need) { this.wait = 1; this.show({ title: ['Nice.', 'That is it.', 'Clean.', 'You have got it.'][this.i % 4], steps: [''], bar: (this.i + 1) / STEPS.length, foot: { enter: 'Next' } }); this.onStep(); } else this.draw(); }
  /** Another device is in hand now. */
  redraw() { if (this.sim && STEPS[this.i] && !this.wait) this.draw(); }
  /** The key under the card. */
  skip() { if (this.step) this.next(); }
  private next() { this.wait = 0; this.i++; if (this.i >= STEPS.length) { this.show(null); this.done(); } else this.begin(); }
  tick(s: Sim, dt: number) {
    this.sim = s; const st = STEPS[this.i]; if (!st) return; steady(s, false); catchFall(s, dt); if (st.flow && s.mode === 'water' && !this.wait) s.flow = Math.max(s.flow, st.flow);
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.next(); return; }
    this.t += dt; this.all += dt; if (!this.hinted && this.t > 9) { this.hinted = true; this.draw(); }
    if (st.bring === 'solid' && !this.course.mine.length && Math.abs(s.vu) > 0.6 && this.all < 4) return; // still drifting in from the rail: buoys set now would be passed without a key
    if (Math.abs(s.edge) > 0.4) this.steered += dt;
    if (st.bring) { const had = this.course.mine; this.course.bring(st.bring, s); this.course.guide(s, dt); if (had !== this.course.mine && st.bring === 'solid') { this.boxes = [...this.course.mine]; this.steered = 0; } }
    if (!this.stuck && (this.course.passed >= 2 || this.all > 40)) { this.stuck = true; this.draw(); }
    if (st.bring === 'rail') { const w = this.course.where(s); if (w !== this.said) { this.said = w; this.draw(); } }
    this.got(st.tick?.(s, dt, this) ?? 0);
  }
  /** Buoys now behind the rider. */
  clear(s: Sim): number { let n = 0; for (let i = this.boxes.length - 1; i >= 0; i--) if (this.boxes[i].d < s.d - 1.2) { this.boxes.splice(i, 1); if (s.mode === 'fall') continue; if (this.steered > 0.15) n++; else if (!this.hinted) { this.hinted = true; this.draw(); } } return n; }
  /** Seconds a steering key was held since the buoys came. */
  private steered = 0;
}
