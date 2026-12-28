// Sounds made from nothing: engines, rope, bells, menu clicks, piano. Everything is rendered once into short buffers.
import type { Core } from './core.ts';

export interface EngineSpec {
  /** firing pulses in one engine cycle: when (0..1) and how hard */
  fire: [number, number][];
  /** engine cycles per second when the buffer plays at rate 1 */
  cps: number; res: [number, number, number][]; grit: number; jitter: number; drive: number;
  /** playback rate at cruise and flat out, loudness, tone in Hz at cruise and flat out */
  lo: number; hi: number; gain: number; cut: [number, number]; twin?: number; whine?: [number, number]; miss?: number; wash: number;
}
const even = (n: number, hard: number[] = [1]): [number, number][] => Array.from({ length: n }, (_, i) => [i / n, hard[i % hard.length]]);
export const ENGINES: Record<string, EngineSpec> = {
  skiff: { fire: [[0, 1], [0.44, 0.7]], cps: 62, res: [[175, 0.012, 1], [470, 0.006, 0.8], [1350, 0.003, 0.55]], grit: 0.5, jitter: 0.28, drive: 1.6, lo: 0.62, hi: 1.25, gain: 0.8, cut: [1500, 3600], miss: 0.05, wash: 0.6 },
  bowrider: { fire: even(4, [1, 0.85, 0.95, 0.8]), cps: 26, res: [[92, 0.03, 1], [235, 0.012, 0.6], [640, 0.005, 0.28]], grit: 0.22, jitter: 0.1, drive: 1.1, lo: 0.78, hi: 1.55, gain: 0.8, cut: [900, 2600], wash: 0.8 },
  eighties: { fire: [[0, 1], [0.125, 0.55], [0.25, 0.9], [0.36, 0.95], [0.5, 0.6], [0.625, 1], [0.75, 0.5], [0.89, 0.85]], cps: 21, res: [[68, 0.04, 1], [158, 0.018, 0.8], [410, 0.007, 0.45], [1050, 0.003, 0.2]], grit: 0.3, jitter: 0.16, drive: 1.8, lo: 0.75, hi: 1.6, gain: 0.85, cut: [1100, 3400], wash: 0.8 },
  wakeboat: { fire: even(8, [1, 0.7, 0.9, 0.75]), cps: 19, res: [[52, 0.055, 1.2], [116, 0.028, 0.9], [270, 0.01, 0.35]], grit: 0.16, jitter: 0.09, drive: 1.3, lo: 0.78, hi: 1.5, gain: 0.95, cut: [650, 1700], wash: 1.3 },
  offshore: { fire: [[0, 1], [0.12, 0.7], [0.25, 0.95], [0.38, 0.8], [0.5, 0.75], [0.62, 1], [0.75, 0.65], [0.88, 0.9]], cps: 27, res: [[78, 0.035, 1], [205, 0.014, 0.9], [620, 0.006, 0.6], [1850, 0.0025, 0.35]], grit: 0.5, jitter: 0.14, drive: 2.6, lo: 0.72, hi: 1.7, gain: 0.9, cut: [1700, 5200], twin: 1.017, wash: 1 },
  hydroplane: { fire: even(12, [1, 0.96]), cps: 30, res: [[130, 0.02, 0.6], [820, 0.004, 0.4]], grit: 1.1, jitter: 0.2, drive: 1.5, lo: 0.7, hi: 1.55, gain: 0.8, cut: [2200, 7000], whine: [1240, 0.35], wash: 0.7 },
  duckboat: { fire: even(4, [1, 0.6, 0.9, 0.5]), cps: 24, res: [[110, 0.02, 0.7], [690, 0.007, 0.9], [1120, 0.005, 0.8]], grit: 0.12, jitter: 0.12, drive: 2.2, lo: 0.75, hi: 1.45, gain: 0.7, cut: [1500, 3000], wash: 0.9 },
};
export function engineLoop(k: Core, e: EngineSpec, load: number): AudioBuffer {
  const sr = k.c.sampleRate, cycles = 36, n = Math.round((cycles / e.cps) * sr), o = new Float32Array(n), r = k.rnd;
  for (let c = 0; c < cycles; c++) for (const [at, hard] of e.fire) {
    if (e.miss && r() < e.miss) continue;
    const t0 = Math.floor(((c + at + (r() - 0.5) * 0.012 * e.jitter * 8) / cycles) * n), amp = hard * (1 - e.jitter * r()) * (0.7 + 0.3 * load);
    for (const [f, tau, a] of e.res) {
      const w = (2 * Math.PI * f) / sr, m = Math.floor(tau * 5 * sr), aa = a * amp * (f > 300 ? 0.45 + 0.75 * load : 1), dec = Math.exp(-1 / (tau * sr)), k1 = 2 * Math.cos(w) * dec, k2 = dec * dec; let y1 = 0, y2 = -Math.sin(w) / dec, j = (t0 + n) % n;
      for (let i = 0; i < m; i++) { const y = k1 * y1 - k2 * y2; y2 = y1; y1 = y; o[j] += (i < 12 ? (y * i) / 12 : y) * aa; if (++j === n) j = 0; }
    }
    const m = Math.floor(0.012 * sr); let lp = 0; for (let i = 0; i < m; i++) { lp += (r() * 2 - 1 - lp) * 0.35; o[(t0 + i + n) % n] += lp * e.grit * amp * (0.35 + 0.65 * load) * (1 - i / m) ** 2; }
  }
  if (e.whine) { const len = n / sr; for (const [mul, a] of [[1, 1], [2, 0.4], [2.98, 0.25], [0.5, 0.3]]) { const w = (2 * Math.PI * Math.round(e.whine[0] * mul * len)) / n; for (let i = 0; i < n; i++) o[i] += Math.sin(w * i) * a * e.whine[1] * (0.6 + 0.4 * load); } }
  let s = 0; for (let i = 0; i < n; i++) { o[i] = Math.tanh(o[i] * e.drive * (0.8 + load)); s += o[i]; } s /= n; let q = 0; for (let i = 0; i < n; i++) { o[i] -= s; q += o[i] ** 2; }
  const g = 0.2 / Math.sqrt(q / n + 1e-9), b = k.c.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = o[i] * g; return b;
}

