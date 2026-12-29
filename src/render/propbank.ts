// Loads the packed prop models (tools/blender/props) and builds the one material they all share.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, dFdx, dFdy, dot, faceDirection, float, int, max, mix, normalGeometry, normalView, normalWorld, normalize, positionGeometry, positionView, positionViewDirection, positionWorld, smoothstep, texture, uniform, uniformArray, uv, varying, vec2, vec3, vec4, output, Fn } from 'three/tsl';
import { G, nightFill, rimLight, standOut, skyIrradiance } from './shared.ts';
import { areaGlow } from './areaLight.ts';

type N = any;
export const LAYER_INFO: Record<string, { size: number; metal: number }> = {
  plain: { size: 1.2, metal: 0 }, wood: { size: 1.5, metal: 0 }, bark: { size: 1.4, metal: 0 }, rock: { size: 2.4, metal: 0 }, lichen: { size: 1.8, metal: 0 }, paintrust: { size: 1.7, metal: 0.05 },
  rust: { size: 1.6, metal: 0.25 }, steel: { size: 1.4, metal: 1 }, stone: { size: 2.6, metal: 0 }, snow: { size: 2.6, metal: 0 }, sand: { size: 1.8, metal: 0 }, redrock: { size: 2.6, metal: 0 },
  barnacle: { size: 1.1, metal: 0 }, tread: { size: 0.8, metal: 0.7 }, wreck: { size: 2.4, metal: 0.15 },
};
interface LodHead { nv: number; ni: number; /** lowest corner, size of one step per axis, uv step */ lo: number[]; s: number[]; us: number }
interface Head { name: string; tri: boolean; layers: string[]; lod: LodHead[] }
export interface PropModel { name: string; tri: boolean; lods: THREE.BufferGeometry[] }

/** Texture layers live in one array so every prop shares one pipeline. Slots are filled as maps need them. */
class LayerBank {
  names: string[] = []; col!: THREE.DataArrayTexture; nor!: THREE.DataArrayTexture; readonly max = 15;
  scale = uniformArray(Array.from({ length: 15 }, () => 1), 'float') as N; metal = uniformArray(Array.from({ length: 15 }, () => 0), 'float') as N;
  /** 1: paint whose rust starts at edges, joints, runs and pools; 2: rust all over. In both the tint must not colour the rust */
  chips = uniformArray(Array.from({ length: 15 }, () => 0), 'float') as N;
  constructor() {
    const mk = (s: number, srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(s * s * 4 * this.max), s, s, this.max); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
    this.col = mk(1024, true); this.nor = mk(512, false);
  }
  async need(list: string[]) {
    const add = list.filter((l) => !this.names.includes(l)); this.names.push(...add); // two packs may load at once, so names are claimed first
    await Promise.all(add.map(async (l) => {
      const k = this.names.indexOf(l); this.scale.array[k] = 1 / LAYER_INFO[l].size; this.metal.array[k] = LAYER_INFO[l].metal; this.chips.array[k] = l === 'paintrust' ? 1 : l === 'wreck' ? 2 : 0;
      for (const [t, s, e] of [[this.col, 1024, '_c'], [this.nor, 512, '_n']] as const) (t.image.data as Uint8Array).set(await pixels(`models/props/tex/${l}${e}.webp`, s), k * s * s * 4);
    }));
    if (add.length) { this.col.needsUpdate = true; this.nor.needsUpdate = true; }
  }
}
async function pixels(url: string, s: number): Promise<Uint8ClampedArray> {
  const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(s, s), g = c.getContext('2d', { willReadFrequently: true })!; g.translate(0, s); g.scale(1, -1); g.drawImage(bmp, 0, 0, s, s); bmp.close(); return g.getImageData(0, 0, s, s).data;
}
let bank: LayerBank | null = null;
export const layerBank = () => (bank ??= new LayerBank());

