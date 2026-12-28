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

