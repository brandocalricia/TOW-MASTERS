import type { Input } from '../sim/rider.ts';
import type { Action } from '../data/tricks.ts';
import { padLabel } from './padkeys.ts';
export type Bindings = Record<Action, string>;
export const DEFAULT_KEYS: Bindings = { left: 'KeyA', right: 'KeyD', fwd: 'KeyW', back: 'KeyS', jump: 'Space', gUp: 'ArrowUp', gDown: 'ArrowDown', gLeft: 'ArrowLeft', gRight: 'ArrowRight', alt: 'KeyE', sig: 'ShiftLeft', restart: 'KeyR', pause: 'Escape', music: 'KeyM', nextSong: 'KeyN', pauseSong: 'KeyP', mute: 'KeyU', camera: 'KeyC' };
/** Setting "Swap front and back flips": in the air forward and back trade places. `out` is written over and returned. */
export function swapFlips(i: Input, out: Input): Input { Object.assign(out, i); out.fwd = i.back; out.back = i.fwd; return out; }
/** The keys as the book, the cards and the signs name them. Forward and back are only ever named for what they do in the air, so with the setting on each stands for the other key. */
export const toldKeys = (b: Bindings, swapped: boolean): Bindings => (swapped ? { ...b, fwd: b.back, back: b.fwd } : b);
const HELD: (keyof Input)[] = ['left', 'right', 'fwd', 'back', 'jump', 'gUp', 'gDown', 'gLeft', 'gRight', 'alt', 'sig'];
export function keyLabel(code: string): string {
  if (code.startsWith('P:')) return padLabel(code.slice(2));
  const m: Record<string, string> = { Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', Escape: 'Esc', ControlLeft: 'Ctrl', AltLeft: /Mac/.test(globalThis.navigator?.platform ?? '') ? 'Option' : 'Alt', Enter: 'Enter', Tab: 'Tab' };
  return m[code] ?? code.replace(/^Key|^Digit/, '');
}
/** Writes straight into the live Input object on the key event, so the very next simulation step sees it. */
export class Keys {
  bind: Bindings = { ...DEFAULT_KEYS }; enabled = true; onAction: (a: Action) => void = () => {}; readonly state: Input; private down = new Set<string>();
  /** hold-to-grab off = arrow keys toggle */
  toggleGrabs = false;
  constructor(state: Input) {
    this.state = state;
    addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Meta' || e.metaKey) this.clear(); /* while Cmd is down a Mac does not report when other keys come up */ if (e.metaKey || e.ctrlKey) return; /* those belong to the browser */ if (!this.enabled || (e.target as HTMLElement)?.tagName === 'INPUT') return; const a = this.find(e.code); if (!a) return; e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.fresh.add(a); this.late.delete(a); this.set(a, true); this.onAction(a); });
    addEventListener('keyup', (e: KeyboardEvent) => { this.down.delete(e.code); const a = this.find(e.code); if (!a) return; if (this.fresh.has(a)) this.late.add(a); else this.set(a, false); });
    addEventListener('blur', () => this.clear());
  }
  private find(code: string): Action | null { if (code === 'ShiftRight') code = 'ShiftLeft'; for (const a in this.bind) if (this.bind[a as Action] === code) return a as Action; return null; }
  private set(a: Action, on: boolean) { if (!HELD.includes(a as keyof Input)) return; const k = a as keyof Input; if (this.toggleGrabs && a[0] === 'g') { if (on) { const was = this.state[k]; this.state.gUp = this.state.gDown = this.state.gLeft = this.state.gRight = false; this.state[k] = !was; } return; } this.state[k] = on; }
  /** A tap can start and end between two pictures. The key stays down until the ride has seen it once. */
  private fresh = new Set<Action>(); private late = new Set<Action>();
  seen() { if (!this.fresh.size) return; for (const a of this.late) this.set(a, false); this.late.clear(); this.fresh.clear(); }
  /** A fall ends a grab that was switched on with one press; otherwise it would still be there after the rider is back up. */
  letGo() { if (this.toggleGrabs) this.state.gUp = this.state.gDown = this.state.gLeft = this.state.gRight = false; }
  clear() { this.down.clear(); this.fresh.clear(); this.late.clear(); for (const k of HELD) this.state[k] = false; }
}