const cache = new Map<string, Promise<Map<string, PropModel>>>();
export function loadPack(file: string): Promise<Map<string, PropModel>> {
  let p = cache.get(file); if (!p) { p = read(file); cache.set(file, p); p.catch(() => cache.delete(file)); /* so that Try again really tries */ } return p;
}
const LAYERS = ['plain', 'wood', 'bark', 'rock', 'lichen', 'paintrust', 'rust', 'steel', 'stone', 'snow', 'sand', 'redrock', 'barnacle', 'tread', 'wreck'];
/** Reads packs as tools/pack-props.ts leaves them: rounded values, stored as differences in byte planes, gzipped. */
async function read(file: string): Promise<Map<string, PropModel>> {
  const out = new Map<string, PropModel>(), res = await fetch(`models/props/${file}`); if (!res.ok) return out;
  const buf = await res.arrayBuffer(), dv = new DataView(buf), kind = dv.getUint32(0, true); if (kind !== 0x32504d54) { if (kind === 0x31504d54) console.error(`${file}: run node tools/pack-props.ts first`); return out; }
  const hl = dv.getUint32(4, true), heads = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))) as Head[], bk = layerBank();
  const [b] = await Promise.all([new Response(new Blob([new Uint8Array(buf, 8 + hl)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then((x) => new Uint8Array(x)), bk.need(['plain', ...new Set(heads.flatMap((h) => h.layers).filter((l) => l !== 'plain'))])]);
  const slot = LAYERS.map((l) => Math.max(0, bk.names.indexOf(l))); let at = 0;
  /** differences of whole numbers, low bytes first and then high bytes */
  const wide = (n: number, to: Float32Array, k: number, w: number, lo: number, step: number) => { let p = 0; for (let i = 0, h = at + n; i < n; i++) { const z = b[at + i] | (b[h + i] << 8); p = (p + ((z >> 1) ^ -(z & 1))) & 65535; to[i * w + k] = lo + p * step; } at += n * 2; };
  const thin = (n: number, to: Uint8Array, k: number, w: number, mul: number) => { let p = 0; for (let i = 0; i < n; i++) { p = (p + b[at + i]) & 255; to[i * w + k] = Math.min(255, p * mul); } at += n; };
  for (const h of heads) {
    const lods = h.lod.map((l) => {
      const n = l.nv, g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uvs = new Float32Array(n * 2), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), oct = new Uint8Array(n * 2);
      for (let k = 0; k < 3; k++) wide(n, pos, k, 3, l.lo[k], l.s[k]); thin(n, oct, 0, 2, 1); thin(n, oct, 1, 2, 1);
      for (let i = 0; i < n; i++) { let x = (oct[i * 2] - 64) / 60, z = (oct[i * 2 + 1] - 64) / 60; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = x; x = (1 - Math.abs(z)) * (t < 0 ? -1 : 1); z = (1 - Math.abs(t)) * (z < 0 ? -1 : 1); } const q = 1 / Math.hypot(x, y, z); nor[i * 3] = x * q; nor[i * 3 + 1] = y * q; nor[i * 3 + 2] = z * q; }
      if (!h.tri) { wide(n, uvs, 0, 2, 0, l.us); wide(n, uvs, 1, 2, 0, l.us); }
      for (let k = 0; k < 3; k++) thin(n, col, k, 4, 5); thin(n, col, 3, 4, 7); thin(n, mat, 0, 4, 1); for (let k = 1; k < 4; k++) thin(n, mat, k, 4, 8); for (let i = 0; i < n; i++) mat[i * 4] = slot[mat[i * 4]];
      const I = n > 65535 ? new Uint32Array(l.ni) : new Uint16Array(l.ni); for (let i = 0, top = 0; i < l.ni; i++) { const v = b[at + i] | (b[at + l.ni + i] << 8) | (b[at + l.ni * 2 + i] << 16); I[i] = top - v; if (!v) top++; } at += l.ni * 3;
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('tint', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('matl', new THREE.BufferAttribute(mat, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
    });
    out.set(h.name, { name: h.name, tri: h.tri, lods });
  }
  return out;
}

/** Bends the shading normal by a tangent-space slope (uv) or an object-space offset (triplanar), without stored tangents. */
const bendNormal = (grad: N[], coords: N[]): N => {
  const p = positionView as N, q0 = dFdx(p) as N, q1 = dFdy(p) as N, nv = normalView as N, a = cross(q1, nv) as N, b = cross(nv, q0) as N;
  const V = coords.map((c) => a.mul(dFdx(c)).add(b.mul(dFdy(c)))); let l: N = dot(V[0], V[0]); for (let i = 1; i < V.length; i++) l = max(l, dot(V[i], V[i]));
  let o: N = vec3(0); V.forEach((v, i) => { o = o.add(v.mul(grad[i])); });
  return normalize(nv.add(o.mul(l.max(1e-20).inverseSqrt()).mul(faceDirection)));
};

export interface PropMaterialOptions { /** things one can hit are among them: see standU */ stand?: boolean; tri?: boolean; /** blue parts of snow-layer models scatter light like glacier ice */ ice?: boolean; /** for things that leave the water: no wet band at local height 0 */ noWaterline?: boolean; /** lit by the hidden area's own lamp (areaLight) */ glow?: boolean }
/** Colour of the rim light on each object: hazards warm, ramps and rails cool. Set mesh.userData.rim (Color). */
const rimColor = uniform(new THREE.Color(0, 0, 0)).onObjectUpdate(({ object }: any, self: any) => { self.value.copy(object.userData.rim ?? BLACK); }) as N;
/** mesh.userData.lit scales the lamps of one object (hidden areas wake up this way). */
const litU = uniform(1).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.lit ?? 1; }) as N;
/** mesh.userData.fill: how much of the soft night light an object takes (1 = like the rider). mesh.userData.guide = [r, g, b, half]: a line of light after dark, on the top of a rail (half = -1) or along both edges of a deck that is 2 x half wide. */
const fillU = uniform(0).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.fill ?? 0; }) as N;
const guideU = uniform(new THREE.Vector4()).onObjectUpdate(({ object }: any, self: any) => { const g = object.userData.guide; if (g) self.value.fromArray(g); else self.value.set(0, 0, 0, 0); }) as N;
/** mesh.userData.stand: how strongly standOut() sets an object apart from the haze behind it (hazards). */
const standU = uniform(0).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.stand ?? 0; }) as N;
const BLACK = new THREE.Color(0, 0, 0), WHITE = new THREE.Color(1, 1, 1);
/** mesh.userData.tint multiplies the colours of one object, for hazards that would melt into their map (tools/hazard-contrast.ts). */
const tintU = uniform(new THREE.Color(1, 1, 1)).onObjectUpdate(({ object }: any, self: any) => { self.value.copy(object.userData.tint ?? WHITE); }) as N;
export const lampBoost = uniform(1);
/** Hook for water caustics on hulls and undersides: set by the integrator to `caustics` from water.ts. */
export const causticHook: { fn: ((p: N) => N) | null } = { fn: null };


