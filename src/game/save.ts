// The save file: versioned, repairable, and portable as a code.
import { NEUTRAL, cleanLook, type RiderLook } from '../data/look.ts';
import { lookPrice } from '../data/economy.ts';
import type { MapId } from '../data/maps.ts';
import type { BoatId, RideId } from '../data/gear.ts';
import { BOATS, RIDES } from '../data/gear.ts';
import { MAP_ORDER } from '../data/maps.ts';
import type { BoatStat } from '../data/stats.ts';
import { FREE_ITEMS, shopItem } from '../data/cosmetics-shop.ts';
import { comesWith } from '../data/outfits.ts';
import { LADDER } from '../data/ladder.ts';
import { TRICK_BOOK } from '../data/tricks.ts';
import { newMusic, repairMusic, type MusicSave } from '../audio/playlist.ts';
import { DEFAULT_KEYS } from './input.ts';

export const SAVE_VERSION = 4;
export const SAVE_KEY = 'towmasters.save', BACKUP_KEY = 'towmasters.save.backup', BROKEN_KEY = 'towmasters.save.broken', /** which tab writes, see keeper.ts */ TAB_KEY = 'towmasters.tab';
export type DriverId = 'earl' | 'randy' | 'nigel';
export type Levels = Record<BoatStat, number>;
export interface Mix { name: string; outfit: RiderLook['outfit'] }
export const MIX_MAX = 8;
export interface MapRecord { score: number; combo: number; air: number; runs: number }
export interface Save {
  v: number; bucks: number; earned: number; spent: number;
  rides: RideId[]; boats: Partial<Record<BoatId, Levels>>; cosmetics: string[]; drivers: DriverId[];
  pick: { map: MapId; ride: RideId; boat: BoatId; driver: DriverId; graphic: string; boatskin: string; rope: string; spray: string; hour: number | null; freeWeather: string; freeHazards: boolean };
  goals: string[]; items: Partial<Record<MapId, number[]>>; areas: string[]; seen: string[]; shows: string[];
  book: Record<string, { n: number; best: number; /** first-time bonus handed out (Free Ride landings count, but do not pay) */ paid?: boolean }>; pins: string[];
  records: Partial<Record<MapId, MapRecord>>;
  totals: { runs: number; time: number; distance: number; coins: number; saves: number; tricks: number; sigs: number; nears: number; perfects: number; rails: number; falls: number; night: number };
  recent: { map: MapId; ride: RideId }[]; clock: number;
  /** hidden places found in Free Ride: known, but their first pay still waits for a real run */ owed: string[];
  look: unknown; slots: unknown[];
  settings: Record<string, unknown>; binds: Record<string, string>; hud: Record<string, [number, number]>;
  music: MusicSave;
  /** Driver volume before he was muted in the pause menu. */
  voice: number;
  /** Outfits put together and named by the player. */
  mixes: Mix[];
  /** Things that arrived and were not looked at in the garage yet. */
  fresh: string[];
  /** The best sponsor that was announced so far (place in SPONSORS). */
  sponsor: number;
  /** Rides won online, as the server last counted them. Only opens clothes. */
  wins: number;
  flags: { tutorial: boolean; intro: boolean; /** said once to be 18 or older, for the Unhinged driver */ adult?: boolean; /** a play mode was picked, by the player or by the starter on the desktop */ mode?: boolean };
  /** The last graphics test on this computer. `use`: Automatic follows it. */
  bench: Bench | null;
}
export interface Bench { rung: number; name: string; ms: number; ok: boolean; when: number; pixels: [number, number]; backend: string; use: boolean }
export const newLevels = (): Levels => ({ engine: 0, ballast: 0, tower: 0, hull: 0 });
export function newSave(): Save {
  return {
    v: SAVE_VERSION, bucks: 0, earned: 0, spent: 0,
    rides: ['woodskis'], boats: { skiff: newLevels() }, cosmetics: FREE_ITEMS.slice(), drivers: ['earl'],
    pick: { map: 'pine', ride: 'woodskis', boat: 'skiff', driver: 'earl', graphic: 'graphic-stock', boatskin: 'boatskin-stock', rope: 'rope-yellow', spray: 'spray-white', hour: null, freeWeather: 'clear', freeHazards: true },
    goals: [], items: {}, areas: [], seen: [], shows: [], book: {}, pins: [], records: {},
    totals: { runs: 0, time: 0, distance: 0, coins: 0, saves: 0, tricks: 0, sigs: 0, nears: 0, perfects: 0, rails: 0, falls: 0, night: 0 },
    recent: [], clock: 18.1, look: null, slots: [], settings: {}, binds: {}, hud: {}, music: newMusic(), voice: 0.95, sponsor: 0, wins: 0, mixes: [], fresh: [], owed: [], flags: { tutorial: false, intro: false }, bench: null,
  };
}

