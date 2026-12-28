// Streams the songs. Two players so that songs overlap instead of cutting, and a third for previews in the menu.
import { Core, Knob, base } from './core.ts';
import type { Track } from './audio.ts';

interface Deck { el: HTMLAudioElement; g: GainNode; k: Knob }
export class Music {
  private k: Core | null = null; private decks: Deck[] = []; private pre: Deck | null = null; private cur = 0; private filt!: BiquadFilterNode; private fk!: Knob; private shelf!: BiquadFilterNode; private sk!: Knob; private duckK!: Knob; private preT = 0;
  tracks: Track[] = []; current: Track | null = null; private on = new Set<string>(); private shuffle = true; private queue: string[] = []; private playing = false; private paused = false; private previewing = false; private fails = 0; onTrack: (t: Track) => void = () => {};
  attach(k: Core) {
    this.k = k; const c = k.c; this.filt = c.createBiquadFilter(); this.filt.type = 'lowpass'; this.filt.frequency.value = 20000; this.filt.Q.value = 0.6; this.shelf = c.createBiquadFilter(); this.shelf.type = 'peaking'; this.shelf.frequency.value = 90; this.shelf.Q.value = 0.7;
    const d = c.createGain(); this.fk = new Knob(c, this.filt.frequency, 0.07); this.sk = new Knob(c, this.shelf.gain, 0.6); this.duckK = new Knob(c, d.gain, 0.12); this.filt.connect(this.shelf).connect(d).connect(k.bus.music);
    const deck = (out: AudioNode): Deck => { const el = new Audio(); el.preload = 'none'; const g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(el).connect(g).connect(out); return { el, g, k: new Knob(c, g.gain, 0.25) }; };
    this.decks = [deck(this.filt), deck(this.filt)]; this.pre = deck(k.bus.music);
    this.decks.forEach((x, i) => { x.el.addEventListener('timeupdate', () => { if (i === this.cur && this.playing && !this.paused && x.el.duration > 20 && x.el.duration - x.el.currentTime < 2.2) this.next(); }); x.el.addEventListener('ended', () => { if (i === this.cur && this.playing) this.next(); }); x.el.addEventListener('error', () => { if (i === this.cur && this.playing && x.el.getAttribute('src') && ++this.fails < 5) this.next(); }); x.el.addEventListener('playing', () => { this.fails = 0; }); });
    if (this.playing) this.next();
  }
  async load(): Promise<Track[]> { try { this.tracks = ((await (await fetch(base('music/tracks.json'))).json()) as Track[]).map((t) => ({ ...t, on: true })); if (!this.on.size) for (const t of this.tracks) this.on.add(t.id); else for (const t of this.tracks) t.on = this.on.has(t.id); } catch { this.tracks = []; } if (this.playing && this.k && !this.current) this.next(); return this.tracks; }
  setEnabled(ids: string[]) { this.on = new Set(ids); this.queue = this.queue.filter((x) => this.on.has(x)); for (const t of this.tracks) t.on = this.on.has(t.id); if (this.playing && this.current && !this.on.has(this.current.id)) { if (this.on.size) this.next(); else this.fade(); } else if (this.playing && !this.current && this.on.size) this.next(); }
  setShuffle(v: boolean) { this.shuffle = v; this.queue = []; }
  private fade() { for (const d of this.decks) { d.k.set(0); const e = d.el; setTimeout(() => { if (!this.playing || !this.current) e.pause(); }, 900); } this.current = null; }
  private pick(): Track | null {
    const list = this.tracks.filter((t) => this.on.has(t.id)); if (!list.length) return null;
    if (!this.shuffle) { const i = list.findIndex((t) => t.id === this.current?.id); return list[(i + 1) % list.length]; }
    if (!this.queue.length) { this.queue = list.map((t) => t.id); for (let i = this.queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; } if (this.queue[0] === this.current?.id && this.queue.length > 1) this.queue.push(this.queue.shift()!); }
    const id = this.queue.shift(); return list.find((t) => t.id === id) ?? list[0];
  }
  next() {
    this.playing = true; if (!this.k) return; const t = this.pick(); if (!t) { this.fade(); return; }
    const old = this.decks[this.cur]; this.cur ^= 1; const d = this.decks[this.cur]; old.k.set(0, 0.5); setTimeout(() => { if (old !== this.decks[this.cur]) old.el.pause(); }, 2600);
    this.current = t; d.el.src = base('music/' + t.file.split('/').map(encodeURIComponent).join('/')); d.k.now(0); d.k.set(this.paused || this.previewing ? 0 : 1, 0.12); void d.el.play().catch(() => {}); if (this.previewing) d.el.pause(); this.onTrack(t);
  }
  play() { if (this.playing && this.current) { void this.decks[this.cur]?.el.play().catch(() => {}); this.decks[this.cur]?.k.set(1); return; } this.playing = true; if (this.k && this.tracks.length) this.next(); }
  stop() { this.playing = false; if (this.k) this.fade(); }
  preview(id: string | null) {
    const p = this.pre; if (!p) return; clearTimeout(this.preT); const t = id && this.tracks.find((x) => x.id === id);
    if (!t) { this.previewing = false; p.k.set(0, 0.1); setTimeout(() => { if (!this.previewing) p.el.pause(); }, 500); if (this.playing && this.current) { void this.decks[this.cur].el.play().catch(() => {}); this.decks[this.cur].k.set(1); } return; }
    this.previewing = true; const d = this.decks[this.cur]; d.k.set(0, 0.1); setTimeout(() => { if (this.previewing) d.el.pause(); }, 500);
    p.k.now(0); p.el.src = base('music/' + t.file.split('/').map(encodeURIComponent).join('/')); p.el.onloadedmetadata = () => { p.el.currentTime = p.el.duration * 0.3; }; void p.el.play().then(() => p.k.set(0.95, 0.15)).catch(() => {}); this.preT = window.setTimeout(() => this.preview(null), 15000);
  }
  /** under: 0..1 head under water. slow: slow motion. flow: 0..1. talk: driver speaking. pause: menu over the game. */
  mix(under: number, slow: boolean, flow: number, talk: boolean, pause: boolean) {
    if (!this.k) return; const m = Math.max(under, slow ? 0.62 : 0, pause ? 0.45 : 0); this.fk.set(20000 * (330 / 20000) ** m, under > 0.5 ? 0.05 : 0.14);
    const f = Math.max(0, (flow - 0.55) / 0.45); this.sk.set(f * 4); this.duckK.set((0.88 + 0.22 * f) * (talk ? 0.5 : 1) * (pause ? 0.7 : 1), talk ? 0.08 : 0.3);
  }
}
