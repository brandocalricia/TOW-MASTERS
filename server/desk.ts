// One desk for the whole game: names and tags, the search for opponents, boards, reports and bans. It sleeps whenever nobody needs it.
import { DurableObject } from 'cloudflare:workers';
import type { BoardRow, Person, Refusal } from '../src/net/lobby.ts';
import type { Mode } from '../src/net/match.ts';
import { MAP_ORDER, type MapId } from '../src/data/maps.ts';
import { Rate, code, goodName, newRoomCode, secret, type Env } from './tools.ts';

/** A party that looks for a match. */
export interface Seeker { code: string; ids: string[]; size: number; skill: number; gear: number; mode: Mode; teams: boolean; region: string; at: number }
/** Seconds after which a match starts with bots in the free places. */
const PATIENCE = 30;
export const week = (t = Date.now()) => Math.floor((t / 86400_000 + 3) / 7);

export class Desk extends DurableObject<Env> {
  private sql = this.ctx.storage.sql; private queue: Seeker[] = []; private timer: ReturnType<typeof setInterval> | null = null; private signups = new Map<string, Rate>(); private busy = false;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS names(id TEXT PRIMARY KEY, low TEXT NOT NULL, name TEXT NOT NULL, tag TEXT NOT NULL, UNIQUE(low, tag)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS board(map TEXT, week INTEGER, id TEXT, score INTEGER, name TEXT, tag TEXT, at INTEGER, PRIMARY KEY(map, week, id)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS best ON board(map, week, score DESC);
      CREATE TABLE IF NOT EXISTS reports(n INTEGER PRIMARY KEY AUTOINCREMENT, by TEXT, who TEXT, name TEXT, why TEXT, text TEXT, at INTEGER, open INTEGER DEFAULT 1);
      CREATE TABLE IF NOT EXISTS bans(id TEXT PRIMARY KEY, why TEXT, at INTEGER) WITHOUT ROWID;`);
  }
  private one<T>(q: string, ...a: (string | number)[]): T | null { return ([...this.sql.exec(q, ...a)][0] as T) ?? null; }

  // ---- names
  async register(raw: string, from: string): Promise<{ id: string; name: string; tag: string } | Refusal> {
    const r = this.signups.get(from) ?? new Rate(6, 3600_000); this.signups.set(from, r); if (this.signups.size > 5000) this.signups.clear(); if (!r.ok()) return 'fast';
    const name = goodName(raw); if (!name) return 'name'; const id = secret(12), tag = this.freeTag(name); if (!tag) return 'name'; this.sql.exec('INSERT INTO names VALUES(?,?,?,?)', id, name.toLowerCase(), name, tag); return { id, name, tag };
  }
  private freeTag(name: string): string | null { for (let i = 0; i < 40; i++) { const t = i < 30 ? code(4, '0123456789') : code(6, '0123456789'); if (!this.one('SELECT 1 FROM names WHERE low=? AND tag=?', name.toLowerCase(), t)) return t; } return null; }
  async rename(id: string, raw: string): Promise<{ name: string; tag: string } | Refusal> {
    const name = goodName(raw), was = this.one<{ low: string; tag: string }>('SELECT low, tag FROM names WHERE id=?', id); if (!name || !was) return 'name'; const free = was.low === name.toLowerCase() || !this.one('SELECT 1 FROM names WHERE low=? AND tag=?', name.toLowerCase(), was.tag), tag = free ? was.tag : this.freeTag(name); if (!tag) return 'name';
    this.sql.exec('UPDATE names SET low=?, name=?, tag=? WHERE id=?', name.toLowerCase(), name, tag, id); this.sql.exec('UPDATE board SET name=?, tag=? WHERE id=?', name, tag, id); return { name, tag };
  }
  async find(full: string): Promise<string | null> { const m = /^(.+)#(\d{4,6})$/.exec(full.trim()); return m ? this.one<{ id: string }>('SELECT id FROM names WHERE low=? AND tag=?', m[1].trim().toLowerCase(), m[2])?.id ?? null : null; }

  // ---- boards: only results the server worked out itself
  async score(map: MapId, p: Person, score: number): Promise<void> {
    if (!MAP_ORDER.includes(map) || !(score > 0)) return; for (const w of [0, week()]) this.sql.exec('INSERT INTO board VALUES(?,?,?,?,?,?,?) ON CONFLICT(map, week, id) DO UPDATE SET score=excluded.score, name=excluded.name, tag=excluded.tag, at=excluded.at WHERE excluded.score > board.score', map, w, p.id, score, p.name, p.tag, Date.now());
  }
  async board(map: MapId, span: 'week' | 'all', me: string, only: string[] | null): Promise<BoardRow[]> {
    const w = span === 'week' ? week() : 0, row = (x: Record<string, unknown>, rank: number): BoardRow => ({ rank, name: x.name as string, tag: x.tag as string, score: x.score as number, at: x.at as number, you: x.id === me });
    if (only) { const ids = [me, ...only].slice(0, 95); return [...this.sql.exec(`SELECT * FROM board WHERE map=? AND week=? AND id IN (${ids.map(() => '?').join()}) ORDER BY score DESC LIMIT 50`, map, w, ...ids)].map((x, i) => row(x, i + 1)); }
    const top = [...this.sql.exec('SELECT * FROM board WHERE map=? AND week=? ORDER BY score DESC LIMIT 50', map, w)].map((x, i) => row(x, i + 1)); if (me && !top.some((x) => x.you)) { const mine = this.one<Record<string, unknown>>('SELECT * FROM board WHERE map=? AND week=? AND id=?', map, w, me); if (mine) top.push(row(mine, 1 + (this.one<{ n: number }>('SELECT COUNT(*) AS n FROM (SELECT 1 FROM board WHERE map=? AND week=? AND score>? LIMIT 1000)', map, w, mine.score as number)?.n ?? 0))); } return top;
  }

  // ---- reports and bans, for the owner's page
  async report(by: string, who: string, why: string, text: string): Promise<void> { if ((this.one<{ n: number }>('SELECT COUNT(*) AS n FROM (SELECT 1 FROM reports WHERE by=? AND at>? LIMIT 20)', by, Date.now() - 86400_000)?.n ?? 0) >= 10) return; const p = this.one<{ name: string; tag: string }>('SELECT name, tag FROM names WHERE id=?', who); if (p) this.sql.exec('INSERT INTO reports(by, who, name, why, text, at) VALUES(?,?,?,?,?,?)', by, who, `${p.name}#${p.tag}`, why.slice(0, 40), text.slice(0, 1500), Date.now()); }
  async reports(): Promise<unknown[]> { return [...this.sql.exec('SELECT r.*, (SELECT 1 FROM bans b WHERE b.id=r.who) AS banned FROM reports r ORDER BY open DESC, n DESC LIMIT 200')]; }
  async close(n: number): Promise<void> { this.sql.exec('UPDATE reports SET open=0 WHERE n=?', n); }
  async ban(id: string, on: boolean, why: string): Promise<void> { if (on) { this.sql.exec('INSERT OR REPLACE INTO bans VALUES(?,?,?)', id, why.slice(0, 200), Date.now()); this.sql.exec('DELETE FROM board WHERE id=?', id); } else this.sql.exec('DELETE FROM bans WHERE id=?', id); await this.env.PLAYER.get(this.env.PLAYER.idFromName(id)).ban(on); }

  // ---- finding opponents
  async seek(s: Omit<Seeker, 'at'>): Promise<void> { this.queue = this.queue.filter((q) => q.code !== s.code); this.queue.push({ ...s, at: Date.now() }); this.timer ??= setInterval(() => void this.pair(), 1000); }
  async unseek(c: string): Promise<void> { this.queue = this.queue.filter((q) => q.code !== c); }
  async waiting(): Promise<number> { return this.queue.reduce((a, q) => a + q.size, 0); }
  /** Two parties fit when they want the same thing and are close enough; what is close enough widens with waiting. */
  private fits(a: Seeker, b: Seeker, now: number): boolean {
    if (a.mode !== b.mode || a.teams !== b.teams || a.size + b.size > 4 || a.ids.some((x) => b.ids.includes(x))) return false; const t = Math.max(now - a.at, now - b.at) / 1000, k = 1 + t / 6;
    return Math.abs(Math.log((a.skill + 800) / (b.skill + 800))) < 0.35 * k && Math.abs(a.gear - b.gear) < 9 * k && (a.region === b.region || t > 8);
  }
  private async pair() {
    if (this.busy) return; this.busy = true; try {
      const now = Date.now(); this.queue.sort((a, b) => a.at - b.at);
      for (const first of [...this.queue]) {
        if (!this.queue.includes(first)) continue; const group = [first]; let n = first.size; for (const q of this.queue) if (n < 4 && !group.includes(q) && n + q.size <= 4 && group.every((g) => this.fits(g, q, now))) { group.push(q); n += q.size; }
        const waited = (now - first.at) / 1000; if (n < 4 && waited < PATIENCE && !(n >= 2 && waited > PATIENCE / 2 && (!first.teams || n % 2 === 0))) continue;
        this.queue = this.queue.filter((q) => !group.includes(q)); const c = newRoomCode(), room = this.env.ROOM.get(this.env.ROOM.idFromName(c)); try { await room.open({ code: c, open: true, mode: first.mode, teams: first.teams, parties: group.map((g) => g.ids) }); await Promise.all(group.map((g) => this.env.ROOM.get(this.env.ROOM.idFromName(g.code)).go(c))); } catch (e) { console.error('match', e); }
      }
      if (!this.queue.length && this.timer) { clearInterval(this.timer); this.timer = null; }
    } finally { this.busy = false; }
  }
}
