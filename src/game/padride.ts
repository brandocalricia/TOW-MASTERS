// A controller while riding, laid out like Skate 3: the right stick is the board, the left stick the body, the triggers are the hands.
// Writes the same few keys the keyboard does, so the ride, the server and the ghosts know no difference. No page and no Gamepad object here: tests use it directly.
import type { Input } from '../sim/rider.ts';
import { brandOf } from './padkeys.ts';

/** A controller at one moment, buttons in the order of the "standard" layout. Sticks: right and down are positive. */
export interface Raw { lx: number; ly: number; rx: number; ry: number; b: boolean[] }
export const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Back: 8, Start: 9, LS: 10, RS: 11, Up: 12, Down: 13, Left: 14, Right: 15 } as const;
export const noRaw = (): Raw => ({ lx: 0, ly: 0, rx: 0, ry: 0, b: new Array(16).fill(false) });

/** The "standard" order, whatever the browser hands over. A DualShock or DualSense in a browser that does not know it comes in its own order. */
export function fromPad(g: Pick<Gamepad, 'axes' | 'buttons' | 'mapping' | 'id'>, r: Raw) {
  const x = g.axes, b = g.buttons, own = g.mapping !== 'standard' && brandOf(g.id) === 'ps' && x.length >= 6, on = (i: number) => (b[i]?.value ?? 0) > 0.35 || !!b[i]?.pressed; r.lx = x[0]; r.ly = x[1]; r.rx = x[2]; r.ry = x[own ? 5 : 3];
  if (!own) { for (let i = 0; i < 16; i++) r.b[i] = on(i); return; }
  const at = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11]; for (let i = 0; i < 12; i++) r.b[i] = on(at[i]);
  const hat = x[9] ?? 2, k = hat > 1.05 ? -1 : Math.round((hat + 1) * 3.5); r.b[B.Up] = k === 7 || k === 0 || k === 1; r.b[B.Right] = k >= 1 && k <= 3; r.b[B.Down] = k >= 3 && k <= 5; r.b[B.Left] = k >= 5 && k <= 7;
}

/** Stick positions, 0 to 1. */
const REST = 0.3, HALF = 0.3, FULL = 0.82, POP = 0.35, STEER = 0.26, FLIP = 0.55;
/** A stick on its way to the edge passes the middle; only one that stays there presses the nose or the tail. */
const STAY = 0.09;
const KEYS: (keyof Input)[] = ['left', 'right', 'fwd', 'back', 'jump', 'gUp', 'gDown', 'gLeft', 'gRight', 'alt', 'sig'];

export class PadRide {
  /** what it holds down right now */ readonly now: Record<keyof Input, boolean> = Object.fromEntries(KEYS.map((k) => [k, false])) as Record<keyof Input, boolean>;
  /** 0..1, how far the steering stick is out; 1 where half steering makes no sense */ strength = 1;
  private stick: 'idle' | 'down' | 'up' | 'spent' = 'spent'; private stay = 0; private zone: '' | 'gUp' | 'gDown' | 'gLeft' | 'gRight' = ''; private air = false; private trick = false; private hadB = true; private soft = false; private duty = 0;
  /** From a menu into the ride: whatever is still held must be let go first. */
  private stale: boolean[] = new Array(16).fill(true);
  enter() { this.stale.fill(true); this.stick = 'spent'; this.trick = this.soft = false; this.hadB = true; this.air = false; this.zone = ''; this.duty = 0; }

  /** Reads the controller once for every picture. */
  read(p: Raw, mode: string, wobbling: boolean, dt: number) {
    const n = this.now, b = p.b, st = this.stale; for (let i = 0; i < 16; i++) if (!b[i]) st[i] = false; const on = (i: number) => b[i] && !st[i];
    const air = mode === 'air', lt = on(B.LT), rt = on(B.RT), hands = lt || rt, ax = Math.abs(p.lx), ay = Math.abs(p.ly), rx = Math.abs(p.rx), ry = Math.abs(p.ry);
    for (let i = 0; i < KEYS.length; i++) n[KEYS[i]] = false;
    // drifting off a ramp with half a stick is no spin yet: back to the middle first, or all the way out
    if (air && !this.air && this.strength < 1 && ax > STEER) this.soft = true; if (!air || ax < STEER || ax > 0.85) this.soft = false;
    if (air !== this.air) { this.air = air; this.trick = false; }
    const steer = ax > STEER && !this.soft && (!air || ax > ay * 0.45); n.left = steer && p.lx < 0; n.right = steer && p.lx > 0;
    this.strength = air || mode !== 'water' || wobbling || hands ? 1 : Math.min(1, Math.max(0.3, (ax - 0.15) / 0.65));
    if (air) { const f = ay > FLIP && ay > ax * 0.6; n.fwd = f && p.ly < 0; n.back = f && p.ly > 0; }
    else { n.fwd = on(B.A) || on(B.X) || hands; n.back = on(B.B) && !n.fwd; }
    // the signature trick: B pressed in the air, and for as long as it stays down the right stick picks the trick
    if (air && on(B.B) && !this.hadB) this.trick = true; if (!on(B.B)) this.trick = false; this.hadB = b[B.B]; n.sig = this.trick;
    n.alt = on(B.RB) || (!air && on(B.Y));
    // the right stick: pull and flick
    if (this.trick || (air && hands)) this.stick = 'spent';
    if (this.stick === 'spent') { if (rx < REST && ry < REST) this.stick = 'idle'; }
    else if (this.stick === 'idle') { if (ry > FULL && ry > rx) this.stick = p.ry > 0 ? 'down' : 'up'; }
    else if (this.stick === 'down' ? p.ry < POP : p.ry > -POP) this.stick = 'spent';
    n.jump = this.stick === 'down' || this.stick === 'up';
    if (this.trick) { if (ry > 0.5 && ry >= rx) n[p.ry < 0 ? 'gUp' : 'gDown'] = true; else if (rx > 0.5) n[p.rx < 0 ? 'gLeft' : 'gRight'] = true; }
    else if (air) { // up lifts the tail into the hand, down the nose, as in Skate
      if (hands) { if (ry > 0.4) n[p.ry < 0 ? 'gDown' : 'gUp'] = true; else { n.gLeft = lt; n.gRight = rt; } } this.zone = ''; this.stay = 0;
    } else {
      const z = this.stick !== 'idle' ? '' : rx > HALF && rx > ry ? (p.rx < 0 ? 'gLeft' : 'gRight') : ry > HALF ? (p.ry < 0 ? 'gUp' : 'gDown') : ''; if (z !== this.zone) { this.zone = z; this.stay = 0; } else if (z) this.stay += dt; if (z && this.stay >= STAY) n[z] = true;
    }
  }
  /** Half a stick is half a cut: the steering key goes down for that share of the steps. Called before every step of the ride. True: keep it down. */
  pulse(): boolean { if (this.strength >= 1 || this.now.jump) return true; this.duty += this.strength; if (this.duty < 1) return false; this.duty -= 1; return true; }
}
