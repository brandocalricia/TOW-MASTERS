// Drawing helpers for the first loading screen. Runs while the page is built (vite.config.ts), never in the browser.
import { INK, PAPER, PINK, POOL, YELLOW } from '../ui/art.ts';
export const svg = (w: number, h: number, body: string, extra = '') => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' ${extra}>${body}</svg>`;
export const uri = (s: string) => `url("data:image/svg+xml,${s.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/\n/g, '').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
export const n1 = (v: number) => Number(v.toFixed(1));
/** A wavy line across a tile that joins up with itself. */
export const wavy = (w: number, base: number, waves: [number, number, number][], step = 20) => { const p: string[] = []; for (let x = 0; x <= w; x += step) { let y = base; for (const [k, a, ph] of waves) y += Math.sin((x / w) * Math.PI * 2 * k + ph) * a; p.push(`${x} ${n1(y)}`); } return p.join('L'); };
/** Halftone rows that shrink with distance. One small pattern per row keeps the file tiny. */
let pid = 0;
export const dots = (w: number, h: number, step: number, size: (x: number, y: number) => number, col: string) => { let d = '', o = ''; for (let j = 0, y = 0; y <= h; y += step * 0.866, j++) { const r = size(0, y / h) * step * 0.5; if (r < 0.5) continue; const id = 'd' + (pid++).toString(36), H = step * 0.866; d += `<pattern id='${id}' width='${step}' height='${n1(H * 40)}' patternUnits='userSpaceOnUse' x='${(j % 2) * step / 2}' y='${n1(y - H / 2)}'><circle cx='${step / 2}' cy='${n1(H / 2)}' r='${n1(Math.min(r, H / 2 + 1))}' fill='${col}'/></pattern>`; o += `<path d='M0 ${n1(y - H / 2)}h${w}v${n1(H)}H0z' fill='url(#${id})'/>`; } return `<defs>${d}</defs>${o}`; };
/** The rider in the air, one hand on the rope, the other on the board. Sticker outline like the logo. */
export const rider = () => {
  const limb = (d: string, w: number, c: string) => `<path d='${d}' stroke='${c}' stroke-width='${w}'/>`;
  const board = 'M52 352C70 342 84 338 104 334L262 292C284 286 300 276 312 262', rearLeg = 'M150 214L196 262L148 318', frontLeg = 'M166 208L246 218L238 292', rearArm = 'M158 138L118 186L150 262', frontArm = 'M184 138L238 158L296 140', torso = 'M178 134L154 200';
  const parts: [string, number][] = [[board, 22], [rearLeg, 38], [frontLeg, 38], [rearArm, 21], [frontArm, 21], [torso, 58]];
  return `<g fill='none' stroke-linecap='round' stroke-linejoin='round'>${parts.map(([d, w]) => limb(d, w + 16, INK)).join('')}<circle cx='190' cy='88' r='37' fill='${INK}'/>` +
    limb(rearArm, 21, '#d98350') + limb(rearLeg, 38, '#0c8f9b') + limb('M176 288L150 316', 32, INK) + limb(board, 22, YELLOW) + limb('M104 334L262 292', 7, PINK) + limb('M66 344L82 339', 7, INK) + limb('M286 280L300 270', 7, INK) + limb('M128 326L166 316', 26, INK) + limb('M218 302L256 292', 26, INK) + limb('M236 262L238 288', 32, INK) +
    limb(frontLeg.replace('L238 292', 'L242 250'), 38, POOL) + limb('M170 204L226 211', 7, '#8ff0ee') + limb(torso, 58, PINK) + limb('M168 124L144 192', 9, '#ff8aa4') + limb('M190 160L172 206', 10, INK) + limb('M150 172L196 186', 10, INK) + limb(frontArm, 21, '#e8945a') + limb('M184 134L236 152', 6, '#ffc08f') + limb('M296 122L300 158', 12, PAPER) +
    `<circle cx='192' cy='92' r='26' fill='#e8945a'/><path d='M160 92C158 62 180 50 200 54C220 58 226 74 222 84L196 80L178 104Z' fill='${YELLOW}' stroke='${INK}' stroke-width='5'/><path d='M200 88L219 92' stroke='${INK}' stroke-width='11'/><path d='M160 74C140 70 130 80 112 74M158 84C142 86 134 94 120 92' stroke='${YELLOW}' stroke-width='9'/></g>`;
};
/** The boat from the side, small. */
export const boat = () => `<g stroke-linejoin='round' stroke-linecap='round'><path d='M8 62L196 56C184 84 168 96 150 98L30 100C16 96 8 80 8 62Z' fill='${PINK}' stroke='${INK}' stroke-width='9'/><path d='M12 76L186 72' stroke='${PAPER}' stroke-width='7'/><path d='M112 58L132 34L160 56' fill='${POOL}' stroke='${INK}' stroke-width='8'/><path d='M50 58L64 10L104 10L112 56M64 10L92 58' fill='none' stroke='${INK}' stroke-width='9'/><circle cx='94' cy='34' r='10' fill='${INK}'/><path d='M94 46L92 58' stroke='${INK}' stroke-width='16'/></g>`;
export const grain = uri(svg(220, 220, `<filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' seed='4'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 .1  0 0 0 -1.7 .98'/></filter><rect width='220' height='220' filter='url(#g)'/>`, "width='220' height='220'"));
