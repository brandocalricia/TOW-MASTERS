// Values every shader shares. One sun, one sky, one exposure, one sea.
// Owner: sky helper (light, aerial, env). Others import from here and never copy values out.
//
// Velocity (temporal anti-aliasing and motion blur need it): the engine works it out for every material. Two hints exist:
//   material.userData.worldStatic = true   the surface stands still in the world although its mesh moves (water grid, terrain
//                                           chunks that are recycled, anything whose positionNode works in world space)
//   nothing                                 rigid objects, skinned meshes, instances and positionNode wind are all handled
import * as THREE from 'three/webgpu';
import { uniform, uniformArray, texture, vec2, vec3, float, Fn, asin, atan, mix, clamp, exp, length, normalize, cameraPosition, renderGroup, mrt, vec4 } from 'three/tsl';
import { MAX_WAVES } from '../sim/waves.ts';

type N = any; // TSL node types change between three.js releases; keep the shader side loose, the game side strict.

function placeholderEnv(): THREE.DataTexture {
  const w = 8, h = 4, px = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, up = y / (h - 1); px[i] = 0.35 + 0.1 * (1 - up); px[i + 1] = 0.5 + 0.1 * (1 - up); px[i + 2] = 0.75; px[i + 3] = 1; }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// One upload per render for all of these, instead of one per object.
const share = <T extends Record<string, any>>(o: T): T => { for (const k in o) { const n = o[k]; if (n.isUniformNode && !n.isTextureNode || n.isUniformArrayNode || n.isArrayBufferNode) n.setGroup(renderGroup); } return o; };

/**
 * For render targets of a fixed size that any material may read through G. The rider creator draws with a renderer of its own; the first time that one meets
 * a target it marks the texture as changed for everybody, and the game's renderer then destroys and remakes it in the middle of a picture
 * ("Destroyed texture used in a submit"). These never change size, so nobody may mark them. The other renderer sees them as black.
 */
export function fixedTarget<T extends THREE.RenderTarget>(t: T): T { for (const x of t.textures) Object.defineProperty(x, 'needsUpdate', { set() {} }); return t; }
function placeholderWhite(): THREE.DataTexture { const t = new THREE.DataTexture(new Uint8Array(4 * 4 * 4).fill(255), 4, 4); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

export const G = share({
  time: uniform(0), dt: uniform(1 / 60),
  /** Direction toward the sun or moon, whichever lights the scene. Colour already includes intensity and fades. */
  sunDir: uniform(new THREE.Vector3(0.3, 0.5, -0.6).normalize()), sunColor: uniform(new THREE.Color(3, 2.8, 2.5)),
  trueSunDir: uniform(new THREE.Vector3(0.3, 0.5, -0.6).normalize()), moonDir: uniform(new THREE.Vector3(-0.3, 0.5, 0.6).normalize()),
  /** 0 = day, 1 = full night. Lamps, neon, plankton and fireflies follow this. */
  night: uniform(0), wet: uniform(0), rain: uniform(0), snow: uniform(0), wind: uniform(new THREE.Vector2(0.8, 0.4)),
  /** How far the wind has carried things since the start: the sum of wind over time. Patterns that travel use this, never wind times time, which would jump whenever the wind changes. */ drift: uniform(new THREE.Vector2()),
  fogDensity: uniform(0.00022), fogHeight: uniform(180), fogTint: uniform(new THREE.Color(1, 1, 1)),
  cloudCover: uniform(0.4),
  /** Brightness of the haze far away. Below 1 where a dark wall stands behind it (Storm Front), or ships at the horizon turn into white ghosts. */
  farHaze: uniform(1),
  /** How much the air hides right now, 0.5 in clear weather, 1 in thick or closed weather. standOut() answers it. Set by daynight.ts. */
  veil: uniform(0.5),
  /** Air scattering per metre (blue haze on far hills). Scales with quality.aerial. */
  airScatter: uniform(new THREE.Vector3(9e-6, 20e-6, 46e-6)),
  /** Sunlight that reaches the ground through the clouds, a square map around the rider. Use cloudShadow(). */
  cloudShadowTex: texture(placeholderWhite()) as N, cloudShadowAt: uniform(new THREE.Vector4(0, 0, 1 / 10000, 0)),
  /** 0..1 lightning flash, lights the clouds and the scene. Call Frame.sky.strike() to trigger one. */
  flash: uniform(0),
  /** 1, or less with the Reduced flashing setting. */
  flashAmt: uniform(1),
  /** Strength of light shafts for this map, weather and sun height: about 0.4 at a clear noon, 1 to 3 in low sun and mist. Multiply your own shafts (windows, underwater) by it. */
  rays: uniform(1),
  /** Wet lens, 0 dry .. 1 soaked. Whoever splashes the camera raises it; it dries by itself. */
  lensWet: uniform(0),
  /** Exposure the camera aims for right now (about 0.8 at noon, 3 to 5 at night). */
  exposure: uniform(0.8),
  /** Lat-long HDR sky including clouds, with mipmaps for rough reflections. */
  envTex: texture(placeholderEnv()) as N, envMips: uniform(0), irrTex: texture(placeholderEnv()) as N,
  // sea: same numbers the simulation uses
  waveA: uniformArray(Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()), 'vec4') as N, // dirX, dirZ, k, phase(t already folded in)
  waveB: uniformArray(Array.from({ length: MAX_WAVES }, () => new THREE.Vector4()), 'vec4') as N, // amp, q, chop?1:0, 0
  swellAmt: uniform(1), chopAmt: uniform(1),
  /** Boat stern (world x, y, z), and the numbers the wake shape needs. */
  stern: uniform(new THREE.Vector3()), wakeH: uniform(0.5), laneSmooth: uniform(0.8), laneSwell: uniform(0), boatSpeed: uniform(0), boatD: uniform(0),
  /** Boat line: x = sum a*(sin(k*d+p)-sin(p)) * smoothstep(-20,160,d), d = -z. Same as sim/path.ts. */
  pathA: uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4()), 'vec4') as N, // a, k, p, sin(p)
  rider: uniform(new THREE.Vector3()), focus: uniform(new THREE.Vector3()),
});

