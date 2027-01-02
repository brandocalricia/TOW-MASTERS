// Skin, cloth, eyes and hair shading. One material per draw, all lit by the scene's own sun and sky.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, dFdx, dFdy, dot, float, max, mix, normalMap, normalWorld, normalize, positionView, positionWorld, pow, saturate, smoothstep, texture, uniform, uv, vec2, vec3, cameraViewMatrix, cross, normalView, tangentView, tangentWorld } from 'three/tsl';
import { G, nightFill, rimLight, throughLight } from '../shared.ts';
import type { Atlas } from './atlas.ts';
import { noise } from './garments.ts';
import { strandTile } from './hair.ts';
type N = any;

/** Tiling detail: rg = skin pore slope, b = woven cloth, a = droplets. Built once. */
let detail: THREE.DataTexture | null = null;
export function detailTexture(): THREE.DataTexture {
  if (detail) return detail; const S = 256, h = new Float32Array(S * S), px = new Uint8Array(S * S * 4), dr = new Float32Array(S * S), wrap = (v: number) => ((v % S) + S) % S;
  const pts: [number, number, number][] = []; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 900; i++) pts.push([rnd() * S, rnd() * S, 2 + rnd() * 3]);
  for (const [x, y, r] of pts) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j) / r, q = wrap(Math.floor(y) + j) * S + wrap(Math.floor(x) + i); h[q] -= Math.exp(-d * d * 2) * 0.8; }
  for (let i = 0; i < 260; i++) { const x = rnd() * S, y = rnd() * S, r = 1.5 + rnd() ** 3 * 6; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const d = Math.hypot(a, b) / r; if (d < 1) { const q = wrap(Math.floor(y) + b) * S + wrap(Math.floor(x) + a); dr[q] = Math.max(dr[q], Math.sqrt(1 - d * d)); } } }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = y * S + x; h[q] += noise((x / S) * 32, (y / S) * 32, 1) * 0.3; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = y * S + x, dx = h[y * S + wrap(x - 1)] - h[y * S + wrap(x + 1)], dy = h[wrap(y - 1) * S + x] - h[wrap(y + 1) * S + x], u = (x / S) * 32, v = (y / S) * 32, w = (Math.floor(u) + Math.floor(v)) & 1 ? Math.sin((u % 1) * Math.PI) : Math.sin((v % 1) * Math.PI); px[q * 4] = 128 + dx * 70; px[q * 4 + 1] = 128 + dy * 70; px[q * 4 + 2] = w * 255; px[q * 4 + 3] = dr[q] * 255; }
  detail = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.generateMipmaps = true; detail.minFilter = THREE.LinearMipmapLinearFilter; detail.magFilter = THREE.LinearFilter; detail.anisotropy = 4; detail.needsUpdate = true; return detail;
}
export interface RiderUniforms { wet: N; sss: N; plain: N }
export const makeUniforms = (): RiderUniforms => ({ wet: uniform(0.35), sss: uniform(1), plain: uniform(0) });

