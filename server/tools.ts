// Small things every part of the server needs.
export { goodName, line, reason, str } from './plain.ts';
export interface Env { ASSETS: Fetcher; DESK: DurableObjectNamespace<import('./desk.ts').Desk>; PLAYER: DurableObjectNamespace<import('./player.ts').Player>; ROOM: DurableObjectNamespace<import('./room.ts').Room>; /** hash of the key that opens the page with the reports */ ADMIN_HASH?: string; /** set only by the tests on this computer: many sign-ups from one address */ LOCAL?: string }

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const hash = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tow-masters:' + s)));
export const secret = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
/** Letters and digits nobody mixes up. */
const CLEAR = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const code = (n: number, from = CLEAR) => { const o: string[] = []; while (o.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 256 - (256 % from.length) && o.length < n) o.push(from[b % from.length]); return o.join(''); };
export const ROOM_CODE = /^[A-HJ-NP-Z]{5}$/, newRoomCode = () => code(5, 'ABCDEFGHJKMNPQRSTUVWXYZ'), ID = /^[0-9a-f]{24}$/;

export const parse = (s: unknown): Record<string, unknown> | null => { if (typeof s !== 'string' || s.length > 12000) return null; try { const o = JSON.parse(s); return o && typeof o === 'object' && !Array.isArray(o) && typeof o.t === 'string' ? o : null; } catch { return null; } };
/** At most `n` in `ms`. */
export class Rate { private at: number[] = []; private n: number; private ms: number; constructor(n: number, ms: number) { this.n = n; this.ms = ms; } ok(now = Date.now()) { while (this.at.length && this.at[0] < now - this.ms) this.at.shift(); if (this.at.length >= this.n) return false; this.at.push(now); return true; } }

/** The part of an address that belongs to one home: all of an IPv4 address, the first half of an IPv6 one. */
export const home = (ip: string) => { if (!ip.includes(':')) return ip; const [a, b = ''] = ip.toLowerCase().split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : []; return [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':'); };
/** Reads at most `max` letters of a request. */
export async function readText(req: Request, max: number): Promise<string> { const r = req.body?.getReader(); if (!r) return ''; const d = new TextDecoder(); let t = ''; for (;;) { const { done, value } = await r.read(); if (done) return t + d.decode(); t += d.decode(value, { stream: true }); if (t.length > max) { await r.cancel(); return ''; } } }
/** Takes a new socket. Nobody can pile up sockets that never sign in: beyond a dozen the oldest of those goes. */
export function accept(ctx: DurableObjectState, signed: (w: WebSocket) => boolean): Response { const wild = ctx.getWebSockets().filter((w) => !signed(w)); for (const w of wild.slice(0, Math.max(0, wild.length - 11))) try { w.close(4008, 'fast'); } catch { /* closed already */ } const [a, b] = Object.values(new WebSocketPair()); ctx.acceptWebSocket(b); return new Response(null, { status: 101, webSocket: a }); }
