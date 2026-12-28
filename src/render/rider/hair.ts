// Hair and beards as sculpted volumes: a smooth base over the scalp, overlapping solid locks combed along one flow, and a few thin flyaways.
// Very short hair and beards are stacked shells with a stubble pattern that thins out toward the skin. Everything grows on the rest head, so it fits every head shape.
import * as THREE from 'three/webgpu';
import { mulberry32, type Rng } from '../../core/rng.ts';
import type { RiderLook } from '../../data/look.ts';
import type { Base } from './body.ts';
import { NBODY } from './body.ts';
import { beardMask, scalp } from './atlas.ts';
import { noise, rgb } from './garments.ts';
import { loadBitmap } from './load.ts';
import type { Mesher } from './mesher.ts';

type V3 = [number, number, number];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- strand picture: eight card looks side by side, lashes in the last corner
export const COLS = 8; let strandTex: Promise<THREE.CanvasTexture> | null = null;
export const hairTexture = () => (strandTex ??= (async () => {
  const W = 1024, H = 1024, c = new OffscreenCanvas(W, H), g = c.getContext('2d')!, r = mulberry32(41), cw = W / COLS; g.clearRect(0, 0, W, H); g.lineCap = 'round';
  for (let col = 0; col < COLS; col++) {
    const kind = ['full', 'full', 'mid', 'thin', 'wavy', 'curl', 'fuzz', 'rope'][col], n = { full: 90, mid: 52, thin: 20, wavy: 70, curl: 60, fuzz: 240, rope: 0 }[kind]!; g.save(); g.beginPath(); g.rect(col * cw + 1, 0, cw - 2, H); g.clip(); const hh = col === 6 ? 768 : H;
    if (kind === 'rope') { for (let y = -20; y < H; y += 2) for (let x = 0; x < cw; x += 2) { const u = x / cw, k = Math.abs(((y / 64 + Math.abs(u - 0.5) * 1.1) % 1) - 0.5) * 2, s = 70 + 130 * (1 - k) * (0.6 + 0.4 * noise(x * 0.3, y * 0.06, 3)) + 30 * noise(x * 0.5, y * 0.4, 1); g.fillStyle = `rgb(${s},${s},${s})`; g.fillRect(col * cw + x, y, 2, 2); } g.restore(); continue; }
    if (kind === 'fuzz') { for (let i = 0; i < n; i++) { const x = col * cw + 6 + r() * (cw - 12), L = 20 + r() * 40, a = r() * 6.3, y = hh * (0.12 + 0.88 * r() ** 0.6), s = 60 + r() * 150; g.strokeStyle = `rgba(${s},${s},${s},0.95)`; g.lineWidth = 1.6 + r() * 1.2; g.beginPath(); g.arc(x, y, L * 0.35, a, a + 2 + r() * 3); g.stroke(); } g.restore(); continue; }
    for (let i = 0; i < n; i++) {
      const u = r(), x0 = cw * (0.1 + 0.8 * u), len = H * (0.62 + 0.38 * Math.sqrt(r())), s = 40 + r() * 190, amp = kind === 'wavy' ? 9 + r() * 5 : kind === 'curl' ? 20 + r() * 8 : 2 + r() * 4, f = kind === 'wavy' ? 3.2 : kind === 'curl' ? 9 : 1.2, ph = kind === 'curl' ? r() * 0.9 : r() * (kind === 'wavy' ? 1.2 : 6), conv = kind === 'full' ? 0.25 : 0.5; let px = 0, py = 0;
      for (let k = 0; k <= 48; k++) { const t = k / 48, y = t * len, x = col * cw + cw / 2 + (x0 - cw / 2) * (1 - conv * t * t) + Math.sin(t * f * 6.28 + ph) * amp * Math.min(1, t * 3 + 0.2); if (k) { g.strokeStyle = `rgba(${s},${s},${s},${0.95 - 0.55 * t})`; g.lineWidth = (2.7 - 1.7 * t) * (0.7 + (s / 255) * 0.5); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); } px = x; py = y; }
    }
    g.restore();
  }
  const la = await loadBitmap('lashes'); g.clearRect(6 * cw, 768, cw, 256); g.drawImage(la, 6 * cw, 768, cw, 256);
  const t = new THREE.CanvasTexture(c as any); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
})());

/** Tiling strands, v along the hair: r = light and dark strands, g = slope across them, b = how far each strand reaches (frayed ends), a = stubble dots (cone height). */
let tileTex: THREE.DataTexture | null = null;
export function strandTile(): THREE.DataTexture {
  if (tileTex) return tileTex; const S = 512, h = new Float32Array(S * S), px = new Uint8Array(S * S * 4), r = mulberry32(9), ring = (n: number) => Array.from({ length: n }, () => r()), oct = [6, 17, 48, 120].map((n) => ({ n, v: ring(n), w: ring(n) })), at = (v: number[], x: number) => { const n = v.length, i = Math.floor(x), t = x - i, k = t * t * (3 - 2 * t); return v[((i % n) + n) % n] * (1 - k) + v[(((i + 1) % n) + n) % n] * k; }, amp = [0.3, 0.3, 0.27, 0.13], end = ring(64);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const Y = (y / S) * 6.28318, X = x / S + 0.012 * Math.sin(Y) + 0.006 * Math.sin(Y * 2 + 1.3) + 0.004 * Math.sin(x * 0.0245 * 3 + Y); let q = 0; oct.forEach((o, k) => { q += amp[k] * (0.82 * at(o.v, X * o.n) + 0.18 * (0.5 + 0.5 * Math.sin(Y * (1 + (k & 1)) + 6.28 * at(o.w, X * o.n)))); }); h[y * S + x] = q; }
  const dots = new Float32Array(S * S); for (let i = 0; i < 6500; i++) { const cx = r() * S, cy = r() * S, R = 4.2 + r() * 2, H = 0.5 + 0.5 * r(); for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const d = Math.hypot(a, b * 0.62) / R; if (d >= 1) continue; const q = ((Math.floor(cy) + b + S) % S) * S + ((Math.floor(cx) + a + S) % S); dots[q] = Math.max(dots[q], H * (1 - d) ** 0.6); } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = y * S + x, dx = h[y * S + ((x + S - 1) % S)] - h[y * S + ((x + 1) % S)], c = Math.min(1, Math.max(0, (h[q] - 0.3) * 2.6)); px[q * 4] = c * 255; px[q * 4 + 1] = Math.min(255, Math.max(0, 128 + dx * 700)); px[q * 4 + 2] = 255 * Math.min(1, 0.15 + 0.85 * (0.65 * at(end, (x / S) * 64) + 0.35 * c)); px[q * 4 + 3] = dots[q] * 255; }
  tileTex = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping; tileTex.generateMipmaps = true; tileTex.minFilter = THREE.LinearMipmapLinearFilter; tileTex.magFilter = THREE.LinearFilter; tileTex.anisotropy = 8; tileTex.needsUpdate = true; return tileTex;
}

