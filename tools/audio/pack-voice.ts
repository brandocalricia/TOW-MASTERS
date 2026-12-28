// Turns the cut lines (.scratch/lines/*.wav) into one pack per speaker: same loudness everywhere, small AAC files glued together
// plus an index { id: [offset, bytes, seconds, text] }. The game loads a pack only when that speaker is needed.
// A driver has seven packs: <who> (lines without swearing), <who>-medium, <who>-clean (their clean twins), <who>-wild-1..4 (Unhinged).
//   node tools/audio/pack-voice.ts [earl randy nigel rider] [wild | plain = only the Unhinged packs | only the others]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LINES } from '../../src/data/lines.ts';
import { WILD_LINES } from '../../src/data/lines-wild.ts';
import { RIDER_VOICES, riderClips } from './rider-take.ts';
export const run = (a: string[], cmd = 'ffmpeg') => new Promise<string>((ok, no) => { const p = spawn(cmd, a, { stdio: ['ignore', 'pipe', 'pipe'] }); let o = ''; p.stderr.on('data', (d) => (o += d)); p.stdout.on('data', (d) => (o += d)); p.on('close', (c) => (c ? no(new Error(a.join(' ') + '\n' + o.slice(-600))) : ok(o))); });
/** Loudness of a short clip: repeated so that even a grunt fills the 400 ms measuring window. */
export async function lufs(f: string) { const o = await run(['-hide_banner', '-stream_loop', '4', '-i', f, '-af', 'ebur128', '-f', 'null', '-']); return Number([...o.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)![1]); }
export async function pool<T>(items: T[], n: number, f: (x: T) => Promise<void>) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await f(items[i++]); })); }
async function build(name: string, items: { id: string; text: string; file?: string }[], target: number, rate = '48k') {
  mkdirSync('.scratch/enc', { recursive: true }); mkdirSync('public/voice', { recursive: true });
  const missing = items.filter((x) => !existsSync(`.scratch/lines/${x.file ?? x.id}.wav`)); if (missing.length) throw new Error('no recording for ' + missing.map((x) => x.id).join(' '));
  const dur: Record<string, number> = {};
  await pool(items, 8, async ({ id, file }) => {
    const w = `.scratch/enc/${id}.wav`, out = `.scratch/enc/${id}.m4a`;
    await run(['-v', 'error', '-y', '-i', `.scratch/lines/${file ?? id}.wav`, '-af', 'highpass=f=85,acompressor=threshold=0.09:ratio=3:attack=6:release=120:makeup=1,equalizer=f=3200:t=q:w=1:g=2', '-ar', '44100', '-ac', '1', w]);
    const g = target - (await lufs(w));
    await run(['-v', 'error', '-y', '-i', w, '-af', `volume=${g.toFixed(2)}dB,aresample=176400,alimiter=limit=${rate === '40k' ? 0.68 : 0.74}:attack=1:release=50:level=0,aresample=44100`, '-map_metadata', '-1', '-c:a', 'aac_at', '-b:a', rate, '-movflags', '+faststart', out]);
    dur[id] = Number((await run(['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], 'ffprobe')).trim());
  });
  const parts: Buffer[] = [], idx: Record<string, [number, number, number, string]> = {}; let off = 0;
  for (const { id, text } of items) { const b = readFileSync(`.scratch/enc/${id}.m4a`); idx[id] = [off, b.length, +dur[id].toFixed(2), text]; parts.push(b); off += b.length; }
  writeFileSync(`public/voice/${name}.pack`, Buffer.concat(parts)); writeFileSync(`public/voice/${name}.json`, JSON.stringify(idx).replaceAll('],"', '],\n"') + '\n');
  console.log(name, items.length, 'clips', (off / 1e6).toFixed(2), 'MB');
}
/** Everything a driver's packs hold: pack name -> clips. */
export function driverPacks(who: string): Record<string, { id: string; text: string }[]> {
  const L = LINES.filter((l) => l.driver === who), W = WILD_LINES.filter((l) => l.driver === who);
  return { [who]: L.filter((l) => l.clean === null).map(({ id, text }) => ({ id, text })), [who + '-medium']: L.filter((l) => l.clean !== null).map(({ id, text }) => ({ id, text })), [who + '-clean']: L.filter((l) => l.clean !== null).map((l) => ({ id: l.id + 'c', text: l.clean! })),
    ...Object.fromEntries([1, 2, 3, 4].map((n) => [`${who}-wild-${n}`, W.filter((l) => l.part === n).map(({ id, text }) => ({ id, text }))])) };
}
if (import.meta.main) { const args = process.argv.slice(2), only = args.includes('wild'), plain = args.includes('plain'), who = args.filter((x) => x !== 'wild' && x !== 'plain');
  for (const w of who.length ? who : ['earl', 'randy', 'nigel', 'rider']) {
    if (w === 'rider') await build('rider', RIDER_VOICES.flatMap((v) => riderClips(v)), -17);
    else for (const [name, items] of Object.entries(driverPacks(w))) { const wild = name.includes('-wild-'); if (wild ? !plain : !only) await build(name, items, -16, wild ? '40k' : '48k'); }
  }
}
