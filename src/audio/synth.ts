// Engine settings, and the playable grand piano (the one instrument that must reach every note, so it is computed).
import type { Core } from './core.ts';

/** One recorded engine per boat. lo/hi: playback rate at cruise and flat out; cut: how bright it is there. */
export interface EngineSpec { loop: string; lo: number; hi: number; gain: number; cut: [number, number]; twin?: number; wash: number }
export const ENGINES: Record<string, EngineSpec> = {
  skiff: { loop: 'engSkiff', lo: 0.95, hi: 1.65, gain: 0.95, cut: [2600, 6500], wash: 0.6 }, bowrider: { loop: 'engBow', lo: 0.9, hi: 1.6, gain: 0.9, cut: [1500, 4200], wash: 0.8 }, eighties: { loop: 'engV8', lo: 1.05, hi: 1.95, gain: 0.95, cut: [1500, 5200], wash: 0.8 },
  wakeboat: { loop: 'engWake', lo: 0.85, hi: 1.45, gain: 1, cut: [900, 2600], wash: 1.3 }, offshore: { loop: 'engOff', lo: 0.85, hi: 1.6, gain: 0.95, cut: [2400, 8000], twin: 1.017, wash: 1 }, hydroplane: { loop: 'engJet', lo: 0.8, hi: 1.45, gain: 0.8, cut: [2500, 8000], wash: 0.7 }, duckboat: { loop: 'engDuck', lo: 1.2, hi: 2, gain: 0.85, cut: [1800, 4200], wash: 0.9 },
};
const S = Math.sin, TAU = Math.PI * 2, E = Math.exp;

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
