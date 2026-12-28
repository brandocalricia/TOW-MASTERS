// What is being ridden right now. The boat and rider modules read this when they are created (see modules.ts).
import type { BoatId, RideId } from '../data/gear.ts';
import type { RiderLook } from '../data/look.ts';
import type { DriverId, Levels } from './save.ts';
export interface Loadout { ride: RideId; boat: BoatId; levels: Levels; /** paint scheme, see src/render/boatskins.ts; empty = as delivered */ skin: string; driver: DriverId; look: RiderLook | null; graphic: number; rope: { color: number; color2: number; /** see src/render/rider/ropefx.ts */ style?: string }; spray: { color: number; color2: number; /** glow: bright at night, cycle: every colour in turn */ style?: string }; calm: boolean; noFlash: boolean }
export const loadout: Loadout = { ride: 'woodskis', boat: 'skiff', levels: { engine: 0, ballast: 0, tower: 0, hull: 0 }, skin: '', driver: 'earl', look: null, graphic: 0, rope: { color: 0xffe14a, color2: 0x222222 }, spray: { color: 0xffffff, color2: 0xffffff }, calm: false, noFlash: false };