export function makePropMaterial(o: PropMaterialOptions = {}): THREE.MeshStandardNodeMaterial {
  const bk = layerBank(), m = new THREE.MeshStandardNodeMaterial();
  const tint = varying(attribute('tint', 'vec4') as N, 'vPropTint') as N, ma = attribute('matl', 'vec4') as N;
  const lay = (varying(ma.x.mul(255), 'vPropLayer') as N).setInterpolation('flat'), li = int(lay.add(0.5)), e = varying(ma.yzw, 'vPropMat') as N;
  const lp = varying(positionGeometry, 'vPropPos') as N, ln = normalize(varying(normalGeometry, 'vPropNor') as N) as N, sc = bk.scale.element(li);
  let c: N, n: N, coords: N[], grad: N[];
  if (o.tri) {
    const w0 = ln.abs().pow(vec3(5)), w = w0.div(w0.x.add(w0.y).add(w0.z)), q = lp.mul(sc);
    const S = (t: THREE.Texture, u: N) => (texture(t, u) as N).depth(li);
    const cx = S(bk.col, q.zy), cy = S(bk.col, q.xz), cz = S(bk.col, q.xy), nx = S(bk.nor, q.zy), ny = S(bk.nor, q.xz), nz = S(bk.nor, q.xy);
    c = cx.rgb.mul(w.x).add(cy.rgb.mul(w.y)).add(cz.rgb.mul(w.z)); const r = nx.z.mul(w.x).add(ny.z.mul(w.y)).add(nz.z.mul(w.z));
    const ax = nx.xy.mul(2).sub(1).mul(w.x), ay = ny.xy.mul(2).sub(1).mul(w.y), az = nz.xy.mul(2).sub(1).mul(w.z);
    grad = [ay.x.add(az.x), ax.y.add(az.y), ax.x.add(ay.y)]; coords = [lp.x, lp.y, lp.z]; n = vec3(0, 0, r);
  } else {
    const u = (uv() as N).mul(sc); c = (texture(bk.col, u) as N).depth(li).rgb; n = (texture(bk.nor, u) as N).depth(li).xyz; const s = n.xy.mul(2).sub(1); grad = [s.x, s.y]; coords = [u.x, u.y];
  }
  const base = tint.rgb.mul(tint.rgb), hi = max(c.r, max(c.g, c.b)), sat = hi.sub(c.r.min(c.g).min(c.b)), wear = e.y, wetLine = float(1).sub(smoothstep(0.02, 0.2, lp.y.add(c.r.sub(0.4).mul(0.25)))), wet = o.noWaterline ? float(0.35) : max(wetLine, (G.wet as N).mul(0.85));
  // rust on paint: the picture only gives the grain; where it may break through is decided by worn edges, corners that hold water, runs down the walls and pools on flat tops
  const kind = bk.chips.element(li), painted = float(1).sub(kind.sub(1).abs()).max(0), grain = smoothstep(0.09, 0.24, sat).mul(kind.min(1)), flat = smoothstep(0.6, 0.8, ln.y.abs());
  const far = (texture(bk.col, mix(vec2(lp.x.add(lp.z).mul(0.42), lp.y.mul(0.035)), lp.xz.mul(0.11), flat)) as N).depth(li).rgb, run = smoothstep(mix(float(0.2), float(0.1), flat), mix(float(0.42), float(0.3), flat), max(far.r, max(far.g, far.b)).sub(far.r.min(far.g).min(far.b)));
  const from = wear.mul(0.34).add(float(1).sub(tint.a).mul(0.32)).add(run.mul(mix(float(0.36), float(0.2), flat))).add(smoothstep(0.5, 0.05, lp.y).mul(0.05)), chip = mix(grain, smoothstep(0.52, 0.74, from.add(sat.mul(0.75))), painted);
  const colour = Fn(() => {
    let a: N = mix(c.mul(2), vec3(c.g.mul(0.35).add(0.8)), grain.mul(painted)).mul(base); a = mix(a, mix(vec3(0.17, 0.07, 0.028).mul(c.g.mul(1.3).add(0.55)), c.mul(vec3(0.62, 0.36, 0.24)), grain), chip);
    a = mix(a, a.mul(1.55).add(0.02), wear.mul(c.g.mul(1.6)).clamp(0, 1)); // worn edges catch light
    const macro = (texture(bk.col, positionWorld.xz.mul(0.07) as N) as N).depth(int(0)).g; a = a.mul(macro.mul(0.5).add(0.75));
    if (o.ice) { // old snow layers squeezed into thin bands, clear against bubbly
      const across = lp.x.add(lp.z.mul(0.8)), wave = (texture(bk.col, vec2(across, lp.y).mul(0.021)) as N).depth(li).g.toVar(), band = (texture(bk.col, vec2(across.mul(0.011), lp.y.add(wave.mul(1.6)).mul(0.19))) as N).depth(li).g, is = smoothstep(0.05, 0.16, base.b.sub(base.r));
      a = a.mul(mix(float(1), smoothstep(0.36, 0.62, band).mul(0.5).add(0.72), is));
    }
    return a.mul(tintU).mul(tint.a.mul(0.35).add(0.65)).mul(mix(float(1), float(0.5), o.noWaterline ? wet : wet.mul(smoothstep(-0.9, -0.15, lp.y).mul(0.75).add(0.25)))); // the dark band is at the waterline, not all the way down
  })();
  m.colorNode = colour as N;
  m.normalNode = bendNormal(grad.map((g) => g.mul(mix(float(o.ice ? 1.8 : 1.1), float(o.ice ? 1.1 : 0.5), wet))), coords);
  const dry = n.z.mul(e.z.mul(2)).clamp(0.06, 1); m.roughnessNode = mix(o.noWaterline ? dry : mix(dry, dry.min(0.42), (G.wet as N).mul(0.8)), float(0.13), o.noWaterline ? wet.mul(0.8) : wetLine.mul(0.8)); // rain wets, it does not turn rock into a mirror
  m.metalnessNode = bk.metal.element(li).mul(float(1).sub(chip.mul(0.8)));
  m.aoNode = tint.a.mul(tint.a);
  const fres = float(1).sub(dot(normalView as N, positionViewDirection as N).abs()).pow(4).mul(float(1).sub(smoothstep(0.55, 0.92, (normalWorld as N).y).mul(float(0.85).sub(smoothstep(0.5, 1.5, rimColor.r).mul(0.85))))); // not on decks: seen flat they would glow all over, like glass (hazards may)
  const lamp = base.mul(e.x).mul((G.night as N).mul(4.6).add(0.35)).mul(lampBoost).mul(litU);
  let em: N = lamp.add(rimColor.mul(fres).mul((G.night as N).mul(0.05).add(0.05)).mul(tint.a)).add((rimLight as N)(normalWorld, positionWorld).mul(tint.a).mul(0.35)).add((nightFill as N)(colour, normalWorld, positionWorld).mul(fillU));
  const ax = lp.x.abs(), side = guideU.w, deck = smoothstep(side.sub(0.2), side.sub(0.15), ax).mul(float(1).sub(smoothstep(side.sub(0.04), side.add(0.01), ax))), rail = smoothstep(-0.07, -0.02, lp.y).mul(float(1).sub(smoothstep(0.3, 0.42, ax)));
  em = em.add((guideU.xyz as N).mul(side.lessThan(0).select(rail, deck)).mul(smoothstep(0.35, 0.7, (normalWorld as N).y)).mul((G.night as N).smoothstep(0.05, 0.6)));
  if (o.ice) {
    const icy = smoothstep(0.08, 0.42, base.b.sub(base.r)).mul(float(1).sub(wet.mul(0.4))), view = normalize((cameraPosition as N).sub(positionWorld)), through = dot(view, (G.sunDir as N).negate()).max(0).pow(3).add(0.18);
    const deep = mix(vec3(0.02, 0.16, 0.36), vec3(0.14, 0.47, 0.72), c.g.mul(1.6).clamp(0, 1));
    em = em.add(deep.mul(tintU).mul(icy).mul((skyIrradiance(vec3(0, 1, 0)) as N).mul(0.42).add((G.sunColor as N).mul(through).mul(0.075))).mul(tint.a.mul(0.7).add(0.3)).mul(c.g.mul(1.5).add(0.28)));
  }
  if (causticHook.fn) em = em.add(colour.mul(G.sunColor as N).mul(0.03).mul(causticHook.fn(positionWorld).min(2.5)).mul(smoothstep(1.5, 0.1, positionWorld.y)).mul(smoothstep(-0.1, 0.1, positionWorld.y)).mul(float(1).sub((normalWorld as N).y.max(0)))); // sun thrown up from the water: sides and undersides only
  if (o.glow) em = em.add(areaGlow(colour, normalWorld).mul(tint.a));
  m.emissiveNode = em; if (o.stand) m.outputNode = vec4((standOut as N)(output.rgb, positionWorld, standU), (output as N).a) as N;
  return m;
}
