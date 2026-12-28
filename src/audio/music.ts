// Plays the songs. Two players so that songs overlap instead of cutting. What comes next is decided in playlist.ts.
import { Core, Knob, base } from './core.ts';
import { Player, type MusicSave, type Repeat, type Track } from './playlist.ts';

interface Deck { el: HTMLAudioElement; k: Knob; id: string; off: number }
/** ok, still loading, no songs in the game, the list did not load, the internet is gone, songs fail one after another, playlist finished */
export type MusicState = 'ok' | 'loading' | 'empty' | 'nolist' | 'offline' | 'broken' | 'ended';
/** list: playlists, likes, queue or song changed. play: playing or paused. time: the clock moved. */
export type MusicChange = 'list' | 'play' | 'time';
const OVERLAP = 2.2, EARLY = 14, PATIENCE = 20000;

export class Music {
  readonly player = new Player(); state: MusicState = 'loading';
  private k: Core | null = null; private decks: Deck[] = []; private cur = 0; private filt!: BiquadFilterNode; private fk!: Knob; private shelf!: BiquadFilterNode; private sk!: Knob; private duckK!: Knob;
  private fails = 0; private before = ''; private loading: Promise<Track[]> | null = null; private wait = 0; private open = false; private last: [number, boolean, number, boolean, boolean] = [0, false, 0, false, false]; private ears = new Set<(c: MusicChange) => void>(); private saidT = 0;
  /** A new song started. */
  onTrack: (t: Track) => void = () => {};
  /** Something the player should know, such as a song that was skipped. */
  onNote: (text: string) => void = () => {};
  /** Something changed that has to be saved. */
  onSave: () => void = () => {};

  /** The saved state is used directly and changed in place. */
  use(s: MusicSave) { this.player.s = s; }
  listen(f: (c: MusicChange) => void): () => void { this.ears.add(f); return () => void this.ears.delete(f); }
  /** Call after changing anything in `player`. */
  changed(c: MusicChange = 'list') { if (c !== 'time') this.onSave(); for (const f of this.ears) f(c); }

  get tracks(): Track[] { return this.player.tracks; } get current(): Track | null { return this.player.now; }
  get playing(): boolean { return this.player.s.playing && this.state !== 'ended'; }
  /** Seconds into the song, and its length (0 while unknown). */
  get time(): number { const d = this.deck; return d ? d.el.currentTime || this.player.s.at : this.player.s.at; }
  get length(): number { const d = this.deck?.el.duration ?? 0; return Number.isFinite(d) && d > 0 ? d : this.current?.seconds ?? 0; }
  /** The deck with the current song on it, if it is loaded. */
  private get deck(): Deck | null { const d = this.decks[this.cur]; return d && d.id && d.id === this.player.s.now?.id ? d : null; }

