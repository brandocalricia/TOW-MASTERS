// Riding online, seen from the game: the account on this computer, what the party is doing, and starting and ending shared rides.
// The menus read from here and call it; it never draws anything itself.
import { Online, type Account, type Answer, type Hooks } from '../net/client.ts';
import { NO_ACCOUNT, WHY } from '../net/lobby.ts'; import type { Card, Kit, Note, Notice, RoomState, Seat } from '../net/lobby.ts';
import type { Mode, Place } from '../net/match.ts';
import { NetRide } from '../net/ride.ts';
import { gearOf } from '../net/kit.ts';
import { tune } from '../data/stats.ts';
import { newGhost } from './game.ts';
import type { Ghost } from '../render/types.ts';
import type { OthersMode } from '../render/ghostFade.ts';
import type { Payout } from './progress.ts';
import type { Store } from './save.ts';
import type { App } from './app.ts';

const calmOf = (k: Kit) => { const g = gearOf(k); return g ? tune(g.ride, g.boat).laneSwell : 0; };
const KEY = 'tm.online', RECENT = 'tm.online.recent', ROOM = 'tm.online.room', LIVE = 'https://tow-masters.brandocalricia.workers.dev';
/** One colour per place in the room. They differ in brightness too, so they can be told apart without seeing colours. */
export const COLOURS = [0x3d7dff, 0xffe14a, 0xff6a3d, 0x9dffe0] as const;
/** A name as it stands during and after a ride: a bot is always marked. */
export const called = (s: { name: string; bot?: boolean }) => (s.bot ? `${s.name} (bot)` : s.name);
export const css = (slot: number) => '#' + COLOURS[slot & 3].toString(16).padStart(6, '0');
/** The page's own host when it has the server, else the one that does (GitHub Pages, a local file server). */
export const serverOf = (l: { origin: string; hostname: string }) => (/(^|\.)workers\.dev$|^localhost$|^127\.0\.0\.1$/.test(l.hostname) ? l.origin : LIVE);

/** Started as a program of its own (tools/play-windows.ts): its address means nothing to anybody else, so links for friends lead to the web page. */
export const isApp = (l: { search: string } = location) => new URLSearchParams(l.search).has('app');
const shareAt = () => (isApp() ? `${LIVE}/` : `${location.origin}${location.pathname}`);

/** off: no shared ride. loading: the map is being built. ready: waiting for the others. riding. done: the results are out. */
export type Stage = 'off' | 'loading' | 'ready' | 'riding' | 'done';
export interface Row { slot: number; name: string; colour: string; me: boolean; team: 0 | 1; score: number; /** open combo, not counted yet */ plus: number; out: boolean; here: boolean; bot: boolean; place: number }
export interface Line { from: string; id: string; text: string; at: number; mine: boolean }
export interface Recent { id: string; name: string; tag: string; at: number }
/** What the menus hear about. change: anything; say: a short line for the player. */
export interface News { change?(): void; say?(text: string, bad: boolean): void; notice?(n: Notice): void; chat?(l: Line): void; note?(from: string, n: Note): void; history?(who: string, more: boolean): void; emote?(slot: number, n: number): void; trick?(slot: number, name: string, pts: number): void; fall?(slot: number): void; out?(slot: number, left: number): void }

