// The world as a mirror lying on the water would show it. A second camera stands as far below the water as the real one stands
// above it and draws boat, rider, props and shore small, with simple light and no shadows, every second frame. The water shader
// bends it with its waves. Rays that meet nothing here fall back to the sky picture.
import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, materialColor, normalWorld, output, positionWorld, select, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import type { Ctx } from './types.ts';
import { G, skyIrradiance } from './shared.ts';
import { Aside } from './warm.ts';
type N = any;
/** size of the mirror picture against the screen, and on presets that draw (nearly) every pixel */ const SHARE = 0.33, FINE = 0.5;

const LAYER = 7, SKIP = /^(water|deep|spray|Sky|Stars|tufts|steam)/, blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
const U = { tex: texture(blank) as N, vp: uniform(new THREE.Matrix4()) as N, on: uniform(0) as N };

/** What a ray from the water at `from` (metres from the camera) in direction `dir` meets: colour, and 0..1 how surely. */
export const mirrored = Fn(([from, dir]: N[]) => {
  const at = (q: N): N => { const c = U.vp.mul(vec4(q, 1)).toVar(); return vec3(c.xy.div(c.w).mul(vec2(0.5, -0.5)).add(0.5), c.w); };
  const start = cameraPosition.add(from).toVar(), near = from.length().toVar(), read = (t: N): N => { const p = at(start.add(dir.mul(t))); return U.tex.sample(p.xy.clamp(0.002, 0.998)).level(0); };
  const guess = read(near.mul(0.6).add(4)).a.toVar(), t = select(guess.greaterThan(0), guess.sub(near), near.add(30)).clamp(0.6, 900), p = at(start.add(dir.mul(t))).toVar(); const px = vec2(1).div(vec2(U.tex.size())).toVar();
  // Four soft reads round the point melt the small picture's pixels together. A random offset per pixel did that only over many pictures, and moving water never keeps one that long: it showed as dots.
  const sum = vec4(0).toVar(); for (const [x, y] of [[0.35, 0.8], [-0.8, 0.35], [-0.35, -0.8], [0.8, -0.35]]) { const q = U.tex.sample(p.xy.add(px.mul(vec2(x, y))).clamp(0.002, 0.998)).level(0).toVar(); sum.addAssign(vec4(q.rgb, 1).mul(smoothstep(10, 16, q.a))); } // what stands right before the lens, above all the own rider, is left out: bent by the wake it became a dark blotch with torn edges
  const edge = p.x.min(p.x.oneMinus()).min(p.y.min(p.y.oneMinus()));
  return vec4((sum as N).rgb.div((sum as N).a.max(1)), (sum as N).a.mul(0.25).mul(smoothstep(0, 0.04, edge)).mul(U.on));
});

