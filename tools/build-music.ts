// Scans public/music/<genre>/ and writes tracks.json, the song list the game loads.
// Your own songs: drop an mp3, ogg, m4a or wav in a genre folder, named "Artist - Title.mp3", and run this script.
// The facts for each song (artist, licence, year and so on) come from credits.json, by file name.
import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { GENRES } from '../src/audio/playlist.ts';
type Facts = { title?: string; artist?: string; album?: string; year?: number; seconds?: number; bpm?: number; mood?: string[]; vocals?: boolean; explicit?: boolean; licence?: string; source?: string; backup?: boolean };
const root = 'public/music', path = `${root}/credits.json`;
const facts: Record<string, Facts> = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
/** Length in seconds. Without ffmpeg installed it is 0, and the player has to ask the file itself. */
const length = (file: string): number => {
  try { return Math.round(Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))) || 0; } catch { return 0; }
};
const tracks: object[] = [];
for (const genre of Object.keys(GENRES)) {
  if (!existsSync(`${root}/${genre}`)) continue;
  for (const f of readdirSync(`${root}/${genre}`).filter((n) => /\.(mp3|ogg|m4a|wav)$/i.test(n)).sort()) {
    const file = `${genre}/${f}`, c = facts[file] ?? {}, st = statSync(`${root}/${file}`);
    const [a, ...t] = f.replace(/\.[^.]+$/, '').split(' - ');
    tracks.push({
      id: file, genre, file, title: c.title ?? (t.length ? t.join(' - ') : a), artist: c.artist ?? (t.length ? a : 'Unknown'), ...(c.album ? { album: c.album } : {}),
      year: c.year ?? st.mtime.getFullYear(), seconds: c.seconds ?? length(`${root}/${file}`), ...(c.bpm ? { bpm: c.bpm } : {}), mood: c.mood ?? [], vocals: c.vocals ?? true, explicit: c.explicit ?? false,
      licence: c.licence ?? 'added by owner', source: c.source ?? '', ...(c.backup ? { backup: true } : {}), bytes: st.size,
    });
  }
}
writeFileSync(`${root}/tracks.json`, JSON.stringify(tracks, null, 1) + '\n');
console.log(`music: ${tracks.length} tracks`);
