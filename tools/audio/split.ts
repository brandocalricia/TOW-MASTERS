// Cuts a recorded take into single lines: whisper gives word times, the known script is aligned to them,
// and every cut lands in the longest quiet gap between two lines. Prints lines whose spoken words differ from the script.
//   node tools/audio/split.ts earl-1 [earl-2 ...]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
const MODEL = `${homedir()}/.cache/whisper-cpp/ggml-large-v3-turbo.bin`, SR = 16000;
const NUM: Record<string, string> = { '10': 'ten', '11': 'eleven', '2': 'two', '9': 'nine', '87': 'eightyseven', '30': 'thirty', '1': 'one', '7': 'seven' };
export const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/-/g, '').replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean).map((w) => { const x = w.replace(/'/g, ''); return NUM[x] ?? x; });
const lev = (a: string, b: string) => { const m = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = m[0]; m[0] = i; for (let j = 1; j <= b.length; j++) { const t = m[j]; m[j] = Math.min(m[j] + 1, m[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return m[b.length]; };
mkdirSync('.scratch/lines', { recursive: true });
for (const name of process.argv.slice(2)) {
  const src = `.scratch/takes/${name}.mp3`, wav = `.scratch/takes/${name}.wav`, items = JSON.parse(readFileSync(`.scratch/takes/${name}.json`, 'utf8')) as { id: string; text: string }[];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', String(SR), wav]);
  if (!existsSync(`.scratch/takes/${name}.w.json`)) execFileSync('whisper-cli', ['-m', MODEL, '-l', 'en', '-ml', '1', '-sow', '-oj', '-of', `.scratch/takes/${name}.w`, '-np', '--dtw', 'large.v3.turbo', '-nfa', wav], { stdio: 'ignore' });
  const seg = JSON.parse(readFileSync(`.scratch/takes/${name}.w.json`, 'utf8')).transcription as { text: string; offsets: { from: number; to: number } }[];
  const heard = seg.flatMap((s) => norm(s.text).map((w) => ({ w, a: s.offsets.from / 1000, b: s.offsets.to / 1000 })));
  const want = items.flatMap((it, i) => norm(it.text).map((w) => ({ w, i })));
  // align script words to heard words
  const N = want.length, M = heard.length, C = Array.from({ length: N + 1 }, () => new Float32Array(M + 1));
  const cost = (a: string, b: string) => (a === b ? 0 : Math.min(1.6, 0.3 + (1.5 * lev(a, b)) / Math.max(a.length, b.length)));
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) C[i][j] = i && j ? Math.min(C[i - 1][j - 1] + cost(want[i - 1].w, heard[j - 1].w), C[i - 1][j] + 1, C[i][j - 1] + 1) : i || j;
  const at = new Int32Array(N).fill(-1); for (let i = N, j = M; i > 0 && j > 0;) { if (Math.abs(C[i][j] - C[i - 1][j - 1] - cost(want[i - 1].w, heard[j - 1].w)) < 1e-4) { at[i - 1] = j - 1; i--; j--; } else if (Math.abs(C[i][j] - C[i - 1][j] - 1) < 1e-4) i--; else j--; }
  // loudness in 10 ms steps
  const raw = readFileSync(wav), off0 = raw.indexOf('data') + 8, pcm = new Int16Array(new Uint8Array(raw.subarray(off0, off0 + ((raw.length - off0) & ~1))).buffer), H = SR / 100, E = new Float32Array(Math.floor(pcm.length / H));
  for (let k = 0; k < E.length; k++) { let s = 0; for (let q = 0; q < H; q++) s += pcm[k * H + q] ** 2; E[k] = 10 * Math.log10(s / H / 32768 ** 2 + 1e-9); }
  const peak = [...E].sort((a, b) => b - a)[Math.floor(E.length * 0.05)], quiet = Math.max(-58, peak - 34);
  // speech runs separated by quiet; a dynamic programme deals the runs out to the lines so that the long pauses fall between lines
  const runs: [number, number][] = []; { let st = -1, q = 0; for (let k = 0; k <= E.length; k++) { const loud = k < E.length && E[k] >= quiet; if (loud) { if (st < 0) st = k; q = 0; } else if (st >= 0 && (++q >= 14 || k === E.length)) { if (k - q + 1 - st >= 6) runs.push([st, k - q + 1]); st = -1; q = 0; } } }
  const first = items.map((_, i) => want.findIndex((w) => w.i === i)), R = runs.length, L = items.length;
  const speech = runs.reduce((x, r) => x + r[1] - r[0], 0), chars = items.reduce((x, it) => x + it.text.length + 4, 0);
  const guess = items.map((_, i) => { let n = first[i]; while (n < N - 1 && at[n] < 0) n++; return heard[Math.max(0, at[n])].a * 100; });
  const best = Array.from({ length: L + 1 }, () => new Float64Array(R + 1).fill(1e9)), from = Array.from({ length: L + 1 }, () => new Int32Array(R + 1)); best[0][0] = 0;
  for (let i = 1; i <= L; i++) for (let e = i; e <= R; e++) for (let s = Math.max(i - 1, e - 9); s < e; s++) {
    if (best[i - 1][s] > 1e8) continue;
    let sp = 0, inner = 0; for (let k = s; k < e; k++) { sp += runs[k][1] - runs[k][0]; if (k > s) inner = Math.max(inner, runs[k][0] - runs[k - 1][1]); }
    const exp = ((items[i - 1].text.length + 4) / chars) * speech, gap = s ? runs[s][0] - runs[s - 1][1] : 100;
    const c = best[i - 1][s] + Math.abs(Math.log(sp / exp)) * 1.6 + (inner / 60) ** 2 + (60 / Math.max(8, gap)) * 0.5 + Math.min(4, Math.abs(runs[s][0] - guess[i - 1]) / 100);
    if (c < best[i][e]) { best[i][e] = c; from[i][e] = s; }
  }
  const span: [number, number][] = []; for (let i = L, e = R; i > 0; i--) { const s = from[i][e]; span.unshift([runs[s][0], runs[e - 1][1]]); e = s; }
  const cuts = [0], gaps: number[] = []; for (let i = 1; i < L; i++) { cuts.push(Math.round((span[i - 1][1] + span[i][0]) / 2)); gaps.push((span[i][0] - span[i - 1][1]) / 100); } cuts.push(E.length);
  const files: string[] = [], durs: number[] = [];
  items.forEach((it, i) => {
    const a = Math.max(cuts[i], span[i][0] - 5), b = Math.min(cuts[i + 1], span[i][1] + 14), dur = (b - a) / 100, f = `.scratch/lines/${it.id}.wav`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(a / 100), '-t', String(dur), '-i', src, '-ac', '1', '-ar', '44100', '-af', `afade=t=in:d=0.012,afade=t=out:st=${Math.max(0, dur - 0.06)}:d=0.06`, f]);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-ar', '16000', '-af', 'adelay=300,apad=pad_dur=1', `.scratch/lines/${it.id}.16k.wav`]);
    files.push(`.scratch/lines/${it.id}.16k.wav`); durs.push(dur);
  });
  // hear every cut line again on its own
  execFileSync('whisper-cli', ['-m', MODEL, '-l', 'en', '-otxt', '-np', ...files], { stdio: 'ignore' });
  let bad = 0; const rep: string[] = [], out: Record<string, unknown> = {};
  items.forEach((it, i) => {
    const said = norm(readFileSync(files[i] + '.txt', 'utf8')).join(''), w = norm(it.text).join(''), off = lev(said, w) / w.length;
    out[it.id] = { text: it.text, heard: readFileSync(files[i] + '.txt', 'utf8').trim(), dur: durs[i], off: +off.toFixed(3) };
    const note = [off > 0.15 ? `HEARD "${readFileSync(files[i] + '.txt', 'utf8').trim()}"` : '', durs[i] > 4.6 ? 'LONG' : '', durs[i] < 0.4 ? 'SHORT' : ''].filter(Boolean).join(' ');
    if (note) { bad++; rep.push(`  ${it.id} ${durs[i].toFixed(2)}s "${it.text}" ${note}`); }
  });
  writeFileSync(`.scratch/takes/${name}.heard.json`, JSON.stringify(out, null, 1));
  console.log(`${name}: ${items.length} lines, ${(E.length / 100).toFixed(0)}s, smallest gap ${Math.min(...gaps)}s, longest line ${Math.max(...durs)}s, ${bad} to look at\n${rep.join('\n')}`);
}
