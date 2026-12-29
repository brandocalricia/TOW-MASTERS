// Shared look of everything machined: the material set, its textures, and the loader for kit models (tools/blender/hard/kit.py).
// A kit model stores one surface class per primitive (material name), sqrt(albedo) in COLOR_0.rgb, baked occlusion in COLOR_0.a and UVs in metres.
import * as THREE from 'three/webgpu';
import { uniform, attribute, texture, uv, vec2, vec3, float, mix, smoothstep, positionLocal, normalLocal, normalMap, normalView, positionViewDirection, abs, fract, max, pow, vec4, modelWorldMatrix, cameraPosition, positionGeometry, normalGeometry, normalWorld, positionWorld } from 'three/tsl';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, nightFill, rimLight, throughLight } from './shared.ts';
import { skinFx, type FxOut } from './skinfx.ts';

type N = any;
export type Surface = 'gel' | 'tint' | 'flake' | 'chrome' | 'steel' | 'plast' | 'rubber' | 'vinyl' | 'wood' | 'deck' | 'carbon' | 'glass' | 'lens' | 'rust' | 'fabric' | 'graphic' | 'skin' | 'metal' | 'poly' | 'hull' | 'hullt' | 'hullf' | 'hullr' | 'ink' | 'inkt';

// ---------- textures, made once at first use, shared by every model
const lattice = (() => { const a = new Float32Array(65536); let s = 1234567; for (let i = 0; i < 65536; i++) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; a[i] = s / 0x7fffffff; } return a; })();
const h2 = (x: number, y: number, k: number) => lattice[((x * 73 + y * 179 + k * 977) ^ (x * y * 31)) & 65535];
/** Tileable value noise: x, y in 0..1, fx, fy whole cells per tile. */
function vn(x: number, y: number, fx: number, fy: number, k = 0) {
  const X = x * fx, Y = y * fy, xi = Math.floor(X), yi = Math.floor(Y), u = X - xi, v = Y - yi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), x0 = ((xi % fx) + fx) % fx, x1 = (x0 + 1) % fx, y0 = ((yi % fy) + fy) % fy, y1 = (y0 + 1) % fy;
  const a = h2(x0, y0, k), b = h2(x1, y0, k), c = h2(x0, y1, k), d = h2(x1, y1, k); return a + (b - a) * su + (c - a + (a - b - c + d) * su) * sv;
}
const fbm = (x: number, y: number, fx: number, fy: number, o: number, k = 0) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * vn(x, y, fx << i, fy << i, k + i); a *= 0.5; } return s / (1 - 0.5 ** o); };
function cells(x: number, y: number, f: number, k = 0) {
  const X = x * f, Y = y * f, xi = Math.floor(X), yi = Math.floor(Y); let d1 = 9, d2 = 9;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = ((xi + i) % f + f) % f, cy = ((yi + j) % f + f) % f, dx = xi + i + h2(cx, cy, k) - X, dy = yi + j + h2(cx, cy, k + 7) - Y, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return Math.sqrt(d2) - Math.sqrt(d1);
}
function dataTex(size: number, px: Uint8Array<ArrayBuffer>) {
  const t = new THREE.DataTexture(px, size, size, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** rgb = normal, a = the height itself. */
function reliefTex(size: number, amp: number, h: (x: number, y: number) => number) {
  const H = new Float32Array(size * size), px = new Uint8Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, dx = (H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size]) * amp, dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * amp, l = 1 / Math.hypot(dx, dy, 1);
    px[i * 4] = (0.5 - dx * l * 0.5) * 255; px[i * 4 + 1] = (0.5 - dy * l * 0.5) * 255; px[i * 4 + 2] = (0.5 + l * 0.5) * 255; px[i * 4 + 3] = Math.max(0, Math.min(1, H[i])) * 255;
  }
  return dataTex(size, px);
}
let texCache: ReturnType<typeof makeTextures> | null = null;
function makeTextures() {
  const g = new Uint8Array(512 * 512 * 4);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4, u = x / 512, v = y / 512; g[i] = fbm(u, v, 4, 4, 5) * 255; g[i + 1] = fbm(u, v, 32, 32, 3, 9) * 255; g[i + 2] = fbm(u, v, 48, 3, 3, 21) * 255; g[i + 3] = Math.pow(1 - Math.abs(vn(u, v, 6, 180, 40) * 2 - 1), 6) * vn(u, v, 9, 7, 50) * 255; }
  return {
    /** r = blotches, g = fine grain, b = vertical streaks, a = scratches along u */
    grunge: dataTex(512, g),
    vinyl: reliefTex(256, 1.6, (x, y) => Math.min(1, cells(x, y, 26) * 1.6) * 0.8 + vn(x, y, 64, 64, 3) * 0.2),
    weave: reliefTex(128, 2.2, (x, y) => { const X = x * 8, Y = y * 8, xi = Math.floor(X), yi = Math.floor(Y), over = ((xi + yi) & 3) < 2, f = over ? X - xi : Y - yi, l = over ? Y : X; return (over ? 0.55 : 0.3) + 0.4 * Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2)) + 0.05 * vn(l / 8, f, 8, 24, 2); }),
    cloth: reliefTex(128, 1.6, (x, y) => { const a = Math.sin(x * Math.PI * 32), b = Math.sin(y * Math.PI * 32); return 0.5 + 0.3 * ((Math.floor(x * 16) + Math.floor(y * 16)) & 1 ? Math.abs(a) : Math.abs(b)) + 0.2 * vn(x, y, 32, 32, 5); }),
    wood: reliefTex(512, 1.4, (x, y) => { const w = fbm(x, y, 2, 5, 3, 60) * 0.32, r = (y + w) * 9, k = r - Math.floor(r); return 0.72 * (1 - Math.pow(Math.abs(k * 2 - 1), 3) * 0.55) * (0.72 + 0.28 * vn(x, y, 6, 150, 61)) + 0.28 * fbm(x, y, 3, 60, 3, 62); }),
    /** one tile = 0.22 m: four foam planks along u with micro ribs */
    deck: reliefTex(256, 2.4, (x, y) => { const p = (y * 4) % 1, gr = Math.min(1, Math.min(p, 1 - p) / 0.05); return gr * (0.75 + 0.12 * Math.sin(y * 4 * Math.PI * 2 * 6)) + 0.1 * vn(x, y, 90, 90, 71); }),
  };
}
export const hardTextures = () => (texCache ??= makeTextures());

