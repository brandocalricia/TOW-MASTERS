// The on-screen display. Elements are built once; every frame changes only transforms, opacity and text that really changed.
import { h, fill, num, speed, Txt, type Kid } from './dom.ts';
import { ICON } from './art.ts';
import { Table } from './online-table.ts';
import { keyLabel, toldKeys, type Bindings } from '../game/input.ts';
import { grabKeys, keysOf, pad, padLabel } from '../game/padkeys.ts';
import { TRICK_BOOK, SIGNATURES, type Action, type BookTrick } from '../data/tricks.ts';
import type { Scorer } from '../sim/score.ts';
import type { Sim } from '../sim/rider.ts';
import type { Values } from '../data/settings.ts';
import type { Goal } from '../data/goals.ts';

export const HUD_PARTS: [string, string, string][] = [['score', 'Score', '0 0'], ['pins', 'Pinned tricks', '0 0'], ['trick', 'Trick names', '50% 0'], ['power', 'Power-up timer', '100% 0'], ['toast', 'Goal messages', '100% 0'], ['ahead', 'Goal signs', '50% 0'], ['song', 'Now playing', '0 50%'], ['subs', 'Subtitles', '50% 100%'], ['combo', 'Combo', '50% 100%'], ['flow', 'Flow', '50% 100%'], ['hints', 'Key hints', '0 100%'], ['speed', 'Speed', '100% 100%'], ['live', 'Live board', '100% 0'], ['balance', 'Balance meter', '50% 0']];
const SHOW: Record<string, string> = { score: 'h.score', pins: 'h.pins', trick: 'h.trick', power: 'h.power', toast: 'h.goals', ahead: 'h.ahead', song: 'h.music', subs: 'subtitles', combo: 'h.combo', flow: 'h.flow', hints: 'hints', speed: 'h.speed', live: 'h.live', balance: 'h.balance' };
/** What the balance meter shows: -1 (falls to the left) to 1 (falls to the right), and the side to steer to. Null while nothing tips. On a rail small leans are normal riding. */
export function tipping(s: Pick<Sim, 'mode' | 'wobble' | 'wobbleDir' | 'railB'>): { at: number; to: -1 | 0 | 1; rail: boolean } | null {
  if (s.mode === 'rail') { const at = Math.max(-1, Math.min(1, s.railB)); return { at, to: Math.abs(at) < 0.22 ? 0 : at > 0 ? -1 : 1, rail: true }; }
  return s.mode === 'water' && s.wobble > 0 ? { at: Math.min(1, s.wobble) * s.wobbleDir, to: s.wobbleDir > 0 ? -1 : 1, rail: false } : null;
}
const POWER: Record<string, [string, number]> = { magnet: ['Coin magnet', 10], boost: ['Score boost', 10], slowmo: ['Slow motion', 6] };
/** How big the display may get before its parts touch: the keys at the left and the flow bar in the middle need the width, everything above each other needs the height. In text units, so larger text counts too. */
export const hudFit = (size: number, wide: number, high: number) => Math.min(size, Math.max(0.6, Math.min((wide / 2 - 3) / 31, high / 40)));
export const keyEl = (label: string) => h('span', { class: 'key' }, label);
export function keysFor(t: BookTrick, b: Bindings): Kid[] { b = keysOf(b, t.group); const out: Kid[] = []; t.keys.forEach((g, i) => { if (i) out.push(h('span', { class: 'dim' }, i === 1 ? 'then in the air' : 'then')); g.forEach((a, j) => { if (j) out.push(t.group === 'Rails' && a === 'right' ? '/' : '+'); out.push(keyEl(keyLabel(b[a]))); }); }); return out; }

