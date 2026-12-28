// Loads the packed prop models (tools/blender/props) and builds the one material they all share.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cross, dFdx, dFdy, dot, faceDirection, float, int, max, mix, normalGeometry, normalView, normalize, positionGeometry, positionView, positionViewDirection, positionWorld, smoothstep, texture, uniform, uniformArray, uv, varying, vec3, Fn } from 'three/tsl';
import { G, skyIrradiance } from './shared.ts';

type N = any;
export const LAYER_INFO: Record<string, { size: number; metal: number }> = {
  plain: { size: 1.2, metal: 0 }, wood: { size: 1.5, metal: 0 }, bark: { size: 1.4, metal: 0 }, rock: { size: 2.4, metal: 0 }, lichen: { size: 1.8, metal: 0 }, paintrust: { size: 1.7, metal: 0.05 },
  rust: { size: 1.6, metal: 0.25 }, steel: { size: 1.4, metal: 1 }, stone: { size: 2.6, metal: 0 }, snow: { size: 2.6, metal: 0 }, sand: { size: 1.8, metal: 0 }, redrock: { size: 2.6, metal: 0 },
  barnacle: { size: 1.1, metal: 0 }, tread: { size: 0.8, metal: 0.7 }, wreck: { size: 2.4, metal: 0.15 },
};
interface LodHead { nv: number; ni: number; lo: number[]; ext: number[]; um: number; p: number; n: number; u: number; c: number; o: number; a: number; i: number }
interface Head { name: string; tri: boolean; layers: string[]; lod: LodHead[] }
export interface PropModel { name: string; tri: boolean; lods: THREE.BufferGeometry[] }

