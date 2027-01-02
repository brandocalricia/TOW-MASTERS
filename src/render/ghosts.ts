// The other riders of an online ride, as see-through bodies with a soft outline.
// They are drawn into a small picture of their own first, with their own depth: so only the nearest surface of each is ever seen, and the outline follows
// the real shape. One rectangle in the scene then lays that picture over the ride. It is tested against the depth of the world but writes none, so water, light
// rays, contact shading, mirror and shadows never learn that somebody is there. Without other riders nothing is drawn and nothing is worked out.
import * as THREE from 'three/webgpu';
import { Discard, Fn, If, attribute, cameraFar, cameraNear, cameraWorldMatrix, cos, cross, float, floor, int, ivec2, length, luminance, max, mix as mix_, mrt, normalView, normalize, positionGeometry, positionView, select, sin, smoothstep, texture, transformNormalToView, uniform, uniformArray, varying as varying_, vec2 as vec2_, vec3 as vec3_, vec4 as vec4_, viewZToPerspectiveDepth } from 'three/tsl';
import type { Ctx, Ghost, RenderModule, View } from './types.ts';
import { DENSE, G, skyIrradiance } from './shared.ts';
import { GhostBody } from './rider/ghostBody.ts';
import { covering, ease, nameShare, shares, toward, want, type Seen, type Shares } from './ghostFade.ts';
type N = any; const varying = varying_ as N, vec2 = vec2_ as N, vec3 = vec3_ as N, vec4 = vec4_ as N, mix = mix_ as N;

const MOST = 3, RING = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
/** What a picture point belongs to: rider number times four, plus one of these. */ const BODY = 1, BOAT = 2, ROPE = 3;

/** Values that belong to the thing being drawn, so that all of them share one material. */
const own = (first: N, set: (u: N, b: GhostBody, o: THREE.Object3D) => void): N => (uniform(first) as N).onObjectUpdate(({ object }: N, self: N) => { const b = object?.userData.ghost as GhostBody | undefined; if (b) set(self, b, object); });
/** Direction seen from the camera, distance, who and what; and beside it the plain colour. */
function shape(m: THREE.NodeMaterial, what: N, n: N) {
  const who = own(0, (u, _b, o) => { u.value = o.userData.nr; }), nv = normalize(n) as N; m.lights = false; m.fog = false; m.side = THREE.DoubleSide; (m as N).colorNode = vec4(varying(attribute('color', 'vec3') as N), 1);
  (m as N).mrtNode = mrt({ output: vec4(nv.x, nv.y, positionView.z.negate(), who.mul(4).add(what)), plain: vec4(varying(attribute('color', 'vec3') as N), 1) }); return m;
}
function materials(): [THREE.NodeMaterial, THREE.NodeMaterial] {
  const body = new THREE.MeshBasicNodeMaterial(), craft = new THREE.MeshBasicNodeMaterial(); body.name = 'ghost body'; craft.name = 'ghost boat'; shape(body, float(BODY), normalView);
  const v3 = (k: 'from' | 'to' | 'eye') => own(new THREE.Vector3(), (u, b) => { u.value.copy(b.rope[k]); }), from = v3('from'), to = v3('to'), eye = v3('eye'), sag = own(0, (u, b) => { u.value = b.rope.sag; }), wave = own(0, (u, b) => { u.value = b.rope.wave; }), rope: N = attribute('part', 'float'), p: N = positionGeometry, t = p.x;
  const along = to.sub(from), d: N = normalize(along), u: N = normalize(cross(d, vec3(0, 1, 0))), w: N = cross(u, d), arch = t.mul(float(1).sub(t)), c: N = from.add(along.mul(t)).add(vec3(0, -4, 0).mul(sag).mul(arch)).add(u.mul(sin(t.mul(24).sub((G.time as N).mul(38))).mul(wave).mul(arch))), out: N = u.mul(cos(p.y)).add(w.mul(sin(p.y)));
  craft.positionNode = select(rope.greaterThan(0.5), c.add(out.mul(max(float(0.0065), length(c.sub(eye)).mul(0.0011).min(0.06)))), p) as N;
  const n = varying(select(rope.greaterThan(0.5), out, attribute('normal', 'vec3') as N)) as N; shape(craft, select(varying(rope).greaterThan(0.5), float(ROPE), float(BOAT)), transformNormalToView(n)); return [body, craft];
}

