// Writes every synthesised sound to .scratch/synth/*.wav (no browser needed) so it can be measured or listened to.
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Core } from '../../src/audio/core.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import { ENGINES, engineLoop, makeShots, pianoNote, PIANO_ROOTS } from '../../src/audio/synth.ts';
const SR = 48000, fake = { rnd: mulberry32(77), c: { sampleRate: SR, createBuffer: (_c: number, n: number, sr: number) => { const d = new Float32Array(n); return { getChannelData: () => d, length: n, duration: n / sr }; } } } as unknown as Core;
export function wav(d: Float32Array, rate = SR) { const b = Buffer.alloc(44 + d.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40); d.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); return b; }
mkdirSync('.scratch/synth', { recursive: true });
const rows: string[] = [], put = (name: string, d: Float32Array, ms: number) => { let p = 0, s = 0, bad = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); s += v * v; if (!Number.isFinite(v)) bad++; } writeFileSync(`.scratch/synth/${name}.wav`, wav(d)); rows.push(`${name.padEnd(16)} ${(d.length / SR).toFixed(2)}s peak ${p.toFixed(2)} rms ${Math.sqrt(s / d.length).toFixed(3)} ends ${Math.abs(d[0]).toFixed(3)}/${Math.abs(d[d.length - 1]).toFixed(3)} ${ms.toFixed(0)}ms${bad ? ' BAD ' + bad : ''}`); };
for (const [n, e] of Object.entries(ENGINES)) { // 3 s cruising, then 5 s pulling up to full speed, as the game mixes it
  const t = performance.now(), lo = engineLoop(fake, e, 0.25).getChannelData(0), hi = engineLoop(fake, e, 1).getChannelData(0), ms = performance.now() - t, out = new Float32Array(SR * 8); let a = 0, b = 0, y = 0, y2 = 0;
  for (let i = 0; i < out.length; i++) { const s = i / SR, k = s < 3 ? 0.25 : Math.min(1, 0.25 + (s - 3) * 0.2), load = 0.35 + 0.5 * k, rate = e.lo + (e.hi - e.lo) * k; a = (a + rate) % lo.length; b = (b + rate) % hi.length; const x = lo[a | 0] * Math.sqrt(1 - load) + hi[b | 0] * Math.sqrt(load), c = 1 - Math.exp((-2 * Math.PI * (e.cut[0] + (e.cut[1] - e.cut[0]) * (k * 0.6 + load * 0.4))) / SR); y += (x - y) * c; y2 += (y - y2) * c; out[i] = y2 * e.gain; }
  put('engine-' + n, out, ms);
}
const t0 = performance.now(), shots = makeShots(fake), each = (performance.now() - t0) / Object.keys(shots).length; for (const [n, b] of Object.entries(shots)) put(n, b.getChannelData(0), each);
for (const m of PIANO_ROOTS) { const t = performance.now(), b = pianoNote(fake, m); put('piano' + m, b.getChannelData(0), performance.now() - t); }
console.log(rows.join('\n'));
