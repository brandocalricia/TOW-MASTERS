// Ships and big machines beside the water: models from tools/blender/props/ships.py, one shared picture (machine_sheet.py) and one material for all copies.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cross, dFdx, dFdy, dot, faceDirection, float, floor, fract, int, max, mix, normalGeometry, normalize, positionGeometry, positionPrevious, positionView, positionWorld, smoothstep, texture, transformNormalToView, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { G, rimLight } from './shared.ts';
import { layerBank, loadPack } from './propbank.ts';
import { placed, turnN } from './landStructures.ts';
type N = any; const at = attribute as N, vary = varying as N;
/** Which file holds which pieces. A piece called x may have a light version x_far for the distance. */
const PACKS: Record<string, string> = { freighter: 'ships.bin', ship2: 'ships.bin', rig: 'ships.bin', crane: 'ships_neon.bin', crate: 'ships_neon.bin', car: 'ships_neon.bin', van: 'ships_neon.bin', scaffold: 'ships_neon.bin', vending: 'ships_neon.bin', adrift: 'ships.bin', navbuoy: 'ships.bin', sail: 'ships.bin', lighthouse: 'ships.bin', bus: 'ships_sunken.bin', snowcat: 'ships_glacier.bin', station: 'ships_glacier.bin' };
/** Names the maps use for the same piece. */
const SAME: Record<string, string> = { platform: 'rig', ship: 'ship2', shipwreck: 'ship2' };
export const MACHINES = [...Object.keys(PACKS), ...Object.keys(SAME)];
/** From how many metres on the lighter builds are drawn: x_mid (no rods, rails, ladders), then x_far (the outline). Always below 340 for the first, where the view distance setting leaves reaches alone (src/data/viewdist.ts). Few steps for small things: every build is a draw call. */
export const STEPS: Record<string, number[]> = { freighter: [150, 800], ship2: [150, 800], ship: [150, 800], rig: [150, 900], platform: [150, 900], crane: [160, 900], lighthouse: [150, 900], station: [130, 600], crate: [130], adrift: [90], navbuoy: [100], sail: [130], car: [60], van: [70], vending: [60], scaffold: [90], bus: [130], snowcat: [100] };
/** The first step alone, for a build with two versions. */
export const NEAR: Record<string, number> = Object.fromEntries(Object.entries(STEPS).map(([k, v]) => [k, v[0]]));
/** The finished pieces by name, from full to outline, as many as STEPS has plus one. Load before the map's Structures and Dressing are built. */
export async function machineGeometry(name: string): Promise<THREE.BufferGeometry[]> {
  const id = SAME[name] ?? name, pack = await loadPack(new URLSearchParams(location.search).get('try') === '1' ? 'try_ships.bin' : PACKS[id]), m = [id, id + '_mid', id + '_far'].slice(0, STEPS[name].length + 1).map((n) => pack.get(n)?.lods[0]); if (m.some((g) => !g)) throw new Error('no machine ' + name); return m as THREE.BufferGeometry[];
}
type Pics = [THREE.Texture, THREE.Texture, THREE.Texture]; let sheet: Promise<Pics> | null = null;
const picture = async (f: string, srgb: boolean) => {
  const bmp = await createImageBitmap(await (await fetch(`models/props/tex/${f}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'none' });
  const t = new THREE.Texture(bmp as any); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
};
export const machineSheet = () => (sheet ??= Promise.all([picture('machine_c', true), picture('machine_n', false), picture('marks', false)]));
/** Colours for parts painted pure white with the "own colour" mark: each copy takes one from its seed. */
const HUES: [number, number, number][] = [[0.5, 0.09, 0.04], [0.06, 0.24, 0.34], [0.58, 0.36, 0.05], [0.09, 0.26, 0.13], [0.55, 0.53, 0.48], [0.03, 0.035, 0.045], [0.6, 0.2, 0.04]];
/** mesh.userData.calm: how much of the roll and the swell a floating thing follows, set from CALM. A long hull lies across several waves and barely moves. */
const calm = uniform(1).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.calm ?? 1; }) as N;
export const CALM: Record<string, number> = { freighter: 0.3, ship2: 0.2 };
/**
 * sway: roll and lift of anything afloat, from the owner of the waves (point turned and scaled -> point). storm: lamps burn by day too.
 * Vertex bytes: tint = colour and baked shade; matl = layer, lamp (below 0.98) or own colour (1), edge wear, roughness (above 0.5: the shared sheet, below: a tiling surface).
 */
export function machineMaterial(tex: Pics, o: { roll?: (p: N) => N; lift?: () => N; storm?: boolean } = {}): THREE.MeshStandardNodeMaterial {
  const bk = layerBank(), m = new THREE.MeshStandardNodeMaterial(), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4');
  placed(m, (size) => Fn(() => { const q0: N = (positionGeometry as N).mul(iB.xyz).mul(size), p: N = turnN(o.roll ? mix(q0, o.roll(q0), calm) : q0, iA.w).add(iA.xyz).toVar(); if (o.lift) p.y.addAssign(o.lift().mul(calm)); (positionPrevious as N).assign(p); return p; })());
  const tint: N = vary(at('tint', 'vec4')), ma: N = at('matl', 'vec4'), li: N = int((vary(ma.x.mul(255)) as N).setInterpolation('flat').add(0.5)), e: N = vary(ma.yzw), seed: N = vary(iB.w);
  const q: N = uv(), sheetUv: N = vec2(q.x.div(64), float(1).sub(q.y.div(64))), tile: N = q.mul(bk.scale.element(li)), sheetPart: N = smoothstep(0.48, 0.52, e.z), sign: N = q.x.greaterThan(64).and(e.x.greaterThan(0.985)).select(float(1), float(0)), on: N = sheetPart.mul(float(1).sub(sign)); // sign: a flat field for lettering, its place in marks.webp written 64 to the right
  const cs: N = (texture as N)(tex[0], sheetUv).rgb, ns: N = (texture as N)(tex[1], sheetUv).xyz, ct: N = (texture(bk.col, tile) as N).depth(li).rgb, nt: N = (texture(bk.nor, tile) as N).depth(li).xyz;
  const c: N = mix(ct, cs, on), n: N = mix(nt, ns, on), rough: N = mix(e.z.mul(4.17), e.z.sub(0.52).mul(4.17), sheetPart);
  const own: N = smoothstep(0.985, 0.995, e.x), lampOn: N = e.x.mul(float(1).sub(own)); let hue: N = vec3(...HUES[0]); HUES.forEach((k, i) => { if (i) hue = fract(seed.mul(3.7)).greaterThan(i / HUES.length).select(vec3(...k), hue); });
  const base: N = mix(tint.rgb.mul(tint.rgb), hue.mul(tint.g.mul(tint.g)), own), sat: N = max(c.r, max(c.g, c.b)).sub(c.r.min(c.g).min(c.b)), chip: N = smoothstep(0.05, 0.16, sat).mul(max(on, bk.chips.element(li)));
  // the firm painted on a container: the wall's own place in the shared sheet (cell 'box' of shipkit.py) finds the field in marks.webp, the copy's seed picks one of 16, four of them blank
  const bx: N = vec2(sheetUv.x.mul(2), float(1344 / 2048).sub(sheetUv.y).mul(8)), mk: N = sign.greaterThan(0.5).select(q.sub(vec2(64, 0)).div(64), bx.sub(vec2(0.28, 0.36)).div(vec2(0.44, 0.46))), firm: N = sign.greaterThan(0.5).select(floor(fract(seed.mul(23.17)).mul(4)).add(12), floor(fract(seed.mul(23.17)).mul(16))), inside: N = mk.x.greaterThan(0).and(mk.x.lessThan(1)).and(mk.y.greaterThan(0)).and(mk.y.lessThan(1)).and(own.greaterThan(0.5)).and(sheetPart.greaterThan(0.5)).and(sign.greaterThan(0.5).or(firm.lessThan(12)));
  const mark: N = (texture as N)(tex[2], vec2(firm.mod(2).add(mk.x.clamp(0, 1)).div(2), floor(firm.div(2)).add(float(1).sub(mk.y.clamp(0, 1))).div(8))).xy, light: N = dot(hue, vec3(0.3, 0.6, 0.1)).greaterThan(0.33), ink: N = inside.select(smoothstep(0.3, 0.7, mark), vec2(0)).mul(float(1).sub(chip.mul(0.55))).mul(0.92);
  const ink1: N = light.select(vec3(0.02, 0.05, 0.12), vec3(0.6, 0.58, 0.53)), ink2: N = light.select(vec3(0.5, 0.06, 0.03), vec3(0.62, 0.4, 0.05));
  const P: N = positionWorld, wet: N = smoothstep(1.3, 0.2, P.y.add(c.g.mul(0.8))).max((G.wet as N).mul(0.55));
  const macro: N = (texture(bk.col, vary(positionGeometry as N).zy.mul(0.045).add(seed)) as N).depth(int(0)).g; // big soft stains, so far parts never look freshly cut
  let a: N = mix(c.mul(2).mul(mix(mix(base, ink2, ink.y), ink1, ink.x)), c.mul(mix(vec3(0.62, 0.36, 0.24), vec3(0.86, 0.72, 0.6), on)), chip); a = mix(a, a.mul(1.5).add(0.02), e.y.mul(c.g.mul(1.6)).clamp(0, 1)); a = a.mul(macro.mul(0.6).add(0.7)).mul(tint.a.mul(0.45).add(0.55)).mul(mix(float(1), float(0.55), wet));
  m.colorNode = a.mul(lampOn.greaterThan(0.02).select(float(0.35), float(1)));
  // surface detail without stored tangents: slopes along both picture axes
  const pv: N = positionView, a0: N = dFdx(pv), a1: N = dFdy(pv), wn: N = normalize(vary(turnN((normalGeometry as N).div(iB.xyz), iA.w))), nv: N = transformNormalToView(wn), k1: N = cross(a1, nv), k2: N = cross(nv, a0), T: N = k1.mul(dFdx(q.x)).add(k2.mul(dFdy(q.x))), B: N = k1.mul(dFdx(q.y)).add(k2.mul(dFdy(q.y)));
  const s: N = n.xy.mul(2).sub(1).mul(mix(float(1), float(1.35), on)), l: N = max(dot(T, T), dot(B, B)).max(1e-20).inverseSqrt(); m.normalNode = normalize(nv.add(T.mul(s.x).add(B.mul(s.y)).mul(l).mul(faceDirection))) as N;
  m.roughnessNode = mix(n.z.mul(rough).clamp(0.07, 1), float(0.2), wet.mul(0.75)); m.metalnessNode = bk.metal.element(li).mul(float(1).sub(on)).mul(float(1).sub(chip.mul(0.8))); m.aoNode = tint.a.mul(tint.a);
  m.emissiveNode = tint.rgb.mul(tint.rgb).mul(lampOn).mul(3.4).mul((G.night as N).max(o.storm ? 0.55 : 0).mul(0.8).add(0.06)).add((rimLight as N)(wn, positionWorld).mul(tint.a).mul(0.3)); m.side = THREE.FrontSide; return m;
}
