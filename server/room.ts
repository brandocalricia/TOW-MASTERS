// A party or a public match: the people, the rules, and while a match runs, the referee. Everybody in it has one socket here.
import { DurableObject } from 'cloudflare:workers';
import { EMOTES, FULL_TODAY, LIMIT, NO_ACCOUNT, RULES, WHY, type Kit, type Person, type Phase, type Refusal, type RoomDown, type RoomState, type RoomUp, type Rules, type Seat } from '../src/net/lobby.ts';
import { Match, type Course, type Entry, type Mode } from '../src/net/match.ts';
import { HZ, MAX_IN, MAX_RIDERS, SNAP_MS, VERSION, enum_, packClock, readClock, readKeys } from '../src/net/protocol.ts';
import { cleanKit, gearOf, strength } from '../src/net/kit.ts';
import { fairSides, realWin, teaches, uneven } from '../src/net/sides.ts';
import { MAPS, MAP_ORDER, type MapId } from '../src/data/maps.ts';
import { BOATS, RIDES } from '../src/data/gear.ts';
import { ID, Rate, accept, line, parse, reason, type Env } from './tools.ts';

/** Seconds: to vote, to load the map, from "everyone is there" to the start, for the results, before an empty room is forgotten; ms a lost player keeps the place. */
const VOTE = 12, LOAD = 45, COUNT = 5, AFTER = 45, BACK = 30_000;
const CUT: RoomDown = { t: 'no', what: 'match', why: 'busy', text: 'The ride was cut off by a restart of the server. Sorry! You can start again.' };
const BOT_NAMES = ['Bo Splash', 'Tina Tow', 'Rusty Rope', 'Wanda Wake', 'Chip Drywell', 'Mel Marina', 'Gus Buoy', 'Dot Rapids'];
type Member = Seat & { skill: number; /** time the connection broke, 0 = connected */ lost: number; again: boolean; /** nobody may watch */ shy: boolean; blocked: string[] };
interface Saved { code: string; open: boolean; host: string; rules: Rules; members: Member[]; expected: string[]; seeking: boolean; /** a match is on that only lives in memory: found after waking up, it was cut off */ live: boolean }
interface Tag { id: string; slot: number; watch: boolean; name: string; tag: string }

