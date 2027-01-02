// Flying water. A fixed pool of soft sprites moved on the CPU, drawn in one instanced call, lit by the shared sun and sky.
// Board sheet when cutting, prop and rooster tail, landing crown, wipeout skips, ramp drips, crest spindrift and mist.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { G, skyIrradiance, aerial } from './shared.ts';
import { mulberry32 } from '../core/rng.ts';
import { behindDepth, motionOf } from './wakeNode.ts';
import type { FoamMap } from './foam.ts';
import type { Ctx, Quality, View } from './types.ts';
import type { SimEvent } from '../sim/rider.ts';

type N = any;
const { attribute, texture, float, vec2, vec3, vec4, uv, varying, mix, smoothstep, max, dot, normalize, length, pow, Fn, mrt, screenUV, cameraPosition, cameraNear, cameraFar, cameraProjectionMatrix, cameraViewMatrix, perspectiveDepthToViewZ, uniform } = TSL as N; // three's shader types change between releases; this side stays loose
const MAX = 5200, GRAV = 9.8;
/** Kinds, matching the four corners of the sprite sheet. */
const MIST = 0, SHEET = 1, DROPS = 2, BEADS = 3;

function sheet(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!, r = mulberry32(77), h = S / 2;
  const dot2 = (px: number, py: number, s: number, a: number, hard = 0.35) => { const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(hard, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); };
  const cell = (k: number, f: (ox: number, oy: number) => void) => { const ox = (k % 2) * h, oy = Math.floor(k / 2) * h; x.save(); x.beginPath(); x.rect(ox, oy, h, h); x.clip(); f(ox + h / 2, oy + h / 2); x.restore(); };
  const ga = () => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return s / 2 - 1; };
  cell(MIST, (a, b) => { for (let i = 0; i < 90; i++) { const q = ga() * 52, w = ga() * 52; dot2(a + q, b + w, 20 + r() * 30, 0.045 + r() * 0.05, 0.1); } });
  // torn sheet: strands of droplets strung along the direction of flight (vertical in the sprite)
  cell(SHEET, (a, b) => { for (let s = 0; s < 26; s++) { let q = a + ga() * 70, w = b - 105 + r() * 60; const lean = (q - a) * 0.004, len = 14 + r() * 26; for (let i = 0; i < len; i++) { q += lean * 6 + (r() - 0.5) * 15; w += 1 + r() * 9; const e = 1 - Math.max(Math.abs(w - b), Math.abs(q - a)) / 118; if (e > 0) dot2(q, w, 2 + r() * 6 * e, 0.35 + r() * 0.5); } } for (let i = 0; i < 34; i++) dot2(a + ga() * 46, b + ga() * 46, 12 + r() * 22, 0.07); });
  cell(DROPS, (a, b) => { for (let i = 0; i < 330; i++) { const q = ga() * 104, w = ga() * 104, d = Math.hypot(q, w) / 118; if (d < 1) dot2(a + q, b + w, (0.9 + r() ** 4 * 8) * (1.1 - d * 0.6), 0.35 + r() * 0.65, 0.4); } for (let i = 0; i < 16; i++) dot2(a + ga() * 45, b + ga() * 45, 26, 0.05); });
  cell(BEADS, (a, b) => { for (let i = 0; i < 60; i++) { const q = ga() * 108, w = ga() * 108; if (Math.hypot(q, w) < 112) dot2(a + q, b + w, 1.2 + r() ** 4 * 8, 0.9, 0.5); } });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = false; t.colorSpace = THREE.NoColorSpace; return t;
}

export class Spray {
  mesh: THREE.Mesh; tint = uniform(new THREE.Color(1, 1, 1)); private geo: THREE.InstancedBufferGeometry; private mat: THREE.MeshBasicNodeMaterial; private foam: FoamMap; private tex = sheet();
  private n = 0; private head = 0; private cap = MAX; private amount = 1; private rnd = mulberry32(5);
  // state per particle, reused forever
  private p = new Float32Array(MAX * 3); private vel = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private age = new Float32Array(MAX).fill(1); private s0 = new Float32Array(MAX); private s1 = new Float32Array(MAX); private al = new Float32Array(MAX); private kind = new Uint8Array(MAX); private drag = new Float32Array(MAX); private wy = new Float32Array(MAX); private seed = new Float32Array(MAX); private crowned = new Uint8Array(MAX);
  private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private C: THREE.InstancedBufferAttribute; private carry = new Float32Array(10); private skip = 0; private pouring = false; private cr = { t: 0, k: 0, y: 0, f: 0 };

