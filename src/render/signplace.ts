// Where the warning signs of a rough sea stand, how big they are and how solid. Numbers only, no three.js, so the line-of-sight test
// (tests/sight.test.ts) checks exactly what is drawn (signs.ts).
/** Seas with more swell than this hide things behind their waves and get the raised signs. */
export const ROUGH = 1;
/** Metres ahead where a sign begins to show, and where it has its full strength. */
export const SIGN_FAR = 135, SIGN_FULL = 118;
/** How high the long waves of a sea reach above its middle: the four swells of makeWaves on top of each other. */
export const swellReach = (swell: number, amount: number) => swell * 1.11 * amount;
export type SignKind = 1 | 2 | 3; // hazard, ramp, rail
export interface SignPlace { /** middle of the sign, world height */ y: number; /** width and height, metres */ s: number; /** 0 to 1 */ a: number }
const smooth = (a: number, b: number, x: number) => { const t = x < a ? 0 : x > b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
/** On a 900 pixel high picture a sign is about 30 pixels at 2.5 seconds and 24 at 4. top: height of the thing's highest point; swell: how high the long waves of this sea reach today; dd: metres ahead of the rider. */
export function signPlace(top: number, swell: number, dd: number, kind: SignKind, out: SignPlace): SignPlace {
  const friend = kind !== 1, far = smooth(16, 46, dd), s = (0.3 + 0.058 * Math.min(dd, 58) + 0.032 * Math.min(Math.max(dd - 58, 0), 54)) * (friend ? 0.84 : 1);
  // Over the crests while it is far, down on the thing as it comes near. Rising with the thing a little keeps the two together.
  const low = top + 0.35 + s * 0.5, high = Math.max(low, swell * 1.35 + 0.75 + s * 0.5 + top * 0.25);
  out.s = s; out.y = low + (high - low) * far;
  out.a = (1 - smooth(SIGN_FULL, SIGN_FAR, dd)) * smooth(5, 17, dd) * (0.72 + 0.27 * smooth(24, 48, dd)); return out;
}
/** The sea monster comes out of the water as the rider gets near: how far its back wants to be up, 0 to 1, at dd metres, and how fast it follows (per second). render/monster.ts and its signs share this. */
export const risen = (dd: number) => 1 - smooth(66, 112, dd), RISE = 3.2;
/** Strength of the sign over a piece of the monster that is this far up. */
export const riseSign = (rise: number) => smooth(0.12, 0.55, rise);
