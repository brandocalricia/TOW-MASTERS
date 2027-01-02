// Paints one rider's skin, face paint, tattoos and clothes into a single set of 2048 pictures. No three.js in here: it runs in a worker.
import type { RiderLook } from '../../data/look.ts';
import type { Base } from './body.ts';
import { loadPixels } from './load.ts';
import { fbm, noise, rgb, type Pt, type Shell, type Tex } from './garments.ts';
import { tattooAt } from './tattoos.ts';

export const A = 2048;
export interface Rect { x: number; y: number; w: number; h: number }
export const HEAD: Rect = { x: 0, y: 0, w: 1400, h: 736 }, BODY: Rect = { x: 0, y: 738, w: 1024, h: 1310 }, CLOTH: Rect = { x: 1024, y: 738, w: 1024, h: 1310 }, LAYER2: Rect = { x: 1412, y: 268, w: 632, h: 464 };
/** part of the body area that the second cloth layer shows: the torso */
const L2SRC: Rect = { x: 136, y: 0, w: 744, h: 650 };
/** One plain colour for the T-shirt under an open jacket. */
const PLAIN: Rect = { x: 1440, y: 10, w: 40, h: 40 };
export const plainUV = (x: number, y: number): [number, number] => [(PLAIN.x + 20 + x * 2.5) / A, (PLAIN.y + 20 - y * 1.8) / A];
export const IRIS: Rect = { x: 1786, y: 4, w: 258, h: 258 }, TEETH: Rect = { x: 1600, y: 104, w: 128, h: 128 };
/** Body-area uv -> cloth-area uv. */
export function clothUV(u: number, v: number, layer: 0 | 1): [number, number] {
  if (!layer) return [u + 0.5, v]; const x = u * A - BODY.x - L2SRC.x, y = v * A - BODY.y - L2SRC.y; return [(LAYER2.x + (x / L2SRC.w) * LAYER2.w) / A, (LAYER2.y + (y / L2SRC.h) * LAYER2.h) / A];
}

// ---------- rest-pose map: canonical position under every texel (kept once)
interface Map5 { w: number; h: number; p: Float32Array; hit: Uint8Array }
let maps: { head: Map5; body: Map5 } | null = null;
export function restMaps(b: Base) {
  if (maps) return maps; const mk = (r: Rect): Map5 => ({ w: r.w, h: r.h, p: new Float32Array(r.w * r.h * 4), hit: new Uint8Array(r.w * r.h) }), head = mk(HEAD), body = mk(BODY);
  const { idxFull: ix, rv, uv, v, armT } = b;
  for (let t = 0; t < ix.length; t += 3) {
    const U: number[] = [], V: number[] = []; for (let k = 0; k < 3; k++) { U.push(uv[ix[t + k] * 2] * A); V.push(uv[ix[t + k] * 2 + 1] * A); }
    const m = V[0] >= BODY.y - 1 ? body : U[0] < HEAD.w ? head : null; if (!m) continue; if (m === body) for (let k = 0; k < 3; k++) V[k] -= BODY.y;
    const d = (U[1] - U[0]) * (V[2] - V[0]) - (U[2] - U[0]) * (V[1] - V[0]); if (Math.abs(d) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(...U)) - 1), x1 = Math.min(m.w - 1, Math.ceil(Math.max(...U)) + 1), y0 = Math.max(0, Math.floor(Math.min(...V)) - 1), y1 = Math.min(m.h - 1, Math.ceil(Math.max(...V)) + 1), a = [0, 1, 2].map((k) => rv[ix[t + k]]);
    const arm = a.map((i) => armT[i]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - U[0], py = y + 0.5 - V[0], q = (px * (V[2] - V[0]) - (U[2] - U[0]) * py) / d, r = ((U[1] - U[0]) * py - px * (V[1] - V[0])) / d, s = 1 - q - r, i = y * m.w + x, inside = q >= -1e-4 && r >= -1e-4 && s >= -1e-4;
      if (inside ? m.hit[i] === 2 : m.hit[i] || q < -0.6 || r < -0.6 || s < -0.6) continue; m.hit[i] = inside ? 2 : 1; const o = i * 4;
      for (let k = 0; k < 3; k++) m.p[o + k] = v[a[0] * 3 + k] * s + v[a[1] * 3 + k] * q + v[a[2] * 3 + k] * r; m.p[o + 3] = arm[0] * s + arm[1] * q + arm[2] * r;
    }
  }
  return (maps = { head, body });
}

// ---------- skin
const lum = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b, ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (x: number, w: number) => Math.exp(-(x * x) / (w * w));
type Src = { px: Uint8ClampedArray; avg: [number, number, number]; w: number }[];
async function sources(l: RiderLook, part: 'head' | 'body', dark: number): Promise<Src> {
  const g = l.body.gender, male = g > 0.5, old = Math.min(1, Math.max(l.wrinkles, ss(0.3, 0.95, l.body.age) * 0.9)), want: [string, number][] = dark > 0.5 ? [[male ? 'md' : 'fd', 1 - old * 0.5], [male ? 'm1' : 'f1', old * 0.5]] : [[male ? 'm0' : 'f0', 1 - old], [male ? 'm1' : 'f1', old]], out: Src = [];
  for (const [n, w] of want) { if (w < 0.02) continue; const im = await loadPixels(`${n}_${part}`); out.push({ px: im.data, avg: average(n + part, im), w }); } return out;
}
const avgs = new Map<string, [number, number, number]>();
function average(key: string, im: ImageData): [number, number, number] {
  let a = avgs.get(key); if (a) return a; const head = key.endsWith('head'), s = [0, 0, 0]; let n = 0;
  for (let y = Math.floor(im.height * (head ? 0.42 : 0.1)); y < im.height * (head ? 0.75 : 0.45); y += 3) for (let x = Math.floor(im.width * (head ? 0.36 : 0.28)); x < im.width * (head ? 0.64 : 0.6); x += 3) { const i = (y * im.width + x) * 4; s[0] += im.data[i]; s[1] += im.data[i + 1]; s[2] += im.data[i + 2]; n++; }
  a = [s[0] / n, s[1] / n, s[2] / n]; avgs.set(key, a); return a;
}
export interface Buffers { col: Uint8ClampedArray; nrm: Uint8ClampedArray; orm: Uint8ClampedArray; hgt: Float32Array }
let shared: Buffers | null = null;
const buffers = (): Buffers => (shared ??= { col: new Uint8ClampedArray(A * A * 4), nrm: new Uint8ClampedArray(A * A * 4), orm: new Uint8ClampedArray(A * A * 4), hgt: new Float32Array(A * A) });

