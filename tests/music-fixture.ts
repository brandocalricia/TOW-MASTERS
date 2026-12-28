// Made-up songs for tests only. They are never shipped: the game loads public/music/tracks.json.
import type { Track } from '../src/audio/playlist.ts';
import { mulberry32 } from '../src/core/rng.ts';
const A: Record<string, string[]> = { surf: ['The Salt Lickers', 'Baja Telegraph', 'Los Tremblores', 'Reverb Tank Five', 'Dick Marlin', 'The Undertow Kings', 'Señor Foam', 'Longboard Lucy and the Very Late Breakers'], house: ['Nite Ferry', 'Olive Motor', 'DJ Halfpipe', 'Glass Harbour', 'Kilo Watts', 'Paper Lagoon', 'Sub Marina', 'Mirrorball Repair Service'], punk: ['Kickflip Curfew', 'The Broken Leashes', 'Dad Says No', 'Gutter Swans', '3 Chord Refund', 'Late Fees', 'Skid Row Boat', 'The Unpaid Parking Tickets of 1998'] };
const W1 = ['Wax', 'Low Tide', 'Midnight', 'Chlorine', 'Tow Rope', 'Sunburnt', 'Boardwalk', 'Salt', 'Neon', 'Concrete', 'Paper', 'Lucky', 'Broken', 'Electric', 'Slow'], W2 = ['Riot', 'Shuffle', 'Holiday', 'Machine', 'Getaway', 'Postcard', 'Fever', 'Avenue', 'Parade', 'Ghost', 'Signal', 'Summer (Extended Beach House Version)'], MOOD = ['chill', 'sunny', 'fast', 'heavy', 'night', 'funny', 'epic'];
export function fakeTracks(per = 50): Track[] {
  const r = mulberry32(5), out: Track[] = [], used = new Set<string>();
  for (const genre of ['house', 'surf', 'punk']) for (let i = 0; i < per; i++) {
    let title = ''; do title = `${W1[Math.floor(r() * W1.length)]} ${W2[Math.floor(r() * W2.length)]}`; while (used.has(title)); used.add(title); const id = `${genre}/${title.toLowerCase().replace(/[^a-z]+/g, '-')}.m4a`, m = Math.floor(r() * 7);
    out.push({ id, genre, file: id, title, artist: A[genre][i % 8], year: 2004 + Math.floor(r() * 17), seconds: 105 + Math.floor(r() * 220), mood: [MOOD[m], MOOD[(m + 1 + Math.floor(r() * 5)) % 7]], vocals: r() < 0.6, explicit: genre === 'punk' && i % 9 === 4, licence: 'CC BY 4.0', source: 'test', bytes: 1 });
  } return out;
}