export function bodyMaterial(a: Atlas, u: RiderUniforms): THREE.MeshPhysicalNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial(), T: N = texture, orm: N = T(a.orm), col: N = T(a.col), det = detailTexture(), dA: N = T(det, (uv() as N).mul(46)), dB: N = T(det, (uv() as N).mul(23));
  const skin: N = smoothstep(0.5, 0.9, orm.r), weave: N = smoothstep(0.1, 0.2, orm.r).mul(float(1).sub(skin)), eye: N = float(1).sub(smoothstep(0.06, 0.12, orm.g)), wet: N = u.wet.mul(float(1).sub(eye));
  const nt: N = T(a.nrm).xyz.mul(2).sub(1), pore: N = dA.rg.mul(2).sub(1).mul(skin.mul(0.26)), cl: N = dA.b.sub(0.5).mul(weave.mul(0.28)), drop: N = dB.a;
  const dropN: N = vec2(dFdx(drop), dFdy(drop)).mul(wet.mul(skin).mul(-0.0)); // slopes come from the texture itself below
  const e = 1 / 256, dx: N = T(det, (uv() as N).mul(23).add(vec2(e, 0))).a.sub(drop), dy: N = T(det, (uv() as N).mul(23).add(vec2(0, e))).a.sub(drop), dn: N = vec2(dx, dy).mul(-0.55).mul(wet).mul(skin.mul(0.8).add(0.2)).mul(float(1).sub(u.plain));
  const xy: N = nt.xy.add(pore.mul(float(1).sub(u.plain))).add(vec2(cl, cl)).add(dn).add(dropN);
  m.normalNode = (normalMap as N)(normalize(vec3(xy, nt.z)).mul(0.5).add(0.5));
  const rough: N = mix(orm.g, mix(orm.g.mul(0.62), 0.12, smoothstep(0.1, 0.5, drop).mul(skin)), wet);
  m.roughnessNode = mix(max(rough, 0.05), float(0.7), eye); m.metalnessNode = orm.b;
  const albedo: N = col.rgb.mul(mix(float(1), mix(float(0.62), float(0.93), skin), wet)); // Openness baked from the real shape: creases go dark and red on skin, neutral on cloth.
  const ao: N = (attribute as N)('ao', 'float').toVarying(), shut: N = float(1).sub(smoothstep(0.03, 0.62, ao)).mul(float(1).sub(eye)), crease: N = mix(vec3(float(1).sub(shut.mul(0.4))), vec3(float(1).sub(shut.mul(0.28)), float(1).sub(shut.mul(0.5)), float(1).sub(shut.mul(0.54))), skin); m.colorNode = albedo.mul(crease); m.aoNode = mix(float(1), smoothstep(0.0, 0.75, ao), float(1).sub(eye).mul(0.85));
  m.specularIntensityNode = mix(float(0.9), float(0.6), skin).mul(float(1).sub(eye)); m.clearcoatNode = eye.mul(0.65); m.clearcoatRoughnessNode = float(0.03);
  // Light that enters skin and comes out nearby: a wide, red-shifted terminator, plus glow through thin parts against the sun.
  m.emissiveNode = Fn(() => {
    const L: N = normalize(G.sunDir), n: N = normalWorld, V: N = normalize((cameraPosition as N).sub(positionWorld)), nl: N = dot(n, L);
    const w = vec3(0.5, 0.2, 0.11), wrapd: N = saturate(vec3(nl).add(w).div(w.add(1))), hard: N = saturate(nl), sc: N = max(wrapd.mul(wrapd).mul(vec3(1.0, 0.92, 0.9)).sub(vec3(hard)), 0).mul(0.72);
    const back: N = pow(saturate(dot(V, L.negate())), 5).mul(pow(float(1).sub(abs(dot(n, V))), 2)).mul(vec3(0.5, 0.11, 0.05));
    const edge: N = (rimLight as N)(n, positionWorld), thin: N = pow(float(1).sub(abs(dot(n, V))), 1.5).mul(skin).mul(u.sss);
    return edge.add((nightFill as N)(albedo.mul(crease), n, positionWorld)).add(albedo.mul(vec3(0.6, 0.17, 0.09)).mul((throughLight as N)(n, positionWorld, thin))).add(albedo.mul(crease).mul(sc.add(back)).mul(G.sunColor as N).mul(skin).mul(u.sss).mul(1 / Math.PI).add(vec3(pow(saturate(dot(n, normalize(L.add(V)))), 420)).mul(eye).mul(G.sunColor as N).mul(0.7)).add(vec3(0.75, 0.85, 1).mul(pow(saturate(dot(n, normalize(V.add(vec3(0, 0.62, 0))))), 260)).mul(eye).mul(0.55))); // a window of light in each eye
  })();
  return m;
}
/** Vertex-coloured hard parts: helmets, glasses, fins. attribute `mr` = metalness, roughness, clearcoat, glow. */
export function gearMaterial(u: RiderUniforms): THREE.MeshPhysicalNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }), c: N = attribute('color', 'vec3'), mr: N = attribute('mr', 'vec4'), n: N = texture(detailTexture(), (positionView as N).xy.mul(3)).b; void n;
  m.colorNode = c; m.metalnessNode = mr.x; m.roughnessNode = mix(mr.y, mr.y.mul(0.6), u.wet); m.clearcoatNode = mr.z; m.clearcoatRoughnessNode = float(0.06); m.emissiveNode = c.mul(mr.w).add((rimLight as N)(normalWorld, positionWorld)).add((nightFill as N)(c, normalWorld, positionWorld)); return m;
}
/** Hair: sculpted strands (kind 1), stubble shells (kind 2) and picture cards for lashes and flyaways (kind 0), one draw. Soft band of light across the strands. */
export function hairMaterial(tex: THREE.Texture, u: RiderUniforms, hash: boolean): THREE.MeshPhysicalNodeMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }), c: N = attribute('color', 'vec4'), hk: N = attribute('hk', 'vec2'), card: N = texture(tex), t: N = texture(strandTile()), solid: N = smoothstep(0.4, 0.6, hk.x), fur: N = smoothstep(1.4, 1.6, hk.x), cutBy: N = saturate(hk.y);
  const streak: N = mix(card.r, mix(t.r, t.a.mul(0.5).add(0.38), fur), solid), base: N = c.rgb.mul(mix(float(0.4), float(1.16), streak)).mul(mix(float(1), float(0.62), u.wet));
  m.colorNode = base; m.opacityNode = mix(card.a.mul(1.25).min(1), mix(t.b.sub(cutBy).mul(4).add(0.52), t.a.sub(cutBy).mul(5).add(0.5), fur).clamp(0, 1), solid); m.alphaTest = 0.45; m.alphaToCoverage = !hash;
  if (!hash) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; } /* colour as ever, but what is behind stays solid: otherwise the page behind the picture shines through beards */
  const T: N = normalize(tangentView), nv: N = normalize(normalView), B: N = normalize(cross(nv, T).add(vec3(1e-4, 0, 0))) /* hair that stands straight out has no side: without this it was black */, slope: N = t.g.mul(2).sub(1).mul(solid).mul(float(1).sub(fur)).mul(0.9); m.normalNode = normalize(nv.add(B.mul(slope)));
  m.roughnessNode = mix(float(0.58), float(0.36), u.wet); m.metalness = 0; m.specularIntensityNode = float(0.35).mul(c.a).mul(float(1).sub(fur.mul(0.75))); /* stubble has no surface that could mirror the sky: with it a moustache was grey over a brown beard */
  m.emissiveNode = Fn(() => {
    const p: N = positionWorld, Tn: N = normalize(tangentWorld), L: N = normalize(G.sunDir), V: N = normalize((cameraPosition as N).sub(p)), H: N = normalize(L.add(V)), n: N = normalWorld, lift: N = normalize(L.add(vec3(0, 0.5, 0)));
    const lobe = (shift: N, e: number) => { const T2: N = normalize(Tn.add(n.mul(shift))), th: N = dot(T2, H); return pow(max(float(1).sub(th.mul(th)), 0).sqrt(), e); };
    const j: N = streak.sub(0.5).mul(0.3), nl: N = saturate(dot(n, lift).mul(0.7).add(0.25)), s1: N = lobe(j.sub(0.12), 70).mul(0.13), s2: N = lobe(j.add(0.14), 20).mul(0.36), trans: N = pow(saturate(dot(V, L.negate())), 4).mul(0.6);
    return (G.sunColor as N).mul(vec3(s1).mul(base.add(0.25)).add(base.mul(s2)).mul(nl).add(base.mul(trans).mul(0.5))).mul(c.a).mul(0.5).add((nightFill as N)(base, n, p));
  })();
  return m;
}
void cameraViewMatrix; void dFdx;