/** Where hair grows on the scalp, 0..1, canonical space. Shared with the hair builder. */
export function scalp(x: number, y: number, z: number): number {
  const ax = Math.abs(x); if (y < 6.55) return 0;
  const line = 7.76 - 0.16 * ss(0.3, 0.64, ax) + 0.05 * ss(0, 0.28, ax) * (1 - ss(0.32, 0.52, ax)); // front hairline, slight temple recess
  const front = z > 0.95 ? y - line : 9, sideY = z > 0.62 ? Math.min(line, 7.12 + (z - 0.62) * 2.0) : z > 0.2 ? 7.35 : 6.75 + 0.12 * ax; // side burn, over the ear, nape
  const ear = y < 7.5 && y > 6.9 && z < 0.66 ? ss(0.735, 0.775, ax) * ss(0.12, 0.32, z) : 0; return ss(-0.06, 0.1, Math.min(front, (y - sideY))) * (1 - ear);
}
/** Beard growth area, 0..1. */
export function beardMask(x: number, y: number, z: number, id: string): number {
  const ax = Math.abs(x); if (y > 7.25 || y < 5.95 || z < 0.45) return 0; const lip = Math.hypot(ax / 0.3, (y - 6.68) / 0.13) - 1, mou = z > 1.15 ? ss(0.44, 0.33, ax) * ss(6.925 - ax * 0.3, 6.86 - ax * 0.3, y) * ss(6.69, 6.74, y + ax * 0.12) : 0;
  const jaw = ss(-0.09, 0.16, 6.62 + 0.5 * ss(0.45, 0.85, ax) + 0.3 * ss(0.8, 0.9, ax) - y) * ss(-0.14, 0.1, y - 6.2 - 0.45 * ss(1.25, 0.6, z)) * (lip > 0.15 ? 1 : 0), chin = z > 1.0 && lip > 0.1 ? ss(1.15, 0.72, Math.hypot(ax / 0.34, (y - 6.42) / 0.3)) * ss(6.62, 6.56, y) : 0, side = ax > 0.62 && y > 6.35 ? jaw : 0, ear = ss(0.5, 0.82, z);
  switch (id) { case 'none': return 0; case 'moustache': case 'handlebar': return mou; case 'goatee': return Math.max(mou, chin, z > 1.05 ? ss(0.26, 0.31, ax) * ss(0.42, 0.35, ax) * ss(6.86, 6.78, y) * ss(6.3, 6.42, y) : 0); case 'chops': return Math.max(side, ax > 0.4 ? jaw : 0) * ear; default: return Math.max(jaw, mou, chin) * ear; }
}
const BROW: Record<string, [number, number, number]> = { natural: [0.045, 0.055, 0.8], thin: [0.028, 0.07, 0.8], thick: [0.059, 0.055, 0.95], arched: [0.041, 0.11, 0.86], straight: [0.047, 0.015, 0.84], bushy: [0.074, 0.05, 0.95], slit: [0.049, 0.05, 0.9], none: [0, 0, 0] };
function brow(x: number, y: number, z: number, id: string): number {
  if (z < 0.85 || y < 7.3 || y > 7.85) return 0; const [th, arch, d] = BROW[id] ?? BROW.natural, ax = Math.abs(x), t = (ax - 0.12) / 0.5; if (!d || t < -0.08 || t > 1.08) return 0; if (id === 'slit' && x > 0 && Math.abs(t - 0.68 - (y - 7.5) * 0.6) < 0.045) return 0;
  const cy = 7.475 + arch * Math.sin(Math.min(1, t * 0.95) * Math.PI * 0.78) - 0.05 * t * t, w = th * (1 - 0.74 * ss(0.4, 1.05, t)) * (0.62 + 0.38 * ss(-0.08, 0.3, t)), e = (y - cy) / w; if (Math.abs(e) > 1.7) return 0;
  const lean = 1.1 - 1.0 * t, u = ax * 60 - (y - cy) * 60 * lean, hair = noise(u * 2.6, (y - cy) * 9 + t * 3, x > 0 ? 3 : 8), body = 1 - ss(0.15, e > 0 ? 1.6 : 1.35, Math.abs(e)); return Math.min(1, body * d * (0.5 + 0.62 * ss(0.22, 0.72, hair)) * (0.55 + 0.45 * ss(0, 0.4, t)) * ss(-0.08, 0.1, t) * ss(1.08, 0.82, t));
}