// ---------- the space hair may not enter: distance from the middle of the head, and the body below it
interface Hull { head: Float32Array; front: Float32Array; back: Float32Array; tris: number[]; area: number[]; total: number }
let hull: Hull | null = null; const C: V3 = [0, 7.42, 0.5], NA = 48, NE = 32, NY = 26, NX = 40, XW = 2.4;
function getHull(b: Base): Hull {
  if (hull) return hull; const head = new Float32Array(NA * NE), front = new Float32Array(NX * NY).fill(-9), back = new Float32Array(NX * NY).fill(9), { v, idxFull: ix, rv } = b;
  const put = (x: number, y: number, z: number) => { if (y > 6.35 && y < 8.6 && Math.abs(x) < 0.98) { const d = norm([x - C[0], y - C[1], z - C[2]]), l = Math.hypot(x - C[0], y - C[1], z - C[2]), a = Math.floor(((Math.atan2(d[0], d[2]) / 6.28318 + 1) % 1) * NA), e = Math.min(NE - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, d[1]))) / Math.PI) * NE)); head[e * NA + a] = Math.max(head[e * NA + a], l); } if (y > 3.6 && y < 6.6 && Math.abs(x) < XW) { const a = Math.floor(((x + XW) / (2 * XW)) * NX), q = Math.min(NY - 1, Math.floor(((y - 3.6) / 3) * NY)); front[q * NX + a] = Math.max(front[q * NX + a], z); back[q * NX + a] = Math.min(back[q * NX + a], z); } };
  const tris: number[] = [], area: number[] = []; let total = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, d, e] = [rv[ix[t]] * 3, rv[ix[t + 1]] * 3, rv[ix[t + 2]] * 3]; for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3 - i; j++) { const p = i / 3, q = j / 3, r = 1 - p - q; put(v[a] * p + v[d] * q + v[e] * r, v[a + 1] * p + v[d + 1] * q + v[e + 1] * r, v[a + 2] * p + v[d + 2] * q + v[e + 2] * r); }
    const cy = (v[a + 1] + v[d + 1] + v[e + 1]) / 3; if (cy > 5.95 && rv[ix[t]] < NBODY) { const u: V3 = [v[d] - v[a], v[d + 1] - v[a + 1], v[d + 2] - v[a + 2]], w: V3 = [v[e] - v[a], v[e + 1] - v[a + 1], v[e + 2] - v[a + 2]], c = cross(u, w), A = Math.hypot(...c) / 2; tris.push(t); area.push(A); total += A; }
  }
  const blur = (m: Float32Array, w: number, h: number) => { for (let it = 0; it < 2; it++) { const s = m.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let k = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) k = Math.max(k, s[Math.min(h - 1, Math.max(0, y + j)) * w + ((x + i + w) % w)] * (i || j ? 0.985 : 1)); m[y * w + x] = Math.max(s[y * w + x], it ? 0 : k); } } };
  blur(head, NA, NE); return (hull = { head, front, back, tris, area, total });
}
const bil = (m: Float32Array, w: number, h: number, x: number, y: number) => { x -= 0.5; y = Math.min(h - 1, Math.max(0, y - 0.5)); const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, y1 = Math.min(h - 1, yi + 1), X = (i: number) => ((i % w) + w) % w; return (m[yi * w + X(xi)] * (1 - a) + m[yi * w + X(xi + 1)] * a) * (1 - b) + (m[y1 * w + X(xi)] * (1 - a) + m[y1 * w + X(xi + 1)] * a) * b; };
/** Moves a point outside the head and body by at least m (dm). Returns the outward direction when it had to. */
function pushOut(h: Hull, p: V3, m: number): V3 | null {
  let out: V3 | null = null;
  if (p[1] > 6.3) { const d: V3 = [p[0] - C[0], p[1] - C[1], p[2] - C[2]], l = Math.hypot(...d) || 1, a = ((Math.atan2(d[0], d[2]) / 6.28318 + 1) % 1) * NA, e = (Math.acos(Math.max(-1, Math.min(1, d[1] / l))) / Math.PI) * NE, r = bil(h.head, NA, NE, a, e) + m; if (l < r) { p[0] = C[0] + (d[0] / l) * r; p[1] = C[1] + (d[1] / l) * r; p[2] = C[2] + (d[2] / l) * r; out = [d[0] / l, d[1] / l, d[2] / l]; } }
  if (p[1] < 6.5 && p[1] > 3.6 && Math.abs(p[0]) < XW - 0.1) {
    const cx = Math.floor(((p[0] + XW) / (2 * XW)) * NX), cy = Math.floor(((p[1] - 3.6) / 3) * NY); let f = -9, k = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = Math.min(NY - 1, Math.max(0, cy + j)) * NX + Math.min(NX - 1, Math.max(0, cx + i)); f = Math.max(f, h.front[q]); k = Math.min(k, h.back[q]); }
    if (f > -9 && p[2] < f + m && p[2] > k - m) { const fwd = p[2] > (Math.abs(p[0]) > 0.75 ? 0.25 : 0.55); p[2] = fwd ? f + m : k - m; out = [0, 0, fwd ? 1 : -1]; }
  }
  return out;
}

