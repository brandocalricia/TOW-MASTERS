// The game's line to the server: the account, the two sockets, and coming back by itself after a break. No pictures and no menus in here,
// so tests run exactly what players run.
import { NO_ACCOUNT, WHY, type Card, type HomeDown, type HomeUp, type Kit, type Me, type Note, type Notice, type RoomDown, type RoomState, type RoomUp, type BoardRow, type Refusal } from './lobby.ts';
import { VERSION, enum_, packClock, readClock, readShots, type Shot } from './protocol.ts';
import { Clock } from './predict.ts';
import type { MapId } from '../data/maps.ts';

export interface Account { id: string; name: string; tag: string; key: string; recover: string }
export type Link = 'off' | 'opening' | 'open' | 'lost';
export interface Answer<T> { ok: T | null; why?: Refusal; text?: string }

/** A socket that opens again after a break: at once, then slower and slower. */
class Line {
  link: Link = 'off'; private ws: WebSocket | null = null; private tries = 0; private timer: ReturnType<typeof setTimeout> | null = null; private url = ''; private on = false;
  private readonly hello: () => string; private readonly got: (m: unknown) => void; private readonly change: (l: Link, why: string) => void;
  /** Is the whole server closed for today? Then no socket opens at all, and only a normal request can find out. */ private readonly closed: () => Promise<boolean>;
  constructor(hello: () => string, got: (m: unknown) => void, change: (l: Link, why: string) => void, closed: () => Promise<boolean>) { this.hello = hello; this.got = got; this.change = change; this.closed = closed; }
  open(url: string) { this.close(); this.on = true; this.url = url; this.tries = 0; this.go(); }
  private set(l: Link, why = '') { if (l !== this.link || why) { this.link = l; this.change(l, why); } }
  private go() {
    this.inside = false; let opened = false; this.set(this.tries ? 'lost' : 'opening'); const ws = (this.ws = new WebSocket(this.url)); ws.binaryType = 'arraybuffer'; const late = setTimeout(() => { if (ws.readyState === 0) ws.close(); }, 9000);
    ws.onopen = () => { if (this.ws !== ws) return; opened = true; clearTimeout(late); ws.send(this.hello()); this.set('open'); }; ws.onmessage = (e) => { if (this.ws === ws) this.got(e.data); };
    ws.onclose = (e) => { clearTimeout(late); if (this.ws !== ws) return; this.ws = null; if (!this.on) return; if (e.code >= 4000 && e.code !== 4008 || e.code === 1000) { this.on = false; this.set('off', e.reason || 'bye'); return; } if (this.tries > 12) { this.on = false; this.set('off', 'busy'); return; } if (!opened && this.tries === 2) void this.closed().then((x) => { if (x && this.on && this.link !== 'open') this.close('today'); }); this.set('lost'); this.timer = setTimeout(() => this.go(), Math.max(e.code === 4008 ? 10_000 : 0, Math.min(8000, 250 * 1.7 ** this.tries++)) * (0.8 + Math.random() * 0.4)); };
  }
  /** The server let us in. Only now does the next break start with quick tries again. */ good() { this.tries = 0; this.inside = true; } /** signed in on this socket */ inside = false;
  send(m: string | ArrayBuffer): boolean { if (this.ws?.readyState !== 1) return false; this.ws.send(m); return true; }
  close(why = '') { this.on = false; if (this.timer) clearTimeout(this.timer); this.timer = null; const w = this.ws; this.ws = null; if (w) try { w.close(1000, 'bye'); } catch { /* never opened */ } this.set('off', why); }
  /** For the tests: the cable is pulled. */ cut() { this.ws?.close(3000, 'cut'); }
}

export interface Hooks {
  /** anything in `me`, `room` or the links changed: draw the menus again */ change(): void;
  /** a short line for the player */ say(text: string, bad: boolean): void;
  notice(n: Notice): void; note(from: string, n: Note): void; history(who: string, l: Note[], more: boolean): void; /** an answer to `card`; null: nothing to see */ card?(id: string, c: Card | null): void; chat(m: Extract<RoomDown, { t: 'chat' }>): void; emote(slot: number, n: number): void;
  /** riders were found: `join` leaves whatever is on and goes there */ go?(join: () => void): void;
  /** match: everybody's place, about 20 times a second */ shots(step: number, l: Shot[]): void; full(m: Extract<RoomDown, { t: 'full' }>): void; news(m: Extract<RoomDown, { t: 'trick' | 'fall' | 'out' }>): void;
}
const NONE: Hooks = { change() {}, say() {}, notice() {}, note() {}, history() {}, chat() {}, emote() {}, shots() {}, full() {}, news() {} };

