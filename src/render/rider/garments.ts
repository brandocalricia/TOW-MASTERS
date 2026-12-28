// What each outfit item looks like: where it covers the body (a signed field in canonical decimetres), how far it stands off, and how it is painted.
// Paint functions run once per texel while baking. Nothing here runs during play.
import type { Worn } from '../../data/look.ts';

/** One surface point in canonical space. arm: 0 shoulder, 1 elbow, 2 wrist, 3 finger tip, -1 elsewhere. ax = |x|. f = garment field here. */
export interface Pt { x: number; y: number; z: number; arm: number; ax: number; f: number }
/** Texel result. rgb 0..1 (sRGB), h = height in millimetres, ro = roughness, me = metal. */
export interface Tex { r: number; g: number; b: number; h: number; ro: number; me: number }
export type Field = (x: number, y: number, z: number, arm: number) => number;
export type Paint = (p: Pt, o: Tex) => void;
export interface Shell {
  field: Field; paint: Paint; /** metres off the skin */ off: number | ((x: number, y: number, z: number, arm: number, f: number) => number);
  /** smoothing passes: irons out anatomy, higher = looser cloth */ smooth: number; /** 0 = main cloth area of the atlas, 1 = second layer (torso only) */ layer?: 0 | 1;
  /** remove skin this far inside the edge (dm) */ hide?: number; rim?: number; /** 1 = woven cloth look, 0 = neoprene */ weave?: number;
}
type RGB = [number, number, number];
export const rgb = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const set = (o: Tex, c: RGB, k = 1) => { o.r = c[0] * k; o.g = c[1] * k; o.b = c[2] * k; };
const blend = (o: Tex, c: RGB, t: number) => { if (t <= 0) return; o.r += (c[0] - o.r) * t; o.g += (c[1] - o.g) * t; o.b += (c[2] - o.b) * t; };
/** 1 inside |d| < w with a soft edge of e */
const band = (d: number, w: number, e = 0.012) => 1 - ss(w - e, w + e, Math.abs(d));
const hash = (x: number, y: number, z = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = x - xi, v = y - yi, w = z - zi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), H = (i: number, j: number, k: number) => hash(xi + i, yi + j, zi + k), L = (p: number, q: number, t: number) => p + (q - p) * t;
  return L(L(L(H(0, 0, 0), H(1, 0, 0), a), L(H(0, 1, 0), H(1, 1, 0), a), b), L(L(H(0, 0, 1), H(1, 0, 1), a), L(H(0, 1, 1), H(1, 1, 1), a), b), c);
}
export const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.17;
const hash2 = hash;

// ---------- shapes on the body
const ARM_L = 1.95; // canonical upper arm length in dm, turns arm parameter into decimetres
const neck = (y: number, z: number, h = 5.95) => h - 0.35 * (z - 0.1) - y;
/** Sleeve ends at `s`; without sleeves the opening follows the shoulder at |x| = cut. */
const sleeve = (x: number, y: number, arm: number, s: number, cut = 1.62) => (s > 0 ? (arm < 0 ? 1 : (s - arm) * ARM_L) : cut + 0.7 * ss(4.3, 2.4, y) - Math.abs(x));
const scoop = (x: number, y: number, z: number, w: number, d: number) => (y < 4 || z < -0.6 && d < 0 ? 1 : Math.hypot(x / w, (Math.min(y, 6.1) - 6.1) / d) - 1); // >0 outside the opening
const sm = (a: number, b: number, k = 0.12) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

const top = (sl: number, hem: number, nk = 5.95, cut = 1.62): Field => (x, y, z, arm) => Math.min(neck(y, z, nk), sleeve(x, y, arm, sl, cut), arm >= 0 ? 9 : y - hem);
const tank = (hem: number): Field => (x, y, z, arm) => { const f = sm(sleeve(x, y, arm, 0, 1.45), scoop(x, y, z, 0.86, z > 0.3 ? 1.35 : 0.8) * 0.8); return Math.min(f, arm >= 0 ? 9 : y - hem); };
const bottoms = (waist: number, hem: number): Field => (x, y, z, arm) => (arm >= 0 ? -1 : Math.min(waist + 0.12 * (0.3 - z) - y, y - hem - (hem > -7 ? 0.1 * Math.abs(x) : 0)));
const all = (sl: number, hem: number, nk = 6.15): Field => (x, y, z, arm) => Math.min(neck(y, z, nk), sleeve(x, y, arm, sl, 1.5), arm >= 0 ? 9 : y - hem);
const brief: Field = (x, y, z, arm) => (arm >= 0 ? -1 : Math.min(0.95 + 0.1 * (0.3 - z) - y, y + 0.95 - Math.max(0, Math.abs(x) - 0.25) * (z > 0.2 ? 1.05 : 0.62)));

