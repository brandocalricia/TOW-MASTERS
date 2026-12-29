// Ruins of the Sunken City and the rock arches of Redrock: models from tools/blender/props/ruins.py and arches.py, cut stone from ashlar.py.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cross, dFdx, dFdy, dot, faceDirection, float, int, max, mix, normalGeometry, normalize, positionGeometry, positionPrevious, positionView, positionWorld, smoothstep, texture, transformNormalToView, uv, varying, vec2, vec3 } from 'three/tsl';
import { G } from './shared.ts';
import { layerBank, loadPack } from './propbank.ts';
import { placed, turnN } from './landStructures.ts';
type N = any; const at = attribute as N, vary = varying as N;
const ARCHES = ['arch0', 'arch1'];
export const RUINS = ['keep0', 'keep1', 'keep2', 'wall0', 'wall1', 'wall2', 'aque0', 'aque1', 'col0', 'col1', 'dome'];
/** Beyond this many metres the light build is drawn. */
export const RUIN_NEAR: Record<string, number> = { keep0: 110, keep1: 110, keep2: 110, wall0: 95, wall1: 95, wall2: 95, aque0: 95, aque1: 95, col0: 60, col1: 60, dome: 120, arch0: 420, arch1: 420 };
/** The finished pieces by name: [near, far]. */
export async function ruinGeometry(name: string): Promise<[THREE.BufferGeometry, THREE.BufferGeometry]> { const t = new URLSearchParams(location.search).get('try') === '1', p = await loadPack(t ? 'try_ruins.bin' : ARCHES.includes(name) ? 'arches.bin' : 'ruins.bin'), m = p.get(name), f = p.get(name + '_far'); if (!m || !f) throw new Error('no ruin ' + name); return [m.lods[0], f.lods[0]]; }
const picture = async (f: string, srgb: boolean) => {
  const bmp = await createImageBitmap(await (await fetch(`models/props/tex/${f}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'none' });
  const t = new THREE.Texture(bmp as any); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
};
let pics: Promise<[THREE.Texture, THREE.Texture]> | null = null;
export const masonryPicture = () => (pics ??= Promise.all([picture('ashlar_c', true), picture('ashlar_n', false)]));
/** Cut stone, laid or loose. macro = the land's big cloud picture (terrain.ts), for stains and moss that run over many stones. Vertex bytes as in kitShips.ts: roughness above 0.5 marks the masonry picture (uv in metres, 6 to a tile), below it a tiling layer of the bank. */
export function ruinMaterial(tex: [THREE.Texture, THREE.Texture], macro: THREE.Texture | null): THREE.MeshStandardNodeMaterial {
  const bk = layerBank(), m = new THREE.MeshStandardNodeMaterial(), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4');
  placed(m, (size) => Fn(() => { const p: N = turnN((positionGeometry as N).mul(iB.xyz).mul(size), iA.w).add(iA.xyz).toVar(); (positionPrevious as N).assign(p); return p; })());
  const tint: N = vary(at('tint', 'vec4')), ma: N = at('matl', 'vec4'), li: N = int((vary(ma.x.mul(255)) as N).setInterpolation('flat').add(0.5)), e: N = vary(ma.zw), seed: N = vary(iB.w), q: N = uv(), on: N = smoothstep(0.48, 0.52, e.y), laid: N = q.div(vec2(6, -6)), tile: N = q.mul(bk.scale.element(li));
  const c: N = mix((texture(bk.col, tile) as N).depth(li).rgb, (texture as N)(tex[0], laid).rgb, on), n: N = mix((texture(bk.nor, tile) as N).depth(li).xyz, (texture as N)(tex[1], laid).xyz, on).toVar(), P: N = positionWorld, L: N = vary((positionGeometry as N).mul(iB.xyz));
  const cloud: N = macro ? (texture as N)(macro, vec2(L.x.add(L.z).mul(0.019).add(seed), L.y.mul(0.016))).toVar() : vec3(0.5).toVar(), wn: N = normalize(vary(turnN((normalGeometry as N).div(iB.xyz), iA.w))), hollow: N = tint.a.oneMinus();
  const g: N = c.g, damp: N = smoothstep(2.6, 0.2, P.y.add(cloud.x.mul(2)).add(g)), wet: N = smoothstep(1.15, 0.25, P.y.add(cloud.x.mul(0.8))).max((G.wet as N).mul(0.6));
  let a: N = c.mul(2).mul(tint.rgb.mul(tint.rgb)); a = mix(a, a.mul(1.35).add(0.015), e.x.mul(g.mul(1.5)).clamp(0, 1)); a = a.mul(cloud.y.mul(0.55).add(0.68)); // rubbed edges are paler, whole patches of wall darker
  const moss: N = smoothstep(0.35, 0.95, wn.y.mul(0.8).add(g.oneMinus().mul(0.55)).add(cloud.x.mul(0.7)).add(hollow.mul(0.35)).sub(0.25)).max(damp.mul(smoothstep(0.75, 0.35, g)).mul(0.9)).mul(0.88);
  a = mix(a, mix(vec3(0.035, 0.05, 0.012), vec3(0.11, 0.15, 0.035), g.mul(1.2).clamp(0, 1)), moss); a = mix(a, vec3(0.03, 0.036, 0.02), smoothstep(1.0, 0.35, P.y.add(g.mul(0.4))).mul(0.65)); // moss on ledges and in joints, a dark band where the water stands
  m.colorNode = a.mul(tint.a.mul(0.5).add(0.5)).mul(mix(float(1), float(0.62), wet)); m.roughnessNode = mix(float(0.92).sub(moss.mul(0.05)), float(0.24), wet.mul(0.8)); m.aoNode = tint.a.mul(tint.a); m.metalnessNode = float(0);
  const pv: N = positionView, a0: N = dFdx(pv), a1: N = dFdy(pv), nv: N = transformNormalToView(wn), k1: N = cross(a1, nv), k2: N = cross(nv, a0), T: N = k1.mul(dFdx(q.x)).add(k2.mul(dFdy(q.x))), B: N = k1.mul(dFdx(q.y)).add(k2.mul(dFdy(q.y)));
  const s: N = n.xy.mul(2).sub(1).mul(mix(float(1), float(1.15), on)), l: N = max(dot(T, T), dot(B, B)).max(1e-20).inverseSqrt(); m.normalNode = normalize(nv.add(T.mul(s.x).add(B.mul(s.y)).mul(l).mul(faceDirection))) as N; m.side = THREE.FrontSide; return m;
}