/** Distance from the head's middle to the skin (or face) in a direction, canonical dm. Hats and hoods use it to sit right. */
export const HEAD_C = C;
export function headRadius(b: Base, x: number, y: number, z: number): number { const h = getHull(b), l = Math.hypot(x, y, z) || 1; return bil(h.head, NA, NE, ((Math.atan2(x, z) / 6.28318 + 1) % 1) * NA, (Math.acos(Math.max(-1, Math.min(1, y / l))) / Math.PI) * NE); }
export interface Style {
  n: number; /** strand length, dm */ len: (x: number, y: number, z: number, r: number) => number; /** where hair is combed */ comb: 'down' | 'back' | 'fwd' | 'side' | 'up' | 'out' | V3; /** how much it stands up from the skin 0..1 */ lift: number | ((x: number, y: number, z: number) => number);
  grav: number; hold: number; width: number; segs?: number; cols: number[]; wave?: number; freq?: number; curl?: number; messy?: number; layer?: [number, number]; part?: number; mask?: (x: number, y: number, z: number) => boolean; tube?: number; twist?: number; gather?: { to: V3; from: number; tail: number; dir: V3 };
  /** sculpted locks: distance between roots, width, thickness (dm). Missing = thin cards or tubes. */ lock?: [number, number, number]; /** smooth base volume under the locks, dm */ base?: number | ((x: number, y: number, z: number) => number); /** stacked stubble shells: count and height (dm), lean along the comb */ fur?: [number, number | ((x: number, y: number, z: number) => number), number];
}
const top = (y: number, z: number, a: number, b: number, lo = 7.5, hi = 8.1) => { void z; return a + (b - a) * ss(lo, hi, y); };
const L = (v: number) => () => v;
const swept = { grav: 0.1, hold: 0.6, width: 0.2, segs: 6, cols: [3] };
export const STYLES: Record<string, Style[]> = {
  shaved: [], buzz: [{ n: 0, fur: [6, 0.075, 0.25], len: L(0.07), comb: 'fwd', lift: 1, grav: 0, hold: 0, width: 0.09, cols: [6] }],
  crew: [{ n: 0, fur: [10, (_x, y, z) => top(y, z, 0.05, 0.2, 7.45, 8.05) + 0.06 * ss(0.7, 1.3, z) * ss(7.7, 8, y), 0.55], len: L(0.2), comb: 'fwd', lift: 0.75, grav: 0, hold: 0.1, width: 0.12, cols: [6] }],
  fade: [{ n: 0, fur: [9, (_x, y) => top(y, 0, 0.025, 0.17, 7.35, 7.95), 0.1], len: L(0.1), comb: 'out', lift: 1, grav: 0, hold: 0, width: 0.12, cols: [6] }],
  undercut: [{ n: 0, fur: [4, 0.05, 0.2], len: L(0.1), comb: 'down', lift: 1, grav: 0, hold: 0, width: 0.1, cols: [6], mask: (x, y) => !(y > 7.72 && Math.abs(x) < 0.78) }, { n: 34, base: 0.1, lock: [0.15, 0.27, 0.085], len: (x) => 1.45 + 0.25 * Math.abs(x), comb: 'back', lift: (_x, _y, z) => 0.12 + 0.24 * ss(0.6, 1.3, z), grav: 0.05, hold: 0.75, width: 0.1, segs: 9, cols: [3], messy: 0.04, layer: [0.08, 0.24], mask: (x, y) => y > 7.7 && Math.abs(x) < 0.8 }],
  pixie: [{ n: 40, base: 0.07, lock: [0.2, 0.32, 0.075], len: (_x, y, z) => (z > 0.9 ? 0.8 : top(y, z, 0.42, 0.95)), comb: 'side', part: -0.35, lift: 0.26, grav: 0.2, hold: 0.45, width: 0.17, segs: 5, cols: [3], messy: 0.14, layer: [0.05, 0.16] }],
  messy: [{ n: 50, base: 0.13, lock: [0.165, 0.23, 0.085], len: (_x, y, z, r) => top(y, z, 0.42, 0.8) * (0.8 + 0.4 * r), comb: 'fwd', lift: 0.3, grav: 0.14, hold: 0.3, width: 0.13, segs: 6, cols: [3], messy: 0.42, wave: 0.03, freq: 1.4, layer: [0.1, 0.26] }],
  sidepart: [{ n: 26, base: 0.07, lock: [0.2, 0.36, 0.08], len: (_x, y, z) => top(y, z, 0.42, 1.2), comb: 'side', part: 0.38, lift: (_x, y, z) => 0.18 + 0.2 * ss(0.5, 1.2, z) * ss(7.6, 8, y), ...swept, messy: 0.04, layer: [0.05, 0.17] }],
  quiff: [{ n: 26, base: 0.09, lock: [0.15, 0.26, 0.085], len: (_x, y, z) => (y > 7.65 ? 0.85 + 0.6 * ss(0.3, 1.2, z) : 0.45), comb: 'back', lift: (_x, y, z) => (y > 7.6 ? 0.16 + 0.26 * ss(0.5, 1.25, z) : 0.08), grav: 0.04, hold: 0.75, width: 0.1, segs: 9, cols: [3], messy: 0.05, layer: [0.08, 0.26] }],
  surfer: [{ n: 60, base: 0.08, lock: [0.21, 0.36, 0.09], len: (_x, y, z, r) => (z > 0.85 ? 1.2 : top(y, z, 1.0, 1.8)) * (0.82 + 0.3 * r), comb: 'side', part: -0.2, lift: 0.32, grav: 0.3, hold: 0.28, width: 0.22, segs: 8, cols: [3], messy: 0.16, wave: 0.07, freq: 1.3, layer: [0.06, 0.24] }],
  curly: [{ n: 40, base: 0.16, lock: [0.19, 0.17, 0.085], len: (_x, y, z) => top(y, z, 0.42, 0.75), comb: 'out', lift: 0.55, grav: 0.3, hold: 0.1, width: 0.24, segs: 9, cols: [5], messy: 0.5, curl: 0.085, freq: 2.4, layer: [0.08, 0.2] }],
  afro: [{ n: 0, base: (_x, y) => 0.5 + 0.25 * ss(6.9, 7.9, y), fur: [9, 0.2, 0], len: L(0.1), comb: 'out', lift: 1, grav: 0.02, hold: 0, width: 0.3, cols: [5] }],
  hitop: [{ n: 0, fur: [6, 0.06, 0.1], len: L(0.05), comb: 'out', lift: 1, grav: 0, hold: 0, width: 0.1, cols: [6], mask: (x, y) => y < 7.8 || Math.abs(x) > 0.7 }, { n: 0, base: (x, y, z) => Math.max(0.06, Math.min(9.3 - y, 1.25) * ss(0.92, 0.72, Math.abs(x)) * ss(-0.75, -0.45, z)), fur: [5, 0.1, 0], len: L(0.1), comb: 'up', lift: 0.55, grav: 0, hold: 0.8, width: 0.24, cols: [6], mask: (_x, y) => y > 7.62 }],
  twists: [{ n: 0, base: 0.04, lock: [0.24, 0.12, 0.055], len: (_x, y, z, r) => top(y, z, 0.55, 1.0) * (0.85 + 0.3 * r), comb: 'out', lift: 0.7, grav: 0.4, hold: 0.05, width: 0.1, segs: 7, cols: [7], messy: 0.4, layer: [0.06, 0.12], twist: 9 }],
  locs: [{ n: 0, base: 0.05, lock: [0.25, 0.14, 0.066], len: (_x, y, z, r) => (z > 0.8 ? 1.0 : top(y, z, 1.1, 1.85)) * (0.85 + 0.3 * r), comb: 'side', part: 0.2, lift: 0.42, grav: 0.4, hold: 0.12, width: 0.1, segs: 9, cols: [7], messy: 0.2, wave: 0.03, freq: 1, layer: [0.07, 0.24], twist: 6 }],
  locslong: [{ n: 0, base: 0.05, lock: [0.25, 0.145, 0.068], len: (_x, y, z, r) => (z > 0.8 ? 2.9 : top(y, z, 2.3, 3.4)) * (0.85 + 0.25 * r), comb: 'back', lift: 0.35, grav: 0.4, hold: 0.3, width: 0.1, segs: 12, cols: [7], messy: 0.14, wave: 0.03, freq: 1.2, layer: [0.07, 0.26], twist: 6 }],
  braids: [{ n: 0, base: 0.04, lock: [0.225, 0.105, 0.05], len: (_x, y, z, r) => (z > 0.8 ? 3.0 : top(y, z, 2.6, 3.6)) * (0.92 + 0.12 * r), comb: 'side', part: 0, lift: 0.28, grav: 0.5, hold: 0.25, width: 0.08, segs: 13, cols: [7], messy: 0.06, layer: [0.055, 0.22], twist: 12 }],
  cornrows: [], mohawk: [{ n: 0, fur: [3, 0.035, 0], len: L(0.03), comb: 'out', lift: 1, grav: 0, hold: 0, width: 0.1, cols: [6], mask: (x) => Math.abs(x) >= 0.17 }, { n: 50, base: 0.12, lock: [0.13, 0.27, 0.085], len: (_x, _y, z, r) => (1.0 + 0.35 * ss(-0.3, 0.8, z)) * (0.85 + 0.2 * r), comb: 'up', lift: 0.95, grav: 0, hold: 0.2, width: 0.2, segs: 5, cols: [3], messy: 0.1, mask: (x, y) => Math.abs(x) < 0.19 && y > 7.0 }],
  mullet: [{ n: 24, base: 0.08, lock: [0.2, 0.32, 0.085], len: (_x, y, z) => top(y, z, 0.45, 0.75), comb: 'fwd', lift: 0.36, grav: 0.1, hold: 0.35, width: 0.18, segs: 5, cols: [3], messy: 0.2, layer: [0.06, 0.2], mask: (_x, y, z) => z > 0.05 || y > 7.85 }, { n: 24, base: 0.06, lock: [0.21, 0.34, 0.09], len: (_x, _y, _z, r) => 1.9 * (0.8 + 0.3 * r), comb: 'down', lift: 0.24, grav: 0.4, hold: 0.2, width: 0.22, segs: 9, cols: [3], messy: 0.1, wave: 0.05, freq: 1.3, layer: [0.05, 0.22], mask: (_x, y, z) => z < 0.18 && y < 8.0 }],
  bob: [{ n: 40, base: 0.09, lock: [0.2, 0.42, 0.085], len: (_x, y, z) => (z > 0.9 ? 1.6 : Math.max(0.5, (y - 6.25) * 1.14)), comb: 'side', part: 0.22, lift: 0.26, grav: 0.55, hold: 0.25, width: 0.22, segs: 9, cols: [3], messy: 0.03, layer: [0.06, 0.22] }],
  bangs: [{ n: 24, base: 0.1, lock: [0.19, 0.42, 0.08], len: (_x, y) => Math.max(0.5, (y - 6.12) * 1.2), comb: 'down', lift: 0.2, grav: 0.6, hold: 0.25, width: 0.12, segs: 10, cols: [3], messy: 0.02, layer: [0.09, 0.2], mask: (x, y, z) => z < 0.72 && y > 7.1 && (z < 0.25 || Math.abs(x) > 0.6) }, { n: 8, base: 0.1, lock: [0.125, 0.36, 0.06], len: (_x, y, z) => (y - 7.5) * 1.1 + (1.3 - z) * 0.95, comb: 'fwd', lift: 0.1, grav: 0.5, hold: 0.45, width: 0.1, segs: 10, cols: [3], messy: 0.01, layer: [0.11, 0.18], mask: (x, y, z) => z > 0.2 && z < 0.7 && y > 8 && Math.abs(x) < 0.72 }],
  long: [{ n: 50, base: 0.08, lock: [0.2, 0.44, 0.09], len: (_x, y, z, r) => (z > 0.9 ? 3.2 : top(y, z, 2.6, 3.9)) * (0.93 + 0.1 * r), comb: 'side', part: 0.05, lift: 0.24, grav: 0.55, hold: 0.25, width: 0.24, segs: 12, cols: [3], messy: 0.03, layer: [0.06, 0.22] }],
  wavy: [{ n: 60, base: 0.09, lock: [0.2, 0.43, 0.1], len: (_x, y, z, r) => (z > 0.9 ? 2.9 : top(y, z, 2.3, 3.5)) * (0.88 + 0.2 * r), comb: 'side', part: 0.3, lift: 0.3, grav: 0.42, hold: 0.2, width: 0.26, segs: 14, cols: [3], messy: 0.05, wave: 0.085, freq: 1.15, layer: [0.07, 0.28] }],
  curlylong: [{ n: 50, base: 0.18, lock: [0.2, 0.2, 0.1], len: (_x, y, z, r) => (z > 0.9 ? 1.7 : top(y, z, 1.6, 2.4)) * (0.8 + 0.3 * r), comb: 'out', lift: 0.6, grav: 0.4, hold: 0.05, width: 0.3, segs: 18, cols: [5], messy: 0.3, curl: 0.12, freq: 1.5, layer: [0.1, 0.35] }],
  ponytail: [{ n: 24, base: 0.04, lock: [0.2, 0.34, 0.05], len: L(1), comb: 'back', lift: 0.1, grav: 0, hold: 0.9, width: 0.2, segs: 6, cols: [3], messy: 0.02, layer: [0.045, 0.1], gather: { to: [0, 7.55, -0.62], from: 0.62, tail: 2.6, dir: [0, -0.35, -0.95] } }],
  highpony: [{ n: 24, base: 0.04, lock: [0.2, 0.34, 0.05], len: L(1), comb: 'back', lift: 0.1, grav: 0, hold: 0.9, width: 0.2, segs: 6, cols: [3], messy: 0.02, layer: [0.045, 0.1], gather: { to: [0, 8.35, -0.42], from: 0.62, tail: 3.0, dir: [0, 0.45, -0.9] } }],
  bun: [{ n: 24, base: 0.04, lock: [0.2, 0.34, 0.05], len: L(1), comb: 'back', lift: 0.1, grav: 0, hold: 0.9, width: 0.2, segs: 6, cols: [3], messy: 0.03, layer: [0.045, 0.1], gather: { to: [0, 8.45, -0.28], from: 0.7, tail: -0.36, dir: [0, 0.7, -0.6] } }],
  spacebuns: [{ n: 24, base: 0.04, lock: [0.2, 0.34, 0.05], len: L(1), comb: 'back', lift: 0.1, grav: 0, hold: 0.9, width: 0.2, segs: 6, cols: [3], messy: 0.03, layer: [0.045, 0.1], gather: { to: [0.58, 8.38, 0.1], from: 0.7, tail: -0.32, dir: [0.6, 0.75, 0] } }],
  plait: [{ n: 24, base: 0.05, lock: [0.2, 0.34, 0.055], len: L(1), comb: 'side', part: -0.3, lift: 0.14, grav: 0.02, hold: 0.8, width: 0.2, segs: 7, cols: [3], messy: 0.03, layer: [0.045, 0.11], gather: { to: [0.62, 6.5, -0.05], from: 0.75, tail: 2.2, dir: [0.55, -0.7, 0.7] } }],
  bald: [{ n: 14, base: 0.03, lock: [0.17, 0.24, 0.05], len: L(0.42), comb: 'down', lift: 0.2, grav: 0.2, hold: 0.3, width: 0.12, segs: 4, cols: [3], messy: 0.14, layer: [0.03, 0.08], mask: (_x, y, z) => y < 7.6 + 0.2 * ss(0.4, -0.3, z) }],
};
const jawLen = (a: number, b: number) => (x: number, y: number) => a + b * ss(6.7, 6.2, y) * ss(0.85, 0.2, Math.abs(x));
const BEARD: Record<string, Style[]> = {
  moustache: [{ n: 0, fur: [5, 0.07, 0.5], lock: [0.075, 0.115, 0.05], len: L(0.24), comb: 'side', lift: 0.3, grav: 0.5, hold: 0.5, width: 0.06, segs: 4, cols: [3], messy: 0.05 }],
  handlebar: [{ n: 0, fur: [5, 0.07, 0.5], lock: [0.08, 0.12, 0.05], len: L(0.24), comb: 'side', lift: 0.28, grav: 0.05, hold: 0.8, width: 0.06, segs: 4, cols: [3], messy: 0.04 }],
  goatee: [{ n: 0, fur: [9, 0.13, 0.7], len: L(0.12), comb: [0, -1, 0.35], lift: 0.5, grav: 0.3, hold: 0.4, width: 0.06, cols: [6] }], short: [{ n: 0, fur: [9, 0.11, 0.7], len: L(0.11), comb: [0, -1, 0.35], lift: 0.45, grav: 0.2, hold: 0.4, width: 0.065, cols: [6] }],
  full: [{ n: 0, base: (x, y) => 0.05 + 0.2 * ss(6.75, 6.3, y) * ss(1, 0.3, Math.abs(x)), fur: [6, 0.09, 0.7], lock: [0.13, 0.17, 0.07], len: jawLen(0.12, 0.4), comb: [0, -1, 0.35], lift: 0.25, grav: 0.3, hold: 0.4, width: 0.09, segs: 6, cols: [3], messy: 0.05, layer: [0.1, 0.16], mask: (_x, y) => y < 6.95 }],
  long: [{ n: 8, base: (x, y) => 0.05 + 0.25 * ss(6.75, 6.3, y) * ss(1, 0.3, Math.abs(x)), fur: [6, 0.09, 0.7], lock: [0.15, 0.25, 0.1], len: (x, y, _z, r) => jawLen(0.14, 1.7)(x, y) * (0.85 + 0.3 * r), comb: [0, -1, 0.3], lift: 0.25, grav: 0.4, hold: 0.35, width: 0.1, segs: 10, cols: [3], messy: 0.05, wave: 0.03, freq: 1.3, layer: [0.1, 0.2], mask: (_x, y) => y < 6.95 }],
  chops: [{ n: 0, base: 0.06, fur: [7, 0.12, 0.7], len: L(0.34), comb: [0, -1, 0.3], lift: 0.35, grav: 0.25, hold: 0.4, width: 0.13, segs: 4, cols: [3], messy: 0.08 }],
};

