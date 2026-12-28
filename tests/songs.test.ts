import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { GENRES } from '../src/audio/playlist.ts';
type Track = { id: string; genre: string; file: string; title: string; artist: string; album?: string; year: number; seconds: number; bpm?: number; mood: string[]; vocals: boolean; explicit: boolean; licence: string; source: string; bytes: number };
const tracks = JSON.parse(readFileSync('public/music/tracks.json', 'utf8')) as Track[];
// The rules are for the songs that ship. A song the owner adds by hand says "added by owner" and is left alone.
const shipped = tracks.filter((t) => t.licence !== 'added by owner');
const IDS = Object.keys(GENRES), MOODS = ['chill', 'sunny', 'fast', 'heavy', 'night', 'funny', 'epic'];

test('every song in the list has its file', () => {
  for (const t of tracks) { assert.ok(existsSync(`public/music/${t.file}`), t.file); assert.equal(statSync(`public/music/${t.file}`).size, t.bytes, t.file); }
});
test('every song names artist, title, licence, source, year, length and mood', () => {
  for (const t of shipped) {
    assert.ok(t.artist.trim() && t.title.trim() && t.artist !== 'Unknown', t.file);
    assert.ok(['CC0 1.0', 'CC BY 3.0', 'CC BY 4.0'].includes(t.licence), `${t.file} ${t.licence}`);
    assert.match(t.source, /^https?:\/\/\S+$/, t.file);
    assert.ok(t.year > 1960 && t.year < 2022, `${t.file} ${t.year}`);
    assert.ok(t.seconds >= 100 && t.seconds <= 345, `${t.file} ${t.seconds} s`);
    assert.ok(t.mood.length >= 2 && t.mood.length <= 3 && t.mood.every((m) => MOODS.includes(m)), `${t.file} ${t.mood.join()}`);
    assert.ok(IDS.includes(t.genre) && typeof t.vocals === 'boolean' && typeof t.explicit === 'boolean', t.file);
  }
});
test('no song is in twice, and no artist has more than five in a genre', () => {
  assert.equal(new Set(tracks.map((t) => t.id)).size, tracks.length);
  assert.equal(new Set(tracks.map((t) => `${t.artist} ${t.title}`.toLowerCase())).size, tracks.length);
  for (const g of IDS.filter((x) => x === 'house' || tracks.some((t) => t.genre === x))) { assert.ok(shipped.filter((t) => t.genre === g).length >= 35, `${g} has fewer than 35 songs`); const n = new Map<string, number>(); for (const t of shipped) if (t.genre === g) n.set(t.artist, (n.get(t.artist) ?? 0) + 1); assert.ok(Math.max(...n.values()) <= 5, g); }
});
test('the music stays inside its download budget', () => {
  for (const t of tracks) assert.ok(t.bytes < 6e6 || t.licence === 'added by owner', `${t.file} is over 6 MB`);
  const all = shipped.reduce((a, t) => a + t.bytes, 0);
  assert.ok(all <= shipped.length * 3e6 && all <= 1e9, 'songs: at most 3 MB on average and 1,000 MB in all');
});
