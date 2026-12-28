// Where the sun stands on each map, and which clock time each word of the day means there. The sky (render/daynight.ts) and the menus share it.
import type { MapId } from './maps.ts';
/** lat, decl: degrees. noon: clock time of the highest sun. */
export const SUN_PATH: Record<MapId, { lat: number; decl: number; noon: number }> = {
  pine: { lat: 46, decl: 8, noon: 12.5 }, coral: { lat: 17, decl: 16, noon: 12.3 }, redrock: { lat: 36, decl: 12, noon: 12.4 }, neon: { lat: 35, decl: 4, noon: 12.2 },
  glacier: { lat: 64, decl: -6, noon: 12.2 }, sunken: { lat: 28, decl: 14, noon: 12.4 }, storm: { lat: 50, decl: 4, noon: 12.4 },
};
const R = Math.PI / 180;
/** Height of the sun: 1 overhead, 0 on the horizon. Full night, stars and all, is below -0.2. */
export function sunHeight(map: MapId, hour: number): number { const s = SUN_PATH[map]; return Math.sin(s.lat * R) * Math.sin(s.decl * R) + Math.cos(s.lat * R) * Math.cos(s.decl * R) * Math.cos((hour - s.noon) * 15 * R); }
/** Clock time when the sun passes this height, before or after noon. */
function hourAt(map: MapId, height: number, after: boolean): number {
  const s = SUN_PATH[map], c = (height - Math.sin(s.lat * R) * Math.sin(s.decl * R)) / (Math.cos(s.lat * R) * Math.cos(s.decl * R)), h = Math.acos(Math.max(-1, Math.min(1, c))) / R / 15; return Math.round((s.noon + (after ? h : -h)) * 20) / 20;
}
export type TimeWord = [string, number];
/** The words of the time row with the clock time they mean on this map, so "Dusk" always shows a sunset sky. Same order and number everywhere. */
export const timesOf = (map: MapId): TimeWord[] => [['Dawn', hourAt(map, -0.045, false)], ['Morning', Math.max(8.5, hourAt(map, 0.2, false))], ['Noon', 12.5], ['Golden hour', hourAt(map, 0.14, true)], ['Dusk', hourAt(map, -0.05, true)], ['Night', 22], ['Midnight', 0]];