/** Lays the picture of the ghosts over the scene. */
class Overlay {
  readonly rt = new THREE.RenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  /** colour and share of the rope */ readonly tint = Array.from({ length: MOST }, () => new THREE.Vector4()); /** inside and outline of the body, inside and outline of the boat */ readonly share = Array.from({ length: MOST }, () => new THREE.Vector4());
  readonly rect = uniform(new THREE.Vector4()) as N; readonly lens = uniform(new THREE.Vector2(1, 1)) as N; readonly solid = uniform(0) as N; readonly wide = uniform(1.6) as N; readonly mesh: THREE.Mesh;
  constructor() {
    this.rt.textures[0].name = 'output'; this.rt.textures[1].name = 'plain'; this.rt.textures[1].type = THREE.UnsignedByteType; const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); m.name = 'ghosts'; m.lights = false;
    const A: N = texture(this.rt.textures[0]), P: N = texture(this.rt.textures[1]), tint: N = uniformArray(this.tint, 'vec4'), share: N = uniformArray(this.share, 'vec4'), q: N = positionGeometry, at: N = mix(this.rect.xy, this.rect.zw, q.xy); // corners of the rectangle, -1..1 on the screen
    m.positionNode = vec3(at.div(this.lens), -1) as N; const place: N = varying(at.mul(vec2(0.5, -0.5)).add(0.5)), size: N = vec2(A.size()), cell: N = floor(place.mul(size)).toVar(), read = (x: number, y: number): N => A.load(ivec2(cell.add(vec2(x, y).mul(this.wide).round()).clamp(vec2(0), size.sub(1)))).toVar();
    /** who, distance, how much of the ring belongs to the same thing, and how much of it lies deeper */
    const pick: N = Fn(() => {
      const c = read(0, 0), ring = RING.map(([x, y]) => read(x, y)), who = c.a.toVar(), far = c.b.toVar(), same = float(0).toVar(), deep = float(0).toVar(); If(who.lessThan(0.5), () => { for (const r of ring) If(r.a.greaterThan(0.5).and(who.lessThan(0.5).or(r.b.lessThan(far))), () => { who.assign(r.a); far.assign(r.b); }); });
      If(who.lessThan(0.5), () => { Discard(); }); const step = far.mul(0.012).add(0.16); for (const r of ring) If(r.a.sub(who).abs().lessThan(0.5), () => { same.addAssign(0.125); deep.addAssign(smoothstep(step, step.mul(2.5), r.b.sub(far)).mul(0.125)); });
      return vec4(who, far, same, deep);
    })().toVar('ghostPick');
    m.depthNode = viewZToPerspectiveDepth(pick.y.negate(), cameraNear, cameraFar) as N;
    const look: N = Fn(() => {
      const c = read(0, 0), inside = c.a.greaterThan(0.5).select(float(1), float(0)).toVar(), nr = int(floor(pick.x.div(4)).add(0.1)), kind = pick.x.sub(floor(pick.x.div(4)).mul(4)), T = tint.element(nr).toVar(), S = share.element(nr).toVar(), craft = kind.greaterThan(1.5), rope = kind.greaterThan(2.5);
      const n = vec3(c.xy, float(1).sub(c.xy.dot(c.xy)).max(0).sqrt()).toVar(), nw = normalize((cameraWorldMatrix as N).mul(vec4(n, 0)).xyz) as N, sky = (skyIrradiance as N)(vec3(0, 1, 0)).toVar(), sun = vec3(G.sunColor as N), level = max(luminance(sky.mul(0.8).add(sun.mul(0.12))), (G.night as N).mul(0.3).add(0.08)).toVar(); // by night they glow a little, or nobody would see them
      // a light line just inside the shape and a dark one just outside: one of the two stands out on any background
      const part = pick.z.toVar(), rim = float(1).sub(n.z).pow(2), inner = smoothstep(0.85, 0.55, part).max(smoothstep(0.2, 0.5, pick.w).mul(0.4)).mul(inside).toVar(), outer = smoothstep(0, 0.13, part).mul(inside.oneMinus()).toVar();
      const base = select(rope, T.w, select(craft, S.z, S.x)), str = select(rope, float(0), select(craft, S.w, S.y)).toVar(), fill = base.mul(inside).mul(rim.mul(0.5).add(0.85)).min(0.92).toVar(), line = str.mul(inner).toVar(), ink = str.mul(outer).mul(0.92).toVar();
      const deep = T.rgb.pow(vec3(2.4)).toVar(), ghost = deep.mul(float(1.15).sub(luminance(deep).mul(0.8))).mul(level).mul(nw.y.mul(0.35).add(0.75)).mul(0.72), bright = mix(T.rgb.pow(vec3(1.3)), vec3(1), 0.12).mul(level), a = float(1).sub(float(1).sub(fill).mul(float(1).sub(line))).add(ink).toVar(), rgb = mix(mix(ghost, bright, line.div(a.max(1e-3)).min(1)), T.rgb.mul(level).mul(0.025), outer.greaterThan(0).select(float(1), float(0)));
      const plain = P.load(ivec2(cell)).rgb, lit = plain.mul((skyIrradiance as N)(nw).add(sun.mul(nw.dot(normalize(G.sunDir as N)).max(0).mul(0.318)))), whole = select(rope, T.w, select(craft, S.z, S.x)).mul(inside);
      return mix(vec4(rgb, a), vec4(lit, whole), this.solid as N); // 0 see-through, 1 solid, between them while one turns into the other
    })().toVar('ghostLook');
    m.colorNode = look; (m as N).mrtNode = mrt({ velocity: vec4(0, 0, 1, smoothstep(0.25, 0.5, look.a)) }); // it hardly moves on the screen; where it is faint the world behind keeps its own motion. The 1 tells post.ts to leave out the fog of the world behind
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'ghosts'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false; this.mesh.renderOrder = 7; this.mesh.visible = false; this.mesh.userData.noMirror = true; // after the water, before the spray of the own ride
  }
  dispose() { this.rt.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.removeFromParent(); }
}

