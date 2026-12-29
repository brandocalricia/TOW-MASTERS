// What travels between the players and the server. In a match: small binary messages. In the lobby: JSON (see lobby types below).
// A player never sends a place or a score, only keys and when they were pressed.
import { STERN, noInput, type Input, type Sim } from '../sim/rider.ts';
import type { Scorer } from '../sim/score.ts';
import { GRABS, SIGNATURES, SURFACE, type GrabId, type SurfaceId } from '../data/tricks.ts';

/** Goes up whenever old pages could misunderstand the server. An older page is asked to reload. */
export const VERSION = 1;
export const HZ = 120, /** ms between two pictures of the match */ SNAP_MS = 50, /** steps the server waits for the keys of a slow connection: half a second */ LATE = 60, /** steps a player's clock may be early */ EARLY = 36, MAX_RIDERS = 4, /** bytes; nothing a player sends in a match is larger */ MAX_IN = 512;

const KEYS = Object.keys(noInput()) as (keyof Input)[];
export const pressed = (i: Input): number => { let m = 0; for (let k = 0; k < KEYS.length; k++) if (i[KEYS[k]]) m |= 1 << k; return m; };
export const keysOf = (m: number, out: Input = noInput()): Input => { for (let k = 0; k < KEYS.length; k++) out[KEYS[k]] = (m & (1 << k)) !== 0; return out; };
export const ALL_KEYS = (1 << KEYS.length) - 1;

export const enum_ = { keys: 1, clock: 2, shot: 3 } as const;

/** One change of keys: from step `at` on, these are held. */
export interface Change { at: number; mask: number }
/** "Up to step `upto` this is all I pressed." */
export function packKeys(upto: number, list: readonly Change[]): ArrayBuffer {
  const b = new ArrayBuffer(6 + list.length * 4), v = new DataView(b); v.setUint8(0, enum_.keys); v.setUint32(1, upto); v.setUint8(5, list.length);
  list.forEach((c, i) => { v.setUint16(6 + i * 4, Math.max(0, upto - c.at)); v.setUint16(8 + i * 4, c.mask); }); return b;
}
/** null when it is not a message a proper page could have sent. */
export function readKeys(b: ArrayBuffer): { upto: number; list: Change[] } | null {
  if (b.byteLength < 6 || b.byteLength > MAX_IN) return null; const v = new DataView(b), n = v.getUint8(5), upto = v.getUint32(1); if (v.getUint8(0) !== enum_.keys || b.byteLength !== 6 + n * 4) return null;
  const list: Change[] = []; let last = -1; for (let i = 0; i < n; i++) { const at = upto - v.getUint16(6 + i * 4), mask = v.getUint16(8 + i * 4); if (at < last || at < 0 || mask > ALL_KEYS) return null; last = at; list.push({ at, mask }); } return { upto, list };
}
export function packClock(mine: number, server = 0): ArrayBuffer { const b = new ArrayBuffer(17), v = new DataView(b); v.setUint8(0, enum_.clock); v.setFloat64(1, mine); v.setFloat64(9, server); return b; }
export function readClock(b: ArrayBuffer): { mine: number; server: number } | null { if (b.byteLength !== 17) return null; const v = new DataView(b); return v.getUint8(0) === enum_.clock ? { mine: v.getFloat64(1), server: v.getFloat64(9) } : null; }