interface Ctx { b: Base; m: Mesher; h: Hull; r: Rng; bone: number; dyn1: number; dyn2: number; hat: ((x: number, y: number, z: number) => boolean) | null; thin: boolean }
const combDir = (s: Style, p: V3, n: V3): V3 => {
  let d: V3; const c = s.comb;
  if (Array.isArray(c)) d = c as V3; else if (c === 'back') d = [p[0] * 0.25, 0.1, -1]; else if (c === 'fwd') d = [p[0] * 0.2, -0.05, 1]; else if (c === 'up') d = [0, 1, 0]; else if (c === 'out') d = n; else if (c === 'side') { if (p[1] < 7.0 && p[2] > 1) d = [Math.sign(p[0]) || 1, -0.25, 0]; else { const k = p[0] - (s.part ?? 0) + (noise(p[0] * 31, p[1] * 31, p[2] * 31) - 0.5) * 0.1, sg = Math.sign(k) || 1; const f = ss(0.75, 1.2, p[2]) * ss(7.6, 7.9, p[1]); d = [sg * (1 - 0.35 * f), -0.35 + 0.35 * f, -0.45 + 0.7 * f]; } }
  else { const o: V3 = [p[0], (p[1] - 8.35) * 0.6, p[2] + 0.05]; d = [o[0], -0.35 + o[1], o[2]]; }
  if (c !== 'out' && c !== 'up') { const k = dot(d, n); d = add(d, n, -k); } return norm(d);
};
/** Extra per-vertex facts for the hair shader: strand direction, kind (0 card from the picture, 1 sculpted strands, 2 stubble shell) and how much is cut away. */
const facts = (m: Mesher, t: V3, kind: number, cut: number) => { m.tan.push(-t[0], t[1], -t[2]); m.hk.push(kind, cut); };
/** A solid lock: flattened tube with a pointed, slightly frayed end. */
function lock(c: Ctx, pts: V3[], root: { v: [number, number, number]; w: V3; p: V3 }, width: number, thick: number, c0: V3, c1: V3, out: (p: V3, i: number) => V3, shade: number, face: boolean, twist = 0, round = false) {
  const m = c.m, n = pts.length, S = c.thin ? 5 : round ? 6 : 7, base = m.n, u0 = c.r() * 3; let run = c.r() * 2, tot = 0; for (let i = 1; i < n; i++) tot += Math.hypot(...add(pts[i], pts[i - 1], -1)); let far = 0, ps: V3 | null = null;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = norm(add(b, a, -1)), o = norm(out(p, i)); let s = cross(t, o); if (Math.hypot(...s) < 0.25 && ps) s = add(ps, t, -dot(ps, t)); s = norm(s); if (ps && dot(s, ps) < 0) s = [-s[0], -s[1], -s[2]]; ps = s; let nn = norm(cross(s, t)); if (dot(nn, o) < 0) nn = [-nn[0], -nn[1], -nn[2]]; if (i) { const d = Math.hypot(...add(p, a, -1)); run += d; far += d; }
    const f = far / (tot || 1), w = width * 0.5 * (0.75 + 0.25 * ss(0, 0.3, f)) * (round || twist ? 1 - 0.75 * ss(0.8, 1, f) : 1 - 0.9 * ss(0.45, 1, f) ** 1.25), h = thick * (0.45 + 0.55 * ss(0, 0.25, f)) * (1 - 0.8 * ss(0.5, 1, f)), knot = twist ? 1 + 0.16 * Math.sin(run * twist * 3) : 1;
    const k = shade * (0.62 + 0.38 * ss(0, 0.45, f)), cr = [0, 1, 2].map((q) => Math.min(1, (c0[q] + (c1[q] - c0[q]) * ss(0.35, 1, f)) * k)), below = face ? ss(6.1, 4.6, p[1]) * 0.8 : ss(6.9, 5.2, p[1]), back = face ? 0 : ss(0.75, 2.2, Math.hypot(p[0] - C[0], p[1] - C[1], p[2] - C[2]) - 0.75), mixv = Math.max(below, back) * 0.92, b2 = below > 0.55 || back > 0.6 ? c.dyn2 : c.dyn1;
    for (let j = 0; j <= S; j++) {
      const an = (j / S) * 6.28318, ca = Math.cos(an), sa = Math.sin(an), hh = sa > 0 ? h : h * 0.55, q = add(add(p, s, ca * w * knot), nn, sa * hh * knot), nr = norm(add(add([s[0] * ca * hh, s[1] * ca * hh, s[2] * ca * hh], nn, sa * w), o, (round || twist ? 0.15 : 0.55) * Math.max(w, hh))), edge = 0.8 + 0.2 * (sa > 0 ? sa : 0);
      m.add(...root.v, ...root.w, u0 + (j / S) * Math.max(0.2, width * 1.5) + (twist ? run * 0.8 : 0), run * 0.5, 0, -(q[0] - root.p[0]) * 0.1, (q[1] - root.p[1]) * 0.1, -(q[2] - root.p[2]) * 0.1, 1, c.bone, 2, -1, face && f < 0.75 ? 1 : face ? 0.8 : 0);
      m.bone2.push(b2); m.mix2.push(mixv); m.cn.push(-nr[0], nr[1], -nr[2]); m.col.push(cr[0] * edge, cr[1] * edge, cr[2] * edge, face ? 0.6 : 1); facts(m, t, 1, 0.75 * ss(0.72, 1, f));
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < S; j++) { const a = base + i * (S + 1) + j, d = a + S + 1; m.tri(a, d, a + 1); m.tri(a + 1, d, d + 1); }
}
/** Strand coordinates over the scalp for the smooth base and stubble shells. */
const flowUV = (s: Style, p: V3): [number, number] => { const c = s.comb, x = p[0] - C[0], y = p[1] - C[1], z = p[2] - C[2]; if (Array.isArray(c)) return [Math.atan2(x, Math.max(0.2, z + 0.3)) * 1.25, y]; if (c === 'side') return [Math.atan2(z, y) * 1.1, Math.abs(p[0] - (s.part ?? 0))]; if (c === 'back' || c === 'fwd') return [p[0], Math.atan2(z, y) * (c === 'back' ? -1.15 : 1.15)]; const e = Math.acos(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))), a = Math.atan2(x, z); return s.fur && s.comb !== 'down' ? [Math.sin(a) * e * 1.15, Math.cos(a) * e * 1.15] : [a * 0.95, e * 1.2]; };
/** The scalp (or jaw) lifted off the skin: one smooth solid layer, or a stack of stubble shells. */
function layer(c: Ctx, s: Style, mask: (x: number, y: number, z: number) => number, c0: V3, face: boolean) {
  const { b, h } = c, { idxFull: ix, rv, v, normal } = b, tris: number[] = [], M = new Map<number, number>(), val = (q: number) => { let k = M.get(q); if (k === undefined) { const x = v[q * 3], y = v[q * 3 + 1], z = v[q * 3 + 2]; k = mask(x, y, z); if (s.mask && k > 0) { let e = 0; for (const [a, d] of [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]]) e += s.mask(x + a, y + d, z) ? 0.2 : 0; k *= e; } if (c.hat && c.hat(x, y, z)) k *= 0.999; M.set(q, k); } return k; };
  for (const t of h.tris) { const V = [rv[ix[t]], rv[ix[t + 1]], rv[ix[t + 2]]]; if (Math.max(...V.map(val)) > 0.03) tris.push(...V); }
  const put = (off: (p: V3, k: number) => number, kind: number, cut: (k: number) => number, sh: number, lean: number) => {
    const map = new Map<number, number>(), vert = (q: number) => { let i = map.get(q); if (i !== undefined) return i; const p: V3 = [v[q * 3], v[q * 3 + 1], v[q * 3 + 2]], n: V3 = [normal[q * 3], normal[q * 3 + 1], normal[q * 3 + 2]], k = M.get(q)!, hat = !!c.hat?.(p[0], p[1], p[2]), o = hat ? 0.006 : off(p, k), t = combDir(s, p, n), [u, w] = flowUV(s, p); i = c.m.add(q, q, q, 1, 0, 0, u * (kind === 2 ? 1.5 : 1), w * (kind === 2 ? 1.5 : 0.5) - lean, 0, -(n[0] * o) * 0.1, n[1] * o * 0.1, -(n[2] * o) * 0.1, 1, c.bone, 2, -1, face ? 1 : 0); c.m.bone2.push(0); c.m.mix2.push(0); c.m.cn.push(-n[0], n[1], -n[2]); c.m.col.push(c0[0] * sh, c0[1] * sh, c0[2] * sh, face ? 0.35 : 0.7); facts(c.m, t, kind, cut(k)); map.set(q, i); return i; };
    for (let t = 0; t < tris.length; t += 3) c.m.tri(vert(tris[t]), vert(tris[t + 1]), vert(tris[t + 2]));
  };
  if (s.base || s.fur && !face) { const B = s.base ?? 0.012, f = (p: V3) => (typeof B === 'number' ? B : B(p[0], p[1], p[2])), big = typeof B !== 'number'; put((p, k) => 0.004 + f(p) * ss(0, big ? 0.9 : 0.6, k) * (big ? 0.92 + 0.16 * noise(p[0] * 5, p[1] * 5, p[2] * 5) : 1), 1, (k) => 1.02 * (1 - ss(0.05, 0.75, k)), 0.62, 0); }
  if (s.fur) { const [N0, H, lean] = s.fur, N = c.thin ? Math.ceil(N0 * 0.6) : N0, B = s.base, extra = (p: V3) => (typeof B === 'function' ? B(p[0], p[1], p[2]) : 0); for (let i = 0; i < N; i++) { const f = (i + 0.6) / N, hh = (p: V3) => (typeof H === 'number' ? H : H(p[0], p[1], p[2])); put((p, k) => 0.004 + (extra(p) + hh(p) * f) * (0.35 + 0.65 * k), 2, (k) => Math.min(1, 0.1 + 0.72 * f + 0.9 * (1 - ss(0, 0.8, k))), 0.5 + 0.6 * f, lean * f * 0.09); } }
}
function strip(c: Ctx, pts: V3[], root: { v: [number, number, number]; w: V3; p: V3 }, width: number, col: number, c0: V3, c1: V3, out: (p: V3, i: number) => V3, tube: number, shade: number, tint: number, vEnd = 1, frontal = false) {
  const m = c.m, n = pts.length, mirror = c.r() < 0.5, u0 = (col + 0.02) / COLS, u1 = (col + 0.98) / COLS, sides = tube ? 5 : 2, base = m.n, vMax = col === 6 ? 0.74 : 1, rnd: V3 = [c.r() - 0.5, c.r() - 0.5, c.r() - 0.5]; let total = 0; for (let i = 1; i < n; i++) total += Math.hypot(...add(pts[i], pts[i - 1], -1)); let run = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = norm(add(b, a, -1)), o = norm(out(p, i)), s = Math.abs(dot(t, o)) > 0.93 ? norm(cross(t, rnd)) : norm(cross(t, o)), nn = norm(cross(s, t)); if (i) run += Math.hypot(...add(p, a, -1)); const f = i / (n - 1), w = tube ? tube * (1 - 0.55 * f ** 4) : width * (0.55 + 0.45 * Math.min(1, f * 4)) * (1 - 0.35 * f * f);
    const deep = 0.66 + 0.34 * Math.min(1, f * 2.2 + 0.15), k = shade * deep, cr = [0, 1, 2].map((q) => Math.min(1, (c0[q] + (c1[q] - c0[q]) * ss(0.4, 1, f)) * k * (1 + tint)));
    const below = frontal ? 0 : ss(6.9, 5.2, p[1]) , back = frontal ? 0 : ss(0.55, 2.2, Math.hypot(p[0] - C[0], p[1] - C[1], p[2] - C[2]) - 0.75), mixv = Math.max(below, back) * 0.92, b2 = below > 0.55 || back > 0.6 ? c.dyn2 : c.dyn1;
    for (let j = 0; j < sides; j++) {
      let q: V3, nr: V3, u: number; if (tube) { const an = (j / sides) * 6.28318; nr = norm(add([s[0] * Math.cos(an), s[1] * Math.cos(an), s[2] * Math.cos(an)], nn, Math.sin(an))); q = add(p, nr, w); u = u0 + (u1 - u0) * (0.5 + 0.5 * Math.cos(an)); } else { q = add(p, s, j ? w / 2 : -w / 2); nr = norm(add(add(o, nn, 0.7), s, j ? 0.35 : -0.35)); u = (j === 0) === mirror ? u0 : u1; }
      m.add(...root.v, ...root.w, u, (tube ? run * 0.55 : f * vEnd * vMax), 0, -(q[0] - root.p[0]) * 0.1, (q[1] - root.p[1]) * 0.1, -(q[2] - root.p[2]) * 0.1, 1, c.bone, 2, -1, frontal ? 1 : 0);
      m.bone2.push(b2); m.mix2.push(mixv); m.cn.push(-nr[0], nr[1], -nr[2]); m.col.push(cr[0], cr[1], cr[2], frontal ? 0.5 : 1); facts(m, t, 0, 0);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < (tube ? sides : 1); j++) { const a = base + i * sides + j, b = base + i * sides + ((j + 1) % sides), d = a + sides, e = b + sides; m.tri(a, d, b); m.tri(b, d, e); }
}
/** One lock or one thin strand from a root on the skin, combed along the style's flow and kept outside the head and body. */
function strand(c: Ctx, s: Style, mask: (x: number, y: number, z: number) => number, a: number, d: number, e: number, w: V3, p: V3, n: V3, c0: V3, c1: V3, face: boolean, sculpt: boolean): boolean {
    const { h, r } = c, segs = s.segs ?? 4;
    if (mask(p[0], p[1], p[2]) < (sculpt ? 0.3 : 0.12 + r() * 0.4) || (s.mask && !s.mask(p[0], p[1], p[2]))) return false; const under = c.hat?.(p[0], p[1], p[2]); if (c.hat && !face && ((p[2] > 0.72 && p[1] > 7.5) || ((s.comb === 'out' || s.comb === 'up') && c.hat(p[0], p[1] + 0.3, p[2])))) return false;
    const rr = r(), len = s.len(p[0], p[1], p[2], rr); if (len <= 0.02 || (under && len < 0.9 && !s.gather)) return false; const lift = under ? 0.05 : typeof s.lift === 'number' ? s.lift : s.lift(p[0], p[1], p[2]), messy = (s.messy ?? 0) + (sculpt ? 0 : 0.14), jit: V3 = [(r() - 0.5) * 2, (r() - 0.5) * 2, (r() - 0.5) * 2], lay = under ? 0.01 : (s.layer?.[0] ?? 0.01) + ((s.layer?.[1] ?? 0.05) - (s.layer?.[0] ?? 0.01)) * (sculpt && !face ? 0.35 * rr + 0.65 * ss(7.1, 8.35, p[1]) : rr) + (sculpt ? 0 : 0.03), pts: V3[] = [add(p, n, -0.015)], step = len / segs; let dir = norm(add(add(combDir(s, p, n).map((x) => x * (1 - lift)) as V3, n, lift), jit, messy * 0.6)), cur: V3 = [...p]; const phase = noise(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2) * 6.28 * (s.curl ? 3 : 1) + r() * 0.8;
    if (s.gather) { // combed flat to one point, the tail is made separately
      const g = s.gather, to: V3 = [...g.to]; if (g.to[0] > 0.3 && s.comb === 'back') to[0] *= Math.sign(p[0]) || 1; if (c.hat) { for (let q = 0; q < 3; q++) to[q] = C[q] + (to[q] - C[q]) * 0.2; pushOut(h, to, 0.01); } const N2 = 8, fr = c.hat ? 0 : ss(0.3, 0.9, p[2]), md: V3 = [p[0] * 0.75 + to[0] * 0.25, (p[1] + to[1]) / 2 + fr * (0.9 + (8.0 - to[1]) * 0.35), (p[2] + to[2]) / 2 + 0.1 * fr]; for (let i = 1; i <= N2; i++) { const f = i / N2, k = 1 - f; cur = [0, 1, 2].map((g2) => p[g2] * k * k + md[g2] * 2 * k * f + to[g2] * f * f) as V3; pushOut(h, cur, lay * Math.sin(f * 2.6 + 0.5) + 0.012); pts.push(cur); }
    } else for (let i = 0; i < segs; i++) {
      const f = (i + 1) / segs, cb = combDir(s, cur, norm(add(cur, C, -1))); dir = norm(add(add(dir, cb, s.hold * 0.5), [0, -1, 0], s.grav * (0.5 + 1.6 * f))); let np = add(cur, dir, step);
      if (s.wave) np = add(np, norm(cross(dir, n)), Math.sin(f * len * (s.freq ?? 1) * 4 + phase) * s.wave); if (s.curl) { const sd = norm(cross(dir, n)), up2 = norm(cross(sd, dir)); np = add(add(np, sd, Math.sin(f * len * (s.freq ?? 1) * 6 + phase) * s.curl), up2, Math.cos(f * len * (s.freq ?? 1) * 6 + phase) * s.curl); }
      if (!face && s.comb !== 'fwd' && !under && np[2] > 0.8 && np[1] < 7.72 && Math.abs(np[0]) < 0.76) { np[0] += (Math.sign(p[0] - (s.comb === 'side' ? s.part ?? 0 : 0)) || 1) * (0.78 - Math.abs(np[0])) * 0.7; if (Math.abs(np[0]) < 0.6) np[1] = Math.max(np[1], Math.min(cur[1], 7.7)); } // hair frames the face
      if (!under && c.hat?.(np[0], np[1], np[2])) break; // never up through a hat
      const o = pushOut(h, np, lay * (0.4 + 0.6 * Math.min(1, f * 2))); if (o) { const k = dot(dir, o); if (k < 0) dir = norm(add(dir, o, -k)); } if (under && c.hat!(np[0], np[1], np[2])) { const q2: V3 = [...np]; for (let g = 0; g < 3; g++) q2[g] = C[g] + (np[g] - C[g]) * 0.2; pushOut(h, q2, 0.012); np = q2; } cur = np; pts.push(cur);
    }
    if (pts.length < 2) return false;
    const col = s.cols[Math.floor(r() * s.cols.length)], sh = 0.72 + 0.5 * (noise(p[0] * 5, p[1] * 5, p[2] * 5) * 0.6 + r() * 0.4) * (0.6 + 0.4 * Math.min(1, lay / 0.12));
    if (sculpt) { const [, w0, th] = s.lock!; lock(c, pts, { v: [a, d, e], w, p }, w0 * (0.8 + 0.4 * r()), under ? 0.02 : th * (0.85 + 0.3 * r()), c0, c1, (q3) => (face ? n : norm(add(q3, C, -1))), 0.8 + 0.34 * r(), face, s.twist ?? 0, !!s.curl); return true; }
    strip(c, pts, { v: [a, d, e], w, p }, s.width * (0.8 + 0.4 * r()), col, c0, c1, (q3) => (face ? n : norm(add(q3, C, -1))), s.tube ? s.tube * (0.85 + 0.3 * r()) : 0, sh * 1.05, (r() - 0.5) * 0.12, 1, face); return true;
}
function grow(c: Ctx, s: Style, mask: (x: number, y: number, z: number) => number, c0: V3, c1: V3, thick: number, face = false) {
  const { b, h, r } = c, { idxFull: ix, rv, v, normal } = b, want = Math.round(s.n * (c.thin ? 0.5 : 1)); let made = 0;
  const cum: number[] = []; let acc = 0; for (let i = 0; i < h.tris.length; i++) { const t = h.tris[i], x = (v[rv[ix[t]] * 3] + v[rv[ix[t + 1]] * 3] + v[rv[ix[t + 2]] * 3]) / 3, y = (v[rv[ix[t]] * 3 + 1] + v[rv[ix[t + 1]] * 3 + 1] + v[rv[ix[t + 2]] * 3 + 1]) / 3, z = (v[rv[ix[t]] * 3 + 2] + v[rv[ix[t + 1]] * 3 + 2] + v[rv[ix[t + 2]] * 3 + 2]) / 3; if (mask(x, y, z) > 0.02 && (!s.mask || s.mask(x, y, z))) acc += h.area[i]; cum.push(acc); }
  layer(c, s, mask, c0, face); if (!acc) return;
  const seen: V3[] = [], gap = (s.lock?.[0] ?? 0) * (c.thin ? 1.22 : 1), tries = s.lock ? Math.min(5000, Math.round((acc / (gap * gap)) * 14)) : 0;
  for (let tr = 0; tr < tries + want * 4 && (tr < tries || made < want); tr++) {
    const sculpt = tr < tries, q = sculpt ? ((tr * 0.61803 + r() * 0.01) % 1) * acc : r() * acc; let lo = 0, hi = cum.length - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (cum[k] < q) lo = k + 1; else hi = k; }
    const t = h.tris[lo], a = rv[ix[t]], d = rv[ix[t + 1]], e = rv[ix[t + 2]]; let w1 = r(), w2 = r(); if (w1 + w2 > 1) { w1 = 1 - w1; w2 = 1 - w2; } const w: V3 = [1 - w1 - w2, w1, w2], P = (A: Float32Array, k: number) => A[a * 3 + k] * w[0] + A[d * 3 + k] * w[1] + A[e * 3 + k] * w[2], p: V3 = [P(v, 0), P(v, 1), P(v, 2)], n = norm([P(normal, 0), P(normal, 1), P(normal, 2)]);
    if (sculpt) { if (seen.some((o) => (o[0] - p[0]) ** 2 + (o[1] - p[1]) ** 2 + (o[2] - p[2]) ** 2 < gap * gap)) continue; if (strand(c, s, mask, a, d, e, w, p, n, c0, c1, face, true)) seen.push(p); } else if (strand(c, s, mask, a, d, e, w, p, n, c0, c1, face, false)) made++;
  }
  void thick;
}
/** Braids lying on the scalp, front to back, and hair ties, tails and buns. */
function extras(c: Ctx, id: string, c0: V3, c1: V3) {
  const { b, h, r } = c, near = (p: V3): number => { let k = 0, bd = 1e9; for (let i = 0; i < NBODY; i++) { const y = b.v[i * 3 + 1]; if (y < 6.3) continue; const d = (b.v[i * 3] - p[0]) ** 2 + (y - p[1]) ** 2 + (b.v[i * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; k = i; } } return k; }, root = (p: V3) => { const k = near(p); return { v: [k, k, k] as [number, number, number], w: [1, 0, 0] as V3, p: [b.v[k * 3], b.v[k * 3 + 1], b.v[k * 3 + 2]] as V3 }; }, away = (p: V3) => norm(add(p, C, -1));
  if (id === 'cornrows') for (let i = -5; i <= 5; i++) { const a0 = i * 0.15, pts: V3[] = []; for (let k = 0; k <= 16; k++) { const t = k / 16, e = 0.62 + t * 2.25, p: V3 = [C[0] + Math.sin(a0 * (1 + 0.55 * Math.sin(t * 3.0))) * 1.2, C[1] + Math.sin(e) * 1.2, C[2] + Math.cos(e) * 1.2]; const q: V3 = [...p]; for (let g = 0; g < 3; g++) q[g] = C[g] + (p[g] - C[g]) * 0.3; pushOut(h, q, 0.02); pts.push(q); } const end = pts[pts.length - 1]; for (let k = 1; k <= 5; k++) { const q: V3 = [end[0], end[1] - k * 0.22, end[2] - 0.03 * k]; pushOut(h, q, 0.05); pts.push(q); } lock(c, pts, root(pts[8]), 0.13, 0.07, c0, c1, away, 1, false, 9); }
  const g = STYLES[id]?.find((s) => s.gather)?.gather; if (!g) return;
  const sides = id === 'spacebuns' ? [1, -1] : [1]; for (const sg of sides) {
    const to: V3 = [g.to[0] * sg, g.to[1], g.to[2]]; pushOut(h, to, 0.05); const d0 = norm([g.dir[0] * sg, g.dir[1], g.dir[2]]), rt = root(to);
    const ring: V3[] = [], s1 = norm(cross(d0, [0.3, 0.9, 0.2])), s2 = cross(d0, s1); for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.2832; ring.push(add(add(add(to, d0, 0.06), s1, Math.cos(a) * 0.1), s2, Math.sin(a) * 0.1)); } strip(c, ring, rt, 0, 7, [0.08, 0.08, 0.09], [0.08, 0.08, 0.09], (p) => norm(add(p, to, -1)), 0.045, 1.3, 0);
    if (g.tail < 0) { const R = -g.tail, ctr = add(to, d0, R * 0.95); for (let i = 0; i < 44; i++) { const ax = norm([d0[0] + (r() - 0.5) * 0.9, d0[1] + (r() - 0.5) * 0.9, d0[2] + (r() - 0.5) * 0.9]), u = norm(cross(ax, s1)), w = cross(ax, u), a0 = r() * 6.28, rad = R * (0.86 + 0.16 * r()), h0 = (r() - 0.5) * 1.5, pts: V3[] = []; for (let k = 0; k <= 7; k++) { const a = a0 + k * 0.36, hh = h0 + k * 0.04, cr = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, hh * hh))); pts.push(add(add(add(ctr, u, Math.cos(a) * rad * cr), w, Math.sin(a) * rad * cr), ax, hh * rad * 0.85)); } lock(c, pts, rt, 0.24, 0.07, c0, c1, (p) => norm(add(p, ctr, -1)), 0.85 + r() * 0.35, false); } }
    else if (id === 'plait') { const pts: V3[] = []; let p: V3 = [...to], d = d0; for (let k = 0; k <= 18; k++) { pts.push([...p]); d = norm(add(add(d, [0, -1, 0], 0.35), [0, 0, 1], k < 6 ? 0.12 : 0)); p = add(p, d, g.tail / 18); pushOut(h, p, 0.14); } for (let q = 0; q < 3; q++) { const o = pts.map((x, i) => { const a = i * 1.05 + q * 2.094, t = norm(add(pts[Math.min(18, i + 1)], pts[Math.max(0, i - 1)], -1)), sd = norm(cross(t, [0, 0, 1])), f = cross(sd, t), k = 0.085 * (1 - 0.5 * (i / 18) ** 3); return add(add(x, sd, Math.sin(a) * k), f, Math.sin(a * 2) * k * 0.55); }); lock(c, o, rt, 0.2, 0.09, c0, c1, (x) => norm([x[0], 0.1, x[2]]), 1, false, 0, true); } for (let i = 0; i < 16; i++) { const e = pts[18], q: V3[] = []; for (let k = 0; k < 4; k++) q.push(add(e, [(r() - 0.5) * 0.12 * k, -0.11 * k, (r() - 0.5) * 0.12 * k])); strip(c, q, rt, 0.14, 2, c1, c1, away, 0, 1, 0); } }
    else for (let i = 0; i < 40; i++) { let p = add(add(to, s1, (r() - 0.5) * 0.12), s2, (r() - 0.5) * 0.12), d = norm(add(add(d0, s1, (r() - 0.5) * 0.5), s2, (r() - 0.5) * 0.5)); const pts: V3[] = [], len = g.tail * (0.82 + 0.25 * r()), ph = r() * 6, lay = 0.03 + r() * 0.25; for (let k = 0; k <= 9; k++) { pts.push([...p]); d = norm(add(d, [0, -1, 0], 0.32 + 0.05 * k)); p = add(p, d, len / 9); p[0] += Math.sin(k * 0.8 + ph) * 0.014; pushOut(h, p, lay); } { const o = (x: V3) => norm([x[0] * 0.5 + Math.cos(ph), 0.3, x[2] - to[2] + Math.sin(ph) * 0.6]); if (i < 32) lock(c, pts, rt, 0.26, 0.09, c0, c1, o, 0.8 + r() * 0.35, false); else strip(c, pts, rt, 0.12, 3, c0, c1, o, 0, 0.9, 0); } }
  }
}
export function buildHair(b: Base, m: Mesher, l: RiderLook, bone: number, dyn1: number, dyn2: number, hat: Ctx['hat'], lash: any | null, thick = 1) {
  const c: Ctx = { b, m, h: getHull(b), r: mulberry32(1234), bone, dyn1, dyn2, hat, thin: thick < 1 }, lin = (h: string): V3 => rgb(h).map((x) => Math.pow(x, 2.2)) as V3, c0 = lin(l.hair.color), c1 = lin(l.hair.tip);
  for (const s of STYLES[l.hair.id] ?? []) grow(c, s, scalp, c0, c1, thick);
  if (!hat || !/bun|spacebuns|highpony/.test(l.hair.id)) extras(c, l.hair.id, c0, c1);
  const bc = lin(l.beard.color); for (const s of BEARD[l.beard.id] ?? []) grow(c, s, (x, y, z) => beardMask(x, y, z, l.beard.id), bc, bc, thick, true);
  if (l.beard.id === 'handlebar') for (const sg of [1, -1]) for (let q = 0; q < 4; q++) { const pts: V3[] = []; for (let k = 0; k <= 8; k++) { const t = k / 8, a = t * 4.0; pts.push([sg * (0.28 + t * 0.3 - 0.0 + 0.07 * Math.sin(a)), 6.76 - 0.1 * Math.sin(t * 2.4) + 0.24 * t * t + 0.02 * c.r(), 1.5 - 0.32 * t]); } let k0 = 0, bd = 9; for (let i = 0; i < NBODY; i++) { const d = Math.hypot(b.v[i * 3] - pts[0][0], b.v[i * 3 + 1] - pts[0][1], b.v[i * 3 + 2] - pts[0][2]); if (d < bd) { bd = d; k0 = i; } } lock(c, pts, { v: [k0, k0, k0], w: [1, 0, 0], p: [b.v[k0 * 3], b.v[k0 * 3 + 1], b.v[k0 * 3 + 2]] }, 0.13, 0.055, bc, bc, () => [sg * 0.4, 0.1, 1], 1, true); }
  if (lash) { const base = m.n, n = lash.b.length / 3; for (let i = 0; i < n; i++) { m.add(lash.b[i * 3], lash.b[i * 3 + 1], lash.b[i * 3 + 2], lash.w[i * 3], lash.w[i * 3 + 1], lash.w[i * 3 + 2], (6 + lash.uv[i * 2]) / COLS, 0.75 + 0.25 * lash.uv[i * 2 + 1], 0, -lash.o[i * 3] * 0.1, lash.o[i * 3 + 1] * 0.1, -lash.o[i * 3 + 2] * 0.1, 1, bone, 2, -1, 1); m.bone2.push(0); m.mix2.push(0); m.cn.push(0, 0, -1); m.col.push(0.05, 0.032, 0.022, 0); facts(m, [0, 0, 1], 0, 0); } for (let i = 0; i < lash.idx.length; i++) m.idx.push(base + lash.idx[i]); }
}