export class Online {
  me: Me | null = null; /** the party you are in */ party: RoomState | null = null; /** the public match your party was sent to */ match: RoomState | null = null; partySlot = -1; matchSlot = -1; readonly clock = new Clock(); hooks: Hooks = NONE; account: Account | null; kit: () => Kit;
  private readonly base: string; /** where a line is open or opening */ readonly code = { party: '', match: '' }; private watch = { party: false, match: false }; private ping: ReturnType<typeof setInterval> | null = null; private pings = 0; private readonly tick: () => number;
  readonly home = new Line(() => JSON.stringify({ t: 'hello', v: VERSION, id: this.account!.id, key: this.account!.key } satisfies HomeUp), (m) => this.heard(m), (l, why) => { if (l === 'off') this.shut(why); if (l === 'open') this.last = ''; this.hooks.change(); }, () => this.closed());
  readonly lines = { party: this.roomLine('party'), match: this.roomLine('match') };
  constructor(base: string, account: Account | null, kit: () => Kit, tick: () => number = () => performance.now()) { this.base = base.replace(/\/$/, ''); this.account = account; this.kit = kit; this.tick = tick; }

  /** The room that counts right now: a public match before the party. */
  get room(): RoomState | null { return this.match ?? this.party; } get slot() { return this.match ? this.matchSlot : this.partySlot; } get where(): 'match' | 'party' { return this.match || this.code.match ? 'match' : 'party'; }

