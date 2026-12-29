// One object per player: the account, friends, messages and notices. No email, no password: the page keeps a long key, the server only its hash.
import { DurableObject } from 'cloudflare:workers';
import { LIMIT, WHY, type Challenge, type Friend, type HomeDown, type HomeUp, type Me, type Note, type Notice, type Person, type Presence, type Refusal } from '../src/net/lobby.ts';
import { VERSION } from '../src/net/protocol.ts';
import { MAP_ORDER } from '../src/data/maps.ts';
import { ID, ROOM_CODE, Rate, code, hash, line, parse, secret, type Env } from './tools.ts';

interface Profile extends Person { key: string; recover: string; hide: boolean; requests: 'all' | 'none'; private: boolean; banned: boolean; wins: number; played: number; skill: number; made: number }
type Row = Record<string, SqlStorageValue>;

export class Player extends DurableObject<Env> {
  private sql = this.ctx.storage.sql; private p: Profile | null; private state: Presence = 'off'; private party = ''; private rate = new Rate(40, 10_000); private talk = new Rate(LIMIT.rate, 10_000); private tries = new Rate(8, 3600_000);
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); this.p = (ctx.storage.kv.get('p') as Profile) ?? null; const live = (ctx.storage.kv.get('live') as [Presence, string]) ?? null; if (live && ctx.getWebSockets().length) [this.state, this.party] = live; }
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
    this.p = { ...who, key: await hash(key), recover: await hash(recover), hide: false, requests: 'all', private: false, banned: false, wins: 0, played: 0, skill: 2000, made: Date.now() }; this.save(); return { key, recover };
  }
  /** For rooms: is this really that player, and how good are they? */
  async verify(key: string): Promise<{ who: Person; skill: number; private: boolean } | Refusal> { if (!this.p || (await hash(key)) !== this.p.key) return 'key'; return this.p.banned ? 'banned' : { who: this.who, skill: this.p.skill, private: this.p.private }; }
  /** The recovery code brings the account to another computer and makes a new code and a new key. The old computer is signed out. */
  async restore(given: string): Promise<{ who: Person; key: string; recover: string } | Refusal> {
    if (!this.p || !this.tries.ok()) return this.p ? 'fast' : 'unknown'; if ((await hash(given.toUpperCase().replace(/[^A-Z0-9]/g, ''))) !== this.p.recover) return 'key'; const key = secret(24), recover = code(16); this.p.key = await hash(key); this.p.recover = await hash(recover); this.save(); for (const w of this.ctx.getWebSockets()) w.close(4001, 'moved'); return { who: this.who, key, recover };
  }
  async ban(on: boolean): Promise<void> { if (!this.p) return; this.p.banned = on; this.save(); if (on) for (const w of this.ctx.getWebSockets()) w.close(4003, 'banned'); }
  async result(won: boolean, score: number, counts: boolean): Promise<void> { if (!this.p) return; this.p.played++; if (won) this.p.wins++; if (counts) this.p.skill = Math.round(this.p.skill * 0.8 + score * 0.2); this.save(); this.push(); }

  // ---- the open page
  override async fetch(req: Request): Promise<Response> { void req; const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); return new Response(null, { status: 101, webSocket: a }); }
  private open() { return this.ctx.getWebSockets().filter((w) => (w.deserializeAttachment() as { ok?: boolean } | null)?.ok); }
  private tell(m: HomeDown) { const s = JSON.stringify(m); for (const w of this.open()) try { w.send(s); } catch { /* just closed */ } }
  private push() { if (this.open().length) this.tell({ t: 'me', me: this.me() }); }
  private no(what: string, why: Refusal, text: string = WHY[why]) { this.tell({ t: 'no', what, why, text }); }
  private friend(r: Row, state: Presence = 'off', party?: string): Friend { const last = this.rows('SELECT * FROM notes WHERE pal=? ORDER BY n DESC LIMIT 1', r.id)[0], unread = this.rows('SELECT COUNT(*) AS n FROM notes WHERE pal=? AND mine=0 AND seen=0', r.id)[0].n as number; return { id: r.id as string, name: r.name as string, tag: r.tag as string, state, party, unread, last: last && this.note(last) }; }
  private note(r: Row): Note { return { n: r.n as number, mine: !!r.mine, text: r.text as string, at: r.at as number, seen: !!r.seen }; }
  private notice(r: Row): Notice { const more = r.more ? JSON.parse(r.more as string) : {}; return { n: r.n as number, kind: r.kind as Notice['kind'], from: { id: r.id as string, name: r.name as string, tag: r.tag as string }, at: r.at as number, ...more }; }
  /** What friends were last known to do. Not stored: asked again whenever the page opens. */ private known = new Map<string, [Presence, string?]>();
  private me(): Me { const p = this.p!; return { ...this.who, hide: p.hide, requests: p.requests, private: p.private, wins: p.wins, played: p.played, friends: this.rows('SELECT * FROM friends WHERE waits=0 ORDER BY name').map((r) => this.friend(r, ...(this.known.get(r.id as string) ?? ['off']) as [Presence, string?])), notices: this.rows('SELECT * FROM notices ORDER BY n DESC LIMIT ?', LIMIT.notices).map((r) => this.notice(r)), blocked: this.rows('SELECT * FROM blocked ORDER BY name') as unknown as Person[] }; }
  private isFriend(id: string) { return !!this.rows('SELECT 1 FROM friends WHERE id=? AND waits=0', id)[0]; } private isBlocked(id: string) { return !!this.rows('SELECT 1 FROM blocked WHERE id=?', id)[0]; }

  override async webSocketMessage(w: WebSocket, raw: string | ArrayBuffer) {
    if (!this.p) { w.close(4004, 'unknown'); return; } if (!this.rate.ok()) { w.close(4008, 'fast'); return; } const m = parse(raw) as HomeUp | null; if (!m) { w.close(4002, 'bad'); return; }
    if (m.t === 'hello') { const bye = (why: Refusal, n: number) => { try { w.send(JSON.stringify({ t: 'no', what: 'hello', why, text: WHY[why] })); w.close(n, why); } catch { /* closed already */ } }; if (m.v !== VERSION) return bye('old', 4010); const v = await this.verify(typeof m.key === 'string' ? m.key : ''); if (typeof v === 'string') return bye(v, 4001); w.serializeAttachment({ ok: true }); this.sweep(); try { w.send(JSON.stringify({ t: 'me', me: this.me() })); } catch { return; /* closed while the key was checked */ } await this.appear('on', ''); return; }
    if (!(w.deserializeAttachment() as { ok?: boolean } | null)?.ok) { w.close(4001, 'key'); return; }
    try { await this.act(m); } catch (e) { console.error('home', m.t, e); this.no(m.t, 'busy'); }
  }
  override async webSocketClose(w: WebSocket) { try { w.close(); } catch { /* closed already */ } if (!this.open().filter((x) => x !== w).length && this.p) await this.appear('off', ''); }
  override async webSocketError(w: WebSocket) { await this.webSocketClose(w); }

  /** Tells friends what this player does and hears in the same breath what they do. */
  private async appear(state: Presence, party: string) {
    const was = this.state; this.state = state; this.party = party; this.ctx.storage.kv.put('live', [state, party]); if (was === 'off' && state !== 'off') this.known.clear(); const [s, c] = this.p!.hide ? (['off', ''] as const) : ([state, party] as const);
    await Promise.all(this.rows('SELECT * FROM friends WHERE waits=0').map(async (r) => { try { const o = (await this.other(r.id as string).presence(this.who, s, c)) as unknown as [Presence, string] | null; if (state === 'off' || !o) return; const old = this.known.get(r.id as string); this.known.set(r.id as string, o); if (old?.[0] !== o[0] || old?.[1] !== o[1]) this.tell({ t: 'friend', f: this.friend(r, ...o) }); } catch { /* that friend is asleep or gone */ } }));
  }
  async presence(from: Person, state: Presence, party: string): Promise<[Presence, string] | null> {
    const r = this.rows('SELECT * FROM friends WHERE id=? AND waits=0', from.id)[0]; if (!this.p || !r) return null; if (r.name !== from.name || r.tag !== from.tag) { this.sql.exec('UPDATE friends SET name=?, tag=? WHERE id=?', from.name, from.tag, from.id); r.name = from.name; r.tag = from.tag; } if (this.open().length) { this.known.set(from.id, [state, party]); this.tell({ t: 'friend', f: this.friend(r, state, party || undefined) }); } return this.p.hide || !this.open().length ? ['off', ''] : [this.state, this.party];
  }

  private async act(m: HomeUp): Promise<void> {
    switch (m.t) {
      case 'state': { const s = m.state === 'riding' ? 'riding' : 'on', c = typeof m.party === 'string' && ROOM_CODE.test(m.party) ? m.party : ''; if (s !== this.state || c !== this.party) await this.appear(s, c); return; }
      case 'add': {
        const id = typeof m.who === 'string' ? (ID.test(m.who) ? m.who : await this.desk.find(m.who.slice(0, 40))) : null; if (!id) return this.no('add', 'unknown'); if (id === this.p!.id) return this.no('add', 'self'); if (this.isFriend(id)) return this.tell({ t: 'done', what: 'add', text: 'You are already friends.' }); if (this.isBlocked(id)) return this.no('add', 'blocked', 'You blocked this player. Unblock them first.'); if (this.rows('SELECT 1 FROM friends LIMIT ?', LIMIT.friends).length >= LIMIT.friends) return this.no('add', 'full', 'Your friends list is full.');
        const back = this.rows("SELECT n FROM notices WHERE kind='request' AND id=?", id)[0]; if (back) return this.act({ t: 'answer', n: back.n as number, yes: true }); // both asked: that is a yes
        const r = await this.other(id).request(this.who); if (typeof r === 'string') return this.no('add', r); this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,?,?,1)', id, r.name, r.tag); return this.tell({ t: 'done', what: 'add', text: `Request sent to ${r.name}#${r.tag}.` });
      }
      case 'answer': { const r = this.rows("SELECT * FROM notices WHERE n=? AND kind='request'", m.n | 0)[0]; if (!r) return this.push(); this.sql.exec('DELETE FROM notices WHERE n=?', r.n); const id = r.id as string; if (m.yes) { const o = (await this.other(id).accepted(this.who)) as unknown as [Presence, string] | null; if (!o) return this.no('answer', 'gone', 'This request is no longer open.'); this.sql.exec('INSERT OR REPLACE INTO friends VALUES(?,?,?,0)', id, r.name, r.tag); this.known.set(id, o); } else await this.other(id).refused(this.p!.id); return this.push(); }
      case 'remove': if (!ID.test(m.id)) return; this.drop(m.id); await this.other(m.id).drop(this.p!.id); return this.push();
      case 'say': {
        const text = line(m.text, LIMIT.text); if (!text || !ID.test(m.to)) return; if (!this.isFriend(m.to)) return this.no('say', 'blocked', 'You can only write to friends.'); if (!this.talk.ok()) return this.no('say', 'fast'); const at = Date.now(); if (!(await this.other(m.to).hear(this.who, text, at))) return this.no('say', 'blocked'); return this.tell({ t: 'note', with: m.to, note: this.keep(m.to, true, text, at) });
      }
      case 'read': { if (!ID.test(m.with)) return; const n = this.sql.exec('UPDATE notes SET seen=1 WHERE pal=? AND mine=0 AND seen=0', m.with).rowsWritten; if (n) await this.other(m.with).seen(this.p!.id); return; }
      case 'history': { if (!ID.test(m.with)) return; const l = this.rows('SELECT * FROM notes WHERE pal=? AND n<? ORDER BY n DESC LIMIT 41', m.with, typeof m.before === 'number' ? m.before : 1e15); return this.tell({ t: 'history', with: m.with, notes: l.slice(0, 40).reverse().map((r) => this.note(r)), more: l.length > 40 }); }
      case 'forget': if (ID.test(m.with)) this.sql.exec('DELETE FROM notes WHERE pal=?', m.with); return this.push();
      case 'invite': { if (!ID.test(m.to) || !ROOM_CODE.test(m.code)) return; if (!this.isFriend(m.to) || !this.talk.ok()) return this.no('invite', 'blocked'); const ok = await this.other(m.to).notify('invite', this.who, { code: m.code }); return ok ? this.tell({ t: 'done', what: 'invite', text: 'Invited.' }) : this.no('invite', 'blocked'); }
      case 'dare': { const r = this.run(m.run); if (!r || !ID.test(m.to)) return; if (!this.isFriend(m.to) || !this.talk.ok()) return this.no('dare', 'blocked'); const ok = await this.other(m.to).notify('challenge', this.who, { run: r }); return ok ? this.tell({ t: 'done', what: 'dare', text: 'Challenge sent.' }) : this.no('dare', 'blocked'); }
      case 'dismiss': this.sql.exec('DELETE FROM notices WHERE n=?', m.n | 0); return this.push();
      case 'block': { if (!ID.test(m.id) || m.id === this.p!.id) return; if (m.on) { const w = await this.other(m.id).card(); if (!w) return; this.sql.exec('INSERT OR REPLACE INTO blocked VALUES(?,?,?)', m.id, w.name, w.tag); this.drop(m.id); this.sql.exec('DELETE FROM notices WHERE id=?', m.id); await this.other(m.id).drop(this.p!.id); } else this.sql.exec('DELETE FROM blocked WHERE id=?', m.id); return this.push(); }
      case 'report': { if (!ID.test(m.id)) return; const said = this.rows('SELECT text FROM notes WHERE pal=? AND mine=0 ORDER BY n DESC LIMIT 10', m.id).map((r) => r.text).reverse().join(' | '); await this.desk.report(this.p!.id, m.id, line(m.why, 40), `${line(m.text, 300)}${said ? ' || last messages: ' + said : ''}`); return this.tell({ t: 'done', what: 'report', text: 'Thank you. The report was sent.' }); }
      case 'set': {
        const p = this.p!; if (typeof m.name === 'string' && m.name !== p.name) { const r = await this.desk.rename(p.id, m.name); if (typeof r === 'string') return this.no('set', r); p.name = r.name; p.tag = r.tag; } const hid = p.hide; if (typeof m.hide === 'boolean') p.hide = m.hide; if (typeof m.private === 'boolean') p.private = m.private; if (m.requests === 'all' || m.requests === 'none') p.requests = m.requests; this.save(); if (hid !== p.hide || m.name) await this.appear(this.state, this.party); return this.push();
      }
    }
  }
  private run(r: Challenge | undefined): Challenge | null { return r && MAP_ORDER.includes(r.map) && Number.isInteger(r.seed) && r.score > 0 && r.score < 1e9 ? { map: r.map, seed: r.seed >>> 0, score: Math.round(r.score), weather: line(r.weather, 12) } : null; }
  private keep(pal: string, mine: boolean, text: string, at: number): Note { const r = this.rows('INSERT INTO notes(pal, mine, text, at, seen) VALUES(?,?,?,?,0) RETURNING *', pal, mine ? 1 : 0, text, at)[0]; return this.note(r); }
  /** Messages are kept for 30 days. */
  private sweep() { this.sql.exec('DELETE FROM notes WHERE at<?', Date.now() - LIMIT.keep); this.sql.exec("DELETE FROM notices WHERE at<? OR (kind='invite' AND at<?)", Date.now() - LIMIT.keep, Date.now() - 3600_000); }

  // ---- what other players' objects call
  async card(): Promise<Person | null> { return this.p ? this.who : null; }
  async request(from: Person): Promise<Person | Refusal> {
    if (!this.p) return 'unknown'; if (this.isBlocked(from.id) || this.p.requests === 'none') return 'blocked'; if (this.isFriend(from.id)) return this.who; if (this.rows("SELECT 1 FROM notices WHERE kind='request' LIMIT ?", LIMIT.notices).length >= LIMIT.notices) return 'blocked'; await this.notify('request', from, {}); return this.who;
  }
  async accepted(by: Person): Promise<[Presence, string] | null> { const r = this.rows('SELECT * FROM friends WHERE id=?', by.id)[0]; if (!r) return null; this.sql.exec('UPDATE friends SET waits=0, name=?, tag=? WHERE id=?', by.name, by.tag, by.id); this.known.set(by.id, ['on']); this.push(); this.tell({ t: 'done', what: 'answer', text: `${by.name} is now your friend.` }); return this.p!.hide ? ['off', ''] : [this.open().length ? this.state : 'off', this.party]; }
  async refused(by: string): Promise<void> { if (this.p) this.sql.exec('DELETE FROM friends WHERE id=? AND waits=1', by); }
  async drop(id: string): Promise<void> { if (!this.p) return; this.sql.exec('DELETE FROM friends WHERE id=?', id); this.known.delete(id); this.tell({ t: 'gone', id }); }
  async hear(from: Person, text: string, at: number): Promise<boolean> { if (!this.p || !this.isFriend(from.id) || this.isBlocked(from.id)) return false; const note = this.keep(from.id, false, text, at); this.tell({ t: 'note', with: from.id, note }); return true; }
  async seen(by: string): Promise<void> { if (this.p && this.sql.exec('UPDATE notes SET seen=1 WHERE pal=? AND mine=1 AND seen=0', by).rowsWritten) this.tell({ t: 'seen', with: by }); }
  async notify(kind: Notice['kind'], from: Person, more: Partial<Notice>): Promise<boolean> { if (!this.p || this.isBlocked(from.id) || (kind !== 'request' && !this.isFriend(from.id))) return false; this.sql.exec('DELETE FROM notices WHERE kind=? AND id=?', kind, from.id); const r = this.rows('INSERT INTO notices(kind, id, name, tag, at, more) VALUES(?,?,?,?,?,?) RETURNING *', kind, from.id, from.name, from.tag, Date.now(), JSON.stringify(more))[0]; this.tell({ t: 'notice', n: this.notice(r) }); return true; }
}
