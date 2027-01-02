import type * as THREE from 'three/webgpu';
import type { Sim, FallWhy } from '../sim/rider.ts';
import type { Feature } from '../sim/world.ts';
import type { MapDef } from '../data/maps.ts';

export type QualityName = 'low' | 'medium' | 'high' | 'ultra' | 'extreme';
export interface Quality {
  name: QualityName; scale: number;
  water: 0 | 1 | 2; ssr: boolean; caustics: boolean; clouds: 0 | 1 | 2; shadows: 0 | 1 | 2; foliage: number; particles: number; bloom: boolean; motionBlur: boolean; taa: boolean; aerial: boolean; viewDist: number; lensDrops: boolean; ao: boolean; godRays: boolean; fog: boolean; rim: boolean;
}
export const QUALITY: Record<QualityName, Quality> = {
  low: { name: 'low', scale: 0.55, water: 0, ssr: false, caustics: false, clouds: 0, shadows: 0, foliage: 0.35, particles: 0.4, bloom: false, motionBlur: false, taa: true, aerial: true, viewDist: 0.6, lensDrops: false, ao: false, godRays: false, fog: false, rim: true },
  medium: { name: 'medium', scale: 0.6, water: 1, ssr: false, caustics: true, clouds: 1, shadows: 1, foliage: 0.65, particles: 0.7, bloom: true, motionBlur: false, taa: true, aerial: true, viewDist: 0.8, lensDrops: true, ao: false, godRays: true, fog: true, rim: true },
  high: { name: 'high', scale: 0.62, water: 2, ssr: true, caustics: true, clouds: 2, shadows: 2, foliage: 1, particles: 1, bloom: true, motionBlur: false, taa: true, aerial: true, viewDist: 1, lensDrops: true, ao: true, godRays: true, fog: true, rim: true },
  ultra: { name: 'ultra', scale: 0.85, water: 2, ssr: true, caustics: true, clouds: 2, shadows: 2, foliage: 1.35, particles: 1.4, bloom: true, motionBlur: false, taa: true, aerial: true, viewDist: 1.25, lensDrops: true, ao: true, godRays: true, fog: true, rim: true },
  /** For computers with their own graphics card: every pixel of the screen is drawn, nothing is scaled up. Each number is the top of its slider in Settings. */
  extreme: { name: 'extreme', scale: 1, water: 2, ssr: true, caustics: true, clouds: 2, shadows: 2, foliage: 1.5, particles: 1.5, bloom: true, motionBlur: false, taa: true, aerial: true, viewDist: 1.4, lensDrops: true, ao: true, godRays: true, fog: true, rim: true },
};

/** Interpolated picture of the simulation for this frame. World space, z = -d. Reused, never reallocated. */
export interface View {
  time: number; dt: number; simT: number; hour: number; weather: string; speed: number;
  boat: { pos: THREE.Vector3; quat: THREE.Quaternion; yaw: number; tow: THREE.Vector3; stern: THREE.Vector3; d: number };
  rider: {
    /** pos = sole of the feet / top of the ride. quat = travel direction, lean, spin and flip together, pivoting at hip height. */
    pos: THREE.Vector3; quat: THREE.Quaternion; heading: number;
    u: number; vu: number; vy: number; d: number; mode: Sim['mode']; edge: number; tension: number; crouch: number; load: number;
    yaw: number; flip: number; airT: number; ttl: number; landImpact: number; wobble: number; wobbleDir: number; /** which way the board points across the river, as drawn, and when that was (see cutOf) */ cut: number; cutT: number;
    grab: string | null; grabT: number; surface: string | null; sig: string | null; sigT: number; sigLen: number; pass: number;
    railB: number; switched: boolean; foilH: number; waterY: number; fallT: number; fallWhy: FallWhy | null; flow: number; power: string | null; shield: boolean;
  };
}

/** Another player in an online match, placed for this picture. Reused, never reallocated. */
export interface Ghost {
  /** Still at the start line: drawn whole, with the name, however close. */ lined?: boolean;
  slot: number; name: string; /** 0xrrggbb, also different in brightness */ colour: number; /** same side as you in a team match */ mate: boolean; /** a person, not a bot */ friend?: boolean;
  /** not drawn at all: not there yet, out, or gone */ shown: boolean; /** connection broken for a moment */ stale: boolean;
  rider: View['rider']; boat: { pos: THREE.Vector3; quat: THREE.Quaternion; yaw: number; tow: THREE.Vector3 }; speed: number; ride: string; boatId: string; look: unknown; /** how much their hull calms the swell: Tuning.laneSwell */ calm?: number;
}

export interface Ctx {
  /** The best trick is being shown again: dusk and night are lit a little more. */ reel?: boolean;
  /** Riding with others: everyone's world must stay the same, so nothing may change the simulation from outside. */ together?: boolean;
  /** The others. Empty when riding alone. */ ghosts?: readonly Ghost[];
  /** How the others look, a setting. Missing: ghost. */ others?: 'ghost' | 'outline' | 'solid' | 'hidden';
  renderer: THREE.WebGPURenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  map: MapDef; seed: number; quality: Quality; sim: Sim;
  /** Water height and slope at a world point, same as physics. */
  waterY(x: number, z: number): number;
}

/** Every visual system is one of these. Create it, await init once per map, call update every frame, no allocation in update. */
export interface RenderModule {
  init(ctx: Ctx): Promise<void>;
  update(v: View, ctx: Ctx): void;
  /** New world features appeared ahead (ramps, hazards, coins...). */
  onFeatures?(f: readonly Feature[], ctx: Ctx): void;
  onEvent?(e: import('../sim/rider.ts').SimEvent, v: View, ctx: Ctx): void;
  setQuality?(q: Quality, ctx: Ctx): void;
  dispose(): void;
}
