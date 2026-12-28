// Builds public/sfx: shots.pack (short samples) and loops/*.m4a (seamless ambience), from CC0 recordings in ~/.cache/towmasters-vet/sfx.
// A loop file is: 0.2 s run-up, 1 period, 0.2 s run-out, all periodic, so encoder padding can never be heard.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { lufs, run } from './pack-voice.ts';
const SRC = `${homedir()}/.cache/towmasters-vet/sfx/`, R = 44100;
// name: [source id, loudness target, start, longest length, extra filter]
const SHOTS: Record<string, [string, number, number?, number?, string?]> = {
  splashBig1: ['442773', -15], splashBig2: ['212143', -15], splashBig3: ['316744', -15], splashMid1: ['398032', -17], splashMid2: ['398039', -17], splashMid3: ['390005', -17, 0, 2],
  splashSmall1: ['321490', -20], splashSmall2: ['319418', -20], slap1: ['335758', -17], wood1: ['449955', -16], wood2: ['522111', -16], wood3: ['447922', -16], metal1: ['530486', -18], metal2: ['270588', -19],
  whoosh1: ['389590', -20], whoosh2: ['719636', -20], whoosh3: ['855844', -20], loon: ['428077', -22], eagle: ['39338', -22, 0, 4.5, 'highpass=f=700'], horn1: ['616350', -22], horn2: ['437687', -22],
  thunder1: ['244053', -15, 0, 11], thunder2: ['399656', -15, 0, 11], thunder3: ['193170', -15], thunderFar: ['712914', -18], ice: ['452645', -18, 0, 5], cash: ['209578', -18, 0, 2.2], spray: ['240899', -20], shake: ['707374', -21],
};
const LOOPS: Record<string, [string, number, ('calm' | 'lively')?]> = {
  birds: ['202025', 22, 'lively'], meadow: ['135472', 20], crickets: ['175020', 20], frogs: ['32655', 22], gulls: ['155747', 24, 'lively'], jungle: ['423711', 22], city: ['237329', 24], harbor: ['443019', 20],
  desert: ['402710', 20], arctic: ['117136', 22], lapping: ['352356', 22], sea: ['544119', 24], cave: ['177958', 24, 'lively'], rain: ['157487', 18], rainHeavy: ['507902', 18], creek: ['231536', 18], grindWood: ['845524', 3], grindMetal: ['348326', 2.4],
};
const pcm = (f: string, ch: number, af = 'anull') => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-af', af, '-ac', String(ch), '-ar', String(R), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
const encode = (x: Float32Array, ch: number, out: string, rate: string) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', String(ch), '-i', '-', '-c:a', 'aac_at', '-b:a', rate, '-movflags', '+faststart', out], { input: Buffer.from(x.buffer) });
mkdirSync('.scratch/sfx', { recursive: true }); mkdirSync('public/sfx/loops', { recursive: true });
const parts: Buffer[] = [], shots: Record<string, [number, number, number]> = {}, loops: Record<string, number> = {}; let off = 0;
for (const [name, [id, target, at = 0, max = 6, f = 'anull']] of Object.entries(SHOTS)) {
  if (!existsSync(SRC + id + '.mp3')) throw new Error('missing ' + id);
  let x = pcm(SRC + id + '.mp3', 1, f); let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  let a = Math.floor(at * R); while (a < x.length && Math.abs(x[a]) < peak * 0.03) a++; a = Math.max(0, a - 90);
  let b = Math.min(x.length, a + Math.floor(max * R)); while (b > a + 2000 && Math.abs(x[b - 1]) < peak * 0.006) b--;
  x = x.slice(a, b); const fo = Math.min(x.length * 0.3, R * 0.25); for (let i = 0; i < 60; i++) x[i] *= i / 60; for (let i = 0; i < fo; i++) x[x.length - 1 - i] *= (i / fo) ** 1.5;
  const tmp = `.scratch/sfx/${name}.wav`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', tmp], { input: Buffer.from(x.buffer) });
  const g = target - (await lufs(tmp)); const out = `.scratch/sfx/${name}.m4a`;
  await run(['-v', 'error', '-y', '-i', tmp, '-af', `volume=${g.toFixed(2)}dB,alimiter=limit=0.8:attack=1:release=60:level=0`, '-c:a', 'aac_at', '-b:a', '80k', '-movflags', '+faststart', out]);
  const buf = readFileSync(out); shots[name] = [off, buf.length, +(x.length / R).toFixed(2)]; parts.push(buf); off += buf.length;
}
writeFileSync('public/sfx/shots.pack', Buffer.concat(parts));
let total = off;
for (const [name, [id, len, mode = 'calm']] of Object.entries(LOOPS)) {
  const grind = name.startsWith('grind'), ch = grind ? 1 : 2, x = pcm(SRC + id + '.mp3', ch, grind ? 'highpass=f=90' : 'highpass=f=40'), n = x.length / ch, X = Math.floor(R * (grind ? 0.35 : 3)), L = Math.min(Math.floor(len * R), n - X - 1);
  // pick the steadiest (or the busiest) stretch
  const H = R / 10, e: number[] = []; for (let i = 0; i + H < n; i += H) { let s = 0; for (let q = 0; q < H * ch; q += 5) s += x[i * ch + q] ** 2; e.push(10 * Math.log10((s * 5) / (H * ch) + 1e-9)); }
  const w = Math.floor((L + X) / H); let best = 0, score = Infinity;
  for (let s = 0; s + w < e.length; s += 2) { let m = 0, v = 0, mx = -99; for (let k = 0; k < w; k++) { m += e[s + k]; mx = Math.max(mx, e[s + k]); } m /= w; for (let k = 0; k < w; k++) v += (e[s + k] - m) ** 2; v = Math.sqrt(v / w); const c = (mode === 'lively' ? -m * 0.5 : v) + Math.max(0, mx - m - 12) * 0.6 + (m < -60 ? 50 : 0) - (grind ? m * 0.4 : 0); if (c < score) { score = c; best = s; } }
  const a = Math.min(best * H, n - L - X), y = new Float32Array(L * ch);
  for (let i = 0; i < L; i++) for (let c = 0; c < ch; c++) { let v = x[(a + i) * ch + c]; if (i < X) { const t = i / X; v = v * Math.sin((t * Math.PI) / 2) + x[(a + L + i) * ch + c] * Math.cos((t * Math.PI) / 2); } y[i * ch + c] = v; }
  const P = Math.floor(0.2 * R), z = new Float32Array((L + 2 * P) * ch); for (let i = 0; i < L + 2 * P; i++) for (let c = 0; c < ch; c++) z[i * ch + c] = y[((((i - P) % L) + L) % L) * ch + c];
  const tmp = `.scratch/sfx/${name}.wav`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', String(ch), '-i', '-', '-c:a', 'pcm_f32le', tmp], { input: Buffer.from(z.buffer) });
  const g = 10 ** ((-20 - (await lufs(tmp))) / 20); let pk = 0; for (let i = 0; i < z.length; i++) { z[i] = Math.tanh(z[i] * g * 1.1) / 1.1; pk = Math.max(pk, Math.abs(z[i])); }
  const out = `public/sfx/loops/${name}.m4a`; encode(z, ch, out, grind ? '96k' : '88k'); loops[name] = +(L / R).toFixed(4); total += statSync(out).size;
  console.log(name.padEnd(11), 'from', (a / R).toFixed(1), 's', (L / R).toFixed(1), 's peak', pk.toFixed(2));
}
writeFileSync('public/sfx/sfx.json', JSON.stringify({ shots, loops }) + '\n');
console.log(Object.keys(shots).length, 'shots', Object.keys(loops).length, 'loops', (total / 1e6).toFixed(2), 'MB');