  /** Builds the two players; nothing is fetched or heard before wake(). */
  attach(k: Core) {
    this.k = k; const c = k.c; this.filt = c.createBiquadFilter(); this.filt.type = 'lowpass'; this.filt.frequency.value = 20000; this.filt.Q.value = 0.6; this.shelf = c.createBiquadFilter(); this.shelf.type = 'peaking'; this.shelf.frequency.value = 90; this.shelf.Q.value = 0.7;
    const d = c.createGain(); this.fk = new Knob(c, this.filt.frequency, 0.07); this.sk = new Knob(c, this.shelf.gain, 0.6); this.duckK = new Knob(c, d.gain, 0.12); this.filt.connect(this.shelf).connect(d).connect(k.bus.music);
    this.decks = [0, 1].map((i) => {
      const el = new Audio(); el.preload = 'none'; const g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(el).connect(g).connect(this.filt); const x: Deck = { el, k: new Knob(c, g.gain, 0.25), id: '', off: 0 }, live = () => i === this.cur && !!x.id && x.id === this.player.s.now?.id;
      el.addEventListener('timeupdate', () => { if (live()) this.tick(x); }); el.addEventListener('ended', () => { if (live() && this.playing) this.next(true); }); el.addEventListener('error', () => { if (live() && this.playing && x.el.getAttribute('src')) this.failed(); });
      el.addEventListener('playing', () => { if (!live()) return; clearTimeout(this.wait); this.fails = 0; this.before = ''; if (this.state !== 'ok') { this.state = 'ok'; this.changed('play'); } }); el.addEventListener('loadedmetadata', () => { if (live()) this.changed('time'); });
      return x;
    });
    addEventListener('online', () => { if (this.state === 'offline' || this.state === 'nolist') this.retry(); });
    const m = navigator.mediaSession; if (m) for (const [a, f] of [['play', () => this.play()], ['pause', () => this.pause()], ['nexttrack', () => this.next()], ['previoustrack', () => this.prev()]] as [MediaSessionAction, () => void][]) try { m.setActionHandler(a, f); } catch { /* this browser does not know the key */ }
  }
  /** The player pressed something: from now on music may sound. */
  wake() { if (this.awake) return; this.awake = true; if (this.player.s.playing) this.play(); }
  private awake = false;
  /** Reads the song list. Asking again while it loads gives the same answer; asking after a failure tries again. */
  load(): Promise<Track[]> {
    if (this.tracks.length) return Promise.resolve(this.tracks); this.state = 'loading';
    return (this.loading ??= fetch(base('music/tracks.json')).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); const l = (await r.json()) as Track[]; this.player.setLibrary(l); this.state = l.length ? 'ok' : 'empty'; }).catch(() => { this.state = 'nolist'; }).then(() => { this.loading = null; if (this.player.s.playing) this.play(); this.changed(); return this.tracks; }));
  }

  // ---------- what the menus and keys call
  /** Starts or carries on. */
  play() {
    const p = this.player, s = p.s; s.playing = true; if (!this.k || !this.awake || !this.tracks.length) { this.changed('play'); return; }
    if (this.state === 'ended') { this.state = 'ok'; this.begin(p.again()); return; } const d = this.deck;
    if (d && !d.el.error) { clearTimeout(d.off); d.k.set(1, 0.05); this.go(d); this.watch(); this.changed('play'); } else if (s.now && p.ok(s.now.id)) this.begin(s.now.id, s.at, false); else this.begin(p.next());
  }
  pause() { this.player.s.playing = false; clearTimeout(this.wait); for (const d of this.decks) this.rest(d, 0.04); this.changed('play'); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  next(auto = false) { this.begin(this.player.next(auto)); }
  /** Back to the start of the song, or to the one before when it only just began. */
  prev() { if (this.time > 3) { this.seek(0); return; } const id = this.player.prev(); if (id) this.begin(id); else this.seek(0); }
  playList(id: string, o: { song?: string; shuffle?: boolean } = {}): boolean { if (o.song) this.player.dead.delete(o.song); const x = this.player.start(id, o); if (x) this.begin(x); return !!x; }
  playQueued(i: number) { this.player.dead.delete(this.player.s.queue[i]); const x = this.player.playQueued(i); if (x) this.begin(x); }
  jump(n: number) { this.begin(this.player.jump(n)); }
  seek(sec: number) { const s = this.player.s, d = this.deck, L = this.length; s.at = Math.max(0, L ? Math.min(sec, L - 0.5) : sec); if (d) d.el.currentTime = s.at; if (this.state === 'ended') this.play(); this.changed('time'); this.onSave(); }
  setShuffle(v: boolean) { this.player.setShuffle(v); this.changed(); }
  setRepeat(r: Repeat) { this.player.setRepeat(r); this.changed(); }
  /** After "songs will not load". */
  retry() { this.player.dead.clear(); this.fails = 0; if (!this.tracks.length) { void this.load(); this.changed(); return; } this.state = 'ok'; const s = this.player.s; if (s.now) this.begin(s.now.id, s.at, false); else this.play(); }
  /** The music page is open: play at full strength although the game is paused. */
  listenTo(on: boolean) { this.open = on; this.mix(...this.last); }

  // ---------- the two players
  private go(d: Deck) { void d.el.play().catch((e: Error) => { if (e.name === 'NotSupportedError' && !d.el.error && d === this.deck) this.failed(); }); }
  private put(d: Deck, id: string) { clearTimeout(d.off); if (d.id === id && !d.el.error && d.el.getAttribute('src')) return; const t = this.player.track(id)!; d.id = id; d.el.preload = 'auto'; d.el.src = base('music/' + t.file.split('/').map(encodeURIComponent).join('/')); }
  private rest(d: Deck, tau: number) { d.k.set(0, tau); clearTimeout(d.off); d.off = window.setTimeout(() => d.el.pause(), tau * 5000); }
  private begin(id: string | null, at = 0, fresh = true) {
    const p = this.player, s = p.s; clearTimeout(this.wait);
    if (!id) { for (const d of this.decks) this.rest(d, 0.2); if (this.tracks.length) { this.state = this.fails ? 'broken' : 'ended'; s.at = 0; } this.changed(); return; }
    s.playing = true; this.state = 'ok'; s.at = at; if (!this.k) { this.changed(); return; }
    const old = this.decks[this.cur], near = old.el.duration - old.el.currentTime < OVERLAP + 0.5; if (old.id) this.rest(old, near ? 0.5 : 0.08); this.cur ^= 1; const d = this.decks[this.cur];
    this.put(d, id); if (at || d.el.currentTime) { if (d.el.readyState) d.el.currentTime = at; else if (at) d.el.addEventListener('loadedmetadata', () => { if (d === this.deck) d.el.currentTime = Math.min(at, Math.max(0, d.el.duration - 4)); }, { once: true }); }
    d.k.now(0); d.k.set(1, at ? 0.25 : 0.06); this.go(d); this.watch(); const t = p.now!; if (fresh) this.onTrack(t); if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: 'Tow Masters' }); this.changed();
  }
  /** A song that hangs without an error counts as failed after a while. */
  private watch() { clearTimeout(this.wait); this.wait = window.setTimeout(() => { const d = this.deck; if (d && this.playing && d.el.readyState < 3 && this.k?.c.state === 'running') this.failed(); }, PATIENCE); }
  private tick(d: Deck) {
    const s = this.player.s, t = d.el.currentTime, left = d.el.duration - t; if (d.el.readyState > 0 && !d.el.seeking) s.at = t; const now = performance.now(); if (now - this.saidT > 8000 && this.playing) { this.saidT = now; this.onSave(); } this.changed('time');
    if (!this.playing || !(d.el.duration > 8)) return;
    if (left < EARLY) { const n = this.player.peek(true), o = this.decks[this.cur ^ 1]; if (n && o.id !== n && o.el.paused) { o.el.preload = 'auto'; this.put(o, n); } }
    if (left < OVERLAP) this.next(true);
  }
  private failed() {
    const p = this.player, s = p.s, t = p.now; if (!t) return; clearTimeout(this.wait); if (!this.fails) this.before = JSON.stringify([s.queue, s.order, s.after, s.pos, s.now, s.past]);
    if (navigator.onLine === false) { this.state = 'offline'; this.changed('play'); return; }
    if (++this.fails > 3) { [s.queue, s.order, s.after, s.pos, s.now, s.past] = JSON.parse(this.before); p.dead.clear(); this.state = 'broken'; for (const d of this.decks) this.rest(d, 0.05); this.changed(); return; }
    p.dead.add(t.id); this.onNote(`“${t.title}” did not load, so it was skipped.`); this.next();
  }
  /** under: 0..1 head under water. slow: slow motion. flow: 0..1. talk: driver speaking. pause: menu over the game. */
  mix(under: number, slow: boolean, flow: number, talk: boolean, pause: boolean) {
    const l = this.last; l[0] = under; l[1] = slow; l[2] = flow; l[3] = talk; l[4] = pause; if (!this.k) return; if (this.open) pause = false;
    const m = Math.max(under, slow ? 0.62 : 0, pause ? 0.45 : 0); this.fk.set(20000 * (330 / 20000) ** m, under > 0.5 ? 0.05 : 0.14);
    const f = Math.max(0, (flow - 0.55) / 0.45); this.sk.set(f * 4); this.duckK.set((0.88 + 0.22 * f) * (talk ? 0.5 : 1) * (pause ? 0.7 : 1), talk ? 0.08 : 0.3);
  }
}