// ---------- paint kit
const folds = (p: Pt, k = 1) => (fbm(p.x * 0.9 + 3, p.y * 0.55, p.z * 0.9 + 7) - 0.5) * 3.2 * k + (noise(p.x * 3, p.y * 1.4, p.z * 3) - 0.5) * 0.9 * k;
/** Stitch line at distance d (dm): a shallow groove with thread bumps. */
function seam(o: Tex, d: number, along: number, c: RGB | null, w = 0.018) { const a = Math.abs(d); if (a > 0.09) return; o.h -= 0.35 * (1 - ss(0, 0.05, a)); const t = band(a - 0.035, w * 0.5, 0.006) * (Math.sin(along * 70) > -0.35 ? 1 : 0); if (t > 0) { o.h += 0.3 * t; if (c) blend(o, c, t * 0.85); } }
function hemline(o: Tex, f: number, along: number, c: RGB | null) { if (f < 0.35) { o.h += 0.35 * (1 - ss(0.16, 0.2, f)); seam(o, f - 0.18, along, c, 0.014); } }
/** Side of the body: angle around the vertical axis, 0 = front, pi = back. */
const angle = (p: Pt, cx = 0, cz = 0.25) => Math.atan2(p.x - cx, p.z - cz);
const legA = (p: Pt) => { const s = p.x < 0 ? -1 : 1, k = Math.min(1, Math.max(0, -p.y / 7.5)); return Math.atan2((p.x - s * (1.05 + 1.1 * k)) * s, p.z - 0.25 + 0.2 * k); }; // 0 front, +-pi back, + = outside
const zip = (o: Tex, d: number, y: number, c: RGB) => { const a = Math.abs(d); if (a < 0.12) { o.h += a < 0.03 ? 0.7 + 0.35 * Math.sign(Math.sin(y * 160 + (d > 0 ? Math.PI : 0))) : 0.25; if (a < 0.03) { set(o, c); o.ro = 0.35; o.me = 0.8; } else blend(o, [0.06, 0.06, 0.07], 0.8); } };
const NEO = (o: Tex, c: RGB) => { set(o, c); o.ro = 0.62; o.me = 0; o.h = 0; };
const CLOTH = (o: Tex, c: RGB, p: Pt, k = 1) => { set(o, c); o.ro = 0.82; o.me = 0; o.h = folds(p, k); };

/** Simple original emblem: a wave in a circle. Returns coverage 0..1 at local coordinates in -1..1. */
export function badge(u: number, v: number): number {
  const r = Math.hypot(u, v); if (r > 1.02) return 0; const ring = band(r - 0.92, 0.07, 0.03), w1 = band(v - 0.18 - 0.2 * Math.sin(u * 5), 0.08, 0.03), w2 = band(v + 0.12 - 0.2 * Math.sin(u * 5 + 0.7), 0.08, 0.03), w3 = band(v + 0.42 - 0.2 * Math.sin(u * 5 + 1.4), 0.08, 0.03);
  return Math.max(ring, r < 0.82 ? Math.max(w1, w2, w3) : 0);
}
const chestBadge = (o: Tex, p: Pt, c: RGB, x = -0.62, y = 4.55, s = 0.34) => { if (p.z > 0.4 && p.arm < 0) { const t = badge((p.x - x) / s, (p.y - y) / s); if (t) { blend(o, c, t); o.h += 0.15 * t; } } };
const backBadge = (o: Tex, p: Pt, c: RGB, y = 4.4, s = 0.8) => { if (p.z < 0.1 && p.arm < 0) { const t = badge(-p.x / s, (p.y - y) / s); if (t) { blend(o, c, t); o.h += 0.15 * t; } } };