export class Room extends DurableObject<Env> {
  private s: Saved | null; private phase: Phase = 'wait'; private vote: RoomState['vote'] = null; private votes = new Map<number, number>(); private until = 0; private course: Course | null = null; private startAt = 0; private match: Match | null = null; private places: RoomState['places'] = null; private sides: RoomState['sides'] = null; private cut = 0; private due = 0; private voted = false; private alone = 0; private joining = new WeakSet<WebSocket>(); private writing: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null; private later: ReturnType<typeof setTimeout> | null = null; private rates = new WeakMap<WebSocket, { all: Rate; talk: Rate; full: Rate; edit: Rate; strikes: number }>(); private parties: string[][] = [];
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env); this.s = (ctx.storage.kv.get('s') as Saved) ?? null;
    if (this.s) { const here = new Set(ctx.getWebSockets().map((w) => this.tagOf(w)?.id)); for (const m of this.s.members) if (!m.bot && !here.has(m.id) && m.here) { m.here = false; m.lost = Date.now(); } if (this.s.members.some((m) => m.lost)) setTimeout(() => this.tidy(), BACK + 500); }
    if (this.s?.seeking) { this.s.seeking = false; this.save(); setTimeout(() => { if (this.s) { void this.desk().unseek(this.s.code).catch(() => {}); this.show(); } }, 0); }
    if (this.s?.live) { this.s.live = false; this.save(); setTimeout(() => this.broken(), 0); }
  }
  private save() { if (this.writing) { clearTimeout(this.writing); this.writing = null; } this.ctx.storage.kv.put('s', this.s); }
  /** Written once after a row of quick changes. */
  private soon() { this.writing ??= setTimeout(() => { this.writing = null; if (this.s) this.save(); }, 1500); }
  private tagOf(w: WebSocket) { const t = w.deserializeAttachment() as Tag | null; return t?.id ? t : null; }
  /** The server was restarted in the middle of a match: a party starts over, a public match is over. */
  private broken() { if (!this.s) return; this.cut = Date.now(); this.tell(CUT); if (this.s.open) this.disband(); else this.show(); }
  private disband() { for (const w of this.ctx.getWebSockets()) { w.serializeAttachment(null); try { w.close(1000, 'bye'); } catch { /* closed already */ } } this.s!.members = []; this.stop(); this.save(); void this.ctx.storage.setAlarm(Date.now() + 30_000); }
  /** An account moved to another computer or was shut out. */
  async expel(id: string, why: string): Promise<void> { for (const w of this.ctx.getWebSockets()) if (this.tagOf(w)?.id === id) { w.serializeAttachment(null); try { w.close(4001, why); } catch { /* closed already */ } } const m = this.s?.members.find((x) => x.id === id); if (m) await this.gone(m); else this.show(); }
  /** Somebody here blocked a player or let them back in: counts at once, also for the party chat. */
  async avoid(id: string, blocked: string[]): Promise<void> { const m = this.s?.members.find((x) => x.id === id); if (!m) return; m.blocked = blocked; this.soon(); this.eyes(blocked); this.show(); }
  /** Somebody changed "nobody may watch me". */
  /** Somebody in here has a new name. */
  async named(id: string, name: string, tag: string): Promise<void> { for (const w of this.ctx.getWebSockets()) { const t = this.tagOf(w); if (t?.id === id) w.serializeAttachment({ ...t, name, tag }); } const m = this.s?.members.find((x) => x.id === id); if (!m || (m.name === name && m.tag === tag)) return; m.name = name; m.tag = tag; this.soon(); this.show(); }
  async shy(id: string, on: boolean): Promise<void> { const m = this.s?.members.find((x) => x.id === id); if (!m || m.shy === on) return; m.shy = on; this.soon(); this.eyes(); this.show(); }
  /** Sends watchers away once somebody here does not want to be watched, or not by them. */
  private eyes(by: string[] = []) { const no = !this.watchable(); for (const w of this.ctx.getWebSockets()) { const t = this.tagOf(w); if (t?.watch && (no || by.includes(t.id))) { this.to(w, { t: 'no', what: 'join', why: 'gone', text: 'This ride cannot be watched any more.' }); w.serializeAttachment(null); try { w.close(1000, 'bye'); } catch { /* closed already */ } } } }
  private after(ms: number, f: () => void | Promise<void>) { if (this.later) clearTimeout(this.later); this.later = setTimeout(() => { this.later = null; void (async () => { try { await f(); } catch (e) { console.error('room', this.phase, e); } })(); }, ms); }

  // ---- called by the entrance and the desk
  /** Makes the room. False: the code is taken. */
  async open(o: { code: string; open: boolean; mode?: Mode; teams?: boolean; parties?: string[][] }): Promise<boolean> {
    if (this.s && (this.ctx.getWebSockets().length || this.s.members.some((m) => !m.bot))) return false; await this.ctx.storage.deleteAlarm();
    this.s = { code: o.code, open: o.open, host: '', rules: { ...RULES, mode: o.mode ?? RULES.mode, teams: !!o.teams, bots: o.open ? 3 : 0 }, members: [], expected: (o.parties ?? []).flat(), seeking: false, live: o.open }; this.parties = o.parties ?? []; this.phase = 'wait'; this.places = this.sides = this.course = null; this.match = null; this.save(); await this.ctx.storage.setAlarm(Date.now() + 120_000);
    if (o.open) { this.due = Date.now() + 12_000; this.after(12_000, () => this.gather(true)); } return true;
  }
  /** Are these two in here together, riding or watching? */
  async both(a: string, b: string): Promise<boolean> { const here = new Set([...(this.s?.members ?? []).map((m) => m.id), ...this.ctx.getWebSockets().map((w) => this.tagOf(w)?.id)]); return here.has(a) && here.has(b); }
  async look(): Promise<{ phase: Phase; free: number; watch: boolean; people: number } | null> { return this.s ? { phase: this.phase, free: MAX_RIDERS - this.s.members.filter((m) => !m.bot).length, watch: this.watchable(), people: this.s.members.length } : null; }
  async go(code: string): Promise<void> { if (!this.s?.seeking) return; this.s.seeking = false; this.save(); if (this.phase === 'wait' || this.phase === 'end') this.tell({ t: 'go', code }); this.show(); }
  /** Forgets a room nobody is in. */
  override async alarm() { let n = 0; for (const w of this.ctx.getWebSockets()) if (this.tagOf(w)) n++; else try { w.close(4001, 'key'); } catch { /* closed already */ } if (n) { await this.ctx.storage.setAlarm(Date.now() + 600_000); return; } this.stop(); if (this.writing) { clearTimeout(this.writing); this.writing = null; } this.s = null; await this.ctx.storage.deleteAll(); }

  override async fetch(req: Request): Promise<Response> { void req; if (this.s) return accept(this.ctx, (w) => !!this.tagOf(w)); const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.close(4004, 'gone'); return new Response(null, { status: 101, webSocket: a }); /* a page can only read a reason from a socket that opened */ }

  // ---- telling
  private tell(m: RoomDown, but?: WebSocket) { const s = JSON.stringify(m); for (const w of this.ctx.getWebSockets()) if (w !== but && this.tagOf(w)) try { w.send(s); } catch { /* just closed */ } }
  private to(w: WebSocket, m: RoomDown) { try { w.send(JSON.stringify(m)); } catch { /* just closed */ } }
  private refuse(w: WebSocket, what: string, why: Refusal, text: string = WHY[why], shut = false) { this.to(w, { t: 'no', what, why, text }); if (shut) try { w.close(why === 'today' ? FULL_TODAY : 4000, why); } catch { /* closed */ } }
  private state(): RoomState { const s = this.s!; return { code: s.code, open: s.open, phase: this.phase, host: s.host, rules: s.rules, seats: s.members.map(({ skill: _s, lost: _l, again: _a, shy: _h, blocked: _b, ...m }) => m), watchers: this.ctx.getWebSockets().filter((w) => this.tagOf(w)?.watch).length, watch: this.watchable(), vote: this.vote, until: this.until, course: this.course, startAt: this.startAt, places: this.places, sides: this.sides, seeking: s.seeking }; }
  /** Everything about the room, to everyone. It is small, so there are no partial updates that could go wrong. */
  private show(only?: WebSocket) { if (!this.s) return; const room = this.state(), now = Date.now(); for (const w of only ? [only] : this.ctx.getWebSockets()) { const t = this.tagOf(w); if (t) this.to(w, { t: 'room', you: t.watch ? -1 : (this.s.members.find((m) => m.id === t.id)?.slot ?? -1), now, room }); } }
  private watchable() { return !!this.s?.rules.watch && !this.s.members.some((m) => m.shy); }
  private humans() { return this.s!.members.filter((m) => !m.bot); }

  // ---- hearing
  override async webSocketMessage(w: WebSocket, raw: string | ArrayBuffer) {
    if (!this.s) { w.close(4004, 'gone'); return; } let r = this.rates.get(w); if (!r) this.rates.set(w, (r = { all: new Rate(300, 10_000), talk: new Rate(LIMIT.rate, 10_000), full: new Rate(20, 10_000), edit: new Rate(30, 10_000), strikes: 0 })); if (!r.all.ok()) { w.close(4008, 'fast'); return; } const t = this.tagOf(w);
    if (typeof raw !== 'string') {
      if (raw.byteLength > MAX_IN) { w.close(4002, 'bad'); return; } const kind = raw.byteLength ? new Uint8Array(raw)[0] : 0; if (kind === enum_.clock) { const c = readClock(raw); if (c) try { w.send(packClock(c.mine, Date.now())); } catch { /* just closed */ } return; } // also while the sign-in is still being checked
      if (!t) { if (!this.joining.has(w)) w.close(4002, 'bad'); return; } // keys that overtook the sign-in are said again later
      const k = readKeys(raw), run = t.watch ? null : this.match?.rider(t.slot); if (!k || t.watch) { w.close(4002, 'bad'); return; } if (run && !run.press(k.upto, k.list, this.step())) { if (++r.strikes > 40) w.close(4002, 'bad'); } return;
    }
    const m = parse(raw) as RoomUp | null; if (!m) { w.close(4002, 'bad'); return; } if (!t) { if (m.t !== 'join' || this.joining.has(w)) { w.close(4001, 'key'); return; } this.joining.add(w); if (this.env.LOCAL) await new Promise((ok) => setTimeout(ok, 250)); /* the tests feel the distance a real sign-in has to go */ try { await this.join(w, m); } catch (e) { console.error('join', e); this.refuse(w, 'join', reason(e), undefined, true); } return; }
    try { await this.act(w, t, m, r); } catch (e) { console.error('room', m.t, e); this.refuse(w, m.t, reason(e)); }
  }
  override async webSocketClose(w: WebSocket) {
    try { w.close(); } catch { /* closed already */ } const t = this.tagOf(w); if (!t || !this.s) return; w.serializeAttachment(null); if (t.watch) { this.show(); return; } const m = this.s.members.find((x) => x.id === t.id); if (!m || this.ctx.getWebSockets().some((x) => x !== w && this.tagOf(x)?.id === t.id)) return;
    m.here = false; m.ready = false; m.lost = Date.now(); const run = this.match?.rider(m.slot); if (run) run.here = false; if (this.s.host === m.id) this.s.host = this.humans().find((x) => x.here)?.id ?? this.s.host; await this.unseek(); if (!this.s) return; this.save(); this.show(); setTimeout(() => this.tidy(), BACK + 500); if (!this.humans().some((x) => x.here)) await this.ctx.storage.setAlarm(Date.now() + 90_000); if (this.phase === 'load') this.gather(false);
  }
  override async webSocketError(w: WebSocket) { await this.webSocketClose(w); }
  /** Places of people who did not come back within half a minute. */
  private tidy() { if (!this.s || this.phase === 'ride' || this.phase === 'load') return; const n = this.s.members.length; this.s.members = this.s.members.filter((m) => m.bot || m.here || Date.now() - m.lost < BACK); if (this.s.members.length !== n) { if (!this.s.members.some((m) => m.id === this.s!.host)) this.s.host = this.humans()[0]?.id ?? ''; this.save(); this.show(); } }

  private async join(w: WebSocket, m: Extract<RoomUp, { t: 'join' }>) {
    const s = this.s!; if (m.v !== VERSION) return this.refuse(w, 'join', 'old', WHY.old, true); if (typeof m.id !== 'string' || !ID.test(m.id) || typeof m.key !== 'string') return this.refuse(w, 'join', 'key', WHY.key, true);
    const v = await this.env.PLAYER.get(this.env.PLAYER.idFromName(m.id)).verify(m.key, s.code, m.watch && !s.members.some((x) => x.id === m.id) ? 'eye' : s.open ? 'match' : 'party'); if (typeof v === 'string') return this.refuse(w, 'join', v, v === 'unknown' ? NO_ACCOUNT : WHY[v], true); if (!this.s || this.s !== s) return this.refuse(w, 'join', 'gone', WHY.gone, true);
    const old = s.members.find((x) => x.id === m.id); if (!old && s.members.some((x) => v.blocked.includes(x.id) || x.blocked.includes(m.id))) return this.refuse(w, 'join', 'blocked', 'You cannot join this party.', true);
    if (m.watch && !old) { if (!this.watchable()) return this.refuse(w, 'join', 'gone', 'This ride cannot be watched.', true); if (this.ctx.getWebSockets().filter((x) => this.tagOf(x)?.watch).length >= 20) return this.refuse(w, 'join', 'full', 'Too many people are watching.', true); w.serializeAttachment({ id: m.id, slot: -1, watch: true, name: v.who.name, tag: v.who.tag } satisfies Tag); this.show(); return; }
    const kit = cleanKit(m.kit); if (!kit) return this.refuse(w, 'join', 'bad', WHY.bad, true);
    if (old) { for (const x of this.ctx.getWebSockets()) if (x !== w && this.tagOf(x)?.id === m.id) { x.serializeAttachment(null); x.close(4001, 'moved'); } Object.assign(old, v.who, { here: true, lost: 0, shy: v.private, blocked: v.blocked }); this.eyes(v.blocked); const h = s.members.find((x) => x.id === s.host); if (!h || !h.here && Date.now() - h.lost > 6000) s.host = m.id; /* after a restart the leader gets a moment to come back */ if (this.phase !== 'ride' && this.phase !== 'load') old.kit = kit; const run = this.match?.rider(old.slot); if (run) run.here = true; w.serializeAttachment({ ...v.who, slot: old.slot, watch: false } satisfies Tag); this.save(); this.show(); if (Date.now() - this.cut < 40_000) this.to(w, CUT); if (this.phase === 'ride' && run) this.to(w, { t: 'full', slot: old.slot, ...run.full() }); return; }
    if (s.open && s.expected.length && !s.expected.includes(m.id)) return this.refuse(w, 'join', 'full', 'This match is for others.', true); if (this.phase !== 'wait' && this.phase !== 'vote' && this.phase !== 'end') return this.refuse(w, 'join', 'started', WHY.started, true);
    s.members = s.members.filter((x) => !x.bot); const used = new Set(s.members.map((x) => x.slot)), slot = [0, 1, 2, 3].find((i) => !used.has(i)); if (slot === undefined) return this.refuse(w, 'join', 'full', WHY.full, true);
    const count = (t: number) => s.members.filter((x) => x.team === t).length, team: 0 | 1 = count(1) < count(0) ? 1 : 0;
    s.members.push({ ...v.who, slot, team, ready: false, here: true, bot: false, kit, loading: false, skill: v.skill, lost: 0, again: false, shy: v.private, blocked: v.blocked }); this.eyes(v.blocked); s.members.sort((a, b) => a.slot - b.slot); this.fair(); if (!s.host) s.host = m.id; w.serializeAttachment({ ...v.who, slot, watch: false } satisfies Tag); await this.unseek(); this.save(); this.show(); if (s.open && this.phase === 'wait' && (this.humans().length >= s.expected.length || Date.now() >= this.due)) this.gather(true);
  }

  private async act(w: WebSocket, t: Tag, m: RoomUp, r: { talk: Rate; full: Rate; edit: Rate }) {
    const s = this.s!, me = s.members.find((x) => x.id === t.id), host = !!me && s.host === me.id && !s.open, idle = this.phase === 'wait' || this.phase === 'end'; if (['vote', 'again', 'kit', 'ready', 'team', 'rules', 'host', 'start', 'seek'].includes(m.t) && !r.edit.ok()) return this.refuse(w, m.t, 'fast');
    switch (m.t) {
      case 'chat': { if (t.watch || !r.talk.ok()) return; const text = line(m.text, LIMIT.chat); if (!text) return; const said: RoomDown = { t: 'chat', from: { id: t.id, name: t.name, tag: t.tag }, text, at: Date.now() }; for (const x of this.ctx.getWebSockets()) { const y = this.tagOf(x); if (y && !s.members.some((q) => q.id === y.id && q.blocked.includes(t.id))) this.to(x, said); } return; } // not to those who blocked this player
      case 'emote': if (me && r.talk.ok() && EMOTES[m.n]) this.tell({ t: 'emote', slot: me.slot, n: m.n }); return;
      case 'full': { const run = me && this.match?.rider(me.slot); if (run && r.full.ok()) this.to(w, { t: 'full', slot: me.slot, ...run.full() }); return; }
      case 'leave': w.serializeAttachment(null); w.close(1000, 'bye'); if (me) await this.gone(me); else this.show(); return;
      case 'loaded': if (me && this.phase === 'load') { me.loading = false; this.show(); this.gather(false); } return;
      case 'vote': if (me && this.vote && !this.voted && this.vote.maps[m.map] && this.votes.get(me.slot) !== m.map) { this.votes.set(me.slot, m.map); this.vote.count = this.vote.maps.map((_, i) => [...this.votes.values()].filter((v) => v === i).length); this.show(); if (this.votes.size >= this.humans().filter((x) => x.here).length) { this.voted = true; this.after(700, () => this.begin()); } } return;
      case 'again': if (me && idle) { me.again = true; me.ready = true; this.show(); if (s.open && this.phase === 'end' && this.humans().filter((x) => x.here).every((x) => x.again)) this.gather(true); } return;
      case 'kit': { const k = cleanKit(m.kit); if (!me || !idle && this.phase !== 'vote' || !k || JSON.stringify(k) === JSON.stringify(me.kit)) return; me.kit = k; this.soon(); this.show(); return; }
      case 'ready': if (me && idle && me.ready !== !!m.on) { me.ready = !!m.on; this.show(); } return;
      case 'team': if (me && idle && !s.open && (m.team === 0 || m.team === 1) && me.team !== m.team) { me.team = m.team; this.soon(); this.show(); } return;
      case 'rules': { if (!host || !idle) return this.refuse(w, 'rules', 'bad', 'Only the leader can change this.'); const q = m.rules ?? {}, o = s.rules, was = JSON.stringify(o); if (q.mode === 'trick' || q.mode === 'last' || q.mode === 'free') o.mode = q.mode; if (typeof q.teams === 'boolean') o.teams = q.teams; if (typeof q.watch === 'boolean') o.watch = q.watch; if ([60, 120, 180, 300, 600].includes(q.seconds as number)) o.seconds = q.seconds as number; if (q.map === 'any' || q.map === 'vote' || MAP_ORDER.includes(q.map as MapId)) o.map = q.map as Rules['map']; if ([0, 1, 2, 3].includes(q.bots as number)) o.bots = q.bots as Rules['bots']; if (o.mode === 'free') o.teams = false; if (was !== JSON.stringify(o)) { this.eyes(); this.soon(); this.show(); } return; }
      case 'host': { const x = s.members.find((y) => y.slot === m.slot && !y.bot); if (host && x && x !== me) { s.host = x.id; this.soon(); this.show(); } return; }
      case 'kick': { const x = s.members.find((y) => y.slot === m.slot && !y.bot); if (!host || !x || x === me || !idle) return; for (const y of this.ctx.getWebSockets()) if (this.tagOf(y)?.id === x.id) { this.refuse(y, 'kick', 'gone', 'The leader removed you from the party.'); y.serializeAttachment(null); y.close(4005, 'kick'); } await this.gone(x); return; }
      case 'start': if (!host) return this.refuse(w, 'start', 'bad', 'Only the leader can start.'); if (!idle) return; { const no = this.uneven(); if (no) return this.refuse(w, 'start', 'bad', no); } await this.unseek(); this.gather(true); return;
      case 'stop': if (host && this.phase === 'ride' && this.match) { this.match.finish(); await this.end(); } return;
      case 'seek': {
        if (!host) return this.refuse(w, 'seek', 'bad', 'Only the leader can search for a match.'); if (!idle) return; if (!m.on) { await this.unseek(); this.show(); return; } const mode: Mode = m.mode === 'last' || m.mode === 'free' ? m.mode : 'trick', all = this.humans().filter((x) => x.here); if (m.teams && all.length === 3) return this.refuse(w, 'seek', 'bad', 'Two against two needs a party of one, two or four.');
        const best = Math.max(...all.map((x) => x.skill)), gear = Math.max(...all.map((x) => strength(gearOf(x.kit)!))); s.seeking = true; this.save(); this.show(); await this.desk().seek({ code: s.code, ids: all.map((x) => x.id), size: all.length, skill: best, gear, avoid: [...new Set(all.flatMap((x) => x.blocked))], mode, teams: !!m.teams && mode !== 'free', region: '' }); if (!s.seeking) { await this.desk().unseek(s.code); return; } this.after(75_000, async () => { if (this.s?.seeking) { await this.unseek(); this.tell({ t: 'no', what: 'seek', why: 'busy', text: 'Nobody was found this time. Try again.' }); this.show(); } }); return; /* the desk answers within half a minute; this is for the day it was restarted meanwhile */
      }
    }
  }
  private desk() { return this.env.DESK.get(this.env.DESK.idFromName('desk')); }
  private async unseek() { if (this.s?.seeking) { this.s.seeking = false; this.save(); await this.desk().unseek(this.s.code); } }
  private async gone(m: Member) { const s = this.s!, run = this.match?.rider(m.slot); await this.unseek(); if (!this.s) return; if (run && (this.phase === 'ride' || this.phase === 'load')) { run.here = false; m.here = false; m.lost = 1; } else s.members = s.members.filter((x) => x !== m); if (s.host === m.id) s.host = this.humans().find((x) => x.here && x !== m)?.id ?? ''; if (!this.humans().some((x) => x.here)) this.stop(); this.save(); this.show(); if (!this.humans().some((x) => x.here)) { await this.ctx.storage.setAlarm(Date.now() + 30_000); } else if (this.phase === 'load') this.gather(false); }

  // ---- the course of a match
  /** Goes on to the next part when everyone is there, or when the time is up. fresh: a new match begins. */
  private gather(fresh: boolean) {
    const s = this.s; if (!s || !this.humans().some((m) => m.here)) return;
    if (fresh) { if (this.phase !== 'wait' && this.phase !== 'end') return; this.tidyBots(); for (const m of s.members) { m.again = false; } if (s.rules.map === 'vote') { const maps = [...MAP_ORDER].map((m) => [Math.random(), m] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]); this.phase = 'vote'; this.voted = false; s.live = true; this.save(); this.votes.clear(); this.vote = { maps, count: [0, 0, 0] }; this.until = Date.now() + VOTE * 1000; this.places = this.sides = null; this.show(); this.after(VOTE * 1000, () => this.begin()); } else this.begin(); return; }
    if (this.phase === 'load' && this.humans().every((m) => !m.loading || !m.here)) this.start();
  }
  private staying() { return this.s!.members.filter((m) => !m.bot && (m.here || Date.now() - m.lost < BACK)); }
  private tidyBots() { this.s!.members = this.staying(); this.fair(); }
  /** Public matches: nobody chooses a side there, so they are always fair. Friends who came as two stay together. */
  private fair() { const s = this.s!; if (!s.open || !s.rules.teams) return; const l = this.humans(), t = fairSides(l, this.parties); l.forEach((m, i) => { m.team = t[i]; }); }
  /** A party chooses its sides itself. Why they cannot ride like this, or null. */
  private uneven(): string | null { const s = this.s!; return s.open || !s.rules.teams ? null : uneven(this.staying().map((m) => m.team), s.rules.bots); }
  private begin() {
    const s = this.s!; if (this.phase === 'load' || this.phase === 'ride') return; this.tidyBots(); if (!this.humans().some((m) => m.here)) { this.stop(); this.save(); this.show(); return; } const no = this.uneven(); if (no) { this.stop(); this.save(); this.tell({ t: 'no', what: 'start', why: 'bad', text: no }); this.show(); return; } /* somebody left during the vote */ const best = this.vote ? Math.max(...this.vote.count) : 0, tied = this.vote ? this.vote.maps.filter((_, i) => this.vote!.count[i] === best) : MAP_ORDER, map = s.rules.map === 'any' || s.rules.map === 'vote' ? tied[Math.floor(Math.random() * tied.length)] : s.rules.map, W = MAPS[map].weather;
    this.addBots(); this.course = { map, seed: 1 + Math.floor(Math.random() * 2e9), weather: Math.random() < 0.6 ? W[0] : W[Math.floor(Math.random() * W.length)], hour: Math.round((7 + Math.random() * 13) * 4) / 4, mode: s.rules.mode, seconds: s.open ? 180 : s.rules.seconds, teams: s.rules.teams };
    this.match = new Match(this.course, s.members.map((m): Entry => ({ slot: m.slot, name: m.name, gear: gearOf(m.kit)!, team: m.team, ...(m.bot ? { bot: m.skill < 9000 ? 'first' : m.skill < 19000 ? 'weak' : m.skill < 38000 ? 'average' : 'strong' } : {}) }))); for (const r of this.match.riders) r.here = !!s.members.find((m) => m.slot === r.slot)?.here;
    for (const m of s.members) { m.loading = !m.bot && m.here; m.ready = false; } this.vote = null; this.places = this.sides = null; this.startAt = 0; this.phase = 'load'; s.live = true; this.entrants = s.members.filter((m) => !m.bot).map((m) => ({ slot: m.slot, id: m.id, name: m.name, tag: m.tag, kit: m.kit })); this.until = Date.now() + LOAD * 1000; this.save(); this.show(); this.after(LOAD * 1000, () => this.start());
  }
  /** Bots as good as the people, clearly marked, on fitting gear. */
  private addBots() {
    const s = this.s!, all = this.humans(); let n = Math.min(s.rules.bots, MAX_RIDERS - all.length); if (n < 1) return; if (s.rules.teams && (all.length + n) % 2) n++; /* nobody rides alone against two while a bot could help */ const skill = all.reduce((a, m) => a + m.skill, 0) / all.length, gear = all.reduce((a, m) => a + strength(gearOf(m.kit)!), 0) / all.length, names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    const kits = RIDES.flatMap((r) => BOATS.flatMap((b) => [0, 2, 4].map((l): [number, Kit] => { const kit: Kit = { ride: r.id, boat: b.id, levels: { engine: l, ballast: l, tower: l, hull: l }, look: null }; return [Math.abs(strength(gearOf(kit)!) - gear), kit]; }))).sort((a, b) => a[0] - b[0]).slice(0, 24);
    for (let i = 0; i < n; i++) { const slot = [0, 1, 2, 3].find((x) => !s.members.some((m) => m.slot === x))!, c = [0, 1].map((t) => s.members.filter((m) => m.team === t).length); s.members.push({ id: 'bot' + slot, name: names[i], tag: 'BOT', slot, team: c[1] < c[0] ? 1 : 0, ready: true, here: true, bot: true, kit: kits[Math.floor(Math.random() * kits.length)][1], loading: false, skill, lost: 0, again: true, shy: false, blocked: [] }); } s.members.sort((a, b) => a.slot - b.slot);
  }
  private start() { if (this.phase !== 'load' || !this.match) return; if (this.later) { clearTimeout(this.later); this.later = null; } this.phase = 'ride'; this.alone = 0; this.startAt = Date.now() + COUNT * 1000; this.until = 0; this.show(); this.timer = setInterval(() => this.tick(), SNAP_MS); }
  private step() { return this.startAt ? Math.floor(((Date.now() - this.startAt) / 1000) * HZ) : 0; }
  private tick() {
    const M = this.match, n = this.step(); if (!M || n <= 0) return; try { M.advance(n); } catch (e) { console.error('match', e); this.stop(); this.save(); this.show(); return; } for (const x of M.notes) this.tell(x); M.notes.length = 0; const b = M.shots(n); for (const w of this.ctx.getWebSockets()) if (this.tagOf(w)) try { w.send(b); } catch { /* just closed */ } if (M.over) void this.end();
    else if (this.humans().some((m) => m.here)) this.alone = 0; else if (!this.alone) this.alone = Date.now(); else if (Date.now() - this.alone > BACK) { this.stop(); this.save(); this.show(); this.tidy(); } // nobody rides any more, whoever watches
  }
  /** Who rode in this match, as they were at its start: results never go to somebody who came later. */ private entrants: (Person & { slot: number; kit: Kit })[] = [];
  private async end() {
    const M = this.match, s = this.s; if (!M || !s) return; if (this.timer) { clearInterval(this.timer); this.timer = null; } const c = M.course, places = M.places(), who = this.entrants, rode = who.filter((m) => (M.rider(m.slot)?.known ?? 0) > 0).map((m) => m.slot), counts = teaches(c, M.riders.every((r) => r.n >= M.end));
    this.places = places; this.sides = c.teams ? M.sides() : null; this.phase = 'end'; this.match = null; for (const m of s.members) { m.ready = m.again = false; if (!m.bot && !m.here && !m.lost) m.lost = Date.now(); } this.until = s.open ? Date.now() + AFTER * 1000 : 0; s.live = s.open; this.save(); this.show();
    if (s.open) this.after(AFTER * 1000, () => this.onward()); else this.tidy(); // set before anything is waited for below
    await Promise.all(who.map(async (m) => { const p = places.find((x) => x.slot === m.slot); if (!p) return; try { await this.env.PLAYER.get(this.env.PLAYER.idFromName(m.id)).result({ free: c.mode === 'free', won: realWin(places, m.slot, rode, c.teams), score: p.score, counts, ride: m.kit.ride, look: m.kit.look, met: who.filter((x) => x !== m).map((x) => x.id) }); if (c.mode === 'trick' && c.seconds === 180) await this.desk().score(c.map, { id: m.id, name: m.name, tag: m.tag }, p.score); } catch (e) { console.error('result', e); } }));
  }
  /** A public match goes on with everyone who wants to, and lets the others go. */
  private onward() {
    const s = this.s; if (!s || this.phase !== 'end') return; if (!this.humans().some((m) => m.here && m.again)) { this.disband(); return; } const stay = new Set(this.humans().filter((m) => m.here && m.again).map((m) => m.id));
    for (const w of this.ctx.getWebSockets()) { const t = this.tagOf(w); if (t && !t.watch && !stay.has(t.id)) { w.serializeAttachment(null); try { w.close(1000, 'bye'); } catch { /* closed already */ } } } s.members = s.members.filter((m) => stay.has(m.id)); s.expected = []; this.due = 0; this.gather(true);
  }
  private stop() { if (this.timer) clearInterval(this.timer); if (this.later) clearTimeout(this.later); this.timer = this.later = null; this.match = null; this.phase = 'wait'; this.startAt = this.until = 0; this.course = null; this.vote = null; if (this.s?.live) this.s.live = false; }
}
