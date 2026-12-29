// What the land of each map is made of. Colours are linear albedo targets; textures are normalised to them.
import type { MapId } from './maps.ts';
export type LandKind = 'mountain' | 'islets' | 'canyon' | 'quay' | 'ice' | 'ruins' | 'none';
export type TreeKind = 'spruce' | 'spruce2' | 'pine' | 'larch' | 'birch' | 'palm' | 'palm2' | 'jungle' | 'jungle2' | 'juniper';
/** 0 meadow of narrow blades, 1 tall leafy stems, 2 branching soft coral */
export type WeedKind = 0 | 1 | 2;
export type RGB = [number, number, number];
/** texture, metres per repeat, target colour, how much of the photo's own colour variation to keep */
export type Layer = [string, number, RGB, number];
export interface Biome {
  land: LandKind; lat: number;
  /** ground, second ground, shore and bed, rock, cap (snow or top) */
  layers: [Layer, Layer, Layer, Layer, Layer] | null;
  /** steepness (1 - normal.y) where rock starts and is complete */
  rock: [number, number];
  /** height where the cap layer starts, fade length, steepest slope it sticks to */
  cap: [number, number, number];
  beach: [number, number]; bedTint: RGB; forest: RGB; wetDark: number;
  trees: { kind: TreeKind; share: number; size: [number, number] }[]; treeStep: number; farTreeStep: number; treeLine: number;
  /** atlas cell, plants per m2, s range, height in metres, needs shallow water */
  small: { cell: number; per: number; s: [number, number]; h: [number, number]; clump: number; wet?: boolean }[];
  /** plants that live under the surface: shape, how many per m2 at most, height in metres, water they need over their root, metres of water always left over their tips, where they gather. Beds up to 4 m carry meadows; where a river is deeper than that near the riders, tall stems reach up from the bed, for only their tops can be seen */
  weeds?: { kind: WeedKind; per: number; h: [number, number]; depth: [number, number]; clear: number; clump: number }[]; /** colours of the shapes in weeds: two ends of a range each */ weedTint?: Record<WeedKind, [RGB, RGB]>;
  rocks: { per: number; s: [number, number]; r: [number, number] }[]; rockTint: RGB; moss: number;
}
const PINE_TREES: Biome['trees'] = [{ kind: 'spruce', share: 5, size: [0.55, 1.2] }, { kind: 'spruce2', share: 4, size: [0.5, 1.1] }, { kind: 'pine', share: 1.1, size: [0.75, 1.1] }, { kind: 'larch', share: 1.6, size: [0.55, 1.0] }, { kind: 'birch', share: 0.8, size: [0.6, 1.0] }];
export const BIOMES: Record<MapId, Biome> = {
  pine: {
    land: 'mountain', lat: 47,
    layers: [['forrest_ground_01', 4.5, [0.05, 0.062, 0.02], 0.8], ['leafy_grass', 3.5, [0.084, 0.092, 0.027], 0.8], ['ganges_river_pebbles', 3.2, [0.17, 0.155, 0.13], 1], ['rock_face_03', 11, [0.13, 0.124, 0.118], 0.4], ['snow_02', 9, [0.8, 0.83, 0.88], 0.3]],
    rock: [0.24, 0.4], cap: [640, 230, 0.42], beach: [0.35, 1.0], bedTint: [0.75, 0.85, 0.7], forest: [0.021, 0.034, 0.013], wetDark: 0.45,
    trees: PINE_TREES, treeStep: 4.7, farTreeStep: 9.6, treeLine: 540,
    small: [{ cell: 12, per: 1.35, s: [0.8, 22], h: [0.28, 0.72], clump: 0.12 }, { cell: 15, per: 0.12, s: [2.5, 22], h: [0.5, 0.95], clump: 0.35 }, { cell: 13, per: 0.55, s: [-3.6, 0.9], h: [1.3, 2.4], clump: 0.42, wet: true }, { cell: 7, per: 0.07, s: [6, 34], h: [0.7, 1.3], clump: 0.2 }, { cell: 6, per: 0.02, s: [4, 40], h: [1.2, 2.4], clump: 0.2 }],
    weeds: [{ kind: 1, per: 0.55, h: [0.7, 2.7], depth: [1, 4], clear: 0.4, clump: 0.02 }, { kind: 0, per: 0.7, h: [0.35, 0.9], depth: [0.8, 3], clear: 0.4, clump: 0.05 }, { kind: 1, per: 1.7, h: [3, 6.6], depth: [4, 6.8], clear: 0.42, clump: 0.3 }], weedTint: { 0: [[0.05, 0.085, 0.02], [0.13, 0.16, 0.035]], 1: [[0.06, 0.08, 0.018], [0.16, 0.15, 0.035]], 2: [[0, 0, 0], [0, 0, 0]] },
    rocks: [{ per: 0.012, s: [-5, 5], r: [0.4, 1.7] }, { per: 0.0016, s: [-3, 40], r: [1.6, 4.2] }, { per: 0.34, s: [-1.8, 2.4], r: [0.15, 0.54] }, { per: 0.014, s: [2, 16], r: [0.2, 0.7] }], rockTint: [0.17, 0.16, 0.148], moss: 0.55,
  },
  coral: {
    land: 'islets', lat: 17,
    layers: [['leafy_grass', 3.5, [0.12, 0.15, 0.04], 0.8], ['aerial_beach_01', 7, [0.66, 0.58, 0.44], 0.5], ['coast_sand_01', 4, [0.68, 0.6, 0.46], 0.35], ['rock_face_04', 6, [0.2, 0.17, 0.13], 0.5], ['coral_ground_02', 5, [0.3, 0.23, 0.14], 0.9]],
    rock: [0.42, 0.62], cap: [1e6, 1, 0], beach: [1.5, 2.3], bedTint: [1, 1, 1], forest: [0.024, 0.048, 0.011], wetDark: 0.72,
    trees: [{ kind: 'palm', share: 3, size: [0.55, 1.4] }, { kind: 'palm2', share: 2.4, size: [0.5, 1.25] }, { kind: 'jungle2', share: 0.22, size: [0.35, 0.55] }], treeStep: 7.4, farTreeStep: 10, treeLine: 300,
    small: [{ cell: 12, per: 0.3, s: [0, 60], h: [0.4, 0.9], clump: 0.25 }, { cell: 6, per: 0.13, s: [0, 60], h: [0.9, 2.4], clump: 0.05 }, { cell: 7, per: 0.05, s: [0, 60], h: [0.8, 1.6], clump: 0.2 }],
    weeds: [{ kind: 0, per: 2.1, h: [0.45, 1.15], depth: [0.9, 4], clear: 0.65, clump: 0.17 }, { kind: 2, per: 0.16, h: [0.55, 1.5], depth: [1.1, 4], clear: 0.65, clump: 0.12 }], weedTint: { 0: [[0.05, 0.12, 0.022], [0.17, 0.23, 0.05]], 1: [[0, 0, 0], [0, 0, 0]], 2: [[0.34, 0.07, 0.42], [0.75, 0.38, 0.06]] },
    rocks: [{ per: 0.0022, s: [-30, 60], r: [0.5, 2.4] }, { per: 0.02, s: [-12, 30], r: [0.13, 0.5] }], rockTint: [0.2, 0.17, 0.13], moss: 0.15,
  },
  redrock: {
    land: 'canyon', lat: 37,
    layers: [['red_sand', 4, [0.42, 0.2, 0.095], 0.7], ['sandstone_cracks', 6, [0.46, 0.25, 0.12], 0.8], ['river_small_rocks', 3.2, [0.26, 0.16, 0.1], 0.8], ['cliff_side', 13, [0.4, 0.165, 0.072], 0.75], ['rock_face', 9, [0.36, 0.14, 0.065], 0.8]],
    rock: [0.16, 0.32], cap: [1e6, 1, 0], beach: [0.5, 1.3], bedTint: [0.8, 0.7, 0.55], forest: [0.1, 0.09, 0.045], wetDark: 0.5,
    trees: [{ kind: 'juniper', share: 1, size: [0.55, 1.2] }, { kind: 'larch', share: 0.1, size: [0.3, 0.4] }], treeStep: 13, farTreeStep: 30, treeLine: 400,
    small: [{ cell: 14, per: 0.05, s: [2, 60], h: [0.6, 1.5], clump: 0.05 }, { cell: 12, per: 0.09, s: [1, 16], h: [0.4, 0.8], clump: 0.35 }, { cell: 13, per: 0.12, s: [-1.6, 0.6], h: [1.0, 1.8], clump: 0.6, wet: true }],
    rocks: [{ per: 0.016, s: [-2, 11], r: [0.4, 2.0] }, { per: 0.002, s: [1, 14], r: [2, 4.5] }, { per: 0.22, s: [-1.4, 3.5], r: [0.15, 0.54] }], rockTint: [0.38, 0.155, 0.07], moss: 0,
  },
  neon: {
    land: 'quay', lat: 35,
    layers: [['asphalt_02', 5, [0.045, 0.045, 0.05], 0.6], ['concrete_slab_wall', 6, [0.2, 0.2, 0.2], 0.6], ['concrete_wall_008', 5, [0.17, 0.17, 0.165], 0.7], ['concrete_slab_wall', 5, [0.19, 0.19, 0.185], 0.7], ['concrete_wall_008', 6, [0.2, 0.2, 0.2], 0.5]],
    rock: [0.3, 0.6], cap: [1e6, 1, 0], beach: [-2, -1], bedTint: [0.4, 0.45, 0.5], forest: [0.05, 0.05, 0.05], wetDark: 0.35,
    trees: [], treeStep: 20, farTreeStep: 40, treeLine: 0, small: [], rocks: [], rockTint: [0.2, 0.2, 0.2], moss: 0,
  },
  glacier: {
    land: 'ice', lat: 69,
    layers: [['snow_02', 7, [0.8, 0.84, 0.9], 0.25], ['snow_field_aerial', 27, [0.7, 0.74, 0.8], 0.2], ['ganges_river_pebbles', 3, [0.09, 0.09, 0.095], 0.6], ['rock_face_04', 11, [0.085, 0.082, 0.085], 0.4], ['glacier_ice', 11, [1, 1, 1], 0.5]],
    rock: [0.3, 0.44], cap: [2, 30, 0.46], beach: [0.5, 1.2], bedTint: [0.5, 0.7, 0.8], forest: [0.5, 0.55, 0.6], wetDark: 0.5,
    trees: [], treeStep: 20, farTreeStep: 40, treeLine: 0, small: [],
    rocks: [{ per: 0.008, s: [-4, 14], r: [0.6, 2.6] }, { per: 0.2, s: [-1.8, 3], r: [0.17, 0.75] }], rockTint: [0.08, 0.078, 0.082], moss: 0,
  },
  sunken: {
    land: 'ruins', lat: 12,
    layers: [['forrest_ground_01', 4, [0.055, 0.075, 0.022], 0.8], ['leafy_grass', 3.2, [0.09, 0.12, 0.03], 0.8], ['forest_ground_04', 3.5, [0.095, 0.075, 0.045], 0.8], ['mossy_rock', 5, [0.12, 0.125, 0.075], 0.9], ['mossy_stone_wall', 4, [0.11, 0.105, 0.07], 0.9]],
    rock: [0.3, 0.45], cap: [1e6, 1, 0], beach: [0.2, 0.7], bedTint: [0.7, 0.85, 0.6], forest: [0.03, 0.05, 0.013], wetDark: 0.45,
    trees: [{ kind: 'jungle', share: 4, size: [0.6, 1.25] }, { kind: 'jungle2', share: 3, size: [0.55, 1.15] }, { kind: 'palm', share: 0.8, size: [0.7, 1.1] }], treeStep: 10.5, farTreeStep: 15, treeLine: 400,
    small: [{ cell: 7, per: 0.2, s: [0.4, 28], h: [0.8, 1.8], clump: 0.1 }, { cell: 12, per: 0.45, s: [0.2, 20], h: [0.3, 0.75], clump: 0.15 }, { cell: 13, per: 0.3, s: [-3, 0.6], h: [1.3, 2.3], clump: 0.5, wet: true }, { cell: 11, per: 0.03, s: [1, 30], h: [1.2, 2.6], clump: 0.1 }],
    weeds: [{ kind: 0, per: 0.9, h: [0.6, 2.4], depth: [0.8, 4], clear: 0.4, clump: 0.02 }, { kind: 1, per: 0.4, h: [0.7, 2.6], depth: [1, 4], clear: 0.4, clump: 0.08 }, { kind: 1, per: 1.5, h: [3, 7.4], depth: [4, 7.6], clear: 0.42, clump: 0.3 }], weedTint: { 0: [[0.06, 0.12, 0.025], [0.17, 0.23, 0.05]], 1: [[0.05, 0.1, 0.03], [0.15, 0.17, 0.04]], 2: [[0, 0, 0], [0, 0, 0]] },
    rocks: [{ per: 0.006, s: [-4, 12], r: [0.4, 1.8] }, { per: 0.12, s: [-1.6, 2.4], r: [0.15, 0.54] }], rockTint: [0.13, 0.135, 0.09], moss: 0.8,
  },
  storm: { land: 'none', lat: 55, layers: null, rock: [1, 1], cap: [0, 1, 1], beach: [0, 1], bedTint: [1, 1, 1], forest: [0, 0, 0], wetDark: 1, trees: [], treeStep: 1, farTreeStep: 1, treeLine: 0, small: [], rocks: [], rockTint: [0, 0, 0], moss: 0 },
};