interface One { g: Ghost; body: GhostBody | null; now: Shares; goal: Shares; seen: Seen; name: HTMLElement; shown: number; /** the name stands under the feet: at the start line the big count is above the heads */ low: boolean; /** how far the name is pushed up, off the name of a rider beside */ lift: number; /** where the name wants to stand, in half picture heights */ tx: number; ty: number; /** last written place and strength of the name */ x: number; y: number; o: number }
export class Ghosts implements RenderModule {
  private list: readonly Ghost[] | null = null; private all: One[] = []; private over: Overlay | null = null; private mats: [THREE.NodeMaterial, THREE.NodeMaterial] | null = null; private readonly scene = new THREE.Scene(); private ctx!: Ctx; private turn = 0; private show = 0; /** the ride has begun: until then prepared riders wait, however long the loading takes */ private joined = false; private ready = false; /** nobody was drawn yet, so nothing has to fade */ private fresh = true; private dead = false;
  private readonly size = new THREE.Vector2(); private readonly clear = new THREE.Color(); private readonly black = new THREE.Color(0, 0, 0); private readonly p = new THREE.Vector3(); private readonly mine = new THREE.Vector4(); private readonly spot = new THREE.Vector4();
  async init(ctx: Ctx) { this.ctx = ctx; this.scene.matrixWorldAutoUpdate = false; if (ctx.ghosts?.length) await this.prepare(ctx.ghosts); }
  /** Builds the bodies and shaders of these riders. Await it behind the loading cover, before Game.join; without it they fade in a few seconds late. */
  async prepare(list: readonly Ghost[]): Promise<void> {
    if (list === this.list) { if (!this.ready) await this.work; return; } this.list = list; this.ready = false; const turn = ++this.turn, ctx = this.ctx; this.empty(); if (!list.length) return;
    this.work = (async () => {
      this.mats ??= materials(); if (!this.over) { this.over = new Overlay(); ctx.scene.add(this.over.mesh); }
      const made = await Promise.all(list.slice(0, MOST).map(async (g): Promise<One> => { const body = await GhostBody.make(g, this.mats![0], this.mats![1]).catch((e) => { console.info('a rider could not be drawn', g.ride, g.boatId, e); return null; }); return { g, body, now: shares(), goal: shares(), seen: { shown: false, stale: false, near: 99, cam: 99, off: 1, own: 0, covers: 0, boatCovers: 0, boats: 99, time: 0 }, name: label(g), shown: 0, low: false, lift: 0, tx: 0, ty: 0, x: 0, y: 0, o: -1 }; }));
      if (turn !== this.turn || this.dead) { for (const o of made) { o.body?.dispose(); o.name.remove(); } return; }
      made.forEach((o, i) => { if (!o.body) return; for (const m of [o.body.body, o.body.craft]) { m.userData.nr = i; this.scene.add(m); } const c = new THREE.Color(o.g.colour); this.over!.tint[i].set(c.r, c.g, c.b, 0); }); this.all = made; this.fresh = true; this.fit();
      const r = ctx.renderer, was = r.getRenderTarget(); r.setRenderTarget(this.over.rt); const job = r.compileAsync(this.scene, ctx.camera); r.setRenderTarget(was); await job; if (turn !== this.turn) return; this.ready = true; this.show = performance.now() + (this.joined ? 5000 : 180000); // the rectangle stands there empty until the ride begins, so its shader is built behind the cover
    })(); await this.work;
  }
  private work: Promise<void> = Promise.resolve();
  private empty() { for (const o of this.all) { o.body?.dispose(); o.name.remove(); } this.all = []; if (this.over) this.over.mesh.visible = false; }
  /** The picture is a little finer than the inner picture of the game, never finer than the screen. */
  private fit() { const o = this.over!, r = this.ctx.renderer; r.getDrawingBufferSize(this.size); const k = Math.min(1, this.ctx.quality.scale * DENSE.keep * 1.3), w = Math.max(1, Math.round(this.size.x * k)), h = Math.max(1, Math.round(this.size.y * k)); if (o.rt.width !== w || o.rt.height !== h) o.rt.setSize(w, h); o.wide.value = Math.max(2, h / 400); }
  reset() { for (const o of this.all) { Object.assign(o.now, shares()); } }
  /** Where a point is on the screen: x and y in half picture heights, w = distance (below zero: behind). */
  private screen(p: THREE.Vector3, o: THREE.Vector4): THREE.Vector4 { const c = this.ctx.camera, e = c.matrixWorldInverse.elements, P = c.projectionMatrix.elements, x = e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13], z = -(e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]), k = P[5] / Math.max(0.1, z); return o.set(x * k, y * k, P[5], z); }
  update(v: View, ctx: Ctx) {
    this.ctx = ctx; const list = ctx.ghosts; if (list?.length) { if (!this.joined) { this.joined = true; this.show = Math.min(this.show, performance.now() + 1000); } if (list !== this.list) void this.prepare(list); } else if (this.list?.length && (this.joined || performance.now() > this.show)) { this.turn++; this.list = null; this.joined = false; this.empty(); } if (!this.all.length || !this.ready) return;
    const mode = ctx.others ?? 'ghost', cam = ctx.camera, over = this.over!, whole = mode === 'solid' ? 1 : 0; over.solid.value = this.fresh ? whole : over.solid.value + (whole - over.solid.value) * (1 - Math.exp(-(v.dt || 1 / 60) * 4)); if (Math.abs(whole - over.solid.value) < 0.004) over.solid.value = whole; this.fresh = false; cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); this.p.copy(v.rider.pos); this.p.y += 0.9; const mine = this.screen(this.p, this.mine); let any = false, x0 = 1, y0 = 1, x1 = -1, y1 = -1;
    for (let i = 0; i < this.all.length; i++) {
      const o = this.all[i], b = o.body, g = o.g; if (!b) continue; b.update(g, v, ctx); const s = o.seen; s.shown = g.shown; s.stale = g.stale; s.time = v.time; s.near = g.lined ? 99 : b.where.distanceTo(this.p); s.boats = g.boat.pos.distanceTo(v.boat.pos);
      const at = this.screen(b.where, this.spot), X = at.x, Y = at.y, D = at.w, R = (1.25 * at.z) / Math.max(1, D); s.cam = D; s.off = Math.hypot(X * 0.8, Y); s.own = D > 0 ? covering(X, Y, R * 0.8, D, mine.x, mine.y, (0.8 * mine.z) / Math.max(1, mine.w), mine.w) : 0; s.covers = this.hides(X, Y, R * 0.8, D, v, ctx);
      const over1 = covering(X, Y + R * 1.3, R * 0.8, 0, mine.x, mine.y, (1 * mine.z) / Math.max(1, mine.w), mine.w), bt = this.screen(g.boat.pos, this.spot), bR = (3.2 * bt.z) / Math.max(1, bt.w); s.boatCovers = bt.w > 0 ? Math.max(this.hides(bt.x, bt.y, bR, bt.w, v, ctx), covering(bt.x, bt.y, bR, bt.w, mine.x, mine.y, (1 * mine.z) / Math.max(1, mine.w), mine.w)) : 0;
      const drawn = toward(o.now, want(o.goal, s, mode), v.dt || 1 / 60), n = o.now, S = over.share[i]; S.set(n.fill, n.line, n.boat, n.boatLine); over.tint[i].w = n.rope; const boat = n.boat + n.boatLine > 0; b.body.visible = b.craft.visible = drawn; b.boat(boat);
      if (drawn) { any = true; const A = cam.aspect; // the rectangle around everybody who shows
        if (D > 0.5) { x0 = Math.min(x0, (X - R * 1.4) / A); x1 = Math.max(x1, (X + R * 1.4) / A); y0 = Math.min(y0, Y - R * 1.4); y1 = Math.max(y1, Y + R * 1.4); } else { x0 = y0 = -1; x1 = y1 = 1; }
        const tw = this.screen(g.boat.tow, this.spot), Q = (0.4 * tw.z) / Math.max(1, tw.w); if (tw.w > 0.5) { x0 = Math.min(x0, (tw.x - Q) / A); x1 = Math.max(x1, (tw.x + Q) / A); y0 = Math.min(y0, tw.y - Q); y1 = Math.max(y1, tw.y + Q); } else { x0 = y0 = -1; x1 = y1 = 1; }
        if (boat) { const q = this.screen(g.boat.pos, this.spot), K = (5.5 * q.z) / Math.max(1, q.w); if (q.w > 6) { x0 = Math.min(x0, (q.x - K) / A); x1 = Math.max(x1, (q.x + K) / A); y0 = Math.min(y0, q.y - K); y1 = Math.max(y1, q.y + K); } else { x0 = y0 = -1; x1 = y1 = 1; } } }
      const A1 = cam.aspect, away = mode !== 'hidden' && g.friend && g.shown && !g.stale && !g.lined && (D < 1 || Math.abs(X) > A1 * 1.02); // a friend out of the picture: an arrow at the edge says where
      if (away) { o.low = false; this.tag(o, Math.sign(X || 1) * A1 * 0.98, -0.12 - i * 0.07, 0.9, v.dt || 1 / 60, X < 0 ? 'l' : 'r'); continue; }
      if (g.lined) o.low = true; else if (o.shown < 0.05) o.low = false; const wide = (q: One) => 0.05 + q.g.name.length * 0.021, spot0 = o.low ? 0 : Y + R * 1.12; let push = 0; if (!o.low) for (let k = 0; k < i; k++) { const q = this.all[k]; if (q.shown > 0.1 && !q.low && Math.abs(q.tx - X) < (wide(q) + wide(o)) / 2 && Math.abs(q.ty - spot0 - push) < 0.055) push = q.ty - spot0 + 0.056; } /* names side by side stand one above the other */ o.lift += (push - o.lift) * (1 - Math.exp(-(v.dt || 1 / 60) * 9)); o.tx = X; o.ty = spot0 + push;
      this.tag(o, X, o.low ? Y - R * 0.98 - (g.lined ? i * 0.062 : 0) /* all stand on one spot there: one line each */ : Y + R * 1.12 + o.lift, mode === 'hidden' || D < 1 ? 0 : g.lined ? 1 - over1 : nameShare(s, over1), v.dt || 1 / 60);
    }
    x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1); const draw = any && x1 > x0 && y1 > y0, m = over.mesh; m.visible = draw || (this.show > 0 && performance.now() < this.show); if (!m.visible) return;
    m.matrixWorld.copy(cam.matrixWorld); const P = cam.projectionMatrix.elements; over.lens.value.set(P[0], P[5]); if (!draw) { over.rect.value.set(2, 2, 2, 2); return; } over.rect.value.set(x0, y0, x1, y1); this.fit(); this.paint(ctx);
  }
  private paint(ctx: Ctx) {
    const r = ctx.renderer, target = r.getRenderTarget(), alpha = r.getClearAlpha(), set = r.getMRT(), auto = r.autoClear; r.getClearColor(this.clear as N); r.setClearColor(this.black, 0); r.setMRT(null); r.autoClear = true; r.setRenderTarget(this.over!.rt); r.render(this.scene, ctx.camera); r.setRenderTarget(target); r.setMRT(set); r.setClearColor(this.clear, alpha); r.autoClear = auto;
  }
  /** 0..1: how much a ghost would lie over a ramp, an obstacle, or the place where the own rider comes down. */
  private hides(X: number, Y: number, R: number, D: number, v: View, ctx: Ctx): number {
    if (D < 0.5) return 0; let most = 0; const F = ctx.sim.world.features, d = v.rider.d, path = ctx.sim.path, p = HIDE; for (let i = 0; i < F.length; i++) { const f = F[i]; if (f.done || f.hidden || f.d < d - 3 - f.len / 2 || f.d > d + 60 || (f.kind !== 'ramp' && f.kind !== 'solid')) continue; p.set(path.centre(f.d) + f.u, f.y + Math.min(3, f.h) * 0.5, -f.d); const s = this.screen(p, HIDE4); if (s.w < 1) continue; const r = (Math.max(0.5, Math.min(4, Math.max(f.w, f.len * 0.4) * 0.5)) * s.z) / s.w; most = Math.max(most, covering(X, Y, R, D, s.x, s.y, r, s.w)); if (most > 0.99) return 1; }
    if (v.rider.mode === 'air' && v.rider.ttl > 0) { const t = v.rider.ttl, e = d + v.speed * t; p.set(path.centre(e) + v.rider.u + v.rider.vu * t, v.rider.waterY, -e); const s = this.screen(p, HIDE4); if (s.w > 1) most = Math.max(most, covering(X, Y, R, D, s.x, s.y, (1.8 * s.z) / s.w, s.w)); } return most;
  }
  private tag(o: One, X: number, Y: number, k: number, dt: number, side = '') {
    o.shown += (k - o.shown) * (1 - Math.exp(-dt * 8)); const e = o.name, on = Math.round(ease(0.02, 1, o.shown) * 20) / 20; if (on !== o.o) { if (on > 0 && !e.isConnected) document.getElementById('ui')?.prepend(e); e.style.opacity = String(on); e.style.display = on > 0 ? '' : 'none'; o.o = on; } if (on <= 0) return;
    const h = innerHeight / 2, x0 = innerWidth / 2 + X * h, half = Math.min(innerWidth / 2, 12 + o.g.name.length * 0.0105 * h), x = Math.round((side || x0 < 0 || x0 > innerWidth ? x0 : Math.max(half, Math.min(innerWidth - half, x0))) * 2) / 2 /* a rider at the edge keeps a whole name */, y = Math.round((h - Y * h) * 2) / 2; if (x === o.x && y === o.y && side === (e.dataset.side ?? '')) return; e.dataset.side = side; o.x = x; o.y = y; e.style.transform = `translate(${x}px, ${y}px) translate(${side === 'l' ? '0' : side === 'r' ? '-100%' : '-50%'}, -100%)`;
  }
  dispose() { this.dead = true; this.turn++; this.empty(); this.list = null; this.over?.dispose(); this.over = null; for (const m of this.mats ?? []) m.dispose(); this.mats = null; }
}
const HIDE = new THREE.Vector3(), HIDE4 = new THREE.Vector4();
/** One short line in the letters of the display: a dot in the rider's colour (a square one for a team mate) and the name. */
function label(g: Ghost): HTMLElement {
  const e = document.createElement('div'), dot = document.createElement('i'), t = document.createElement('span'), c = '#' + g.colour.toString(16).padStart(6, '0'); e.className = 'ghost-name'; t.textContent = g.name; e.append(dot, t); e.setAttribute('aria-hidden', 'true');
  e.style.cssText = 'position:absolute;left:0;top:0;display:none;pointer-events:none;white-space:nowrap;font:800 1.05rem/1.1 var(--body);color:#fff;-webkit-text-stroke:.2rem var(--ink);paint-order:stroke fill;opacity:0;will-change:transform'; dot.style.cssText = `display:inline-block;width:.6em;height:.6em;margin-right:.35em;border-radius:${g.mate ? '.08em' : '50%'};background:${c};box-shadow:0 0 0 .12rem ${g.mate ? '#fff,0 0 0 .22rem var(--ink)' : 'var(--ink)'}`; t.style.cssText = 'display:inline-block;max-width:15em;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom;padding:.1em'; return e;
}
