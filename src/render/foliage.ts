// Forests, reeds, grass and boulders. Trees near the camera are real meshes, further away cheaper meshes, beyond that pictures baked at load.
// The three versions cross-fade with complementary dither, so a tree never pops.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, cross, float, floor, fract, mix, normalize as normalize_, positionGeometry, positionPrevious, positionWorld, screenCoordinate, texture, transformNormalToView, uniform, uv, varying as varying_, vec2 as vec2_, vec3, vec4, atan, normalGeometry, positionLocal, normalize as nz, specularColor, specularColorBlended, specularF90 } from 'three/tsl';
import { areaGlow } from './areaLight.ts';
import type { Ctx, Quality, RenderModule, View } from './types.ts'; import { G, skyIrradiance } from './shared.ts'; import type { LandHost, PlantMsg } from './terrain.ts'; import { growRock, growTree, growTuft, growWeed, withShadowShape, type TreeShape } from './landTrees.ts'; import { soft } from './landMaterial.ts'; import { treeLod, weedReach } from '../data/viewdist.ts'; import { VIEW } from './viewDist.ts'; import means from '../data/land-means.json'; import type { WeedKind } from '../data/biomes.ts';
type N = any; const normalize = normalize_ as N, varying = varying_ as N, vec2 = vec2_ as N, screenAt = (screenCoordinate as N).xy, S = texture as N, at = attribute as N, sst = soft;
const LOD = { near: uniform(46), mid: uniform(118), small: uniform(105), far: uniform(1e9), weed: uniform(52) }, BAND = 0.08; /* half of this band a crown shows as dots while the picture turns, so it is short */
const url = (f: string) => new URL(`./textures/land/${f}`, document.baseURI).href;
export async function loadTexture(file: string, srgb: boolean, aniso = 4): Promise<THREE.Texture> {
  const im = await createImageBitmap(await (await fetch(url(file))).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im as any); t.flipY = false; t.premultiplyAlpha = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
/** Per-pixel threshold 0..1 for the cross-fades. */
export const still: N = Fn(() => fract((fract as N)(screenAt.add(floor(fract(G.time.mul(13.7)).mul(16)).mul(5.588238)).dot(vec2(0.06711056, 0.00583715))).mul(52.9829189)))();
const fadeOut = (d: N, r: N): N => sst(r.mul(1 + BAND), r.mul(1 - BAND), d);

/** Bends a plant in the wind. h = height above its root, flex = how loose this part is. */
const sway = (p: N, root: N, h: N, flex: N, ph: N, k: number): N => {
  const w: N = G.wind, sp: N = w.length(), t: N = G.time, gust: N = root.x.mul(0.021).add(root.z.mul(0.027)).sub(t.mul(0.9)).sin().mul(0.5).add(0.6), b: N = h.mul(h).mul(k).mul(sp).mul(gust.add(t.mul(1.7).add(root.x).sin().mul(0.25)));
  const f: N = flex.mul(sp).mul(0.07).mul(t.mul(3.1).add(ph.mul(2.1)).add(root.z).sin()); return p.add(vec3(w.x.mul(b), f, w.y.mul(b)).add(vec3(f, 0, f.mul(0.7))));
};
const place = (g: N, a: N, b: N): N => { const c: N = b.x.cos(), s: N = b.x.sin(), q: N = g.mul(vec3(b.w, 1, b.w)).mul(a.w); return vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))); };
const turn = (n: N, b: N): N => { const c: N = b.x.cos(), s: N = b.x.sin(); return vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s))); };
/** Light through leaves: strongest looking toward the sun. */
const glow = (col: N, ao: N): N => { const v: N = normalize(positionWorld.sub(cameraPosition)); return col.mul(G.sunColor as N).mul(v.dot(G.sunDir).max(0).pow(3).mul(0.32).add(0.05)).mul(ao).mul((G.sunDir as N).y.mul(6).clamp(0, 1)); };
const hueShift = (c: N, h: N): N => c.mul(mix(vec3(0.66, 0.78, 0.8), vec3(1.16, 1.14, 0.86), h));

/** Leaves scatter light instead of mirroring it: almost no highlight, so low sun does not bleach a forest. */
export class LeafMaterial extends THREE.MeshStandardNodeMaterial { override setupSpecular() { (specularColor as N).assign(vec3(0.02)); (specularColorBlended as N).assign(vec3(0.02)); (specularF90 as N).assign(0.12); } }
interface Pool { near: THREE.InstancedBufferGeometry; mid: THREE.InstancedBufferGeometry; nA: THREE.InstancedBufferAttribute; nB: THREE.InstancedBufferAttribute; mA: THREE.InstancedBufferAttribute; mB: THREE.InstancedBufferAttribute; nn: number; mn: number; cast: number; shape: TreeShape }
interface Patch { d0: number; outer: boolean; trees: Float32Array; rocks: Float32Array; weeds: Float32Array; far: THREE.Mesh | null; tufts: THREE.Mesh | null }
/** The shadow maps are three squares of 9, 42 and 200 m. Nothing of the land stands in the smallest one. */
export const ringOf = (cam: any): number => (cam.right < 12 ? 0 : cam.right < 60 ? 1 : 2);
const inst = (base: THREE.BufferGeometry, cap: number) => {
  const g = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.setDrawRange(base.drawRange.start, base.drawRange.count); return { g, a, b };
};
/** Stones under this radius (metres) are cobbles: plainer shape, gone sooner. */
const SMALL_R = 0.55;
const WEED_CAP = [2600, 1100, 700], FAR_CAP = 1300, OUT_CAP = 7000, SMALL_CAP = 3400, VIEWS = 8, ELEV = [0.07, 0.62];

