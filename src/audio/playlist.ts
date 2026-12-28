// What plays next: playlists, the queue, shuffle, repeat and likes. Pure logic without sound or page, so tests can run it.
export interface Track { id: string; genre: string; file: string; artist: string; title: string; licence: string; source: string; album?: string; year?: number; seconds?: number; bpm?: number; mood?: string[]; vocals?: boolean; explicit?: boolean; bytes?: number }
export type Repeat = 'off' | 'all' | 'one';
export interface OwnList { id: string; name: string; songs: string[] }
/** q: it came from the queue, so the playlist did not move on for it. */
export interface Played { id: string; q: boolean }
/** Everything about music that is saved. */
export interface MusicSave {
  shuffle: boolean; repeat: Repeat; playing: boolean; liked: string[]; lists: OwnList[];
  /** the player's own queue, in the exact order it will play */
  queue: string[];
  /** the playlist being played, its name when it was started, this round's play order, and the round after it */
  from: string; fromName: string; order: string[]; pos: number; after: string[];
  now: Played | null; at: number; past: Played[]; heard: Record<string, string[]>;
}
export type ListKind = 'all' | 'liked' | 'own' | 'genre' | 'mood' | 'artist';
export interface ListInfo { id: string; name: string; kind: ListKind }
export interface ArtistInfo { name: string; songs: string[] }
/** A song that comes after the queue. `n` is its place in the play order, for `jump`. */
export interface Coming { id: string; n: number }

export const newMusic = (): MusicSave => ({ shuffle: true, repeat: 'all', playing: true, liked: [], lists: [], queue: [], from: 'all', fromName: 'All songs', order: [], pos: -1, after: [], now: null, at: 0, past: [], heard: {} });
/** Every genre: the folder in public/music, the name on screen, and its place in the lists. One without songs is not shown. */
export const GENRES: Record<string, string> = { house: 'House and electronic', hiphop: 'Hip-hop', reggae: 'Reggae', rock: 'Rock', punk: 'Skate punk', surf: 'Surf rock' };
const MOODS: Record<string, string> = { chill: 'Chill', sunny: 'Sunny', fast: 'Fast', heavy: 'Heavy', night: 'Night', funny: 'Funny', epic: 'Epic' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), MAX_QUEUE = 500, MAX_LISTS = 100;
const flat = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/-/g, ' ');
export const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 40);

/** Keeps every good field of a saved one. The first version of the game only had `off` and `shuffle`. */
export function repairMusic(raw: unknown): MusicSave {
  const n = newMusic(); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return n; const s = raw as Record<string, any>;
  const ids = (v: unknown, max = 3000): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 240).slice(0, max) : []), uniq = (v: unknown) => [...new Set(ids(v))];
  const played = (v: any): Played | null => (v && typeof v === 'object' && typeof v.id === 'string' ? { id: v.id, q: v.q === true } : null);
  n.shuffle = s.shuffle !== false; if (['off', 'all', 'one'].includes(s.repeat)) n.repeat = s.repeat; n.playing = s.playing !== false; n.liked = uniq(s.liked); n.queue = ids(s.queue, MAX_QUEUE);
  if (Array.isArray(s.lists)) for (const l of s.lists.slice(0, MAX_LISTS)) if (l && typeof l === 'object' && typeof l.id === 'string' && l.id.startsWith('own:') && !n.lists.some((x) => x.id === l.id)) n.lists.push({ id: l.id, name: (typeof l.name === 'string' && cleanName(l.name)) || 'My playlist', songs: uniq(l.songs) });
  if (typeof s.from === 'string' && s.from) { n.from = s.from; n.fromName = typeof s.fromName === 'string' ? s.fromName.slice(0, 60) : 'Playlist'; }
  n.order = ids(s.order); n.after = ids(s.after); if (Number.isInteger(s.pos)) n.pos = Math.max(-1, Math.min(n.order.length - 1, s.pos)); n.now = played(s.now); if (typeof s.at === 'number' && Number.isFinite(s.at) && s.at > 0) n.at = Math.min(s.at, 7200);
  if (Array.isArray(s.past)) n.past = s.past.map(played).filter((x: Played | null): x is Played => !!x).slice(-60);
  if (s.heard && typeof s.heard === 'object' && !Array.isArray(s.heard)) for (const k of Object.keys(s.heard).slice(0, 200)) n.heard[k] = uniq(s.heard[k]);
  return n;
}