  constructor(ctx: Ctx, foam: FoamMap, _pattern: N, /** in the garage: lit by lamps, whatever hour it is outside */ lamps = false) {
    this.foam = foam; const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); return a; };
    g.setAttribute('sA', this.A = at()); g.setAttribute('sB', this.B = at()); g.setAttribute('sC', this.C = at()); g.instanceCount = 0;
    this.mat = this.build(lamps); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.name = 'spray'; this.setQuality(ctx.quality, foam);
  }
  setQuality(q: Quality, foam: FoamMap) { this.foam = foam; this.amount = q.particles; this.cap = Math.min(MAX, Math.round(4000 * q.particles)); this.clear(); }
  clear() { this.age.fill(1); this.life.fill(0); this.carry.fill(0); this.geo.instanceCount = 0; this.head = 0; this.cr.t = 0; }

  private build(lamps: boolean) {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }); m.toneMapped = false; m.forceSinglePass = true;
    const q = (attribute('position', 'vec3') as N).xy, A = attribute('sA', 'vec4') as N, B = attribute('sB', 'vec4') as N, C = attribute('sC', 'vec4') as N; // A: offset from camera, size. B: velocity, alpha. C: kind, turn, height above water, stretch
    const vc = (cameraViewMatrix as N).mul(vec4(A.xyz, 0)).xyz.toVar(), vv = (cameraViewMatrix as N).mul(vec4(B.xyz, 0)).xyz.toVar(), sp = length(vv.xy).max(1e-3), along = vv.xy.div(sp), ca = C.y.cos(), sa = C.y.sin();
    // Sheets and beads point where they fly; mist tumbles freely.
    const f = smoothstep(0.3, 2, sp).mul(C.w.min(1)), ax = normalize(mix(vec2(sa, ca), along, f)), side = vec2(ax.y, ax.x.negate()), off = side.mul(q.x).add(ax.mul(q.y).mul(C.w.add(1))).mul(A.w);
    // Tested against the water as if it stood a little nearer, or a wave cuts the drops that lie on it in a straight line.
    const clip = cameraProjectionMatrix.mul(vec4(vc.add(vec3(off, 0)), 1)).toVar(), nearer = cameraProjectionMatrix.mul(vec4(0, 0, vc.z.add(A.w.mul(0.9).min(vc.z.negate().mul(0.3))), 1)).toVar(); m.vertexNode = vec4(clip.xy, nearer.z.div(nearer.w).mul(clip.w), clip.w);
    const vuv = varying(uv()) as N, vk = varying(C.x) as N, va = varying(B.w) as N, vz = varying(vc.z.negate()) as N, vh = varying(C.z.add(off.y)) as N, vs = varying(A.w) as N, vo = varying(A.xyz) as N, vside = varying(vec3(off.div(A.w.max(1e-3)), 0.6)) as N;
    const col = Fn(() => {
      const k = vk.add(0.5).floor(), cell = vec2(k.mod(2), k.div(2).floor()), a = texture(this.tex).sample(vuv.mul(0.98).add(0.01).add(cell).mul(0.5)).a.toVar(), rim = vuv.mul(2).sub(1).abs().toVar(); a.mulAssign(smoothstep(1, 0.62, rim.x).mul(smoothstep(1, 0.62, rim.y))); // no drop may end at the sprite's straight edge
      const behind = perspectiveDepthToViewZ(behindDepth.sample(screenUV).r, cameraNear, cameraFar).negate().sub(vz), soft = smoothstep(0, vs.mul(0.6).add(0.05), behind), low = smoothstep(vs.mul(-0.25).sub(0.1), vs.mul(0.45).add(0.1), vh), near = smoothstep(1.2, 4.2, vz);
      const V = normalize(vo).negate(), L = G.sunDir as N, glow = pow(max(dot(L, V.negate()), 0), 6).mul(0.75).add(pow(max(dot(L, V.negate()), 0), 40).mul(0.9)) /* more than this and a splash against a low sun burns like a fireball */, n = normalize((cameraViewMatrix as N).transpose().mul(vec4(vside, 0)).xyz), wrap = dot(n, L).mul(0.4).add(0.6).max(0.1);
      const sky = (skyIrradiance as N)(vec3(0, 1, 0)), light = lamps ? vec3(1.15) : sky.mul(1.0).add((G.sunColor as N).mul(0.318).mul(wrap.add(glow))), c = light.mul(this.tint).mul(0.86);
      return vec4(lamps ? c : (aerial as N)(c, vo.add(cameraPosition)), a.mul(va).mul(soft).mul(low).mul(near).clamp(0, 1));
    })().toVar();
    m.colorNode = col.rgb; m.opacityNode = col.a; const [vn, vp] = motionOf(A.xyz, B.xyz), now = varying(vn) as N, old = varying(vp) as N; (m as N).mrtNode = mrt({ velocity: vec4(now.xy.div(now.w).sub(old.xy.div(old.w)), 0, col.a) }); return m;
  }

  private put(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, alpha: number, drag: number, wy: number) {
    const i = this.head; this.head = (i + 1) % this.cap; const j = i * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.kind[i] = kind; this.life[i] = life; this.age[i] = 0; this.s0[i] = s0; this.s1[i] = s1; this.al[i] = alpha; this.drag[i] = drag; this.wy[i] = wy; this.seed[i] = this.rnd() * 6.28; this.crowned[i] = this.pouring ? 1 : 0;
  }
  /** Whole number to emit this frame for a rate per second. */
  private rate(slot: number, perSec: number, dt: number) { const c = this.carry[slot] + perSec * this.amount * dt, n = Math.floor(c); this.carry[slot] = c - n; return Math.min(n, 110); }

  onEvent(e: SimEvent, v: View, ctx: Ctx) {
    const r = v.rider, R = this.rnd, x = r.pos.x, z = r.pos.z, y = ctx.waterY(x, z), fwd = -v.speed;
    if (e.t === 'land') { const hit = Math.min(1, Math.max(0.15, (Math.sqrt(2 * 10.6 * Math.max(0.1, e.trick.height)) - 2) / 9)); this.crown(x, y, z, hit, fwd, r.heading); }
    else if (e.t === 'fall') this.crown(x, y, z, 1, fwd * 0.8, r.heading);
    else if (e.t === 'pop' || e.t === 'takeoff') { const n = Math.round(26 * this.amount); for (let i = 0; i < n; i++) this.put(i % 3 ? DROPS : SHEET, x + (R() - 0.5) * 0.7, y + 0.05, z + R() * 0.8, (R() - 0.5) * 3 + r.vu * 0.5, 1 + R() * Math.min(5, e.v * 0.6), fwd * (0.35 + R() * 0.3), 0.4 + R() * 0.4, 0.1 + R() * 0.12, 0.35, 0.5, 1.1, y); }
    else if (e.t === 'smash') this.crown(x, y, z, 0.7, fwd * 0.5, r.heading);
  }
  /** Splash: poured out over a sixth of a second along the board's path, so it opens like a real one instead of popping. */
  private crown(x: number, y: number, z: number, k: number, fwd: number, _h: number) {
    this.cr.k = Math.max(k, this.cr.t > 0 ? this.cr.k * 0.7 : 0); this.cr.t = 0.17; this.cr.y = y; this.cr.f = fwd; this.foam.burst(x, z, 0.9 + 2.3 * k, 0.55 + 0.45 * k);
    const lens = (G as N).lensWet; if (lens && k > 0.55) lens.value = Math.max(lens.value, (k - 0.5) * 0.4);
  }
  private pour(x: number, z: number, dt: number) {
    const R = this.rnd, c = this.cr, k = c.k, y = c.y, late = 1 - c.t / 0.17, n = this.rate(7, (500 + 2900 * k) * (1.25 - 0.7 * late), dt); c.t -= dt;
    for (let i = 0; i < n; i++) {
      // Two curtains lean out to the sides; straight up stays thin, so what is ahead can always be seen.
      const s = R() < 0.5 ? -1 : 1, a = Math.sqrt(R()), q = R(), j = R(), up = (0.9 + 5.4 * k * (0.2 + 0.8 * q * q)) * (0.4 + 0.6 * a) * (1 - 0.35 * late), out = s * a * (1.1 + 4.6 * k) * (0.45 + 0.75 * j), kind = q < 0.3 ? SHEET : q < 0.84 ? DROPS : BEADS;
      this.put(kind, x + s * (0.12 + a * 0.5 * (0.4 + k)), y + 0.02 + R() * 0.12, z + (R() - 0.4) * 1.5, out + (R() - 0.5), up, c.f * (0.3 + 0.5 * R()) + (R() - 0.35) * 1.8, 0.4 + R() * 0.55 + k * 0.3 * q, 0.09 + R() * 0.12, kind === BEADS ? 0.32 : 0.36 + k * 0.55 * R(), kind === SHEET ? 0.5 : 0.62, kind === BEADS ? 0.3 : 0.8 + R() * 1.1, y);
    }
    for (let q = 0; q < 2; q++) if (R() < 0.7 * k + 0.1) this.put(MIST, x + (R() - 0.5) * 2.4, y + 0.2 + R() * 0.5, z + R() * 1.6, (R() - 0.5) * 3, 0.5 + R() * 1.2, c.f * 0.22, 0.8 + R() * 0.8, 0.4, 1.2 + k * 0.8, 0.05, 1.7, y); /* many faint puffs melt together; few strong ones hung in the air as balls */
  }

  update(v: View, ctx: Ctx) {
    const dt = v.dt, r = v.rider, sim = ctx.sim, R = this.rnd, sp = v.speed;
    if (dt > 0) {
      const wy = r.waterY, bx = v.boat.stern.x, bz = v.boat.stern.z, by = v.boat.pos.y, size = G.wakeH.value as number, run = Math.max(0, Math.min(1, (sp - 4) / 10));
      if (r.mode === 'water' && sim.cls !== 'hover') {
        const bare = sim.cls === 'foot', low = bare ? 0.3 : sim.cls === 'foil' ? 0.1 : sim.cls === 'heavy' ? 0.17 : 0, turn = Math.min(1, Math.abs(r.vu) / 9) * Math.min(1, Math.abs(r.edge) * 1.3 + 0.12), cut = Math.max(low, turn) /* bare heels plough a plume also straight ahead, a mast a small one */, lean = -Math.sign(r.vu || 1), foil = sim.foil ? 0.35 : 1, n = this.rate(0, (30 + 620 * cut) * run * foil, dt);
        // The board throws its sheet away from the turn, off the loaded edge, low and long.
        for (let i = 0; i < n; i++) { const side = turn < low && R() < 0.5 ? -lean : lean, q = R(), along = (R() - 0.35) * (bare ? 0.5 : 1.25), up = (0.5 + 4.4 * cut * q) * (0.7 + 0.3 * run), out = side * (0.8 + 5.4 * cut * (0.4 + 0.6 * R())); const kd = q < 0.5 ? SHEET : q < 0.9 ? DROPS : BEADS; this.put(kd, r.pos.x + side * 0.16, wy + 0.03, r.pos.z + along, out + r.vu * 0.35, up, -sp * (0.42 + 0.3 * R()), 0.35 + R() * 0.45 + cut * 0.22, 0.05 + R() * 0.08 + cut * 0.05, 0.2 + cut * 0.55 * R(), 0.3 + 0.32 * cut, 1.3, wy); }
        const m = this.rate(1, 80 * cut * run * foil, dt); for (let i = 0; i < m; i++) this.put(MIST, r.pos.x + lean * (0.5 + R()), wy + 0.25 + R() * 0.4, r.pos.z + 0.5 + R(), lean * (1 + 2 * R()), 0.5 + R() * cut * 1.5, -sp * 0.35, 0.5 + R() * 0.4, 0.25, 1.1, 0.045, 1.8, wy);
      }
      if (r.mode === 'fall' && r.fallT < 0.9) { this.skip -= dt; if (this.skip <= 0) { this.skip = 0.17 + R() * 0.12; this.crown(r.pos.x, ctx.waterY(r.pos.x, r.pos.z), r.pos.z, Math.max(0.12, 0.6 - r.fallT * 0.6), -sp * 0.7, 0); } }
      if (r.mode === 'air' && r.airT < 1.1) { const n = this.rate(2, 60 * (1.1 - r.airT), dt); for (let i = 0; i < n; i++) this.put(BEADS, r.pos.x + (R() - 0.5) * 0.5, r.pos.y - 0.05, r.pos.z + (R() - 0.5) * 1.1, r.vu * 0.8 + (R() - 0.5), Math.min(0, r.vy * 0.5) - 0.3, -sp * 0.8, 0.7, 0.05, 0.12, 0.6, 0.4, r.waterY); }
      if (this.cr.t > 0) { this.pouring = true; this.pour(r.pos.x, r.pos.z, dt); this.pouring = false; }
      // Water runs off the edges of wet ramps
      const fs = sim.world.features; for (let i = 0; i < fs.length; i++) { const f = fs[i]; if (f.kind !== 'ramp' || f.d < r.d - 4 || f.d > r.d + 38 || R() > 28 * dt * this.amount) continue; const s = R() < 0.5 ? -1 : 1, t = R(), d = f.d + (t - 0.5) * f.len, x = sim.path.centre(d) + f.u + s * f.w * 0.5, top = sim.rampTop(f, d), y = ctx.waterY(x, -d); this.put(BEADS, x, Math.max(y + 0.05, top - 0.05), -d, s * 0.25, -0.2, 0, 0.7, 0.05, 0.1, 0.7, 0.2, y); }
      // Propeller boil and a low rooster tail, kept under the rope so the way ahead stays clear
      const n = this.rate(3, (90 + 130 * size) * run, dt); for (let i = 0; i < n; i++) { const q = R(); this.put(q < 0.35 ? SHEET : q < 0.8 ? DROPS : MIST, bx + (R() - 0.5) * 0.6, by - 0.05, bz + R() * 0.9, (R() - 0.5) * 1.5, 0.8 + R() * 1.7 * (0.7 + size * 0.4), -sp * (0.25 + 0.35 * R()), 0.35 + R() * 0.35, 0.1, 0.38, q < 0.8 ? 0.5 : 0.12, 1.5, by - 0.1); }
      // Hull spray peeling off both sides
      const h = this.rate(4, 150 * run, dt); for (let i = 0; i < h; i++) { const s = R() < 0.5 ? -1 : 1, d = 0.6 + R() * 2.6, c = Math.cos(v.boat.yaw), sn = Math.sin(v.boat.yaw), lx = s * (1.05 + R() * 0.1), lz = -d; this.put(R() < 0.6 ? SHEET : DROPS, bx + lx * c + lz * sn, by + 0.02, bz - lx * sn + lz * c, s * (1.6 + R() * 2.2) * (0.5 + 0.5 * run), 0.7 + R() * 1.5, -sp * (0.45 + 0.3 * R()), 0.3 + R() * 0.35, 0.07, 0.36, 0.42, 1.2, by - 0.05); }
      // Breaking wake shoulders near the boat
      const w = this.rate(5, 70 * run * size, dt); for (let i = 0; i < w; i++) { const s = R() < 0.5 ? -1 : 1, rr = 2 + R() * 6, u = s * (1.15 + 0.118 * rr), d = v.boat.d - 3.2 - rr, x = sim.path.centre(d) + u, y = ctx.waterY(x, -d); this.put(DROPS, x, y, -d, s * (0.6 + R()), 0.5 + R() * 1.1, -sp * 0.12, 0.35 + R() * 0.25, 0.06, 0.28, 0.4, 1.2, y - 0.05); }
      // Raindrops kick up tiny crowns close to the camera
      const wet = G.rain.value as number; if (wet > 0.01) { const c = this.rate(8, 420 * wet, dt), cp = ctx.camera.position, k = Math.max(0, r.d + cp.z) > 60 ? 0 : 1; for (let i = 0; i < c * k; i++) { const f = 2.5 + R() * R() * 15, x = cp.x + (R() - 0.5) * f * 1.7, z = cp.z - f, y = ctx.waterY(x, z); this.put(R() < 0.7 ? BEADS : DROPS, x, y + 0.02, z, (R() - 0.5) * 0.5, 0.9 + R() * 0.9, (R() - 0.5) * 0.5, 0.2 + R() * 0.12, 0.03, 0.085, 0.75, 0.3, y); } }
      // Wind tears the tops off big seas
      if (ctx.map.sea.swell > 1) { const c = this.rate(6, 26 * G.swellAmt.value * (G.wind.value as THREE.Vector2).x, dt); for (let i = 0; i < c; i++) { const x = r.pos.x + (R() - 0.5) * 70, z = r.pos.z - 45 + R() * 50, y = ctx.waterY(x, z); if (y < ctx.map.sea.swell * 0.55 || Math.abs(x - r.pos.x) < 6) continue; const wx = (G.wind.value as THREE.Vector2).x, wz = (G.wind.value as THREE.Vector2).y; for (let q = 0; q < 5; q++) this.put(q < 3 ? MIST : DROPS, x + (R() - 0.5) * 2.5, y + 0.1, z + (R() - 0.5) * 2.5, wx * 9 + (R() - 0.5) * 2, 0.6 + R() * 1.4, wz * 9 + (R() - 0.5) * 2, 0.8 + R() * 0.8, 0.35, 1.7, q < 3 ? 0.16 : 0.4, 0.5, y - 0.4); } }
    }
    // move and pack. A splash may hide the rider and the way ahead for a blink only: what stands in that part of the picture thins out fast.
    const cam = ctx.camera.position, gx = r.pos.x - cam.x, gz = r.pos.z - cam.z, gl = Math.hypot(gx, gz) || 1, dx = gx / gl, dz = gz / gl, low = -(cam.y - r.waterY) / 13;
    const cx = ctx.camera.position.x, cy = ctx.camera.position.y, cz = ctx.camera.position.z, a = this.A.array as Float32Array, b = this.B.array as Float32Array, c = this.C.array as Float32Array; let n = 0;
    for (let i = 0; i < this.cap; i++) {
      const L = this.life[i]; if (this.age[i] >= L) continue; const j = i * 3, k = Math.exp(-this.drag[i] * dt), kd = this.kind[i];
      this.age[i] += dt; this.vel[j] *= k; this.vel[j + 2] *= k; this.vel[j + 1] = this.vel[j + 1] * k - (kd === MIST ? 0.7 : GRAV) * dt;
      this.p[j] += this.vel[j] * dt; this.p[j + 1] += this.vel[j + 1] * dt; this.p[j + 2] += this.vel[j + 2] * dt;
      const t = this.age[i] / L, above = this.p[j + 1] - this.wy[i]; if (t >= 1 || above < -0.5) { this.age[i] = L; continue; }
      const q = n * 4; let fade = Math.min(1, t * 12) * (1 - t) ** (kd === MIST ? 1.2 : 0.8);
      if (this.crowned[i] && this.age[i] > 0.1) { const px = this.p[j] - cam.x, pz = this.p[j + 2] - cam.z, f = px * dx + pz * dz, w = Math.abs(px * -dz + pz * dx) / Math.max(f, 0.5), up = (this.p[j + 1] - cam.y) / Math.max(f, 0.5), size = this.s1[i] / Math.max(f, 0.5); if (f < gl + 1.5 && (up + size > low || w - size < 1.1 / gl)) fade *= Math.exp((0.1 - this.age[i]) / 0.045); }
      a[q] = this.p[j] - cx; a[q + 1] = this.p[j + 1] - cy; a[q + 2] = this.p[j + 2] - cz; a[q + 3] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t);
      b[q] = this.vel[j]; b[q + 1] = this.vel[j + 1]; b[q + 2] = this.vel[j + 2]; b[q + 3] = this.al[i] * fade; c[q] = kd; c[q + 1] = this.seed[i]; c[q + 2] = above; c[q + 3] = kd === MIST ? 0 : kd === SHEET ? 0.7 : 0.15; n++;
    }
    this.n = n; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (!n) return;
    this.send(this.A, n); this.send(this.B, n); this.send(this.C, n);
  }
  private send(t: THREE.InstancedBufferAttribute, n: number) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
  get count() { return this.n; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}
