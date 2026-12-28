// Values every shader shares. One sun, one sky, one exposure, one sea.
// Owner: sky helper (light, aerial, env). Others import from here and never copy values out.
import * as THREE from 'three/webgpu';
import { uniform, uniformArray, texture, vec2, vec3, float, Fn, asin, atan, mix, clamp, exp, length, normalize, cameraPosition } from 'three/tsl';
import { MAX_WAVES } from '../sim/waves.ts';

type N = any; // TSL node types change between three.js releases; keep the shader side loose, the game side strict.

function placeholderEnv(): THREE.DataTexture {
  const w = 8, h = 4, px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, up = y / (h - 1); px[i] = 0.35 + 0.1 * (1 - up); px[i + 1] = 0.5 + 0.1 * (1 - up); px[i + 2] = 0.75; px[i + 3] = 1; }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export const G = {
  time: uniform(0), dt: uniform(1 / 60),
  /** Direction toward the sun or moon, whichever lights the scene. Colour already includes intensity and fades. */
  sunDir: uniform(new THREE.Vector3(0.3, 0.5, -0.6).normalize()), sunColor: uniform(new THREE.Color(3, 2.8, 2.5)),
  trueSunDir: uniform(new THREE.Vector3(0.3, 0.5, -0.6).normalize()), moonDir: uniform(new THREE.Vector3(-0.3, 0.5, 0.6).normalize()),
  /** 0 = day, 1 = full night. Lamps, neon, plankton and fireflies follow this. */
  night: uniform(0), wet: uniform(0), rain: uniform(0), wind: uniform(new THREE.Vector2(0.8, 0.4)),
  fogDensity: uniform(0.00022), fogHeight: uniform(180), fogTint: uniform(new THREE.Color(1, 1, 1)),
  cloudCover: uniform(0.4),
  /** Lat-long HDR sky including clouds, with mipmaps for rough reflections. */
  envTex: texture(placeholderEnv()) as N, envMips: uniform(0), irrTex: texture(placeholderEnv()) as N,
  // sea: same numbers the simulation uses
  waveA: uniformArray(Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()), 'vec4') as N, // dirX, dirZ, k, phase(t already folded in)
  waveB: uniformArray(Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()), 'vec4') as N, // amp, q, chop?1:0, 0
  swellAmt: uniform(1), chopAmt: uniform(1),
  /** Boat stern (world x, y, z), and the numbers the wake shape needs. */
  stern: uniform(new THREE.Vector3()), wakeH: uniform(0.5), laneSmooth: uniform(0.8), boatSpeed: uniform(0), boatD: uniform(0),
  /** Boat line: x = sum a*(sin(k*d+p)-sin(p)) * smoothstep(-20,160,d), d = -z. Same as sim/path.ts. */
  pathA: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4()), 'vec4') as N, // a, k, p, sin(p)
  rider: uniform(new THREE.Vector3()), focus: uniform(new THREE.Vector3()),
};

export const pathCentre = Fn(([d]: N[]) => {
  let x: N = float(0);
  for (let i = 0; i < 4; i++) { const p = G.pathA.element(i); x = x.add(p.x.mul(p.y.mul(d).add(p.z).sin().sub(p.w))); }
  const t: N = d.add(20).div(180).clamp(0, 1);
  return x.mul(t.mul(t).mul(float(3).sub(t.mul(2))));
});
export const dirToUv = Fn(([dir]: N[]) => vec2((atan as N)(dir.z, dir.x).mul(1 / (Math.PI * 2)).add(0.5), (asin as N)(clamp(dir.y, -1, 1)).mul(1 / Math.PI).add(0.5)));
/** Sky colour in a direction. roughness 0 = mirror. Never returns ground black below the horizon. */
export const skyRadiance = Fn(([dir, rough]: N[]) => G.envTex.sample(dirToUv(dir) as N).level((rough as N).mul(G.envMips)).rgb);
export const skyIrradiance = Fn(([nrm]: N[]) => G.irrTex.sample(dirToUv(nrm)).rgb);

/** Aerial perspective. Every lit surface goes through this once (scene.fogNode does it for standard materials). */
export const aerial = Fn(([col, wpos]: N[]) => {
  const v = (wpos as N).sub(cameraPosition), dist = length(v), dir = normalize(v);
  const f = float(1).sub(exp(dist.mul(G.fogDensity).negate()));
  const inscatter = (skyRadiance as N)(normalize(vec3((dir as N).x, (dir as N).y.max(0.02), (dir as N).z)), float(0.35)).mul(G.fogTint);
  return mix(col, inscatter, f);
});