export class NetPlay {
  readonly on: Online; stage: Stage = 'off'; ride: NetRide | null = null; places: Place[] | null = null; sides: [number, number] | null = null; pay: Payout | null = null; mode: Mode = 'trick';
  /** party chat, newest last */ readonly chat: Line[] = []; /** messages with friends, by their id, oldest first */ readonly notes = new Map<string, Note[]>(); /** more older ones on the server */ readonly older = new Map<string, boolean>(); /** a party code from an invite link */ wanted = ''; /** Name#1234 from a friend link */ wantedFriend = '';
  private ghosts: Ghost[] = []; private readonly app: App; private readonly store: Store; private readonly ears = new Set<News>(); private key = ''; private follow = -1; private outAt = 0;
  constructor(app: App, store: Store, link: { origin: string; hostname: string; search: string } = location) {
    this.app = app; this.store = store; let acc: Account | null = null; try { acc = JSON.parse(store.getItem(KEY) ?? 'null') as Account | null; } catch { /* damaged: sign up again or use the recovery code */ }
    const code = new URLSearchParams(link.search).get('party')?.toUpperCase() ?? ''; if (/^[A-Z]{5}$/.test(code)) this.wanted = code;
    const pal = /^(.{3,16})-(\d{4,6})$/u.exec(new URLSearchParams(link.search).get('friend')?.trim() ?? ''); if (pal) this.wantedFriend = `${pal[1]}#${pal[2]}`;
    this.on = new Online(serverOf(link), acc && acc.id && acc.key ? acc : null, () => this.kit());
    const hooks: Hooks & { card(id: string, c: Card | null): void } = {
      change: () => { const me = this.on.me, acc = this.on.account; if (me && acc && (me.name !== acc.name || me.tag !== acc.tag)) { this.on.account = { ...acc, name: me.name, tag: me.tag }; this.keep(); } /* a new name: what is kept here, the friend link and the recovery text go by it */ this.homecoming(); this.partyFirst(); this.hunt(); this.tidy(); this.sync(); if (this.on.me) this.app.onlineWins(this.on.me.wins); this.tell((e) => e.change?.()); }, say: (t, bad) => { if (this.erasing) return; this.tell((e) => e.say?.(t, bad)); if (t === WHY.key) { this.locked = true; this.tell((e) => e.change?.()); } if (t === NO_ACCOUNT) setTimeout(() => { if (this.on.account) this.signOut(); }, 0); /* deleted elsewhere: a new one can be made at once */ }, notice: (n) => this.tell((e) => e.notice?.(n)), go: (join) => { const away = this.stage === 'riding'; this.going = true; join(); this.going = false; if (away) this.tell((e) => e.say?.('Riders were found. Your match is starting.', false)); }, emote: (s, n) => this.tell((e) => e.emote?.(s, n)),
      note: (from, n) => { this.thread(from).push(n); this.tell((e) => e.note?.(from, n)); },
      history: (who, l, more) => { if (l.length) { const t = this.thread(who), have = new Set(t.map((x) => x.n)); t.push(...l.filter((x) => !have.has(x.n))); t.sort((a, b) => a.n - b.n); this.older.set(who, more); } else for (const x of this.thread(who)) if (x.mine) x.seen = true; this.tell((e) => e.history?.(who, more)); },
      chat: (m) => { const l: Line = { from: m.from.name, id: m.from.id, text: m.text, at: m.at, mine: m.from.id === this.on.account?.id }; this.chat.push(l); if (this.chat.length > 100) this.chat.shift(); if (!l.mine) this.unreadChat++; this.tell((e) => e.chat?.(l)); },
      shots: (_step, l) => this.ride?.shots(l, performance.now()), full: (m) => this.ride?.full(m),
      news: (m) => this.tell((e) => (m.t === 'trick' ? e.trick?.(m.slot, m.name, m.pts) : m.t === 'fall' ? e.fall?.(m.slot) : e.out?.(m.slot, m.left))),
      card: (id, c) => { this.cards.set(id, { card: c, at: Date.now() }); this.tell((e) => e.change?.()); },
    }; this.on.hooks = hooks;
  }
  /** Hears everything that happens online until the returned function is called. */
  listen(n: News): () => void { this.ears.add(n); return () => { this.ears.delete(n); }; }
  private tell(f: (n: News) => void) { for (const n of [...this.ears]) f(n); }
  /** Lines of the party that nobody has looked at yet. */ unreadChat = 0; chatSeen() { if (this.unreadChat) { this.unreadChat = 0; this.nudge(); } }
  /** Something the menus show changed without the server. */ nudge() { this.tell((e) => e.change?.()); }
  thread(id: string): Note[] { let t = this.notes.get(id); if (!t) this.notes.set(id, (t = [])); return t; }