  // ---- account
  private async ask<T>(path: string, body?: unknown): Promise<Answer<T>> {
    try { const r = await fetch(`${this.base}/api/${path}`, body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }), j = r.status === 429 ? { no: 'today' } as T & { no: Refusal; text?: string } : await r.json() as T & { no?: Refusal; text?: string }; return j && j.no ? { ok: null, why: j.no, text: j.text ?? WHY[j.no] } : { ok: j }; } catch { return { ok: null, why: 'busy', text: 'The server cannot be reached. Riding alone always works.' }; }
  }
  async create(name: string, adult: boolean): Promise<Answer<Account>> { const r = await this.ask<Account>('new', { name, adult }); if (r.ok) this.account = r.ok; return r; }
  /** who: Name#1234 */ async recover(who: string, code: string): Promise<Answer<Account>> { const r = await this.ask<Account>('back', { who, code }); if (r.ok) this.account = r.ok; return r; }
  board(map: MapId, span: 'week' | 'all', friends: boolean): Promise<Answer<BoardRow[]>> { const f = friends && this.me ? '&of=' + this.me.friends.map((x) => x.id).join() : ''; return this.ask(`board/${map}/${span}?me=${this.account?.id ?? ''}${f}`); }
  look(code: string) { return this.ask<{ phase: string; free: number; watch: boolean; people: number }>('room/' + code); }

  // ---- your own line
  connect() { if (this.account && this.home.link === 'off') this.home.open(`${this.base.replace(/^http/, 'ws')}/api/home/${this.account.id}`); }
  private async closed() { return (await this.ask('room/AAAAA')).why === 'today'; }
  /** Why a line ended for good. The account and the rooms often end together, for the same reason: it is said once. */
  private farewell(why: Refusal | 'moved') { const now = Date.now(), text = why === 'moved' ? 'Your account was opened on another computer.' : why === 'unknown' ? NO_ACCOUNT : WHY[why]; if (text === this.lastBye.text && now - this.lastBye.at < 4000) return; this.lastBye = { text, at: now }; this.hooks.say(text, true); } private lastBye = { text: '', at: 0 };
  private shut(why: string) { if (why === 'key' || why === 'moved' || why === 'banned' || why === 'old' || why === 'busy' || why === 'today' || why === 'unknown') this.farewell(why); this.me = why === 'bye' || !why ? this.me : null; }
  tell(m: HomeUp): boolean { return this.home.send(JSON.stringify(m)); }
  private json<T>(m: unknown): T | null { if (typeof m !== 'string') return null; try { return JSON.parse(m) as T; } catch { return null; } }
  private heard(raw: unknown) {
    const m = this.json<HomeDown>(raw); if (!m) return; const me = this.me, f = (id: string) => me?.friends.find((x) => x.id === id);
    switch (m.t) {
      case 'me': this.home.good(); this.me = m.me; this.state(); break;
      case 'friend': if (me) { const i = me.friends.findIndex((x) => x.id === m.f.id); if (i < 0) me.friends.push(m.f); else me.friends[i] = m.f; } break;
      case 'gone': if (me) me.friends = me.friends.filter((x) => x.id !== m.id); break;
      case 'note': { const x = f(m.with); if (x) { x.last = m.note; if (!m.note.mine) x.unread++; } this.hooks.note(m.with, m.note); break; }
      case 'seen': { const x = f(m.with); if (x?.last?.mine) x.last.seen = true; this.hooks.history(m.with, [], true); break; }
      case 'history': this.hooks.history(m.with, m.notes, m.more); return;
      case 'notice': if (me) { me.notices = [m.n, ...me.notices.filter((x) => !(x.kind === m.n.kind && x.from.id === m.n.from.id))]; } this.hooks.notice(m.n); break;
      case 'card': this.hooks.card?.(m.id, m.card); return;
      case 'done': this.hooks.say(m.text, false); return;
      case 'no': if (m.what === 'hello' && m.why !== 'busy') return; /* the goodbye that follows says it */ this.hooks.say(m.text, true); return;
    }
    this.hooks.change();
  }
  read(id: string) { const x = this.me?.friends.find((y) => y.id === id); if (x?.unread) { x.unread = 0; this.tell({ t: 'read', with: id }); this.hooks.change(); } }
  private last = '';
  /** Friends see whether you are riding, which party they can join and which ride they can watch. */
  private state() {
    const p = this.party, r = this.room, on = r?.phase === 'ride' && this.slot >= 0, riding = on || this.alone, m: HomeUp = { t: 'state', state: riding ? 'riding' : 'on', party: p && p.seats.length < 4 ? p.code : undefined, ride: on && r.watch && !this.me?.private ? r.code : undefined }, s = JSON.stringify(m); if (s !== this.last && this.tell(m)) this.last = s;
  }
  private alone = false; /** riding in single player */ ridingAlone(on: boolean) { this.alone = on; if (this.me) this.state(); }

  // ---- rooms
  private roomLine(k: 'party' | 'match') {
    return new Line(() => JSON.stringify({ t: 'join', v: VERSION, id: this.account!.id, key: this.account!.key, kit: this.kit(), watch: this.watch[k] } satisfies RoomUp), (m) => this.roomHeard(k, m), (l, why) => {
      if (l === 'open') { this.pings = 0; this.ping ??= setInterval(() => this.beat(), 200); this.beat(); } if (l === 'off') { const had = this.code[k]; this.code[k] = ''; if (k === 'party') this.party = null; else this.match = null; if (!this.code.party && !this.code.match && this.ping) { clearInterval(this.ping); this.ping = null; } if (had && why && why !== 'bye' && WHY[why as Refusal] && !this.told) this.farewell(why as Refusal); this.told = false; if (this.me) this.state(); } this.hooks.change();
    }, () => this.closed());
  }
  private told = false;
  /** The clock: a quick look at first, then every two seconds. */
  private beat() { const m = this.room, busy = m && (m.phase === 'ride' || m.phase === 'load'); if (this.pings++ < 8 || (busy && this.pings % 10 === 0) || this.pings % 125 === 0) this.lines[this.where].send(packClock(this.tick())); }
  async newParty(): Promise<string | null> { const r = await this.ask<{ code: string }>('party', { id: this.account?.id, key: this.account?.key }); if (!r.ok) { this.hooks.say(r.text!, true); return null; } this.join(r.ok.code); return r.ok.code; }
  join(code: string, watch = false, k: 'party' | 'match' = 'party') { const c = code.trim().toUpperCase(); if (!/^[A-Z]{5}$/.test(c)) { this.hooks.say('A party code has five letters.', true); return; } if (k === 'party' && this.party && this.party.code !== c) this.leave('party'); if (this.code[k] === c && this.watch[k] === watch && this.lines[k].link !== 'off') return; this.lines[k].close(); this.code[k] = c; this.watch[k] = watch; this.lines[k].open(`${this.base.replace(/^http/, 'ws')}/api/room/${c}`); }
  /** Back from a public match to the party, or out of the party. */
  leave(k: 'party' | 'match' = this.where) { if (this.code[k]) this.lines[k].send(JSON.stringify({ t: 'leave' } satisfies RoomUp)); this.lines[k].close(); }
  act(m: RoomUp, k: 'party' | 'match' = this.where): boolean { return this.lines[k].send(JSON.stringify(m)); }
  sendKeys(b: ArrayBuffer): boolean { const l = this.lines[this.where]; return l.inside && l.send(b); }
  private roomHeard(k: 'party' | 'match', raw: unknown) {
    if (raw instanceof ArrayBuffer) { const now = this.tick(), kind = new Uint8Array(raw)[0]; if (k !== this.where) return; if (kind === enum_.clock) { const c = readClock(raw); if (c) this.clock.add(c.mine, now, c.server); return; } const s = readShots(raw); if (s) this.hooks.shots(s.step, s.riders); return; }
    const m = this.json<RoomDown>(raw); if (!m) return;
    switch (m.t) {
      case 'room': this.lines[k].good(); if (k === 'party') { this.party = m.room; this.partySlot = m.you; } else { this.match = m.room; this.matchSlot = m.you; } this.state(); this.hooks.change(); return;
      case 'go': if (k === 'party') { const go = () => this.join(m.code, this.partySlot < 0, 'match'); if (this.hooks.go) this.hooks.go(go); else go(); } return;
      case 'full': if (k === this.where) this.hooks.full(m); return;
      case 'trick': case 'fall': case 'out': if (k === this.where) this.hooks.news(m); return;
      case 'chat': this.hooks.chat(m); return; case 'emote': if (k === this.where) this.hooks.emote(m.slot, m.n); return;
      case 'no': this.told = m.what === 'join' || m.what === 'kick'; this.hooks.say(m.text, true); return;
    }
  }
  close() { this.leave('match'); this.leave('party'); this.home.close(); this.me = null; this.last = ''; if (this.ping) clearInterval(this.ping); this.ping = null; }
}