type Gen = (t: number, i: number) => number;
function make(k: Core, sec: number, f: Gen, peak = 0.7): AudioBuffer {
  const sr = k.c.sampleRate, n = Math.floor(sec * sr), b = k.c.createBuffer(1, n, sr), d = b.getChannelData(0); let m = 0;
  for (let i = 0; i < n; i++) { const x = f(i / sr, i); d[i] = x; if (Math.abs(x) > m) m = Math.abs(x); }
  const g = peak / (m || 1); for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, i / 40) * Math.min(1, (n - i) / 300); return b;
}
const S = Math.sin, TAU = Math.PI * 2, E = Math.exp;
/** One struck note. bright 0..1 */
const bell = (f: number, t: number, tau: number, bright: number) => S(TAU * f * t) * E(-t / tau) + bright * 0.5 * S(TAU * f * 2.756 * t) * E((-t / tau) * 2.4) + bright * 0.3 * S(TAU * f * 5.4 * t) * E((-t / tau) * 5);

/** Names here share the shots table with the recorded samples. */
export function makeShots(k: Core): Record<string, AudioBuffer> {
  const r = k.rnd, N = () => r() * 2 - 1; let a = 0, b = 0;
  const lp = (x: number, c: number) => (a += (x - a) * c), lp2 = (x: number, c: number) => (b += (x - b) * c), z = () => { a = 0; b = 0; };
  const seq = (notes: number[], step: number, tau: number, bright: number) => (t: number) => { let v = 0; for (let i = 0; i < notes.length; i++) if (t >= i * step) v += bell(notes[i], t - i * step, tau, bright); return v; };
  const o: Record<string, AudioBuffer> = {};
  const add = (name: string, sec: number, f: Gen, peak = 0.7) => { z(); o[name] = make(k, sec, f, peak); };
  add('pop', 0.32, (t) => S(TAU * (62 + 130 * E(-t * 34)) * t) * E(-t * 15) + lp(N(), 0.25) * E(-t * 38) * 0.8, 0.8);
  add('coin', 0.5, (t) => bell(1318.5, t, 0.12, 0.7) * 0.6 + (t > 0.055 ? bell(1975.5, t - 0.055, 0.16, 0.6) : 0), 0.32);
  add('bank', 0.9, seq([783.99, 987.77, 1174.66, 1567.98], 0.055, 0.22, 0.4), 0.34);
  add('perfect', 1.1, (t) => bell(1046.5, t, 0.3, 0.5) + bell(1567.98, t, 0.34, 0.4) * 0.7 + bell(2093, t, 0.25, 0.3) * 0.4 + lp(N(), 0.8) * E(-t * 9) * 0.12, 0.34);
  add('power', 0.9, (t) => { const f = 260 * 2 ** (t * 2.4); return (S(TAU * f * t * 0.62) + 0.4 * S(TAU * f * t * 1.24)) * E(-t * 2.4) * Math.min(1, t * 30) + lp(N(), 0.5) * 0.12 * E(-t * 4); }, 0.4);
  add('shieldpop', 0.6, (t) => S(TAU * (900 - 700 * Math.min(1, t * 9)) * t) * E(-t * 16) + (lp(N(), 0.7) - lp2(a, 0.1)) * E(-t * 13) * 0.7, 0.55);
  add('secret', 2.2, seq([523.25, 659.25, 739.99, 987.77, 1318.5], 0.13, 0.55, 0.35), 0.36);
  add('flowfull', 1.3, (t) => { const f = 330 * 2 ** (Math.min(t, 0.7) * 1.43); return (S(TAU * f * t) + S(TAU * f * 1.5 * t) * 0.5) * Math.min(1, t * 3) * E(-Math.max(0, t - 0.6) * 6) * 0.6 + lp(N(), 0.6) * Math.min(1, t * 1.4) * E(-Math.max(0, t - 0.7) * 8) * 0.3; }, 0.34);
  add('sigrise', 0.8, (t) => lp(N(), 0.06 + 0.8 * t) * Math.min(1, t * 1.8) * E(-Math.max(0, t - 0.6) * 18) + S(TAU * (120 + 420 * t * t) * t) * 0.25 * Math.min(1, t * 2), 0.5);
  add('boom', 1.2, (t) => S(TAU * (38 + 70 * E(-t * 12)) * t) * E(-t * 4) + lp(N(), 0.08) * E(-t * 7) * 1.4, 0.85);
  add('hull', 0.42, (t) => lp(N(), 0.09) * E(-t * 13) * 2.2 + S(TAU * (74 + 40 * E(-t * 25)) * t) * E(-t * 17), 0.8);
  add('thwap', 0.1, (t) => (lp(N(), 0.4) - lp2(a, 0.03)) * E(-t * 60), 0.5);
  for (let q = 1; q <= 4; q++) { // rope: stick and slip, a run of tiny clicks through a woody body
    const len = 0.28 + 0.12 * q, f1 = 310 + 70 * q, f2 = 830 + 90 * q; let ph = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0; const w1 = TAU * f1 / k.c.sampleRate, w2 = TAU * f2 / k.c.sampleRate;
    add('creak' + q, len, (t) => { ph += (38 + 46 * S((t / len) * Math.PI) + 9 * N()) / k.c.sampleRate; let e = 0; if (ph >= 1) { ph -= 1; e = 0.6 + 0.4 * r(); } const v1 = 2 * 0.9965 * Math.cos(w1) * x1 - 0.993 * y1 + e; y1 = x1; x1 = v1; const v2 = 2 * 0.995 * Math.cos(w2) * x2 - 0.99 * y2 + e; y2 = x2; x2 = v2; return (v1 * w1 * 6 + v2 * w2 * 2.4) * S((t / len) * Math.PI) ** 0.6; }, 0.5);
  }
  // menus: marker and paper, dry and quick
  add('ui-move', 0.05, (t) => (lp(N(), 0.5) - lp2(a, 0.12)) * E(-t * 130) + S(TAU * 2100 * t) * E(-t * 170) * 0.4, 0.3);
  add('ui-tick', 0.035, (t) => S(TAU * 3000 * t) * E(-t * 220) + N() * E(-t * 500) * 0.4, 0.24);
  add('ui-ok', 0.16, (t) => S(TAU * (190 + 160 * E(-t * 60)) * t) * E(-t * 32) + (lp(N(), 0.6) - lp2(a, 0.2)) * E(-t * 70) * 0.9, 0.5);
  add('ui-back', 0.17, (t) => (lp(N(), 0.12 + 0.5 * E(-t * 30)) - lp2(a, 0.02)) * S(Math.min(1, t / 0.13) * Math.PI) + S(TAU * (240 - 700 * t) * t) * E(-t * 40) * 0.4, 0.38);
  add('ui-deny', 0.26, (t) => { const g = t % 0.12; return (S(TAU * 118 * t) + 0.5 * S(TAU * 236.7 * t) + 0.3 * S(TAU * 354 * t)) * E(-g * 22); }, 0.42);
  add('ui-unlock', 1.5, seq([392, 523.25, 659.25, 783.99, 1046.5], 0.08, 0.42, 0.45), 0.42);
  add('ui-stamp', 0.3, (t) => S(TAU * (70 + 60 * E(-t * 50)) * t) * E(-t * 22) * 1.3 + (lp(N(), 0.35) - lp2(a, 0.05)) * E(-t * 45), 0.75);
  return o;
}

