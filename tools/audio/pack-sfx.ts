// Builds public/sfx: shots.pack (short samples) and loops/*.m4a (seamless ambience), from CC0 recordings in ~/.cache/towmasters-vet/sfx.
// A loop file is: 0.2 s run-up, 1 period, 0.2 s run-out, all periodic, so encoder padding can never be heard.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { lufs, run } from './pack-voice.ts';
import { NEEDED } from '../../src/audio/soundmap.ts';
const SRC = `${homedir()}/.cache/towmasters-vet/sfx/`, R = 44100;
/** Where a sample comes from: fs:<Freesound id> or foley:<name from foley.ts>. Samples not listed are foley of the same name. */
export const SHOTS: Record<string, { src: string; at?: number; max?: number; lufs?: number; f?: string; /** trim the start so that the loudest moment comes this many seconds in */ pre?: number }> = {
  splashBig1: { src: 'fs:442773', lufs: -15, pre: 0.1 }, splashBig2: { src: 'fs:212143', lufs: -15, pre: 0.1 }, splashBig3: { src: 'fs:316744', lufs: -15, pre: 0.1 }, splashMid1: { src: 'fs:398032', pre: 0.08 }, splashMid2: { src: 'fs:398039', pre: 0.08 }, splashMid3: { src: 'fs:390005', max: 2, pre: 0.12 }, splashSmall1: { src: 'fs:321490', lufs: -20 }, splashSmall2: { src: 'fs:319418', lufs: -20 },
  wood1: { src: 'fs:449955', lufs: -16 }, metal2: { src: 'fs:270588' }, whoosh1: { src: 'fs:389590' }, whoosh2: { src: 'fs:719636' }, whoosh3: { src: 'fs:855844' }, eagle: { src: 'fs:39338', max: 4.5, f: 'highpass=f=700' }, horn2: { src: 'fs:437687' },
  thunder1: { src: 'fs:244053', max: 11, lufs: -15 }, thunder2: { src: 'fs:399656', max: 11, lufs: -15 }, thunder3: { src: 'fs:193170', lufs: -15 }, thunderFar: { src: 'fs:712914' }, ice: { src: 'fs:452645', max: 5 }, spray: { src: 'fs:240899' }, shake: { src: 'fs:707374' },
  rock1: { src: 'fs:522099', lufs: -16 }, rock2: { src: 'fs:385938', lufs: -16 }, creak1: { src: 'fs:664929', at: 0, max: 1.3, lufs: -20 }, creak2: { src: 'fs:664929', at: 2, max: 1.3, lufs: -20 }, creak3: { src: 'fs:676987', max: 1.4, lufs: -20 }, creak4: { src: 'fs:664929', at: 3.6, max: 1.5, lufs: -20 }, shipCreak: { src: 'fs:456814', max: 2.4 },
  cart: { src: 'fs:71511', at: 1, max: 1.4 }, dolphin1: { src: 'fs:391317', at: 4.5, max: 2 }, dolphin2: { src: 'fs:391317', at: 12.2, max: 2 }, drones: { src: 'fs:854382', max: 6 }, gullCall1: { src: 'fs:479595', max: 2.6 }, gullCall2: { src: 'fs:861350' }, growl: { src: 'fs:481642', max: 5 }, roar: { src: 'fs:398908', lufs: -15 }, roar2: { src: 'fs:85568', lufs: -15 },
  seal1: { src: 'fs:503658' }, seal2: { src: 'fs:680735', max: 2.2 }, whale: { src: 'fs:684188', max: 7 }, ufo: { src: 'fs:261858', at: 2, max: 6 },
  rampWood: { src: 'fs:845524', at: 4.6, max: 0.9 }, rampMetal: { src: 'fs:348326', at: 7.1, max: 0.9 }, rampStone: { src: 'fs:578488', at: 1, max: 0.9 }, rampIce: { src: 'foley:skateGlide', at: 1.8, max: 0.9 }, rampRubber: { src: 'fs:330248', max: 0.9 }, stickHit: { src: 'foley:sticks', max: 0.22 },
  whLow1: { src: 'foley:whLow1', pre: 0.16 }, whLow2: { src: 'foley:whLow2', pre: 0.16 }, flyby1: { src: 'foley:flyby1', pre: 0.22, max: 1.6 }, flyby2: { src: 'foley:flyby2', pre: 0.22, max: 1.6 }, whSpin: { src: 'foley:whSpin', pre: 0.35 }, cheer1: { src: 'foley:cheer1', pre: 0.9 }, fireWhoosh: { src: 'foley:fireWhoosh', pre: 0.2 },
  slapA: { src: 'fs:335758', at: 0.08, max: 0.7 }, slapB: { src: 'fs:495118' }, slapC: { src: 'fs:679390', at: 0.68, max: 0.33 }, slapD: { src: 'fs:679390', at: 1.08, max: 0.25 }, slapE: { src: 'fs:679390', at: 1.38, max: 0.35 },
  marimba: { src: 'vcsl:marimba-C4', max: 2.5 }, harpC: { src: 'vcsl:harp-C5', max: 3.5 }, churchBell: { src: 'fs:569356', max: 6 },
  boomA: { src: 'foley:boomA', lufs: -16 }, bigdrum1: { src: 'foley:bigdrum1', lufs: -16 }, bigdrum2: { src: 'foley:bigdrum2', lufs: -16 }, explode1: { src: 'foley:explode1', lufs: -14 }, tickKey: { src: 'foley:tickKey', lufs: -22 }, tickWood: { src: 'fs:321083', lufs: -22 }, penCap: { src: 'fs:431492' }, stampA: { src: 'fs:362622' }, stampB: { src: 'fs:362623' }, stampC: { src: 'fs:362624' },
};
/** The piano ride: notes of a real grand (VCSL, CC0), named by MIDI number. */
for (const [m, n] of [[36, 'C1'], [43, 'G1'], [48, 'C2'], [53, 'F2'], [57, 'A2'], [60, 'C3'], [64, 'E3'], [67, 'G3'], [71, 'B3'], [74, 'D4'], [77, 'F4'], [81, 'A4'], [84, 'C5'], [91, 'G5']]) SHOTS['piano' + m] = { src: 'vcsl:piano-' + n, max: 2.6 };
/** Ambience: seamless stereo beds. mode lively = pick the busiest stretch, calm = the steadiest. */
export const BEDS: Record<string, { src: string; len: number; mode?: 'calm' | 'lively'; at?: number; f?: string }> = {
  birds: { src: 'fs:202025', len: 22, mode: 'lively' }, meadow: { src: 'fs:135472', len: 20 }, crickets: { src: 'fs:175020', len: 20 }, frogs: { src: 'fs:32655', len: 22 }, gulls: { src: 'fs:155747', len: 24, mode: 'lively' }, jungle: { src: 'fs:423711', len: 22 }, city: { src: 'fs:237329', len: 24 }, harbor: { src: 'fs:443019', len: 20 },
  desert: { src: 'fs:697217', len: 20 }, arctic: { src: 'fs:675701', len: 22 }, lapping: { src: 'fs:352356', len: 22 }, sea: { src: 'fs:544119', len: 24 }, cave: { src: 'fs:177958', len: 24, mode: 'lively' }, rain: { src: 'fs:157487', len: 18 }, rainHeavy: { src: 'fs:507902', len: 18 }, creek: { src: 'fs:231536', len: 18 }, bedFire: { src: 'foley:bedFire', len: 14 }, bedBar: { src: 'foley:bedBar', len: 14 },
};
/** Loops that follow the game: mono, the seam placed where the sound repeats itself best. */
export const RUNS: Record<string, { src: string; len: number; at?: number; f?: string }> = {
  engSkiff: { src: 'fs:637742', at: 12.8, len: 4 }, engBow: { src: 'fs:454201', at: 22.8, len: 4 }, engV8: { src: 'fs:535038', at: 0, len: 1.8 }, engWake: { src: 'fs:394287', at: 0.2, len: 4 }, engOff: { src: 'fs:232437', at: 48, len: 4 }, engJet: { src: 'fs:547050', at: 8.4, len: 5 }, engDuck: { src: 'fs:35499', at: 13.8, len: 4 },
  railWood: { src: 'fs:845524', at: 4.4, len: 3 }, railMetal: { src: 'fs:348326', at: 7, len: 2.4 }, railStone: { src: 'fs:578488', at: 0.7, len: 3 }, railIce: { src: 'foley:skateGlide', at: 1.5, len: 2.6 }, railPlastic: { src: 'fs:150238', at: 0.3, len: 2.6 }, cartRun: { src: 'fs:101691', at: 0.6, len: 3 },
  bedGale: { src: 'fs:167684', at: 30, len: 9 }, bedWind: { src: 'fs:382591', at: 2, len: 9 }, bedFall: { src: 'fs:383732', at: 5, len: 9 }, bedRush: { src: 'fs:570926', at: 20, len: 9 },
};
export const path = (src: string) => (src.startsWith('fs:') ? SRC + src.slice(3) + '.mp3' : src.startsWith('vcsl:') ? SRC + 'vcsl/' + src.slice(5) + '.wav' : `.scratch/foley/${src.slice(6)}.wav`);
const pcm = (f: string, ch: number, af = 'anull') => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-af', af, '-ac', String(ch), '-ar', String(R), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))); };
const raw = '.scratch/sfx/raw.f32';
const ff = (x: Float32Array, ch: number, args: string[]) => { writeFileSync(raw, Buffer.from(x.buffer, x.byteOffset, x.byteLength)); execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', String(R), '-ac', String(ch), '-i', raw, ...args]); };
const encode = (x: Float32Array, ch: number, out: string, rate: string) => ff(x, ch, ['-c:a', 'aac_at', '-b:a', rate, '-movflags', '+faststart', out]);
mkdirSync('.scratch/sfx', { recursive: true }); mkdirSync('public/sfx/loops', { recursive: true });
const names = [...new Set([...NEEDED, 'creak3', 'creak4', 'thunderFar', ...Object.keys(SHOTS).filter((n) => /^piano\d/.test(n))])].sort(), missing: string[] = [];
const parts: Buffer[] = [], shots: Record<string, [number, number, number]> = {}, loops: Record<string, number> = {}; let off = 0;
const cache: Record<string, [string, number]> = existsSync('.scratch/sfx/cache.json') ? JSON.parse(readFileSync('.scratch/sfx/cache.json', 'utf8')) : {};
for (const name of names) {
  const { src, at = 0, pre = 0, max = 6, lufs: target = -18, f = 'anull' } = SHOTS[name] ?? { src: 'foley:' + name }; if (!existsSync(path(src))) { missing.push(`${name} (${src})`); continue; }
  const out = `.scratch/sfx/${name}.m4a`, spec = JSON.stringify([src, at, max, target, f, ...(pre ? [pre] : [])]); if (cache[name]?.[0] === spec && existsSync(out)) { const buf = readFileSync(out); shots[name] = [off, buf.length, cache[name][1]]; parts.push(buf); off += buf.length; continue; }
  let x = pcm(path(src), 1, f); let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  let a = Math.floor(at * R); while (a < x.length && Math.abs(x[a]) < peak * 0.03) a++; a = Math.max(0, a - 90);
  let head = at ? 400 : 60; if (pre) { let top = 0, i0 = a; for (let i = a; i < x.length; i += 441) { let e = 0; for (let k = i; k < i + 882 && k < x.length; k++) e += x[k] ** 2; if (e > top) { top = e; i0 = i; } } const b0 = i0 - Math.floor(pre * R); if (b0 > a) { a = b0; head = Math.floor(pre * R * 0.7); } }
  let b = Math.min(x.length, a + Math.floor(max * R)); while (b > a + 2000 && Math.abs(x[b - 1]) < peak * 0.006) b--;
  x = x.slice(a, b); const fi = head, fo = Math.min(x.length * 0.3, R * 0.25); for (let i = 0; i < fi && i < x.length; i++) x[i] *= i / fi; for (let i = 0; i < fo; i++) x[x.length - 1 - i] *= (i / fo) ** 1.5;
  const tmp = `.scratch/sfx/${name}.wav`; ff(x, 1, [tmp]);
  const g = target - (await lufs(tmp)); 
  await run(['-nostdin', '-v', 'error', '-y', '-i', tmp, '-af', `volume=${g.toFixed(2)}dB,alimiter=limit=0.7:attack=0.5:release=60:level=0`, '-c:a', 'aac_at', '-b:a', '72k', '-movflags', '+faststart', out]);
  const buf = readFileSync(out); cache[name] = [spec, +(x.length / R).toFixed(2)]; shots[name] = [off, buf.length, cache[name][1]]; parts.push(buf); off += buf.length;
}
/** A loop made from the same recipe before is kept. */
function kept(name: string) { const spec = JSON.stringify(BEDS[name] ?? RUNS[name]), f = `public/sfx/loops/${name}.m4a`; if (cache[name]?.[0] === spec && existsSync(f)) { loops[name] = cache[name][1]; total += statSync(f).size; return true; } return false; }
writeFileSync('public/sfx/shots.pack', Buffer.concat(parts)); let total = off;
function finish(name: string, y: Float32Array, L: number, ch: number, target: number, rate: string) { // run-up + one period + run-out, levelled
  const P = Math.floor(0.2 * R), z = new Float32Array((L + 2 * P) * ch); for (let i = 0; i < L + 2 * P; i++) for (let c = 0; c < ch; c++) z[i * ch + c] = y[((((i - P) % L) + L) % L) * ch + c];
  const tmp = `.scratch/sfx/${name}.wav`; ff(z, ch, ['-c:a', 'pcm_f32le', tmp]); return lufs(tmp).then((l) => { const g = 10 ** ((target - l) / 20); for (let i = 0; i < z.length; i++) z[i] = 0.75 * Math.tanh((z[i] * g) / 0.75); const out = `public/sfx/loops/${name}.m4a`; encode(z, ch, out, rate); loops[name] = +(L / R).toFixed(5); cache[name] = [JSON.stringify(BEDS[name] ?? RUNS[name]), loops[name]]; total += statSync(out).size; });
}
for (const [name, { src, len, mode = 'calm', f = 'highpass=f=40' }] of Object.entries(BEDS)) {
  if (kept(name)) continue;
  if (!existsSync(path(src))) { missing.push(`${name} (${src})`); continue; }
  const ch = 2, x = pcm(path(src), ch, f), n = x.length / ch, X = Math.floor(R * 3), L = Math.min(Math.floor(len * R), n - X - 1), H = R / 10, e: number[] = [];
  for (let i = 0; i + H < n; i += H) { let s = 0; for (let q = 0; q < H * ch; q += 5) s += x[i * ch + q] ** 2; e.push(10 * Math.log10((s * 5) / (H * ch) + 1e-9)); }
  const w = Math.floor((L + X) / H); let best = 0, score = Infinity;
  for (let s = 0; s + w < e.length; s += 2) { let m = 0, v = 0, mx = -99; for (let k = 0; k < w; k++) { m += e[s + k]; mx = Math.max(mx, e[s + k]); } m /= w; for (let k = 0; k < w; k++) v += (e[s + k] - m) ** 2; v = Math.sqrt(v / w); const c = (mode === 'lively' ? -m * 0.5 : v) + Math.max(0, mx - m - 12) * 0.6 + (m < -60 ? 50 : 0); if (c < score) { score = c; best = s; } }
  const a = Math.min(best * H, n - L - X), y = new Float32Array(L * ch);
  for (let i = 0; i < L; i++) for (let c = 0; c < ch; c++) { let v = x[(a + i) * ch + c]; if (i < X) { const t = i / X; v = v * Math.sin((t * Math.PI) / 2) + x[(a + L + i) * ch + c] * Math.cos((t * Math.PI) / 2); } y[i * ch + c] = v; }
  await finish(name, y, L, ch, -20, '88k');
}
for (const [name, { src, at = 0, len, f = 'highpass=f=30' }] of Object.entries(RUNS)) {
  if (kept(name)) continue;
  if (!existsSync(path(src))) { missing.push(`${name} (${src})`); continue; }
  const x = pcm(path(src), 1, f), X = Math.floor(R * (len > 6 ? 1.5 : len < 2 ? 0.12 : 0.3)), a = Math.floor(at * R); let L = Math.min(Math.floor(len * R), x.length - a - X - 1);
  // slide the end until it matches the beginning: no beat or flutter at the seam
  let top = -2, bestL = L; for (let d = 0; d < Math.min(6000, L / 3); d += 6) { let s = 0, p = 0, q = 0; for (let i = 0; i < X; i += 7) { const u = x[a + i], v = x[a + L - d + i]; s += u * v; p += u * u; q += v * v; } const c = s / Math.sqrt(p * q + 1e-12); if (c > top) { top = c; bestL = L - d; } } L = bestL;
  const y = new Float32Array(L), eq = top > 0.5; for (let i = 0; i < L; i++) { let v = x[a + i]; if (i < X) { const t = i / X; v = v * (eq ? t : Math.sin((t * Math.PI) / 2)) + x[a + L + i] * (eq ? 1 - t : Math.cos((t * Math.PI) / 2)); } y[i] = v; }
  await finish(name, y, L, 1, -20, '80k'); console.log(name.padEnd(12), (L / R).toFixed(2), 's  seam match', top.toFixed(2));
}
writeFileSync('.scratch/sfx/cache.json', JSON.stringify(cache)); writeFileSync('public/sfx/sfx.json', JSON.stringify({ shots, loops }) + '\n');
console.log(Object.keys(shots).length, 'shots', Object.keys(loops).length, 'loops', (total / 1e6).toFixed(2), 'MB', missing.length ? '\nMISSING ' + missing.join(', ') : ''); process.exitCode = missing.length ? 1 : 0;