/** MIGRATIONS[n] turns a version n save into version n + 1. Add one whenever SAVE_VERSION goes up. */
export type Migration = (old: any) => any;
export const MIGRATIONS: Record<number, Migration> = {
  // 4: pay grows through the career and prices grew with it. Saved money is raised so that it buys at least what it bought before, and gets no further away from the next ride or boat.
  3: (o) => {
    const bucks = Number.isFinite(o.bucks) ? Math.max(0, o.bucks) : 0; let k = 1; if (!bucks) return o;
    const rides = Array.isArray(o.rides) ? o.rides : [], boats = isObj(o.boats) ? o.boats : {}, left = [...RIDES.filter((x) => !rides.includes(x.id)), ...BOATS.filter((x) => !(x.id in boats))].filter((x) => OLD_PRICE[x.id]).sort((a, b) => OLD_PRICE[a.id] - OLD_PRICE[b.id]), next = left.find((x) => OLD_PRICE[x.id] > bucks);
    for (const x of left) if (OLD_PRICE[x.id] <= bucks || x === next) k = Math.max(k, x.price / OLD_PRICE[x.id]);
    for (const x of BOATS) if (x.id in boats && OLD_UPGRADE[x.id]) k = Math.max(k, x.upCost / OLD_UPGRADE[x.id]);
    const w = Math.min(bucks, 9600); if (w >= 500) k = Math.max(k, lookPrice(w) / w); return { ...o, bucks: Math.ceil(bucks * k) };
  },
  // 3: Randy took over Roxy's boat, and the on/off for clean language became three levels.
  2: (o) => {
    const swap = (x: unknown) => (x === 'roxy' ? 'randy' : x), n = { ...o }; if (Array.isArray(o.drivers)) n.drivers = o.drivers.map(swap); if (o.pick && typeof o.pick === 'object') n.pick = { ...o.pick, driver: swap(o.pick.driver) };
    if (o.settings && typeof o.settings === 'object') { const { clean, ...rest } = o.settings; n.settings = clean === true ? { ...rest, lang: 'clean' } : rest; } return n;
  },
  // 2: one rider, the player's own. Found riders became suits to wear, and ready-made riders are gone: whoever still rode one makes their own on the next start.
  1: (o) => {
    const s = structuredClone(o), suit = (id: unknown) => 'secret_' + id, found = Array.isArray(s.riders) ? s.riders.filter((x: unknown) => ['yeti', 'diver', 'skeleton'].includes(x as string)) : [];
    const made = (l: any) => !isObj(l) || typeof l.name !== 'string' || !READY_MADE.has(checksum(l.name));
    s.cosmetics = [...(Array.isArray(s.cosmetics) ? s.cosmetics : []), ...found.map(suit)]; if (!made(s.look)) { s.look = null; if (isObj(s.flags)) s.flags.intro = false; }
    if (Array.isArray(s.slots)) s.slots = s.slots.map((q: any) => (isObj(q) && !made(q.look) ? { ...q, look: { ...q.look, name: '' } } : q));
    if (isObj(s.pick) && found.includes(s.pick.rider) && isObj(s.look)) s.look.outfit = { ...s.look.outfit, full: { id: suit(s.pick.rider), c: [] } };
    delete s.riders; if (isObj(s.pick)) delete s.pick.rider; return s;
  },
};
const OLD_PRICE: Record<string, number> = { slalom: 350, trickskis: 1500, kneeboard: 2400, beginnerboard: 3100, wakeskate: 3900, proboard: 5400, barefoot: 4500, hydrofoil: 6800, racefoil: 8800, jetfoil: 12500, hoverboard: 17000, couch: 14500, shark: 20500, piano: 24500, bowrider: 3000, eighties: 7000, wakeboat: 11000, offshore: 17500, hydroplane: 24000 }, OLD_UPGRADE: Record<string, number> = { skiff: 150, bowrider: 170, eighties: 260, wakeboat: 360, offshore: 460, hydroplane: 560, duckboat: 260 };
/** Checksums of the names the old ready-made riders had. */
const READY_MADE = new Set(['pwln9c', 'w3fack', 'lesxk2', 'gg9rw2', '402tnq', '1232zlj', '1n48dvs', 'hbg2w1', '1fllwk5', '1n6zdaw', '9dmbod', '7ik2zr', 'q3qdza', 'eumjnp']);
export function migrate(raw: any, steps = MIGRATIONS, to = SAVE_VERSION): any {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !Number.isInteger(raw.v) || raw.v < 1) throw new Error('This is not a Tow Masters save.');
  if (raw.v > to) throw new Error('This save comes from a newer version of the game.');
  let s = raw;
  while (s.v < to) { const m = steps[s.v]; if (!m) throw new Error(`No way to update a version ${s.v} save.`); s = { ...m(s), v: s.v + 1 }; }
  return s;
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown, d: number, max = 1e12) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : d);
const strs = (v: unknown, ok?: (s: string) => boolean): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length < 80 && (!ok || ok(x))))] : []);
/** A saved rider. Its picture may only be one that is contained in the save itself: a save code from somebody else must not load anything. */
const slotOf = (q: unknown): unknown => { if (!isObj(q) || !isObj(q.look)) return null; const img = typeof q.img === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(q.img) ? q.img : undefined; return img ? { look: q.look, img } : { look: q.look }; };
/** Keeps every good field and replaces every damaged one, so one bad value never costs a player their progress. */
export function repair(raw: any): Save {
  const n = newSave(), s = isObj(raw) ? raw : {};
  const rideOk = (x: string) => RIDES.some((r) => r.id === x), mapOk = (x: unknown): x is MapId => MAP_ORDER.includes(x as MapId);
  n.bucks = Math.floor(num(s.bucks, 0)); n.earned = Math.floor(num(s.earned, n.bucks)); n.spent = Math.floor(num(s.spent, 0));
  n.rides = [...new Set(['woodskis', ...strs(s.rides, rideOk)])] as RideId[];
  if (isObj(s.boats)) for (const b of BOATS) { const l = s.boats[b.id]; if (isObj(l)) { const q = newLevels(); for (const k of Object.keys(q) as BoatStat[]) q[k] = Math.min(5, Math.floor(num(l[k], 0))); n.boats[b.id] = q; } }
  n.cosmetics = [...new Set([...n.cosmetics, ...strs(s.cosmetics, (x) => !!shopItem(x)).flatMap((x) => [x, ...comesWith(x)])])];
  n.drivers = [...new Set(['earl', ...strs(s.drivers, (x) => ['earl', 'randy', 'nigel'].includes(x))])] as DriverId[];
  if (isObj(s.pick)) {
    const p = s.pick, q = n.pick;
    if (mapOk(p.map)) q.map = p.map; if (n.rides.includes(p.ride)) q.ride = p.ride; if (n.boats[p.boat as BoatId]) q.boat = p.boat; if (n.drivers.includes(p.driver)) q.driver = p.driver;
    for (const k of ['graphic', 'boatskin', 'rope', 'spray'] as const) if (n.cosmetics.includes(p[k])) q[k] = p[k];
    q.hour = typeof p.hour === 'number' ? num(p.hour, 12, 24) : null; if (typeof p.freeWeather === 'string') q.freeWeather = p.freeWeather; q.freeHazards = p.freeHazards !== false;
  }
  n.goals = strs(s.goals); n.areas = strs(s.areas); n.seen = strs(s.seen); n.shows = strs(s.shows);
  if (isObj(s.items)) for (const m of MAP_ORDER) if (Array.isArray(s.items[m])) n.items[m] = [...new Set((s.items[m] as unknown[]).filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 5))];
  if (isObj(s.book)) for (const t of TRICK_BOOK) { const b = s.book[t.id]; if (isObj(b)) n.book[t.id] = { n: num(b.n, 1), best: num(b.best, 0), paid: b.paid !== false }; }
  n.pins = strs(s.pins, (x) => TRICK_BOOK.some((t) => t.id === x)).slice(0, 3);
  if (isObj(s.records)) for (const m of MAP_ORDER) { const r = s.records[m]; if (isObj(r)) n.records[m] = { score: num(r.score, 0), combo: num(r.combo, 0), air: num(r.air, 0), runs: num(r.runs, 0) }; }
  if (isObj(s.totals)) for (const k of Object.keys(n.totals) as (keyof Save['totals'])[]) n.totals[k] = num(s.totals[k], 0);
  if (Array.isArray(s.recent)) n.recent = s.recent.filter((r: any) => isObj(r) && mapOk(r.map) && rideOk(r.ride)).slice(0, 6);
  n.clock = num(s.clock, n.clock, 24); n.look = s.look ?? null; n.slots = Array.isArray(s.slots) ? s.slots.slice(0, 12).map(slotOf) : [];
  if (isObj(s.settings)) n.settings = s.settings;
  if (isObj(s.binds)) for (const k in s.binds) if (k in DEFAULT_KEYS && typeof s.binds[k] === 'string' && s.binds[k]) n.binds[k] = s.binds[k];
  if (isObj(s.hud)) for (const k in s.hud) { const v = s.hud[k]; if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) n.hud[k] = [Math.max(-100, Math.min(100, v[0])), Math.max(-100, Math.min(100, v[1]))]; }
  n.music = repairMusic(s.music); n.voice = num(s.voice, 0.95, 1) || 0.95; n.sponsor = Math.floor(num(s.sponsor, 0, 99)); n.wins = Math.floor(num(s.wins, 0, 99999)); n.owed = strs(s.owed, (x) => n.areas.includes(x)); n.fresh = strs(s.fresh, (x) => n.cosmetics.includes(x));
  if (Array.isArray(s.mixes)) n.mixes = s.mixes.filter((m: any) => isObj(m) && isObj(m.outfit)).slice(0, MIX_MAX).map((m: any, i: number) => ({ name: (typeof m.name === 'string' && m.name.trim().slice(0, 24)) || `Mix ${i + 1}`, outfit: cleanLook({ ...NEUTRAL, outfit: m.outfit }).outfit }));
  if (isObj(s.flags)) { n.flags.tutorial = !!s.flags.tutorial; n.flags.intro = !!s.flags.intro; if (s.flags.adult === true) n.flags.adult = true; if (s.flags.mode === true) n.flags.mode = true; }
  if (isObj(s.bench) && Number.isInteger(s.bench.rung) && s.bench.rung >= 0 && s.bench.rung < LADDER.length && Array.isArray(s.bench.pixels)) { /* by name: levels may have been added above it since the test */ const at = LADDER.findIndex((r) => r.name === s.bench.name), rung = at < 0 ? s.bench.rung : at; n.bench = { rung, name: LADDER[rung].name, ms: num(s.bench.ms, 0), ok: !!s.bench.ok, when: num(s.bench.when, 0, 1e14), pixels: [num(s.bench.pixels[0], 0), num(s.bench.pixels[1], 0)], backend: String(s.bench.backend).slice(0, 10), use: !!s.bench.use }; }
  return n;
}

