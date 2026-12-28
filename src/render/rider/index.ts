// The rider on its own, for menus, results and the garage. In a run use the `Rider` module (rider.ts), in the boat `Driver` (drivers.ts).
import type * as THREE from 'three/webgpu';
import type { RiderLook } from '../../data/look.ts';
import type { RideId } from '../../data/gear.ts';
import { loadRide } from '../rides.ts';
import { buildRider, type RiderParts } from './create.ts';
import { idlePose } from './idle.ts';
import { Rig } from './rig.ts';

export interface RiderBody {
  /** add this to a scene: stands at the origin facing -z */
  group: THREE.Group; parts: RiderParts; rig: Rig;
  /** the ride's own model, not placed: add it next to the rider or leave it out */
  ride: THREE.Object3D | null;
  /** call every frame; celebrate = seconds left of the celebration; gaze = where the camera is, seen from the rider (radians) */
  idle(time: number, celebrate?: number, gaze?: { yaw: number; pitch: number } | null, smile?: number): void; dispose(): void;
}
export async function createRider(look: RiderLook, rideId: RideId | null = null, lod: 0 | 1 = 0): Promise<RiderBody> {
  const [parts, ride] = await Promise.all([buildRider(look, { lod }), rideId ? loadRide(rideId) : null]), rig = new Rig(parts); parts.uni.wet.value = 0.06; // dry land
  const body: RiderBody = { group: parts.group, parts, rig, ride, idle: (t, c = 0, g = null, s = 0) => idlePose(rig, parts, look, t, c, g, s), dispose() { parts.dispose(); parts.atlas.dispose(); ride?.removeFromParent(); ride?.userData.dispose?.(); } };
  body.idle(0); return body;
}
