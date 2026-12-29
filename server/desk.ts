// One desk for the whole game: names and tags, the search for opponents, boards, reports and bans. It sleeps whenever nobody needs it.
import { DurableObject } from 'cloudflare:workers';
import type { BoardRow, Person, Refusal } from '../src/net/lobby.ts';
import type { Mode } from '../src/net/match.ts';
import { MAP_ORDER, type MapId } from '../src/data/maps.ts';
import { hash, code, goodName, newRoomCode, secret, type Env } from './tools.ts';

/** A party that looks for a match. */
export interface Seeker { code: string; ids: string[]; size: number; skill: number; gear: number; /** players blocked by somebody in this party */ avoid: string[]; mode: Mode; teams: boolean; region: string; at: number }
/** Seconds after which a match starts with bots in the free places. */
const PATIENCE = 30;
export const week = (t = Date.now()) => Math.floor((t / 86400_000 + 3) / 7);

export class Desk extends DurableObject<Env> {
  private sql = this.ctx.storage.sql; private queue: Seeker[] = []; private timer: ReturnType<typeof setInterval> | null = null; private busy = false;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS names(id TEXT PRIMARY KEY, low TEXT NOT NULL, name TEXT NOT NULL, tag TEXT NOT NULL, UNIQUE(low, tag)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS board(map TEXT, week INTEGER, id TEXT, score INTEGER, name TEXT, tag TEXT, at INTEGER, PRIMARY KEY(map, week, id)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS best ON board(map, week, score DESC);
      CREATE INDEX IF NOT EXISTS mine ON board(id);
      CREATE TABLE IF NOT EXISTS reports(n INTEGER PRIMARY KEY AUTOINCREMENT, by TEXT, who TEXT, name TEXT, why TEXT, text TEXT, said TEXT, at INTEGER, open INTEGER DEFAULT 1);
      CREATE INDEX IF NOT EXISTS sent ON reports(by, at);
      CREATE TABLE IF NOT EXISTS signups(who TEXT, hour INTEGER, n INTEGER, PRIMARY KEY(who, hour)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS bans(id TEXT PRIMARY KEY, why TEXT, at INTEGER) WITHOUT ROWID;`);
  }
  private one<T>(q: string, ...a: (string | number)[]): T | null { return ([...this.sql.exec(q, ...a)][0] as T) ?? null; }

  // ---- names
  async register(raw: string, addr: string): Promise<{ id: string; name: string; tag: string } | Refusal> {
    let salt = this.ctx.storage.kv.get('salt') as string | undefined; if (!salt) this.ctx.storage.kv.put('salt', (salt = secret(24))); const from = (await hash(salt + addr)).slice(0, 16);
    const name = goodName(raw); if (!name) return 'name'; const hour = Math.floor(Date.now() / 3600_000), n = this.one<{ n: number }>('SELECT n FROM signups WHERE who=? AND hour=?', from, hour)?.n ?? 0; if (n >= 6) return 'fast'; // stored, because this object sleeps: a mark mixed with a secret, never the address, and only for some hours
    if (!n) { this.sql.exec('DELETE FROM signups WHERE hour<?', hour); if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 2 * 3600_000); } this.sql.exec('INSERT INTO signups VALUES(?,?,1) ON CONFLICT(who, hour) DO UPDATE SET n=n+1', from, hour); const id = secret(12), tag = this.freeTag(name); if (!tag) return 'name'; this.sql.exec('INSERT INTO names VALUES(?,?,?,?)', id, name.toLowerCase(), name, tag); return { id, name, tag };
  }
  override async alarm() { this.sql.exec('DELETE FROM signups WHERE hour<?', Math.floor(Date.now() / 3600_000)); this.sql.exec('DELETE FROM reports WHERE at<?', Date.now() - 180 * 86400_000); if (this.one('SELECT 1 FROM signups LIMIT 1')) await this.ctx.storage.setAlarm(Date.now() + 2 * 3600_000); else if (this.one('SELECT 1 FROM reports LIMIT 1')) await this.ctx.storage.setAlarm(Date.now() + 7 * 86400_000); }
  private freeTag(name: string): string | null { for (let i = 0; i < 40; i++) { const t = i < 30 ? code(4, '0123456789') : code(6, '0123456789'); if (!this.one('SELECT 1 FROM names WHERE low=? AND tag=?', name.toLowerCase(), t)) return t; } return null; }
  async rename(id: string, raw: string): Promise<{ name: string; tag: string } | Refusal> {
    const name = goodName(raw), was = this.one<{ low: string; tag: string }>('SELECT low, tag FROM names WHERE id=?', id); if (!name || !was) return 'name'; const free = was.low === name.toLowerCase() || !this.one('SELECT 1 FROM names WHERE low=? AND tag=?', name.toLowerCase(), was.tag), tag = free ? was.tag : this.freeTag(name); if (!tag) return 'name';
    this.sql.exec('UPDATE names SET low=?, name=?, tag=? WHERE id=?', name.toLowerCase(), name, tag, id); this.sql.exec('UPDATE board SET name=?, tag=? WHERE id=?', name, tag, id); return { name, tag };
  }
  async find(full: string): Promise<string | null> { const m = /^(.+)#(\d{4,6})$/.exec(full.trim()); return m ? this.one<{ id: string }>('SELECT id FROM names WHERE low=? AND tag=?', m[1].trim().toLowerCase(), m[2])?.id ?? null : null; }

  // ---- boards: only results the server worked out itself
  async score(map: MapId, p: Person, score: number): Promise<void> {
    if (!MAP_ORDER.includes(map) || !(score > 0) || this.one('SELECT 1 FROM bans WHERE id=?', p.id) || !this.one('SELECT 1 FROM names WHERE id=?', p.id)) return; const now = week(); if (this.swept !== now) { this.swept = now; this.sql.exec('DELETE FROM board WHERE week>0 AND week<?', now - 1); } for (const w of [0, now]) this.sql.exec('INSERT INTO board VALUES(?,?,?,?,?,?,?) ON CONFLICT(map, week, id) DO UPDATE SET score=excluded.score, name=excluded.name, tag=excluded.tag, at=excluded.at WHERE excluded.score > board.score', map, w, p.id, score, p.name, p.tag, Date.now());
  }
  private swept = 0; private kept = new Map<string, { at: number; rows: Record<string, SqlStorageValue>[] }>();
  /** The best 300 of a map, read again at most every two minutes: a page that asks all day cannot use up the day's reading. */
  private best(map: MapId, w: number) { const k = map + w, old = this.kept.get(k); if (old && Date.now() - old.at < 120_000) return old.rows; const rows = [...this.sql.exec('SELECT * FROM board WHERE map=? AND week=? ORDER BY score DESC LIMIT 300', map, w)]; this.kept.set(k, { at: Date.now(), rows }); return rows; }
  async board(map: MapId, span: 'week' | 'all', me: string, only: string[] | null): Promise<BoardRow[]> {
    const w = span === 'week' ? week() : 0, row = (x: Record<string, unknown>, rank: number): BoardRow => ({ rank, name: x.name as string, tag: x.tag as string, score: x.score as number, at: x.at as number, you: x.id === me });
    if (only) { const ids = [me, ...only].slice(0, 95); return [...this.sql.exec(`SELECT * FROM board WHERE map=? AND week=? AND id IN (${ids.map(() => '?').join()})`, map, w, ...ids)].sort((a, b) => (b.score as number) - (a.score as number)).slice(0, 50).map((x, i) => row(x, i + 1)); }
    // your own newest result counts at once, even while the list is a minute old; rank 301 means "beyond the best 300"
    const mine = me ? this.one<Record<string, SqlStorageValue>>('SELECT * FROM board WHERE map=? AND week=? AND id=?', map, w, me) : null, all = this.best(map, w).filter((x) => x.id !== me); if (mine) { const at = all.findIndex((x) => (x.score as number) < (mine.score as number)); all.splice(at < 0 ? all.length : at, 0, mine); }
    const top = all.slice(0, 50).map((x, i) => row(x, i + 1)), at = mine ? all.indexOf(mine) : -1; if (at >= 50) top.push(row(mine!, at + 1)); return top;
  }

  /** For the player's card: the best result on every map, best first. */
  async bests(id: string): Promise<{ map: MapId; score: number }[]> { return [...this.sql.exec('SELECT map, score FROM board WHERE id=? AND week=0 ORDER BY score DESC', id)].map((r) => ({ map: r.map as MapId, score: r.score as number })).filter((r) => MAP_ORDER.includes(r.map)); }

  // ---- reports and bans, for the owner's page
  async report(by: string, who: string, why: string, text: string, said: string): Promise<void> { if ((this.one<{ n: number }>('SELECT COUNT(*) AS n FROM (SELECT 1 FROM reports WHERE by=? AND at>? LIMIT 20)', by, Date.now() - 86400_000)?.n ?? 0) >= 10) return; const p = this.one<{ name: string; tag: string }>('SELECT name, tag FROM names WHERE id=?', who); if (p) this.sql.exec('INSERT INTO reports(by, who, name, why, text, said, at) VALUES(?,?,?,?,?,?,?)', by, who, `${p.name}#${p.tag}`, why.slice(0, 40), text.slice(0, 400), said.slice(0, 3300), Date.now()); if (p && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 7 * 86400_000); this.sql.exec('DELETE FROM reports WHERE at<?', Date.now() - 180 * 86400_000); }
  async reports(): Promise<unknown[]> { return [...this.sql.exec('SELECT r.*, (SELECT 1 FROM bans b WHERE b.id=r.who) AS banned FROM reports r ORDER BY open DESC, n DESC LIMIT 200')]; }
  async close(n: number): Promise<void> { this.sql.exec('UPDATE reports SET open=0 WHERE n=?', n); }
  async ban(id: string, on: boolean, why: string): Promise<void> { if (on) { this.sql.exec('INSERT OR REPLACE INTO bans VALUES(?,?,?)', id, why.slice(0, 200), Date.now()); this.sql.exec('DELETE FROM board WHERE id=?', id); this.kept.clear(); } else this.sql.exec('DELETE FROM bans WHERE id=?', id); await this.env.PLAYER.get(this.env.PLAYER.idFromName(id)).ban(on); }

  /** The player deletes the account. A ban stays, so it cannot be shaken off. */
  async erase(id: string): Promise<void> { for (const t of ['names', 'board']) this.sql.exec(`DELETE FROM ${t} WHERE id=?`, id); this.kept.clear(); }

  // ---- finding opponents
  async seek(s: Omit<Seeker, 'at'>): Promise<void> { this.queue = this.queue.filter((q) => q.code !== s.code); this.queue.push({ ...s, at: Date.now() }); this.timer ??= setInterval(() => void this.pair(), 1000); }
  async unseek(c: string): Promise<void> { this.queue = this.queue.filter((q) => q.code !== c); }
  async waiting(): Promise<number> { return this.queue.reduce((a, q) => a + q.size, 0); }
  /** Two parties fit when they want the same thing and are close enough; what is close enough widens with waiting. */
  private fits(a: Seeker, b: Seeker, now: number): boolean {
    if (a.mode !== b.mode || a.teams !== b.teams || a.size + b.size > 4 || a.ids.some((x) => b.ids.includes(x) || b.avoid.includes(x)) || b.ids.some((x) => a.avoid.includes(x))) return false; const t = Math.max(now - a.at, now - b.at) / 1000, k = 1 + t / 6;
    return Math.abs(Math.log((a.skill + 800) / (b.skill + 800))) < 0.35 * k && Math.abs(a.gear - b.gear) < 9 * k && (a.region === b.region || t > 8);
  }
  private async pair() {
    if (this.busy) return; this.busy = true; try {
      const now = Date.now(); this.queue.sort((a, b) => a.at - b.at);
      for (const first of [...this.queue]) {
        if (!this.queue.includes(first)) continue; const group = [first]; let n = first.size; for (const q of this.queue) if (n < 4 && !group.includes(q) && n + q.size <= 4 && group.every((g) => this.fits(g, q, now))) { group.push(q); n += q.size; }
        const waited = (now - first.at) / 1000; if (n < 4 && waited < PATIENCE && !(n >= 2 && waited > PATIENCE / 2 && (!first.teams || n % 2 === 0))) continue;
        this.queue = this.queue.filter((q) => !group.includes(q)); const c = newRoomCode(), room = this.env.ROOM.get(this.env.ROOM.idFromName(c)); try { await room.open({ code: c, open: true, mode: first.mode, teams: first.teams, parties: group.map((g) => g.ids) }); await Promise.allSettled(group.map((g) => this.env.ROOM.get(this.env.ROOM.idFromName(g.code)).go(c))); /* a party that cannot be reached ends its own search */ } catch (e) { console.error('match', e); this.queue.push(...group.filter((g) => now - g.at < 70_000)); }
      }
      if (!this.queue.length && this.timer) { clearInterval(this.timer); this.timer = null; }
    } finally { this.busy = false; }
  }
}