  // ---------- account
  get known() { return !!this.on.account && !this.locked; }
  /** The account was opened elsewhere since: the key kept here is dead, and the next thing that needs it asks for the recovery code. */ locked = false;
  private keep() { try { this.store.setItem(KEY, JSON.stringify(this.on.account)); } catch { this.tell((e) => e.say?.('This browser cannot keep your account. Write down the recovery code.', true)); } }
  async signUp(name: string): Promise<Answer<Account>> { const r = await this.on.create(name, true); if (r.ok) { this.locked = false; this.keep(); this.on.connect(); } return r; }
  async signBack(who: string, code: string): Promise<Answer<Account>> { const r = await this.on.recover(who, code); if (r.ok) { this.locked = false; this.keep(); this.on.connect(); } return r; }
  /** Takes the account off this computer. It lives on: the recovery code brings it back anywhere. */
  /** The account is being deleted: the server's goodbye is expected and needs no words. */ erasing = false;
  signOut() { this.erasing = false; this.locked = false; this.quick = null; this.alone = false; this.on.close(); this.on.account = null; this.notes.clear(); this.older.clear(); this.cards.clear(); this.chat.length = 0; try { this.store.removeItem(KEY); this.store.removeItem(RECENT); } catch { /* nothing was kept */ } this.tell((e) => e.change?.()); }
  /** Opens the line to the server. Nothing online is ever contacted before the player has an account or asks for one. */
  open() { if (this.known) this.on.connect(); }
  /** What this player rides with, as the others and the server see it. */
  kit(): Kit { const a = this.app, p = a.save.pick; return { ride: p.ride, boat: p.boat, levels: { ...a.levels(p.boat) }, look: a.look() }; }
  /** The gear or the clothes were changed in the garage while in a party. */
  geared() { if (!this.on.party && !this.on.match) { this.sent = ''; return; } const kit = this.kit(), s = JSON.stringify(kit); if (s === this.sent) return; this.sent = s; if (this.on.party) this.on.act({ t: 'kit', kit }, 'party'); if (this.on.match) this.on.act({ t: 'kit', kit }, 'match'); }
  private sent = '';

  // ---------- player cards, friend links
  private readonly cards = new Map<string, { card: Card | null | undefined; at: number }>();
  /** What is known of a player's card. undefined: still on its way; null: there is none to see; late: no answer came. */
  card(id: string): { card: Card | null | undefined; late: boolean } { const c = this.cards.get(id); return { card: c?.card, late: !!c && c.card === undefined && Date.now() - c.at > 6000 }; }
  /** Asks for a card, at most once a minute for the same player. */
  askCard(id: string) { const c = this.cards.get(id); if (c && Date.now() - c.at < (c.card === undefined ? 6000 : 60_000)) return; this.cards.set(id, { card: c?.card, at: this.on.tell({ t: 'card', id }) ? Date.now() : 0 }); }
  friendLink() { const m = this.on.me ?? this.on.account; return m ? `${shareAt()}?friend=${encodeURIComponent(`${m.name}-${m.tag}`)}` : ''; }
  /** Sends a request to Name#1234. Right after the sign-up the line may still be opening, so it waits a little. */
  async addFriend(who: string) { this.open(); for (let i = 0; i < 80 && !this.on.me; i++) await new Promise((ok) => setTimeout(ok, 100)); if (!this.on.me || !this.on.tell({ t: 'add', who })) this.tell((e) => e.say?.('Not connected right now. Try again in a moment.', true)); }

