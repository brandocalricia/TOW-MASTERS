import * as THREE from 'three/webgpu';
/** Measures a ride for grabs: half length, half width and deck thickness. */
export function rideDims(g: THREE.Object3D): { l: number; w: number; t: number } { const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()); if (!Number.isFinite(s.x) || s.z < 0.3) return { l: 0.68, w: 0.21, t: 0.05 }; return { l: Math.min(0.8, s.z / 2), w: Math.min(0.26, s.x / 2), t: 0.05 }; }