// ---------- materials
/** How strongly lamps, dials and neon glow. Follows night by itself. */
const glow = mix(float(0.55), float(5), G.night) as N;
export interface Look { tint?: THREE.Color; /** 0 showroom, 1 wreck */ wear?: number; /** boat: stains around the waterline */ waterline?: boolean; graphic?: THREE.Texture; /** moving picture, see skinfx.ts */ fx?: string; /** length / width of the picture */ aspect?: number; wrap?: Wrap }
/** Puts a picture on things that have no printed deck, by projecting it from above and from the sides. */
export interface Wrap { /** box of the painted part in model space */ lo: THREE.Vector3; hi: THREE.Vector3; /** surfaces that take it */ on: Surface[]; /** only where the model is painted in this colour or in the tint; none = everywhere */ only?: THREE.Color; /** sides and top use separate halves of the picture, and the sides are fitted to the height */ split?: boolean; /** colour of the lettering on a painted hull */ ink?: THREE.Color; rough?: number; metal?: number; coat?: number }
export type MatSet = ((s: Surface) => THREE.Material) & { tint: THREE.Color; dispose(): void };

/** Builds materials on demand for one machine. Colours and wear are uniforms, so all machines share the same compiled shaders. */
export function materialSet(look: Look = {}): MatSet {
  const T = hardTextures(), tintU = uniform((look.tint ?? new THREE.Color(0xff5a1f)).clone()), wearU = uniform(look.wear ?? 0.08) as N, made = new Map<Surface, THREE.Material>();
  const c4 = attribute('color', 'vec4') as N, alb = c4.rgb.mul(c4.rgb) as N, ao = c4.a as N, laid = (c4.a.mul(127.5).add(0.25).fract() as N).greaterThan(0.5).select(1, 0) as N, kind = (attribute('aS', 'vec4') as N).x as N, outer = (attribute('aS', 'vec4') as N).yz as N, U = uv() as N, tx = (t: THREE.Texture, u: N) => texture(t, u) as N, shade = mix(float(0.6), float(1), ao) as N;
  const nm = (t: THREE.Texture, u: N, k: number) => normalMap(tx(t, u), vec2(k, k) as N) as N;
  const grime = (m: THREE.MeshStandardNodeMaterial, col: N, rough: N) => {
    let c = col, r = rough;
    if (look.waterline) { // scum line, drip streaks and salt just above the water, never a clean plastic hull
      const p = positionLocal as N, side = float(1).sub(abs((normalLocal as N).y)), g = tx(T.grunge, vec2(p.z.mul(0.33), p.y.mul(0.9))), st = tx(T.grunge, vec2(p.z.mul(0.55), p.y.mul(0.12))).b;
      const low = (smoothstep(-0.04, 0.34, p.y.add(g.r.sub(0.5).mul(0.22))) as N).oneMinus().mul(0.55).add((smoothstep(0.62, 0.8, st) as N).mul((smoothstep(0.1, 0.85, p.y) as N).oneMinus()).mul(0.35)).mul(side).mul(wearU.mul(1.3).add(0.16)).clamp(0, 0.85);
      c = mix(c, vec3(0.16, 0.135, 0.075), low); r = mix(r, float(0.75), low);
    }
    m.colorNode = c.mul(shade); m.roughnessNode = r.mul(mix(float(1), float(0.55), G.wet)); m.aoNode = ao; m.emissiveNode = (rimLight as N)(normalWorld, positionWorld).mul(ao).mul(0.4).add((nightFill as N)(c.mul(shade), normalWorld, positionWorld)); return m;
  };
  // ---- skins
  const A = uniform(look.aspect ?? 3.3) as N, half = (v: N, second: number) => v.clamp(0.006, 0.994).mul(0.5).add(second * 0.5) as N;
  /** colour and extras of the printed deck of a board */
  const deckArt = (): FxOut => { const u = U.x as N, low = (U.y as N).greaterThan(0.5).select(0.5, 0) as N, y = (U.y as N).sub(low).mul(2) as N, art = (o?: N) => tx(look.graphic!, o ? vec2(u.add(o.x.div(A)).clamp(0.002, 0.998), y.add(o.y).clamp(0.006, 0.994).mul(0.5).add(low)) : U).rgb as N; return look.fx ? skinFx(look.fx, vec2(u.mul(A), y), u, T.grunge, art) : { col: art() }; };
  const wrapped = (): FxOut => {
    const w = look.wrap!, L = w.hi.z - w.lo.z, Wd = L / (look.aspect ?? 3.3), p = positionGeometry as N, u = (float(w.hi.z).sub(p.z).div(L)) as N, my = (w.lo.y + w.hi.y) / 2, fold = (v: N) => abs(fract(v.mul(0.5).add(0.5)).mul(2).sub(1)).oneMinus() as N;
    const nl = normalGeometry as N, port = nl.x.lessThan(0) as N, us = (w.split ? u : port.select(u.oneMinus(), u)) as N, top = vec2(u, w.split ? p.x.sub(w.lo.x).div(w.hi.x - w.lo.x) : fold(p.x.div(Wd).add(0.5))) as N, side = vec2(us, w.split ? float(w.hi.y).sub(p.y).div(w.hi.y - w.lo.y) : fold(float(my).sub(p.y).div(Wd).add(0.5))) as N, end = vec2(p.x.div(L).add(0.5), side.y) as N;
    const k0 = pow(abs(nl), vec3(6)) as N, k = k0.div(k0.x.add(k0.y).add(k0.z)).toVar() as N, read = (c: N, o: N | undefined, h: number) => tx(look.graphic!, vec2((o ? c.x.add(o.x.div(A)) : c.x).clamp(0.002, 0.998), half(o ? c.y.add(o.y) : c.y, h))).rgb as N;
    const art = (o?: N) => (w.split ? read(top, o, 1).mul(k.y).add(read(side, o, 0).mul(k.x.add(k.z))) : read(top, o, 0).mul(k.y).add(read(side, o, 0).mul(k.x)).add(read(end, o, 0).mul(k.z))) as N;
    if (!look.fx) return { col: art() }; const c = k.y.greaterThan(0.5).select(top, k.x.greaterThan(k.z).select(side, end)) as N; return skinFx(look.fx, vec2(c.x.mul(A), c.y), c.x, T.grunge, art);
  };
  /** where the wrap goes: 1 painted, 0 as built */
  const where = (tinted: N, cloth = false) => (look.wrap!.only ? max(tinted, smoothstep(0.2, 0.1, (cloth ? c4.rgb.div(max(c4.r, max(c4.g, c4.b)).max(0.01)) : alb.sqrt()).sub(vec3(Math.sqrt(look.wrap!.only.r), Math.sqrt(look.wrap!.only.g), Math.sqrt(look.wrap!.only.b))).length())) : float(1)) as N;
  /** Lays the skin over a finished material. */
  const dress = <M extends THREE.MeshStandardNodeMaterial>(m: M, k: N, s: FxOut): M => {
    const w = look.wrap, sh = shade as N; m.colorNode = mix(m.colorNode as N, s.col.mul(sh), k) as N; const r = s.rough ?? (w?.rough === undefined ? null : float(w.rough)), me = s.metal ?? (w?.metal === undefined ? null : float(w.metal)); if (r) m.roughnessNode = mix(m.roughnessNode as N, r.mul(mix(float(1), float(0.55), G.wet)), k) as N; if (me) m.metalnessNode = mix((m.metalnessNode as N) ?? float(0), me, k) as N;
    if (w?.coat !== undefined && 'clearcoatNode' in m) (m as N).clearcoatNode = mix((m as N).clearcoatNode, float(w.coat), k); if (s.glow) m.emissiveNode = (m.emissiveNode as N).add(s.glow.mul(k).mul(ao)); if (s.bump) m.normalNode = normalMap(vec3(s.bump.mul(k).mul(0.5).add(0.5), 1) as N, vec2(1, 1) as N) as N; return m;
  };
  const paint = (base: N, rough: number, sparkle = 0) => {
    const m = new THREE.MeshPhysicalNodeMaterial(), g = tx(T.grunge, U.mul(0.45)), f = tx(T.grunge, U.mul(3.1)), sc = f.a.mul(wearU).mul(0.6);
    grime(m, base.mul(float(1).sub(g.r.sub(0.5).mul(wearU).mul(0.35))).add(sc.mul(0.12)), float(rough).add(g.r.mul(wearU).mul(0.3)));
    m.clearcoatNode = float(1).sub(wearU.mul(0.6)) as N; m.clearcoatRoughnessNode = float(0.035).add(sc.mul(0.5)).add(wearU.mul(g.g).mul(0.25)) as N; m.metalnessNode = float(sparkle * 0.75);
    if (sparkle) { m.normalNode = normalMap(vec3(tx(T.grunge, U.mul(9)).g, tx(T.grunge, U.mul(9).add(0.37)).g, 1) as N, vec2(0.55, 0.55) as N) as N; m.clearcoatNormalNode = normalView as N; }
    return m;
  };
  const std = (rough: N, metal: number, col: N = alb) => { const m = new THREE.MeshStandardNodeMaterial(); grime(m, col, rough); m.metalnessNode = float(metal); return m; };
  const fres = () => float(1).sub(abs((normalView as N).dot(positionViewDirection)).clamp(0, 1)) as N;
  const build = (s: Surface): THREE.Material => { const m = plain(s), w = look.wrap; if (!w?.on.includes(s) || !look.graphic) return m; dress(m as THREE.MeshStandardNodeMaterial, w.split ? outer.x : where(s === 'gel' ? kind : float(0), s === 'fabric'), wrapped()); if (w.ink) (m as N).colorNode = mix((m as N).colorNode, vec3(uniform(w.ink) as N), outer.y); return m; };
  const plain = (s: Surface): THREE.Material => {
    const g = tx(T.grunge, U.mul(0.8));
    switch (s) {
      case 'gel': return paint(alb.mul(mix(vec3(1), tintU as N, kind)), 0.42);
      case 'flake': return paint(alb.mul(tintU), 0.32, 1);
      case 'metal': return std(mix(float(0.06).add(g.r.mul(g.r).mul(wearU).mul(0.7)).add(g.g.mul(0.03)), float(0.27).add(tx(T.grunge, U.mul(vec2(1.2, 2.4))).a.mul(0.22)).add(g.r.mul(0.16)), kind), 1);
      case 'poly': { const m = std(mix(float(0.44).add(g.r.mul(0.16)), float(0.78).add(g.r.mul(0.15)), kind), 0, alb.mul(mix(float(1), g.g.mul(0.3).add(0.85), kind))); m.normalNode = nm(T.vinyl, U.mul(16), 0.14); return m; }
      case 'vinyl': { const m = std(float(0.44).add(tx(T.vinyl, U.mul(9)).a.oneMinus().mul(0.25)), 0, alb.mul(g.r.mul(0.12).add(0.94))); m.normalNode = nm(T.vinyl, U.mul(9), 0.3); return m; }
      case 'fabric': { const wv = tx(T.cloth, U.mul(6)).a, m = std(float(0.92), 0, alb.mul(wv.mul(0.9).add(0.42)).mul(g.r.mul(0.5).add(0.75)).mul(tx(T.grunge, U.mul(2.4)).b.mul(0.3).add(0.85))); m.normalNode = nm(T.cloth, U.mul(6), 1.3); /* threads of 1 cm: finer ones melt into a flat colour at riding distance */ m.colorNode = (m.colorNode as N).add(alb.mul(fres().pow(3)).mul(0.6)); if (!look.wrap) m.emissiveNode = (m.emissiveNode as N).add(alb.mul((throughLight as N)(normalWorld, positionWorld, float(0.8)))); /* padding under a skin lets no light through */ return m; }
      case 'wood': { const wu = U.mul(vec2(1.25, 2.6)), w = tx(T.wood, wu), m = std(float(0.55).sub(w.a.mul(0.15)).add(wearU.mul(0.3)), 0, alb.mul(w.a.mul(1.15).add(0.32)).mul(g.r.mul(0.4).add(0.8))); m.normalNode = nm(T.wood, wu, 0.35); return m; }
      case 'deck': { const du = U.div(0.22), d = tx(T.deck, du), m = std(float(0.86), 0, alb.mul(mix(float(0.22), float(1), smoothstep(0.35, 0.72, d.a))).mul(g.r.mul(0.25).add(0.87))); m.normalNode = nm(T.deck, du, 0.55); return m; }
      case 'carbon': {
        const m = new THREE.MeshPhysicalNodeMaterial(), wu = U.div(0.024); grime(m, alb.mul(tx(T.weave, wu).a.mul(1.5).add(0.25)), float(0.42)); m.metalnessNode = float(0.35); m.clearcoatNode = float(1); m.clearcoatRoughnessNode = float(0.04); m.normalNode = nm(T.weave, wu, 0.55); m.clearcoatNormalNode = normalView as N; return m;
      }
      case 'skin': { const m = std(float(0.34).add(g.g.mul(0.2)), 0, alb.mul(g.r.mul(0.35).add(0.82))); m.normalNode = nm(T.vinyl, U.mul(5), 0.22); return m; }
      case 'rust': {
        const p = tx(T.grunge, U.mul(0.62)), q = tx(T.grunge, U.mul(2.7)), n = p.r.mul(0.62).add(q.r.mul(0.38)), lowY = look.waterline ? (smoothstep(0.02, 0.75, (positionLocal as N).y) as N).oneMinus().mul(0.16) : float(0) as N;
        const k = smoothstep(0.55, 0.61, n.add(lowY).add(ao.oneMinus().mul(0.14)).add(wearU.mul(0.1).sub(0.1))) as N, edge = (smoothstep(0.46, 0.57, n.add(lowY)) as N).mul(k.oneMinus());
        const ru = mix(vec3(0.085, 0.03, 0.014), vec3(0.36, 0.125, 0.032), q.g.mul(0.75).add(p.g.mul(0.35)).clamp(0, 1)), m = std(mix(float(0.5).add(q.g.mul(0.2)), float(0.93), k), 0, mix(mix(alb.mul(q.r.mul(0.3).add(0.8)), alb.mul(vec3(0.62, 0.4, 0.25)), edge.mul(0.7)), ru, k));
        m.normalNode = normalMap(vec3(mix(float(0.5), q.g, k.mul(0.5)), mix(float(0.5), tx(T.grunge, U.mul(2.7).add(0.41)).g, k.mul(0.5)), 1) as N, vec2(0.9, 0.9) as N) as N; return m;
      }
      case 'glass': { const m = new THREE.MeshPhysicalNodeMaterial(); m.colorNode = alb.mul(0.6); m.roughnessNode = float(0.04); m.metalnessNode = float(0); m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.forceSinglePass = true; m.opacityNode = mix(float(0.34), float(0.92), fres().pow(3)); return m; }
      case 'lens': { const m = new THREE.MeshStandardNodeMaterial(); m.colorNode = alb.mul(0.5); m.roughnessNode = float(0.18); m.emissiveNode = alb.mul(glow); return m; }
      default: return build(GROUP[s]![0]);
      case 'graphic': { const m = new THREE.MeshPhysicalNodeMaterial(); const f = look.graphic ? deckArt() : { col: vec3(0.5) as N } as FxOut; grime(m, f.col.mul(alb), f.rough ?? float(0.4)); if (f.metal) m.metalnessNode = f.metal; if (f.glow) m.emissiveNode = (m.emissiveNode as N).add(f.glow.mul(ao)); if (f.bump) m.normalNode = normalMap(vec3(f.bump.mul(0.5).add(0.5), 1) as N, vec2(1, 1) as N) as N; /* satin top sheet: under a full varnish the bright sky turned every dark print grey */ m.specularIntensityNode = float(0.45); m.clearcoatNode = float(0.35); m.clearcoatRoughnessNode = float(0.12).add(tx(T.grunge, U.mul(3)).a.mul(0.15)) as N; return m; }
    }
  };
  // Lettering, stripes and pads lie 3 mm above the surface below. Simpler hulls and coarse depth far away would swallow that, so the gap grows a little with distance.
  const reach = (modelWorldMatrix as N).mul(vec4(positionGeometry as N, 1)).xyz.distance(cameraPosition) as N, lifted = (positionGeometry as N).add((normalGeometry as N).mul(laid).mul(reach.mul(0.00045).min(0.014)));
  const get = ((s: Surface) => { let m = made.get(s); if (!m) { m = build(s); (m as THREE.NodeMaterial).positionNode = lifted; m.name = s; made.set(s, m); } return m; }) as MatSet;
  get.tint = tintU.value as THREE.Color; get.dispose = () => { for (const m of made.values()) m.dispose(); made.clear(); }; return get;
}

