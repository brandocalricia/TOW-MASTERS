// How strongly another rider shows. Pure numbers, no three.js, so the rules can be tested.
// The own ride always comes first: what lies over the rider, a ramp face, an obstacle or the landing spot goes down to its outline.
// Everywhere else a ghost reads at first glance, on dark water as on a bright sky.
export type OthersMode = 'ghost' | 'outline' | 'solid' | 'hidden';
/** Shares 0..1: inside of the body, its outline, the same for the boat, and the rope. */
export interface Shares { fill: number; line: number; boat: number; boatLine: number; rope: number }
export interface Seen {
  shown: boolean; stale: boolean; /** metres to the own rider */ near: number; /** metres to the camera */ cam: number;
  /** 0 middle of the picture, 1 upper or lower edge */ off: number; /** 0..1: lies over the own rider's body */ own: number; /** 0..1: straight on a ramp, an obstacle or the landing spot */ covers: number; /** the same for the boat */ boatCovers: number; /** metres between the two boats */ boats: number; time: number;
}
export const shares = (): Shares => ({ fill: 0, line: 0, boat: 0, boatLine: 0, rope: 0 });
export const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Closer together than this the other boat is not drawn at all. */
export const BOATS_APART = 14;
/** Where the shares want to be now. */
export function want(o: Shares, s: Seen, mode: OthersMode): Shares {
  o.fill = o.line = o.boat = o.boatLine = o.rope = 0; if (!s.shown || mode === 'hidden') return o;
  const free = (0.25 + 0.75 * ease(1.2, 4, s.near)) * (0.85 + 0.15 * ease(0.1, 0.5, s.off)) * (1 - 0.9 * s.covers) * (1 - s.own), lens = ease(2, 4.5, s.cam), far = ease(BOATS_APART, BOATS_APART + 7, s.boats), pulse = s.stale ? 0.5 + 0.3 * Math.sin(s.time * 4.2) : 1;
  if (mode === 'solid') { const k = (0.2 + 0.8 * free) * lens * (s.stale ? 0.3 + 0.2 * Math.sin(s.time * 4.2) : 1); o.fill = k; o.boat = k * far * (1 - 0.6 * s.boatCovers); o.rope = k * 0.8; return o; }
  o.line = (0.7 + 0.3 * free) * (1 - 0.9 * s.own) * lens * pulse; o.fill = mode === 'outline' ? 0 : 0.74 * free * lens * (s.stale ? 0.4 : 1); // the outline stays clear, only over the own rider it almost goes: pieces of it along the own board looked like a fault. The name above still says who is there
  const quiet = far * (1 - 0.6 * s.boatCovers); o.boatLine = o.line * 0.5 * quiet; o.boat = o.fill * 0.4 * quiet; o.rope = o.line * 0.5; return o;
}
const K = ['fill', 'line', 'boat', 'boatLine', 'rope'] as const;
/** Everything comes and goes in about a third of a second, except the pulse of a broken line, which is slow enough by itself. */
export function toward(a: Shares, b: Shares, dt: number): boolean { const k = 1 - Math.exp(-dt * 6.5); let any = false; for (let i = 0; i < 5; i++) { const n = K[i]; a[n] += (b[n] - a[n]) * k; if (a[n] < 0.004 && b[n] === 0) a[n] = 0; if (a[n] > 0) any = true; } return any; }
/** How much a round thing (x, y, radius r, distance d) hides another behind it. Screen units: half the picture's height. 0..1. */
export function covering(x: number, y: number, r: number, d: number, X: number, Y: number, R: number, D: number): number { return d > D + 1 ? 0 : 1 - ease(0.55, 1, Math.hypot(x - X, y - Y) / (r + R)); }
/** The name: nearly always, or nobody knows that a friend is there; weaker where it would lie over the own rider. */
export const nameShare = (s: Seen, onOwn: number) => (s.shown && !s.stale ? ease(4, 7, s.cam) * ease(1, 3, s.near) * (1 - ease(260, 340, s.cam)) * (1 - 0.6 * onOwn) : 0);
