import type { SeaDef } from '../sim/waves.ts';
export type MapId = 'pine' | 'coral' | 'redrock' | 'neon' | 'glacier' | 'sunken' | 'storm';
export type SolidSkin = 'buoy' | 'log' | 'rock' | 'dock' | 'canoe' | 'sandbar' | 'catamaran' | 'reefpole' | 'pillar' | 'boulder' | 'container' | 'channelmark' | 'jetski' | 'iceberg' | 'icefloe' | 'column' | 'statue' | 'tree' | 'wreck' | 'mine' | 'spout' | 'duck' | 'ferry';
export type RampSkin = 'wood' | 'slider' | 'rockramp' | 'steel' | 'ice' | 'stairs' | 'wave';
export type RailSkin = 'lograil' | 'pontoon' | 'archrail' | 'barge' | 'icerail' | 'roof' | 'mast';

export interface MapDef {
  id: MapId; name: string; tagline: string; needGoals: number;
  path: { amp: number; len: number };
  shore: { half: number; vary: number; bed: number };
  sea: SeaDef;
  solids: [SolidSkin, number][]; movers: SolidSkin[]; ramp: RampSkin; rail: RailSkin;
  density: number; /** how much sooner the pressure rises than on the other maps, where the boat is slower */ early?: number; startHour: number;
  weather: string[]; showpiece: { id: string; name: string; every: number };
  areas: [string, string];
}

export const MAPS: Record<MapId, MapDef> = {
  pine: {
    id: 'pine', name: 'Pine Hollow', tagline: 'Golden light, glassy water, no excuses.', needGoals: 0,
    path: { amp: 34, len: 760 }, shore: { half: 46, vary: 26, bed: -6 },
    sea: { swell: 0.1, swellLen: 26, chop: 0.16, dir: 0.6, steep: 0.7 },
    solids: [['buoy', 4], ['log', 3], ['dock', 2], ['rock', 2], ['canoe', 1]], movers: ['log', 'duck'], ramp: 'wood', rail: 'lograil',
    density: 0.95, early: 1.8, startHour: 18.1, weather: ['clear', 'mist', 'rain'], showpiece: { id: 'waterfall', name: 'The Ledge', every: 1500 }, areas: ['Mill Pond', 'Lantern Cove'],
  },
  coral: {
    id: 'coral', name: 'Coral Cay', tagline: 'Water so clear it feels like flying.', needGoals: 4,
    path: { amp: 44, len: 900 }, shore: { half: 62, vary: 34, bed: -3.4 },
    sea: { swell: 0.34, swellLen: 38, chop: 0.17, dir: 0.2, steep: 0.75 },
    solids: [['reefpole', 3], ['sandbar', 2], ['catamaran', 2], ['buoy', 2], ['rock', 2]], movers: ['catamaran', 'jetski'], ramp: 'slider', rail: 'pontoon',
    density: 1, early: 1.8, startHour: 11, weather: ['clear', 'sunshower', 'swell'], showpiece: { id: 'dolphins', name: 'Dolphin Escort', every: 1400 }, areas: ['Blue Hole', 'Shipwreck Lagoon'],
  },
  redrock: {
    id: 'redrock', name: 'Redrock Run', tagline: 'Narrow river. Tall walls. Big echo.', needGoals: 4,
    path: { amp: 40, len: 560 }, shore: { half: 27, vary: 9, bed: -4 },
    sea: { swell: 0.16, swellLen: 17, chop: 0.24, dir: 3.0, steep: 0.8 },
    solids: [['boulder', 5], ['pillar', 3], ['log', 2]], movers: ['log', 'canoe'], ramp: 'rockramp', rail: 'archrail',
    density: 1, startHour: 16, weather: ['clear', 'dust', 'drylightning'], showpiece: { id: 'slot', name: 'The Slot', every: 1300 }, areas: ['Painted Cave', 'Echo Basin'],
  },
  neon: {
    id: 'neon', name: 'Neon Harbor', tagline: 'The city never sleeps. Neither does the ferry.', needGoals: 4,
    path: { amp: 36, len: 820 }, shore: { half: 44, vary: 10, bed: -9 },
    sea: { swell: 0.18, swellLen: 22, chop: 0.2, dir: 1.2, steep: 0.7 },
    solids: [['channelmark', 4], ['container', 3], ['buoy', 2], ['jetski', 1]], movers: ['jetski', 'container', 'jetski', 'container', 'ferry'], ramp: 'steel', rail: 'barge',
    density: 1.06, startHour: 21.5, weather: ['clear', 'rain', 'fog'], showpiece: { id: 'bridge', name: 'Bridge Cable', every: 1500 }, areas: ['Drydock Nine', 'Rooftop Canal'],
  },
  glacier: {
    id: 'glacier', name: 'Glacier Fjord', tagline: 'Cold hands, warm heart, giant ice.', needGoals: 4,
    path: { amp: 38, len: 860 }, shore: { half: 50, vary: 22, bed: -14 },
    sea: { swell: 0.22, swellLen: 32, chop: 0.2, dir: 0.9, steep: 0.72 },
    solids: [['iceberg', 4], ['icefloe', 4], ['rock', 1]], movers: ['icefloe', 'iceberg'], ramp: 'ice', rail: 'icerail',
    density: 1.0, startHour: 15.6, weather: ['clear', 'snow', 'whiteout'], showpiece: { id: 'calving', name: 'The Calving', every: 1500 }, areas: ['Crystal Cavern', 'Aurora Bay'],
  },
  sunken: {
    id: 'sunken', name: 'Sunken City', tagline: 'Somebody left the tap on.', needGoals: 4,
    path: { amp: 34, len: 640 }, shore: { half: 34, vary: 12, bed: -7 },
    sea: { swell: 0.12, swellLen: 24, chop: 0.17, dir: 0.4, steep: 0.7 },
    solids: [['column', 4], ['statue', 2], ['tree', 2], ['log', 1]], movers: ['log', 'duck'], ramp: 'stairs', rail: 'roof',
    density: 1.14, startHour: 9.2, weather: ['clear', 'haze', 'downpour'], showpiece: { id: 'cathedral', name: 'Drowned Cathedral', every: 1500 }, areas: ['Market Atrium', 'Clocktower Gardens'],
  },
  storm: {
    id: 'storm', name: 'Storm Front', tagline: 'The sea has opinions.', needGoals: 4,
    path: { amp: 60, len: 1100 }, shore: { half: 4000, vary: 0, bed: -60 },
    sea: { swell: 1.75, swellLen: 74, chop: 0.36, dir: 0.35, steep: 0.86 },
    solids: [['wreck', 4], ['mine', 3], ['container', 2], ['buoy', 1]], movers: ['wreck', 'spout'], ramp: 'wave', rail: 'mast',
    density: 1.15, startHour: 14, weather: ['storm', 'squall', 'eye'], showpiece: { id: 'rogue', name: 'Rogue Wave', every: 1300 }, areas: ['Eye of the Storm', 'Graveyard Shoal'],
  },
};
export const MAP_ORDER: MapId[] = ['pine', 'coral', 'redrock', 'neon', 'glacier', 'sunken', 'storm'];
