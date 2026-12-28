import type { Input } from '../sim/rider.ts';
import type { Action } from '../data/tricks.ts';
export type Bindings = Record<Action, string>;
export const DEFAULT_KEYS: Bindings = { left: 'KeyA', right: 'KeyD', fwd: 'KeyW', back: 'KeyS', jump: 'Space', gUp: 'ArrowUp', gDown: 'ArrowDown', gLeft: 'ArrowLeft', gRight: 'ArrowRight', alt: 'KeyE', sig: 'ShiftLeft', restart: 'KeyR', pause: 'Escape', music: 'KeyM', nextSong: 'KeyN', pauseSong: 'KeyP', mute: 'KeyU', camera: 'KeyC' };
const HELD: (keyof Input)[] = ['left', 'right', 'fwd', 'back', 'jump', 'gUp', 'gDown', 'gLeft', 'gRight', 'alt', 'sig'];
export function keyLabel(code: string): string {
  const m: Record<string, string> = { Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift', Escape: 'Esc', ControlLeft: 'Ctrl', AltLeft: 'Option', Enter: 'Enter', Tab: 'Tab' };
  return m[code] ?? code.replace(/^Key|^Digit/, '');
}
/** Writes straight into the live Input object on the key event, so the very next simulation step sees it. */
export class Keys {
  bind: Bindings = { ...DEFAULT_KEYS }; enabled = true; onAction: (a: Action) => void = () => {}; readonly state: Input; private down = new Set<string>();
  /** hold-to-grab off = arrow keys toggle */
  toggleGrabs = false;
  constructor(state: Input) {
    this.state = state;
    addEventListener('keydown', (e: KeyboardEvent) => { if (!this.enabled || (e.target as HTMLElement)?.tagName === 'INPUT') return; const a = this.find(e.code); if (!a) return; e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.set(a, true); this.onAction(a); });
    addEventListener('keyup', (e: KeyboardEvent) => { this.down.delete(e.code); const a = this.find(e.code); if (a) this.set(a, false); });
    addEventListener('blur', () => this.clear());
  }
  private find(code: string): Action | null { if (code === 'ShiftRight') code = 'ShiftLeft'; for (const a in this.bind) if (this.bind[a as Action] === code) return a as Action; return null; }
  private set(a: Action, on: boolean) { if (!HELD.includes(a as keyof Input)) return; const k = a as keyof Input; if (this.toggleGrabs && a[0] === 'g') { if (on) { const was = this.state[k]; this.state.gUp = this.state.gDown = this.state.gLeft = this.state.gRight = false; this.state[k] = !was; } return; } this.state[k] = on; }
  clear() { this.down.clear(); for (const k of HELD) this.state[k] = false; }
}