/** Thick fur over the whole body, for one very large friend. Follows the skin's own bones. */
export function bodyFur(b: Base, m: Mesher, color: string, tip: string, count: number) {
  const lin = (h: string): V3 => rgb(h).map((x) => Math.pow(x, 2.2)) as V3, c0 = lin(color), c1 = lin(tip), r = mulberry32(77), { idx0: ix, rv, v, normal, armT } = b, cum: number[] = []; let acc = 0;
  for (let t = 0; t < ix.length; t += 3) { const q = [0, 1, 2].map((k) => rv[ix[t + k]] * 3), y = v[q[0] + 1], z = v[q[0] + 2], arm = armT[q[0] / 3], face = y > 6.3 && z > 0.75, palm = arm > 2.05, sole = y < -7.7; const u: V3 = [v[q[1]] - v[q[0]], v[q[1] + 1] - v[q[0] + 1], v[q[1] + 2] - v[q[0] + 2]], w: V3 = [v[q[2]] - v[q[0]], v[q[2] + 1] - v[q[0] + 1], v[q[2] + 2] - v[q[0] + 2]]; acc += face || palm || sole || y > 7.2 ? 0 : Math.hypot(...cross(u, w)); cum.push(acc); }
  for (let i = 0; i < count; i++) {
    const q = ((i + r()) / count) * acc; let lo = 0, hi = cum.length - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (cum[k] < q) lo = k + 1; else hi = k; } const t = lo * 3, a = rv[ix[t]], d = rv[ix[t + 1]], e = rv[ix[t + 2]]; let w1 = r(), w2 = r(); if (w1 + w2 > 1) { w1 = 1 - w1; w2 = 1 - w2; } const w: V3 = [1 - w1 - w2, w1, w2], P = (A: Float32Array, k: number) => A[a * 3 + k] * w[0] + A[d * 3 + k] * w[1] + A[e * 3 + k] * w[2], n = norm([P(normal, 0), P(normal, 1), P(normal, 2)]), arm = armT[a], down: V3 = arm > 0 ? norm([Math.sign(P(v, 0)) * 0.6, -0.65, arm > 1 ? 0.5 : 0]) : [0, -1, 0], tn = norm(add(down, n, -dot(down, n))), len = (0.85 + 0.5 * r()) * (arm > 1.7 ? 0.7 : 1), sd = norm(cross(tn, n)), wd = 0.42 * (0.7 + 0.6 * r()), col = r() < 0.6 ? 1 : 2, base = m.n, sh = 0.8 + 0.35 * r(), sk = (r() - 0.5) * 0.35;
    for (let j = 0; j < 4; j++) { const f = j / 3, o = add([tn[0] * len * f, tn[1] * len * f, tn[2] * len * f], n, 0.12 + 0.42 * Math.sin(f * 2.1)); for (const s of [-1, 1]) { const p = add(add(o, sd, s * wd * 0.5 * (1 - 0.35 * f)), sd, sk * f * len); m.add(a, d, e, ...w, (col + (s < 0 ? 0.03 : 0.97)) / COLS, f, 0, -p[0] * 0.1, p[1] * 0.1, -p[2] * 0.1, 0, -1, 2, -1, 0); m.bone2.push(0); m.mix2.push(0); const nn = norm(add(n, tn, 0.2 * f)); m.cn.push(-nn[0], nn[1], -nn[2]); const g = sh * (0.6 + 0.4 * f); m.col.push((c0[0] + (c1[0] - c0[0]) * f) * g, (c0[1] + (c1[1] - c0[1]) * f) * g, (c0[2] + (c1[2] - c0[2]) * f) * g, 0.5); facts(m, tn, 0, 0); } if (j) { const z = base + j * 2; m.tri(z - 2, z, z - 1); m.tri(z - 1, z, z + 1); } }
  }
}
