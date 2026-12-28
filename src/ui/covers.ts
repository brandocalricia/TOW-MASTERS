// Record covers, drawn as two-ink prints in code: every genre and mood has its own motif, every song its own version of it.
import { mulberry32 } from '../core/rng.ts';
import type { Track } from '../audio/playlist.ts';

const INK = '#15193d', PAPER = '#f6f7f2', PINK = '#ff3d68', YELLOW = '#ffdb1f', POOL = '#14b8c4', ORANGE = '#ff8a3c', LILAC = '#b9a5ff', MINT = '#8ff0c8';
type R = () => number;
const hash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; };
const pick = <T>(r: R, a: T[]) => a[Math.floor(r() * a.length)], n = (v: number) => v.toFixed(1), rect = (c: string) => `<path fill="${c}" d="M0 0h100v100H0z"/>`;
/** Halftone in one corner, like a cheap screen print. */
const dots = (r: R, c: string) => { let o = ''; const f = r() < 0.5; for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) { const q = 1 - x / 9 - y / 7; if (q > 0) o += `<circle cx="${n(f ? 100 - x * 6 - 2 : x * 6 + 2)}" cy="${n(y * 6 + 2 + (x % 2) * 3)}" r="${n(q * 2.6)}"/>`; } return `<g fill="${c}" opacity=".4">${o}</g>`; };
const wave = (y: number, amp: number, len: number, off: number) => { let d = `M-5 105V${n(y)}`; for (let x = -5; x <= 105; x += 5) d += `L${x} ${n(y + Math.sin((x + off) / len) * amp)}`; return d + 'V105z'; };
const ART: Record<string, (r: R) => string> = {
  // surf: a sun going down behind curling lines of water
  surf: (r) => { const [sky, sun, a, b] = pick(r, [[YELLOW, PINK, POOL, INK], [PINK, YELLOW, INK, POOL], [MINT, ORANGE, POOL, INK], [ORANGE, PAPER, PINK, INK], [PAPER, PINK, POOL, INK]]), x = 22 + r() * 56, y = 34 + r() * 14, R0 = 16 + r() * 14; let o = rect(sky) + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(R0)}" fill="${sun}"/>` + dots(r, b); const k = 3 + Math.floor(r() * 3), amp = 3 + r() * 6, len = 7 + r() * 9; for (let i = 0; i < k; i++) o += `<path d="${wave(54 + (i * 46) / k, amp, len, r() * 60)}" fill="${[a, PAPER, b][i % 3]}"/>`; return o; },
  // house: quarter-circle tiles, a pattern that repeats like the beat
  house: (r) => { const [bg, a, b, c] = pick(r, [[INK, PINK, POOL, YELLOW], [INK, LILAC, PINK, PAPER], [POOL, INK, YELLOW, PAPER], [PINK, INK, PAPER, YELLOW], [LILAC, INK, PINK, PAPER]]), k = pick(r, [2, 3, 3, 4]), s = 100 / k; let o = rect(bg); for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { const q = Math.floor(r() * 4), f = pick(r, [a, a, b, c]); o += `<g transform="translate(${n(x * s + s / 2)} ${n(y * s + s / 2)}) rotate(${q * 90}) scale(${(s / 100).toFixed(4)})"><path fill="${f}" d="M-50-50H50A100 100 0 0 1-50 50z"/>${r() < 0.4 ? `<path fill="${bg}" d="M-50-50H0A50 50 0 0 1-50 0z"/>` : ''}</g>`; } return o; },
  // punk: ripped diagonals, checks and a bolt
  punk: (r) => { const [bg, a, b] = pick(r, [[YELLOW, INK, PINK], [PINK, INK, YELLOW], [PAPER, INK, PINK], [INK, YELLOW, PINK], [ORANGE, INK, PAPER]]), m = r() < 0.5 ? -1 : 1; const rip = (y: number, h: number, c: string) => { let t = '', d = ''; for (let x = -10; x <= 110; x += 6) { const s = y + (x - 50) * 0.42 * m; t += `L${x} ${n(s + (r() - 0.5) * 8)}`; d = `L${x} ${n(s + h + (r() - 0.5) * 8)}` + d; } return `<path fill="${c}" d="M${(t + d).slice(1)}z"/>`; }; let chk = ''; const cy = r() < 0.5 ? 0 : 80; for (let i = 0; i < 20; i++) if ((i + Math.floor(i / 10)) % 2) chk += `M${(i % 10) * 10} ${cy + Math.floor(i / 10) * 10}h10v10h-10z`;
    const x = 34 + r() * 26; return rect(bg) + rip(26 + r() * 16, 40 + r() * 12, a) + `<path fill="${a}" d="${chk}"/>` + (r() < 0.6 ? `<path fill="${b}" stroke="${bg}" stroke-width="3" d="M${n(x + 16)} 12l-26 42h16l-8 36 32-48h-17l14-30z"/>` : `<g stroke="${b}" stroke-width="11" transform="rotate(${n(r() * 30 - 15)} 50 50)"><path d="M28 28 72 72M72 28 28 72"/></g>`); },
  all: () => rect(INK) + [44, 35, 26].map((q, i) => `<circle cx="50" cy="50" r="${q}" fill="${[PINK, INK, POOL][i]}"/>`).join('') + `<circle cx="50" cy="50" r="13" fill="${YELLOW}"/><circle cx="50" cy="50" r="4" fill="${INK}"/>`,
  liked: () => rect(PINK) + `<path fill="${INK}" d="M53 89C18 62 13 48 13 36c0-12 9-20 19-20 9 0 16 5 21 13 5-8 12-13 21-13 10 0 19 8 19 20 0 12-5 26-40 53z"/><path fill="${YELLOW}" d="M48 84C13 57 8 43 8 31c0-12 9-20 19-20 9 0 16 5 21 13 5-8 12-13 21-13 10 0 19 8 19 20 0 12-5 26-40 53z"/>`,
  own: (r) => rect(pick(r, [POOL, LILAC, ORANGE, MINT])) + `<path fill="${INK}" d="M8 27h84v50H8z"/><path fill="${PAPER}" d="M16 34h68v17H16z"/><circle cx="33" cy="64" r="8" fill="${PAPER}"/><circle cx="67" cy="64" r="8" fill="${PAPER}"/>`,
  chill: () => rect(MINT) + `<circle cx="50" cy="52" r="24" fill="${PINK}"/><path fill="${INK}" d="M0 56h100v44H0z"/><g fill="${MINT}"><path d="M24 62h52v4H24zM32 72h36v4H32zM40 82h20v4H40z"/></g>`,
  sunny: () => rect(POOL) + `<g fill="${YELLOW}">` + Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 50 50)" d="M44 24 50 2l6 22z"/>`).join('') + `<circle cx="50" cy="50" r="23"/></g>`,
  fast: () => rect(YELLOW) + `<g fill="${INK}"><path d="M12 22h50l-5 9H7zM30 42h62l-5 9H25zM4 62h66l-5 9H-1z"/></g><path fill="${PINK}" d="M66 18 96 47 66 76l8-29z"/>`,
  heavy: () => rect(INK) + `<path fill="${PINK}" d="M0 100V62l14-20 12 14L40 14l14 40 12-22 14 30 20-34v72z"/><path fill="${PAPER}" d="M0 100V84l18-14 16 12 14-26 16 26 14-10 22 14v14z"/>`,
  night: () => rect('#2a2f78') + `<circle cx="56" cy="44" r="27" fill="${YELLOW}"/><circle cx="68" cy="36" r="24" fill="#2a2f78"/><g fill="${PAPER}"><circle cx="18" cy="20" r="3"/><circle cx="82" cy="72" r="3"/><circle cx="24" cy="76" r="4"/><circle cx="86" cy="18" r="2"/></g>`,
  funny: () => rect(ORANGE) + `<circle cx="50" cy="50" r="36" fill="${YELLOW}"/><circle cx="37" cy="40" r="6" fill="${INK}"/><path stroke="${INK}" stroke-width="6" d="M56 40h14"/><path fill="${INK}" d="M28 56h44c0 14-9 23-22 23S28 70 28 56z"/><path fill="${PINK}" d="M46 68h18v14c0 11-18 11-18 0z"/>`,
  epic: () => rect(PINK) + `<circle cx="66" cy="30" r="13" fill="${YELLOW}"/><path fill="${INK}" d="M-4 100 40 24l24 42 12-16 30 50z"/><path fill="${PAPER}" d="M40 24 27 47l9-3 5 8 6-9 7 6z"/>`,
};
const inner = (t: Track) => { const r = mulberry32(hash(t.id)); return ART[t.genre] ? ART[t.genre](r) : rect(PAPER) + dots(r, PINK) + `<path fill="${pick(r, [POOL, PINK, YELLOW])}" d="${wave(40 + r() * 20, 10, 14, r() * 50)}"/>`; };
const url = (s: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">${s}</svg>`)}`, made = new Map<string, string>();
export function cover(t: Track): string { let u = made.get(t.id); if (!u) made.set(t.id, (u = url(inner(t)))); return u; }
/** A playlist: its motif, or its first four songs for the player's own. */
export function listCover(id: string, songs: Track[]): string {
  const k = id.slice(id.indexOf(':') + 1), own = id.startsWith('own:'), key = own ? id + songs.slice(0, 4).map((t) => t.id).join('|') : id; let u = made.get(key); if (u) return u;
  const four = own && songs.length > 3 ? songs.slice(0, 4).map((t, i) => `<svg x="${(i % 2) * 50}" y="${i > 1 ? 50 : 0}" width="50" height="50" viewBox="0 0 100 100">${inner(t)}</svg>`).join('') : '';
  made.set(key, (u = url(four || (own && songs.length ? inner(songs[0]) : (ART[own ? 'own' : k] ?? ART.own)(mulberry32(hash(id))))))); return u;
}
