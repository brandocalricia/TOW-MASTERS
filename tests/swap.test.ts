// "Swap front and back flips": the book, the pins, the cards and the signs must name the keys that really do the trick.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { DEFAULT_KEYS, keyLabel, swapFlips, toldKeys, type Bindings } from '../src/game/input.ts'; import { TRICK_BOOK, type Action } from '../src/data/tricks.ts'; import { GOALS } from '../src/data/goals.ts'; import { Sim, noInput, type Input } from '../src/sim/rider.ts'; import { MAPS } from '../src/data/maps.ts'; import { trickCard } from '../src/game/lesson.ts'; import { demoGear } from '../src/game/demo.ts'; import { DEFAULTS } from '../src/data/settings.ts';

/** Just enough of a page to read what a text says. */
class Fake { kids: (Fake | string)[] = []; className = ''; style = { cssText: '' }; classList = { toggle() {}, add() {}, remove() {} }; append(...k: (Fake | string)[]) { this.kids.push(...k); } replaceChildren(...k: (Fake | string)[]) { this.kids = k; } setAttribute() {} get textContent(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); } set textContent(v: string) { this.kids = [v]; } get labels(): string[] { return this.kids.flatMap((k) => (typeof k === 'string' ? [] : k.className === 'key' ? [k.textContent] : k.labels)); } }
Object.assign(globalThis, { Node: Fake, document: { createElement: () => new Fake(), documentElement: new Fake() }, addEventListener() {}, window: { addEventListener() {} } });
const { keysFor, Hud } = await import('../src/ui/hud.ts'), { keyText, goalText } = await import('../src/ui/goal.ts'), { cardView } = await import('../src/ui/tutorial.ts'), { fill } = await import('../src/ui/dom.ts');
const read = (k: unknown): Fake => { const f = new Fake(); fill(f as never, k as never); return f; };
const flips = TRICK_BOOK.filter((t) => t.keys.flat().some((a) => a === 'fwd' || a === 'back')), mine: Bindings = { ...DEFAULT_KEYS, fwd: 'KeyI', back: 'KeyK' };

/** Presses real keys the way the game hears them: the player's bindings first, then the setting. */
function ride(codes: string[], swapped: boolean, sig: boolean): { flip: number; sig: string } {
  const s = new Sim({ map: MAPS.pine, seed: 3, ...demoGear('proboard'), hazards: false }), raw = noInput(), out = noInput(); for (let i = 0; i < 300; i++) s.step(noInput()); s.flow = sig ? 1 : 0; s.mode = 'air'; s.y += 1; s.vy = 13; s.airT = 0.05; const got = { flip: 0, sig: '' };
  for (let i = 0; i < 400 && s.mode === 'air'; i++) { for (const a of Object.keys(raw) as (keyof Input)[]) raw[a] = codes.includes(mine[a as Action]) && s.airT > 0.1 && s.airT < 0.5; s.step(swapped && s.mode === 'air' ? swapFlips(raw, out) : raw); got.flip ||= Math.abs(s.flipV) > 2 ? Math.sign(s.flipV) : 0; got.sig = s.sig?.id ?? got.sig; } return got;
}
test('pressing what the book shows does the trick, with the setting off and on', () => {
  assert.ok(flips.length >= 9); for (const swapped of [false, true]) for (const t of flips) {
    const told = toldKeys(mine, swapped), shown = read(keysFor(t, told)).labels.slice(1), codes = shown.map((l) => Object.values(mine).find((c) => keyLabel(c) === l)!), r = ride(codes, swapped, !!t.match.sig);
    if (t.match.sig) assert.equal(r.sig, t.match.sig, `${t.name}, swapped ${swapped}: ${shown}`); else assert.equal(r.flip, Math.sign(t.match.flip!), `${t.name}, swapped ${swapped}: ${shown}`);
  }
});
test('tips, the Try it card, goals and pins all name the same keys as the book', () => {
  const told = toldKeys(mine, true), T = new Sim({ map: MAPS.pine, seed: 1, ...demoGear('proboard') }).tun;
  for (const t of flips) { const k = t.keys.flat().includes('fwd') ? 'K' : 'I', wrong = k === 'K' ? 'I' : 'K'; for (const l of [read(keysFor(t, told)).labels, read(keyText(t.tip, told)).labels, read(cardView(trickCard(t, T), told)).labels]) { assert.ok(l.includes(k), `${t.name}: ${l}`); assert.ok(!l.includes(wrong), `${t.name}: ${l}`); } }
  const cork = GOALS.find((g) => g.name === 'Street food')!; assert.ok(read(goalText(cork, told)).labels.includes('I')); assert.ok(!read(goalText(cork, told)).labels.includes('K'));
  const hud = new Hud(); (hud as unknown as { fit(): void }).fit = () => {}; hud.apply({ ...DEFAULTS, invertFlips: true }, mine, {}, ['front', 'cork360', 'fs360']); const pins = hud.part('pins') as unknown as Fake; assert.deepEqual((pins.kids as Fake[]).map((p) => p.labels), [['Space', 'K'], ['Space', 'I', 'A'], ['Space', 'A']]);
  hud.apply({ ...DEFAULTS, invertFlips: false }, mine, {}, ['front']); assert.deepEqual((pins.kids as Fake[])[0].labels, ['Space', 'I']);
});
test('nothing but forward and back changes, and nothing at all with the setting off', () => {
  assert.equal(toldKeys(mine, false), mine); const t = toldKeys(mine, true); for (const k of Object.keys(mine) as Action[]) if (k !== 'fwd' && k !== 'back') assert.equal(t[k], mine[k]); assert.equal(t.fwd, 'KeyK'); assert.equal(t.back, 'KeyI'); assert.equal(mine.fwd, 'KeyI', 'the real bindings stay as they are');
  for (const b of TRICK_BOOK) if (!flips.includes(b)) assert.deepEqual(read(keysFor(b, t)).labels, read(keysFor(b, mine)).labels, b.name);
});
