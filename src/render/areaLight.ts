// The one lamp of the hidden area that is near. Materials that want it add areaGlow() to what they emit; far away it costs a few sums.
import * as THREE from 'three/webgpu';
import { dot, float, positionWorld, uniform } from 'three/tsl';
type N = any;
/** xyz + reach in metres, and its colour */
export const areaLight = { at: uniform(new THREE.Vector4(0, -1e4, 0, 1)), color: uniform(new THREE.Color(0, 0, 0)) };
/** Light of the lamp on a surface with this colour and world normal. */
export const areaGlow = (albedo: N, normal: N): N => { const at = areaLight.at as N, v = at.xyz.sub(positionWorld) as N, d = v.length(), k = float(1).sub(d.div(at.w)).max(0); return albedo.mul(areaLight.color as N).mul(k.mul(k)).mul(dot(normal, v.div(d.max(0.1))).mul(0.6).add(0.4).max(0)); };