type Pattern = (p: Pt, o: Tex, c: RGB[]) => void;
const flower = (p: Pt, o: Tex, c: RGB[], s: number) => { // hibiscus-like blooms on a jittered grid around the body
  const a = p.arm >= 0 ? p.arm * 2.1 : p.y, b = p.arm >= 0 ? Math.atan2(p.z - 0.3, p.y) * 1.4 : Math.atan2(p.x, p.z - 0.2) * 1.55, gx = Math.floor(b / s), gy = Math.floor(a / s);
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
    const h = hash2(gx + i, gy + j, 5), h2 = hash2(gx + i, gy + j, 9), dx = b / s - (gx + i + 0.2 + h * 0.6), dy = a / s - (gy + j + 0.2 + h2 * 0.6), r = Math.hypot(dx, dy) * 2.1, t = Math.atan2(dy, dx) + h * 6;
    if (h2 < 0.4) { const u = dx * Math.cos(h * 6) + dy * Math.sin(h * 6), v = -dx * Math.sin(h * 6) + dy * Math.cos(h * 6), l = Math.abs(v) - 0.16 * (1 - (u / 0.5) ** 2); if (Math.abs(u) < 0.5) { const k = 1 - ss(-0.01, 0.02, l); blend(o, c[2], k * 0.9); blend(o, shade(c[2], 0.6), k * band(v, 0.012, 0.01)); } continue; }
    const pet = 0.62 + 0.26 * Math.abs(Math.cos(t * 2.5)); if (r < pet) { blend(o, c[1], 1 - ss(pet - 0.05, pet, r)); blend(o, mix(c[1], [1, 1, 1], 0.55), 0.7 * (1 - ss(0.1, 0.45, r))); blend(o, shade(c[1], 0.6), 0.5 * band(Math.sin(t * 2.5), 0.12, 0.1) * ss(0.1, 0.4, r)); if (r < 0.12) set(o, [1, 0.86, 0.3]); }
  }
};
const flames: Pattern = (p, o, c) => { const a = legA(p) * 2.2 + p.x, t = p.y + 3.4 - (1.25 + 0.75 * Math.sin(a * 2.3) + 0.45 * Math.sin(a * 5.1 + 1)) * (0.75 + 0.3 * noise(a, 1, 2)); if (t < 0) { blend(o, c[1], 1 - ss(-0.03, 0, t)); blend(o, c[2], 1 - ss(-0.62, -0.5, t)); blend(o, [1, 1, 0.85], 1 - ss(-1.3, -1.1, t)); } };

