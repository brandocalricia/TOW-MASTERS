// What the buttons of a controller are called, on the screen and in the texts. The layout is the one of Skate 3.
import type { Action } from '../data/tricks.ts';
import type { Bindings } from './input.ts';

export type Brand = 'xbox' | 'ps';
/** Whose names are shown. Set by ui/pad.ts when a controller is used. */
export const pad = { /** the controller was used last, not the keyboard */ on: false, brand: 'xbox' as Brand };
const PS: Record<string, string> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', LS: 'L', RS: 'R', Start: 'Options', Back: 'Create' }, XB: Record<string, string> = { Start: 'Menu', Back: 'View' };
/** "RT + RS ↓" in the words of the controller in hand. */
export const padLabel = (t: string, brand: Brand = pad.brand) => t.split(' ').map((w) => (brand === 'ps' ? PS : XB)[w] ?? w).join(' ');
export const brandOf = (id: string): Brand => (/054c|sony|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'ps' : 'xbox');

/** In the place of the keyboard's keys wherever a text names them. "P:" marks them for keyLabel. In the air, where most tricks are: */
export const PAD_KEYS: Bindings = { left: 'P:LS ←', right: 'P:LS →', fwd: 'P:LS ↑', back: 'P:LS ↓', jump: 'P:RS ↓', gUp: 'P:RT + RS ↓', gDown: 'P:LT + RS ↑', gLeft: 'P:LT', gRight: 'P:RT', alt: 'P:RB', sig: 'P:B', restart: 'P:LB + D-pad ↑', pause: 'P:Start', music: 'P:LB + D-pad ↓', nextSong: 'P:LB + D-pad →', pauseSong: 'P:LB + D-pad ←', mute: 'P:', camera: 'P:Back' };
const WATER: Partial<Bindings> = { fwd: 'P:A', back: 'P:B', gUp: 'P:RS ↑ halfway', gDown: 'P:RS ↓ halfway', gLeft: 'P:RS ←', gRight: 'P:RS →' }, SIG: Partial<Bindings> = { gUp: 'P:RS ↑', gDown: 'P:RS ↓', gLeft: 'P:RS ←', gRight: 'P:RS →' };
/** The same four actions sit elsewhere on the water and for a signature trick. With a keyboard nothing changes. */
export const keysOf = (b: Bindings, group: string): Bindings => (!b.jump.startsWith('P:') ? b : group === 'Surface' ? { ...b, ...WATER } : group === 'Signature' ? { ...b, ...SIG } : b);
/** Which keys stand for "any grab". */
export const grabKeys = (b: Bindings): Action[] => (b.jump.startsWith('P:') ? ['gLeft', 'gRight'] : ['gUp', 'gDown', 'gLeft', 'gRight']);

/** The whole layout for the page in Settings: button, what it does in Skate 3, what it does here. */
export const LAYOUT: [string, [string, string][]][] = [
  ['On the water', [['LS', 'Steer. A little gives a soft cut.'], ['RS ↓ then ↑', 'Jump: pull down to load, flick up to pop'], ['RS ↑ then ↓', 'Jump from the nose'], ['RS ↑ or ↓ halfway', 'Nose press, tail press'], ['RS ← or →', 'Butters'], ['A or X', 'Push: lean in for speed'], ['B', 'Brake'], ['LT or RT', 'Crouch and pump for speed'], ['Y or RB', 'Switch stance']]],
  ['In the air', [['LS ← or →', 'Spin'], ['LS ↑ or ↓', 'Front flip, back flip'], ['LT', 'Left hand grab: Melon'], ['RT', 'Right hand grab: Indy'], ['LT or RT + RS ↑', 'Tailgrab'], ['LT or RT + RS ↓', 'Nosegrab'], ['RB', 'Handle pass while spinning'], ['B', 'Signature trick with full Flow. A stick picks which one.']]],
  ['Any time', [['LB + D-pad ↑', 'Back to the start'], ['LB + D-pad ↓', 'Your music'], ['LB + D-pad ←', 'Stop or start the music'], ['LB + D-pad →', 'Next song'], ['D-pad', 'Gestures when you ride online'], ['Back', 'Camera'], ['Start', 'Pause'], ['Y', 'After a fall: ride again'], ['A', 'After a fall: carry on']]],
];
