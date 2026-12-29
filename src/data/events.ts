// Rare things a run may contain. Which one, if any, is fixed by the run's seed, map, hour and weather.
import { hash2, mulberry32 } from '../core/rng.ts';
import { MAPS, type MapId } from './maps.ts';
import { showAt } from './places.ts';

export type EventId = 'meteors' | 'breach' | 'saucer' | 'ghostship' | 'glowtide' | 'lanterns' | 'drones' | 'jellies' | 'leviathan';
export interface RareEvent {
  id: EventId; name: string; /** shown on the Secrets page before it has been seen */ hint: string;
  maps: MapId[]; /** hours of the day, may wrap past midnight */ hours: [number, number]; weather: string[] | null;
  weight: number; seconds: number;
}
const WATERS: MapId[] = ['pine', 'coral', 'redrock', 'glacier', 'sunken', 'storm'];
export const RARE_EVENTS: RareEvent[] = [
  { id: 'meteors', name: 'Falling Stars', hint: 'Clear nights sometimes come apart.', maps: ['pine', 'coral', 'redrock', 'glacier', 'sunken'], hours: [20.5, 5], weather: ['clear'], weight: 5, seconds: 40 },
  { id: 'breach', name: 'The Big Splash', hint: 'Something very large also likes jumping.', maps: ['coral', 'glacier', 'storm'], hours: [5, 20.5], weather: null, weight: 5, seconds: 26 },
  { id: 'saucer', name: 'Unregistered Vehicle', hint: 'Not every light in the sky is a star.', maps: ['redrock', 'pine', 'neon', 'glacier'], hours: [19.5, 5], weather: null, weight: 3, seconds: 32 },
  { id: 'ghostship', name: 'The Pale Lady', hint: 'She sails when nobody can see far.', maps: ['storm', 'sunken', 'glacier', 'pine', 'coral'], hours: [18, 7], weather: ['mist', 'fog', 'haze', 'whiteout', 'storm', 'squall', 'swell', 'rain', 'downpour'], weight: 5, seconds: 38 },
  { id: 'glowtide', name: 'Living Light', hint: 'On some nights the water answers back.', maps: WATERS, hours: [20, 5], weather: null, weight: 4, seconds: 45 },
  { id: 'lanterns', name: 'Festival of Wishes', hint: 'A thousand small fires, all going up.', maps: ['pine', 'neon', 'sunken', 'coral'], hours: [18.5, 1], weather: ['clear', 'mist', 'haze', 'eye'], weight: 4, seconds: 45 },
  { id: 'drones', name: 'Swarm Theatre', hint: 'The harbor rehearses after dark.', maps: ['neon'], hours: [19, 4], weather: ['clear', 'fog'], weight: 6, seconds: 40 },
  { id: 'jellies', name: 'The Rising', hint: 'What drifts below may one day drift above.', maps: ['sunken', 'coral', 'storm'], hours: [16, 9], weather: null, weight: 4, seconds: 42 },
  { id: 'leviathan', name: 'Old Hollowback', hint: 'Shadows that long do not belong to clouds.', maps: WATERS, hours: [0, 24], weather: null, weight: 4, seconds: 42 },
];
const inHours = (h: number, [a, b]: [number, number]) => (a <= b ? h >= a && h <= b : h >= a || h <= b);
export const eventsFor = (map: MapId, hour: number, weather: string) => RARE_EVENTS.filter((e) => e.maps.includes(map) && inHours(hour, e.hours) && (!e.weather || e.weather.includes(weather)));

/** Metres of riding per meeting, on average. Meetings come like shooting stars: the river has no memory, so one may start after 100 m or after
 *  8 km, a short run usually sees none and a very long one may see several. Over the runs people really ride it makes about one in four. */
export const EVENT_METRES = 6500, EVENT_START = 110, EVENT_PAUSE = 450;
/** Open water an event needs, metres. It never begins where a showpiece would hang over it. */
const NEEDS: Partial<Record<EventId, number>> = { breach: 620, saucer: 720, ghostship: 760, drones: 860, jellies: 420 };
export interface PlannedEvent { event: RareEvent; /** metres into the run at which it begins */ at: number; side: 1 | -1; /** 0..1, small to large */ size: number; /** for everything else about it that varies */ seed: number }
/** Every rare meeting of a run up to `metres`. Fixed by its arguments alone, so replays and other players get the same ones. last = what the previous run met. */
export function planEvents(map: MapId, hour: number, weather: string, seed: number, last: EventId | null = null, metres = 20000, /** how much likelier than usual a sight is, for those who never met it */ luck: Partial<Record<EventId, number>> = {}): PlannedEvent[] {
  const r = mulberry32(hash2(seed, 0x5ec7e7)), out: PlannedEvent[] = []; let d = EVENT_START, was = last;
  for (;;) {
    d += -Math.log(1 - r()) * EVENT_METRES; const pick = r(), side = r() < 0.5 ? -1 : 1, size = r(), s = Math.floor(r() * 2 ** 31), jump = r(); if (d > metres) return out;
    const now = eventsFor(map, hour, weather), later = eventsFor(map, (hour + d / 2250) % 24, weather), both = now.filter((e) => later.includes(e)), fresh = (l: RareEvent[]) => l.filter((e) => e.id !== was), fit = [fresh(both), fresh(now), now].find((l) => l.length) ?? []; if (!fit.length) continue; // a game hour is about 2250 m of riding, or stands still if the player says so
    const heavy = (e: RareEvent) => e.weight * (luck[e.id] ?? 1); let total = 0; for (const e of fit) total += heavy(e); let k = pick * total, event = fit[fit.length - 1]; for (const e of fit) { k -= heavy(e); if (k <= 0) { event = e; break; } }
    const need = NEEDS[event.id] ?? 0, every = MAPS[map].showpiece.every; let at = d;
    if (need) { let show = showAt(map, at); if (!(show + 110 > at)) show = showAt(map, at + every); if (show - 130 < at + need && show + 110 > at) at = show + 120 + jump * Math.max(0, every - 250 - need); } // on to the open water behind the showpiece
    at = Math.round(at); out.push({ event, at, side, size, seed: s }); was = event.id; d = at + event.seconds * 16 + EVENT_PAUSE;
  }
}
/** The first meeting of a run, if there is one within `metres`. */
export const planEvent = (map: MapId, hour: number, weather: string, seed: number, last: EventId | null = null, metres = 20000): PlannedEvent | null => planEvents(map, hour, weather, seed, last, metres)[0] ?? null;