export class Foliage implements RenderModule {
  group = new THREE.Group(); private host: LandHost; private pools: Pool[] = []; private patches = new Map<string, Patch>(); private rock: { small?: boolean; g: THREE.InstancedBufferGeometry; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; n: number }[] = []; private weed: ({ g: THREE.InstancedBufferGeometry; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; m: THREE.Mesh; n: number } | null)[] = [null, null, null];
  private freeFar: THREE.Mesh[] = []; private freeOut: THREE.Mesh[] = []; private freeSmall: THREE.Mesh[] = []; private atlas!: THREE.Texture; private bark!: THREE.Texture; private mats: THREE.Material[] = []; private targets: THREE.RenderTarget[] = [];
  private farBase!: THREE.BufferGeometry; private tuft!: THREE.BufferGeometry; private farMat!: THREE.Material; private smallMat!: THREE.Material; private lastX = NaN; private lastZ = NaN; private dirty = true; private amount = 1; private inbox: PlantMsg[] = []; private seed = 0; private ready = false; private casters = 0; private castFrom: (Float32Array | null)[] = new Array(900).fill(null); private castAt = new Int32Array(900); private viewPlane = new THREE.Vector3(); private lastDir = new THREE.Vector3();
  constructor(host: LandHost) { this.host = host; host.onPlants = (p) => this.inbox.push(p); }
  async init(ctx: Ctx) {
    ctx.scene.add(this.group); this.group.userData.farShadow = true; this.seed = ctx.seed; const b = this.host.biome; if (!b.layers) return; this.setQuality(ctx.quality, ctx);
    if (b.trees.length || b.small.length) { this.atlas = await loadTexture('leaves.webp', true, 4); this.bark = await loadTexture((b.trees[0]?.kind === 'palm' ? 'palm_tree_bark' : 'pine_bark') + '_c.webp', true); }
    for (const t of b.trees) this.makePool(growTree(t.kind)); if (this.pools.length) this.bake(ctx);
    if (b.small.length) { this.tuft = growTuft(); this.smallMat = this.smallMaterial(); }
    if (b.rocks.length) for (const det of [5, 2, 1]) for (let i = 0; i < 3; i++) { const { g, a, b: bb } = inst(growRock(i + 1, det), det === 5 ? 90 : 420), m = new THREE.Mesh(g, this.rockMaterial(det)); m.frustumCulled = false; m.castShadow = det === 5; m.receiveShadow = true; m.name = 'boulders'; m.renderOrder = 4; this.group.add(m); const rk = { g, a, b: bb, n: 0 }; this.rock.push(rk); m.onBeforeShadow = (_r: any, _o: any, _c: any, cam: any) => { g.instanceCount = ringOf(cam) ? rk.n : 0; }; m.onAfterShadow = () => { g.instanceCount = rk.n; }; }
    for (const w of b.weeds ?? []) { if (this.weed[w.kind]) continue; const { g, a, b: bb } = inst(growWeed(w.kind), WEED_CAP[w.kind]), m = new THREE.Mesh(g, this.weedMaterial(w.kind)); m.name = 'weeds'; m.frustumCulled = false; m.userData.noMirror = true; m.renderOrder = 4; this.group.add(m); this.weed[w.kind] = { g, a, b: bb, m, n: 0 }; }
    this.ready = true;
  }
  /** Instance lists are rebuilt as the camera moves, so motion vectors must treat plants as standing still. */
  private keep(m: THREE.Material) { m.userData.worldStatic = true; this.mats.push(m); }
  private leafColour(): { c: N; a: N } { const t: N = S(this.atlas, uv()).bias(-0.8); return { c: t.rgb, a: t.a }; }
  private makePool(shape: TreeShape) {
    const mk = (geo: THREE.BufferGeometry, cap: number, near: boolean) => {
      const { g, a, b } = inst(geo, cap), m = new LeafMaterial({ side: THREE.DoubleSide }), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), info: N = varying(at('info', 'vec4')), H = shape.height;
      m.positionNode = Fn(() => { const p: N = place(positionGeometry, iA, iB).toVar(), h: N = (positionGeometry as N).y.div(H); const w: N = sway(p, iA.xyz, h, at('info', 'vec4').w, at('info', 'vec4').y, 0.028 * H * 0.5).add(iA.xyz); (positionPrevious as N).assign(w); return w; })();
      const { c, a: al } = this.leafColour(), bk: N = S(this.bark, uv()), isB: N = info.z.greaterThan(0.5), d: N = varying(iA.xyz.sub(cameraPosition).length()), hue: N = varying(iB.y);
      const barkTint: N = shape.bark === 2 ? mix(vec3(0.62, 0.58, 0.5), vec3(0.06, 0.05, 0.045), sst(0.6, 0.35, bk.a.mul(2).sub(1).add(bk.r))) : bk.rgb.mul(shape.bark === 1 ? 0.8 : 1.15);
      const leaf: N = hueShift(c, hue).mul(varying((at('info', 'vec4').y.floor().mul(1.7).sin() as N)).mul(0.17).add(near ? 0.95 : 0.7)).toVar(), ao: N = info.x, fN = fadeOut(d, LOD.near), fM = fadeOut(d, LOD.mid);
      m.colorNode = isB.select(barkTint, leaf); m.roughnessNode = isB.select(float(0.92), float(0.62)); m.aoNode = ao.mul(ao).mul(0.8).add(0.2);
      const cut: N = isB.or(shape.bark === 1 ? al.greaterThan(still.mul(0.62).add(0.22)) : al.mul(d.mul(0.006).add(1)).greaterThan(0.42)); /* the gaps between the leaflets of a palm are finer than a pixel: there the frond is see-through, not solid */ m.maskNode = near ? cut.and(still.lessThan(fN)) : cut.and(still.greaterThanEqual(fN)).and(still.lessThan(fM)); m.maskShadowNode = isB.or(al.greaterThan(0.35));
      m.normalNode = transformNormalToView(normalize(turn(varying(normalGeometry as N), varying(iB)))) as N; m.emissiveNode = isB.select(vec3(0), glow(leaf, ao.mul(ao)));
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = near; mesh.receiveShadow = near; mesh.name = near ? 'trees-near' : 'trees-mid'; mesh.renderOrder = near ? 2 : 4; this.group.add(mesh); this.keep(m); return { g, a, b, mesh };
    };
    const both = withShadowShape(shape.near, shape.mid), n = mk(both.geo, 420, true), m = mk(shape.mid, 1500, false); this.pools.push({ near: n.g, mid: m.g, nA: n.a, nB: n.b, mA: m.a, mB: m.b, nn: 0, mn: 0, cast: 0, shape }); const pool = this.pools[this.pools.length - 1], own = n.mesh; own.onBeforeShadow = (_r: any, _o: any, _c: any, cam: any) => { n.g.instanceCount = ringOf(cam) ? pool.cast : 0; n.g.setDrawRange(both.main, both.cast); }; own.onAfterShadow = () => { n.g.instanceCount = pool.nn; n.g.setDrawRange(0, both.main); };
  }
  /** Draws every tree from 8 sides and 2 heights into one picture, once. */
  private bake(ctx: Ctx) {
    const kinds = this.pools.length, rows = kinds * 2, cell = 256, sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, VIEWS, 0, -rows, 0.1, 20); cam.position.z = 10; const meshes: THREE.Mesh[] = [], mk = (geo: THREE.BufferGeometry, bark: number, nrm: boolean) => {
      const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), { c, a } = this.leafColour(), info: N = at('info', 'vec4'), bk: N = S(this.bark, uv()), isB: N = info.z.greaterThan(0.5); m.maskNode = isB.or(a.greaterThan(bark === 1 ? 0.55 : 0.3)); m.toneMapped = false; m.fog = false;
      const bt: N = bark === 2 ? mix(vec3(0.62, 0.58, 0.5), vec3(0.06, 0.05, 0.045), sst(0.6, 0.35, bk.a.mul(2).sub(1).add(bk.r))) : bk.rgb.mul(bark === 1 ? 0.8 : 1.15), k = bark === 1 ? 0.7 : 1; m.colorNode = nrm ? vec4(normalize(varying(normalGeometry as N)).mul(0.5).add(0.5), 1) : vec4(isB.select(bt, c).mul(info.x.mul(info.x).mul(k * 0.8).add(info.x.mul(k * 0.2)).add(0.12 * k)), 1); return m;
    };
    const depth = new THREE.DepthTexture(VIEWS * cell, rows * cell, THREE.UnsignedIntType); // only for the baking: 42 MB that no ride needs
    for (const nrm of [false, true]) {
      const rt = new THREE.RenderTarget(VIEWS * cell, rows * cell, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, colorSpace: nrm ? THREE.NoColorSpace : THREE.SRGBColorSpace }); rt.texture.anisotropy = 4; rt.depthTexture = depth; this.targets.push(rt);
      sc.clear(); this.pools.forEach((p, k) => { const m = mk(p.shape.near, p.shape.bark, nrm); this.keep(m); for (let e = 0; e < 2; e++) for (let v = 0; v < VIEWS; v++) { const o = new THREE.Mesh(p.shape.near, m), s = 0.94 / this.span(p.shape), g = new THREE.Group(); o.position.y = -p.shape.height / 2; const y = new THREE.Group(); y.add(o); y.rotation.y = -(v / VIEWS) * Math.PI * 2; g.add(y); g.rotation.x = ELEV[e]; g.scale.setScalar(s); g.position.set(v + 0.5, -(k * 2 + e + 0.5), 0); o.frustumCulled = false; sc.add(g); meshes.push(o); } });
      const r = ctx.renderer, oc = r.getClearColor(new THREE.Color() as any).clone(), oa = r.getClearAlpha(), f = this.host.biome.forest; r.setClearColor(nrm ? new THREE.Color(0.5, 1, 0.5) : new THREE.Color(f[0] * 1.5, f[1] * 1.5, f[2] * 1.5), 0); r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(null); r.setClearColor(oc, oa);
    }
    for (const t of this.targets) { t.depthTexture = null; t.depthBuffer = false; } depth.dispose();
    this.farBase = new THREE.BufferGeometry(); this.farBase.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]), 3)); this.farBase.setIndex([0, 1, 2, 1, 3, 2]); this.farMat = this.farMaterial(rows);
  }
  private span(s: TreeShape) { return Math.max(s.height, s.radius * 2) * 1.04; }
  private farMaterial(rows: number): THREE.Material {
    const m = new LeafMaterial(), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), dims = this.pools.map((p) => new THREE.Vector4(p.shape.height, this.span(p.shape) / 0.94, 0, 0)); while (dims.length < 6) dims.push(new THREE.Vector4(1, 1, 0, 0));
    const kind: N = floor(iB.z.add(0.5)); let H: N = float(dims[0].x), W: N = float(dims[0].y); for (let i = 1; i < this.pools.length; i++) { const is: N = kind.greaterThan(i - 0.5); H = is.select(float(dims[i].x), H); W = is.select(float(dims[i].y), W); }
    const mid: N = iA.xyz.add(vec3(0, H.mul(iA.w).mul(0.5), 0)), to: N = cameraPosition.sub(mid), flat: N = normalize(vec3(to.x, 0, to.z)), el: N = to.y.div(vec2(to.x, to.z).length().add(0.01)), hi: N = sst(0.24, 0.42, el), right: N = normalize(cross(vec3(0, 1, 0), flat)), e: N = hi.greaterThan(0.5).select(float(ELEV[1]), float(ELEV[0])), up: N = vec3(0, 1, 0).mul(e.cos()).sub(flat.mul(e.sin()));
    const d: N = varying(to.length()), gone: N = to.length().lessThan((LOD.mid as N).mul(1 - BAND));
    m.positionNode = Fn(() => { const q: N = positionGeometry, h: N = q.y.add(0.5), sz: N = W.mul(iA.w); const p: N = mid.add(right.mul(q.x.mul(sz))).add(up.mul(q.y.mul(sz))).add(vec3(G.wind.x, 0, G.wind.y).mul(h.mul(h).mul(0.12).mul(G.time.mul(1.3).add(iA.x.mul(0.05)).sin()))).toVar(); const o: N = gone.select(iA.xyz, p); (positionPrevious as N).assign(o); return o; })();
    const ang: N = (atan as N)(flat.x, flat.z).sub(iB.x).div(Math.PI * 2).add(2).mul(VIEWS), va: N = varying(ang), vk: N = varying(kind), vh: N = varying(hi), vb: N = varying(iB), q: N = varying((positionGeometry as N).xy);
    const fr: N = fract(va), col: N = floor(va).add(sst(0.32, 0.68, fr).greaterThan(still.mul(0.98).add(0.01)).select(float(1), float(0))).mod(VIEWS), row: N = floor(vk.add(0.5)).mul(2).add(vh.greaterThan(0.5).select(float(1), float(0)));
    const tuv: N = vec2(col.add(q.x.add(0.5).clamp(0.004, 0.996)).div(VIEWS), row.add(float(0.5).sub(q.y).clamp(0.004, 0.996)).div(rows)); const gx: N = q.x.dFdx().abs().max(q.y.dFdx().abs(), q.x.dFdy().abs(), q.y.dFdy().abs()).mul(256), lod: N = gx.max(1).log2().sub(0.6).clamp(0, 5);
    const ct: N = S(this.targets[0].texture, tuv).level(lod).toVar(), nt: N = S(this.targets[1].texture, tuv).level(lod).toVar(), c: N = hueShift(ct.rgb, vb.y).mul(1.12).toVar();
    m.colorNode = c; m.roughnessNode = float(0.8); m.maskNode = ct.a.mul(lod.mul(0.16).add(1)).greaterThan(0.5).and(still.greaterThanEqual(fadeOut(d, LOD.mid))).and(still.lessThan(fadeOut(d, LOD.far)));
    m.normalNode = transformNormalToView(normalize(turn(nt.xyz.mul(2).sub(1), vb))) as N; m.aoNode = sst(-0.6, 0.35, q.y).mul(0.55).add(0.45); m.emissiveNode = glow(c, sst(-0.45, 0.5, q.y).mul(0.42)); this.keep(m); return m;
  }
  private smallMaterial(): THREE.Material {
    const m = new LeafMaterial({ side: THREE.DoubleSide }), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), info: N = at('info', 'vec4'), u: N = uv(), cell: N = floor(iB.z.add(0.5)), d: N = iA.xyz.sub(cameraPosition).length(), grow: N = sst(LOD.small, (LOD.small as N).mul(0.72), d.add(iB.w.mul(24)));
    m.positionNode = Fn(() => { const c: N = iB.x.cos(), s: N = iB.x.sin(), g: N = positionGeometry, wide: N = cell.equal(12).select(float(1.7), float(1)), q: N = g.mul(vec3(wide, grow, wide)).mul(iA.w), p: N = vec3(q.x.mul(c).add(q.z.mul(s)), q.y, q.z.mul(c).sub(q.x.mul(s))).toVar(); const w: N = grow.lessThan(0.02).select(vec3(iA.xyz), sway(p, iA.xyz, g.y, g.y, iB.w.mul(6), 0.16).add(iA.xyz)); (positionPrevious as N).assign(w); return w; })();
    const tuv: N = varying(vec2(cell.mod(4).add(u.x), floor(cell.div(4)).add(u.y)).div(4)), t: N = S(this.atlas, tuv).bias(-0.8).toVar(), hue: N = varying(iB.y), grass: N = cell.equal(12), tone: N = varying(grass.select(mix(vec3(0.3, 0.42, 0.3), vec3(0.78, 0.6, 0.5), iB.y.mul(iB.y)), vec3(0.72))), c: N = hueShift(t.rgb, hue).mul(varying(info.x).mul(0.75).add(0.25)).mul(tone).toVar(), ao: N = varying(info.x); m.colorNode = c; m.roughnessNode = float(0.7); const rim: N = u.x.sub(0.5).mul(2.05), round: N = rim.mul(rim).add(u.y.oneMinus().mul(u.y.oneMinus()).mul(0.72)).lessThan(1); m.maskNode = t.a.greaterThan(0.3).and(varying(cell).notEqual(14).or(round)); m.aoNode = ao; m.emissiveNode = glow(c, ao); m.normalNode = transformNormalToView(vec3(0, 1, 0).add(varying(turn(normalGeometry as N, iB)).mul(0.8)).normalize()) as N; this.keep(m); return m;
  }
  /** Plants under water: they lean with the current and swing slowly, all together in long waves. The water shader above them adds its colour, the light nets and the bending. */
  private weedMaterial(kind: WeedKind): THREE.Material {
    const m = new LeafMaterial({ side: kind === 2 ? THREE.FrontSide : THREE.DoubleSide }), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), info: N = at('info', 'vec4'), [c0, c1] = this.host.biome.weedTint![kind], swing = [0.2, 0.13, 0.1][kind];
    m.positionNode = Fn(() => { const d: N = iA.xyz.sub(cameraPosition).length(), grow: N = sst(LOD.weed, (LOD.weed as N).mul(0.7), d.add(iB.y.mul(10))), t: N = G.time, wave: N = iA.x.mul(0.22).add(iA.z.mul(0.31)), k: N = info.w.mul(info.w).mul(swing), ph: N = info.y;
      const p: N = place(positionGeometry, vec4(iA.xyz, iA.w.mul(grow)), iB).toVar(), s1: N = t.mul(0.85).add(wave).sin(), s2: N = t.mul(1.9).add(wave.mul(2.3)).add(ph).sin(), h: N = iA.w.mul(grow); p.x.addAssign(k.mul(h).mul(s1.mul(0.9).add(s2.mul(0.25)).add(0.5))); p.z.addAssign(k.mul(h).mul(t.mul(0.6).add(wave.mul(1.4)).add(ph.mul(0.3)).sin().mul(0.7).add(s2.mul(0.2)))); p.y.subAssign(k.mul(h).mul(s1.abs()).mul(0.12));
      const w: N = p.add(iA.xyz).toVar(); w.y.assign(w.y.min(w.y.mul(0.15).sub(0.95))); /* long tips bend over below the deepest trough and never stand out of the water */ (positionPrevious as N).assign(w); return w; })();
    const hue: N = varying(iB.y), tall: N = varying(sst(2.6, 3.6, iA.w)) /* stems from a deep bed: their tops are pale young leaves, all one sees of them */, up: N = varying(info.x), tone: N = varying(info.z), warm: N = kind === 2 ? sst(0.55, 0.62, hue) : hue; // coral comes in two colours, weed in every shade between
    const base: N = mix(vec3(...c0), vec3(...c1), warm).mul(kind === 2 ? fract(hue.mul(7.3)).mul(0.5).add(0.7) : tone.mul(0.5).add(0.7)), c: N = kind === 2 ? mix(base, base.add(0.12), sst(0.72, 1, tone)) : mix(base, base.mul(vec3(1.35, 1.12, 0.8)), up.mul(up).mul(0.6)).mul(kind === 1 ? tall.mul(up.pow(5)).mul(0.5).add(1) : 1); m.colorNode = c; m.roughnessNode = float(0.8);
    m.aoNode = up.mul(0.7).add(0.3); m.emissiveNode = glow(c, up.mul(0.8)); m.normalNode = transformNormalToView(normalize(varying(turn(normalGeometry as N, iB)))) as N; this.keep(m); return m;
  }
  private rockMaterial(det: number): THREE.Material {
    const near = det === 5, b = this.host.biome, l = b.layers![3], m = new THREE.MeshStandardNodeMaterial(), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), tex = this.host.tex, tn: N = normalize(varying(turn(normalGeometry as N, iB))).toVar(), P: N = positionWorld, sc = b.land === 'canyon' ? 5 : 3.2;
    m.positionNode = Fn(() => { const q: N = place(positionGeometry, iA, vec4(iB.x, 0, 0, 1)).add(iA.xyz); (positionPrevious as N).assign(q); return q; })();
    const w: N = tn.abs().pow(4), wt: N = w.div(w.x.add(w.y).add(w.z)), off: N = varying(iA.xz.mul(0.37)), px: N = vec2(P.z, P.y.negate()).div(sc).add(off), py: N = P.xz.div(sc).add(off), pz: N = vec2(P.x, P.y.negate()).div(sc).add(off), T = (t: any, u: N): N => S(t, u).depth(3);
    const tiny = det === 1, side: N = tiny ? w.x.greaterThan(w.y.max(w.z)).select(px, w.y.greaterThan(w.z).select(py, pz)) : null; /* a cobble is a few pixels wide: one look at the photo from its main side */
    const c: N = (tiny ? T(tex.col, side) : T(tex.col, px).mul(wt.x).add(T(tex.col, py).mul(wt.y)).add(T(tex.col, pz).mul(wt.z))).toVar(), mean = (means as any)[l[0]] as [number, number, number], q: N = c.rgb.div(vec3(...mean)), nx: N = tiny ? null : T(tex.nrm, px), ny: N = tiny ? null : T(tex.nrm, py), nzz: N = tiny ? null : T(tex.nrm, pz), up: N = (v: N) => v.rg.mul(2).sub(1);
    const bump: N = tiny ? vec3(0) : vec3(0, (up as any)(nx).y, (up as any)(nx).x).mul(wt.x).add(vec3((up as any)(ny).x, 0, (up as any)(ny).y.negate()).mul(wt.y)).add(vec3((up as any)(nzz).x, (up as any)(nzz).y, 0).mul(wt.z)), n: N = normalize(tn.add(bump.mul(0.9))).toVar();
    const moss: N = sst(0.45, 0.8, n.y.add(c.a.mul(0.35)).sub(0.2)).mul(b.moss).mul(sst(0.45, 1.1, P.y)), wet: N = sst(0.4, 0.12, P.y).max(G.wet.mul(0.75)), snow: N = b.land === 'ice' ? sst(0.35, 0.6, n.y).mul(sst(0.25, 0.6, P.y)) : float(0);
    let col: N = mix(vec3(q.dot(vec3(0.3, 0.55, 0.15))), q, l[3]).mul(vec3(...b.rockTint)).mul(varying(iB.y).mul(0.4).add(0.8)); col = mix(col, vec3(0.055, 0.07, 0.018).mul(c.a.add(0.5)), moss); if (b.land === 'ice') col = mix(col, mix(vec3(0.1, 0.36, 0.5), vec3(0.55, 0.74, 0.84), c.a.mul(0.7).add(n.y.mul(0.3)).add(0.1).clamp(0, 1)), varying(sst(0.6666, 0.6668, iB.y))); /* blocks of ice left by the tide */ col = mix(col, vec3(0.8, 0.85, 0.92), snow).mul(mix(float(1), float(b.wetDark), wet)); m.colorNode = col; m.roughnessNode = mix(float(0.86), float(0.18), wet); m.aoNode = sst(-0.75, 0.5, varying((positionGeometry as N).y)).mul(0.6).add(0.4); m.normalNode = transformNormalToView(n) as N; if (near) m.emissiveNode = areaGlow(col, n);
    const d: N = varying(iA.xyz.sub(cameraPosition).length()), r: N = varying(iA.w).mul(18).add(iA.w.lessThan(SMALL_R).select(float(2), float(15))), f: N = fadeOut(d, r); m.maskNode = near ? still.lessThan(f) : still.greaterThanEqual(f).and(still.lessThan(fadeOut(d, varying(iA.w).mul(190).add(iA.w.lessThan(SMALL_R).select(float(24), float(90)))))); this.keep(m); return m;
  }
  private pooled(list: THREE.Mesh[], base: THREE.BufferGeometry, cap: number, mat: THREE.Material, name: string) { const o = list.pop(); if (o) return o; const { g } = inst(base, cap), m = new THREE.Mesh(g, mat); m.name = name; m.renderOrder = name === 'tufts' ? 3 : name === 'trees-far' ? 8 : 6; m.matrixAutoUpdate = false; g.boundingSphere = new THREE.Sphere(); this.group.add(m); return m; }
  private fill(m: THREE.Mesh, src: Float32Array, cap: number, d0: number, outer: boolean, share: number) {
    const g = m.geometry as THREE.InstancedBufferGeometry, a = g.attributes.iA as THREE.InstancedBufferAttribute, b = g.attributes.iB as THREE.InstancedBufferAttribute; let n = 0; const total = src.length / 8, keep = Math.min(share, cap / Math.max(1, total)); let acc = 0;
    for (let i = 0; i < total; i++) { acc += keep; if (acc < 1) continue; acc -= 1; const s = i * 8; for (let k = 0; k < 4; k++) { (a.array as any)[n * 4 + k] = src[s + k]; (b.array as any)[n * 4 + k] = src[s + 4 + k]; } n++; if (n >= cap) break; }
    g.instanceCount = n; a.needsUpdate = b.needsUpdate = true; const len = outer ? 512 : 128, w = outer ? 1650 : 330; g.boundingSphere!.center.set(this.host.land.path.centre(d0 + len / 2), outer ? 150 : 15, -(d0 + len / 2)); g.boundingSphere!.radius = Math.hypot(w, len / 2, outer ? 400 : 40); m.visible = n > 0;
  }
  private drop(p: Patch) { if (p.far) { p.far.visible = false; (p.outer ? this.freeOut : this.freeFar).push(p.far); } if (p.tufts) { p.tufts.visible = false; this.freeSmall.push(p.tufts); } }
  private accept(m: PlantMsg) {
    const key = (m.outer ? 'o' : 'n') + m.d0, old = this.patches.get(key); if (old) this.drop(old); const p: Patch = { d0: m.d0, outer: m.outer, trees: m.trees, rocks: m.rocks, weeds: m.weeds, far: null, tufts: null };
    if (m.trees.length) { const cap = m.outer ? OUT_CAP : FAR_CAP; p.far = this.pooled(m.outer ? this.freeOut : this.freeFar, this.farBase, cap, this.farMat, m.outer ? 'trees-far' : 'trees-far-near'); this.fill(p.far, m.trees, cap, m.d0, m.outer, Math.min(1, this.amount)); }
    if (m.small.length) { p.tufts = this.pooled(this.freeSmall, this.tuft, SMALL_CAP, this.smallMat, 'tufts'); this.fill(p.tufts, m.small, SMALL_CAP, m.d0, false, Math.min(1, this.amount)); }
    this.patches.set(key, p); this.dirty = true;
  }
  /** Sorts trees and boulders around the camera into the near and mid draw lists. */
  private gather(cam: THREE.Camera) {
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, f = this.viewPlane, R0 = (LOD.near.value * (1 + BAND)) ** 2, R1 = (LOD.mid.value * (1 + BAND)) ** 2, back = 34, R2 = 78 * 78, half = Math.tan(((cam as THREE.PerspectiveCamera).fov * Math.PI) / 360) * (cam as THREE.PerspectiveCamera).aspect * 1.12; for (const p of this.pools) p.nn = p.mn = p.cast = 0; this.casters = 0; for (const r of this.rock) r.n = 0; for (const w of this.weed) if (w) w.n = 0; const wr = LOD.weed.value + 2; const thin = Math.min(1, this.amount);
    const reach = LOD.far.value * (1 + BAND), ahead = -cz;
    for (const p of this.patches.values()) {
      if (p.far) p.far.visible = (p.far.geometry as THREE.InstancedBufferGeometry).instanceCount > 0 && p.d0 - ahead < reach; // pictures of trees beyond the view distance cost nothing
      if (p.outer) continue; const near = Math.abs(-cz - (p.d0 + 64)) - 64; if (p.tufts) p.tufts.visible = near < LOD.small.value;
      if (near < LOD.mid.value * (1 + BAND)) { const t = p.trees; let acc = 0; for (let i = 0; i < t.length; i += 8) {
        acc += thin; if (acc < 1) continue; acc -= 1; const x = t[i] - cx, y = t[i + 1] - cy, z = t[i + 2] - cz, q = x * x + y * y + z * z; if (q > R1) continue; const w = x * f.x + z * f.z; if (w < -back) continue; const P = this.pools[t[i + 6]], seen = Math.abs(x * f.z - z * f.x) < w * half + 13;
        if (q < R0 && seen && P.nn < 260) put(P.nA, P.nB, P.nn++, t, i); else if (q < R2 && this.casters < 900) { this.castFrom[this.casters] = t; this.castAt[this.casters++] = i; }
        if (seen && q > (LOD.near.value * (1 - BAND)) ** 2 && w > -8 && P.mn < 1500) put(P.mA, P.mB, P.mn++, t, i);
      } }
      if (p.weeds.length && near < wr) { const t = p.weeds; let acc = 0; for (let i = 0; i < t.length; i += 8) { const z = t[i + 2] - cz; if (z > wr) continue; if (z < -wr) break; /* they are sorted by distance */ acc += thin; if (acc < 1) continue; acc -= 1; const x = t[i] - cx; if (x * x + z * z > wr * wr) continue; const q = x * f.x + z * f.z; if (q < -4 || Math.abs(x * f.z - z * f.x) > Math.max(0, q) * half + 5) continue; const W = this.weed[t[i + 6]]; if (W && W.n < WEED_CAP[t[i + 6]]) put(W.a, W.b, W.n++, t, i); } }
      if (this.rock.length && near < 700) { const t = p.rocks; for (let i = 0; i < t.length; i += 8) { const x = t[i] - cx, z = t[i + 2] - cz, q = Math.sqrt(x * x + z * z), r = t[i + 3], k = t[i + 6] % 3, tiny = r < SMALL_R, lim = r * 18 + (tiny ? 2 : 15); if (q > (r * 190 + (tiny ? 24 : 90)) * 1.2 || x * f.x + z * f.z < -back) continue; const a = this.rock[k], b = this.rock[k + (tiny ? 6 : 3)]; if (q < lim * (1 + BAND) * 1.05 && a.n < 90) put(a.a, a.b, a.n++, t, i); if (q > lim * (1 - BAND) * 0.95 && b.n < 420) put(b.a, b.b, b.n++, t, i); } }
    }
    for (const p of this.pools) p.cast = p.nn; for (let i = 0; i < this.casters; i++) { const t = this.castFrom[i]!, o = this.castAt[i], P = this.pools[t[o + 6]]; if (P.cast < 420) put(P.nA, P.nB, P.cast++, t, o); }
    for (const p of this.pools) { p.near.instanceCount = p.nn; p.mid.instanceCount = p.mn; send(p.nA, p.cast); send(p.nB, p.cast); send(p.mA, p.mn); send(p.mB, p.mn); } for (const r of this.rock) { r.g.instanceCount = r.n; send(r.a, r.n); send(r.b, r.n); } for (const w of this.weed) if (w) { w.g.instanceCount = w.n; w.m.visible = w.n > 0; send(w.a, w.n); send(w.b, w.n); }
  }
  get waiting(): number { return this.inbox.length; }
  update(_v: View, ctx: Ctx) {
    if (!this.ready) return; if (this.view !== VIEW.now) this.lod(); const c = ctx.camera, max = this.host.hurry ? 1e9 : this.inbox.length > 24 ? 8 : 1; for (let i = 0; i < max && this.inbox.length; i++) this.accept(this.inbox.shift()!);
    c.getWorldDirection(this.viewPlane); this.viewPlane.y = 0; this.viewPlane.normalize();
    if (this.dirty || Math.abs(c.position.x - this.lastX) + Math.abs(c.position.z - this.lastZ) > 1.5 || this.lastDir.distanceToSquared(this.viewPlane) > 0.002) {
      if (Math.abs(c.position.z - this.lastZ) > 40 || this.dirty) for (const [k, p] of this.patches) if (p.d0 + (p.outer ? 512 : 128) < -c.position.z - 520 || p.d0 > -c.position.z + 3700) { this.drop(p); this.patches.delete(k); }
      this.lastX = c.position.x; this.lastZ = c.position.z; this.lastDir.copy(this.viewPlane); this.dirty = false; this.gather(c);
    }
  }
  setQuality(q: Quality, _ctx: Ctx) { this.amount = q.foliage; this.lod(); }
  private view = NaN;
  private lod() { this.view = VIEW.now; const l = treeLod(this.amount, VIEW.now); LOD.near.value = l.near; LOD.mid.value = l.mid; LOD.small.value = l.small; LOD.far.value = l.far; LOD.weed.value = weedReach(VIEW.now); this.dirty = true; }
  reset(ctx: Ctx) { if (ctx.seed !== this.seed) { this.seed = ctx.seed; this.inbox.length = 0; for (const p of this.patches.values()) this.drop(p); this.patches.clear(); } this.dirty = true; }
  bakeList() { let tris = 0, draws = 0; const parts: Record<string, number> = {}; for (const o of this.group.children as THREE.Mesh[]) { const g = o.geometry as THREE.InstancedBufferGeometry; if (!o.visible || !g.instanceCount) continue; const t = (Math.min(g.index!.count, g.drawRange.count) / 3) * g.instanceCount; tris += t; draws++; parts[o.name] = (parts[o.name] ?? 0) + t; } return { name: 'foliage', tris, draws, parts }; }
  dispose() { this.group.removeFromParent(); for (const o of this.group.children as THREE.Mesh[]) o.geometry.dispose(); for (const m of this.mats) m.dispose(); for (const t of this.targets) t.dispose(); this.atlas?.dispose(); this.bark?.dispose(); }
}
function put(a: THREE.InstancedBufferAttribute, b: THREE.InstancedBufferAttribute, n: number, t: Float32Array, i: number) { const A = a.array as Float32Array, B = b.array as Float32Array, o = n * 4; A[o] = t[i]; A[o + 1] = t[i + 1]; A[o + 2] = t[i + 2]; A[o + 3] = t[i + 3]; B[o] = t[i + 4]; B[o + 1] = t[i + 5]; B[o + 2] = t[i + 6]; B[o + 3] = t[i + 7]; }
function send(a: THREE.InstancedBufferAttribute, n: number) { if (!n) return; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
void skyIrradiance; void positionLocal; void nz;