/** Texture layers live in one array so every prop shares one pipeline. Slots are filled as maps need them. */
class LayerBank {
  names: string[] = []; col!: THREE.DataArrayTexture; nor!: THREE.DataArrayTexture; readonly max = 15;
  scale = uniformArray(Array.from({ length: 15 }, () => 1), 'float') as N; metal = uniformArray(Array.from({ length: 15 }, () => 0), 'float') as N;
  /** 1 where the texture shows rust through paint, so the tint must not colour the rust */
  chips = uniformArray(Array.from({ length: 15 }, () => 0), 'float') as N;
  constructor() {
    const mk = (s: number, srgb: boolean) => { const t = new THREE.DataArrayTexture(new Uint8Array(s * s * 4 * this.max), s, s, this.max); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t; };
    this.col = mk(1024, true); this.nor = mk(512, false);
  }
  async need(list: string[]) {
    const add = list.filter((l) => !this.names.includes(l)); this.names.push(...add); // two packs may load at once, so names are claimed first
    await Promise.all(add.map(async (l) => {
      const k = this.names.indexOf(l); this.scale.array[k] = 1 / LAYER_INFO[l].size; this.metal.array[k] = LAYER_INFO[l].metal; this.chips.array[k] = l === 'paintrust' || l === 'wreck' ? 1 : 0;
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
  let p = cache.get(file); if (!p) { p = read(file); cache.set(file, p); } return p;
}
async function read(file: string): Promise<Map<string, PropModel>> {
  const out = new Map<string, PropModel>(); const res = await fetch(`models/props/${file}`); if (!res.ok) return out;
  const buf = await res.arrayBuffer(), dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x31504d54) return out;
  const hl = dv.getUint32(4, true), heads = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))) as Head[], b = 8 + hl;
  const LAYERS = ['plain', 'wood', 'bark', 'rock', 'lichen', 'paintrust', 'rust', 'steel', 'stone', 'snow', 'sand', 'redrock', 'barnacle', 'tread', 'wreck'];
  const bk = layerBank(); await bk.need(['plain', ...new Set(heads.flatMap((h) => h.layers).filter((l) => l !== 'plain'))]);
  const slot = LAYERS.map((l) => Math.max(0, bk.names.indexOf(l)));
  for (const h of heads) {
    const lods = h.lod.map((l) => {
      const g = new THREE.BufferGeometry(), P = new Uint16Array(buf, b + l.p, l.nv * 3), Q = new Int8Array(buf, b + l.n, l.nv * 3), U = new Uint16Array(buf, b + l.u, l.nv * 2), C = new Uint8Array(buf, b + l.c, l.nv * 3), O = new Uint8Array(buf, b + l.o, l.nv), A = new Uint8Array(buf, b + l.a, l.nv * 4);
      const pos = new Float32Array(l.nv * 3), nor = new Float32Array(l.nv * 3), uvs = new Float32Array(l.nv * 2), col = new Uint8Array(l.nv * 4), mat = new Uint8Array(l.nv * 4);
      for (let i = 0; i < l.nv; i++) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = l.lo[k] + (P[i * 3 + k] / 65535) * l.ext[k]; nor[i * 3 + k] = Q[i * 3 + k] / 127; col[i * 4 + k] = C[i * 3 + k]; mat[i * 4 + k + 1] = A[i * 4 + k + 1]; }
        uvs[i * 2] = (U[i * 2] / 65535) * l.um; uvs[i * 2 + 1] = (U[i * 2 + 1] / 65535) * l.um; col[i * 4 + 3] = O[i]; mat[i * 4] = slot[A[i * 4]];
      }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('tint', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('matl', new THREE.BufferAttribute(mat, 4, true));
      g.setIndex(new THREE.BufferAttribute(l.nv > 65535 ? new Uint32Array(buf, b + l.i, l.ni) : new Uint16Array(buf, b + l.i, l.ni), 1)); g.computeBoundingSphere(); return g;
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

export interface PropMaterialOptions { tri?: boolean; /** blue parts of snow-layer models scatter light like glacier ice */ ice?: boolean; /** for things that leave the water: no wet band at local height 0 */ noWaterline?: boolean }
/** Colour of the rim light on each object: hazards warm, ramps and rails cool. Set mesh.userData.rim (Color). */
const rimColor = uniform(new THREE.Color(0, 0, 0)).onObjectUpdate(({ object }: any, self: any) => { self.value.copy(object.userData.rim ?? BLACK); }) as N;
/** mesh.userData.lit scales the lamps of one object (hidden areas wake up this way). */
const litU = uniform(1).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.lit ?? 1; }) as N;
const BLACK = new THREE.Color(0, 0, 0);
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
  const base = tint.rgb.mul(tint.rgb), hi = max(c.r, max(c.g, c.b)), sat = hi.sub(c.r.min(c.g).min(c.b)), chip = smoothstep(0.09, 0.24, sat).mul(bk.chips.element(li)), wear = e.y, wetLine = float(1).sub(smoothstep(0.02, 0.2, lp.y.add(c.r.sub(0.4).mul(0.25)))), wet = o.noWaterline ? float(0.35) : max(wetLine, (G.wet as N).mul(0.85));
  const colour = Fn(() => {
    let a: N = c.mul(2).mul(base); a = mix(a, c.mul(vec3(0.62, 0.36, 0.24)), chip);
    a = mix(a, a.mul(1.55).add(0.02), wear.mul(c.g.mul(1.6)).clamp(0, 1)); // worn edges catch light
    const macro = (texture(bk.col, positionWorld.xz.mul(0.07) as N) as N).depth(int(0)).g; a = a.mul(macro.mul(0.5).add(0.75));
    return a.mul(tint.a.mul(0.35).add(0.65)).mul(mix(float(1), float(0.5), wet));
  })();
  m.colorNode = colour as N;
  m.normalNode = bendNormal(grad.map((g) => g.mul(mix(float(1.1), float(0.5), wet))), coords);
  m.roughnessNode = mix(n.z.mul(e.z.mul(2)).clamp(0.06, 1), float(0.13), wet.mul(0.8));
  m.metalnessNode = bk.metal.element(li).mul(float(1).sub(chip.mul(0.8)));
  m.aoNode = tint.a.mul(tint.a);
  const fres = float(1).sub(dot(normalView as N, positionViewDirection as N).abs()).pow(4);
  const lamp = base.mul(e.x).mul((G.night as N).mul(4.6).add(0.35)).mul(lampBoost).mul(litU);
  let em: N = lamp.add(rimColor.mul(fres).mul((G.night as N).mul(0.05).add(0.1)).mul(tint.a));
  if (o.ice) {
    const icy = smoothstep(0.06, 0.3, base.b.sub(base.r)).mul(float(1).sub(wet.mul(0.4))), view = normalize((cameraPosition as N).sub(positionWorld)), through = dot(view, (G.sunDir as N).negate()).max(0).pow(3).add(0.18);
    const deep = mix(vec3(0.02, 0.2, 0.32), vec3(0.16, 0.55, 0.68), c.g.mul(1.6).clamp(0, 1));
    em = em.add(deep.mul(icy).mul((skyIrradiance(vec3(0, 1, 0)) as N).mul(0.42).add((G.sunColor as N).mul(through).mul(0.075))).mul(tint.a.mul(0.7).add(0.3)));
  }
  if (causticHook.fn) em = em.add(colour.mul(causticHook.fn(positionWorld)).mul(smoothstep(1.2, 0, lp.y)));
  m.emissiveNode = em;
  return m;
}
