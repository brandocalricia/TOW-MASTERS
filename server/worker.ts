// The entrance: the game's own files, and /api for riding online. Nothing here is needed to ride alone.
import { MAP_ORDER, type MapId } from '../src/data/maps.ts';
import { FULL_TODAY, NO_ACCOUNT, WHY, type Refusal } from '../src/net/lobby.ts';
import { ID, ROOM_CODE, hash, home, newRoomCode, readText, reason, str, type Env } from './tools.ts';
import { page } from './report-page.ts';
/** A page cannot read why a socket did not open. So it is opened, and closed with the reason. */
const goodbye = (code: number, why: Refusal) => { const [a, b] = Object.values(new WebSocketPair()); b.accept(); b.close(code, why); return new Response(null, { status: 101, webSocket: a }); };
export { Desk } from './desk.ts'; export { Player } from './player.ts'; export { Room } from './room.ts';

/** Pages that may talk to this server besides its own: the backup copy of the game. */
const FRIENDS = ['https://brandocalricia.github.io'];
const allowed = (req: Request) => { const o = req.headers.get('Origin'); return !o || o === new URL(req.url).origin || FRIENDS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o) && /^(localhost|127\.0\.0\.1)$/.test(new URL(req.url).hostname); };

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url); if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req); if (!allowed(req)) return new Response('no', { status: 403 });
    const o = req.headers.get('Origin'), cors: Record<string, string> = { 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'cross-origin', ...(o && FRIENDS.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'content-type', Vary: 'Origin' } : {}) }; if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const json = (x: unknown, status = 200) => Response.json(x, { status, headers: cors }), no = (why: Refusal, status = 400, text: string = WHY[why]) => json({ no: why, text }, status), desk = env.DESK.get(env.DESK.idFromName('desk')), from = async () => (await hash('ip' + (env.LOCAL ? req.headers.get('X-Test-From') ?? crypto.randomUUID() : home(req.headers.get('CF-Connecting-IP') ?? '')))).slice(0, 16), part = u.pathname.slice(5).split('/'), socket = req.headers.get('Upgrade') === 'websocket';
    const body = async (): Promise<Record<string, unknown>> => { try { const b = JSON.parse(await readText(req, 4000)); return b && typeof b === 'object' ? b : {}; } catch { return {}; } };
    try {
      if (socket && env.LOCAL && u.searchParams.has('fail')) throw new Error(u.searchParams.get('fail')!); // the tests play a day that is used up
      if (socket && (part[0] === 'home' || part[0] === 'room')) { const id = part[1] ?? ''; if (part[0] === 'home') return ID.test(id) ? env.PLAYER.get(env.PLAYER.idFromName(id)).fetch(req) : goodbye(4001, 'key'); return ROOM_CODE.test(id) ? env.ROOM.get(env.ROOM.idFromName(id)).fetch(req) : goodbye(4004, 'gone'); }
      if (req.method === 'GET' && part[0] === 'room' && ROOM_CODE.test(part[1] ?? '')) { const r = await env.ROOM.get(env.ROOM.idFromName(part[1])).look(); return r ? json(r) : no('gone', 404); }
      if (req.method === 'GET' && part[0] === 'board' && MAP_ORDER.includes(part[1] as MapId)) { const only = u.searchParams.get('of')?.split(',').filter((x) => ID.test(x)) ?? null, me = u.searchParams.get('me') ?? ''; return json(await desk.board(part[1] as MapId, part[2] === 'week' ? 'week' : 'all', ID.test(me) ? me : '', only)); }
      if (req.method === 'POST' && part[0] === 'new') { const b = await body(); if (b.adult !== true) return no('adult'); const r = await desk.register(str(b.name, 60), await from()); if (typeof r === 'string') return no(r); const k = await env.PLAYER.get(env.PLAYER.idFromName(r.id)).create(r); return k ? json({ ...r, ...k }) : no('busy', 503); }
      if (req.method === 'POST' && part[0] === 'back') { const b = await body(), id = await desk.find(str(b.who, 40)); if (!id) return no('unknown'); const r = await env.PLAYER.get(env.PLAYER.idFromName(id)).restore(str(b.code, 40), await from()); return typeof r === 'string' ? no(r) : json({ ...r.who, key: r.key, recover: r.recover }); }
      if (req.method === 'POST' && part[0] === 'party') { const b = await body(), id = str(b.id, 40); if (!ID.test(id)) return no('key'); const may = await env.PLAYER.get(env.PLAYER.idFromName(id)).mayOpen(str(b.key, 100)); if (may) return no(may, 400, may === 'unknown' ? NO_ACCOUNT : WHY[may]); for (let i = 0; i < 6; i++) { const c = newRoomCode(); if (await env.ROOM.get(env.ROOM.idFromName(c)).open({ code: c, open: false })) return json({ code: c }); } return no('busy', 503); }
      if (part[0] === 'desk') { // the owner's page with reports; the key is only known to the owner
        if (req.method === 'GET') return page(); const b = await body(); if (!env.ADMIN_HASH || (await hash('admin' + str(b.key, 100))) !== env.ADMIN_HASH) return no('key', 403); if (b.t === 'close') await desk.close(Number(b.n) | 0); if ((b.t === 'ban' || b.t === 'unban') && ID.test(str(b.id, 40))) await desk.ban(str(b.id, 40), b.t === 'ban', str(b.why, 200)); return json(await desk.reports());
      }
      return no('bad', 404);
    } catch (e) { console.error('api', part[0], e); const w = reason(e); return socket ? goodbye(w === 'today' ? FULL_TODAY : 4008, w) : no(w, 503); }
  },
} satisfies ExportedHandler<Env>;
