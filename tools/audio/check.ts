// Proof table for everything audible: counts, lengths, loudness, peaks, sizes, loop seams. Exit code 1 when something is off.
//   node tools/audio/check.ts
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { driverPacks, pool, run } from './pack-voice.ts';
import { GENRES } from '../../src/audio/playlist.ts';
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8')), MB = (n: number) => (n / 1e6).toFixed(2) + ' MB', bad: string[] = [], T = '.scratch/check/'; mkdirSync(T, { recursive: true });
async function meas(f: string, loops = 0) { const o = await run(['-hide_banner', '-nostats', ...(loops ? ['-stream_loop', String(loops)] : []), '-i', f, '-vn', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-']); return { I: Number([...o.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)![1]), P: Number([...o.matchAll(/Peak:\s+(-?[\d.]+|-inf) dBFS/g)].at(-1)![1]) }; }
/** Measurements at the same time. More would slow the whole computer down. */
const JOBS = 2;
const mid = (a: number[], q = 0.5) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
const row = (...c: (string | number)[]) => console.log(c.map((x, i) => String(x)[i ? 'padStart' : 'padEnd'](i ? 11 : 24)).join(' '));
console.log('VOICES'); row('pack', 'clips', 'median s', 'longest s', 'LUFS min', 'LUFS med', 'LUFS max', 'peak max', 'size');
for (const who of [...['earl', 'randy', 'nigel'].flatMap((d) => Object.keys(driverPacks(d))), 'rider']) {
  const idx = json(`public/voice/${who}.json`) as Record<string, [number, number, number, string]>, buf = readFileSync(`public/voice/${who}.pack`), I: number[] = [], P: number[] = [], ids = Object.keys(idx);
  await pool(ids, JOBS, async (id) => { const f = `${T}${id}.m4a`; writeFileSync(f, buf.subarray(idx[id][0], idx[id][0] + idx[id][1])); const m = await meas(f, 4); I.push(m.I); P.push(m.P); if (m.I < -24 || m.I > -12 || m.P > 0) bad.push(`${id} ${m.I} LUFS peak ${m.P}`); });
  const d = ids.map((i) => idx[i][2]); if (who !== 'rider') { if (Math.max(...d) > (who.includes('wild') ? 6 : 4.6)) bad.push(who + ' has a line of ' + Math.max(...d) + ' s'); }
  row(who, ids.length, mid(d).toFixed(2), Math.max(...d).toFixed(2), Math.min(...I).toFixed(1), mid(I).toFixed(1), Math.max(...I).toFixed(1), Math.max(...P).toFixed(1), MB(buf.length));
}
console.log('\nMUSIC'); row('track', 'genre', 'length', 'LUFS', 'peak', 'licence', 'size'); const tracks = json('public/music/tracks.json') as { file: string; title: string; genre: string; licence: string; bytes: number }[]; let sum = 0; const lines: Record<string, (string | number)[]> = {};
await pool(tracks, JOBS, async (t) => { const f = 'public/music/' + t.file, m = await meas(f), d = Number((await run(['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], 'ffprobe')).trim()); sum += statSync(f).size; if (Math.abs(m.I + 14) > 1.5) bad.push(`${t.file} ${m.I} LUFS`); if (m.P > 0.2) bad.push(`${t.file} peak ${m.P}`); if (statSync(f).size > 6e6 && t.licence !== 'added by owner') bad.push(`${t.file} over 6 MB, a song streams while it plays`); lines[t.file] = [t.title.slice(0, 24), t.genre, `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`, m.I, m.P, t.licence, MB(statSync(f).size)]; });
for (const t of tracks) row(...lines[t.file]); console.log(`${tracks.length} tracks, ${MB(sum)}`); if (sum > 1e9) bad.push('songs are over 1,000 MB in all'); if (sum > tracks.length * 3e6) bad.push(`songs are ${MB(sum / tracks.length)} on average, over 3 MB`); for (const g of new Set(tracks.map((t) => t.genre))) { if (!(g in GENRES)) bad.push(`unknown genre ${g}`); if (tracks.filter((t) => t.genre === g).length < 4) bad.push('too few ' + g); }
console.log('\nLOOPS'); row('loop', 'period s', 'LUFS', 'peak', 'seam', 'size'); const s = json('public/sfx/sfx.json') as { shots: Record<string, [number, number, number]>; loops: Record<string, number> }; let ls = 0;
for (const n of Object.keys(s.loops)) { const f = `public/sfx/loops/${n}.m4a`, m = await meas(f), b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
  // the player jumps from loopEnd to loopStart: compare that jump with the ordinary step between samples nearby
  const e = Math.round((0.2 + s.loops[n]) * 44100), a = Math.round(0.2 * 44100); let step = 0; for (let i = 0; i < 2000; i++) step += Math.abs(x[a + i + 1] - x[a + i]); step /= 2000; const jump = Math.abs(x[a] - x[e - 1]), r = jump / (step + 1e-6); if (r > 12) bad.push(`${n} clicks at the seam (${r.toFixed(1)}x)`); ls += statSync(f).size; row(n, s.loops[n].toFixed(1), m.I, m.P, r.toFixed(1) + 'x', MB(statSync(f).size)); }
const shots = readFileSync('public/sfx/shots.pack'); console.log(`\nSHOTS ${Object.keys(s.shots).length} samples, ${MB(shots.length)}; loops ${MB(ls)}`); for (const [n, [o, l, d]] of Object.entries(s.shots)) { const f = `${T}shot-${n}.m4a`; writeFileSync(f, shots.subarray(o, o + l)); const m = await meas(f, 4); if (m.P > 0.5) bad.push(`${n} peak ${m.P}`); if (d < 0.05) bad.push(n + ' empty'); }
let all = 0; for (const d of ['public/voice', 'public/sfx', 'public/sfx/loops', 'public/music', ...Object.keys(GENRES).map((g) => 'public/music/' + g).filter((d) => existsSync(d))]) for (const f of readdirSync(d)) { const st = statSync(`${d}/${f}`); if (st.isFile()) { all += st.size; if (st.size > 20e6) bad.push(f + ' over 20 MB'); } }
console.log(`everything together ${MB(all)}\n${bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'no problems'}`); process.exitCode = bad.length ? 1 : 0;
