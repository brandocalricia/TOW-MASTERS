// One object per player: the account, friends, messages and notices. No email, no password: the page keeps a long key, the server only its hash.
import { DurableObject } from 'cloudflare:workers';
import { FULL_TODAY, LIMIT, NO_ACCOUNT, WHY, type Card, type Challenge, type Friend, type HomeDown, type HomeUp, type Me, type Note, type Notice, type Person, type Presence, type Refusal } from '../src/net/lobby.ts';
import { VERSION } from '../src/net/protocol.ts';
import { MAP_ORDER } from '../src/data/maps.ts';
import { ID, ROOM_CODE, Rate, accept, code, hash, line, parse, reason, secret, type Env } from './tools.ts';

interface Profile extends Person { key: string; recover: string; hide: boolean; requests: 'all' | 'none'; private: boolean; banned: boolean; wins: number; played: number; skill: number; made: number; /** friends may join without an invite */ open: boolean; /** the last rooms, so that a lost key or a ban reaches them too */ rooms: string[]; /** the last public matches, counted apart: they must not push the party off the list */ halls: string[]; /** the last rooms only watched, since version 2: they take no place in the other two lists */ eyes?: string[]; /** day and count of new names; hour and count of parties made */ renames: [number, number]; parties: [number, number]; /** for the card, since version 2: what they looked like in the last ride, how often each ride was used online, and whom they rode with, newest first */ look?: unknown; rides?: Record<string, number>; met?: string[] }
/** What a room says about one rider after a ride. */
export interface Result { /** a ride together without a winner */ free: boolean; won: boolean; score: number; /** the skill number learns from it */ counts: boolean; ride: string; look: unknown; met: string[] }
/** What friends hear: what they do, the party to join, the ride to watch. */
type Seen = [state: Presence, party: string, ride: string];
type Row = Record<string, SqlStorageValue>;