export class Mirror {
  private rt = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); private cam = new THREE.PerspectiveCamera(); private plain = new Map<THREE.Material, THREE.Material>(); private list: THREE.Mesh[] = []; private kept: THREE.Material[] = []; private n = 0;
  private fwd = new THREE.Vector3(); private up = new THREE.Vector3(); private size = new THREE.Vector2(); private clear = new THREE.Color(); private black = new THREE.Color(0, 0, 0); private pick = (o: THREE.Object3D) => {
    const m = o as THREE.Mesh; if (!m.isMesh || m.userData.noMirror || SKIP.test(m.name) || !(m.layers.mask & 0b1001)) return; /* layers 0 and 3: the simple rider stands in for the full one, DECISIONS.md 22 */ const a = m.material as THREE.Material; if (Array.isArray(a) || (a.transparent && !a.alphaHash) || a.blending === THREE.AdditiveBlending) return; m.layers.enable(LAYER); this.list.push(m);
  };
  constructor() { this.cam.layers.set(LAYER); this.cam.matrixAutoUpdate = true; this.rt.texture.name = 'mirror'; }
  /** Same shape, colour and glow as the real material, lit by sun and sky without looking up any shadow or reflection. */
  private simple(src: THREE.Material): THREE.Material {
    let m = this.plain.get(src); if (m) return m; const s = src as N, b = new THREE.MeshBasicNodeMaterial({ side: src.side, vertexColors: src.vertexColors, alphaTest: src.alphaTest }) as N; b.name = 'mirrored ' + src.name; b.toneMapped = false;
    for (const k of ['color', 'map', 'positionNode', 'opacityNode']) if (s[k] !== undefined && s[k] !== null) b[k] = s[k]; const dry = positionWorld.y.greaterThan(-0.06).and(positionWorld.sub(cameraPosition).length().greaterThan(10)); /* the own rider is not drawn at all, so the shore behind shows in that place and not a stripe of bright sky */ b.maskNode = s.maskNode ? dry.and(s.maskNode) : dry;
    const base: N = s.colorNode ? vec4(s.colorNode).rgb : (materialColor as N).rgb ?? materialColor, nl = (normalWorld as N).dot(G.sunDir).mul(0.75).add(0.25).max(0), light = (skyIrradiance as N)(normalWorld).add((G.sunColor as N).mul(nl).mul(0.318));
    let col: N = base.mul(light); if (s.emissiveNode) col = col.add(vec3(s.emissiveNode)); b.colorNode = col; b.outputNode = vec4((output as N).rgb.min(8), positionWorld.sub(cameraPosition).length()); this.plain.set(src, b); return b;
  }
  /** Drawn every so many pictures: 2 or 3. */ every = 2;
  /** on = false empties the picture once and costs nothing after that. */
  render(ctx: Ctx, on: boolean, dt = 0) {
    this.fade = on && this.whole ? Math.min(1, this.fade + dt * 1.5) : on ? this.fade : 0; U.on.value = this.fade; if (!on || this.n++ % this.every) return; const r = ctx.renderer, c = ctx.camera, v = this.cam, p = c.position; if (p.y < 0.2) { U.on.value = 0; return; }
    if (this.n % 30 === 1) { this.list.length = 0; ctx.scene.traverse(this.pick); }
    r.getDrawingBufferSize(this.size); const share = ctx.quality.scale > 0.8 ? FINE : SHARE, w = Math.round(this.size.x * share), h = Math.round(this.size.y * share); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    // same place and look, mirrored at the water; the picture is a little wider so bent rays still find something
    c.getWorldDirection(this.fwd); this.up.setFromMatrixColumn(c.matrixWorld, 1); v.position.set(p.x, -p.y, p.z); v.up.set(-this.up.x, this.up.y, -this.up.z); this.fwd.y = -this.fwd.y; v.lookAt(this.fwd.add(v.position)); v.fov = Math.min(100, c.fov * 1.12); v.aspect = c.aspect; v.near = 0.3; v.far = c.far; v.updateProjectionMatrix(); v.updateMatrixWorld();
    U.vp.value.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse);
    const l = this.list, k = this.kept; for (let i = 0; i < l.length; i++) { k[i] = l[i].material as THREE.Material; l[i].material = this.simple(k[i]); }
    const target = r.getRenderTarget(), alpha = r.getClearAlpha(); r.getClearColor(this.clear as N); r.setClearColor(this.black, 0); r.setRenderTarget(this.rt); this.drawn.scene = ctx.scene; this.drawn.r = r; const a = (this.aside ??= new Aside(r)); if (this.whole) r.render(ctx.scene, v); else { a.budget(this.draw, this.hurry ? 24 : 5, this.hurry ? 400 : 2); this.clean = a.missing ? 0 : this.clean + 1; this.whole = this.clean > 1; if (this.whole && this.hurry) this.fade = 1; } r.setRenderTarget(target); r.setClearColor(this.clear, alpha);
    for (let i = 0; i < l.length; i++) l[i].material = k[i]; U.tex.value = this.rt.texture;
  }
  // Its shaders are built while the game already runs, a few milliseconds per picture; until all are there the water shows the sky picture, then the mirror fades in.
  /** Behind a cover: all at once, and no fading in. */
  hurry = false; aside: Aside | null = null; whole = false; private clean = 0; private fade = 0; private drawn = { r: null as THREE.WebGPURenderer | null, scene: null as THREE.Scene | null }; private draw = () => this.drawn.r!.render(this.drawn.scene!, this.cam);
  /** Something new stands in the scene: make the list again with the next picture. */
  look() { this.n = 0; }
  /** New map: forget the old one's materials. */
  reset() { for (const m of this.plain.values()) m.dispose(); this.plain.clear(); this.list.length = this.kept.length = 0; this.n = this.clean = this.fade = 0; this.whole = false; U.on.value = 0; }
}