export class Player {
  s: MusicSave; tracks: Track[] = []; private byId = new Map<string, Track>(); private rnd: () => number;
  /** Songs that would not load since the page was opened. */
  readonly dead = new Set<string>();
  /** Clean language: songs with swearing are passed over. */
  clean = false; private people: ArtistInfo[] | null = null;
  constructor(s: MusicSave = newMusic(), rnd: () => number = Math.random) { this.s = s; this.rnd = rnd; }

  // ---------- the library
  setLibrary(t: Track[]) {
    this.tracks = t; this.people = null; this.byId = new Map(t.map((x) => [x.id, x])); const s = this.s, has = (id: string) => this.byId.has(id);
    s.queue = s.queue.filter(has); s.past = s.past.filter((x) => has(x.id)); if (s.now && !has(s.now.id)) { s.now = null; s.at = 0; } this.sync();
  }
  track(id: string | undefined | null): Track | null { return (id && this.byId.get(id)) || null; }
  get now(): Track | null { return this.track(this.s.now?.id); }
  /** The playlist has begun. False while it only waits for the playing song to end. */
  get begun(): boolean { const s = this.s; return !!s.now && (!s.now.q || s.pos >= 0); }
  /** Can this song be played? */
  ok(id: string): boolean { const t = this.byId.get(id); return !!t && !(this.clean && t.explicit) && !this.dead.has(id); }
  lists(): ListInfo[] {
    const has = new Set(this.tracks.map((t) => t.genre)), genres = [...Object.keys(GENRES).filter((g) => has.has(g)), ...[...has].filter((g) => !(g in GENRES))], moods = [...new Set(this.tracks.flatMap((t) => t.mood ?? []))], order = Object.keys(MOODS), at = (m: string) => (order.indexOf(m) + order.length + 1) % (order.length + 1);
    return [{ id: 'all', name: 'All songs', kind: 'all' }, { id: 'liked', name: 'Liked songs', kind: 'liked' }, ...this.s.lists.map((l): ListInfo => ({ id: l.id, name: l.name, kind: 'own' })), ...genres.map((g): ListInfo => ({ id: 'genre:' + g, name: GENRES[g] ?? cap(g), kind: 'genre' })), ...moods.sort((a, b) => at(a) - at(b)).map((m): ListInfo => ({ id: 'mood:' + m, name: MOODS[m] ?? cap(m), kind: 'mood' }))];
  }
  info(id: string): ListInfo | null { if (id.startsWith('artist:')) { const name = id.slice(7); return this.tracks.some((t) => t.artist === name) ? { id, name, kind: 'artist' } : null; } return this.lists().find((l) => l.id === id) ?? null; }
  own(id: string): OwnList | undefined { return this.s.lists.find((l) => l.id === id); }
  songs(id: string): string[] {
    const T = this.tracks, k = id.slice(id.indexOf(':') + 1), ids = (t: Track[]) => t.map((x) => x.id);
    return id === 'all' ? ids(T) : id === 'liked' ? this.s.liked.filter((x) => this.byId.has(x)) : id.startsWith('genre:') ? ids(T.filter((t) => t.genre === k)) : id.startsWith('artist:') ? ids(T.filter((t) => t.artist === k)) : id.startsWith('mood:') ? ids(T.filter((t) => t.mood?.includes(k))) : (this.own(id)?.songs.filter((x) => this.byId.has(x)) ?? []);
  }
  /** Everybody in the library, from A to Z. A leading "The" does not count. */
  artists(): ArtistInfo[] {
    if (this.people) return this.people; const m = new Map<string, string[]>(), key = (s: string) => s.replace(/^the\s+/i, ''); for (const t of this.tracks) { const l = m.get(t.artist); if (l) l.push(t.id); else m.set(t.artist, [t.id]); }
    return (this.people = [...m].map(([name, songs]) => ({ name, songs })).sort((a, b) => key(a.name).localeCompare(key(b.name), 'en', { sensitivity: 'base', numeric: true })));
  }
  /** Playlists a search text points at: genres, moods, own playlists and artists. */
  searchLists(text: string): ListInfo[] {
    const w = flat(text).split(/\s+/).filter(Boolean); if (!w.length) return []; const fits = (n: string) => { const f = flat(n), tight = f.replace(/ /g, ''); return w.every((x) => f.startsWith(x) || f.includes(' ' + x)) || (w.length === 1 && w[0].length > 2 && tight.startsWith(w[0])); };
    return [...this.lists().filter((l) => l.kind !== 'all' && l.kind !== 'liked' && fits(l.name)), ...this.artists().filter((a) => fits(a.name)).map((a): ListInfo => ({ id: 'artist:' + a.name, name: a.name, kind: 'artist' }))];
  }
  /** Every word has to be found somewhere in the title, the artist or the album. The name of a genre brings its songs, after all others. */
  search(text: string, ids = this.tracks.map((t) => t.id)): string[] {
    const w = flat(text).split(/\s+/).filter(Boolean);
    const hit = ids.map((id, i) => { const t = this.byId.get(id)!, title = flat(t.title), all = `${title} ${flat(t.artist)} ${flat(t.album ?? '')}`, g = flat(GENRES[t.genre] ?? t.genre), kind = `${g} ${g.replace(/ /g, '')}`; return { id, i, p: w.every((x) => all.includes(x)) ? (title.startsWith(w[0] ?? '') ? 0 : title.includes(w[0] ?? '') ? 1 : 2) : w.every((x) => x.length > 2 && kind.includes(x)) ? 3 : 9 }; });
    return hit.filter((x) => x.p < 9).sort((a, b) => a.p - b.p || a.i - b.i).map((x) => x.id);
  }

