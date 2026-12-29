// Paint schemes for the seven boats. One picture per scheme: the upper half is the side of the hull (stern left, bow right, gunwale up),
// the lower half is the deck seen from above (stern left, bow right). It is fitted to each hull, so a shark's mouth sits on every bow.
import * as THREE from 'three/webgpu';
type C = CanvasRenderingContext2D;
/** Side: 1000 x 200. Deck: 1000 x 380, middle line at 190. */
interface Sheet { c: C; rnd: () => number; /** for the few places where one boat needs less */ boat: string }
export interface BoatSkin { id: string; /** upgrades, racked boards and trim */ tint: number; /** lettering */ ink: number; rough: number; metal: number; coat: number; /** see skinfx.ts */ fx?: string; side(s: Sheet): void; deck(s: Sheet): void }
const T = Math.PI * 2;
const fill = (c: C, f: string | CanvasGradient, h: number) => { c.fillStyle = f; c.fillRect(0, 0, 1000, h); };
const grad = (c: C, x0: number, y0: number, x1: number, y1: number, ...s: string[]) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
const poly = (c: C, q: number[], f: string) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.closePath(); c.fill(); };
const disc = (c: C, x: number, y: number, r: number, f: string, sx = 1) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, r * sx, r, 0, 0, 7); c.fill(); };
const line = (c: C, w: number, s: string, ...q: number[]) => { c.strokeStyle = s; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.stroke(); };
/** A band with a wandering edge, from y0(x) down. */
const under = (c: C, f: string, y: (x: number) => number, h: number) => { c.fillStyle = f; c.beginPath(); c.moveTo(0, h + 5); for (let x = 0; x <= 1000; x += 8) c.lineTo(x, y(x)); c.lineTo(1000, h + 5); c.fill(); };
const blob = (s: Sheet, x: number, y: number, r: number, f: string, sx = 1.6, n = 9) => { const { c } = s, q: number[][] = []; for (let i = 0; i < n; i++) { const a = (i / n) * T, m = r * (0.6 + s.rnd() * 0.6); q.push([x + Math.cos(a) * m * sx, y + Math.sin(a) * m]); } c.fillStyle = f; c.beginPath(); for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; if (!i) c.moveTo((a[0] + q[n - 1][0]) / 2, (a[1] + q[n - 1][1]) / 2); c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } c.fill(); };
/** Hot-rod tongues licking back from the bow. */
const flames = (c: C, h: number, reach: number, n: number, f: string, seed: number) => { c.fillStyle = f; c.beginPath(); c.moveTo(1010, -5); for (let i = 0; i < n; i++) { const y0 = (i / n) * h, y1 = ((i + 1) / n) * h, m = (y0 + y1) / 2, l = reach * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.1 + seed))), root = 1000 - reach * 0.24; if (!i) c.lineTo(root, y0); c.bezierCurveTo(root - l * 0.3, y0 - h * 0.04, root - l * 0.45, m + h * 0.1, root - l, m - h * 0.02); c.bezierCurveTo(root - l * 0.5, m + h * 0.16, root - l * 0.22, y1 - h * 0.08, root + reach * 0.03, y1 - h * 0.02); } c.lineTo(1010, h + 5); c.fill(); };
/** Tapering stripes from both edges, as on a tiger. */
const claws = (s: Sheet, h: number, step: number, f: string, belly: number) => { const { c } = s; c.fillStyle = f; for (let x = 20, i = 0; x < 1000; x += step * (0.75 + s.rnd() * 0.5), i++) { const w = step * (0.26 + s.rnd() * 0.14), l = belly * (0.62 + s.rnd() * 0.38), b = (s.rnd() - 0.35) * step; for (const up of h > 250 ? [true, false] : [true]) { const y0 = up ? -4 : h + 4, y1 = up ? l : h - l, m = (y0 + y1) / 2; c.beginPath(); c.moveTo(x - w, y0); c.bezierCurveTo(x - w * 0.6, m, x + b * 0.2, m, x + b, y1); c.bezierCurveTo(x + w * 0.8 + b * 0.4, m, x + w * 1.1, m, x + w, y0); c.fill(); } } };
const camo = (s: Sheet, h: number, base: string, cols: string[]) => { fill(s.c, base, h); for (const k of cols) for (let i = 0; i < h / 9; i++) blob(s, s.rnd() * 1000, s.rnd() * h, 24 + s.rnd() * 26, k, 1.9); };
const W = '#f4f2ec', K = '#15161a';