// ---------- models
/** Close relatives share one draw: [material, tinted or second kind, outer skin that a boat's paint scheme covers, lettering on it]. The three numbers are the per-vertex switch aS. */
const GROUP: Partial<Record<Surface, [Surface, number, number?, number?]>> = { hull: ['gel', 0, 1], hullt: ['gel', 1, 1], hullf: ['flake', 0, 1], hullr: ['rust', 0, 1], ink: ['gel', 0, 0, 1], inkt: ['gel', 1, 0, 1], flake: ['flake', 0], rust: ['rust', 0], gel: ['gel', 0], tint: ['gel', 1], chrome: ['metal', 0], steel: ['metal', 1], plast: ['poly', 0], rubber: ['poly', 1] };
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = new Map<string, Promise<THREE.Group>>();
/** `boats/skiff`, `rides/couch`: raw nodes from public/models, fetched once. */
export function loadKit(path: string): Promise<THREE.Group> {
  let p = files.get(path); if (!p) { p = loader.loadAsync(`${import.meta.env.BASE_URL}models/${path}.glb`).then((g) => g.scene as unknown as THREE.Group); p.catch(() => files.delete(path)); files.set(path, p); } return p;
}
const MOVING = /^(prop|wheel|tail|jaw|key|spin|sway|fin)\d*/;
function kindOf(g: THREE.BufferGeometry, k: Surface): Surface { const e = GROUP[k]; if (!e) return k; if (!g.attributes.aS) { const n = g.attributes.position.count, q = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { q[i * 4] = e[1] * 255; q[i * 4 + 1] = (e[2] ?? 0) * 255; q[i * 4 + 2] = (e[3] ?? 0) * 255; } g.setAttribute('aS', new THREE.BufferAttribute(q, 4, true)); } return e[0]; }
export interface Assembly { group: THREE.Group; node(name: string): THREE.Object3D | undefined; /** 0 close up, 1 from the chase camera, 2 far away. Rides only have level 0 shown. */ setLod(level: 0 | 1 | 2): void; dispose(): void }
/** Fills the cockpit opening in the depth buffer only, after everything solid and before the water: lake water behind it is never drawn inside the boat. */
const lidMat = (() => { let m: THREE.MeshBasicNodeMaterial | null = null; return () => { if (!m) { m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); m.colorWrite = false; m.name = 'cockpit lid'; } return m; }; })();
/** Casts the shadow of the whole machine in one draw and leaves no mark in the picture. */
const casterMat = (() => { let m: THREE.MeshBasicNodeMaterial | null = null; return () => { if (!m) { m = new THREE.MeshBasicNodeMaterial({ fog: false }); m.colorWrite = false; m.depthWrite = false; m.name = 'shadow caster'; } return m; }; })();
/** Picks the wanted nodes, bakes them together by surface, keeps moving parts and marker empties as their own objects. */
export function assemble(src: THREE.Group, mats: MatSet, want: (name: string) => boolean = () => true, place?: (name: string, m: THREE.Matrix4) => void, alias?: (surface: string) => string | undefined, oneShadow = false): Assembly {
  type Piece = { g: THREE.BufferGeometry; far: (THREE.BufferAttribute | null)[] };
  const group = new THREE.Group(), named = new Map<string, THREE.Object3D>(), pile = new Map<string, Piece[]>(), geos: THREE.BufferGeometry[] = [], mtx = new THREE.Matrix4(), levels: { m: THREE.Mesh; lv: (THREE.BufferGeometry | null)[] }[] = [];
  const mesh = (g: THREE.BufferGeometry, k: string) => { const m = new THREE.Mesh(g, mats(k as Surface)); m.name = k; m.castShadow = k !== 'glass' && !oneShadow; m.receiveShadow = true; if (k === 'glass') m.renderOrder = 5; return m; };
  /** Same vertices, other triangles: joins the index lists of one level. */
  const levelOf = (l: Piece[], full: THREE.BufferGeometry, lv: number) => { let n = 0, off = 0; for (const p of l) n += p.far[lv]?.count ?? 0; if (!n) return null; const ix = new Uint32Array(n); let q = 0; for (const p of l) { const a = p.far[lv]; if (a) for (let i = 0; i < a.count; i++) ix[q++] = a.getX(i) + off; off += p.g.attributes.position.count; } const g = new THREE.BufferGeometry(); for (const k of Object.keys(full.attributes)) g.setAttribute(k, full.attributes[k]); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
  const emit = (l: Piece[], k: string, to: THREE.Object3D) => {
    const g = l.length > 1 ? mergeGeometries(l.map((p) => p.g))! : l[0].g; if (g !== l[0].g || to === group) geos.push(g); const m = mesh(g, k), lv: (THREE.BufferGeometry | null)[] = [g, g, g]; to.add(m);
    if (l.some((p) => p.far.length)) for (const i of [0, 1]) { lv[i + 1] = i && to !== group ? null : levelOf(l, g, i); if (lv[i + 1]) geos.push(lv[i + 1]!); } // wheel and propeller are gone in the farthest version
    levels.push({ m, lv }); return lv;
  };
  src.updateMatrixWorld(true);
  const meshesOf = (o?: THREE.Object3D) => { const l: THREE.Mesh[] = []; o?.traverse((c) => { if ((c as THREE.Mesh).isMesh) l.push(c as THREE.Mesh); }); return l; };
  for (const o of src.children) {
    if (o.name.includes('__') || !want(o.name)) continue;
    const parts = meshesOf(o), far = [1, 2].map((i) => src.children.find((c) => c.name === `${o.name}__${i}`)), known = far.some(Boolean), farMeshes = far.map(meshesOf);
    const pieceOf = (p: THREE.Mesh, g: THREE.BufferGeometry): Piece => ({ g, far: known ? farMeshes.map((l) => (l.find((x) => (x.material as THREE.Material).name === (p.material as THREE.Material).name)?.geometry.index as THREE.BufferAttribute) ?? null) : [] });
    mtx.copy(o.matrix); place?.(o.name, mtx);
    if (o.name === 'lid') { const g = parts[0].geometry.clone().applyMatrix4(mtx), m = new THREE.Mesh(g, lidMat()); geos.push(g); m.name = 'lid'; m.renderOrder = 4; m.userData.fx = true; group.add(m); continue; }
    if (!parts.length || MOVING.test(o.name)) {
      const h = new THREE.Object3D(); h.name = o.name; h.userData = { ...o.userData }; mtx.decompose(h.position, h.quaternion, h.scale); group.add(h); named.set(o.name, h);
      const own = new Map<string, Piece[]>(); for (const p of parts) { const k = kindOf(p.geometry, (p.material as THREE.Material).name as Surface); if (!own.has(k)) own.set(k, []); own.get(k)!.push(pieceOf(p, p.geometry)); }
      for (const [k, l] of own) emit(l, k, h);
    } else for (const p of parts) { const k = alias?.((p.material as THREE.Material).name) ?? kindOf(p.geometry, (p.material as THREE.Material).name as Surface), g = p.geometry.clone().applyMatrix4(mtx); if (!pile.has(k)) pile.set(k, []); pile.get(k)!.push(pieceOf(p, g)); }
  }
  const solid: THREE.BufferGeometry[] = [];
  for (const [k, l] of pile) { const lv = emit(l, k, group), q = lv[1] ?? lv[0]!; if (oneShadow && k !== 'glass') { const b = new THREE.BufferGeometry(); b.setAttribute('position', q.attributes.position); b.setIndex(q.index); solid.push(b); } for (const p of l) if (l.length > 1) p.g.dispose(); }
  if (solid.length) { const g = mergeGeometries(solid)!; geos.push(g); const m = new THREE.Mesh(g, casterMat()); m.castShadow = true; m.name = 'shadow'; m.userData.fx = true; group.add(m); }
  let cur = 0;
  return { group, node: (n) => named.get(n), setLod(l) { if (l === cur) return; /* same object, other triangles: hiding and showing objects would leave them without a last position and smear for a frame */ for (const { m, lv } of levels) { m.visible = !!lv[l]; if (lv[l]) m.geometry = lv[l]!; } cur = l; }, dispose() { group.removeFromParent(); for (const g of geos) g.dispose(); } };
}
