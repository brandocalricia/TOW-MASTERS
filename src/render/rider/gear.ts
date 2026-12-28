// Hard parts: hats, helmets, glasses, costume heads. Built from simple surfaces, coloured per vertex, fixed to a bone.
import type { RiderLook, Worn } from '../../data/look.ts';
import type { Base, Shaped } from './body.ts';
import type { Stamp } from './atlas.ts';
import type { Mesher } from './mesher.ts';
export type C3 = [number, number, number];
export interface GearCtx { base: Base; s: Shaped; m: Mesher; body: Mesher; mr: number[]; id: Record<string, number>; hidden: Uint8Array; stamps: Stamp[]; look: RiderLook; /** canonical points covered by headgear */ hat: ((x: number, y: number, z: number) => boolean) | null; hideHair: boolean | 'all'; /** rest positions of the three costume bones */ dyn: [number, number, number][] | null }
export const GEAR: Record<string, (c: GearCtx, col: C3[], w: Worn) => void | Promise<void>> = {};