export const pathCentre = Fn(([d]: N[]) => {
  let x: N = float(0);
  for (let i = 0; i < 4; i++) { const p = G.pathA.element(i); x = x.add(p.x.mul(p.y.mul(d).add(p.z).sin().sub(p.w))); }
  const t: N = d.add(20).div(180).clamp(0, 1);
  return x.mul(t.mul(t).mul(float(3).sub(t.mul(2))));
});
export const dirToUv = Fn(([dir]: N[]) => vec2((atan as N)(dir.z, dir.x).mul(1 / (Math.PI * 2)).add(0.5), (asin as N)(clamp(dir.y, -1, 1)).mul(1 / Math.PI).add(0.5)));
/** Average radiance over the half sphere around a normal (already divided by pi: multiply by albedo to get the lit colour). */
export const skyIrradiance = Fn(([nrm]: N[]) => G.irrTex.sample(dirToUv(nrm)).rgb);
/** Sky colour in a direction. roughness 0 = mirror. Never returns ground black below the horizon. */
export const skyRadiance = Fn(([dir, rough]: N[]) => {
  const r = float(rough).clamp(0, 1), sharp = G.envTex.sample(dirToUv(dir) as N).level(r.sqrt().mul(G.envMips)).rgb;
  return mix(sharp, (skyIrradiance as N)(dir), r.sub(0.45).mul(1.5).clamp(0, 0.75)); // coarse mips are blocky, so rough surfaces lean on the smooth map
});
/** 0..1 sunlight left after the clouds, at a world x, z. The sun light in the scene already includes it. */
export const cloudShadow = Fn(([xz]: N[]) => {
  const p = (xz as N).sub(G.cloudShadowAt.xy).mul(G.cloudShadowAt.z), edge = p.abs().x.max(p.abs().y).mul(2).smoothstep(0.8, 1).oneMinus();
  return mix(float(1), G.cloudShadowTex.sample(vec2(p.x.add(0.5), p.y.add(0.5))).level(0).r, edge.mul(G.cloudShadowAt.w));
});

/** 1 while light edges are switched on (graphics setting). */
export const RIM = uniform(1);
/** Fresnel rim light: sun or moon catching the edge of a surface, strongest against the light and at night. Add it to a material's emissiveNode.
 *  n: normal in the world, wpos: position in the world. An edge of light on the form itself, never an outline: it needs the light to come from behind or the side. */
