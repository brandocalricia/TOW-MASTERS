// Turns the raw song downloads into the shipped files, and writes credits.json, tracks.json and the music rows of CREDITS.md.
//   node tools/audio/music.ts            convert what is missing
//   node tools/audio/music.ts --part 1/4   convert a quarter of the list
//   node tools/audio/music.ts --check    measure every shipped file again, change nothing
// The list is tools/audio/songs.json. Raw files go to .scratch/songs/raw/ (fetched from "url" when missing).
// Each song: silence cut at both ends, -14 LUFS, true peak under -1 dB, AAC stereo at about 112 kbit/s.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { MUSIC, musicRows } from './music-rows.ts';
export type Song = { file: string; raw: string; url: string; title: string; artist: string; album?: string; year: number; bpm?: number; mood: string[]; vocals: boolean; explicit: boolean; licence: string; source: string; fade?: number; backup?: boolean };
const RAW = '.scratch/songs/raw/', OUT = 'public/music/', TARGET = -14, PEAK = -1;
const songs: Song[] = JSON.parse(readFileSync('tools/audio/songs.json', 'utf8'));
const run = (args: string[]): string => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status) throw new Error(r.stderr.slice(-400)); return r.stderr; };
const last = (log: string, re: RegExp): number => Number([...log.matchAll(re)].at(-1)?.[1] ?? NaN);
const measure = (file: string): { lufs: number; peak: number; seconds: number } => {
  const log = run(['-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const [h, m, s] = [...log.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].at(-1)!.slice(1).map(Number);
  return { lufs: last(log, /I:\s+(-?[\d.]+) LUFS/g), peak: last(log, /Peak:\s+(-?[\d.]+) dBFS/g), seconds: h * 3600 + m * 60 + s };
};
const cut = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03';

function convert(s: Song): void {
  const src = RAW + s.raw, dst = OUT + s.file, cutFile = `${RAW}${s.raw}.cut.wav`;
  if (!existsSync(src)) { if (!/\.(mp3|ogg|wav|flac|m4a)$/i.test(s.url)) throw new Error(`save the song from ${s.source} as ${src}`); mkdirSync(RAW, { recursive: true }); execFileSync('curl', ['-sfL', '--retry', '3', '-o', src, s.url]); }
  // Cut the silence once and keep the result, then only the loudness steps repeat.
  run(['-v', 'error', '-y', '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-af', `${cut},areverse,${cut},afade=t=in:d=${s.fade ?? 0.06},areverse,afade=t=in:d=0.005`, '-ac', '2', '-ar', '44100', '-c:a', 'pcm_f32le', cutFile]);
  let gain = TARGET - measure(cutFile).lufs, limit = 0.84;
  for (let pass = 0; pass < 10; pass++) {
    // The limiter works at four times the sample rate, so it sees the peaks between samples too.
    run(['-v', 'error', '-y', '-i', cutFile, '-af', `volume=${gain.toFixed(2)}dB,aresample=176400,alimiter=limit=${limit.toFixed(3)}:attack=2:release=60:level=0,aresample=44100`, '-c:a', 'aac_at', '-b:a', '112k', '-movflags', '+faststart', dst]);
    const o = measure(dst), quiet = TARGET - o.lufs;
    if (Math.abs(quiet) <= 0.4 && o.peak <= PEAK) break;
    if (Math.abs(quiet) > 0.4) gain += quiet;
    if (o.peak > PEAK) limit *= 0.88 * 10 ** ((PEAK - o.peak) / 20); // a clear step: AAC adds small peaks of its own
  }
  unlinkSync(cutFile);
}

// "--part 2/4" converts only every fourth song, so four copies can share the work. The last run, without it, writes the lists.
const part = (process.argv[process.argv.indexOf('--part') + 1] ?? '').match(/^(\d+)\/(\d+)$/);
const problems: string[] = [];
for (const [n, s] of songs.entries()) {
  if (part && n % Number(part[2]) !== Number(part[1]) - 1) continue;
  const file = OUT + s.file; mkdirSync(file.replace(/\/[^/]+$/, ''), { recursive: true });
  const fresh = !existsSync(file);
  if (fresh && !process.argv.includes('--check')) { try { convert(s); } catch (e) { problems.push(`${s.file}: ${String(e)}`); continue; } }
  if (fresh || process.argv.includes('--check')) {
    const o = measure(file);
    if (Math.abs(o.lufs - TARGET) > 0.6 || o.peak > PEAK) problems.push(`${s.file}: ${o.lufs} LUFS, peak ${o.peak} dB`);
    if (o.seconds < 100 || o.seconds > 360) problems.push(`${s.file}: ${o.seconds} s long`);
    console.log(`${n + 1}/${songs.length} ${s.file} ${o.lufs} LUFS ${o.peak} dB ${o.seconds.toFixed(0)} s`);
  }
}

if (part) { console.log(problems.join('\n') || 'part done'); process.exit(problems.length ? 1 : 0); }

const facts: Record<string, object> = {};
for (const s of songs) {
  if (!existsSync(OUT + s.file)) continue;
  const seconds = Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', OUT + s.file], { encoding: 'utf8' })));
  const { file, raw: _raw, url: _url, fade: _fade, ...rest } = s;
  facts[file] = { ...rest, seconds };
}
writeFileSync(OUT + 'credits.json', JSON.stringify(facts, null, 1) + '\n');
execFileSync('node', ['tools/build-music.ts'], { stdio: 'inherit' });
const md = readFileSync('CREDITS.md', 'utf8'), from = md.indexOf(MUSIC), to = md.indexOf('\n## ', from + 5);
if (from >= 0) writeFileSync('CREDITS.md', md.slice(0, from) + [MUSIC, ...musicRows()].join('\n') + (to < 0 ? '' : md.slice(to)));
console.log(`${Object.keys(facts).length} songs, ${(songs.reduce((a, s) => a + (existsSync(OUT + s.file) ? statSync(OUT + s.file).size : 0), 0) / 1e6).toFixed(1)} MB`);
if (problems.length) { console.log('PROBLEMS\n' + problems.join('\n')); process.exitCode = 1; }
