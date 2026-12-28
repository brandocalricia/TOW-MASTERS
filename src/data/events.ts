// Rare things a run may contain. Which one, if any, is fixed by the run's seed, map, hour and weather.
import { hash2, mulberry32 } from '../core/rng.ts';
import type { MapId } from './maps.ts';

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
/** Chance that a run holds an event at all, given that some event fits. A regular player meets one about every fourth run. */
export const EVENT_CHANCE = 0.29;
const inHours = (h: number, [a, b]: [number, number]) => (a <= b ? h >= a && h <= b : h >= a || h <= b);
export const eventsFor = (map: MapId, hour: number, weather: string) => RARE_EVENTS.filter((e) => e.maps.includes(map) && inHours(hour, e.hours) && (!e.weather || e.weather.includes(weather)));

export interface PlannedEvent { event: RareEvent; /** metres into the run at which it begins */ at: number; side: 1 | -1 }
export function planEvent(map: MapId, hour: number, weather: string, seed: number): PlannedEvent | null {
  const r = mulberry32(hash2(seed, 0x5ec7e7)); const roll = r(), pick = r(), at = 330 + r() * 620, side = r() < 0.5 ? -1 : 1;
  const fit = eventsFor(map, hour, weather); if (!fit.length || roll > EVENT_CHANCE) return null;
  let total = 0; for (const e of fit) total += e.weight; let k = pick * total; for (const e of fit) { k -= e.weight; if (k <= 0) return { event: e, at, side }; }
  return { event: fit[fit.length - 1], at, side };
}