function checksum(t: string): string { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); }
export function exportCode(s: Save): string {
  const j = JSON.stringify(s), b = new TextEncoder().encode(j); let bin = ''; for (const x of b) bin += String.fromCharCode(x);
  return `TOW${SAVE_VERSION}-${checksum(j)}-${btoa(bin)}`;
}
export function importCode(code: string): Save {
  if (!code.trim()) throw new Error('Paste a save code into the box first.');
  const m = /^TOW(\d+)-([0-9a-z]+)-([A-Za-z0-9+/=]+)$/.exec(code.replace(/\s+/g, ''));
  if (!m) throw new Error('That is not a save code. It should start with TOW.');
  let j: string;
  try { j = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0))); } catch { throw new Error('The code is damaged. Copy the whole thing and try again.'); }
  if (checksum(j) !== m[2]) throw new Error('Part of the code is missing or changed. Copy the whole thing and try again.');
  return repair(migrate(JSON.parse(j)));
}

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export type LoadResult = { save: Save; note: 'ok' | 'new' | 'backup' | 'reset' | 'newer' };
/** Never throws. A damaged save falls back to the last good copy, and the damaged text is kept aside, not deleted. */
export function loadSave(st: Store): LoadResult {
  const read = (k: string): Save | null | 'bad' | 'newer' => {
    let t: string | null = null; try { t = st.getItem(k); } catch { return null; }
    if (!t) return null;
    try { const raw = JSON.parse(t); if (raw?.v > SAVE_VERSION) return 'newer'; return repair(migrate(raw)); } catch { try { st.setItem(BROKEN_KEY, t); } catch { /* storage full */ } return 'bad'; }
  };
  const a = read(SAVE_KEY); if (a && typeof a === 'object') return { save: a, note: 'ok' };
  const b = read(BACKUP_KEY); if (b && typeof b === 'object') return { save: b, note: 'backup' };
  return { save: newSave(), note: a === 'newer' ? 'newer' : a === 'bad' ? 'reset' : 'new' };
}
/** Writes the save and moves the previous good one to the backup slot. Returns false when the browser refuses. The save itself matters more than the backup, so a full storage costs the old copies first. */
export function storeSave(st: Store, s: Save): boolean {
  const text = JSON.stringify(s); try { const old = st.getItem(SAVE_KEY); let good = false; if (old) try { good = JSON.parse(old)?.v >= 1; } catch { /* damaged: keep the older backup */ } if (old && good) st.setItem(BACKUP_KEY, old); } catch { /* no room for the backup */ }
  const put = () => { try { st.setItem(SAVE_KEY, text); return st.getItem(SAVE_KEY) === text; } catch { return false; } }; if (put()) return true;
  for (const k of [BROKEN_KEY, BACKUP_KEY]) { try { if (st.getItem(k) === null) continue; st.removeItem(k); } catch { return false; } if (put()) return true; } return false;
}
export function wipeSave(st: Store) { for (const k of [SAVE_KEY, BACKUP_KEY, BROKEN_KEY]) st.removeItem(k); }
