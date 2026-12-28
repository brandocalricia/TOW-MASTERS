// Everything drawn by code for the menus: torn paper, tape, spray, the logo, map posters and little signs. Made once at start.
import type { MapId } from '../data/maps.ts';
import { mulberry32 } from '../core/rng.ts';

export const INK = '#15193d', PAPER = '#f6f7f2', PINK = '#ff3d68', YELLOW = '#ffdb1f', POOL = '#14b8c4';
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** A nine-slice sheet with ripped edges and paper grain. The shadow is baked in, so the page needs no filters. */
function torn(color: string, seed: number, o: { rough?: number; core?: string; grain?: number; shadow?: number } = {}): string {
  const S = 240, M = 40, r = mulberry32(seed), c = canvas(S, S), g = c.getContext('2d')!, rough = o.rough ?? 5;
  const edge = (n: number) => { const a: number[] = []; let v = 0; for (let i = 0; i <= n; i++) { v = v * 0.72 + (r() - 0.5) * rough; const t = i / n, k = Math.min(1, Math.min(t, 1 - t) * 6); a.push(v * k); } return a; };
  const N = 44, e = [edge(N), edge(N), edge(N), edge(N)], at = 15;
  const path = (inset: number, wob: number) => { g.beginPath(); for (let i = 0; i <= N; i++) g.lineTo(at + inset + ((S - 2 * at - 2 * inset) * i) / N, at + inset + e[0][i] + wob * (r() - 0.5)); for (let i = 0; i <= N; i++) g.lineTo(S - at - inset + e[1][i], at + inset + ((S - 2 * at - 2 * inset) * i) / N); for (let i = N; i >= 0; i--) g.lineTo(at + inset + ((S - 2 * at - 2 * inset) * i) / N, S - at - inset + e[2][i]); for (let i = N; i >= 0; i--) g.lineTo(at + inset + e[3][i], at + inset + ((S - 2 * at - 2 * inset) * i) / N); g.closePath(); };
  g.save(); g.shadowColor = `rgba(8,10,34,${o.shadow ?? 0.5})`; g.shadowBlur = 9; g.shadowOffsetX = 3; g.shadowOffsetY = 5; g.fillStyle = o.core ?? '#ffffff'; path(0, 1.6); g.fill(); g.restore();
  g.fillStyle = color; path(2.6, 1.2); g.fill();
  const d = g.getImageData(0, 0, S, S), k = o.grain ?? 9; for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] > 200) { const n = (r() - 0.5) * k; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0);
  void M; return c.toDataURL();
}
/** One rough brush or spray stroke, stretched behind the focused menu line. */
function stroke(color: string, seed: number, spray: boolean): string {
  const W = 640, H = 120, r = mulberry32(seed), c = canvas(W, H), g = c.getContext('2d')!; g.fillStyle = color;
  if (spray) { for (let i = 0; i < 9000; i++) { const x = r() * W, a = (r() + r() + r() - 1.5) / 1.5, y = H / 2 + a * H * 0.5; g.globalAlpha = 0.5 + r() * 0.5; const s = r() < 0.02 ? 2.5 + r() * 3 : 0.8 + r() * 1.6; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillRect(14, H * 0.24, W - 28, H * 0.5); }
  else for (let l = 0; l < 46; l++) { const y = 10 + (l / 45) * (H - 20), x0 = 4 + r() * 26 + Math.abs(l - 22) * 0.6, x1 = W - 6 - r() * 90 - Math.abs(l - 20) * 1.2; g.fillRect(x0, y, x1 - x0, 3.1); if (r() < 0.35) g.fillRect(x1 + r() * 20, y, r() * 30, 1.6); }
  return c.toDataURL();
}
export function makeTextures(): void {
  const s = document.documentElement.style, set = (n: string, u: string) => s.setProperty(n, `url(${u})`);
  set('--torn-paper', torn(PAPER, 3)); set('--torn-ink', torn(INK, 7, { core: '#e9ebe4', grain: 12 })); set('--torn-yellow', torn(YELLOW, 11)); set('--torn-pink', torn(PINK, 19)); set('--torn-pool', torn('#0f8f99', 23));
  set('--brush-pink', stroke(PINK, 5, false)); set('--spray-pool', stroke(POOL, 9, true)); set('--brush-yellow', stroke(YELLOW, 15, false));
}

/** The logo: the tow rope runs through the O and drags the second word along. */
export const LOGO = `<svg viewBox="0 0 760 400" role="img" aria-label="Tow Masters" class="tm-logo-svg">
<defs><pattern id="lgdots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="4.5" cy="4.5" r="2.5" fill="${INK}" opacity=".32"/></pattern></defs>
<g transform="rotate(-5 380 200)">
<g stroke-linejoin="round" font-family="Knewave" font-size="236" text-anchor="start">
<text x="54" y="222" textLength="440" lengthAdjust="spacingAndGlyphs" fill="${INK}" stroke="${INK}" stroke-width="42">TOW</text>
<text x="54" y="222" textLength="440" lengthAdjust="spacingAndGlyphs" fill="${PAPER}" stroke="${PAPER}" stroke-width="24">TOW</text>
<text x="60" y="229" textLength="440" lengthAdjust="spacingAndGlyphs" fill="${POOL}">TOW</text>
<text x="54" y="222" textLength="440" lengthAdjust="spacingAndGlyphs" fill="${PINK}">TOW</text>
</g>
<path d="M36 268 L716 236 L730 340 L48 372 Z" fill="${INK}" stroke="${INK}" stroke-width="18" stroke-linejoin="round"/><path d="M36 268 L716 236 L730 340 L48 372 Z" fill="${YELLOW}"/><path d="M400 251 L716 236 L730 340 L380 356 Z" fill="url(#lgdots)"/>
<text x="62" y="346" transform="rotate(-2.6 380 320)" textLength="640" lengthAdjust="spacingAndGlyphs" font-family="Bowlby One" font-size="96" fill="${INK}">MASTERS</text>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path id="lgrope" d="M268 158 C330 90 420 150 505 128 S610 62 664 96" stroke="${INK}" stroke-width="20"/><path d="M268 158 C330 90 420 150 505 128 S610 62 664 96" stroke="${PAPER}" stroke-width="11"/><path d="M268 158 C330 90 420 150 505 128 S610 62 664 96" stroke="${PINK}" stroke-width="11" stroke-dasharray="10 16" stroke-linecap="butt"/>
<path d="M664 96 L716 58 M664 96 L724 132" stroke="${INK}" stroke-width="16"/><path d="M664 96 L716 58 M664 96 L724 132" stroke="${PAPER}" stroke-width="7"/><path d="M714 48 L728 142" stroke="${INK}" stroke-width="30"/><path d="M714 48 L728 142" stroke="${POOL}" stroke-width="17"/></g>
</g></svg>`;

// ---------- small signs
const I = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="tm-ico"><path d="${d}"/></svg>`;
export const ICON = {
  buck: `<svg viewBox="0 0 24 24" aria-hidden="true" class="tm-ico"><circle cx="12" cy="12" r="10.5" fill="${YELLOW}" stroke="${INK}" stroke-width="2.4"/><path d="M6.5 8.6h11M12 8.6v8.8" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
  lock: I('M7 10V7.5a5 5 0 0 1 10 0V10h1.5v11h-13V10zm3 0h4V7.5a2 2 0 0 0-4 0z'), check: I('M3 13.2 6.6 9.6 10 13 18 4.6 21.4 8.2 10 19.8z'), pin: I('M9 2h6l-.8 7 3.8 3v2.4h-4.8L12 22l-1.200-7.600H6V12l3.800-3z'), star: I('M12 1.800 15 8.600l7.200.8-5.400 4.900 1.500 7.200L12 17.800l-6.300 3.700 1.500-7.200L1.800 9.400 9 8.600z'), arrow: I('M8 4l9 8-9 8z'), note: I('M9 4l11-2v13.500a3.300 3.300 0 1 1-3-3.300V7L12 8v9.500a3.300 3.300 0 1 1-3-3.300z'),
};