  // ---------- "Play now"
  /** What was asked for, until the server has heard it. */ private quick: { mode: Mode; teams: boolean } | null = null; /** The party was only made for the search, so it goes away with it. */ alone = false; /** when the search began, page time */ since = 0; /** what is being searched for */ sought: { mode: Mode; teams: boolean } = { mode: 'trick', teams: false };
  get searching() { return !!this.quick || !!this.on.party?.seeking; }
  /** The search was begun here, so it can be ended here. Else the leader of the party searches. */ get ownSearch() { return this.searching && (!!this.quick || this.alone || this.host); }
  async playNow(mode: Mode, teams: boolean) { this.quick = this.sought = { mode, teams: teams && mode !== 'free' }; this.since = Date.now(); this.tell((e) => e.change?.()); if (this.on.party) { this.hunt(); return; } this.alone = true; if (!(await this.on.newParty())) { this.quick = null; this.alone = false; this.tell((e) => e.change?.()); } }
  private hunt() { const q = this.quick, r = this.on.party; if (!q || !r || !this.host || r.seeking || (r.phase !== 'wait' && r.phase !== 'end')) return; if (this.on.act({ t: 'seek', on: true, ...q }, 'party')) this.quick = null; }
  stopSearch() { this.quick = null; if (this.alone) { this.alone = false; this.on.leave('party'); } else if (this.host) this.on.act({ t: 'seek', on: false, ...this.sought }, 'party'); this.tell((e) => e.change?.()); }
  private hadMatch = false;
  /** A party that was only made for one search is given back when its match is over. */
  private tidy() { const m = !!this.on.match; const guest = this.alone && this.host ? this.on.party?.seats.find((s) => !s.bot && s.id !== this.on.account?.id) : undefined; if (guest) { this.alone = false; /* a friend came along: now it is a party like any other */ this.tell((e) => e.say?.(`${guest.name} joined your party. The search for other riders has stopped.`, false)); } if (this.hadMatch && !m && this.alone) { this.alone = false; this.on.leave('party'); } this.hadMatch = m; if (!this.on.party && !this.quick && !m) this.alone = false; if (!this.on.party && !m) { this.chat.length = 0; this.unreadChat = 0; } }
  /** Milliseconds without a line to the room, 0 while everything is well. */
  get broken() { const l = this.on.lines[this.on.where].link; if (l !== 'lost') { this.cutAt = 0; return 0; } this.cutAt ||= performance.now(); return performance.now() - this.cutAt; } private cutAt = 0;