/** Grand piano: a few struck strings, one every five semitones; the player bends between them. */
export const PIANO_ROOTS = [36, 41, 46, 51, 56, 61, 66, 71, 76, 81, 86];
export function pianoNote(k: Core, midi: number): AudioBuffer {
  const sr = k.c.sampleRate, f0 = 440 * 2 ** ((midi - 69) / 12), sec = Math.min(2.6, 3.4 - midi / 40), n = Math.floor(sr * sec), b = k.c.createBuffer(1, n, sr), d = b.getChannelData(0), B = 0.0004 * 2 ** ((midi - 60) / 16);
  for (let h = 1; h <= 14; h++) {
    const f = f0 * h * Math.sqrt(1 + B * h * h); if (f > 11000) break;
    const amp = (Math.abs(S(Math.PI * h * 0.12)) / h ** 1.05) * E(-h * 0.1), tau = (2.2 * 2 ** ((60 - midi) / 18)) / (1 + 0.42 * (h - 1));
    for (const det of [0.9996, 1.0005]) { const w = (TAU * f * det) / sr, c2 = 2 * Math.cos(w), dc = E(-1 / (tau * sr)), dc2 = dc * dc; let y1 = 0, y2 = -S(w) / dc; for (let i = 0; i < n; i++) { const y = c2 * dc * y1 - dc2 * y2; d[i] += y * amp; y2 = y1; y1 = y; } }
  }
  let lp = 0, m = 0; for (let i = 0; i < n; i++) { if (i < sr * 0.03) { lp += (k.rnd() * 2 - 1 - lp) * 0.2; d[i] += lp * 0.5 * E(-i / (sr * 0.006)); } m = Math.max(m, Math.abs(d[i])); }
  for (let i = 0; i < n; i++) d[i] *= (0.6 / m) * Math.min(1, i / 48) * Math.min(1, (n - i) / (sr * 0.3)); return b;
}