// ---------- map posters: two-ink prints with halftone and slightly misplaced colours
interface PosterDef { sky: [string, string]; sun: [number, number, number, string]; far: string; near: string; water: [string, string]; kind: 'pines' | 'palms' | 'mesa' | 'towers' | 'ice' | 'columns' | 'waves' }
const POSTERS: Record<MapId, PosterDef> = {
  pine: { sky: ['#ffc24d', '#ff7f50'], sun: [0.68, 0.4, 0.13, '#fff3c4'], far: '#c2517a', near: '#1d3a4a', water: ['#e77a63', '#243f63'], kind: 'pines' },
  coral: { sky: ['#5fd4f0', '#d9f7f2'], sun: [0.3, 0.26, 0.09, '#ffffff'], far: '#3aa79a', near: '#0f5f63', water: ['#36dcc8', '#0f8fa8'], kind: 'palms' },
  redrock: { sky: ['#ffd9a0', '#ff9a62'], sun: [0.22, 0.3, 0.08, '#fff4d6'], far: '#e0694a', near: '#8e2f3a', water: ['#c98a5c', '#5a3a55'], kind: 'mesa' },
  neon: { sky: ['#1b1446', '#6a2a8c'], sun: [0.76, 0.24, 0.07, '#ffd6f2'], far: '#3a2478', near: '#120d33', water: ['#ff4fa0', '#1d1b58'], kind: 'towers' },
  glacier: { sky: ['#bfe6ff', '#f5e6ef'], sun: [0.2, 0.46, 0.08, '#fff6dd'], far: '#9cc3e6', near: '#eef8ff', water: ['#6bb4dc', '#1f4f84'], kind: 'ice' },
  sunken: { sky: ['#f7eab0', '#a9d8a4'], sun: [0.55, 0.28, 0.1, '#ffffe8'], far: '#6fae8d', near: '#24564c', water: ['#6fc7a0', '#1c5a5c'], kind: 'columns' },
  storm: { sky: ['#2a3350', '#7f8fa8'], sun: [0.6, 0.2, 0.05, '#e9f1ff'], far: '#3f5270', near: '#16203a', water: ['#4d6a86', '#121b33'], kind: 'waves' },
};
const cache = new Map<string, string>();
export function poster(id: MapId, w = 560, h = 350): string {
  const key = id + w; const had = cache.get(key); if (had) return had;
  const p = POSTERS[id], c = canvas(w, h), g = c.getContext('2d')!, r = mulberry32(id.length * 77 + id.charCodeAt(0)), hz = h * 0.62;
  const lg = g.createLinearGradient(0, 0, 0, hz); lg.addColorStop(0, p.sky[0]); lg.addColorStop(1, p.sky[1]); g.fillStyle = lg; g.fillRect(0, 0, w, h);
  g.fillStyle = p.sun[3]; g.beginPath(); g.arc(p.sun[0] * w, p.sun[1] * h, p.sun[2] * w, 0, 7); g.fill();
  const ridge = (base: number, amp: number, rough: number, col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); let y = base; for (let x = 0; x <= w; x += 7) { y += (r() - 0.5) * rough; y += (base + Math.sin(x / w * 7 + amp) * amp - y) * 0.2; g.lineTo(x, y); } g.lineTo(w, h); g.fill(); };
  const poly = (pts: number[]) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  if (p.kind === 'pines') { ridge(hz - h * 0.2, 34, 22, p.far); g.fillStyle = p.near; for (let i = 0; i < 46; i++) { const x = (i / 45) * w, side = Math.abs(x / w - 0.5) * 2, t = h * (0.05 + side * side * 0.42) * (0.75 + r() * 0.5), b = t * 0.2; for (let k = 0; k < 3; k++) poly([x - b * (1 - k * 0.24), hz - t * k * 0.27 + 3, x + b * (1 - k * 0.24), hz - t * k * 0.27 + 3, x, hz - t * (0.52 + k * 0.24)]); } }
  if (p.kind === 'palms') { ridge(hz - 12, 9, 5, p.far); for (const [x, s, l] of [[0.1, 1.15, 0.1], [0.2, 0.8, -0.05], [0.88, 1.25, -0.12], [0.77, 0.7, 0.06]]) { const X = x * w, H = h * 0.42 * s, tx = X + l * w * 0.6, ty = hz - H; g.strokeStyle = p.near; g.lineWidth = 7 * s; g.beginPath(); g.moveTo(X, hz + 4); g.quadraticCurveTo(X, hz - H * 0.6, tx, ty); g.stroke(); g.fillStyle = p.near; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28 + 0.2, L = 62 * s; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.4 - 22 * s, tx + Math.cos(a) * L, ty + Math.sin(a) * L * 0.55 + 12 * s); g.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.35 - 8 * s, tx, ty); g.fill(); } } }
  if (p.kind === 'mesa') { const cliff = (x0: number, dir: number, W: number, H: number, col: string) => { g.fillStyle = col; const pts = [x0, h, x0, hz - H]; let x = x0, y = hz - H; for (let k = 0; k < 6; k++) { x += dir * W * (0.06 + r() * 0.1); pts.push(x, y); y += (H / 6) * (0.8 + r() * 0.5); pts.push(x + dir * 5, Math.min(y, hz + 6)); } pts.push(x + dir * 14, h); poly(pts); }; cliff(0, 1, w * 0.72, h * 0.36, p.far); cliff(w, -1, w * 0.72, h * 0.3, p.far); cliff(0, 1, w * 0.5, h * 0.56, p.near); cliff(w, -1, w * 0.5, h * 0.5, p.near); g.fillStyle = 'rgba(255,220,180,.18)'; for (let y = h * 0.1; y < hz; y += 17) g.fillRect(0, y + r() * 5, w, 3); }
  if (p.kind === 'towers') { for (const [col, n, H] of [[p.far, 17, 0.34], [p.near, 12, 0.46]] as [string, number, number][]) for (let i = 0; i < n; i++) { const x = (i / n) * w + r() * 12, side = Math.abs(x / w - 0.5) * 2, W = w / n * (0.7 + r() * 0.4), t = h * H * (0.3 + side * 0.6 + r() * 0.35); g.fillStyle = col; g.fillRect(x, hz - t, W, t + 4); for (let y = hz - t + 8; y < hz - 8; y += 11) for (let q = x + 5; q < x + W - 6; q += 9) if (r() < 0.4) { g.fillStyle = r() < 0.5 ? '#ffd95e' : '#4fe6ff'; g.fillRect(q, y, 4, 5); } } }
  if (p.kind === 'ice') { ridge(hz - h * 0.24, 30, 34, p.far); for (const [x, s] of [[0.06, 1.3], [0.24, 0.75], [0.82, 1.1], [0.96, 1.5]]) { const X = x * w, H = h * 0.36 * s, B = w * 0.12 * s; g.fillStyle = p.near; poly([X - B, hz + 8, X - B * 0.6, hz - H * 0.6, X - B * 0.1, hz - H, X + B * 0.35, hz - H * 0.7, X + B, hz + 8]); g.fillStyle = 'rgba(80,150,205,.45)'; poly([X - B * 0.1, hz - H, X + B * 0.35, hz - H * 0.7, X + B, hz + 8, X + B * 0.1, hz + 8]); } }
  if (p.kind === 'columns') { ridge(hz - 26, 12, 9, p.far); g.fillStyle = p.near; for (const [x, s] of [[0.05, 1.3], [0.17, 1.05], [0.29, 0.72], [0.74, 0.8], [0.86, 1.12], [0.97, 1.4]]) { const X = x * w, H = h * 0.42 * s, W = 26 * s; g.fillRect(X - W / 2, hz - H, W, H + 6); g.fillRect(X - W * 0.8, hz - H, W * 1.6, 11 * s); g.fillRect(X - W * 0.68, hz - H + 11 * s, W * 1.36, 6 * s); } g.fillRect(0, hz - h * 0.42 * 1.17, w * 0.2, 15); g.beginPath(); for (const x of [0.07, 0.2, 0.84, 0.96]) for (let k = 0; k < 9; k++) g.arc(x * w + (r() - 0.5) * 60, hz - h * 0.2 - r() * h * 0.22, 5 + r() * 11, 0, 7); g.fill(); }
  if (p.kind === 'waves') { g.strokeStyle = 'rgba(230,240,255,.55)'; g.lineWidth = 2; for (let i = 0; i < 70; i++) { const x = r() * w * 1.2, y = r() * hz; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 12, y + 34); g.stroke(); } g.fillStyle = '#eaf3ff'; poly([w * 0.7, 0, w * 0.63, h * 0.24, w * 0.67, h * 0.24, w * 0.6, h * 0.5, w * 0.74, h * 0.19, w * 0.695, h * 0.19, w * 0.76, 0]); g.fillStyle = p.far; g.beginPath(); g.moveTo(0, h); g.lineTo(0, hz - 40); g.bezierCurveTo(w * 0.25, hz - 150, w * 0.4, hz + 10, w * 0.55, hz - 6); g.bezierCurveTo(w * 0.75, hz - 40, w * 0.85, hz - 110, w, hz - 70); g.lineTo(w, h); g.fill(); }
  const wg = g.createLinearGradient(0, hz, 0, h); wg.addColorStop(0, p.water[0]); wg.addColorStop(1, p.water[1]); g.fillStyle = wg; g.beginPath(); g.moveTo(0, h); g.lineTo(0, hz); for (let x = 0; x <= w; x += 20) g.lineTo(x, hz + Math.sin(x * 0.05) * (p.kind === 'waves' ? 9 : 1.5)); g.lineTo(w, h); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 34; i++) { const y = hz + 5 + r() * r() * (h - hz), W = (12 + (y - hz) * 0.8) * (0.5 + r()); g.fillRect(p.sun[0] * w + (r() - 0.5) * w * 0.3 - W / 2, y, W, 1.5 + (y - hz) * 0.03); }
  // boat, rope, rider and wake
  const bx = w * 0.47, by = hz + h * 0.06, rx = w * 0.66, ry = hz + h * 0.1; g.fillStyle = 'rgba(255,255,255,.75)'; poly([bx, by, w * 0.18, h, w * 0.29, h]); poly([bx + 8, by, w * 0.94, h, w * 0.8, h]);
  g.fillStyle = INK; poly([bx - 17, by - 9, bx + 21, by - 9, bx + 14, by + 5, bx - 12, by + 5]); g.fillRect(bx - 4, by - 23, 3, 15); g.fillRect(bx + 8, by - 23, 3, 15); g.fillRect(bx - 5, by - 25, 17, 4); g.strokeStyle = YELLOW; g.lineWidth = 2.4; g.beginPath(); g.moveTo(bx + 4, by - 24); g.lineTo(rx - 14, ry - 40); g.stroke();
  g.save(); g.translate(rx, ry - 26); g.rotate(0.42); g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(-10, 28); g.lineTo(-11, 12); g.lineTo(0, 0); g.lineTo(12, 13); g.lineTo(12, 28); g.moveTo(0, 0); g.lineTo(2, -20); g.lineTo(-20, -12); g.stroke(); g.beginPath(); g.fillStyle = INK; g.arc(5, -33, 8, 0, 7); g.fill(); g.strokeStyle = PINK; g.lineWidth = 7; g.beginPath(); g.moveTo(-30, 28); g.quadraticCurveTo(0, 38, 32, 27); g.stroke(); g.restore();
  // halftone in the upper corner and grain
  g.fillStyle = p.near; for (let y = 0; y < h * 0.5; y += 9) for (let x = 0; x < w; x += 9) { const q = 1 - (x / w) * 0.9 - (y / h) * 1.7; if (q > 0) { g.globalAlpha = 0.28; g.beginPath(); g.arc(x + (y % 18 ? 4.5 : 0), y, q * 4.2, 0, 7); g.fill(); } } g.globalAlpha = 1;
  const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * 20; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0);
  const u = c.toDataURL('image/jpeg', 0.9); cache.set(key, u); return u;
}