export const rimLight = Fn(([n, wpos]: N[]) => {
  const V = normalize(cameraPosition.sub(wpos)), edge = (n as N).dot(V).clamp(0, 1).oneMinus().pow(3.2), against = V.dot(G.sunDir).negate().mul(0.5).add(0.5), side = (n as N).dot(G.sunDir).mul(0.6).add(0.55).clamp(0, 1);
  const beam = vec3(G.sunColor as N).mul(against.mul(against).mul(0.3).add(0.05)).mul(side).mul(mix(float(1), float(2.6), G.night)), sky = (skyIrradiance as N)(n).mul(0.22);
  return beam.add(sky).mul(edge).mul(RIM);
});

/** Soft light from the camera's side after sunset, as if the boat's lamps filled the scene: it shows the colours of what matters (rider, boat, things to hit or collect)
 *  and leaves water and land dark. No light source, so it costs next to nothing. Add it to a material's emissiveNode. */
export const nightFill = Fn(([col, n, wpos]: N[]) => (col as N).mul(vec3(1, 0.93, 0.82)).mul(normalize(cameraPosition.sub(wpos)).dot(n).abs().mul(0.75).add(0.25)).mul((G.night as N).smoothstep(0, 0.45)).mul(0.1));

/** Light that shines through thin cloth, sails, leaves or skin when the sun stands behind them. thin 0..1. Multiply by the surface colour and add it to emissiveNode. */
export const throughLight = Fn(([n, wpos, thin]: N[]) => {
  const V = normalize(cameraPosition.sub(wpos)), behind = V.dot(G.sunDir).negate().clamp(0, 1).pow(2.5), facing = (n as N).dot(G.sunDir).negate().mul(0.5).add(0.5);
  return vec3(G.sunColor as N).mul(behind.mul(0.34).add(0.03)).mul(facing).mul(thin);
});

/** Aerial perspective. Every lit surface goes through this once (scene.fogNode does it for standard materials). */
export const aerial = Fn(([col, wpos]: N[]) => {
  const v = (wpos as N).sub(cameraPosition), dist = length(v), dir = normalize(v);
  const dy: N = v.y.div(G.fogHeight), sdy: N = dy.abs().max(1e-3).mul(dy.lessThan(0).select(-1, 1)); // fog thins out with height
  const layer = float(1).sub(exp(sdy.negate().clamp(-20, 20))).div(sdy).mul(exp(cameraPosition.y.max(0).div(G.fogHeight).negate()));
  const f = vec3(1).sub(exp(vec3(G.airScatter).add(G.fogDensity.mul(layer)).mul(dist).negate()));
  return mix(col, airLight(dir, dist), f);
});
/** The colour of the air that far away, which is also about the colour of the sea near the horizon. */
const airLight = (dir: N, dist: N): N => (skyRadiance as N)(normalize(vec3(dir.x, dir.y.mul(0.6).max(0.035), dir.z)), float(0.1)).mul(G.fogTint).mul(mix(float(1), G.farHaze, dist.smoothstep(500, 3200)));
/** For what a rider can hit: pushes a finished, fogged colour away from the colour of the air behind it, so that it is dark against a bright haze and light against a dark one.
 * Nothing close by changes; from 15 to 45 m it grows with G.veil. Use as outputNode. Checked by tools/hazard-contrast.ts. */
export const standOut = Fn(([col, wpos, amount]: N[]) => {
  const v = (wpos as N).sub(cameraPosition), dist = length(v) as N, air = airLight(normalize(v), dist).toVar() as N, off = col.sub(air).toVar() as N, far = length(off).div(length(air).max(1e-3)).mul(3) as N;
  return col.add(off.mul(dist.smoothstep(15, 45).mul(G.veil).mul(amount)).div(far.mul(far).add(1))).max(0); // what differs clearly by itself is left as it is
});

/** rest: the computer is hot, what nobody sees is drawn less often. Set by Frame.rest(). */
/** Screens finer than anyone can see get fewer finished pixels, see density() in engine.ts. keep: how much larger the inner picture's share has to be so that it stays as sharp as before. */
export const DENSE = { keep: 1 };
/** For light that is only added to the picture. Its own motion would be added too, and whatever stands behind it would crumble. */
export const adds = <M extends THREE.NodeMaterial>(m: M): M => { (m as any).mrtNode = mrt({ velocity: vec4(0) }); return m; };
export const HEAT = { rest: false, /** Automatic has lighter steps left. */ easing: false, /** Milliseconds from handing over the latest finished picture to its end, 0 = unknown. */ wait: 0, /** Milliseconds the chip worked on it. */ busy: 0 };