  // ---------- the room
  get room(): RoomState | null { return this.on.room; } get slot() { return this.on.slot; } get host() { const r = this.on.party; return !!r && r.host === this.on.account?.id; } get mine(): Seat | undefined { return this.room?.seats.find((s) => s.slot === this.slot); }
  get watching() { return this.slot < 0 || this.follow >= 0; } get followed() { return this.follow; }
  link(code = this.on.party?.code ?? '') { return `${shareAt()}?party=${code}`; }
  /** Out of the shared ride: back to the party after a public match, else out of the party. The menu follows by itself. */
  leave() { this.going = true; this.on.leave(); this.going = false; } /** the player asked for it, so nothing needs to be said */ private going = false;
  /** Watches the ride of a friend. The own party stays as it is. */
  watchRide(code: string, id: string) { if (this.ownSearch) { this.stopSearch(); this.tell((e) => e.say?.('The search for riders is stopped while you watch.', false)); } this.wish = id; this.going = true; this.on.join(code, true, 'match'); this.going = false; } /** who to look at first */ private wish = '';
  /** The own party starts while this player watches somebody else's ride: the party comes first. */
  private partyFirst() { const o = this.on, p = o.party; if (!o.match || o.matchSlot >= 0 || o.partySlot < 0 || !p || (p.phase !== 'vote' && p.phase !== 'load' && p.phase !== 'ride')) return; this.going = true; o.leave('match'); this.going = false; this.tell((e) => e.say?.('Your party is starting.', false)); }
  /** After a reload in the middle of a ride: the room is remembered for a few minutes and offered again. A way back through a friend's "Watch" leads to the own seat, so it counts as the own party. */
  private homecoming() {
    const o = this.on, m = o.match, p = o.party; if (m && !m.open && o.matchSlot >= 0 && !p) { o.lines.match.close(); o.join(m.code); return; }
    const k = m && o.matchSlot >= 0 ? 'match' : p && o.partySlot >= 0 ? 'party' : ''; try {
      if (k) { const r = (m ?? p)!; if (r.code !== this.kept.code || Date.now() - this.kept.at > 20_000) { this.kept = { code: r.code, at: Date.now() }; this.store.setItem(ROOM, JSON.stringify({ ...this.kept, k })); } this.asked = true; }
      else if (!o.code.party && !o.code.match && this.kept.code) { this.kept = { code: '', at: 0 }; this.store.removeItem(ROOM); }
      if (!this.asked && o.me && !this.wanted) { this.asked = true; const was = JSON.parse(this.store.getItem(ROOM) ?? 'null') as { code: string; at: number; k: 'party' | 'match' } | null; if (was && Date.now() - was.at < 6 * 60_000) void o.look(was.code).then((r) => { if (r.ok && r.ok.people > 0 && !o.party && !o.match) this.app.netBack(() => { o.join(was.code, false, was.k); if (was.k === 'party') this.app.netPage(); }); }); }
    } catch { /* only a convenience */ }
  } private asked = false; private kept = { code: '', at: 0 };
  private keyOf(r: RoomState) { return r.course ? `${r.code} ${r.course.seed}` : ''; }
  private sync() {
    const r = this.on.room, a = this.app, busy = this.stage === 'loading' || this.stage === 'ready' || this.stage === 'riding'; if (!r) { if (busy) this.stop(); else a.netVoteOver(); this.key = ''; this.stage = 'off'; return; }
    const key = this.keyOf(r); if (busy && this.key !== key && this.key) { if (r.phase !== 'load' && r.phase !== 'ride') { this.stop(); return; } this.ride = null; this.stage = 'off'; a.netCancel(); }
    if (r.phase === 'vote') { a.netVote(); return; }
    if (r.phase === 'load' || r.phase === 'ride') { if (this.key !== key) void this.load(r, key); else if (this.stage === 'ready' && NetRide.ready(r)) this.start(r); return; }
    if (r.phase === 'end' && busy) { if (this.stage !== 'loading') this.finish(r); return; } if (busy) this.stop(); else a.netVoteOver();
  }
  private async load(r: RoomState, key: string) {
    this.key = key; this.stage = 'loading'; this.places = null; this.pay = null; this.follow = -1; this.outAt = 0; this.mode = r.course!.mode; for (const s of r.seats) if (!s.bot && s.slot !== this.slot) this.met(s);
    const seat = r.seats.find((s) => s.slot === this.slot) ?? r.seats.find((s) => s.here && s.id === this.wish) ?? r.seats.find((s) => s.here) ?? r.seats[0]; let ok = false; const me = r.seats.find((s) => s.slot === this.slot); this.ghosts = r.seats.filter((s) => s.slot !== this.slot).map((s) => newGhost({ slot: s.slot, name: called(s), colour: COLOURS[s.slot & 3], friend: !s.bot, mate: r.course!.teams && s.team === me?.team, ride: s.kit.ride, boatId: s.kit.boat, look: s.kit.look, calm: calmOf(s.kit) })); try { ok = await a_load(this.app, r, seat.kit, this.slot < 0, this.ghosts, () => this.key === key); } catch (e) { console.warn('the shared ride could not be loaded', e); if (this.key === key) { this.key = ''; this.stage = 'off'; this.on.leave(); this.app.netFailed(); } return; }
    if (this.key !== key) return; if (!ok) { this.key = ''; this.stage = 'off'; setTimeout(() => this.sync(), 300); return; } this.stage = 'ready'; if (this.slot >= 0) this.on.act({ t: 'loaded' }); else this.follow = seat.slot; this.sync();
  }
  private start(r: RoomState) {
    const g = this.app.game; this.ride = new NetRide(this.on, r, this.slot, { sim: g.sim, score: g.score }); this.stage = 'riding';

    this.app.netStart(this.ride, this.ghosts); g.follow = this.follow; if (r.startAt < Date.now() - 6000 && this.slot >= 0) this.on.act({ t: 'full' }); // came back in the middle
  }
  private finish(r: RoomState) { this.places = r.places; this.sides = r.sides; this.stage = 'done'; const mine = r.places?.find((p) => p.slot === this.slot) ?? null; this.pay = this.app.netEnd(mine, r.places?.length ?? 1, this.mode); this.ride = null; this.tell((e) => e.change?.()); }
  /** The shared ride is gone: back to the menu. */
  private stop() { const r = this.on.room; if (!this.going && this.stage === 'riding' && r && r.phase === 'wait') { const free = this.mode === 'free'; this.tell((e) => e.say?.(free ? 'The ride is over. You are back in the party.' : 'The ride was cut short. You are back in the party.', !free)); } this.stage = 'off'; this.ride = null; this.key = ''; this.app.netStop(); }
  /** "Last one riding": out. After a moment the picture goes to somebody who still rides. */
  fell() { this.outAt = performance.now(); }
  /** Looks over the shoulder of another rider. */
  async watch(slot: number) { const s = this.room?.seats.find((x) => x.slot === slot), g = this.app.game; if (!s || !this.ride || slot === this.follow || !this.watching && !this.outAt) return; this.outAt = 0; this.follow = slot; await this.app.netFollow(s.kit, () => !!this.ride && this.follow === slot); if (this.ride && this.follow === slot) g.follow = slot; }
  /** by: 1 next, -1 the one before */
  other(by: number) { const l = this.board().filter((x) => !x.out && !x.me).map((x) => x.slot).sort(); if (l.length) void this.watch(l[(l.indexOf(this.follow) + by + l.length) % l.length]); }
  /** Every frame of a shared ride. */
  tick() {
    if (!this.ride) return; this.app.game.ctx.others = this.countdown > 0 ? 'solid' : this.app.v.others as OthersMode; // at the start line everybody sees everybody
    const now = performance.now(); const gone = !!this.ride.latest.get(this.slot)?.out; if (this.outAt && this.follow < 0 && !gone && this.app.game.sim.mode !== 'fall') this.outAt = 0; /* the server took the fall back: ride on */
    if (this.outAt && gone && this.follow < 0 && now - this.outAt > 3400 && this.mode === 'last') { /* only the server says who is out: leaving the own rider before that would lock somebody out of a ride that goes on */ this.outAt = 0; const x = this.board().find((q) => !q.out && !q.me); if (x) { this.outAt = 1; void this.watch(x.slot); } }
    else if (this.follow >= 0 && this.mode === 'last' && this.ride.latest.get(this.follow)?.out && !this.lost) { this.lost = now; } if (this.lost && now - this.lost > 3000) { this.lost = 0; if (this.ride.latest.get(this.follow)?.out) this.other(1); }
  }
  private lost = 0;
  /** Seconds until the start; 0 once everyone rides. */
  get countdown() { return this.ride ? Math.max(0, -this.ride.time / 120) : 0; }
  /** Seconds left, null when there is no end. */
  get left(): number | null { const r = this.ride; return !r || this.mode !== 'trick' ? null : Math.max(0, (r.end - Math.max(0, r.time)) / 120); }
  /** The live table, best first, exactly as the server counts it. */
  board(): Row[] {
    const r = this.room, L = this.ride?.latest; if (!r) return []; const last = this.mode === 'last', l = r.seats.map((s): Row => { const x = L?.get(s.slot); return { slot: s.slot, name: s.name, colour: css(s.slot), me: s.slot === this.slot, team: s.team, score: x?.score ?? 0, plus: x?.combo ?? 0, out: !!x?.out, here: s.here, bot: s.bot, place: 0 }; });
    l.sort((a, b) => (last ? Number(a.out) - Number(b.out) : 0) || b.score - a.score || a.slot - b.slot); l.forEach((x, i) => { x.place = i && !last && x.score === l[i - 1].score ? l[i - 1].place : i + 1; }); return l;
  }
  // ---------- people you rode with, kept on this computer only
  recent(): Recent[] { try { const l = JSON.parse(this.store.getItem(RECENT) ?? '[]') as Recent[]; return Array.isArray(l) ? l : []; } catch { return []; } }
  private met(s: Seat) { const l = [{ id: s.id, name: s.name, tag: s.tag, at: Date.now() }, ...this.recent().filter((x) => x.id !== s.id)].slice(0, 20); try { this.store.setItem(RECENT, JSON.stringify(l)); } catch { /* not important */ } }
}
const a_load = (a: App, r: RoomState, kit: Kit, watch: boolean, ghosts: Ghost[], alive: () => boolean) => a.netLoad(r.course!, kit, watch, ghosts, alive);