function shortsPaint(c: RGB[], kind: string): Paint {
  return (p, o) => {
    CLOTH(o, c[0], p, 1.1); const la = legA(p), hem = p.f;
    if (kind === 'stripe') { const s = Math.abs(la) - 1.57, side = p.y < 0.8 && la > 0; if (side) { blend(o, c[1], band(s, 0.34)); blend(o, c[2], band(s, 0.1)); } }
    if (kind === 'short') { if (la > 0) blend(o, c[1], band(la - 1.57, 0.12)); blend(o, c[2], band(hem - 0.12, 0.1)); }
    if (kind === 'floral') flower(p, o, c, 0.85);
    if (kind === 'check') { const s = 0.42, u = Math.floor((p.x + 20) / s) + Math.floor((p.y + 20) / s) + (p.z > 0.25 ? 0 : 1); if (u & 1) blend(o, c[1], 1); }
    if (kind === 'flame') flames(p, o, c);
    if (kind === 'cargo') { const d = Math.max(Math.abs(la - 1.45) - 0.6, Math.abs(p.y + 2.1) - 0.55); if (d < 0.05 && la > 0) { o.h += 1.4 * (1 - ss(-0.02, 0.05, d)); seam(o, d + 0.06, p.y + la, shade(c[1], 0.9)); if (p.y > -1.85) o.h += 0.8; } }
    if (p.y > 1.18) { o.h += 0.8; blend(o, kind === 'floral' ? c[0] : shade(c[0], 0.82), 1); if (Math.abs(p.x) > 0.5) o.h += 0.5 * Math.sin(angle(p) * 60); } // waistband, elastic at the sides
    seam(o, p.y - 1.18, angle(p) * 1.4, c[1]); if (p.y < 1.1) { seam(o, la > 0 ? (la - 1.57) * 0.8 : 9, p.y, null); hemline(o, hem, la, c[1]); }
    if (p.z > 0.5 && p.y > 0.2 && p.y < 1.25) { zip(o, 9, p.y, c[1]); seam(o, p.x, p.y, c[1]); const lace = band(Math.abs(p.x) - (0.1 + 0.18 * (1.1 - p.y)), 0.022, 0.008); if (p.y > 0.55 && lace) { blend(o, [0.92, 0.91, 0.88], lace); o.h += 1.3 * lace; } }
    if (p.z < 0.1 && p.x > 0.35 && p.x < 1.25) { const d = Math.max(Math.abs(p.x - 0.8) - 0.38, Math.abs(p.y + 0.05) - 0.42); if (d < 0.06) { o.h += 0.8 * (1 - ss(0, 0.04, d)); seam(o, d + 0.05, p.y + p.x, c[1]); } }
  };
}
function suitPaint(id: string, c: RGB[]): Paint {
  return (p, o) => {
    NEO(o, c[0]); const la = legA(p), a = angle(p), side = Math.abs(Math.abs(a) - 1.57), arm = p.arm;
    const legSide = p.y < 0.4 && la > 0 ? Math.abs(la - 1.57) : 9, torso = arm < 0 && p.y > 0.4;
    if (id === 'springsuit') { if (torso) { const e = side - (0.42 + 0.12 * Math.sin(p.y * 1.3)); blend(o, c[1], 1 - ss(-0.01, 0.01, e)); seam(o, e, p.y, c[2]); } else if (arm < 0) { blend(o, c[1], 1 - ss(0.4, 0.42, legSide)); seam(o, legSide - 0.41, p.y, c[2]); } if (arm > 0.32) { blend(o, c[1], 1); } seam(o, (arm - 0.32) * ARM_L, p.z * 3, c[2]); }
    if (id === 'shortjohn' || id === 'longjohn') { if (torso) { const y = p.y - (4.05 + 0.25 * Math.cos(a)); blend(o, c[1], band(y, 0.16)); blend(o, c[2], band(y - 0.3, 0.05)); } if (p.y < 0.4) { blend(o, c[1], 1 - ss(0.2, 0.22, legSide)); seam(o, legSide - 0.21, p.y, null); } }
    if (id === 'fullsuit') { if (torso && p.y > 3.2) { const e = p.y - (4.5 + 0.7 * Math.abs(Math.sin(a * 1))) ; blend(o, shade(c[0], 1.5), ss(-0.01, 0.01, e)); seam(o, e, a * 1.4, c[1]); } if (torso) { const e = side - 0.3; blend(o, shade(c[0], 0.55), 1 - ss(-0.01, 0.01, e)); blend(o, c[1], band(e, 0.035)); } if (arm >= 0) { blend(o, c[1], band((arm - 0.62) * ARM_L, 0.05)); blend(o, c[2], band((arm - 0.55) * ARM_L, 0.025)); if (arm > 0.62) blend(o, shade(c[0], 0.6), 0.9); } if (p.y < 0.4) { blend(o, shade(c[0], 0.55), 1 - ss(0.36, 0.38, legSide)); blend(o, c[1], band(legSide - 0.37, 0.04)); } }
    if (id === 'retrosuit') { const R: RGB[] = [[0.93, 0.7, 0.16], [0.9, 0.42, 0.14], c[2]]; if (torso) { const y = p.y - 3.9 - 0.55 * Math.abs(p.x) * (p.z > 0.2 ? 1 : 0.5); for (let i = 0; i < 3; i++) blend(o, R[i], band(y - i * 0.24, 0.1)); if (y > 0.62) blend(o, c[1], 1); } if (arm >= 0) { blend(o, c[1], 1); for (let i = 0; i < 3; i++) blend(o, R[i], band((arm - 0.85 - i * 0.11) * ARM_L, 0.085)); } if (p.y < 0.4) for (let i = 0; i < 3; i++) blend(o, R[i], band(legSide - 0.09 - i * 0.18, 0.075)); }
    if (id === 'drysuit') { o.ro = 0.5; o.h = folds(p, 1.6); if (torso && p.y > 4.2 + 0.2 * Math.cos(a)) blend(o, c[1], 1); if (arm > 1.86) { blend(o, [0.05, 0.05, 0.05], 1); o.ro = 0.35; o.h = 0; } if (torso && p.z > 0.2) zip(o, (p.x + (p.y - 3.4) * 0.55) * 0.85, p.y, c[2]); if (p.y < -7.1) { blend(o, [0.05, 0.05, 0.05], 1); } }
    if (id === 'camosuit') { const n = fbm(p.x * 0.9, p.y * 1.5, p.z * 0.9 + 3), m = fbm(p.x * 1.3 + 9, p.y * 2, p.z * 1.3); blend(o, c[1], ss(0.5, 0.515, n)); blend(o, c[2], ss(0.56, 0.575, m)); }
    if (id === 'carbonsuit') { const hx = (p.x + p.z) * 6, hy = p.y * 6, k = (Math.floor(hx) + Math.floor(hy)) & 1; const on = (torso && (side < 0.5 || p.y > 4.9)) || legSide < 0.45 || arm > 0.55; if (on) { blend(o, shade(c[2], k ? 1 : 0.72), 1); o.ro = k ? 0.38 : 0.5; o.h += k ? 0.12 : 0; } const e = torso ? Math.min(Math.abs(side - 0.5), Math.abs(p.y - 4.9)) : arm >= 0 ? Math.abs((arm - 0.55) * ARM_L) : Math.abs(legSide - 0.45); blend(o, c[1], band(e, 0.028)); }
    if (p.y < -3 && p.y > -4.4 && arm < 0 && Math.abs(la) < 0.95 && id !== 'carbonsuit') { const e = Math.max(Math.abs(la) - 0.8, Math.abs(p.y + 3.7) - 0.55) ; if (e < 0) { blend(o, [0.07, 0.07, 0.08], 0.85); o.h += 0.5 * (Math.sin((p.x + p.y) * 26) * Math.sin((p.x - p.y) * 26) > 0 ? 1 : 0.3); } } // knee pads
    if (p.z < 0.1 && torso && Math.abs(p.x) < 0.12 && p.y > 1.8 && id !== 'drysuit') zip(o, p.x, p.y, [0.75, 0.76, 0.78]);
    if (id !== 'retrosuit') chestBadge(o, p, id === 'fullsuit' ? c[2] : c[1] === c[0] ? c[2] : c[id === 'springsuit' ? 2 : 1]);
    hemline(o, p.f, a * 1.2 + p.y, c[1]);
  };
}
function vestPaint(id: string, c: RGB[]): Paint {
  return (p, o) => {
    const foam = id === 'lifevest' || id === 'vestretro'; NEO(o, c[0]); o.ro = foam ? 0.7 : 0.58; const a = angle(p);
    if (foam) { o.h = folds(p, 0.6); const rows = p.y - 1.4; for (let i = 0; i < 4; i++) { const y = rows - 0.55 - i * 0.78; if (p.y < 4.6 && Math.abs(y) < 0.13) { set(o, c[1]); o.h += 0.9; o.ro = 0.6; o.h += 0.25 * Math.sin(a * 90); if (p.z > 0.6 && Math.abs(p.x) < 0.3) { set(o, [0.05, 0.05, 0.055]); o.h += 1.6; o.ro = 0.32; if (Math.abs(p.x) < 0.02) o.h -= 1.2; } } } if (p.z > 0.4) { o.h -= 3 * band(p.x, 0.02, 0.03); } o.h -= 1.4 * band(Math.abs(a) - 1.57, 0.03, 0.03); if (p.y > 4.75) blend(o, id === 'vestretro' ? c[2] : shade(c[0], 0.85), 1); }
    else { // segmented impact foam
      const fx = Math.abs(p.x) - (p.z > 0.2 ? 0.02 : 0), u = fx / 0.52, v = (p.y + 0.35 * fx) / 0.62, iu = Math.floor(u), iv = Math.floor(v + (iu & 1) * 0.5), du = Math.min(u - iu, 1 - (u - iu)), dv0 = v + (iu & 1) * 0.5 - iv, dv = Math.min(dv0, 1 - dv0), e = Math.min(du * 0.52, dv * 0.62); const inz = p.y < 5 && p.y > 1.75; if (inz) { o.h += 2.4 * ss(0, 0.09, e); blend(o, shade(c[0], 0.55), 1 - ss(0.0, 0.05, e)); } if (Math.abs(Math.abs(a) - 1.57) < 0.3) { blend(o, c[1], 1); o.h = 0; } if (p.y > 4.98) { blend(o, c[1], 1); } if (p.z > 0.3) zip(o, p.x, p.y, c[2]); if (inz && iv === 5 && id !== 'vestslim') blend(o, c[2], 0.9 * ss(0.04, 0.05, e)); backBadge(o, p, c[2], 4.35, 0.55);
    }
    if (p.f < 0.14) { set(o, c[1]); o.h += 0.8; o.ro = 0.65; }
  };
}
function topPaint(id: string, c: RGB[]): Paint {
  return (p, o) => {
    const rash = id.startsWith('rash') || id === 'croptop' || id === 'bikinitop'; if (rash) NEO(o, c[0]); else CLOTH(o, c[0], p, 1.1); const a = angle(p);
    if (id === 'rashshort' || id === 'rashlong') { if (p.arm > 0.02) { blend(o, c[1], 1); } if (p.arm >= 0) blend(o, c[2], band((p.arm - 0.03) * ARM_L, 0.05)); const s = Math.abs(Math.abs(a) - 1.57) - 0.35; if (p.arm < 0) { blend(o, c[1], 1 - ss(-0.01, 0.01, s)); blend(o, c[2], band(s, 0.03)); } chestBadge(o, p, c[2]); backBadge(o, p, c[2], 4.5, 0.6); o.h += folds(p, 0.25); if (p.arm > 1) blend(o, c[2], band((p.arm - 1.72) * 1.2, 0.05)); }
    if (id === 'tank') { chestBadge(o, p, c[1], 0, 4.2, 0.62); }
    if (id === 'stripetee') { const y = p.arm >= 0 ? p.arm * 1.95 : p.y; blend(o, c[1], (p.arm >= 0 || p.y < 5.15 ? 1 : 0) * band((((y / 0.42) % 1) + 1) % 1 - 0.5, 0.2, 0.02)); }
    if (id === 'hawaiian') { flower(p, o, c, 1.0); if (p.z > 0.3 && p.arm < 0) { seam(o, p.x - 0.12, p.y, null); if (Math.abs(p.x) < 0.05) { const d = Math.abs((((p.y - 1.3) / 0.75) % 1) - 0.5) * 0.75; if (d < 0.05) { set(o, [0.95, 0.93, 0.86]); o.h += 1; o.ro = 0.3; } } const col = Math.abs(p.x) - (p.y - 4.55) * 0.55; if (p.y > 4.5) { seam(o, col - 0.42, p.y, null); if (col > 0 && col < 0.42) o.h += 1.1; } } }
    if (id === 'croptop') { blend(o, c[1], band(Math.abs(Math.abs(a) - 1.57), 0.14)); chestBadge(o, p, c[1], 0, 3.9, 0.3); if (p.y < 2.95) blend(o, shade(c[0], 0.6), 1); blend(o, c[1], band(p.y - 2.97, 0.03)); }
    if (id === 'bikinitop') { flowerless(o, p, c); if (p.y < 3.05) { blend(o, c[1], 1); o.h += 0.5; } }
    hemline(o, p.f, a * 1.3 + p.y + p.arm, rash ? null : shade(c[0], 0.75)); if (id === 'tank' && p.f < 0.14) blend(o, c[1], 1);
  };
}
const flowerless = (o: Tex, p: Pt, c: RGB[]) => { blend(o, shade(c[0], 0.9), 0.5 * ss(0.3, 0.9, noise(p.x * 2, p.y * 2, p.z * 2))); o.h += 0.3 * band(p.x, 0.1, 0.05); };