export class Player extends DurableObject<Env> {
  private sql = this.ctx.storage.sql; private p: Profile | null; private state: Presence = 'off'; private party = ''; private riding = ''; private rates = new WeakMap<WebSocket, Rate>(); private talk = new Rate(LIMIT.rate, 10_000); private edits = new Rate(20, 60_000); private moves = new Rate(8, 20_000); private cards = new Rate(30, 60_000); private best: { at: number; list: Card['best'] } | null = null; private tries = new Map<string, Rate>(); private allTries = new Rate(200, 3600_000); /** woken up from sleep: what friends do is not known any more */ private stale = false; private later: ReturnType<typeof setTimeout> | null = null; private swept = false;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); this.p = (ctx.storage.kv.get('p') as Profile) ?? null; const live = (ctx.storage.kv.get('live') as [Presence, string, string?]) ?? null; if (live && ctx.getWebSockets().length) { [this.state, this.party, this.riding = ''] = live; this.stale = true; } }
  private room(c: string) { return this.env.ROOM.get(this.env.ROOM.idFromName(c)); }
  private shut(w: WebSocket, n: number, why: string) { w.serializeAttachment(null); try { w.close(n, why); } catch { /* closed already */ } }
  /** Signs out every page and every room this player sits in. */
  private async out(n: number, why: 'moved' | 'banned' | 'unknown') { for (const w of this.ctx.getWebSockets()) this.shut(w, n, why); if (this.state !== 'off') await this.appear('off'); await Promise.all(this.around().map((c) => this.room(c).expel(this.p!.id, why).catch(() => {}))); }
  /** Every room this player may be in, riding or watching. */
  private around() { const p = this.p; return p ? [...new Set([...p.rooms, ...p.halls, ...(p.eyes ?? [])])] : []; }
  private save() { this.ctx.storage.kv.put('p', this.p); }
  private rows(q: string, ...a: SqlStorageValue[]): Row[] { return [...this.sql.exec(q, ...a)] as Row[]; }
  private other(id: string) { return this.env.PLAYER.get(this.env.PLAYER.idFromName(id)); }
  private get desk() { return this.env.DESK.get(this.env.DESK.idFromName('desk')); }
  private get who(): Person { return { id: this.p!.id, name: this.p!.name, tag: this.p!.tag }; }

  // ---- the account
  async create(who: Person): Promise<{ key: string; recover: string } | null> {
    if (this.p) return null; const key = secret(24), recover = code(16);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS friends(id TEXT PRIMARY KEY, name TEXT, tag TEXT, waits INTEGER) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS notes(n INTEGER PRIMARY KEY AUTOINCREMENT, pal TEXT, mine INTEGER, text TEXT, at INTEGER, seen INTEGER); CREATE INDEX IF NOT EXISTS talk ON notes(pal, n);
      CREATE TABLE IF NOT EXISTS notices(n INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, id TEXT, name TEXT, tag TEXT, at INTEGER, more TEXT); CREATE TABLE IF NOT EXISTS blocked(id TEXT PRIMARY KEY, name TEXT, tag TEXT) WITHOUT ROWID;`);
    this.p = { ...who, key: await hash(key), recover: await hash(recover), hide: false, requests: 'all', private: false, banned: false, wins: 0, played: 0, skill: 2000, made: Date.now(), open: true, rooms: [], halls: [], renames: [0, 0], parties: [0, 0] }; this.save(); return { key, recover };
  }
  /** For rooms: is this really that player, and how good are they? */
  async verify(key: string, room = '', as: 'party' | 'match' | 'eye' = 'party'): Promise<{ who: Person; skill: number; private: boolean; blocked: string[] } | Refusal> {
    if (!this.p) return 'unknown'; if ((await hash(key)) !== this.p.key) return 'key'; const p = this.p; if (p.banned) return 'banned'; if (room) this.enter(p, room, as);
    return { who: this.who, skill: p.skill, private: p.private, blocked: (this.rows('SELECT id FROM blocked LIMIT 200') as { id: string }[]).map((x) => x.id) };
  }
  /** Nobody sits in more than two parties and two matches or watches more than two rides: the oldest of the same kind is left. Watching never costs a seat, and a seat never a ride that is watched. */
  private enter(p: Profile, room: string, as: 'party' | 'match' | 'eye') {
    const k = as === 'eye' ? 'eyes' : as === 'match' ? 'halls' : 'rooms', had = p[k] ?? [], seen = as !== 'eye' && !!p.eyes?.includes(room); if (had[0] === room && !seen) return; const l = [room, ...had.filter((x) => x !== room)]; p[k] = l.slice(0, 2); if (seen) p.eyes = p.eyes!.filter((x) => x !== room); this.save();
    const left = this.around(); for (const c of l.slice(2)) if (!left.includes(c)) this.ctx.waitUntil(this.room(c).expel(p.id, 'moved').catch(() => {}));
  }
  /** May this player make another party? null: yes. */
  async mayOpen(key: string): Promise<Refusal | null> { const v = await this.verify(key); if (typeof v === 'string') return v; const h = Math.floor(Date.now() / 3600_000), p = this.p!; if (p.parties[0] !== h) p.parties = [h, 0]; if (p.parties[1] >= 30) return 'fast'; p.parties[1]++; this.save(); return null; }
  /** The recovery code brings the account to another computer and makes a new code and a new key. The old computer is signed out. */
  async restore(given: string, from = ''): Promise<{ who: Person; key: string; recover: string } | Refusal> {
    if (!this.p) return 'unknown'; let t = this.tries.get(from); if (!t) { if (this.tries.size > 500) this.tries.clear(); this.tries.set(from, (t = new Rate(8, 3600_000))); } if (!t.ok() || !this.allTries.ok()) return 'fast'; /* counted per address, so a stranger cannot use up the owner's tries */ if ((await hash(given.toUpperCase().replace(/[^A-Z0-9]/g, ''))) !== this.p.recover) return 'key'; const key = secret(24), recover = code(16); this.p.key = await hash(key); this.p.recover = await hash(recover); this.save(); await this.out(4001, 'moved'); return { who: this.who, key, recover };
  }
  async ban(on: boolean): Promise<void> { if (!this.p) return; this.p.banned = on; this.save(); if (on) await this.out(4003, 'banned'); }
  async result(r: Result): Promise<void> {
    const p = this.p; if (!p) return; if (!r.free) { p.played++; if (r.won) p.wins++; if (r.counts) p.skill = Math.round(p.skill * 0.8 + r.score * 0.2); }
    p.look = r.look; p.rides = { ...p.rides, [r.ride]: (p.rides?.[r.ride] ?? 0) + 1 }; p.met = [...new Set([...r.met, ...(p.met ?? [])])].slice(0, 40); this.best = null; this.save(); await this.push();
  }

  // ---- the open page
  override async fetch(req: Request): Promise<Response> { void req; return accept(this.ctx, (w) => !!(w.deserializeAttachment() as { ok?: boolean } | null)?.ok); }
  private open() { return this.ctx.getWebSockets().filter((w) => (w.deserializeAttachment() as { ok?: boolean } | null)?.ok); }
  private tell(m: HomeDown) { const s = JSON.stringify(m); for (const w of this.open()) try { w.send(s); } catch { /* just closed */ } }
  private async push() { if (!this.open().length) return; if (this.stale) await this.appear(this.state, this.party, this.riding); this.tell({ t: 'me', me: this.me() }); }
  private no(what: string, why: Refusal, text: string = WHY[why]) { this.tell({ t: 'no', what, why, text }); }
  private friend(r: Row, state: Presence = 'off', party?: string, ride?: string): Friend { const last = this.rows('SELECT * FROM notes WHERE pal=? ORDER BY n DESC LIMIT 1', r.id)[0], unread = this.rows('SELECT COUNT(*) AS n FROM notes WHERE pal=? AND mine=0 AND seen=0', r.id)[0].n as number; return { id: r.id as string, name: r.name as string, tag: r.tag as string, state, party: party || undefined, ride: ride || undefined, unread, last: last && this.note(last) }; }
  private note(r: Row): Note { return { n: r.n as number, mine: !!r.mine, text: r.text as string, at: r.at as number, seen: !!r.seen }; }
  private notice(r: Row): Notice { const more = r.more ? JSON.parse(r.more as string) : {}; return { n: r.n as number, kind: r.kind as Notice['kind'], from: { id: r.id as string, name: r.name as string, tag: r.tag as string }, at: r.at as number, ...more }; }
  /** What friends were last known to do. Not stored: asked again whenever the page opens. */ private known = new Map<string, Seen>();
  private me(): Me { const p = this.p!; return { ...this.who, hide: p.hide, requests: p.requests, private: p.private, open: p.open, wins: p.wins, played: p.played, friends: this.rows('SELECT * FROM friends WHERE waits=0 ORDER BY name').map((r) => this.friend(r, ...(this.known.get(r.id as string) ?? ['off', '', ''] as Seen))), notices: this.rows('SELECT * FROM notices ORDER BY n DESC LIMIT ?', LIMIT.notices).map((r) => this.notice(r)), blocked: this.rows('SELECT * FROM blocked ORDER BY name') as unknown as Person[] }; }
  private isFriend(id: string) { return !!this.rows('SELECT 1 FROM friends WHERE id=? AND waits=0', id)[0]; } private isBlocked(id: string) { return !!this.rows('SELECT 1 FROM blocked WHERE id=?', id)[0]; }

  override async webSocketMessage(w: WebSocket, raw: string | ArrayBuffer) {
    if (!this.p) { this.shut(w, 4004, 'unknown'); return; } let q = this.rates.get(w); if (!q) this.rates.set(w, (q = new Rate(40, 10_000))); if (!q.ok()) { w.close(4008, 'fast'); return; } const ok = (w.deserializeAttachment() as { ok?: boolean } | null)?.ok, m = parse(raw) as HomeUp | null; if (!m) { w.close(4002, 'bad'); return; } if (ok && m.t === 'hello') return;
    if (m.t === 'hello') { const bye = (why: Refusal, n: number) => { try { w.send(JSON.stringify({ t: 'no', what: 'hello', why, text: why === 'unknown' ? NO_ACCOUNT : WHY[why] })); w.close(why === 'today' ? FULL_TODAY : n, why); } catch { /* closed already */ } }; if (m.v !== VERSION) return bye('old', 4010); try { const v = await this.verify(typeof m.key === 'string' ? m.key : ''); if (typeof v === 'string') return bye(v, 4001); w.serializeAttachment({ ok: true }); this.sweep(); try { w.send(JSON.stringify({ t: 'me', me: this.me() })); } catch { return; /* closed while the key was checked */ } if (this.open().length === 1 || this.state === 'off') await this.appear('on'); else if (this.stale) await this.appear(this.state, this.party, this.riding); } catch (e) { console.error('hello', e); bye(reason(e), 4008); } return; }
    if (!ok || this.p.banned) { this.shut(w, 4001, 'key'); return; }
    try { await this.act(m); } catch (e) { console.error('home', m.t, e); this.no(m.t, reason(e)); }
  }
  override async webSocketClose(w: WebSocket) { const was = (w.deserializeAttachment() as { ok?: boolean } | null)?.ok; try { w.close(); } catch { /* closed already */ } if (was && !this.open().filter((x) => x !== w).length && this.p) await this.appear('off'); }
  override async webSocketError(w: WebSocket) { await this.webSocketClose(w); }

  /** Tells friends what this player does and hears in the same breath what they do. */
  private async appear(state: Presence, party = '', ride = '') {
    this.stale = false; const was = this.state; this.state = state; this.party = party; this.riding = ride; this.ctx.storage.kv.put('live', [state, party, ride]); if (was === 'off' && state !== 'off') this.known.clear(); const seen = this.seenAs();
    await Promise.all(this.rows('SELECT * FROM friends WHERE waits=0').map(async (r) => { try { const o = (await this.other(r.id as string).presence(this.who, seen)) as unknown as Seen | null; if (state === 'off' || !o) return; const old = this.known.get(r.id as string); this.known.set(r.id as string, o); if (old?.join() !== o.join()) this.tell({ t: 'friend', f: this.friend(r, ...o) }); } catch { /* that friend is asleep or gone */ } }));
  }
  /** What friends are told. The code of a ride also opens the door to a party, so whoever wants friends to be invited first shows only public rides. */
  private seenAs(): Seen { const p = this.p!; return p.hide || this.state === 'off' ? ['off', '', ''] : [this.state, p.open ? this.party : '', p.private || !p.open && !p.halls.includes(this.riding) ? '' : this.riding]; }
  async presence(from: Person, seen: Seen): Promise<Seen | null> {
    const r = this.rows('SELECT * FROM friends WHERE id=? AND waits=0', from.id)[0]; if (!this.p || !r) return null; if (r.name !== from.name || r.tag !== from.tag) { this.sql.exec('UPDATE friends SET name=?, tag=? WHERE id=?', from.name, from.tag, from.id); r.name = from.name; r.tag = from.tag; } if (this.open().length) { this.known.set(from.id, seen); this.tell({ t: 'friend', f: this.friend(r, ...seen) }); } return this.open().length ? this.seenAs() : ['off', '', ''];
  }

  private async act(m: HomeUp): Promise<void> {
    switch (m.t) {
      case 'state': { const s = m.state === 'riding' ? 'riding' : 'on', c = typeof m.party === 'string' && ROOM_CODE.test(m.party) ? m.party : '', r = s === 'riding' && typeof m.ride === 'string' && [...this.p!.rooms, ...this.p!.halls].includes(m.ride) ? m.ride : ''; if (this.later) { clearTimeout(this.later); this.later = null; } if (s === this.state && c === this.party && r === this.riding) return; if (this.moves.ok()) await this.appear(s, c, r); else this.later = setTimeout(() => { this.later = null; if (this.open().length) void this.appear(s, c, r); }, 5000); return; }
      case 'card': { if (!ID.test(m.id)) return; if (!this.cards.ok()) return this.no('card', 'fast'); return this.tell({ t: 'card', id: m.id, card: await this.cardOf(m.id) }); }
      case 'add': {
        const id = typeof m.who === 'string' ? (ID.test(m.who) ? m.who : await this.desk.find(m.who.slice(0, 40))) : null; if (!id) return this.no('add', 'unknown'); if (id === this.p!.id) return this.no('add', 'self'); if (this.isFriend(id)) return this.tell({ t: 'done', what: 'add', text: 'You are already friends.' }); if (this.isBlocked(id)) return this.no('add', 'blocked', 'You blocked this player. Unblock them first.'); if (this.rows('SELECT 1 FROM friends LIMIT ?', LIMIT.friends).length >= LIMIT.friends) return this.no('add', 'full', 'Your friends list is full.');
        const back = this.rows("SELECT n FROM notices WHERE kind='request' AND id=?", id)[0]; if (back) return this.act({ t: 'answer', n: back.n as number, yes: true }); // both asked: that is a yes
        const w = this.rows('SELECT * FROM friends WHERE id=? AND waits=1', id)[0]; if (w) return this.tell({ t: 'done', what: 'add', text: `Request sent to ${w.name as string}#${w.tag as string}.` }); if (!this.talk.ok()) return this.no('add', 'fast');
        const r = await this.other(id).request(this.who); if (typeof r === 'string') return this.no('add', r); this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,?,?,1)', id, r.name, r.tag); return this.tell({ t: 'done', what: 'add', text: `Request sent to ${r.name}#${r.tag}.` });
      }
      case 'answer': { const r = this.rows("SELECT * FROM notices WHERE n=? AND kind='request'", m.n | 0)[0]; if (!r) return this.push(); if (m.yes && this.rows('SELECT 1 FROM friends LIMIT ?', LIMIT.friends).length >= LIMIT.friends) return this.no('answer', 'full', 'Your friends list is full.'); this.sql.exec('DELETE FROM notices WHERE n=?', r.n); const id = r.id as string; if (m.yes) { const o = (await this.other(id).accepted(this.who, this.seenAs())) as unknown as Seen | null; if (!o) return this.no('answer', 'gone', 'This request is no longer open.'); this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,?,?,0)', id, r.name, r.tag); this.known.set(id, o); } else await this.other(id).refused(this.p!.id); return this.push(); }
      case 'remove': if (!ID.test(m.id)) return; this.drop(m.id); await this.other(m.id).drop(this.p!.id); return this.push();
      case 'say': {
        const text = line(m.text, LIMIT.text); if (!text || !ID.test(m.to)) return; if (!this.isFriend(m.to)) return this.no('say', 'blocked', 'You can only write to friends.'); if (!this.talk.ok()) return this.no('say', 'fast'); const at = Date.now(); if (!(await this.other(m.to).hear(this.who, text, at))) return this.no('say', 'blocked'); return this.tell({ t: 'note', with: m.to, note: this.keep(m.to, true, text, at) });
      }
      case 'read': { if (!ID.test(m.with)) return; const n = this.sql.exec('UPDATE notes SET seen=1 WHERE pal=? AND mine=0 AND seen=0', m.with).rowsWritten; if (n && !this.p!.hide) await this.other(m.with).seen(this.p!.id); return; }
      case 'history': { if (!ID.test(m.with)) return; const l = this.rows('SELECT * FROM notes WHERE pal=? AND n<? ORDER BY n DESC LIMIT 41', m.with, typeof m.before === 'number' ? m.before : 1e15); return this.tell({ t: 'history', with: m.with, notes: l.slice(0, 40).reverse().map((r) => this.note(r)), more: l.length > 40 }); }
      case 'forget': if (ID.test(m.with)) this.sql.exec('DELETE FROM notes WHERE pal=?', m.with); return this.push();
      case 'invite': { if (!ID.test(m.to) || !ROOM_CODE.test(m.code)) return; if (!this.isFriend(m.to) || !this.talk.ok()) return this.no('invite', 'blocked'); const ok = await this.other(m.to).notify('invite', this.who, { code: m.code }); return ok ? this.tell({ t: 'done', what: 'invite', text: 'Invited.' }) : this.no('invite', 'blocked'); }
      case 'dare': { const r = this.run(m.run); if (!r || !ID.test(m.to)) return; if (!this.isFriend(m.to) || !this.talk.ok()) return this.no('dare', 'blocked'); const ok = await this.other(m.to).notify('challenge', this.who, { run: r }); return ok ? this.tell({ t: 'done', what: 'dare', text: 'Challenge sent.' }) : this.no('dare', 'blocked'); }
      case 'dismiss': { const r = this.rows("DELETE FROM notices WHERE n=? RETURNING kind, id", m.n | 0)[0]; if (r?.kind === 'request') await this.other(r.id as string).refused(this.p!.id); return this.push(); }
      case 'block': { if (!ID.test(m.id) || m.id === this.p!.id) return; if (m.on) { const w = await this.other(m.id).card(); if (!w) return; this.sql.exec('INSERT OR REPLACE INTO blocked VALUES(?,?,?)', m.id, w.name, w.tag); this.drop(m.id); this.sql.exec('DELETE FROM notices WHERE id=?', m.id); await this.other(m.id).drop(this.p!.id); } else this.sql.exec('DELETE FROM blocked WHERE id=?', m.id); const l = (this.rows('SELECT id FROM blocked LIMIT 200') as { id: string }[]).map((x) => x.id); await Promise.all([...this.p!.rooms, ...this.p!.halls].map((c) => this.room(c).avoid(this.p!.id, l).catch(() => {}))); return this.push(); }
      case 'report': { if (!ID.test(m.id)) return; const said = this.rows('SELECT text FROM notes WHERE pal=? AND mine=0 ORDER BY n DESC LIMIT 10', m.id).map((r) => `"${r.text as string}"`).join(', '); await this.desk.report(this.p!.id, m.id, line(m.why, 40), line(m.text, 300), said); return this.tell({ t: 'done', what: 'report', text: 'Thank you. The report was sent.' }); }
      case 'erase': return this.erase();
      case 'set': {
        const p = this.p!, was = JSON.stringify([p.name, p.hide, p.private, p.requests, p.open]), hid = p.hide, shy = p.private, free = p.open; if (!this.edits.ok()) return this.no('set', 'fast');
        if (typeof m.name === 'string' && m.name !== p.name) { const d = Math.floor(Date.now() / 86400_000); if (p.renames[0] !== d) p.renames = [d, 0]; if (p.renames[1] >= 5) return this.no('set', 'fast', 'That was the fifth new name today. Try again tomorrow.'); p.renames[1]++; const r = await this.desk.rename(p.id, m.name); if (typeof r === 'string') { this.save(); return this.no('set', r); } p.name = r.name; p.tag = r.tag; }
        if (typeof m.hide === 'boolean') p.hide = m.hide; if (typeof m.private === 'boolean') p.private = m.private; if (typeof m.open === 'boolean') p.open = m.open; if (m.requests === 'all' || m.requests === 'none') p.requests = m.requests; if (was === JSON.stringify([p.name, p.hide, p.private, p.requests, p.open])) return this.push();
        this.save(); if (typeof m.name === 'string') await Promise.all([...p.rooms, ...p.halls].map((c) => this.room(c).named(p.id, p.name, p.tag).catch(() => {}))); if (shy !== p.private) await Promise.all([...p.rooms, ...p.halls].map((c) => this.room(c).shy(p.id, p.private).catch(() => {}))); if (hid !== p.hide || free !== p.open || shy !== p.private || m.name) await this.appear(this.state, this.party, this.riding); return this.push();
      }
    }
  }
  /** Everything this object knows is deleted, and friends and boards forget the player. */
  private async erase() {
    const id = this.p!.id; await this.desk.erase(id); await this.out(4004, 'unknown'); await Promise.all(this.rows('SELECT id FROM friends UNION SELECT id FROM notices').map((r) => this.other(r.id as string).drop(id, true).catch(() => {}))); this.p = null; if (this.later) clearTimeout(this.later); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  private run(r: Challenge | undefined): Challenge | null { return r && MAP_ORDER.includes(r.map) && Number.isInteger(r.seed) && r.score > 0 && r.score < 1e9 ? { map: r.map, seed: r.seed >>> 0, score: Math.round(r.score), weather: line(r.weather, 12) } : null; }
  private keep(pal: string, mine: boolean, text: string, at: number): Note { this.clean(); const r = this.rows('INSERT INTO notes(pal, mine, text, at, seen) VALUES(?,?,?,?,0) RETURNING *', pal, mine ? 1 : 0, text, at)[0]; return this.note(r); }
  /** Messages are kept for 30 days. */
  override async alarm() { if (!this.p) return; this.sweep(); if (this.rows('SELECT 1 FROM notes LIMIT 1')[0] || this.rows('SELECT 1 FROM notices LIMIT 1')[0]) await this.ctx.storage.setAlarm(Date.now() + 86400_000 * 7); }
  /** Also for a player who never comes back. */
  private clean() { if (this.swept) return; this.swept = true; void this.ctx.storage.getAlarm().then((a) => { if (a === null) return this.ctx.storage.setAlarm(Date.now() + LIMIT.keep + 3600_000); }); }
  private sweep() { this.sql.exec('DELETE FROM notes WHERE at<?', Date.now() - LIMIT.keep); for (const r of this.rows("DELETE FROM notices WHERE at<? OR (kind='invite' AND at<?) RETURNING kind, id", Date.now() - LIMIT.keep, Date.now() - 3600_000)) if (r.kind === 'request') this.ctx.waitUntil(this.other(r.id as string).refused(this.p!.id).catch(() => {})); } // so they may ask again

  // ---- what other players' objects call
  async card(): Promise<Person | null> { return this.p ? this.who : null; }
  /** The card this player may see: their own, a friend's, or of somebody they rode with or share a room with. */
  private async cardOf(id: string): Promise<Card | null> {
    const p = this.p!; if (this.isBlocked(id)) return null; if (id === p.id) return this.shown();
    if (!this.isFriend(id) && !p.met?.includes(id) && !(await Promise.all(this.around().map((c) => this.room(c).both(p.id, id).catch(() => false)))).includes(true)) return null; return (await this.other(id).showCard(p.id)) as unknown as Card | null;
  }
  async showCard(to: string): Promise<Card | null> { return !this.p || this.p.hide || this.p.banned || this.isBlocked(to) ? null : this.shown(); }
  /** The scores come from the desk and are kept for two minutes, so that looking at cards costs next to nothing. */
  private async shown(): Promise<Card> {
    const p = this.p!; if (!this.best || Date.now() - this.best.at > 120_000) try { this.best = { at: Date.now(), list: await this.desk.bests(p.id) }; } catch (e) { console.error('card', e); }
    return { look: p.look ?? null, ride: Object.entries(p.rides ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null, wins: p.wins, played: p.played, best: this.best?.list ?? [] };
  }
  async request(from: Person): Promise<Person | Refusal> {
    if (!this.p) return 'unknown'; if (this.isBlocked(from.id) || this.p.requests === 'none') return 'blocked'; if (this.isFriend(from.id)) return this.who; if (this.rows("SELECT 1 FROM notices WHERE kind='request' LIMIT ?", LIMIT.notices).length >= LIMIT.notices) return 'blocked'; await this.notify('request', from, {}); return this.who;
  }
  async accepted(by: Person, seen: Seen): Promise<Seen | null> { const r = this.rows('SELECT * FROM friends WHERE id=?', by.id)[0]; if (!r) return null; this.sql.exec('UPDATE friends SET waits=0, name=?, tag=? WHERE id=?', by.name, by.tag, by.id); this.known.set(by.id, seen); await this.push(); this.tell({ t: 'done', what: 'answer', text: `${by.name} is now your friend.` }); return this.open().length ? this.seenAs() : ['off', '', '']; }
  async refused(by: string): Promise<void> { if (this.p) this.sql.exec('DELETE FROM friends WHERE id=? AND waits=1', by); }
  async drop(id: string, all = false): Promise<void> { if (!this.p) return; if (all) { this.sql.exec('DELETE FROM notes WHERE pal=?', id); this.sql.exec('DELETE FROM notices WHERE id=?', id); } this.sql.exec('DELETE FROM friends WHERE id=?', id); this.known.delete(id); this.tell({ t: 'gone', id }); }
  async hear(from: Person, text: string, at: number): Promise<boolean> { if (!this.p || !this.isFriend(from.id) || this.isBlocked(from.id)) return false; const note = this.keep(from.id, false, text, at); this.tell({ t: 'note', with: from.id, note }); return true; }
  async seen(by: string): Promise<void> { if (this.p && this.sql.exec('UPDATE notes SET seen=1 WHERE pal=? AND mine=1 AND seen=0', by).rowsWritten) this.tell({ t: 'seen', with: by }); }
  async notify(kind: Notice['kind'], from: Person, more: Partial<Notice>): Promise<boolean> { if (!this.p || this.isBlocked(from.id) || (kind !== 'request' && !this.isFriend(from.id))) return false; this.clean(); this.sql.exec('DELETE FROM notices WHERE kind=? AND id=?', kind, from.id); const r = this.rows('INSERT INTO notices(kind, id, name, tag, at, more) VALUES(?,?,?,?,?,?) RETURNING *', kind, from.id, from.name, from.tag, Date.now(), JSON.stringify(more))[0]; this.tell({ t: 'notice', n: this.notice(r) }); return true; }
}