  // ---------- the play order of a playlist
  private mix(a: string[]): string[] { const l = a.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  /** Changes a mixed order as little as possible so that no artist plays twice in a row, as long as that can be done. `last`: the song before it. Songs that are passed over keep their place and do not count. */
  private spread(l: string[], last?: string | null): string[] {
    const by = (id: string) => this.byId.get(id)?.artist ?? id, use = l.filter((x) => this.ok(x)), left = new Map<string, number>(), out: string[] = []; let was = last ? by(last) : ''; for (const x of use) left.set(by(x), (left.get(by(x)) ?? 0) + 1);
    while (use.length) { let must = ''; for (const [a, n] of left) if (n * 2 > use.length && a !== was) must = a; let i = must ? use.findIndex((x) => by(x) === must) : use.findIndex((x) => by(x) !== was); if (i < 0) i = 0; const [x] = use.splice(i, 1); was = by(x); left.set(was, left.get(was)! - 1); out.push(x); }
    let k = 0; return l.map((x) => (this.ok(x) ? out[k++] : x));
  }
  /** The songs of the playlist being played. A deleted playlist plays on from its last order. */
  private base(): string[] { const l = this.songs(this.s.from); return l.length || this.info(this.s.from) ? l : [...new Set([...this.s.order, ...this.s.after])].filter((x) => this.byId.has(x)); }
  /** One full round: every song once. With shuffle, songs heard a moment ago do not come first. */
  private round(l: string[], last: string[]): string[] {
    if (!this.s.shuffle) return l.slice(); const k = Math.floor(l.length / 3), late = new Set(last.slice(-k || last.length)), out = this.mix(l.filter((x) => !late.has(x)));
    for (const x of this.mix(l.filter((y) => late.has(y)))) out.splice(Math.min(out.length, k + Math.floor(this.rnd() * (out.length - k + 1))), 0, x); return this.spread(out, last[last.length - 1]);
  }
  private heardOf(id: string): string[] { return (this.s.heard[id] ??= []); }
  /** The songs of this round that were not heard yet. Without repeat the others follow, longest ago first, so the whole playlist still plays. */
  private fresh(l: string[]): string[] { const h = this.heardOf(this.s.from), old = h.filter((x) => l.includes(x)); if (!old.length) return this.round(l, this.s.past.map((x) => x.id)); return [...this.mix(l.filter((x) => !h.includes(x))), ...(this.s.repeat === 'off' ? old : [])]; }
  private plan(first: string | null) {
    const s = this.s, l = this.base();
    if (!s.shuffle) { s.order = l; s.pos = first ? l.indexOf(first) : -1; } else { const f = this.spread(this.fresh(l.filter((x) => x !== first)), first ?? s.now?.id); s.order = first ? [first, ...f] : f; s.pos = first ? 0 : -1; }
    s.after = this.round(l, s.order);
  }
  /** After the library, a playlist or the likes changed: keeps the place and only adds or drops what changed. */
  private sync() {
    const s = this.s, l = this.base(), at = s.order[s.pos];
    if (!s.order.length) { if (l.length) this.plan(null); return; }
    if (!s.shuffle) { let p = l.indexOf(at); if (p < 0 && s.pos >= 0) { const nx = s.order.slice(s.pos + 1).find((x) => l.includes(x)); p = nx ? l.indexOf(nx) - 1 : l.length - 1; } s.order = l; s.pos = p; s.after = l.slice(); return; }
    const has = new Set(l), had = new Set([...s.order, ...s.after]), add = l.filter((x) => !had.has(x)), gone = s.order.slice(0, s.pos + 1).filter((x) => !has.has(x)).length;
    s.order = s.order.filter((x) => has.has(x)); s.pos -= gone; s.after = s.after.filter((x) => has.has(x));
    for (const x of add) for (const [o, from] of [[s.order, s.pos + 1], [s.after, 0]] as [string[], number][]) o.splice(from + Math.floor(this.rnd() * (o.length - from + 1)), 0, x);
    this.respread();
  }
  /** After songs came, went, or are passed over from now on. */
  respread() { const s = this.s; if (!s.shuffle) return; s.order = [...s.order.slice(0, s.pos + 1), ...this.spread(s.order.slice(s.pos + 1), s.now?.id ?? s.order[s.pos])]; s.after = this.spread(s.after, s.pos >= s.order.length - 1 && s.now ? s.now.id : s.order[s.order.length - 1]); }
  private note(id: string) {
    const s = this.s, l = this.base().filter((x) => x === id || this.ok(x)); if (!l.includes(id)) return; const h = this.heardOf(s.from).filter((x) => x !== id && l.includes(x)); h.push(id); s.heard[s.from] = h.length >= l.length ? [] : h;
  }
  private set(id: string, q: boolean, back = false): string {
    const s = this.s; if (s.now && !back) { s.past.push(s.now); if (s.past.length > 60) s.past.shift(); } s.now = { id, q }; s.at = 0; this.note(id);
    if (q) s.order = s.order.filter((x, i) => i <= s.pos || x !== id); // heard already, so the playlist does not bring it again this round
    return id;
  }

  // ---------- playing
  /** Plays a playlist. `song` starts there and carries on after it. Returns the song to start, or null when nothing can be played. */
  start(list: string, o: { song?: string; shuffle?: boolean } = {}): string | null {
    const s = this.s, l = this.songs(list); if (o.shuffle !== undefined) s.shuffle = o.shuffle; if (!l.some((x) => this.ok(x)) || (o.song && !this.ok(o.song))) return null;
    s.from = list; s.fromName = this.info(list)?.name ?? s.fromName; this.plan(o.song && l.includes(o.song) ? o.song : null);
    return o.song ? this.set(o.song, false) : this.step();
  }
  /** This playlist takes over once the playing song and the queue are done. Returns false when nothing in it can be played. */
  startNext(list: string): boolean {
    const s = this.s, l = this.songs(list); if (!l.some((x) => this.ok(x))) return false; s.from = list; s.fromName = this.info(list)?.name ?? s.fromName;
    const id = s.now && l.includes(s.now.id) ? s.now.id : null; this.plan(id); if (s.now) s.now = { id: s.now.id, q: !id }; return true;
  }
  /** The next song of the playlist, without looking at the queue. */
  private step(): string | null {
    const s = this.s;
    for (let r = 0; r < 3; r++) { while (s.pos < s.order.length - 1) { const id = s.order[++s.pos]; if (this.ok(id)) return this.set(id, false); } if (s.repeat === 'off' || !this.turn()) return null; }
    return null;
  }
  /** The next round becomes this one. */
  private turn(): boolean { const s = this.s, l = this.base(); if (!l.length) return false; s.order = s.after.length ? s.after : this.round(l, s.order); s.pos = -1; s.after = this.round(l, s.order); return true; }
  /** The song after this one. `auto`: the song ended by itself, so "repeat one" counts. */
  next(auto = false): string | null {
    const s = this.s; if (auto && s.repeat === 'one' && s.now && this.ok(s.now.id)) { s.at = 0; return s.now.id; }
    while (s.queue.length) { const id = s.queue.shift()!; if (this.ok(id)) return this.set(id, true); }
    return this.step();
  }
  /** What `next` would give, without moving. */
  peek(auto = false): string | null { const s = this.s; if (auto && s.repeat === 'one' && s.now && this.ok(s.now.id)) return s.now.id; return s.queue.find((x) => this.ok(x)) ?? this.coming(1)[0]?.id ?? null; }
  /** The song before this one. The one that was playing comes next again. */
  prev(): string | null {
    const s = this.s; let p = s.past.pop(); while (p && !this.ok(p.id)) p = s.past.pop(); if (!p) return null;
    if (s.now?.q) s.queue.unshift(s.now.id); else s.pos = Math.max(-1, s.pos - 1); this.set(p.id, p.q, true); return p.id;
  }
  /** The end of the playlist was reached with repeat off: play it again from the top. */
  again(): string | null { this.plan(null); return this.step(); }
  /** What the playlist brings after the queue. A queued song is heard before that, so this round does not list it twice. */
  coming(max = 40): Coming[] { const s = this.s, out: Coming[] = [], rest = s.order.slice(s.pos + 1), all = [...rest, ...(s.repeat === 'off' ? [] : s.after)], q = new Set(s.queue); for (let n = 0; n < all.length && out.length < max; n++) if (this.ok(all[n]) && !(n < rest.length && q.has(all[n]))) out.push({ id: all[n], n }); return out; }
  /** Straight to a song from `coming`. The queue stays. */
  jump(n: number): string | null { const s = this.s, left = s.order.length - s.pos - 1; if (n >= left) { this.turn(); s.pos = n - left - 1; } else s.pos += n; return this.step(); }

  // ---------- queue
  add(id: string) { if (this.s.queue.length < MAX_QUEUE) this.s.queue.push(id); }
  addNext(id: string) { this.s.queue.unshift(id); this.s.queue.length = Math.min(this.s.queue.length, MAX_QUEUE); }
  playQueued(i: number): string | null { const id = this.s.queue[i]; if (!id || !this.ok(id)) return null; this.s.queue.splice(i, 1); return this.set(id, true); }
  move(l: string[], from: number, to: number): number { if (from < 0 || from >= l.length) return from; to = Math.max(0, Math.min(l.length - 1, to)); l.splice(to, 0, ...l.splice(from, 1)); return to; }

  // ---------- switches
  setShuffle(v: boolean) { const s = this.s; if (s.shuffle === v) return; const at = s.order[s.pos] ?? null; s.shuffle = v; this.plan(at && this.base().includes(at) ? at : null); }
  setRepeat(r: Repeat) { this.s.repeat = r; }

  // ---------- likes and own playlists
  liked(id: string) { return this.s.liked.includes(id); }
  like(id: string): boolean { const s = this.s, on = !this.liked(id); s.liked = on ? [id, ...s.liked] : s.liked.filter((x) => x !== id); if (s.from === 'liked') this.sync(); return on; }
  create(songs: string[] = []): OwnList | null {
    const L = this.s.lists; if (L.length >= MAX_LISTS) return null; let n = 1; while (L.some((l) => l.name === `My playlist ${n}`)) n++; let k = 1; while (L.some((l) => l.id === 'own:' + k) || this.s.heard['own:' + k] || this.s.from === 'own:' + k) k++;
    const l: OwnList = { id: 'own:' + k, name: `My playlist ${n}`, songs: [...songs] }; L.push(l); return l;
  }
  rename(id: string, name: string) { const l = this.own(id), n = cleanName(name); if (l && n) { l.name = n; if (this.s.from === id) this.s.fromName = n; } }
  /** Puts the songs of an own playlist in place and keeps the music going from the same spot. */
  setSongs(id: string, songs: string[]) { const l = this.own(id); if (!l) return; l.songs = [...new Set(songs)]; if (this.s.from === id) this.sync(); }
  /** Returns what brings it back. */
  remove(id: string): () => void { const L = this.s.lists, i = L.findIndex((l) => l.id === id); if (i < 0) return () => {}; const [l] = L.splice(i, 1); return () => { if (!L.includes(l)) L.splice(Math.min(i, L.length), 0, l); }; }
}