interface Timed { el: HTMLElement; left: number; len: number }
export class Hud {
  readonly root = h('div', { class: 'hud', 'aria-hidden': 'true' }); private p = {} as Record<string, HTMLElement>; private on: Record<string, boolean> = {};
  private score: Txt; private pts: Txt; private mult: Txt; private spd: Txt; private unit: Txt; private name: Txt; private grade: Txt; private sub: Txt; private power: Txt; private flowLab: Txt; private fps: Txt;
  private dbl = h('div', { class: 'dbl', style: 'display:none' }, 'Score x2'); private lastX2 = false;
  private bar: HTMLElement; private flowBar: HTMLElement; private powBar: HTMLElement; private pow: HTMLElement; private fpsEl: HTMLElement; private teachEl = h('div', { class: 'teach tm-panel', style: 'display:none' });
  private down = false; private trick: Timed; private toast: Timed; private song: Timed; private subs: Timed; private queue: Kid[][] = []; private shown = 0; private target = 0; private seen = 0; private comboT = 0; private lostT = 0; private shaky = 0; private why = ''; private lastMult = 0; private hintKey = ''; private lastFlow = -1; private fpsN = 0; private fpsT = 0; private bumpT = 0;
  private bind!: Bindings; private units = 'kmh'; private size = 1; private calm = false; private pinIds: string[] = []; private pinEls: HTMLElement[] = []; signature = SIGNATURES[0];
  constructor() {
    const part = (id: string, ...k: Kid[]) => { const e = h('div', { class: id, 'data-part': id }, ...k); this.p[id] = e; this.root.append(e); return e; }, t = (tag: 'span' | 'div' | 'small', c = '') => new Txt(h(tag, { class: c }));
    this.score = t('span', 'o'); part('score', this.score.el, this.rival);
    this.pts = t('span', 'pts o'); this.mult = t('span', 'mult'); this.bar = h('i'); part('combo', this.dbl, this.pts.el, this.mult.el, h('div', { class: 'meter' }, this.bar));
    this.flowBar = h('i'); this.flowLab = t('div', 'lab o'); part('flow', this.flowLab.el, h('div', { class: 'meter' }, this.flowBar));
    this.spd = t('span', 'o'); this.unit = t('small', 'o'); part('speed', this.spd.el, this.unit.el);
    this.name = t('span', 'name'); this.grade = t('span', 'grade'); this.sub = t('span', 'o'); this.trick = { el: part('trick', this.name.el, h('div', { class: 'sub' }, this.grade.el, this.sub.el)), left: 0, len: 1.9 };
    this.power = t('span', 'o'); this.powBar = h('i'); this.pow = part('power', this.power.el, h('div', { class: 'meter' }, this.powBar));
    this.tipWord = t('span', 'word'); this.tipL = keyEl(''); this.tipR = keyEl(''); this.tipAt = h('i'); part('balance', this.tipWord.el, h('div', { class: 'tip' }, this.tipL, h('div', { class: 'track' }, this.tipAt), this.tipR)).style.opacity = '0'; part('pins'); part('hints'); part('ahead'); part('live'); this.toast = { el: part('toast'), left: 0, len: 3.6 }; this.song = { el: part('song'), left: 0, len: 5 }; this.subs = { el: part('subs'), left: 0, len: 3 };
    this.fps = t('span'); this.fpsEl = h('div', { class: 'fpsbox', style: 'display:none' }, this.fps.el); this.root.append(this.fpsEl, this.teachEl); window.addEventListener('resize', () => { if (this.bind && this.root.isConnected) this.fit(); }); for (const q of [this.trick, this.toast, this.song, this.subs]) q.el.style.opacity = '0';
  }
  apply(v: Values, bind: Bindings, pos: Record<string, [number, number]>, pins: string[]) {
    this.bind = toldKeys(bind, !!v.invertFlips); this.units = String(v.units); this.size = Number(v.hudSize); this.calm = !!v.calm; this.root.style.opacity = String(v.hudOpacity);
    for (const [id, , origin] of HUD_PARTS) { const e = this.p[id], on = !!v[SHOW[id]] && (!!v.hudAll || id === 'subs'); this.on[id] = on; e.style.display = on ? '' : 'none'; e.style.transformOrigin = origin; const q = pos[id]; e.style.translate = q ? `${q[0]}vw ${q[1]}vh` : ''; }
    this.pinIds = pins; this.fit(); this.fpsEl.style.display = v.fps ? '' : 'none'; this.hintKey = ''; this.drawPins(new Set());
  }
  /** Sizes and places follow the window, the text size and the chosen display size. */
  private fit() { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, high = innerHeight / rem, s = hudFit(this.size, innerWidth / rem, high); for (const [id] of HUD_PARTS) this.p[id].style.scale = s.toFixed(3); this.root.style.setProperty('--hs', s.toFixed(3)); this.tight = high * 0.17 < 1.2 + 8 * s; this.long = (innerWidth / rem - 2 * (2.2 + (this.on.pins && this.pinIds.length ? 14.8 * s : 0))) / (2 * s); }
  /** Letters of a trick name that fit between the pinned tricks. Longer names get smaller letters. */
  private long = 30;
  /** Goal signs reach down to the trick names: they make room while one shows. */
  private tight = false; private hid = false;
  private drawPins(got: Set<string>) { this.pinEls = this.pinIds.map((id) => { const t = TRICK_BOOK.find((b) => b.id === id)!; return h('div', { class: got.has(id) ? 'got' : '' }, t.name, ' ', ...t.keys.flat().map((a) => keyEl(keyLabel(keysOf(this.bind, t.group)[a])))); }); fill(this.p.pins, this.pinEls); }
  landed(ids: string[]) { ids.forEach((id) => { const i = this.pinIds.indexOf(id); if (i >= 0) this.pinEls[i].className = 'got'; }); }
  reset() { this.shown = this.target = this.seen = 0; this.score.set('0'); this.lastMult = 0; this.hintKey = ''; this.tipOn = 0; this.root.classList.remove('tipping'); this.p.balance.style.opacity = '0'; for (const q of [this.trick, this.toast, this.subs]) { q.left = 0; q.el.style.opacity = '0'; } this.queue.length = 0; this.drawPins(new Set()); this.lastFlow = -1; }
  pop(name: string, grade: string, sub: string) { this.name.set(name); this.name.el.style.setProperty('--fit', Math.max(0.5, Math.min(1, this.long / name.length)).toFixed(2)); this.grade.set(grade === 'perfect' ? 'Perfect' : grade === 'sketchy' ? 'Sketchy' : 'Clean'); this.grade.el.className = 'grade ' + grade; this.sub.set(sub); this.trick.left = this.trick.len; }
  say(who: string, text: string, sec: number) { fill(this.subs.el, h('span', null, h('em', null, who + ' '), text)); this.subs.left = this.subs.len = Math.max(1.5, sec); }
  nowPlaying(title: string, artist: string, art = '') { fill(this.song.el, art ? h('img', { src: art, alt: '' }) : h('span', { html: ICON.note }), h('span', null, title, h('br'), h('span', { style: 'font-weight:600' }, artist))); this.song.left = this.song.len; }
  /** Points for passing something closely: said only when no trick name is standing there. */
  near(pts: number) { if (this.trick.left < 0.3) this.pop('Close call', 'none', `+${pts}`); }
  /** Whom a dare is against and how many points that takes. Empty: nobody. */
  private readonly rival = h('div', { class: 'o rival' }); private rivalPts = Infinity; private whom = ''; beat(text: string, pts = Infinity, who = '') { this.rival.textContent = text; this.rivalPts = pts; this.whom = who; }
  message(head: string, text: string, kind = 'yellow') { this.queue.push([h('div', { class: 'tm-panel ' + kind }, h('b', null, head), text)]); }
  goal(g: Goal) { this.message(`Goal: ${g.name}`, `+${num(g.pay)} Tow Bucks`); }
  teach(...k: Kid[]) { this.teachEl.style.display = k.length ? '' : 'none'; fill(this.teachEl, ...k); }
  /** the landing whose loss was already shown */ private told = -1;
  tick(v: { dt: number }, sc: Scorer, sim: Sim, live: boolean) {
    if (sc.s.score > this.rivalPts) { this.rivalPts = Infinity; this.rival.textContent = `You beat ${this.whom}!`; }
    const dt = v.dt; this.target = sc.s.score;
    if (this.on.score) { if (this.shown !== this.target) { const gap = this.target - this.shown; this.shown = Math.abs(gap) < 4 ? this.target : this.shown + gap * Math.min(1, dt * 11); this.bumpT = 1; } this.score.set(num(this.shown)); }
    // tricks
    for (; this.seen < sc.done.length; this.seen++) { const d = sc.done[this.seen]; if (sim.mode === 'fall' || sim.wobble > 0) continue; /* no praise while he is going down */ this.pop(d.name, d.grade, `+${num(d.pts)}`); }
    if (sc.lastGrade === 'sketchy' && sc.lastT !== this.lostT) { this.lostT = sc.lastT; const why = (sc as { lastWhy?: string }).lastWhy; this.why = why || (sc.lost ? `Lost ${num(sc.lost)}` : ''); if (why && sc.lost >= 500 && live && sim.mode !== 'fall') { this.message('Combo lost', `${num(sc.lost)} points. ${why}.`, 'pink'); this.told = sc.lastT; } }
    const shaky = sim.mode === 'water' && sim.wobble > 0 ? sim.wobbleDir : 0; // the warning stands exactly as long as the wobble, and says which way to steer
    if (shaky && this.on.balance) this.trick.left = Math.min(this.trick.left, 0.1); /* the meter says it already */
    else if (shaky) { if (shaky !== this.shaky) this.pop('Hold on', 'sketchy', shaky > 0 ? 'Steer left' : 'Steer right'); this.trick.left = Math.max(this.trick.left, 0.4); }
    else if (this.shaky) { if (sim.mode !== 'fall' && this.why) this.pop('Saved it', 'sketchy', this.why); else this.trick.left = Math.min(this.trick.left, 0.2); this.why = ''; }
    else if (sim.mode === 'fall') this.trick.left = Math.min(this.trick.left, 0.2);
    const down = sim.mode === 'fall'; const gone = sc.s.time - sc.heldT < 4 ? Math.max(sc.lost, sc.heldLost) : sc.lost; /* the same number the payslip gives */ if (down && !this.down && live && gone >= 50 && !(this.told === sc.heldT && gone === sc.heldLost)) this.message('Combo lost', `${num(gone)} points. They only count once the bar under them has run out.`, 'pink'); this.down = down;
    this.shaky = shaky;
    // combo
    const has = sc.mult > 0; this.comboT = has ? 1 : Math.max(0, this.comboT - dt * 4);
    if (this.on.combo) { const x2 = sc.boost > 1; if (x2 !== this.lastX2) { this.lastX2 = x2; this.dbl.style.display = x2 ? '' : 'none'; } this.p.combo.classList.toggle('only', x2 && this.comboT <= 0); if (has) { this.pts.set(num(sc.worth)); this.mult.set('x' + sc.mult); } this.p.combo.style.opacity = x2 ? '1' : String(this.comboT); if (sc.mult !== this.lastMult) { this.lastMult = sc.mult; this.bumpT = 1; } this.bumpT = Math.max(0, this.bumpT - dt * 6); this.mult.el.style.transform = this.calm ? '' : `rotate(-4deg) scale(${(1 + this.bumpT * 0.28).toFixed(3)})`; this.bar.style.transform = `scaleX(${Math.min(1, Math.max(0, sc.hold / 1.5)).toFixed(3)})`; }
    if (this.flowNo > 0 && (this.flowNo -= dt) <= 0) { this.p.flow.classList.remove('no'); this.lastFlow = -1; }
    if (this.on.flow) { const f = Math.round(sim.flow * 200) / 200; if (f !== this.lastFlow) { this.lastFlow = f; this.flowBar.style.transform = `scaleX(${f})`; const full = f >= 1; this.p.flow.classList.toggle('full', full); this.flowLab.set(full ? `${keyLabel(this.bind.sig)} in the air for a signature trick` : this.flowNo > 0 ? 'Flow not full yet' : 'Flow'); } }
    if (this.on.speed) { const [n, u] = speed(sim.speed, this.units); this.spd.set(n); this.unit.set(u); }
    if (this.on.power) { const w = sim.power ? POWER[sim.power] : null; this.pow.style.opacity = w || sim.shield ? '1' : '0'; if (w) { this.power.set(sim.shield ? `${w[0]} and shield` : w[0]); this.powBar.style.transform = `scaleX(${(sim.powerT / w[1]).toFixed(3)})`; } else if (sim.shield) { this.power.set('Shield: one free hit'); this.powBar.style.transform = 'scaleX(1)'; } }
    if (this.on.hints) this.hints(live ? (sim.mode === 'fall' && sim.free ? 'fallfree' : sim.mode + (sim.wobble > 0 ? 'w' : '')) : 'none');
    if (this.on.balance) this.balance(sim, live, dt);
    const hide = this.tight && this.trick.left > 0; if (hide !== this.hid) { this.hid = hide; this.p.ahead.classList.toggle('room', hide); }
    if (!this.toast.left && this.queue.length) { fill(this.toast.el, this.queue.shift()!); this.toast.left = this.toast.len; }
    this.fade(this.trick, dt, true); this.fade(this.toast, dt, false); this.fade(this.song, dt, false); this.fade(this.subs, dt, false);
  }
  /** Real frames per second, counted from drawn frames. */
  countFrame(raw: number) { this.fpsN++; this.fpsT += raw; if (this.fpsT > 0.5) { this.fps.set(`${Math.round(this.fpsN / this.fpsT)} fps`); this.fpsN = 0; this.fpsT = 0; } }
  /** The signature key was pressed too soon: say why nothing happened. */
  noFlow() { this.flowNo = 1.4; this.lastFlow = -1; this.p.flow.classList.remove('no'); void this.p.flow.offsetWidth; this.p.flow.classList.add('no'); }
  private flowNo = 0;
  private tipWord: Txt; private tipL: HTMLElement; private tipR: HTMLElement; private tipAt: HTMLElement; private tipOn = 0; private tipTo = 2; private tipRail = false; private tipBad = false;
  /** Falling over: which way, how far along, and the key that stops it. A wobble shows at once and stays a moment after it was saved. */
  private balance(sim: Sim, live: boolean, dt: number) {
    const e = this.p.balance, t = live ? tipping(sim) : null, was = this.tipOn; this.tipOn = t ? 1 : sim.mode === 'fall' || !live ? 0 : Math.max(0, this.tipOn - dt * 3); if (!was !== !this.tipOn) this.root.classList.toggle('tipping', this.tipOn > 0); if (was !== this.tipOn) e.style.opacity = String(Math.min(1, this.tipOn * 1.6)); if (!t) { if (was === 1 && this.tipOn && !this.tipRail) { this.tipWord.set('Saved!'); e.classList.add('saved'); this.tipAt.style.transform = 'translateX(0)'; this.tipTo = 2; this.sides(0, false); } return; }
    const bad = Math.abs(t.at) > 0.66; if (was !== 1) { this.tipTo = 2; e.classList.remove('saved'); } this.tipAt.style.transform = `translateX(${(t.at * 7).toFixed(2)}rem)`;
    if (t.to === this.tipTo && t.rail === this.tipRail && bad === this.tipBad) return; this.tipTo = t.to; this.tipRail = t.rail; this.sides(t.to, bad); const key = keyLabel(this.bind[t.to < 0 ? 'left' : 'right']);
    this.tipWord.set(t.to === 0 ? 'Balanced' : t.rail ? `Lean back: ${key}` : `Wobble! Hold ${key}`);
  }
  private sides(to: number, bad: boolean) { this.tipBad = bad; const e = this.p.balance; e.classList.toggle('bad', bad); e.classList.toggle('ok', to === 0); this.tipL.textContent = keyLabel(this.bind.left); this.tipR.textContent = keyLabel(this.bind.right); this.tipL.classList.toggle('now', to < 0); this.tipR.classList.toggle('now', to > 0); }
  private fade(q: Timed, dt: number, punch: boolean) {
    if (q.left <= 0) return; q.left = Math.max(0, q.left - dt); const age = q.len - q.left, o = Math.min(1, age * 14, q.left * 5);
    q.el.style.opacity = o.toFixed(2); if (punch && !this.calm) q.el.style.transform = `rotate(-2deg) scale(${(1 + Math.max(0, 0.45 - age * 4.5)).toFixed(3)})`; else if (!punch && !this.calm) q.el.style.transform = `translateX(${(Math.max(0, 1 - age * 7) * 40).toFixed(1)}px)`;
  }
  private hints(k: string) {
    k += pad.on ? pad.brand : ''; if (k === this.hintKey) return; this.hintKey = k; k = k.replace(/(xbox|ps)$/, ''); const b = this.bind, K = (...a: Action[]) => a.map((x) => keyEl(keyLabel(b[x]))), line = (keys: Kid, t: string) => h('span', null, keys, ' ', t);
    const again = () => (pad.on ? [keyEl(padLabel('Y'))] : K('restart'));
    const s: Record<string, () => Kid[]> = {
      water: () => [line(K('left', 'right'), 'Cut left and right'), line(K('jump'), pad.on ? 'Pull down, flick up to jump' : 'Hold, then let go to jump'), pad.on ? line(keyEl(keyLabel(b.jump).split(' ')[0]), 'Halfway: surface tricks') : line(K('gUp', 'gDown', 'gLeft', 'gRight'), 'Surface tricks')],
      waterw: () => [line(K('left', 'right'), 'Steer against the wobble')], airw: () => [], air: () => [line(K('left', 'right'), 'Spin'), line(K('fwd', 'back'), 'Flip'), line(K(...grabKeys(b)), 'Grab')],
      rail: () => [line(K('left', 'right'), 'Balance'), line(K('jump'), 'Jump off')], fallfree: () => (this.root.classList.contains('online') ? [] : [line(again(), 'Start again')]), fall: () => this.root.classList.contains('online') ? [] : [line(keyEl('Enter'), 'Skip'), line(again(), 'Ride again')],
    }; fill(this.p.hints, s[k]?.() ?? []);
  }
  /** Shows sample values so the editor has something to move. */
  sample(units = 'kmh') { const t = new Table(); t.sample(); this.p.live.replaceChildren(t.el); this.p.live.classList.add('on'); this.score.set('48,250'); this.pts.set('3,400'); this.mult.set('x5'); this.p.combo.style.opacity = '1'; this.pop('Backside 540 Indy', 'perfect', '+1,240'); this.trick.el.style.opacity = '1'; this.trick.el.style.transform = ''; this.flowBar.style.transform = 'scaleX(.6)'; this.flowLab.set('Flow'); this.spd.set(units === 'mph' ? '39' : units === 'kn' ? '33' : '62'); this.unit.set(units === 'mph' ? 'mph' : units === 'kn' ? 'kn' : 'km/h'); this.power.set(POWER.boost[0]); this.powBar.style.transform = 'scaleX(.7)'; this.pow.style.opacity = '1'; fill(this.toast.el, h('div', { class: 'tm-panel yellow' }, h('b', null, 'Goal: Busy beaver'), '+120 Tow Bucks')); this.toast.el.style.opacity = '1'; this.nowPlaying('Song title', 'Artist'); this.song.el.style.opacity = '1'; this.say('Earl', 'This is where I talk.', 3); this.subs.el.style.opacity = '1'; fill(this.p.ahead, h('div', { class: 'tm-panel ink list' }, h('p', null, h('b', null, 'Busy beaver'), h('span', null, 'Ride 3 rails')))); this.p.ahead.style.opacity = '1'; this.hints('water'); this.tipWord.set('Wobble! Hold ' + keyLabel(this.bind.left)); this.sides(-1, false); this.tipAt.style.transform = 'translateX(3.5rem)'; this.p.balance.style.opacity = '1'; this.root.classList.add('tipping'); }
  part(id: string) { return this.p[id]; }
}
