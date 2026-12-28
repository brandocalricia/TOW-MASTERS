// Makes a built game small enough for the backup host (GitHub Pages allows 1 GB): node tools/backup-site.ts <dist folder> [limit in MB]
// Keeps the songs marked "backup" first, then others, genre by genre in turn, until the limit is reached. Leaves the rest out of the song list too.
// Only for the copy that is built during the deploy; the main site gets every song.
import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
type Song = { genre: string; file: string; bytes: number; backup?: boolean };
/** The songs that fit in `room` bytes. */
export function pick<T extends Song>(songs: T[], room: number): T[] {
  const seat = new Map<string, number>(), turn = new Map<T, number>();
  for (const s of [...songs].sort((a, b) => Number(b.backup ?? false) - Number(a.backup ?? false))) { const n = seat.get(s.genre) ?? 0; seat.set(s.genre, n + 1); turn.set(s, n); }
  const keep = new Set<T>(); let left = room;
  for (const s of [...songs].sort((a, b) => turn.get(a)! - turn.get(b)!)) if (s.bytes <= left) { keep.add(s); left -= s.bytes; }
  return songs.filter((s) => keep.has(s));
}
const size = (dir: string): number => readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(join(dir, e.name)) : statSync(join(dir, e.name)).size), 0);
if (process.argv[1]?.endsWith('backup-site.ts')) {
  const dist = process.argv[2]; if (!dist) throw new Error('Say which built folder.');
  const limit = Number(process.argv[3] ?? 900) * 1e6, list = join(dist, 'music/tracks.json'), songs = JSON.parse(readFileSync(list, 'utf8')) as Song[];
  const total = size(dist), music = songs.reduce((n, s) => n + s.bytes, 0), kept = total <= limit ? songs : pick(songs, limit - (total - music));
  if (!kept.length) throw new Error('No song fits: the game itself is too big for the backup host.');
  const stay = new Set(kept); for (const s of songs) if (!stay.has(s)) rmSync(join(dist, 'music', s.file));
  if (kept.length < songs.length) writeFileSync(list, JSON.stringify(kept) + '\n');
  console.log(`backup site: ${kept.length} of ${songs.length} songs, ${Math.round(size(dist) / 1e6)} MB`);
}