const MODES = ['water', 'air', 'rail', 'fall'] as const, GRAB = [null, ...Object.keys(GRABS)] as (GrabId | null)[], SURF = [null, ...Object.keys(SURFACE)] as (SurfaceId | null)[], SIG = [null, ...SIGNATURES], POWER = [null, 'magnet', 'boost', 'slowmo'] as const;
/** Numbers sent as 16 bits, with what they are multiplied by. */
const SMALL = [['r', 1000], ['by', 1000], ['vu', 1000], ['vy', 1000], ['yaw', 500], ['flip', 500], ['edge', 10000], ['crouch', 10000], ['load', 10000], ['tension', 10000], ['airT', 1000], ['landImpact', 1000], ['foilH', 10000], ['waterY', 1000], ['fallT', 1000], ['wobble', 10000], ['wobbleDir', 1], ['railB', 10000], ['grabT', 1000], ['surfaceT', 500], ['sigT', 1000], ['passAnim', 10000], ['speed', 1000], ['bpitch', 10000], ['broll', 10000]] as const;
type SmallKey = (typeof SMALL)[number][0];
/** Where a rider is and what they are doing, as others see it. */
export type Shot = Record<SmallKey, number> & { slot: number; step: number; bd: number; u: number; y: number; d: number; mode: (typeof MODES)[number]; switched: boolean; shield: boolean; out: boolean; here: boolean; grab: GrabId | null; surface: SurfaceId | null; sig: (typeof SIGNATURES)[number] | null; power: (typeof POWER)[number]; score: number; combo: number; mult: number };
export const RIDER_BYTES = 1 + 1 + 4 + 12 + SMALL.length * 2 + 4 + 4 + 4 + 1, HEAD = 6;

export function packShots(step: number, riders: readonly { slot: number; n: number; sim: Sim; score: Scorer; out: boolean; here: boolean }[]): ArrayBuffer {
  const b = new ArrayBuffer(HEAD + riders.length * RIDER_BYTES), v = new DataView(b); v.setUint8(0, enum_.shot); v.setUint32(1, step); v.setUint8(5, riders.length); let p = HEAD;
  for (const q of riders) {
    const s = q.sim, a = s as unknown as Record<string, number>; v.setUint8(p++, q.slot); v.setUint8(p++, MODES.indexOf(s.mode) | (s.switched ? 4 : 0) | (s.shield ? 8 : 0) | (q.out ? 16 : 0) | (q.here ? 32 : 0)); v.setUint32(p, q.n); p += 4;
    for (const x of [s.bd, s.u, s.y]) { v.setFloat32(p, x); p += 4; }
    for (const [k, m] of SMALL) { v.setInt16(p, Math.max(-32767, Math.min(32767, Math.round(a[k] * m)))); p += 2; }
    v.setUint8(p++, GRAB.indexOf(s.grab)); v.setUint8(p++, SURF.indexOf(s.surface)); v.setUint8(p++, SIG.indexOf(s.sig)); v.setUint8(p++, Math.max(0, POWER.indexOf(s.power as never)));
    v.setInt32(p, Math.round(q.score.s.score)); p += 4; v.setInt32(p, Math.round(q.score.worth * q.score.mult)); p += 4; v.setUint8(p++, Math.min(255, q.score.mult));
  }
  return b;
}
export function readShots(b: ArrayBuffer): { step: number; riders: Shot[] } | null {
  if (b.byteLength < HEAD) return null; const v = new DataView(b), n = v.getUint8(5); if (v.getUint8(0) !== enum_.shot || b.byteLength !== HEAD + n * RIDER_BYTES) return null; const riders: Shot[] = []; let p = HEAD;
  for (let i = 0; i < n; i++) {
    const o = {} as Record<string, unknown>; o.slot = v.getUint8(p++); const f = v.getUint8(p++); o.mode = MODES[f & 3]; o.switched = !!(f & 4); o.shield = !!(f & 8); o.out = !!(f & 16); o.here = !!(f & 32); o.step = v.getUint32(p); p += 4;
    for (const k of ['bd', 'u', 'y']) { o[k] = v.getFloat32(p); p += 4; } for (const [k, m] of SMALL) { o[k] = v.getInt16(p) / m; p += 2; }
    o.grab = GRAB[v.getUint8(p++)] ?? null; o.surface = SURF[v.getUint8(p++)] ?? null; o.sig = SIG[v.getUint8(p++)] ?? null; o.power = POWER[v.getUint8(p++)] ?? null; o.score = v.getInt32(p); p += 4; o.combo = v.getInt32(p); p += 4; o.mult = v.getUint8(p++);
    o.d = (o.bd as number) - STERN - (o.r as number); riders.push(o as Shot);
  }
  return { step: v.getUint32(1), riders };
}
