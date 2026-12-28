// How the water looks on each map. Absorption is per metre, scatter is the colour deep water sends back under full light.
import type { MapId } from './maps.ts';
export interface WaterLook {
  absorb: [number, number, number]; scatter: [number, number, number];
  /** light bouncing about in the water: 0 clear, 1 milky */ murk: number;
  /** rms slope of the fine ripples, big and small tile */ ripple: [number, number];
  /** how strongly wind patches break the surface up, 0 even, 1 patchy */ gusts: number;
  /** share of nights with glowing plankton, and its colour */ plankton: number; glow: [number, number, number];
  /** breaking crests on open water */ whitecaps: number;
  /** warm light glowing through crests */ sss: [number, number, number];
  caustics: number; foamTint: [number, number, number];
}
const cyan: [number, number, number] = [0.04, 0.55, 0.95];
export const WATER: Record<MapId, WaterLook> = {
  pine: { absorb: [0.62, 0.27, 0.3], scatter: [0.012, 0.036, 0.034], murk: 0.3, ripple: [0.062, 0.05], gusts: 0.9, plankton: 0.2, glow: cyan, whitecaps: 0, sss: [0.07, 0.17, 0.12], caustics: 0.7, foamTint: [0.97, 0.98, 0.97] },
  coral: { absorb: [0.42, 0.062, 0.036], scatter: [0.006, 0.085, 0.125], murk: 0.2, ripple: [0.075, 0.055], gusts: 0.7, plankton: 0.6, glow: [0.03, 0.6, 1], whitecaps: 0.15, sss: [0.04, 0.42, 0.42], caustics: 1, foamTint: [0.98, 1, 1] },
  redrock: { absorb: [0.34, 0.3, 0.55], scatter: [0.05, 0.062, 0.034], murk: 0.7, ripple: [0.085, 0.06], gusts: 0.6, plankton: 0, glow: cyan, whitecaps: 0.1, sss: [0.28, 0.32, 0.12], caustics: 0.4, foamTint: [1, 0.97, 0.92] },
  neon: { absorb: [0.6, 0.33, 0.3], scatter: [0.008, 0.02, 0.028], murk: 0.4, ripple: [0.075, 0.06], gusts: 0.7, plankton: 0.25, glow: cyan, whitecaps: 0.05, sss: [0.04, 0.22, 0.24], caustics: 0.4, foamTint: [0.95, 0.97, 1] },
  glacier: { absorb: [0.5, 0.14, 0.1], scatter: [0.045, 0.135, 0.155], murk: 0.8, ripple: [0.075, 0.055], gusts: 0.8, plankton: 0.15, glow: cyan, whitecaps: 0.1, sss: [0.14, 0.5, 0.52], caustics: 0.6, foamTint: [0.97, 1, 1] },
  sunken: { absorb: [0.48, 0.15, 0.2], scatter: [0.014, 0.07, 0.055], murk: 0.4, ripple: [0.06, 0.05], gusts: 0.9, plankton: 0.4, glow: [0.05, 0.8, 0.6], whitecaps: 0, sss: [0.1, 0.45, 0.28], caustics: 1, foamTint: [0.98, 1, 0.97] },
  storm: { absorb: [0.55, 0.2, 0.17], scatter: [0.012, 0.042, 0.05], murk: 0.35, ripple: [0.15, 0.1], gusts: 0.5, plankton: 0.3, glow: cyan, whitecaps: 1, sss: [0.06, 0.34, 0.32], caustics: 0, foamTint: [0.93, 0.96, 0.98] },
};