export const BOAT_SKINS: BoatSkin[] = [
  { id: 'racing', tint: 0x1746c8, ink: 0x15161a, rough: 0.35, metal: 0, coat: 1,
    side({ c }) { fill(c, W, 200); poly(c, [0, 70, 620, 60, 1000, 20, 1000, 52, 620, 96, 0, 108], '#1746c8'); poly(c, [0, 118, 620, 106, 1000, 62, 1000, 72, 620, 120, 0, 132], '#e0262e'); under(c, '#15306e', () => 160, 200); },
    deck({ c }) { fill(c, W, 380); for (const y of [142, 200]) { c.fillStyle = '#1746c8'; c.fillRect(0, y, 1000, 38); } c.fillStyle = '#e0262e'; c.fillRect(0, 130, 1000, 6); c.fillRect(0, 244, 1000, 6); } },
  { id: 'flames', tint: 0xff6a1a, ink: 0xfff0c8, rough: 0.3, metal: 0, coat: 1,
    side({ c }) { fill(c, '#121317', 200); flames(c, 200, 640, 5, '#d3210f', 0.4); flames(c, 200, 540, 5, '#ff6a14', 0.4); flames(c, 200, 420, 5, '#ffb52a', 0.4); flames(c, 200, 280, 5, '#fff0a8', 0.4); },
    deck({ c }) { fill(c, '#121317', 380); flames(c, 380, 560, 8, '#d3210f', 1.2); flames(c, 380, 470, 8, '#ff6a14', 1.2); flames(c, 380, 360, 8, '#ffb52a', 1.2); } },
  { id: 'shark', tint: 0x4d6472, ink: 0xf4f2ec, rough: 0.45, metal: 0, coat: 0.7,
    side({ c, boat }) { fill(c, grad(c, 0, 0, 0, 200, '#4a606e', '#6d8794'), 200); under(c, '#e9eef0', (x) => 118 + Math.sin(x * 0.012) * 9 - Math.max(0, x - 700) * 0.1, 200); for (let i = 0; i < 4; i++) { c.strokeStyle = '#2c3b45'; c.lineWidth = 7; c.beginPath(); c.arc(610 + i * 24, 84, 40, -0.75, 0.75); c.stroke(); } // mouth
      poly(c, [735, 128, 800, 92, 900, 74, 1010, 70, 1010, 150, 900, 150, 800, 146], '#6e1520'); c.strokeStyle = K; c.lineWidth = 6; c.stroke(); for (let i = 0; i < 9; i++) { const x = 772 + i * 28, t = 110 - i * 5 + (i < 3 ? (3 - i) * 4 : 0); poly(c, [x - 13, t - 6, x + 13, t - 10, x + 2, t + 24], '#ffffff'); poly(c, [x - 13, 149, x + 13, 151, x, 124], '#ffffff'); } if (boat === 'duckboat') return; /* it has eyes */ disc(c, 846, 44, 17, '#ffffff', 1.3); disc(c, 850, 45, 10, K); line(c, 9, '#2c3b45', 818, 22, 872, 34); },
    deck({ c }) { fill(c, grad(c, 0, 0, 0, 380, '#6d8794', '#40545f', '#6d8794'), 380); poly(c, [330, 190, 520, 172, 560, 190, 520, 208], '#2c3b45'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) line(c, 7, '#2c3b45', 640 + i * 24, 190 + s * 110, 652 + i * 24, 190 + s * 160); } },
  { id: 'midnight', tint: 0xc9992e, ink: 0xd9ac44, rough: 0.72, metal: 0, coat: 0,
    side({ c }) { fill(c, '#17181b', 200); line(c, 5, '#d9ac44', 0, 60, 640, 54, 860, 30, 1000, 24); line(c, 2.5, '#d9ac44', 0, 72, 640, 66, 860, 42, 1000, 36); under(c, '#0d0e10', () => 150, 200); line(c, 4, '#d9ac44', 0, 150, 1000, 150); },
    deck({ c }) { fill(c, '#17181b', 380); for (const s of [-1, 1]) { line(c, 5, '#d9ac44', 0, 190 + s * 150, 560, 190 + s * 146, 960, 190 + s * 16); line(c, 2.5, '#d9ac44', 0, 190 + s * 138, 556, 190 + s * 134, 930, 190 + s * 14); } } },
  { id: 'rustbucket', tint: 0x9a5a2c, ink: 0x2a1a12, rough: 0.9, metal: 0, coat: 0,
    side(s) { const { c } = s; fill(c, '#8a9a8e', 200); for (let i = 0; i < 34; i++) blob(s, s.rnd() * 1000, 40 + s.rnd() * 170, 14 + s.rnd() * 34, ['#7a3f1e', '#94501f', '#5c2e18', '#a8682f'][i % 4], 1.5, 11); for (let i = 0; i < 70; i++) { const x = s.rnd() * 1000, y = s.rnd() * 110; c.fillStyle = `rgba(110,54,22,${0.25 + s.rnd() * 0.4})`; c.fillRect(x, y, 2 + s.rnd() * 5, 30 + s.rnd() * 80); } c.fillStyle = '#c9b48a'; c.fillRect(300, 50, 120, 70); c.strokeStyle = '#4a3a2a'; c.lineWidth = 3; c.strokeRect(300, 50, 120, 70); for (const [x, y] of [[308, 58], [412, 58], [308, 112], [412, 112]]) disc(c, x, y, 3, '#4a3a2a'); line(c, 9, '#b9bcc0', 700, 60, 790, 104); line(c, 9, '#b9bcc0', 700, 104, 790, 60); },
    deck(s) { const { c } = s; fill(c, '#93a297', 380); for (let i = 0; i < 46; i++) blob(s, s.rnd() * 1000, s.rnd() * 380, 14 + s.rnd() * 36, ['#7a3f1e', '#94501f', '#5c2e18', '#a8682f'][i % 4], 1.4, 11); } },
  { id: 'candy', tint: 0xd0102c, ink: 0xfff4e0, rough: 0.24, metal: 0.5, coat: 1, fx: 'candy',
    side({ c }) { fill(c, grad(c, 0, 0, 1000, 0, '#5a0012', '#d0102c', '#ff5a2a'), 200); under(c, '#f2dfae', (x) => 128 - x * 0.02, 200); line(c, 5, '#fff4d8', 0, 118, 1000, 98); },
    deck({ c }) { fill(c, grad(c, 0, 0, 1000, 0, '#5a0012', '#d0102c', '#ff5a2a'), 380); for (const s of [-1, 1]) line(c, 8, '#f2dfae', 0, 190 + s * 120, 500, 190 + s * 116, 960, 190); } },
  { id: 'jungle', tint: 0x4a5a2e, ink: 0xe8dfb8, rough: 0.8, metal: 0, coat: 0,
    side(s) { camo(s, 200, '#6d7a45', ['#3a4a2a', '#8a7a4a', '#22281c', '#55683a']); }, deck(s) { camo(s, 380, '#6d7a45', ['#3a4a2a', '#8a7a4a', '#22281c', '#55683a']); } },
  { id: 'tiger', tint: 0xf08a1e, ink: 0x15161a, rough: 0.4, metal: 0, coat: 0.9,
    side(s) { const { c } = s; fill(c, grad(c, 0, 0, 0, 200, '#e8740f', '#f59a2c', '#fbe6c0'), 200); claws(s, 200, 62, K, 150); under(c, '#fbeed4', () => 176, 200); }, deck(s) { const { c } = s; fill(c, grad(c, 0, 0, 0, 380, '#f59a2c', '#e0680a', '#f59a2c'), 380); claws(s, 380, 58, K, 165); } },
  { id: 'chrome', tint: 0xdfe5ec, ink: 0x15161a, rough: 0.09, metal: 1, coat: 0, fx: 'mirror',
    side({ c }) { fill(c, '#eef2f6', 200); line(c, 5, '#3a7bd8', 0, 100, 700, 92, 1000, 60); under(c, '#9aa3ad', () => 152, 200); }, deck({ c }) { fill(c, '#eef2f6', 380); c.fillStyle = '#3a7bd8'; c.fillRect(0, 186, 1000, 8); } },
  { id: 'retro', tint: 0x18c5c0, ink: 0xffffff, rough: 0.35, metal: 0, coat: 1,
    side(s) { const { c } = s; fill(c, '#fbf6ee', 200); poly(c, [0, 200, 0, 40, 260, 200], '#ff4f8b'); poly(c, [120, 200, 300, 60, 440, 200], '#18c5c0'); poly(c, [340, 200, 700, 20, 1000, 0, 1000, 60, 760, 80, 520, 200], '#5a35c8'); poly(c, [560, 200, 780, 96, 1000, 72, 1000, 110, 800, 130, 680, 200], '#ffcf33'); for (let i = 0; i < 26; i++) { const x = s.rnd() * 1000, y = s.rnd() * 170, k = ['#18c5c0', '#ff4f8b', '#ffcf33', '#5a35c8'][i % 4]; if (x > 480 && x < 860 && y < 130) continue; /* the boat's name is here */ if (i % 3 === 0) line(c, 5, k, x, y, x + 12, y - 12, x + 24, y, x + 36, y - 12, x + 48, y); else if (i % 3 === 1) disc(c, x, y, 6, k); else poly(c, [x, y, x + 18, y, x + 9, y - 16], k); } },
    deck({ c }) { fill(c, '#fbf6ee', 380); for (const s of [-1, 1]) { const y = (v: number) => 190 + s * v; poly(c, [0, y(170), 520, y(160), 980, y(6), 900, y(4), 480, y(120), 0, y(130)], '#ff4f8b'); poly(c, [0, y(120), 470, y(108), 860, y(4), 780, y(4), 440, y(74), 0, y(84)], '#18c5c0'); poly(c, [0, y(72), 430, y(62), 740, y(3), 660, y(3), 400, y(34), 0, y(44)], '#ffcf33'); } } },
  { id: 'woody', tint: 0x7a3a1a, ink: 0xf2d9a0, rough: 0.28, metal: 0, coat: 1,
    side(s) { const { c } = s; for (let j = 0; j < 9; j++) { c.fillStyle = ['#7a3616', '#8a4220', '#6e3012'][j % 3]; c.fillRect(0, j * 23, 1000, 23); for (let i = 0; i < 22; i++) { c.fillStyle = `rgba(40,14,4,${0.08 + s.rnd() * 0.16})`; c.fillRect(s.rnd() * 900, j * 23 + s.rnd() * 22, 120 + s.rnd() * 400, 1.3); } c.fillStyle = '#e8c88a'; c.fillRect(0, j * 23 - 1, 1000, 2.4); } under(c, '#f0e6d0', () => 164, 200); line(c, 4, '#2c1408', 0, 164, 1000, 164); },
    deck(s) { const { c } = s; fill(c, '#7a3616', 380); for (let j = 0; j < 24; j++) { c.fillStyle = ['#7a3616', '#8c4622', '#6c2f12'][j % 3]; c.fillRect(0, j * 16, 1000, 16); c.fillStyle = '#ecd09a'; c.fillRect(0, j * 16 - 1, 1000, 2.6); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(40,14,4,${0.08 + s.rnd() * 0.16})`; c.fillRect(s.rnd() * 900, j * 16 + s.rnd() * 14, 120 + s.rnd() * 300, 1.3); } } } },
  { id: 'nebula', tint: 0x7a4bff, ink: 0xffffff, rough: 0.3, metal: 0, coat: 1, fx: 'galaxy',
    side(s) { space(s, 200); }, deck(s) { space(s, 380); } },
  { id: 'gold', tint: 0xffc648, ink: 0x3a2404, rough: 0.2, metal: 1, coat: 0, fx: 'mirror',
    side({ c }) { fill(c, '#ffc03a', 200); under(c, '#e09a1c', () => 150, 200); line(c, 4, '#fff0b8', 0, 96, 700, 90, 1000, 58); }, deck({ c }) { fill(c, '#ffc03a', 380); for (const s of [-1, 1]) line(c, 6, '#c98a1c', 0, 190 + s * 130, 540, 190 + s * 124, 960, 190); } },
  { id: 'pilot', tint: 0x2f8dff, ink: 0xe8f6ff, rough: 0.28, metal: 0, coat: 1,
    side({ c }) { fill(c, '#0e1220', 200); flames(c, 200, 660, 5, '#1b2f9c', 0.9); flames(c, 200, 550, 5, '#2f8dff', 0.9); flames(c, 200, 420, 5, '#7fe0ff', 0.9); flames(c, 200, 270, 5, '#f2fcff', 0.9); },
    deck({ c }) { fill(c, '#0e1220', 380); flames(c, 380, 580, 8, '#1b2f9c', 1.7); flames(c, 380, 480, 8, '#2f8dff', 1.7); flames(c, 380, 360, 8, '#7fe0ff', 1.7); } },
  { id: 'lowtide', tint: 0x4f7a72, ink: 0xf0e6cc, rough: 0.75, metal: 0, coat: 0,
    side(s) { camo(s, 200, '#4f7a72', ['#365a56', '#7fa89a', '#b0683a', '#28403f']); under(s.c, '#7a3f1e', () => 158, 200); line(s.c, 4, '#d8cfae', 0, 158, 1000, 158); for (let i = 0; i < 60; i++) disc(s.c, s.rnd() * 1000, 150 + s.rnd() * 46, 3 + s.rnd() * 5, '#cfc8ae'); }, deck(s) { camo(s, 380, '#4f7a72', ['#365a56', '#7fa89a', '#b0683a', '#28403f']); } },
];
function space(s: Sheet, h: number) { const { c } = s; fill(c, '#070817', h); for (let i = 0; i < 46; i++) { const x = s.rnd() * 1000, y = s.rnd() * h, r = 50 + s.rnd() * 110, g = c.createRadialGradient(x, y, 0, x, y, r), k = ['#7a4bff', '#ff4fa0', '#2a7bff', '#17c8d8'][i % 4]; g.addColorStop(0, k + '50'); g.addColorStop(1, k + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }
/** Draws one scheme. The caller disposes it with the boat. */
export function boatSkinTexture(k: BoatSkin, boat = ''): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const c = cv.getContext('2d')!; let q = 11 + k.id.length * 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
  for (const [f, h, y] of [['side', 200, 0], ['deck', 380, 512]] as const) { c.save(); c.beginPath(); c.rect(0, y, 2048, 512); c.clip(); c.translate(0, y); c.scale(2.048, 512 / h); k[f]({ c, rnd, boat }); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
