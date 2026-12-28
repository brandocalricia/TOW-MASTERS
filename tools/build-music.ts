// Scans public/music/<genre>/ and writes the track list the game loads.
// Drop an mp3/ogg/m4a in a genre folder. Name it "Artist - Title.mp3" and it shows up in the music menu.
import { readdirSync, writeFileSync, existsSync, readFileSync, statSync } from 'node:fs';
const root = 'public/music';
const genres = ['house', 'surf', 'punk'];
const creditsPath = `${root}/credits.json`;
const credits: Record<string, { artist?: string; title?: string; licence?: string; source?: string }> = existsSync(creditsPath) ? JSON.parse(readFileSync(creditsPath, 'utf8')) : {};
const tracks: object[] = [];
for (const genre of genres) {
  if (!existsSync(`${root}/${genre}`)) continue;
  for (const f of readdirSync(`${root}/${genre}`).filter((n) => /\.(mp3|ogg|m4a|wav)$/i.test(n)).sort()) {
    const file = `${genre}/${f}`;
    const [a, ...t] = f.replace(/\.[^.]+$/, '').split(' - ');
    const c = credits[file] ?? {};
    tracks.push({ id: file, genre, file, artist: c.artist ?? (t.length ? a : 'Unknown'), title: c.title ?? (t.length ? t.join(' - ') : a), licence: c.licence ?? 'added by owner', source: c.source ?? '', bytes: statSync(`${root}/${file}`).size });
  }
}
writeFileSync(`${root}/tracks.json`, JSON.stringify(tracks, null, 1) + '\n');
console.log(`music: ${tracks.length} tracks`);
