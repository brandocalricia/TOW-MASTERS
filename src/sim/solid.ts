// What a solid is to the rider: a turned box with round corners at nine heights, fitted to the drawn model (data/solidshapes.ts).
import { AT, SHAPES } from '../data/solidshapes.ts';
import type { Feature } from './world.ts';

const TURNED = new Set(['log', 'rock', 'boulder', 'iceberg', 'icefloe', 'wreck', 'canoe', 'mine', 'buoy', 'sandbar', 'tree']);
/** These ride on the waves, everything else stands on the bed. */
export const FLOATS = new Set(['buoy', 'log', 'canoe', 'duck', 'catamaran', 'container', 'channelmark', 'jetski', 'iceberg', 'icefloe', 'wreck', 'mine', 'spout', 'ferry']);
/** These cross straight over the river, whatever way it bends just there, and never turn: they are drawn and hit square to the world, not to the river. */
export const SQUARE = new Set(['ferry']);
/** How far a solid is turned around its middle, before the river's own direction. The drawing uses the same number. */
export const solidYaw = (f: Feature) => (TURNED.has(f.skin) ? (f.skin === 'log' || f.skin === 'canoe' ? Math.sin(f.variant * 3.1) * 0.7 : f.variant * 1.7) : f.skin === 'duck' ? (f.rate > 0 ? Math.PI / 2 : -Math.PI / 2) : f.skin === 'ferry' ? (f.rate < 0 ? Math.PI / 2 : -Math.PI / 2) : 0);
/** Drifting things turn a little as they cross. Tied to the boat's place, so the drawing and a replay always agree. */
export const driftYaw = (f: Feature, bd: number) => (f.rate && f.skin !== 'duck' && !SQUARE.has(f.skin) ? (bd - f.d) * 0.004 * Math.sign(f.rate) : 0);
export const solidShape = (map: string, f: Feature): readonly number[] | null => SHAPES[`${map}/${f.skin}/${f.variant % 3}`] ?? null;
const slices = (s: readonly number[]) => (s.length - 2) / 5;

/** Gives a freshly made solid its real size: half width across the river in r, length along it in len, top in h. */
export function sizeSolid(map: string, f: Feature): Feature {
  const s = (f.shape = solidShape(map, f)); if (!s) { f.len = f.r * 2; return f; }
  if (f.rate && !SQUARE.has(f.skin)) { let R = 0; R = Math.hypot(Math.abs(s[2]) + s[4], Math.abs(s[3]) + s[5]) - s[6] * 0.414; f.r = R; f.len = R * 2; }
  else { const a = solidYaw(f) + s[0], c = Math.cos(a), q = Math.sin(a), ac = Math.abs(c), as = Math.abs(q), bx = s[4] - s[6], bz = s[5] - s[6], mu = s[2] * c + s[3] * q, md = -(-s[2] * q + s[3] * c); f.r = Math.abs(mu) + bx * ac + bz * as + s[6]; f.len = 2 * (Math.abs(md) + bx * as + bz * ac + s[6]); }
  f.h = s[1]; return f;
}

export const touch = { gap: 0, nu: 0, nd: 0 };
/** Distance from a point (du right, dd ahead of the solid's middle, y above its base) to the solid at that height, with the way out in nu, nd. No allocation. */
export function probe(f: Feature, yaw: number, du: number, dd: number, y: number): number {
  const s = f.shape; if (!s) { const l = Math.sqrt(du * du + dd * dd) || 1; touch.nu = du / l; touch.nd = dd / l; return (touch.gap = y > f.h ? 99 : l - f.r); }
  const n = slices(s); let k = 0; while (k + 1 < AT.length && y >= AT[k + 1]) k++; if (k >= n || y > s[1]) { touch.nu = touch.nd = 0; return (touch.gap = 99); }
  // between two heights the smaller, higher one takes over halfway
  if (k + 1 < AT.length && y > (AT[k] + AT[k + 1]) / 2) { if (k + 1 >= n) { if (y > s[1] - 0.05) { touch.nu = touch.nd = 0; return (touch.gap = 99); } } else k++; }
  const a = yaw + s[0], c = Math.cos(a), q = Math.sin(a), z = -dd, o = 2 + k * 5, lx = du * c - z * q - s[o], lz = du * q + z * c - s[o + 1], cr = s[o + 4], ax = Math.abs(lx) - s[o + 2] + cr, az = Math.abs(lz) - s[o + 3] + cr;
  let nx = 0, nz = 0, g = 0; if (ax > 0 && az > 0) { const l = Math.sqrt(ax * ax + az * az) || 1; g = l - cr; nx = ax / l; nz = az / l; } else if (ax > az) { g = ax - cr; nx = 1; } else { g = az - cr; nz = 1; }
  if (lx < 0) nx = -nx; if (lz < 0) nz = -nz; touch.nu = nx * c + nz * q; touch.nd = -(-nx * q + nz * c); return (touch.gap = g);
}
