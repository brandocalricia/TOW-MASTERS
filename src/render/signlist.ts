// All signs of one picture: collected in any order, then painted from far to near, so that the sign of the next thing always lies on top.
// Numbers only, no three.js, so tests/sight.test.ts can look at the same list that signs.ts draws.
import { signPlace, swellReach, type SignKind } from './signplace.ts';

/** Where a sign stood in the last picture, kept by the owner of the thing. my is NaN before its first one. */
export interface SignWas { mx: number; my: number }
export const MAX_SIGNS = 80;
const place = { y: 0, s: 0, a: 0 }, f32 = () => new Float32Array(MAX_SIGNS);
const smooth = (a: number, b: number, v: number) => { const t = v < a ? 0 : v > b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };

export class SignList {
  n = 0; /** slots from the farthest to the nearest, after arrange() */ readonly order = new Int32Array(MAX_SIGNS); private reach = 0; private big = 1;
  /** x, z: the thing; top: its highest point; mid: middle of the sign; foot: its lower end; s: size; a: strength 0 to 1; dx, dy: moved since the last picture; ahead: metres in front of the rider */
  readonly x = f32(); readonly z = f32(); readonly top = f32(); readonly mid = f32(); readonly foot = f32(); readonly s = f32(); readonly a = f32(); readonly dx = f32(); readonly dy = f32(); readonly ahead = f32(); readonly kind = new Uint8Array(MAX_SIGNS);
  /** swell: Map.sea.swell; amount: how strong it is today (Sim.swellAmt); big: 1.3 for the "high" markers. */
  begin(swell: number, amount: number, big = 1) { this.n = 0; this.reach = swellReach(swell, amount); this.big = big; }
  /** dd: metres ahead of the rider; strength: 0 to 1, for things that are still rising or already sinking. */
  put(x: number, top: number, z: number, kind: SignKind, dd: number, was: SignWas, strength = 1) {
    if (this.n >= MAX_SIGNS) return; signPlace(top, this.reach, dd, kind, place); const a = place.a * strength; if (a < 0.02) return;
    const k = this.n++, s = place.s * this.big, foot = place.y - place.s * 0.5, mid = foot + s * 0.5, seen = was.my === was.my;
    this.x[k] = x; this.z[k] = z; this.top[k] = top; this.mid[k] = mid; this.foot[k] = foot; this.s[k] = s; this.a[k] = a; this.kind[k] = kind; this.ahead[k] = dd; this.dx[k] = seen ? x - was.mx : 0; this.dy[k] = seen ? mid - was.my : 0; was.mx = x; was.my = mid;
  }
  /** Sorts from far to near as seen from the camera, and lets a friendly sign step back where the hazard in front of it stands in the same spot of the picture. */
  arrange(cx: number, cy: number, cz: number) {
    const { n, order: o, x, z, mid, s, a, kind } = this;
    for (let i = 0; i < n; i++) { let k = i; while (k > 0 && z[o[k - 1]] > z[i]) { o[k] = o[k - 1]; k--; } o[k] = i; }
    for (let i = 0; i < n; i++) {
      const f = o[i], df = cz - z[f]; if (kind[f] === 1 || df < 1) continue; let hid = 0;
      for (let j = i + 1; j < n; j++) { const h = o[j], dh = cz - z[h]; if (kind[h] !== 1 || dh < 1) continue; const reach = (s[f] / df + s[h] / dh) * 0.5, u = x[f] / df - cx / df - (x[h] - cx) / dh, v = (mid[f] - cy) / df - (mid[h] - cy) / dh, c = (1 - smooth(0.5 * reach, reach, Math.sqrt(u * u + v * v))) * Math.min(1, a[h] * 1.2); if (c > hid) hid = c; }
      a[f] *= 1 - 0.85 * hid;
    }
  }
}