// ---------- the list
type Make = (c: RGB[]) => Shell[];
const loose = (a: number, b: number, y0: number, y1: number) => (_x: number, y: number) => a + (b - a) * ss(y0, y1, y);
const SHORTS = (hem: number, kind: string, flare = 0.03): Make => (c) => [{ field: bottoms(1.5, hem), off: loose(0.007, flare, 1.2, hem), smooth: 14, hide: 0.7, rim: 0.004, weave: 1, paint: shortsPaint(c, kind) }];
const VEST = (id: string, off: number): Make => (c) => [{ field: (x, y, z, arm) => { const f = sm(sleeve(x, y, arm, 0, 1.36), scoop(x, y, z, 0.78, z > 0.3 ? 1.2 : 0.55) * 0.7); return Math.min(f, arm >= 0 ? 9 : y - 1.35); }, off: (_x, y, _z, _a, f) => off * (0.35 + 0.65 * ss(0, 0.5, f)) * (y > 5 ? 0.7 : 1), smooth: 10, layer: 1, hide: 0.35, rim: 0.004, paint: vestPaint(id, c) }];
const SUIT = (id: string, sl: number, hem: number, off = 0.0035, nk = 6.15): Make => (c) => [{ field: sl > 0 ? all(sl, hem, nk) : (x, y, z, arm) => Math.min(tank(hem)(x, y, z, arm)), off, smooth: 7, hide: 0.12, rim: 0.003, paint: suitPaint(id, c) }];
const GLOVE = (id: string, tip: number): Make => (c) => [{ field: (_x, _y, _z, arm) => (arm < 0 ? -1 : Math.min((arm - 1.86) * 1.2, (tip - arm) * 1.4)), off: 0.0022, smooth: 1, hide: 0.08, rim: 0.0015, paint: (p, o) => { NEO(o, c[0]); o.ro = id === 'whitegloves' ? 0.85 : 0.6; if (id !== 'whitegloves') { if (p.arm < 2.08) { set(o, c[1]); o.h += 0.8; } else if (noise(p.x * 5, p.y * 5, p.z * 5) > 0.5 && p.arm < 2.5) blend(o, shade(c[0], 1.35), 0.4); blend(o, c[1], 0.8 * band((p.arm - 2.42) * 1.4, 0.04)); o.h += 0.3 * noise(p.x * 30, p.y * 30, p.z * 30); } else { o.h += 0.8 * band((p.arm - 2.3) * 1.4 % 0.2, 0.02); if (p.arm < 1.95) blend(o, c[1], 0.8); } hemline(o, p.f, p.x * 3 + p.z * 3, null); } }];
const SOCK = (id: string, topY: number, off: number): Make => (c) => [{
  field: (_x, y, _z, arm) => (arm >= 0 ? -1 : topY - y), off: (_x, y, z) => off * (y < -7.95 ? 1.6 : 1) * (z > 1 ? 1.2 : 1), smooth: id === 'socks' ? 2 : 12, hide: 0.1, rim: 0.004, weave: id === 'socks' ? 1 : 0, paint: (p, o) => {
    NEO(o, c[0]); const sole = p.y < -7.93;
    if (id === 'socks') { o.ro = 0.9; o.h = 0.35 * Math.sin((p.x * 2 + p.z * 2) * 14); blend(o, c[1], Math.max(band(p.y - topY + 0.35, 0.09), band(p.y - topY + 0.62, 0.09))); if (p.z > 1.3 || (p.z < -0.05 && p.y < -7.4)) blend(o, c[1], 0.85); return; }
    o.ro = 0.5; if (id === 'bindingboots') { o.h = folds(p, 0.4); const fr = p.z > 0.1 + (p.y + 7.6) * -0.25 && !sole; if (fr && p.y > -7.75) { const w = Math.abs(Math.abs(p.x) - 2.18); if (w < 0.32) { blend(o, shade(c[0], 1.5), 1); const l = (p.y * 1.4 + p.z * 0.6) / 0.24, k = band((l % 1 + 1) % 1 - 0.5, 0.16, 0.05); blend(o, c[1], k); o.h += 2 * k; } } if (p.y > topY - 0.3) { blend(o, c[1], 1); o.h += 1.2; } if (p.z < -0.05 && p.y < -6.9) { blend(o, shade(c[0], 0.6), 1); o.h += 1; } seam(o, p.z - 0.05, p.y, c[1]); }
    if (id === 'neoboots') { blend(o, c[1], band(p.y + 7.55, 0.06)); seam(o, p.z - 1.1, p.x * 2, c[1]); }
    if (id === 'skateshoes') { o.h = folds(p, 0.4); if (p.z > 1.15) { blend(o, c[1], 1); } const w = Math.abs(Math.abs(p.x) - 2.18); if (p.z > 0.3 && p.z < 1.1 && w < 0.26 && p.y > -7.95) { blend(o, c[1], band(((p.z / 0.2) % 1 + 1) % 1 - 0.5, 0.2, 0.05)); o.h += 1; } }
    if (sole) { set(o, id === 'skateshoes' ? c[1] : [0.05, 0.05, 0.055]); o.h = 1.5; o.ro = 0.8; } hemline(o, p.f, p.x * 3, null);
  },
}];

