// The 18 rides. loadRide(id, {graphic, color}) gives a ready group: origin at the deck centre bottom, forward = -z.
// Named nodes: shark `tail`, `jaw`; piano `key0`..`key23` (press = rotation.x, up to 0.06); trolley `wheel0`..`wheel3`; jetfoil `prop`.
import * as THREE from 'three/webgpu';
import { attribute, float, positionLocal, uniformArray, vec3 } from 'three/tsl';
import type { RideId } from '../data/gear.ts';
import { MORE_GRAPHICS, type BoardGraphic, type Pen } from './graphics.ts';
import { assemble, loadKit, materialSet, type Surface, type Wrap } from './hard.ts';

type C = CanvasRenderingContext2D;
export type { BoardGraphic } from './graphics.ts';
const poly = (c: C, pts: number[], fill: string) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
const grad = (c: C, x0: number, y0: number, x1: number, y1: number, ...s: string[]) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
const bg = (p: Pen, f: string | CanvasGradient) => { p.c.fillStyle = f; p.c.fillRect(0, 0, 1000, p.h); };
/** Canvas is 1000 wide (tail to nose) and p.h high. The shop refers to places in this list, so new ones go at the end; the first is never sold under its own place (0 = as delivered). */
export const BOARD_GRAPHICS: BoardGraphic[] = [
  { id: 'ember', name: 'Ember', color: '#ff5a1f', draw(p) {
    const { c, h } = p; bg(p, '#14151a'); for (let l = 0; l < 4; l++) { c.fillStyle = [p.dark, p.a, '#ffb02e', '#fff3c4'][l]; c.beginPath(); c.moveTo(0, 0); const r = 640 - l * 150; for (let i = 0; i <= 9; i++) { const y = (i / 9) * h, tip = r * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.3 + l))); c.bezierCurveTo(tip * 0.4, y - h * 0.05, tip * 0.6, y + h * 0.03, tip, y - h * 0.02); c.bezierCurveTo(tip * 0.7, y + h * 0.05, tip * 0.45, y + h * 0.02, tip * 0.36, y + h * 0.055); } c.lineTo(0, h); c.fill(); } p.word('EMBER', 790, h / 2, h * 0.3, p.top ? '#f4f0e8' : p.a);
  } },
  { id: 'tidal', name: 'Tidal', color: '#1f8fb8', draw(p) {
    const { c, h } = p; bg(p, '#f0e8d4'); for (let r = 0; r < 11; r++) for (let i = -1; i < 30; i++) { const s = h * 0.17, x = i * s * 2 + (r % 2) * s - s, y = h - (10 - r) * s * 0.62 + s; for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#f0e8d4' : k ? p.a : p.dark; c.beginPath(); c.arc(x, y, s * (1 - k * 0.24), 0, 7); c.fill(); } } c.fillStyle = '#e2452e'; c.beginPath(); c.arc(720, h * 0.42, h * 0.3, 0, 7); c.fill(); if (!p.top) { c.fillStyle = p.dark; c.beginPath(); c.roundRect(110, h * 0.24, 380, h * 0.52, h * 0.1); c.fill(); p.word('TIDAL', 300, h * 0.52, h * 0.4, '#f0e8d4'); }
  } },
  { id: 'camo', name: 'Marsh Camo', color: '#6f8f4a', draw(p) {
    const { c, h } = p; bg(p, p.a); for (const k of [p.dark, '#22261c', p.light]) for (let i = 0; i < 26; i++) { c.fillStyle = k; c.beginPath(); const x = p.rnd() * 1000, y = p.rnd() * h, r = 30 + p.rnd() * 50; for (let a = 0; a < 9; a++) { const q = (a / 9) * 6.28, m = r * (0.5 + p.rnd() * 0.8); c.lineTo(x + Math.cos(q) * m * 1.7, y + Math.sin(q) * m * 0.7); } c.fill(); } p.word('MUDLARK', 500, h / 2, h * 0.3, '#ff6a1a', 'italic 900');
  } },
  { id: 'arcade', name: 'Arcade 84', color: '#ff2fa0', draw(p) {
    const { c, h } = p; bg(p, grad(c, 0, 0, 1000, 0, '#120636', '#3b0f6e', '#120636')); c.strokeStyle = p.a; c.lineWidth = 3; for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(500, h / 2); c.lineTo(-300 + i * 64, i % 2 ? h * 1.3 : -h * 0.3); c.stroke(); } for (let i = 0; i < 9; i++) { c.strokeRect(500 - 14 * 1.6 ** i, h / 2 - 5 * 1.6 ** i, 28 * 1.6 ** i, 10 * 1.6 ** i); } c.fillStyle = grad(c, 0, h * 0.1, 0, h * 0.9, '#ffe14a', p.a); c.beginPath(); c.arc(500, h / 2, h * 0.36, 0, 7); c.fill(); c.fillStyle = '#2a0b52'; for (let i = 0; i < 5; i++) c.fillRect(300, h * (0.52 + i * 0.075), 400, 3 + i * 2.6);
  } },
  { id: 'topo', name: 'Contour', color: '#2fb59a', draw(p) {
    const { c, h } = p; bg(p, p.top ? '#f5f3ea' : p.a); c.strokeStyle = p.top ? p.a : '#f5f3ea'; for (let k = 0; k < 4; k++) { const cx = 120 + k * 260, cy = h * (k % 2 ? 0.25 : 0.75); for (let r = 1; r < 13; r++) { c.lineWidth = r % 4 ? 2 : 4.5; c.beginPath(); for (let a = 0; a <= 60; a++) { const q = (a / 60) * 6.283, m = r * 15 * (1 + 0.22 * Math.sin(q * 3 + k + r * 0.12) + 0.1 * Math.sin(q * 5 - k)); c.lineTo(cx + Math.cos(q) * m * 1.25, cy + Math.sin(q) * m); } c.stroke(); } }
  } },
  { id: 'racer', name: 'Number 7', color: '#d8202a', draw(p) {
    const { c, h } = p; bg(p, '#f6f5f0'); poly(c, [0, h * 0.34, 1000, h * 0.2, 1000, h * 0.34, 0, h * 0.5], p.a); poly(c, [0, h * 0.55, 1000, h * 0.38, 1000, h * 0.43, 0, h * 0.62], '#16181c'); poly(c, [0, 0, 260, 0, 160, h, 0, h], p.a); for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) poly(c, [860 + i * 12, (j * h) / 8, 872 + i * 12, (j * h) / 8, 872 + i * 12, ((j + 1) * h) / 8, 860 + i * 12, ((j + 1) * h) / 8], '#16181c'); c.fillStyle = '#16181c'; c.beginPath(); c.arc(560, h / 2, h * 0.33, 0, 7); c.fill(); p.word('7', 560, h * 0.52, h * 0.5, '#ffffff', 'italic 900');
  } },
  { id: 'koi', name: 'Koi Pond', color: '#e8542a', draw(p) {
    const { c, h } = p; bg(p, '#0f3a44'); c.strokeStyle = 'rgba(160,220,220,.25)'; c.lineWidth = 2; for (let i = 0; i < 7; i++) for (let r = 1; r < 5; r++) { c.beginPath(); c.arc(80 + i * 150, h * ((i * 0.37) % 1), r * 17, 0, 7); c.stroke(); }
    const fish = (x: number, y: number, s: number, rot: number, a: string, b: string) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.fillStyle = a; c.beginPath(); c.moveTo(100, 0); c.bezierCurveTo(70, -42, -20, -40, -90, -4); c.bezierCurveTo(-130, -44, -160, -40, -170, -34); c.bezierCurveTo(-140, -10, -140, 12, -165, 40); c.bezierCurveTo(-130, 30, -110, 14, -90, 6); c.bezierCurveTo(-20, 40, 70, 40, 100, 0); c.fill(); poly(c, [30, -30, 0, -66, -24, -58, -8, -30], a); poly(c, [30, 30, 0, 66, -24, 58, -8, 30], a); c.fillStyle = b; for (const q of [[40, -8, 26], [-14, 8, 24], [-60, -2, 15]]) { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[2] * 0.7, 0.4, 0, 7); c.fill(); } c.fillStyle = '#101418'; for (const e of [-14, 14]) { c.beginPath(); c.arc(78, e, 4.5, 0, 7); c.fill(); } c.restore(); };
    fish(300, h * 0.42, h / 240, 0.25, '#f7f1e6', p.a); fish(690, h * 0.6, h / 260, Math.PI + 0.3, p.a, '#f7f1e6'); 
  } },
  { id: 'bolt', name: 'Voltage', color: '#ffd21f', draw(p) {
    const { c, h } = p; bg(p, p.a); for (let i = 0; i < 40; i++) for (let j = 0; j < 12; j++) { c.fillStyle = p.dark; c.beginPath(); c.arc(i * 26 + (j % 2) * 13, (j * h) / 11, 9 * Math.max(0, 1 - i / 26), 0, 7); c.fill(); } const z = [120, h * 0.62, 480, h * 0.08, 450, h * 0.4, 700, h * 0.3, 640, h * 0.5, 940, h * 0.38, 500, h * 0.95, 540, h * 0.64, 330, h * 0.72, 380, h * 0.52]; c.lineJoin = 'round'; c.lineWidth = 26; c.strokeStyle = '#15161a'; c.beginPath(); for (let i = 0; i < z.length; i += 2) c.lineTo(z[i], z[i + 1]); c.closePath(); c.stroke(); poly(c, z, '#ffffff');
  } },
  { id: 'flannel', name: 'Lumberjack', color: '#b3202c', draw(p) {
    const { c, h } = p; bg(p, p.a); const s = h / 4; for (let i = 0; i * s < 1000; i++) { c.fillStyle = 'rgba(12,12,16,.55)'; if (i % 2) c.fillRect(i * s, 0, s, h); c.fillStyle = 'rgba(255,240,210,.35)'; c.fillRect(i * s + s * 0.47, 0, 4, h); } for (let j = 0; j < 4; j++) { c.fillStyle = 'rgba(12,12,16,.55)'; if (j % 2) c.fillRect(0, j * s, 1000, s); c.fillStyle = 'rgba(255,240,210,.35)'; c.fillRect(0, j * s + s * 0.47, 1000, 4); }
  } },
  { id: 'prism', name: 'Prism', color: '#5a6cff', draw(p) {
    const { c, h } = p, n = 14, m = 5, P: number[][] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i / n) * 1000 + (i % n ? (p.rnd() - 0.5) * 60 : 0), (j / m) * h + (j % m ? (p.rnd() - 0.5) * h * 0.16 : 0)]); const base = new THREE.Color(p.a), k = new THREE.Color(), hs = { h: 0, s: 0, l: 0 }; base.getHSL(hs);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j * (n + 1) + i], b = P[j * (n + 1) + i + 1], d = P[(j + 1) * (n + 1) + i], e = P[(j + 1) * (n + 1) + i + 1]; for (const t of [[a, b, d], [b, e, d]]) { k.setHSL((hs.h + (i / n) * 0.35 + 1) % 1, 0.75, 0.22 + p.rnd() * 0.45); poly(c, t.flat(), '#' + k.getHexString()); } }
  } },
  { id: 'lake', name: 'Lake Club', color: '#1d3f5e', draw(p) {
    const { c, h } = p; bg(p, '#d9a868'); c.globalAlpha = 0.3; c.strokeStyle = '#7a4a1e'; for (let i = 0; i < 44; i++) { c.lineWidth = 1 + p.rnd() * 2.5; const y = p.rnd() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(300, y + p.rnd() * 30 - 15, 700, y + p.rnd() * 30 - 15, 1000, y + p.rnd() * 20 - 10); c.stroke(); } c.globalAlpha = 1; for (const x of [90, 120, 850, 880]) { c.fillStyle = x % 100 > 40 && x < 200 ? '#f4efe2' : p.a; c.fillRect(x, 0, 20, h); } c.fillStyle = p.a; c.beginPath(); c.ellipse(500, h / 2, 210, h * 0.36, 0, 0, 7); c.fill(); c.strokeStyle = '#f4efe2'; c.lineWidth = 4; c.beginPath(); c.ellipse(500, h / 2, 198, h * 0.32, 0, 0, 7); c.stroke(); p.word('PINE LAKE', 500, h * 0.45, h * 0.17, '#f4efe2', '700'); p.word('SKI & SUPPER CLUB', 500, h * 0.62, h * 0.085, '#f4efe2', '600');
  } },
  { id: 'fade', name: 'Sundown', color: '#ff7a3c', draw(p) {
    const { c, h } = p; bg(p, grad(c, 0, 0, 1000, 0, '#2a1a4a', '#8a2f6b', p.a, '#ffd9a0')); c.fillStyle = '#1c1230'; for (let k = 0; k < 3; k++) { c.globalAlpha = 0.35 + k * 0.3; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= 1000; x += 12) c.lineTo(x, h * (0.5 + k * 0.16) + Math.sin(x * 0.011 + k * 2) * h * 0.09 + Math.sin(x * 0.031 + k) * h * 0.05); c.lineTo(1000, h); c.fill(); } c.globalAlpha = 1; c.fillStyle = '#fff2d6'; c.beginPath(); c.arc(760, h * 0.34, h * 0.13, 0, 7); c.fill();
  } },
  ...MORE_GRAPHICS,
];
/** The same drawing in another colour: prizes that are found or ridden for. */
const again = (id: string, name: string, like: string, color: string): BoardGraphic => ({ ...BOARD_GRAPHICS.find((g) => g.id === like)!, id, name, color });
BOARD_GRAPHICS.push(BOARD_GRAPHICS[0]); // Ember, sold from the last place
/** Old paintings on a sandstone wall: animals, hands and a sun, drawn with a thumb. */
const cave = (p: Pen) => {
  const { c, h } = p, red = '#5e160b', dot = (x: number, y: number, r: number, k = red) => { c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }; bg(p, p.a);
  for (let i = 0; i < 34; i++) { c.fillStyle = ['rgba(150,72,34,.32)', 'rgba(238,186,128,.34)', 'rgba(96,40,20,.2)'][i % 3]; c.beginPath(); c.ellipse(p.rnd() * 1000, p.rnd() * h, 60 + p.rnd() * 130, h * (0.05 + p.rnd() * 0.13), 0, 0, 7); c.fill(); }
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = red; const s = h / 300, line = (w: number, ...q: number[]) => { c.lineWidth = w * s; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.stroke(); };
  const deer = (x: number, y: number) => { const a = (dx: number, dy: number) => [x + dx * s, y + dy * s]; line(34, ...a(-52, 0), ...a(40, -6)); line(18, ...a(40, -8), ...a(72, -52), ...a(98, -46)); for (const d of [-56, -38, 28, 44]) line(10, ...a(d, 8), ...a(d - 6, 74)); line(7, ...a(74, -58), ...a(60, -104), ...a(38, -118)); line(7, ...a(80, -58), ...a(92, -108), ...a(116, -118)); line(6, ...a(64, -88), ...a(42, -92)); line(6, ...a(88, -88), ...a(110, -92)); };
  const hand = (x: number, y: number) => { dot(x, y, 30 * s); for (let i = 0; i < 5; i++) { const q = -2.5 + i * 0.47; line(13, x + Math.cos(q) * 26 * s, y + Math.sin(q) * 26 * s, x + Math.cos(q) * 62 * s, y + Math.sin(q) * 62 * s); } };
  for (let x = 130, i = 0; x < 960; x += 235 * Math.max(0.6, s), i++) { if (i % 3 === 1) hand(x, h * 0.6); else if (i % 3 === 0) deer(x, h * 0.56); else { dot(x, h * 0.42, 26 * s); for (let k = 0; k < 9; k++) { const q = k * 0.698; line(8, x + Math.cos(q) * 40 * s, h * 0.42 + Math.sin(q) * 40 * s, x + Math.cos(q) * 64 * s, h * 0.42 + Math.sin(q) * 64 * s); } } for (let k = 0; k < 5; k++) dot(x + (100 + k * 9) * s, h * (0.88 - k * 0.012), 5 * s); }
};
/** Deep blue ice: broken sheets, bubbles and white cracks. */
const ice = (p: Pen) => {
  const { c, h } = p, k = ['#0b3a6e', '#125a96', '#1f86c4', '#3fb0de', '#0a2c58']; bg(p, '#0d4680');
  for (let i = 0; i < 70; i++) { const x = p.rnd() * 1000, y = p.rnd() * h, r = h * (0.12 + p.rnd() * 0.24), q: number[] = []; for (let a = 0; a < 5; a++) q.push(x + Math.cos(a * 1.257 + i) * r * (0.6 + p.rnd() * 0.9), y + Math.sin(a * 1.257 + i) * r * (0.4 + p.rnd() * 0.5)); c.globalAlpha = 0.7; poly(c, q, k[i % 5]); } c.globalAlpha = 1;
  for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(190,235,255,.55)'; c.beginPath(); c.arc(p.rnd() * 1000, p.rnd() * h, h * (0.004 + p.rnd() * 0.013), 0, 7); c.fill(); }
  c.lineJoin = 'round'; for (let i = 0; i < 9; i++) { let x = p.rnd() * 1000, y = i % 2 ? 0 : h; const d = i % 2 ? 1 : -1; c.strokeStyle = '#eafaff'; c.lineWidth = h * (0.008 + p.rnd() * 0.012); c.beginPath(); c.moveTo(x, y); for (let n = 0; n < 7; n++) { x += (p.rnd() - 0.4) * h * 0.4; y += d * h * 0.16; c.lineTo(x, y); } c.stroke(); }
};
/** Cut sunstone: dark amber and red facets round a bright core, with gold seams. */
const sunstone = (p: Pen) => {
  const { c, h } = p, k = ['#4a0a12', '#7a1010', '#b02608', '#d4500a', '#e88a10'], n = 13, m = 4, P: number[][] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(i / n) * 1000 + (i % n ? (p.rnd() - 0.5) * 58 : 0), (j / m) * h + (j % m ? (p.rnd() - 0.5) * h * 0.16 : 0)]);
  c.lineJoin = 'round'; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, a = P[o], b = P[o + 1], d = P[o + n + 1], e = P[o + n + 2]; for (const t of [[a, b, d], [b, e, d]]) { const q = 1 - Math.abs((t[0][0] + t[1][0] + t[2][0]) / 3 - 500) / 500; poly(c, t.flat(), k[Math.max(0, Math.min(4, Math.round(q * 4.2 - 0.6 + (p.rnd() - 0.5) * 2)))]); c.strokeStyle = '#ffc545'; c.lineWidth = h * 0.007; c.stroke(); } }
};
BOARD_GRAPHICS.push({ ...again('ochre', 'Red Ochre', 'camo', '#c9824a'), draw: cave }, { ...again('oldice', 'Old Ice', 'prism', '#1f7fc0'), draw: ice }, again('goldkoi', 'Golden Carp', 'koi', '#ffb81f'), { ...again('sunstone', 'Sunstone', 'prism', '#c23a0a'), draw: sunstone });
const DEFAULT: Partial<Record<RideId, string>> = { slalom: 'racer', trickskis: 'flannel', kneeboard: 'fade', beginnerboard: 'tidal', wakeskate: 'lake', proboard: 'ember', hydrofoil: 'topo', racefoil: 'bolt', jetfoil: 'camo', hoverboard: 'arcade' };
/** length / width of the printed deck */
const ASPECT: Partial<Record<RideId, number>> = { slalom: 10, trickskis: 4.5, kneeboard: 2.3, beginnerboard: 3.2, wakeskate: 2.6, proboard: 3.3, hydrofoil: 2.7, racefoil: 3, jetfoil: 2.8, hoverboard: 3.1 };
/** Rides without a printed deck wear the picture on their painted parts, and the wakeskate on its grip: [picture length / width, surfaces, only parts in this colour]. */
const WRAPS: Partial<Record<RideId, [number, Surface[], number?]>> = { woodskis: [7, ['wood']], wakeskate: [2.6, ['poly'], -1], barefoot: [2.2, ['poly']], couch: [2.1, ['fabric'], -1], shark: [4, ['gel']], piano: [1.7, ['gel'], -1], bathtub: [2.2, ['gel'], -2], trolley: [2.2, ['gel'], -1], saucer: [1.6, ['gel']] };
const prints = new Map<string, { t: THREE.CanvasTexture; used: number }>();
/** Keeps the last few unused pictures: looking through the whole shop must not fill the graphics memory. */
function letGo(t?: THREE.Texture) { for (const v of prints.values()) if (v.t === t) v.used--; const idle = [...prints].filter(([, v]) => v.used <= 0); for (const [k, v] of idle.slice(0, Math.max(0, idle.length - 6))) { v.t.dispose(); prints.delete(k); } }
const chips = new Map<number, string>();
/** A small picture of a design for the list in the shop. */
export function graphicChip(i: number): string {
  const g = BOARD_GRAPHICS[i]; if (!g) return ''; const old = chips.get(i); if (old) return old; const t = graphicTexture(g.id), cv = document.createElement('canvas'); cv.width = cv.height = 64; cv.getContext('2d')!.drawImage(t.image as HTMLCanvasElement, 300, 0, 320, 320, 0, 0, 64, 64); letGo(t); const u = `url(${cv.toDataURL()})`; chips.set(i, u); return u;
}
/** Printed top (upper half) and base (lower half). Cached per design, colour and shape. */
export function graphicTexture(id: string, color?: string, aspect = 3.3): THREE.CanvasTexture {
  const g = BOARD_GRAPHICS.find((x) => x.id === id) ?? BOARD_GRAPHICS[0], a = color ?? g.color, key = `${g.id}|${a}|${aspect}`, old = prints.get(key); if (old) { old.used++; prints.delete(key); prints.set(key, old); return old.t; }
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const c = cv.getContext('2d')!, h = 1000 / aspect, k = new THREE.Color(a), mixc = (o: number, m: number) => '#' + k.clone().lerp(new THREE.Color(o), m).getHexString();
  for (const top of [true, false]) {
    let s = 77 + g.id.length * 13 + (top ? 0 : 5); const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    c.save(); c.beginPath(); c.rect(0, top ? 0 : 320, 1024, 320); c.clip(); c.translate(0, top ? 0 : 320); c.scale(1.024, 320 / h);
    g.draw({ c, h, a, dark: mixc(0x05060a, 0.55), light: mixc(0xffffff, 0.45), rnd, top, word: (w, x, y, size, fill, style = '900') => { c.save(); c.translate(x, y); c.font = `${style} ${size}px "Helvetica Neue", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fill; c.fillText(w, 0, 0); c.restore(); } }); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; prints.set(key, { t, used: 1 }); return t;
}

export interface RideOptions { /** id from BOARD_GRAPHICS */ graphic?: string; color?: THREE.ColorRepresentation; /** without boots: the rider brings fitted ones (rider/boots.ts) */ bare?: boolean }
const WEAR: Partial<Record<RideId, number>> = { woodskis: 0.75, trolley: 0.45, shark: 0.3, bathtub: 0.12, couch: 0.2, piano: 0.28, barefoot: 0.6 };
const TINT: Partial<Record<RideId, number>> = { couch: 0xa8402c, shark: 0x5b7f92, bathtub: 0xb01f3c, trolley: 0xe0342a, saucer: 0x9aa7b4, piano: 0x7a1424 };
/** A fresh group each call. Geometry comes from one cached file; call userData.dispose() when done. */
export async function loadRide(id: RideId, o: RideOptions = {}): Promise<THREE.Group> {
  const src = await loadKit(`rides/${id}`), col = o.color === undefined ? undefined : new THREE.Color(o.color);
  const w = o.graphic ? WRAPS[id] : undefined, print = ASPECT[id] ? o.graphic ?? DEFAULT[id] ?? 'ember' : w && o.graphic, aspect = ASPECT[id] ?? w?.[0], art = print && aspect ? graphicTexture(print, col ? '#' + col.getHexString() : undefined, aspect) : undefined;
  const mats = materialSet({ tint: col ?? new THREE.Color(TINT[id] ?? 0xff5a1f), wear: WEAR[id] ?? 0.06, graphic: art, aspect, fx: BOARD_GRAPHICS.find((g) => g.id === print)?.fx, wrap: w && art ? wrapFor(src, w) : undefined });
  const a = assemble(src, mats, o.bare ? (n) => !n.startsWith('boot') : undefined), keys = id === 'piano' ? pianoKeys(a.group) : null;
  a.group.name = `ride-${id}`; Object.assign(a.group.userData, { rideId: id, /** flip-flops for the garage: hide them on the water */ displayOnly: id === 'barefoot', dispose() { keys?.(); a.dispose(); mats.dispose(); letGo(art); } }); return a.group;
}
/** Measures the parts that take the picture. */
function wrapFor(src: THREE.Group, [, on, only]: [number, Surface[], number?]): Wrap {
  const box = new THREE.Box3(), v = new THREE.Vector3(), of: Record<string, string[]> = { gel: ['gel', 'tint'], poly: ['plast', 'rubber'] }, names = on.flatMap((s) => of[s] ?? [s]), seen = new Map<string, number>();
  src.updateMatrixWorld(true); src.traverse((o) => { const m = o as THREE.Mesh, k = (m.material as THREE.Material | undefined)?.name ?? ''; if (!m.isMesh || !names.includes(k) || (only === undefined && on[0] === 'gel' && k === 'gel') || /__\d/.test((o.parent?.name ?? '') + o.name) || o.name.startsWith('boot')) return; const P = m.geometry.attributes.position, C = m.geometry.attributes.color, ix = m.geometry.index!; for (let i = 0; i < P.count; i++) box.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld)); if (only !== undefined && k !== 'tint') for (let i = 0; i < ix.count; i += 3) { const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], ar = new THREE.Vector3().fromBufferAttribute(P, b).sub(v.fromBufferAttribute(P, a)).cross(new THREE.Vector3().fromBufferAttribute(P, c).sub(v)).length(), mx = k === 'fabric' ? Math.max(C.getX(a), C.getY(a), C.getZ(a), 0.01) : 1 /* cloth is soaked and bleached in places: its hue counts, not how dark it is */, key = [C.getX(a), C.getY(a), C.getZ(a)].map((x) => (x / mx).toFixed(k === 'fabric' ? 1 : 2)).join(); seen.set(key, (seen.get(key) ?? 0) + ar); } });
  const main = [...seen].sort((a, b) => b[1] - a[1])[0]?.[0].split(',').map(Number); // the colour most of it is painted in; the model stores square roots
  return { lo: box.min, hi: box.max, on, only: only === undefined ? (on.includes('gel') ? new THREE.Color(9, 9, 9) : undefined) : main && only === -1 ? new THREE.Color(main[0] ** 2, main[1] ** 2, main[2] ** 2) : new THREE.Color(9, 9, 9) };
}
/** 24 key objects stay free to move, but draw as one mesh: each vertex knows its key and follows that key's rotation.x. */
function pianoKeys(group: THREE.Group): () => void {
  const keys: THREE.Object3D[] = []; for (let i = 0; i < 24; i++) { const k = group.getObjectByName(`key${i}`); if (k) keys.push(k); } if (keys.length !== 24) return () => {};
  const angles = new Array<number>(24).fill(0), U = uniformArray(angles, 'float') as any, pos: number[] = [], nor: number[] = [], uvs: number[] = [], col: number[] = [], id: number[] = [], pz: number[] = []; let mat: THREE.Material | null = null;
  for (let i = 0; i < 24; i++) for (const m of [...keys[i].children] as THREE.Mesh[]) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, K = g.attributes.color, o = keys[i].position; mat ??= m.material as THREE.Material;
    for (let v = 0; v < P.count; v++) { pos.push(P.getX(v) + o.x, P.getY(v) + o.y, P.getZ(v) + o.z); nor.push(N.getX(v), N.getY(v), N.getZ(v)); uvs.push(T.getX(v), T.getY(v)); col.push(K.getX(v), K.getY(v), K.getZ(v), K.getW(v)); id.push(i); pz.push(o.z, o.y); }
    m.removeFromParent();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setAttribute('aS', new THREE.BufferAttribute(new Uint8Array((pos.length / 3) * 4), 4, true)); g.setAttribute('aKey', new THREE.Float32BufferAttribute(id, 1)); g.setAttribute('aPiv', new THREE.Float32BufferAttribute(pz, 2));
  const m2 = (mat as THREE.MeshPhysicalNodeMaterial).clone(), an = U.element((attribute('aKey', 'float') as any).add(0.5).toInt()), pv = attribute('aPiv', 'vec2') as any, q = (positionLocal as any), dy = q.y.sub(pv.y), dz = q.z.sub(pv.x);
  m2.positionNode = vec3(q.x, pv.y.add(dy).sub(dz.mul(an)), pv.x.add(dz).add(dy.mul(an))) as any; void float;
  const mesh = new THREE.Mesh(g, m2); mesh.name = 'keys'; mesh.castShadow = mesh.receiveShadow = true; mesh.onBeforeRender = () => { for (let i = 0; i < 24; i++) angles[i] = keys[i].rotation.x; }; group.add(mesh); return () => { g.dispose(); m2.dispose(); };
}
