// How the scenery kit is shaded: eighteen real surfaces in one texture array, laid on per vertex (see SURF in landKit.ts), tinted by the paint of each part.
// Edges wear where two sides meet, dirt gathers in corners and at the foot, algae grows at the waterline. One material, two pictures.
import * as THREE from 'three/webgpu';
import { attribute, cross as cross_, dFdx, dFdy, dot as dot_, float, floor, fract, int, mix, normalize as normalize_, positionView, positionWorld, smoothstep, texture, transformNormalToView, varying as varying_, vec2 as vec2_, vec3 } from 'three/tsl';
import { G } from './shared.ts'; import { SURF } from './landKit.ts';
type N = any; const at = attribute as N, S = texture as N, varying = varying_ as N, normalize = normalize_ as N, cross = cross_ as N, dot = dot_ as N, vec2 = vec2_ as N, sst = smoothstep as N;
const SIZE = 512, COUNT = Object.keys(SURF).length;
export interface KitTextures { col: THREE.DataArrayTexture; nrm: THREE.DataArrayTexture }
let made: Promise<KitTextures> | null = null;
/** Loaded once and kept: every map uses them. */
export function kitTextures(): Promise<KitTextures> {
  const one = async (file: string, srgb: boolean) => {
    const im = await createImageBitmap(await (await fetch(`textures/land/${file}.webp`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(SIZE, SIZE), g = c.getContext('2d', { willReadFrequently: true })!, px = new Uint8Array(SIZE * SIZE * 4 * COUNT);
    g.globalCompositeOperation = 'copy'; g.setTransform(1, 0, 0, -1, 0, SIZE); for (let i = 0; i < COUNT; i++) { g.drawImage(im, 0, i * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE); px.set(g.getImageData(0, 0, SIZE, SIZE).data, i * SIZE * SIZE * 4); } im.close();
    const t = new THREE.DataArrayTexture(px, SIZE, SIZE, COUNT); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };
  return (made ??= Promise.all([one('kit_c', true), one('kit_n', false)]).then(([col, nrm]) => ({ col, nrm })).catch((e) => { made = null; throw e; }));
}
/** Colour, roughness, normal and contact shade of a kit piece.
 *  paint: colour of the part; prop: roughness, metal, glow; n: normal in world space, NOT normalised (its length tells where an edge is); q: place on the piece; seed: 0..1 per copy; macro: large soft noise, or null */
export function kitLook(T: KitTextures, paint: N, prop: N, n: N, q: N, seed: N, macro: THREE.Texture | null) {
  const s: N = varying(at('surf', 'vec4')), k: N = floor(s.z), L: N = int(k), tone: N = fract(s.z).sub(0.25).mul(2), c: N = S(T.col, s.xy).depth(L).toVar(), x: N = S(T.nrm, s.xy).depth(L).toVar(), high: N = c.a.sub(0.5).mul(2), P: N = positionWorld;
  const big: N = (macro ? S(macro, vec2(q.x.add(q.z).mul(0.043).add(seed.mul(3)), q.y.mul(0.017).add(tone.mul(0.2)))) : vec3(0.4).xyzz).toVar(), len: N = n.length(), nw: N = n.div(len).toVar();
  const lit: N = prop.z.greaterThan(0.01), painted: N = k.lessThan(0.5).select(float(1), float(0)), soft: N = k.equal(9).or(k.greaterThan(14.5)).select(float(0.12), float(1)), edge: N = sst(0.95, 0.76, len), worn: N = sst(0.5, 0.82, edge.mul(0.66).add(high.oneMinus().mul(painted.mul(0.3).add(0.1))).add(big.w.mul(0.16))).mul(soft).toVar(); // cloth, snow and ice neither chip nor polish
  let col: N = paint.mul(c.rgb.mul(2)).mul(tone.mul(0.3).add(0.85)).mul(seed.mul(0.16).add(0.92)); const lum: N = dot(paint, vec3(0.3, 0.55, 0.15));
  col = mix(col, mix(col.mul(1.45).add(0.012), vec3(0.17, 0.14, 0.11).mul(lum.mul(0.7).add(0.6)), painted), worn.mul(mix(float(0.55), float(0.85), painted))); // paint comes off, everything else gets polished or chipped bright
  col = col.mul(mix(float(1), float(0.8), sst(0.1, 1, big.w).mul(soft.mul(0.6).add(0.4)))).mul(sst(0.4, 0.95, nw.y).mul(0.14).add(1)); // large stains; tops bleached by the sun
  const foot: N = sst(0.75, 0, q.y.sub(big.w.mul(0.5))), grime: N = s.w.oneMinus().mul(0.75).add(foot.mul(0.4)).clamp(0, 0.85); col = mix(col, vec3(0.045, 0.036, 0.024).add(col.mul(0.25)), grime.mul(0.62));
  const slime: N = sst(0.62, 0.12, P.y.add(big.w.mul(0.35))).mul(sst(-0.2, 0.55, big.z.add(high.mul(0.3)).add(0.2))), wet: N = sst(0.75, 0.2, P.y).max((G.wet as N).mul(0.7)); col = mix(col, vec3(0.028, 0.042, 0.014).add(col.mul(0.18)), slime.mul(0.8)).mul(mix(float(1), float(0.56), wet));
  const p: N = positionView, a: N = dFdx(p), b: N = dFdy(p), uv = s.xy, ta: N = dFdx(uv), tb: N = dFdy(uv), nv: N = normalize(transformNormalToView(nw)).toVar(), pa: N = cross(b, nv), pb: N = cross(nv, a), tu: N = pa.mul(ta.x).add(pb.mul(tb.x)), tv: N = pa.mul(ta.y).add(pb.mul(tb.y)), sc: N = dot(tu, tu).max(dot(tv, tv)).max(1e-20).inverseSqrt(), bump: N = x.xy.mul(2).sub(1).mul(sst(0.985, 0.94, len).oneMinus()); // no bumps on the bevels, the picture is squeezed there
  const normal: N = normalize(tu.mul(bump.x.mul(sc)).add(tv.mul(bump.y.mul(sc))).add(nv.mul(bump.dot(bump).oneMinus().max(0.05).sqrt())));
  return { color: lit.select(paint, col), rough: mix(prop.x.mul(0.5).add(x.z.mul(0.5)).add(worn.mul(0.1)).clamp(0.05, 1), float(0.24), wet.mul(0.65)), metal: prop.y.max(0).mul(worn.mul(painted).oneMinus()).mul(big.w.mul(0.4).oneMinus()), normal, ao: s.w.mul(0.8).add(0.2) };
}