function paintFace(id: string, x: number, y: number, z: number): [number, number] { // [coverage colour 1, coverage colour 2]
  if (z < 0.5 && id !== 'split' && id !== 'lucha') return [0, 0]; const ax = Math.abs(x), e = 0.012, rough = (noise(x * 14, y * 14, z * 9) - 0.5) * 0.05, B = (d: number, w: number) => 1 - ss(w - e, w + e, Math.abs(d + rough));
  switch (id) {
    case 'zinc': return [Math.max(1 - ss(0.85, 1, Math.hypot(x / 0.17, (y - 7.08) / 0.24) + rough * 3), ax > 0.3 ? B(y - 6.98 - (ax - 0.5) * 0.25, 0.05) * (1 - ss(0.62, 0.68, ax)) * ss(0.34, 0.38, ax) : 0) * 0.93, 0];
    case 'eyeblack': return [ax > 0.17 && ax < 0.52 ? B(y - 7.05 + Math.abs(ax - 0.34) * 0.12, 0.052) * 0.95 : 0, 0];
    case 'stripes': return [ax > 0.3 && ax < 0.75 ? B(y - 7.02 + (ax - 0.5) * 0.12, 0.035) : 0, ax > 0.3 && ax < 0.75 ? B(y - 6.9 + (ax - 0.5) * 0.12, 0.035) : 0];
    case 'tiger': { const t = Math.atan2(y - 7.05, ax) * 6 + noise(x * 2, y * 2, 4) * 1.5, k = ax > 0.28 || y > 7.55 ? 1 : 0; return [k * (1 - ss(-0.1, 0.1, Math.sin(t * 1.6) + 0.55 - 0.6 * ss(0.3, 0.85, ax))), 0.55 * ss(6.1, 6.4, y) * (1 - ss(8, 8.2, y))]; }
    case 'skull': { const eye = 1 - ss(0.95, 1.05, Math.hypot((ax - 0.32) / 0.24, (y - 7.27) / 0.22) + rough), nose = y < 7.1 && y > 6.86 && ax < 0.11 * (7.12 - y) / 0.2 ? 1 : 0, mo = Math.abs(y - 6.68) < 0.13 && ax < 0.55 ? Math.max(B(y - 6.68, 0.015), B(((ax / 0.11) % 1) - 0.5, 0.12) * 0.9) : 0, cheek = ax > 0.52 ? 1 - ss(0.9, 1.1, Math.hypot((ax - 0.72) / 0.18, (y - 6.85) / 0.22)) : 0; return [0.92 * ss(6.15, 6.3, y) * (1 - ss(8.0, 8.15, y)) * (1 - ss(0.82, 0.88, ax)), Math.max(eye, nose, mo, cheek * 0.8)]; }
    case 'bandit': return [1 - ss(0.95, 1.05, Math.hypot((ax - 0.34) / 0.36, (y - 7.3 - ax * 0.1) / 0.19) + rough) , 0];
    case 'bolt': { const u = x - 0.34, v = y - 7.2; if (x < 0 || Math.abs(v) > 0.62) return [0, 0]; const c = v > 0.12 ? -0.05 + v * 0.28 : v > -0.1 ? 0.13 - v * 0.9 : 0.02 + v * 0.3, w = 0.1 * (1 - Math.abs(v) / 0.68) + 0.02; return [B(u - c, w + 0.02), B(u - c, w + 0.02) - B(u - c, w - 0.012)]; }
    case 'shark': { const mY = y - 6.68 + ax * ax * -0.45, o = Math.abs(mY) < 0.15 && ax < 0.72 ? 1 : 0, tooth = Math.abs(mY) > 0.13 - 0.12 * Math.abs(((ax / 0.13) % 1) * 2 - 1) ? 1 : 0; return [o * tooth, o * (1 - tooth)]; }
    case 'star': { const u = x + 0.31, v = y - 7.29, r = Math.hypot(u, v), t = Math.atan2(v, u) - Math.PI / 2, k = Math.cos((((t / (Math.PI * 2 / 5)) % 1 + 1.5) % 1 - 0.5) * Math.PI * 2 / 5); const m = r - 0.2 / (1.55 - k * 0.98); return [1 - ss(-0.012, 0.012, m), 0]; }
    case 'lucha': { const eye = 1 - ss(0.95, 1.05, Math.hypot((ax - 0.33) / 0.2, (y - 7.28 - ax * 0.12) / 0.15)), rim = 1 - ss(0.95, 1.05, Math.hypot((ax - 0.35) / 0.31, (y - 7.3 - ax * 0.18) / 0.27)), mo = 1 - ss(0.95, 1.05, Math.hypot(ax / 0.34, (y - 6.67) / 0.17)), mr2 = 1 - ss(0.95, 1.05, Math.hypot(ax / 0.45, (y - 6.67) / 0.27)), fl = Math.abs(ax - 0.12 - 0.25 * ss(7.6, 8.3, y)) < 0.05 && y > 7.6 ? 1 : 0; return [(1 - Math.max(eye, mo)) * ss(5.98, 6.02, y), Math.max(rim - eye, mr2 - mo, fl, 0)]; }
    case 'split': return [x > 0.0 + rough && y > 6.1 ? 0.92 * ss(6.1, 6.25, y) * (1 - ss(8.0, 8.1, y)) * (z > 0.35 ? 1 : 0) : 0, 0];
    case 'camo': { const n = fbm(x * 2.6 + 4, y * 3.4, z * 2), k = ss(6.05, 6.2, y) * (1 - ss(8.0, 8.1, y)) * (z > 0.4 ? 0.9 : 0); return [k * ss(0.5, 0.52, n), k * (1 - ss(0.43, 0.45, n))]; }
  } return [0, 0];
}
function scarAt(id: string, x: number, y: number, z: number): number { // signed ridge strength
  if (id === 'none' || z < 0.6) return 0; const L: Record<string, [number, number, number, number]> = { brow: [0.3, 7.72, 0.42, 7.08], cheek: [-0.42, 7.0, -0.68, 6.66], chin: [0.05, 6.42, 0.16, 6.22], nose: [-0.18, 7.12, 0.2, 7.02], lip: [-0.14, 6.9, -0.11, 6.66] }, q = L[id]; if (!q) return 0;
  const dx = q[2] - q[0], dy = q[3] - q[1], t = ((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy); if (t < 0 || t > 1) return 0; const d = Math.hypot(x - q[0] - dx * t, y - q[1] - dy * t) + (noise(y * 9, x * 9, 1) - 0.5) * 0.02; return (1 - ss(0.008, 0.026, Math.abs(d))) * ss(0, 0.12, t) * ss(1, 0.88, t);
}

/** The picked colour, warmed up: flat swatches look like plaster under real light. */
function skinTone(l: RiderLook): [number, number, number] { const raw = rgb(l.skin), warm = raw[0] > raw[2] * 1.12 && raw[0] >= raw[1], rl = lum(...raw), pale = ss(0.55, 0.88, rl), tone: [number, number, number] = warm ? [rl + (raw[0] - rl) * (1.2 + 0.5 * pale), (rl + (raw[1] - rl) * 1.2) * (1 - 0.05 * pale), (rl + (raw[2] - rl) * (1.2 + 0.65 * pale)) * (1 - 0.03 * pale)] : raw; for (let k = 0; k < 3; k++) tone[k] = Math.min(0.96, Math.max(0.03, tone[k] * (1 - 0.055 * pale))); return tone; }
const HAIRPAINT: Record<string, number> = { shaved: 0.32, buzz: 0.86, crew: 0.8, fade: 0.9, undercut: 0.75, mohawk: 0.25, cornrows: 0.55, bald: 0.7, hitop: 0.9 };
async function bakeSkin(b: Base, l: RiderLook, o: Buffers) {
  const tone = skinTone(l), pale = ss(0.55, 0.88, lum(...rgb(l.skin)));
  const m = restMaps(b), tl = lum(...tone), dark = 1 - ss(0.3, 0.42, tl), natural = tone[0] > tone[2] * 1.12 && tone[0] >= tone[1], pt: Pt = { x: 0, y: 0, z: 0, arm: -1, ax: 0, f: 0 };
  const hc = rgb(l.hair.color), bc = rgb(l.beard.color), wc = rgb(l.brows.color), p1 = rgb(l.paint.color), p2 = rgb(l.paint.color2), male = l.body.gender, tatt = l.tattoos.map((t) => ({ ...t, c: rgb(t.color) }));
  const hp = HAIRPAINT[l.hair.id] ?? 0.88, stub = l.beard.id === 'stubble' ? 0.62 : l.beard.id === 'none' ? male * 0.1 * (1 - l.body.age * 0.3) : 0.55, stubId = l.beard.id === 'none' || l.beard.id === 'stubble' ? 'full' : l.beard.id;
  for (const part of ['head', 'body'] as const) {
    const R = part === 'head' ? HEAD : BODY, M = m[part], src = await sources(l, part, dark), pad = part === 'head' ? 4 : 2, sw = R.w - (part === 'head' ? 8 : 6), sh = R.h - (part === 'head' ? 8 : 6), H = part === 'head';
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const i = y * R.w + x, at = ((y + R.y) * A + x + R.x), q = at * 4, sx = Math.min(sw - 1, Math.max(0, x - pad)), sy = Math.min(sh - 1, Math.max(0, y - pad)), si = (sy * sw + sx) * 4; if (!M.hit[i]) { o.col[q] = tone[0] * 255; o.col[q + 1] = tone[1] * 255; o.col[q + 2] = tone[2] * 255; o.orm[q] = 255; o.orm[q + 1] = 120; o.orm[q + 2] = 0; o.hgt[at] = 0; continue; }
      const X = M.p[i * 4], Y = M.p[i * 4 + 1], Z = M.p[i * 4 + 2], arm = M.p[i * 4 + 3];
      let r = 0, g = 0, bl = 0; for (const s of src) { r += (s.px[si] / s.avg[0]) * s.w; g += (s.px[si + 1] / s.avg[1]) * s.w; bl += (s.px[si + 2] / s.avg[2]) * s.w; }
      const sc = H ? scalp(X, Y, Z) : 0; if (sc) { const k = Math.min(1, sc * 1.2); r += (1 - r) * k; g += (1 - g) * k; bl += (1 - bl) * k; } // the photo scalp has its own stubble; ours is painted
      { const w = Y > 5 && Y < 7.1 && arm < 0 && !(Z > 0.9 && Y > 6.2) ? ss(0.2, 0.7, Math.abs(Y - 6.2)) : 1; r = 1 + (r - 1) * w; g = 1 + (g - 1) * w; bl = 1 + (bl - 1) * w; } // the face and body photos meet on the neck
      const dl = lum(r, g, bl); let h = H ? (dl - 1) * (0.25 + 0.5 * l.wrinkles + 0.35 * l.body.age) * 2.2 : (dl - 1) * 0.5; if (h < -0.7) h = -0.7;
      const con = H ? (dark > 0.5 ? 0.85 : 0.94) : 0.7; if (!natural) { r = g = bl = dl; }
      r = tone[0] * (1 + (r - 1) * con); g = tone[1] * (1 + (g - 1) * con); bl = tone[2] * (1 + (bl - 1) * con);
      let ro = 0.55, sk = 1;
      if (H) {
        const ax = Math.abs(X), front = Z > 0.6 ? 1 : 0;
        if (front) {
          // Blood close to the surface: cheeks, nose, lips, lids and chin. A little always, more with the flush slider.
          const cheek = bell(Math.hypot(ax - 0.52, (Y - 6.98) * 1.15), 0.27), nose = bell(Math.hypot(X * 1.1, Y - 7.03), 0.15) * ss(1.2, 1.5, Z), lids = bell(Math.hypot((ax - 0.32) * 0.8, Y - 7.27), 0.17), bz = (0.42 + 0.75 * l.blush) * (cheek * 0.95 + nose * 0.8) + 0.3 * lids + 0.22 * bell(Math.hypot(X, Y - 6.36), 0.17) + 0.18 * (0.4 + l.blush) * bell(Y - 7.95, 0.2);
          if (natural) { const deep = 1 - pale * 0.25; r *= 1 + 0.035 * bz; g *= 1 - 0.2 * bz * deep; bl *= 1 - 0.17 * bz * deep; const sock = bell(Math.hypot((ax - 0.27) * 0.9, (Y - 7.16) * 1.5), 0.17) * 0.5; r *= 1 - 0.07 * sock; g *= 1 - 0.12 * sock; bl *= 1 - 0.05 * sock; }
          ro -= 0.13 * bell(ax, 0.26) * (Y > 6.9 ? 1 : 0.4) - 0.05 * cheek; ro += 0.1 * (noise(X * 14, Y * 14, Z * 14) - 0.5); const lipT = Y > 6.675 ? 0.082 * (1 - (ax / 0.29) ** 2) - 0.012 * bell(ax, 0.045) : 0.115 * (1 - (ax / 0.3) ** 2), lip = Z > 1.1 ? (1 - ss(0.72, 1.12, Math.abs(Y - 6.675) / Math.max(0.012, lipT))) * ss(0.29, 0.2, ax) : 0; if (lip > 0) { ro -= 0.2 * lip; if (natural) { const k = lip * (0.62 - 0.22 * male), d = 0.86 + 0.1 * pale; r += (tone[0] * d - r) * k; g += (tone[1] * (0.6 + 0.06 * pale) - g) * k; bl += (tone[2] * (0.64 + 0.04 * pale) - bl) * k; } h += 0.12 * lip * noise(X * 60, Y * 9, 2); }
          if (l.freckles) { const c = 21, cx = Math.floor(X * c), cy = Math.floor(Y * c); let f = 0; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const n1 = noise(cx + a, cy + e, 2), n2 = noise(cx + a + 40, cy + e, 7), n3 = noise(cx + a, cy + e + 80, 4); const d = Math.hypot(X * c - cx - a - n1, Y * c - cy - e - n2); f = Math.max(f, (1 - ss(0.1, 0.3, d / (0.25 + 0.9 * n3))) * ss(0.35, 0.7, n3)); } const k = f * l.freckles * (bell(Math.hypot((ax - 0.36) * 0.8, Y - 7.03), 0.34) + 0.25 * bell(Y - 7.8, 0.3)) * 0.42; r *= 1 - k * 0.42; g *= 1 - k * 0.72; bl *= 1 - k * 0.9; }
          const bw = brow(X, Y, Z, l.brows.id); if (bw) { const k = Math.min(0.9, bw * 0.86); r += (wc[0] * 0.6 + tone[0] * 0.04 - r) * k; g += (wc[1] * 0.6 + tone[1] * 0.04 - g) * k; bl += (wc[2] * 0.6 + tone[2] * 0.04 - bl) * k; h += bw * 0.07; ro += 0.12 * bw; }
          const sr = scarAt(l.scar, X, Y, Z); if (sr) { r += (Math.min(1, tone[0] * 1.12 + 0.05) - r) * sr * 0.75; g += (tone[1] * 0.98 - g) * sr * 0.7; bl += (tone[2] * 1.0 - bl) * sr * 0.7; h += 0.7 * sr; ro -= 0.12 * sr; }
        }
        if (natural && ax > 0.72 && Y > 6.7 && Y < 7.65 && Z < 0.75 && Z > 0) { const e = 0.45 * ss(0.72, 0.86, ax); r *= 1 + 0.04 * e; g *= 1 - 0.17 * e; bl *= 1 - 0.15 * e; }
        { const under = 1 - (1 - 0.3 * (l.hair.id === 'shaved' || l.hair.id === 'bald' ? 0 : scalp(X, Y + 0.13, Z) * (1 - sc))); r *= 1 - 0.55 * under; g *= 1 - 0.8 * under; bl *= 1 - 0.85 * under; }
        const bm = beardMask(X, Y, Z, stubId) * stub; if (bm) { const n = ss(0.42, 0.72, noise(X * 95, Y * 95, Z * 95)), k = bm * (0.3 + 0.75 * n) * (l.beard.id === 'none' ? 0.35 : l.beard.id === 'stubble' ? 0.55 : 0.8); r += (bc[0] * 0.6 - r) * k; g += (bc[1] * 0.6 - g) * k; bl += (bc[2] * 0.6 - bl) * k; h += bm * n * 0.12; ro += 0.12 * bm; }
        if (sc) { let k = sc * hp; const ang = Math.atan2(X, Z - 0.5); if (l.hair.id === 'bald') { k *= 1 - ss(-0.15, 0.1, Y - 7.62 - 0.2 * ss(0.4, -0.3, Z)); } if (l.hair.id === 'fade' || l.hair.id === 'undercut' || l.hair.id === 'hitop' || l.hair.id === 'crew') k *= 0.12 + 0.88 * ss(6.95, 7.75, Y); const short = hp <= 0.55, n = short ? noise(X * 120, Y * 120, Z * 120) : noise(X * 46 + ang * 6, Y * 34, Z * 46), kk = k * (hp > 0.8 ? 0.86 + 0.3 * ss(0.3, 0.7, n) : short ? 0.9 + 0.35 * ss(0.2, 0.8, n) : 0.5 + 0.75 * ss(0.3, 0.7, n)); /* close-cropped hair is even, with a fine grain */ r += (hc[0] * 0.55 - r) * Math.min(1, kk); g += (hc[1] * 0.55 - g) * Math.min(1, kk); bl += (hc[2] * 0.55 - bl) * Math.min(1, kk); h += 0.22 * k * n; ro += 0.2 * k; }
        if (l.paint.id !== 'none') { const [a, c] = paintFace(l.paint.id, X, Y, Z), wear = 0.82 + 0.3 * noise(X * 9, Y * 9, Z * 9), ka = Math.min(1, a * wear), kc = Math.min(1, c * wear); r += (p1[0] - r) * ka; g += (p1[1] - g) * ka; bl += (p1[2] - bl) * ka; r += (p2[0] - r) * kc; g += (p2[1] - g) * kc; bl += (p2[2] - bl) * kc; ro += 0.14 * Math.max(ka, kc); h += 0.1 * Math.max(ka, kc); }
        h += (noise(X * 30, Y * 30, Z * 30) - 0.5) * 0.09;
      } else { if (natural) { const kn = Math.max(bell(arm - 1, 0.16) * (Z < 0.1 ? 1 : 0), arm > 2.2 ? 0.55 : 0, arm < 0 ? bell(Y + 3.75, 0.45) * (Z > 0.3 ? 0.9 : 0.2) : 0, Y < -7.4 ? 0.6 : 0, arm < 0 && Y > 3.6 ? 0.35 * ss(5.7, 5.0, Y) : arm >= 0 && arm < 0.35 ? 0.4 : 0); r *= 1 + 0.015 * kn; g *= 1 - 0.09 * kn; bl *= 1 - 0.09 * kn; const mott = noise(X * 1.7, Y * 1.7, Z * 1.7) - 0.5; g *= 1 + 0.05 * mott; bl *= 1 + 0.06 * mott; } if (arm > 2.55) ro = 0.45; }
      for (const t of tatt) { const k = tattooAt(t.design, t.spot, t.size, X, Y, Z, arm); if (k > 0) { const c = 0.86 * k; r += (t.c[0] * 0.75 + tone[0] * 0.12 - r) * c; g += (t.c[1] * 0.75 + tone[1] * 0.1 - g) * c; bl += (t.c[2] * 0.75 + tone[2] * 0.1 - bl) * c; } }
      o.col[q] = r * 255; o.col[q + 1] = g * 255; o.col[q + 2] = bl * 255; o.orm[q] = 255 * sk; o.orm[q + 1] = ro * 255; o.orm[q + 2] = 0; o.hgt[at] = h;
    }
  }
  void pt;
}
function fill(o: Buffers, r: Rect, c: [number, number, number], ro: number, sk: number) { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const at = y * A + x, q = at * 4; o.col[q] = c[0]; o.col[q + 1] = c[1]; o.col[q + 2] = c[2]; o.orm[q] = sk * 255; o.orm[q + 1] = ro * 255; o.orm[q + 2] = 0; o.hgt[at] = 0; } }
function bakeEyes(o: Buffers, l: RiderLook) {
  const c = rgb(l.eyes), R = IRIS, old = l.body.age;
  for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) { // polar layout seen from the front: centre = pupil, edge = back of the ball
    const u = (x / (R.w - 1)) * 2 - 1, v = (y / (R.h - 1)) * 2 - 1, d = Math.min(1, Math.hypot(u, v)), a = Math.atan2(v, u), at = (y + R.y) * A + x + R.x, q = at * 4; const lid = 0.72 + 0.28 * ss(-0.5, -0.12, v) * ss(0.75, 0.35, Math.abs(u)); const deep = 1 - 0.22 * ss(0.3, 0.62, d); let r = 0.76 * lid * deep, g = 0.71 * lid * deep, b = 0.68 * lid * deep;
    const vein = ss(0.62, 0.74, noise(Math.cos(a) * 9, Math.sin(a) * 9, d * 3)) * ss(0.45, 0.9, d); r -= 0.05 * vein; g -= 0.2 * vein; b -= 0.2 * vein; r *= 1 - 0.1 * old; b *= 1 - 0.18 * old; const E = 0.352, k = 1 - ss(E - 0.022, E + 0.018, d);
    if (k > 0) { const t = d / E, f = noise(Math.cos(a) * 22, Math.sin(a) * 22, t * 1.6), f2 = noise(Math.cos(a) * 60, Math.sin(a) * 60, t * 3), ring = 1 - 0.82 * ss(0.78, 1, t), col = 0.62 + 0.75 * f * 0.9 + 0.35 * f2; const lum2 = lum(c[0], c[1], c[2]), sat = 1.3, dk = 0.86; let ir = Math.max(0, lum2 + (c[0] - lum2) * sat) * col * dk, ig = Math.max(0, lum2 + (c[1] - lum2) * sat) * col * dk, ib = Math.max(0, lum2 + (c[2] - lum2) * sat) * col * dk; const in1 = bell(t - 0.44, 0.13) * 0.4 * (0.6 + f); ir += in1 * 0.42; ig += in1 * 0.27; ib += in1 * 0.08; ir *= ring; ig *= ring; ib *= ring; const pu = ss(0.33, 0.39, t + (f2 - 0.5) * 0.03); ir *= pu; ig *= pu; ib *= pu; r += (ir - r) * k; g += (ig - g) * k; b += (ib - b) * k; }
    o.col[q] = r * 255; o.col[q + 1] = g * 255; o.col[q + 2] = b * 255; o.orm[q] = 0; o.orm[q + 1] = 12; o.orm[q + 2] = 0; o.hgt[at] = 0;
  }
}
/** Draws a ready-made picture (tuxedo, teeth...) into an area. */
async function stamp(o: Buffers, name: string, r: Rect, ro: number, tint?: (px: Uint8ClampedArray, i: number, out: [number, number, number]) => void) {
  const im = await loadPixels(name), c: [number, number, number] = [0, 0, 0];
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const s = (Math.min(im.height - 1, Math.floor((y / r.h) * im.height)) * im.width + Math.min(im.width - 1, Math.floor((x / r.w) * im.width))) * 4, at = (y + r.y) * A + x + r.x, q = at * 4; c[0] = im.data[s]; c[1] = im.data[s + 1]; c[2] = im.data[s + 2]; const L = lum(c[0], c[1], c[2]) / 255; tint?.(im.data, s, c); o.col[q] = c[0]; o.col[q + 1] = c[1]; o.col[q + 2] = c[2]; o.orm[q] = 0; o.orm[q + 1] = ro * 255; o.orm[q + 2] = 0; o.hgt[at] = (L - 0.5) * 1.2; }
}
export interface Stamp { /** drawn by code instead of a picture: x, y in 0..1 */ draw?: (x: number, y: number, o: Tex) => void; tex: string; rect: Rect; rough: number; tint?: (px: Uint8ClampedArray, i: number, out: [number, number, number]) => void }
function bakeShell(b: Base, s: Shell, o: Buffers, done: Uint8Array) {
  if (s.flat) { fill(o, PLAIN, s.flat.map((x) => x * 255) as [number, number, number], 0.85, 0.23); for (let y = PLAIN.y; y < PLAIN.y + PLAIN.h; y++) for (let x = PLAIN.x; x < PLAIN.x + PLAIN.w; x++) { const q = (y * A + x) * 4; o.nrm[q] = o.nrm[q + 1] = 128; o.nrm[q + 2] = 255; } return; }
  const M = restMaps(b).body, L = s.layer ?? 0, pt: Pt = { x: 0, y: 0, z: 0, arm: -1, ax: 0, f: 0 }, t: Tex = { r: 0, g: 0, b: 0, h: 0, ro: 0.6, me: 0 }, W = L ? LAYER2.w : M.w, H = L ? LAYER2.h : M.h, R = L ? LAYER2 : CLOTH;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const mx = L ? Math.floor(((x + 0.5) / W) * L2SRC.w + L2SRC.x) : x, my = L ? Math.floor(((y + 0.5) / H) * L2SRC.h + L2SRC.y) : y, i = my * M.w + mx; if (!M.hit[i]) continue;
    pt.x = M.p[i * 4]; pt.y = M.p[i * 4 + 1]; pt.z = M.p[i * 4 + 2]; pt.arm = M.p[i * 4 + 3]; if (L) { const ux = ((x + 0.5) / W) * L2SRC.w + L2SRC.x - 0.5, uy = ((y + 0.5) / H) * L2SRC.h + L2SRC.y - 0.5, X0 = Math.floor(ux), Y0 = Math.floor(uy), fx = ux - X0, fy = uy - Y0, j = Y0 * M.w + X0; if (M.hit[j] && M.hit[j + 1] && M.hit[j + M.w] && M.hit[j + M.w + 1]) { const g = (k: number) => (M.p[j * 4 + k] * (1 - fx) + M.p[j * 4 + 4 + k] * fx) * (1 - fy) + (M.p[(j + M.w) * 4 + k] * (1 - fx) + M.p[(j + M.w) * 4 + 4 + k] * fx) * fy; pt.x = g(0); pt.y = g(1); pt.z = g(2); pt.arm = g(3); } } pt.ax = Math.abs(pt.x); pt.f = s.field(pt.x, pt.y, pt.z, pt.arm); if (pt.f < -0.25) continue; const own = (y + R.y) * A + x + R.x; if (pt.f < -0.035 && done[own]) continue; /* another garment shows right up to this hem */ if (pt.f > 0) done[own] = 1; else pt.f = 0;
    t.me = 0; t.h = 0; s.paint(pt, t); if (pt.f < 0.2) { const q = (pt.f - 0.07) / 0.075; if (Math.abs(q) < 1) t.h += 1.1 * Math.sqrt(1 - q * q); const g = 1 - 0.32 * (1 - ss(0, 0.025, Math.abs(pt.f - 0.155))); t.r *= g; t.g *= g; t.b *= g; } // a rolled hem on every edge
    const at = (y + R.y) * A + x + R.x, q = at * 4; o.col[q] = t.r * 255; o.col[q + 1] = t.g * 255; o.col[q + 2] = t.b * 255; o.orm[q] = s.weave ? 60 : 0; o.orm[q + 1] = t.ro * 255; o.orm[q + 2] = t.me * 255; o.hgt[at] = t.h;
  }
}
/** Takes the stair-steps off painted lines: a small tent blur that never reaches past the edge of an island. */
function soften(b: Base, o: Buffers, L: 0 | 1) {
  const M = restMaps(b).body, R = L ? LAYER2 : CLOTH, W = R.w, H = R.h, hit = (x: number, y: number) => M.hit[L ? Math.floor(((y + 0.5) / H) * L2SRC.h + L2SRC.y) * M.w + Math.floor(((x + 0.5) / W) * L2SRC.w + L2SRC.x) : y * M.w + x]; let prev = new Float32Array(W * 4), cur = new Float32Array(W * 4), next = new Float32Array(W * 4);
  const load = (y: number, d: Float32Array) => { for (let x = 0; x < W; x++) { const at = (y + R.y) * A + x + R.x; d[x * 4] = o.col[at * 4]; d[x * 4 + 1] = o.col[at * 4 + 1]; d[x * 4 + 2] = o.col[at * 4 + 2]; d[x * 4 + 3] = hit(x, y) ? 1 : 0; } }; load(0, cur); load(1, next); prev.fill(0);
  for (let y = 0; y < H; y++) { for (let x = 1; x < W - 1; x++) { if (!cur[x * 4 + 3]) continue; let r = 0, g = 0, bl = 0, w = 0; for (const [row, k] of [[prev, 1], [cur, 2], [next, 1]] as [Float32Array, number][]) for (let i = -1; i < 2; i++) { const q = (x + i) * 4, c = k * (i ? 1 : 2) * row[q + 3]; r += row[q] * c; g += row[q + 1] * c; bl += row[q + 2] * c; w += c; } const at = ((y + R.y) * A + x + R.x) * 4; o.col[at] = r / w; o.col[at + 1] = g / w; o.col[at + 2] = bl / w; } const t = prev; prev = cur; cur = next; next = t; if (y + 2 < H) load(y + 2, next); else next.fill(0); }
}
/** Height (mm) -> tangent-space normal, per area because texel size differs. */
function normals(o: Buffers, R: Rect, mm: number, k = 1) {
  const { hgt: h, nrm: n } = o, s = k / (2 * mm);
  for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) { const i = y * A + x, x0 = x > R.x ? i - 1 : i, x1 = x < R.x + R.w - 1 ? i + 1 : i, y0 = y > R.y ? i - A : i, y1 = y < R.y + R.h - 1 ? i + A : i; let dx = (h[x0] - h[x1]) * s, dy = (h[y0] - h[y1]) * s; const l = 1 / Math.hypot(dx, dy, 1); dx *= l; dy *= l; const q = i * 4; n[q] = dx * 127 + 128; n[q + 1] = dy * 127 + 128; n[q + 2] = l * 127 + 128; n[q + 3] = 255; }
}
/** Everything the skin picture depends on. */
export const paintKey = (l: RiderLook) => JSON.stringify([l.skin, l.eyes, l.freckles, l.wrinkles, l.blush, l.scar, l.body.gender, l.body.age, l.hair.id, l.hair.color, l.beard, l.brows, l.paint, l.tattoos]);
let lastSkin = '';
/** Skin, eyes and painted clothes. The slow part; the result stays in the shared buffers. */
export async function paint(b: Base, l: RiderLook, shells: Shell[]): Promise<Buffers> {
  const o = buffers(), sk = paintKey(l), same = sk === lastSkin; lastSkin = ''; for (let i = 3; i < o.col.length; i += 4) o.col[i] = o.orm[i] = 255;
  if (!same) { await bakeSkin(b, l, o); fill(o, { x: 1400, y: 0, w: 648, h: 264 }, [112, 42, 40], 0.35, 1); } fill(o, CLOTH, [40, 40, 44], 0.7, 0); fill(o, LAYER2, [40, 40, 44], 0.7, 0); if (!same) { bakeEyes(o, l); await stamp(o, 'teeth', TEETH, 0.22, (_px, _i, c) => { for (let k = 0; k < 3; k++) c[k] = c[k] * 0.45 + [236, 229, 216][k] * 0.55; }); }
  const done = new Uint8Array(A * A); for (const s of shells) bakeShell(b, s, o, done); if (shells.some((s) => !s.layer)) soften(b, o, 0); if (shells.some((s) => s.layer)) soften(b, o, 1);
  if (!same) { normals(o, HEAD, 0.42); normals(o, BODY, 1.35); normals(o, { x: 1400, y: 0, w: 648, h: 268 }, 1, 0.3); } normals(o, CLOTH, 1.35); normals(o, LAYER2, 1.4); lastSkin = sk; return o;
}
/** Lets keys, clicks and a frame through between heavy steps. */
export const breathe = () => new Promise<void>((f) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); f(); }; c.port2.postMessage(0); });
/** Ready-made pictures on top (suits, shoes), on whichever thread holds the buffers. */
export async function stampAll(o: Buffers, stamps: Stamp[]) { const t: Tex = { r: 0, g: 0, b: 0, h: 0, ro: 0.6, me: 0 }; let from = performance.now();
  for (const s of stamps) { if (s.draw) { const r = s.rect; for (let y = 0; y < r.h; y++) { if (performance.now() - from > 9) { await breathe(); from = performance.now(); } for (let x = 0; x < r.w; x++) { let R = 0, G2 = 0, B = 0, H = 0; for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { s.draw((x + dx) / r.w, (y + dy) / r.h, t); R += t.r; G2 += t.g; B += t.b; H += t.h; } const at = (y + r.y) * A + x + r.x, q = at * 4; o.col[q] = R * 63.75; o.col[q + 1] = G2 * 63.75; o.col[q + 2] = B * 63.75; o.orm[q] = 0; o.orm[q + 1] = t.ro * 255; o.orm[q + 2] = t.me * 255; o.hgt[at] = H / 4; } } normals(o, r, 2); continue; } await stamp(o, s.tex, s.rect, s.rough, s.tint); normals(o, s.rect, 1.35); } }
