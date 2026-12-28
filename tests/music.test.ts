import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Player, newMusic, repairMusic, type Track } from '../src/audio/playlist.ts';
import { exportCode, importCode, newSave, repair } from '../src/game/save.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { fakeTracks } from './music-fixture.ts';

const lib = (ids: string): Track[] => ids.split('').map((id) => ({ id, genre: 'surf', file: id, artist: 'A' + id, title: 'Song ' + id, licence: '', source: '' }));
const make = (ids = 'abcdefgh', seed = 1, shuffle = false) => { const p = new Player(newMusic(), mulberry32(seed)); p.s.shuffle = shuffle; p.setLibrary(lib(ids)); return p; };
const run = (p: Player, n: number, auto = true) => Array.from({ length: n }, () => p.next(auto)).join('');
const reload = (p: Player, ids = 'abcdefgh', seed = 9) => { const q = new Player(repairMusic(JSON.parse(JSON.stringify(p.s))), mulberry32(seed)); q.setLibrary(lib(ids)); return q; };

test('queued songs play first in exactly their order, then the playlist carries on where it was', () => {
  for (const shuffle of [false, true]) { const p = make('abcdefgh', 3, shuffle); p.start('all', { song: 'b' }); const after = p.coming().map((x) => x.id).filter((x) => !'hdg'.includes(x)); for (const x of 'hdg') p.add(x); assert.equal(run(p, 3), 'hdg'); assert.equal(p.next(), after[0]); }
  const p = make(); p.start('all', { song: 'b' }); p.add('h'); p.add('h'); p.addNext('g'); assert.equal(run(p, 4), 'ghhc');
});
test('shuffle on or off never touches the queue, and neither does another playlist', () => {
  const p = make(); p.start('all'); for (const x of 'gcfa') p.add(x); p.setShuffle(true); p.setShuffle(false); p.setShuffle(true); p.start('genre:surf', { song: 'b' }); assert.equal(p.s.queue.join(''), 'gcfa'); assert.equal(run(p, 4), 'gcfa');
});
test('no song comes twice before the whole playlist was heard: shuffled, restarted, reloaded and with a queue in between', () => {
  for (let seed = 1; seed < 40; seed++) {
    let p = make('abcdefgh', seed, true); const heard = [p.start('all')!]; for (let i = 0; i < 2; i++) heard.push(p.next(true)!); p = reload(p, 'abcdefgh', seed + 50); heard.push(p.next(true)!); heard.push(p.start('all', { shuffle: true })!); const q = p.coming(8).map((x) => x.id).find((x) => !heard.includes(x))!; p.add(q); while (heard.length < 8) heard.push(p.next(true)!);
    assert.equal(new Set(heard).size, 8, `seed ${seed}: ${heard.join('')}`); const second = run(p, 8); assert.equal(new Set(second).size, 8, second);
  }
});
test('a new round does not open with songs from the end of the last one', () => { for (let s = 1; s < 60; s++) { const p = make('abcdefghi', s, true); p.start('all'); const a = p.s.order.join(''), b = p.s.after.join(''); for (const x of a.slice(-3)) assert.ok(b.indexOf(x) >= 3, `${a} then ${b}`); } });
test('repeat off stops at the end, repeat all goes round, repeat one repeats until Next is pressed', () => {
  const p = make('abc'); p.setRepeat('off'); assert.equal(p.start('all', { song: 'b' }), 'b'); assert.equal(p.next(true), 'c'); assert.equal(p.next(true), null); assert.equal(p.again(), 'a');
  p.setRepeat('all'); assert.equal(run(p, 4), 'bcab'); p.setRepeat('one'); assert.equal(run(p, 3), 'bbb'); assert.equal(p.next(false), 'c');
});
test('previous goes back through what was heard, and forward again gives the same songs', () => {
  const p = make(); p.start('all'); p.next(); p.add('g'); p.add('h'); p.next(); assert.equal(p.s.now!.id, 'g'); assert.equal(p.prev(), 'b'); assert.equal(p.prev(), 'a'); assert.equal(p.prev(), null);
  assert.equal(p.s.queue.join(''), 'gh'); assert.equal(run(p, 3), 'ghb');
});
test('peek and the list on screen always tell the truth', () => {
  const p = make('abcdefgh', 7, true); p.start('all'); const r = mulberry32(4);
  for (let i = 0; i < 400; i++) { const k = r(); if (k < 0.2) p.add('abcdefgh'[Math.floor(r() * 8)]); else if (k < 0.25) p.setShuffle(!p.s.shuffle); else if (k < 0.3) p.setRepeat('one'); else if (k < 0.4) p.setRepeat('all'); else if (k < 0.45) p.prev(); const auto = r() < 0.5, want = p.peek(auto), top = p.s.queue[0] ?? p.coming(1)[0]?.id; if (!(auto && p.s.repeat === 'one')) assert.equal(want, top); assert.equal(p.next(auto), want); }
});
test('pressing a song further down starts it and carries on after it', () => {
  const p = make(); p.start('all'); p.add('h'); const c = p.coming(); assert.equal(p.jump(c[3].n), c[3].id); assert.equal(p.s.queue.join(''), 'h'); assert.equal(run(p, 2), 'h' + 'f'); assert.equal(p.playQueued(5), null);
  const q = make('abc'); q.start('all', { song: 'c' }); const d = q.coming(); assert.equal(d.map((x) => x.id).join(''), 'abc'); assert.equal(q.jump(d[1].n), 'b'); assert.equal(q.next(), 'c');
});
test('own playlists: reorder, add and take out while they play', () => {
  const p = make(), l = p.create()!; for (const x of 'cafe') p.setSongs(l.id, [...l.songs, x]); assert.equal(l.songs.join(''), 'cafe'); p.start(l.id, { song: 'a' });
  p.setSongs(l.id, ['c', 'f', 'e']); assert.equal(p.s.now!.id, 'a', 'the playing song stays on'); assert.equal(p.next(), 'f'); p.setSongs(l.id, ['e', 'f', 'b', 'c']); assert.equal(run(p, 3), 'bce');
  p.start(l.id, { song: 'c' }); p.setSongs(l.id, ['e', 'f', 'b']); assert.equal(p.next(), 'e', 'the last one was taken out: from the top');
  p.start(l.id, { shuffle: true }); p.next(); const now = p.s.now!.id, left = p.coming(8).map((x) => x.id)[0]; p.setSongs(l.id, l.songs.filter((x) => x !== now)); assert.equal(p.next(), left);
});
test('a deleted playlist plays on, and undo brings it back in its place', () => {
  const p = make(), a = p.create(['a', 'b', 'c'])!, b = p.create(['d'])!; p.rename(a.id, '  Beach   day '); assert.equal(p.info(a.id)!.name, 'Beach day'); p.start(a.id); const back = p.remove(a.id); assert.equal(p.s.fromName, 'Beach day'); assert.equal(run(p, 4), 'bcab'); back(); assert.deepEqual(p.s.lists.map((l) => l.id), [a.id, b.id]); assert.equal(p.next(), 'c');
});
test('liked songs are a playlist, newest first', () => { const p = make(); p.like('a'); p.like('d'); assert.deepEqual(p.songs('liked'), ['d', 'a']); p.start('liked'); p.like('g'); assert.equal(run(p, 2), 'ag'); p.like('d'); assert.deepEqual(p.songs('liked'), ['g', 'a']); });
test('a genre without songs is not shown, an unknown one gets its own name', () => { const p = make(); assert.deepEqual(p.lists().filter((l) => l.kind === 'genre').map((l) => l.name), ['Surf rock']); p.setLibrary([...lib('ab'), { ...lib('z')[0], genre: 'polka' }]); assert.deepEqual(p.lists().filter((l) => l.kind === 'genre').map((l) => l.name), ['Surf rock', 'Polka']); });
test('shuffle never plays the same artist twice in a row while another one is left, over many rounds', () => {
  for (let seed = 1; seed < 12; seed++) for (const clean of [false, true]) { const p = new Player(newMusic(), mulberry32(seed)); p.clean = clean; p.setLibrary(fakeTracks()); for (const list of ['all', 'genre:reggae', 'genre:punk']) { let was = p.track(p.start(list, { shuffle: true }))!.artist; for (let i = 0; i < p.songs(list).length * 2.5; i++) { const a = p.track(p.next(true))!.artist; assert.notEqual(a, was, `${list}, seed ${seed}, song ${i}`); was = a; } } }
  const q = new Player(newMusic(), mulberry32(3)); q.setLibrary(lib('abcdefg').map((t, i) => ({ ...t, artist: i < 4 ? 'One' : t.artist }))); q.start('all', { shuffle: true }); assert.deepEqual(q.s.order.map((x) => 'abcd'.includes(x)), [true, false, true, false, true, false, true], 'four of seven by one artist: every other song');
});
test('a playlist can take over next: the playing song and the queue come first', () => {
  const p = new Player(newMusic(), mulberry32(4)); p.s.shuffle = false; p.setLibrary(fakeTracks()); const now = p.start('genre:rock')!; const q = p.songs('genre:surf')[3]; p.add(q); assert.ok(p.startNext('genre:reggae')); assert.equal(p.s.now!.id, now); assert.equal(p.next(true), q); const r = p.songs('genre:reggae'); assert.equal(p.next(true), r[0]); assert.equal(p.next(true), r[1]); assert.equal(p.startNext('genre:none'), false);
  p.start('genre:rock'); p.startNext('genre:reggae'); p.next(); assert.equal(p.prev(), p.songs('genre:rock')[0]); assert.equal(p.next(), r[0]);
});
test('artists: from A to Z, each with its songs, as a playlist and in the search', () => {
  const p = new Player(newMusic(), mulberry32(2)); p.setLibrary(fakeTracks()); const a = p.artists(); assert.equal(a.reduce((n, x) => n + x.songs.length, 0), p.tracks.length); assert.ok(a.findIndex((x) => x.name === 'The Broken Leashes') < a.findIndex((x) => x.name === 'Dad Says No')); const id = 'artist:Dad Says No'; assert.equal(p.info(id)!.name, 'Dad Says No'); assert.ok(p.songs(id).every((x) => p.track(x)!.artist === 'Dad Says No')); assert.ok(p.start(id)); assert.equal(p.s.fromName, 'Dad Says No'); assert.equal(p.info('artist:Nobody'), null);
  assert.equal(p.searchLists('dad')[0].id, id); for (const t of ['hip hop', 'hiphop', 'Hip-Hop']) { assert.equal(p.searchLists(t)[0].id, 'genre:hiphop'); assert.ok(p.search(t).length >= p.songs('genre:hiphop').length); }
});
test('songs that fail, and songs with swearing in clean mode, are passed over everywhere', () => {
  const p = make(); p.tracks[2].explicit = true; p.clean = true; p.start('all'); p.dead.add('b'); p.add('c'); p.add('b'); p.add('g'); assert.equal(p.peek(), 'g'); assert.equal(run(p, 2), 'gd'); assert.equal(p.start('all', { song: 'c' }), null); p.clean = false; assert.equal(p.start('all', { song: 'c' }), 'c');
  const q = make('ab'); q.dead.add('a'); q.dead.add('b'); assert.equal(q.start('all'), null); assert.equal(q.next(), null);
});
test('everything survives a reload, also when songs came and went in between', () => {
  const p = make('abcdefgh', 5, true); p.start('all'); p.next(); p.add('c'); p.add('a'); p.like('b'); p.create(['d', 'e']); p.s.at = 61.5; const want = [p.s.queue.join(''), p.coming().map((x) => x.id).join('')], q = reload(p); assert.deepEqual([q.s.queue.join(''), q.coming().map((x) => x.id).join('')], want); assert.equal(q.s.at, 61.5); assert.equal(q.s.now!.id, p.s.now!.id); assert.ok(q.liked('b'));
  const r = reload(p, 'abdefghxyz'); assert.equal(r.s.queue.join(''), 'a'); const ids = [r.s.now!.id, ...r.s.order]; for (const x of 'xyz') assert.ok(ids.includes(x)); assert.ok(!ids.slice(1).includes('c')); assert.equal(repairMusic(JSON.parse(JSON.stringify(p.s))).lists[0].songs.join(''), 'de');
});
test('old and damaged saves still load', () => {
  const old: any = newSave(); old.music = { off: ['surf/x.m4a'], shuffle: false }; const s = repair(old); assert.equal(s.music.shuffle, false); assert.equal(s.music.repeat, 'all'); assert.deepEqual(s.music.lists, []);
  for (const bad of [null, 5, [], { queue: 'x', lists: [null, { id: 1 }, { id: 'own:1', name: 7, songs: [1, 'a', 'a'] }], order: ['a'], pos: 99, now: 'a', at: -4, past: [null], heard: [], repeat: 'maybe' }]) { const m = repairMusic(bad); assert.ok(m.pos < Math.max(1, m.order.length)); assert.equal(m.at, 0); const p = new Player(m); p.setLibrary(lib('abc')); assert.ok(p.start('all')); }
  const n = newSave(); n.music.queue = ['a', 'b']; n.music.liked = ['ü']; assert.deepEqual(importCode(exportCode(n)).music, n.music);
});
test('search finds parts of titles and artists without caring about accents or case; moods and genres become playlists', () => {
  const p = new Player(newMusic(), mulberry32(2)); p.setLibrary(fakeTracks()); assert.equal(p.search('senor FOAM').length, 7); assert.ok(p.search('neon').every((x) => /neon/i.test(p.track(x)!.title))); assert.equal(p.search('zzz').length, 0); assert.equal(p.search('dad says').length, p.search('says dad').length);
  const l = p.lists(); assert.deepEqual(l.map((x) => x.name), ['All songs', 'Liked songs', 'House and electronic', 'Hip-hop', 'Reggae', 'Rock', 'Skate punk', 'Surf rock', 'Chill', 'Sunny', 'Fast', 'Heavy', 'Night', 'Funny', 'Epic']); for (const x of l) if (x.kind === 'mood') assert.ok(p.songs(x.id).length > 5);
});