export const SHELLS: Record<string, Make> = {
  boardshorts: SHORTS(-3.35, 'stripe'), shortshorts: SHORTS(-1.75, 'short', 0.02), kneeshorts: SHORTS(-4.15, 'cargo', 0.034), floralshorts: SHORTS(-3.2, 'floral'), checkshorts: SHORTS(-3.0, 'check'), flameshorts: SHORTS(-3.35, 'flame'),
  leggings: (c) => [{ field: bottoms(1.7, -7.1), off: 0.0028, smooth: 5, rim: 0.002, paint: (p, o) => { NEO(o, c[0]); o.ro = 0.55; const l = legA(p); if (p.y < 0.4 && l > 0) { const e = Math.abs(l - 1.57) - (0.2 + 0.14 * Math.sin(p.y * 1.1)); blend(o, c[1], 1 - ss(-0.01, 0.01, e)); seam(o, e, p.y, null); } if (p.y > 1.2) { o.h += 0.5; blend(o, shade(c[0], 0.7), 1); } hemline(o, p.f, p.x * 2, null); } }],
  bikinibottom: (c) => [{ field: brief, off: 0.003, smooth: 6, rim: 0.002, paint: (p, o) => { NEO(o, c[0]); if (p.f < 0.12) blend(o, c[1], 1); hemline(o, p.f, p.x * 3 + p.z, null); } }],
  tank: (c) => [{ field: tank(1.15), off: loose(0.006, 0.02, 3.6, 1.2), smooth: 9, hide: 0.5, rim: 0.003, weave: 1, paint: topPaint('tank', c) }],
  rashshort: (c) => [{ field: top(0.72, 1.05, 6.05), off: 0.0035, smooth: 6, rim: 0.002, paint: topPaint('rashshort', c) }], rashlong: (c) => [{ field: top(1.93, 1.05, 6.15), off: 0.0035, smooth: 6, rim: 0.002, paint: topPaint('rashlong', c) }],
  stripetee: (c) => [{ field: top(0.62, 1.0), off: (_x, y, _z, arm) => (arm > 0.1 ? 0.01 + arm * 0.022 : 0.007 + 0.016 * ss(3.6, 1.2, y)), smooth: 11, hide: 0.5, rim: 0.003, weave: 1, paint: topPaint('stripetee', c) }],
  hawaiian: (c) => [{ field: (x, y, z, arm) => Math.min(top(0.7, 0.75, 6.0)(x, y, z, arm), z > 0.3 && y > 4.4 && arm < 0 ? Math.abs(x) - (y - 4.6) * 0.42 : 9), off: (_x, y, _z, arm) => (arm > 0.1 ? 0.012 + arm * 0.03 : 0.009 + 0.024 * ss(3.6, 1, y)), smooth: 14, hide: 0.6, rim: 0.004, weave: 1, paint: topPaint('hawaiian', c) }],
  croptop: (c) => [{ field: (x, y, z, arm) => Math.min(tank(2.75)(x, y, z, arm)), off: 0.0035, smooth: 9, rim: 0.002, paint: topPaint('croptop', c) }],
  bikinitop: (c) => [{ field: (x, y, z, arm) => { const cup = z > 0.3 ? Math.min(4.75 - Math.abs(Math.abs(x) - 0.62) * 0.55 - y, 9) : 3.12 - y, strap = 0.09 - Math.abs(Math.abs(x) - 0.78 + (y - 5) * 0.12); return Math.min(Math.max(cup, y > 3.4 && y < 6.05 ? strap : -1), arm >= 0 && Math.abs(x) > 1.4 ? -1 : 9, y - 2.86); }, off: 0.0035, smooth: 8, rim: 0.002, paint: topPaint('bikinitop', c) }],
  impactvest: VEST('impactvest', 0.02), lifevest: VEST('lifevest', 0.042), vestslim: VEST('vestslim', 0.017), vestneon: VEST('vestneon', 0.022), vestretro: VEST('vestretro', 0.045),
  springsuit: SUIT('springsuit', 0.62, -2.6), shortjohn: SUIT('shortjohn', 0, -2.7), longjohn: SUIT('longjohn', 0, -7.0), fullsuit: SUIT('fullsuit', 1.93, -7.1), retrosuit: SUIT('retrosuit', 1.93, -7.1), camosuit: SUIT('camosuit', 1.93, -7.1), carbonsuit: SUIT('carbonsuit', 1.93, -7.1), drysuit: (c) => [{ field: all(1.93, -7.3, 6.3), off: (_x, y, _z, arm) => (arm > 1.8 || y < -7 || y > 5.9 ? 0.004 : 0.016), smooth: 12, hide: 0.5, rim: 0.003, paint: suitPaint('drysuit', c) }],
  ropegloves: GLOVE('ropegloves', 9), fingerless: GLOVE('fingerless', 2.52), whitegloves: GLOVE('whitegloves', 9),
  bindingboots: SOCK('bindingboots', -5.9, 0.011), neoboots: SOCK('neoboots', -6.7, 0.005), skateshoes: SOCK('skateshoes', -7.35, 0.01), socks: SOCK('socks', -5.2, 0.0022),
};
export const shellsFor = (w: Worn): Shell[] => SHELLS[w.id]?.(w.c.map(rgb)) ?? [];
