// The Calving (Glacier Fjord): a block of the glacier front cracks, leans out, breaks up while it falls, plunges, comes up again and rocks.
// All pieces and crumbs are one draw: each corner knows its piece, and the pieces' places and turns are a short list of numbers sent every picture.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Ctx, View } from './types.ts';
import { G, nightFill, skyIrradiance } from './shared.ts';
import { makePropMaterial, type PropModel } from './propbank.ts';
import { Puffs, hash, skyLight, still } from './fx.ts';
import { WATER_FOAM } from './foam.ts';
import { mulberry32, smoothstep as sstep } from '../core/rng.ts';

type N = any;
const { Fn, abs, attribute, bumpMap, cameraPosition, cross, dot, exp, float, length, mix, mx_fractal_noise_float, mx_noise_float, normalLocal, normalWorld, normalize, positionGeometry, positionPrevious, positionWorld, sin, smoothstep, transformNormalToView, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } = TSL as N;
const PIECES = 18, CRUMBS = 40, BODIES = PIECES + CRUMBS, GRAV = 7.6, LIMIT = 15.4, UP = 40; // LIMIT: nothing comes nearer to the boat's line than this
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

/** Torn sheets and strings of water thrown up by a splash. Their flight is worked out in the vertex shader from start, speed and birth. */
class Jets {
  mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private k = 0; private clock = uniform(0); private until = 0; readonly max: number;
  constructor(max: number) {
    this.max = max; const q = new THREE.PlaneGeometry(1, 1, 1, 4), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = max;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4).fill(-99), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ja', this.a); g.setAttribute('jb', this.b);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), ja = attribute('ja', 'vec4') as N, jb = attribute('jb', 'vec4') as N, age = (this.clock as N).sub(ja.w).max(0), life = jb.y.mul(2 / GRAV).add(0.7), T = varying(age.div(life)) as N, seed = varying(jb.w.mul(7.7).add(ja.x)) as N;
    m.positionNode = still(() => { // each corner flies on its own: the foot of a sheet leaves later than its tip, so sheets stretch and tear by themselves
      const p = positionGeometry as N, t = age.sub(p.y.mul(-0.32).add(0.16)).max(0).toVar(), way = vec3(jb.x, jb.y, jb.z), slow = exp(t.mul(-0.22)), at = ja.xyz.add(way.mul(t).mul(slow)).sub(vec3(0, t.mul(t).mul(GRAV / 2), 0)).toVar(), dir = normalize(way.sub(vec3(0, t.mul(GRAV), 0))), side = normalize(cross(dir, normalize(cameraPosition.sub(at)))), live = (age as N).lessThan(life).select(1, 0);
      return at.add(side.mul(p.x).mul(jb.w).mul(t.mul(0.55).add(0.45))).add(dir.mul(p.y).mul(jb.w).mul(0.9)).mul(live).add(vec3(0, live.oneMinus().mul(-50), 0));
    });
    const u = uv() as N, n = mx_fractal_noise_float(vec3(u.x.mul(4.2).add(seed), u.y.mul(2.1).sub(T.mul(1.2)), seed.mul(1.7)), 4) as N, fine = mx_noise_float(vec3(u.x.mul(17).add(seed), u.y.mul(6).sub(T.mul(3)), seed)) as N, c = u.sub(0.5).mul(2), body = float(1).sub(c.x.mul(c.x)).mul(smoothstep(0, 0.3, u.y)).mul(smoothstep(1, 0.55, u.y)), k = body.mul(0.9).add(n.mul(0.95)).add(fine.mul(0.34)).sub(T.mul(0.8).add(0.34));
    m.opacityNode = smoothstep(0, 0.6, k).mul(smoothstep(1, 0.72, T)).mul(smoothstep(0, 0.05, T)).mul(smoothstep(-0.6, 0.4, positionWorld.y)).mul(0.92); m.colorNode = mix(vec3(0.42, 0.56, 0.68), vec3(0.92, 1.02, 1.16), smoothstep(-0.25, 0.4, n.add(fine.mul(0.4)).add(u.y.mul(0.2)))).mul(mix(skyLight(1.08), vec3(dot(skyLight(1.12), vec3(0.3, 0.55, 0.15))), 0.62));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false; this.mesh.name = 'splash';
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, wait = 0) { const k = this.k, t = (this.clock.value as number) + wait; this.k = (k + 1) % this.max; this.a.setXYZW(k, x, y, z, t); this.b.setXYZW(k, vx, vy, vz, size); this.a.needsUpdate = this.b.needsUpdate = true; this.until = Math.max(this.until, t + (vy * 2) / GRAV + 0.7); }
  update(dt: number) { (this.clock.value as number) += dt; this.mesh.visible = (this.clock.value as number) < this.until; }
  clear() { this.until = 0; (this.a.array as Float32Array).fill(-99); this.a.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** The wave a fall sends out: steep in front, long behind, its top breaking here and there, a smaller one after it. */
class Bore {
  mesh: THREE.Mesh; /** x: crest, metres from the boat's line; y: height; z: seconds since the plunge */ readonly at = uniform(new THREE.Vector3(30, 0, 0));
  constructor() {
    const nx = 56, nz = 104, P: number[] = [], I: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) P.push(LIMIT - 0.6 + 34 * (i / nx) ** 1.25, 0, -62 + (124 * j) / nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), at = this.at as N, t = at.z;
    /** height, and metres behind the crest */
    const wave = (x: N, z: N): N => { const line = at.x.add(z.mul(z).div(430)).add(sin(z.mul(0.13).add(1)).mul(1.1)).add(sin(z.mul(0.37)).mul(0.35)), s = x.sub(line), w = s.lessThan(0).select(3.3, 7), one = exp(s.div(w).pow(2).negate()), two = exp(s.sub(12).div(4.2).pow(2).negate()).mul(0.32), lump = sin(z.mul(0.23).add(t.mul(0.4))).mul(0.13).add(sin(z.mul(0.61).add(2)).mul(0.06)).add(1); return vec2(one.add(two).mul(at.y).mul(lump).mul(exp(z.div(33).pow(2).negate())), s); };
    const spot = (x: N, z: N): N => { const w = wave(x, z), r = w.x.div(at.y.max(0.5)); return vec3(x.sub(w.x.mul(r).mul(0.34).mul(smoothstep(4, -1, w.y))).max(LIMIT - 0.6), w.x.sub(smoothstep(0.55, 0.05, w.x).mul(0.8)).add(sin(z.mul(1.9).add(t.mul(2)).add(x)).mul(0.05)), z); };
    m.positionNode = Fn((_: N, b: N) => { const p = positionGeometry as N, c = spot(p.x, p.z).toVar(), n = cross(spot(p.x, p.z.add(0.5)).sub(c), spot(p.x.add(0.4), p.z).sub(c)); normalLocal.assign(normalize(n)); if (b.needsPreviousData?.()) (positionPrevious as N).assign(c); return c; })();
    const p = positionGeometry as N, w = varying(wave(p.x, p.z)) as N, hi = w.x.div(at.y.max(0.5)).clamp(0, 1.2), drift = vec3(p.z.mul(0.42), w.y.mul(0.5).add(t.mul(0.9)), t.mul(0.22)), n1 = mx_fractal_noise_float(drift, 5) as N, n2 = mx_fractal_noise_float(vec3(p.z.mul(1.9), w.y.mul(0.55).add(t.mul(1.5)), t.mul(0.4)), 4) as N, breaks = mx_noise_float(vec3(p.z.mul(0.11), t.mul(0.35), 4)) as N;
    const crest = smoothstep(0.5, 0.95, hi).mul(smoothstep(3, -0.4, w.y)).mul(smoothstep(-0.45, 0.2, breaks)), lace = smoothstep(0.13, 0.02, abs(n1.add(n2.mul(0.25)))).mul(smoothstep(-2.5, 1, w.y)).mul(exp(w.y.max(0).div(9).negate())), churn = smoothstep(0.1, 0.55, n1.add(n2.mul(0.6)).add(exp(w.y.max(0).div(5).negate()).mul(smoothstep(-1, 0.5, w.y)).mul(0.5)).sub(0.12)), foot = smoothstep(0.75, 0.25, w.x).mul(smoothstep(-0.15, 0.4, n2.add(n1)));
    const foam = smoothstep(0.35, 0.75, crest.mul(1.05).add(n2.mul(0.55)).add(n1.mul(0.35))).max(lace.mul(0.75)).max(churn.mul(0.85)).max(foot.mul(0.6)).mul(smoothstep(0, 1.2, t)).clamp(0, 1).toVar();
    const view = normalize((cameraPosition as N).sub(positionWorld)), back = dot(view, (G.sunDir as N).negate()).max(0).pow(2).add(0.25);
    m.colorNode = mix(vec3(0.03, 0.115, 0.15), vec3(0.84, 0.91, 0.95), foam); m.roughnessNode = mix(float(0.12), float(0.85), foam); m.metalnessNode = float(0);
    m.emissiveNode = vec3(0.04, 0.26, 0.31).mul(smoothstep(0.2, 1, hi).mul(1.1).add(0.22)).mul((skyIrradiance(vec3(0, 1, 0)) as N).mul(0.4).add((G.sunColor as N).mul(back).mul(0.09))).mul(foam.oneMinus()).add((nightFill as N)(m.colorNode, normalWorld, positionWorld));
    m.normalNode = bumpMap(n1.mul(0.22).add(n2.mul(0.09)).add(foam.mul(0.05)));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'calving wave';
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** One broken piece: place p, speed v, turn q, spin w, size r. mate: the piece it still hangs on to until `parts`. */
interface Body { home: THREE.Vector3; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; r: number; loose: number; parts: number; mate: number; off: THREE.Vector3; scale: number; mode: 0 | 1 | 2 | 3; wet: number; sway: number }

export class IceFall {
  readonly mesh: THREE.Mesh; readonly spray = new Puffs(190, { density: 0.62, tint: 0xe6f0ff }); readonly jets = new Jets(210); readonly bore = new Bore();
  private body: Body[] = []; private P = uniformArray(Array.from({ length: BODIES }, () => new THREE.Vector4()), 'vec4') as N; private Q = uniformArray(Array.from({ length: BODIES }, () => new THREE.Vector4(0, 0, 0, 1)), 'vec4') as N; private P1 = uniformArray(Array.from({ length: BODIES }, () => new THREE.Vector4()), 'vec4') as N; private Q1 = uniformArray(Array.from({ length: BODIES }, () => new THREE.Vector4(0, 0, 0, 1)), 'vec4') as N;
  private d = 0; private t = -1; private n = 0; private owed = 0; private foamT = 0; private centre: (d: number) => number = () => 0; private heading: (d: number) => number = () => 0; private mat: THREE.Material;
  constructor(m: Map<string, PropModel>) {
    const list: { g: THREE.BufferGeometry; crumb: boolean }[] = []; for (let i = 0; m.has(`c${String(i).padStart(2, '0')}`) && i < PIECES; i++) list.push({ g: m.get(`c${String(i).padStart(2, '0')}`)!.lods[0], crumb: false }); for (let i = 0; i < CRUMBS; i++) list.push({ g: m.get(`b${i % 5}`)!.lods[0], crumb: true });
    let nv = 0, ni = 0; for (const l of list) { nv += l.g.attributes.position.count; ni += l.g.index!.count; } const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), tint = new Uint8Array(nv * 4), matl = new Uint8Array(nv * 4), part = new Float32Array(nv), ix = new Uint32Array(ni), rnd = mulberry32(77); let v = 0, k = 0;
    list.forEach((l, id) => {
      const p = l.g.attributes.position, c = p.count; pos.set(p.array, v * 3); nor.set(l.g.attributes.normal.array, v * 3); tint.set(l.g.attributes.tint.array, v * 4); matl.set(l.g.attributes.matl.array, v * 4); part.fill(id, v, v + c); if (l.crumb) for (let i = 0; i < c; i++) pos[(v + i) * 3 + 1] += UP; /* away from height 0, where things are painted wet */ for (let i = 0; i < l.g.index!.count; i++) ix[k++] = l.g.index!.array[i] + v; v += c;
      l.g.computeBoundingBox(); const b = l.g.boundingBox!, home = l.crumb ? new THREE.Vector3(0, UP, 0) : b.getCenter(new THREE.Vector3()), s = b.getSize(v0);
      this.body.push({ home, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), r: Math.min(s.x, s.y, s.z) * 0.42, loose: 0, parts: 0, mate: -1, off: new THREE.Vector3(), scale: l.crumb ? 0.35 + rnd() ** 2 * 1.5 : 1, mode: 0, wet: 0, sway: rnd() * 6 });
    }); this.n = list.length;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('matl', new THREE.BufferAttribute(matl, 4, true)); g.setAttribute('part', new THREE.BufferAttribute(part, 1)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const mt = makePropMaterial({ tri: true, ice: true }), id = (attribute('part', 'float') as N).add(0.5).toInt(), turn = (a: N, q: N): N => a.add(cross(q.xyz, cross(q.xyz, a).add(a.mul(q.w))).mul(2));
    mt.positionNode = Fn((_: N, b: N) => { const p = positionGeometry as N, P = this.P.element(id), Q = this.Q.element(id); normalLocal.assign(turn(normalLocal, Q)); if (b.needsPreviousData?.()) { const A = this.P1.element(id); (positionPrevious as N).assign(turn(p, this.Q1.element(id)).mul(A.w).add(A.xyz)); } return turn(p, Q).mul(P.w).add(P.xyz); })();
    this.mat = mt; this.mesh = new THREE.Mesh(g, mt); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = 'falling ice';
  }
  place(d: number, ctx: Ctx) {
    this.d = d; this.t = -1; this.owed = 0; this.bore.mesh.visible = false; this.jets.clear(); const path = ctx.sim.path, rnd = mulberry32(Math.round(d) + 5); this.centre = (x) => path.centre(x); this.heading = (x) => ctx.sim.heading(x); this.mesh.position.set(0, 0, -d);
    for (let i = 0; i < this.n; i++) {
      const b = this.body[i], big = i < PIECES; b.mode = 0; b.wet = 0; b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.mate = -1; b.q.identity(); b.p.copy(b.home); if (!big) { b.p.set(0, -60, 0); b.loose = 99; continue; }
      b.p.x += this.centre(d - b.home.z); b.q.setFromAxisAngle(v0.set(0, 1, 0), -this.heading(d - b.home.z)); const y = b.home.y; b.loose = 0.3 + 0.85 * sstep(4, 34, y) + 0.3 * rnd() + (y > 33 && rnd() < 0.3 ? 2.6 : 0); b.parts = b.loose + 0.35 + 0.75 * rnd();
    }
    for (let i = 0; i < PIECES; i++) { const a = this.body[i]; if (a.home.y < 12 || a.mate >= 0 || a.loose > 3) continue; for (let j = i + 1; j < PIECES; j++) { const b = this.body[j]; if (b.mate < 0 && b.loose < 3 && a.home.distanceTo(b.home) < 9.5 && !this.body.some((c) => c.mate === j)) { b.mate = i; b.loose = a.loose; b.parts = a.parts; break; } } }
    this.send(true);
  }
  /** A crumb that is not in use, or the oldest. */
  private crumb = 0;
  private chip(x: number, y: number, z: number, vx: number, vy: number, vz: number) { const b = this.body[PIECES + this.crumb]; this.crumb = (this.crumb + 1) % CRUMBS; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.w.set(hash(x) * 8 - 4, hash(y) * 6 - 3, hash(z) * 8 - 4); b.mode = 1; b.wet = 0; b.r = 0.42 * b.scale; }
  private splash(b: Body, wy: number, hard: number) {
    const x = b.p.x, z = b.p.z - this.d, r = b.r, k = Math.min(1, hard / 15) * Math.min(1, r / 3.2); WATER_FOAM.burst?.(x, z, 2 + r * 2.1, 1); if (r < 1) { if (hard > 5) for (let i = 0; i < 2; i++) this.jets.spawn(x, wy, z, (hash(x + i) - 0.5) * 2, 3 + hard * 0.25, (hash(z + i) - 0.5) * 2, 1.1 + r); return; }
    const n = Math.round(12 + 16 * k); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + hash(i * 3.3 + x), h = hash(i * 1.7 + z), o = Math.cos(a), f = Math.sin(a), out = 2.5 + 5 * hash(i * 5.1 + x); this.jets.spawn(x + o * r * 0.85, wy - 0.4, z + f * r * 0.85, o * out - 0.8, (7 + 13 * h) * (0.45 + 0.85 * k), f * out, 2.8 + 4.4 * h * (0.5 + k), h * 0.28); }
    for (let i = 0; i < 9; i++) { const a = hash(i * 7.1 + x) * 6.283, h = hash(i * 2.3 + z); this.spray.spawn(x + Math.cos(a) * r, wy + 0.8, z + Math.sin(a) * r, Math.cos(a) * (4 + 5 * h) - 1, 1.5 + 6 * h * k, Math.sin(a) * (4 + 5 * h), 4 + 4 * h, 2 + 1.6 * h, 0.55); }
  }
  update(p: number, v: View, ctx: Ctx) {
    const dt = Math.min(v.dt, 0.05); if (this.t < 0 && p > -78) this.t = 0; if (this.t >= 0) this.t += dt; const T = this.t, B = this.body, wx = (y: number, z: number, u: number) => this.centre(this.d - z) + u + 0 * y;
    // before it goes: dust and crumbs run out of the opening crack
    const early = sstep(-135, -80, p) * (T < 1.4 ? 1 : 0); if (early > 0.02 && dt > 0) { this.owed += dt * (3 + 22 * early); while (this.owed > 1) { this.owed--; const a = hash(v.time * 13 + this.owed), b = hash(v.time * 29 + this.owed * 3), side = a < 0.5 ? -1 : 1, z = -(12 + side * 13 * (0.93 + 0.1 * b)), y = 6 + 30 * hash(v.time * 7 + a); this.spray.spawn(wx(y, z, 34 + b * 2), y, z - this.d, -1 - b, -1.5, 0, 1.6 + 2.4 * b, 1.3, 0.5); if (b < 0.3) this.chip(wx(y, z, 33.5), y, z, -1.5 - 2 * a, 0, side * a); } }
    if (T >= 0) {
      const lean = 0.055 * Math.min(T, 1.6) ** 2, leanV = T < 1.6 ? 0.11 * T : 0;
      for (let i = 0; i < this.n; i++) {
        const b = B[i], big = i < PIECES; if (big && b.mode === 0) {
          const h = Math.max(0, b.home.y - 2), yaw = -this.heading(this.d - b.home.z); q0.setFromAxisAngle(v0.set(0, 1, 0), yaw); if (T < b.loose) { b.p.set(wx(0, b.home.z, b.home.x) - Math.sin(lean) * h, 2 + Math.cos(lean) * h - (b.home.y < 2 ? 2 - b.home.y : 0) - 0.5 * lean * 6, b.home.z); b.q.copy(q0).multiply(q1.setFromAxisAngle(Z, lean)); continue; }
          b.mode = 1; const s = hash(i * 9.7 + this.d), s2 = hash(i * 4.3 + this.d); b.v.set(-leanV * h * 0.75 - 0.8 - 1.8 * s, -leanV * 3, (s2 - 0.5) * 2.2 + (b.home.z + 12) * -0.06); b.w.set((s2 - 0.5) * 0.5, (s - 0.5) * 0.35, leanV + 0.12 + 0.32 * s);
          if (b.mate >= 0) b.off.copy(b.p).sub(B[b.mate].p).applyQuaternion(q0.copy(B[b.mate].q).invert()); for (let k = 0; k < 3; k++) { const a = hash(i * 5 + k * 3.1 + this.d); this.spray.spawn(b.p.x - 2 + a * 3, b.p.y + (a - 0.3) * b.r * 2, b.p.z - this.d + (hash(i + k * 7) - 0.5) * 8, -2.5, -2.5, 0, 3.5 + 3 * a, 1.8, 0.55); } this.chip(b.p.x - b.r, b.p.y - b.r * 0.5, b.p.z, -3 * s - 1, 1, s2 * 3 - 1.5);
        }
        if (b.mode === 0) continue;
        if (b.mate >= 0) { // still one piece with its neighbour
          const a = B[b.mate]; if (T < b.parts && a.mode === 1) { b.q.copy(a.q); b.p.copy(v0.copy(b.off).applyQuaternion(a.q)).add(a.p); b.v.copy(a.v).add(v1.copy(a.w).cross(v0)); b.w.copy(a.w); if (b.p.y - b.r > ctx.waterY(b.p.x, b.p.z - this.d)) continue; }
          v0.copy(b.p).sub(a.p).normalize(); b.v.addScaledVector(v0, 1.9); a.v.addScaledVector(v0, -1.1); b.w.x += 0.5 * v0.z; b.w.z -= 0.45; a.w.z += 0.25; for (let k = 0; k < 5; k++) { const h = hash(k * 3.7 + i + this.d), x = (a.p.x + b.p.x) / 2, y = (a.p.y + b.p.y) / 2; this.spray.spawn(x, y + (h - 0.5) * 5, a.p.z - this.d + (hash(k + i * 3) - 0.5) * 7, b.v.x * 0.5, b.v.y * 0.6, (h - 0.5) * 3, 3 + 3 * h, 1.5, 0.6); if (k < 4) this.chip(x + (h - 0.5) * 3, y, a.p.z + (hash(k * 5 + i) - 0.5) * 6, b.v.x + (h - 0.5) * 4, b.v.y + 2 * h, (hash(k * 9 + i) - 0.5) * 5); } b.mate = -1;
        }
        const wy = ctx.waterY(b.p.x, b.p.z - this.d), under = Math.max(0, Math.min(1, (wy - b.p.y + b.r) / (2 * b.r)));
        if (under > 0.02 && b.mode === 1) { b.mode = 2; b.wet = T; this.splash(b, wy, -b.v.y); }
        b.v.y += GRAV * (under / 0.74 - 1) * dt; const drag = Math.exp(-under * (big ? 0.85 : 1.9) * dt * (1 + 0.09 * Math.abs(b.v.y))), flat = Math.exp(-under * 0.75 * dt); b.v.y *= drag; b.v.x *= flat; b.v.z *= flat; b.w.multiplyScalar(Math.exp(-under * 1.15 * dt));
        const u = b.p.x - this.centre(this.d - b.p.z), room = LIMIT + b.r * 1.35; if (u < room + 3 && b.v.x < 0) b.v.x *= Math.exp(-dt * 4 * Math.min(1, (room + 3 - u) / 3)); if (u < room) b.p.x += (room - u) * Math.min(1, dt * 6);
        if (big && b.mode === 2) for (let j = 0; j < PIECES; j++) { const c = B[j]; if (j === i || c.mode !== 2) continue; const dx = b.p.x - c.p.x, dz = b.p.z - c.p.z, near = (b.r + c.r) * 1.25, l = Math.hypot(dx, dz) + 0.01; if (l < near) { const f = ((near - l) / l) * 1.6 * dt; b.v.x += dx * f; b.v.z += dz * f; } }
        b.p.addScaledVector(b.v, dt); const s = b.w.length(); if (s > 1e-4) b.q.premultiply(q0.setFromAxisAngle(v0.copy(b.w).divideScalar(s), s * dt)).normalize();
        if (b.mode === 2 && dt > 0) { const a = T - b.wet, rock = Math.exp(-a / 7) * (big ? 0.34 : 0.7) * dt; b.w.x += Math.sin(a * 1.45 + b.sway) * rock; b.w.z += Math.cos(a * 1.2 + b.sway * 2) * rock; if (big && a > 1 && a < 4.5 && b.v.y > 0.8 && hash(v.time * 11 + i) < 0.25) this.spray.spawn(b.p.x + (hash(v.time + i) - 0.5) * b.r * 2, wy + 0.5, b.p.z - this.d + (hash(v.time * 3 + i) - 0.5) * b.r * 2, 0, 1.6, 0, 2.6, 1.2, 0.4); } // coming up, water runs off it
      }
      const w = T - 2.6, bm = this.bore.mesh; if (w > 0 && w < 9) {
        const k = w / 9, crest = 32 - 11.5 * Math.min(1, k * 1.5), high = 6.6 * sstep(0, 0.16, k) * (1 - 0.55 * sstep(0.25, 0.66, k)) * (1 - sstep(0.6, 1, k)), q = this.d + 12; this.bore.at.value.set(crest, high, w); bm.visible = true; bm.position.set(this.centre(q), ctx.waterY(this.centre(q) + crest, -q) * 0.7, -q); bm.rotation.y = -this.heading(q);
        this.foamT += dt; if (this.foamT > 0.11) { this.foamT = 0; const a = hash(v.time * 17) - 0.5, z = a * 74; WATER_FOAM.burst?.(this.centre(q + z) + crest + (z * z) / 430 + 2 + hash(v.time * 5) * 3, -q - z, 3 + 3 * hash(v.time * 9), 0.9 * (1 - k)); if (high > 1.5) this.jets.spawn(this.centre(q + z * 0.6) + crest - 1, high * Math.exp(-((z * 0.6 / 33) ** 2)) * 0.9, -q - z * 0.6, -3.5, 2.2 + 2 * hash(v.time * 23), 0, 1.6 + hash(v.time * 41)); }
      } else bm.visible = false;
    }
    this.spray.update(v.dt, 1.6, 1.15); this.jets.update(v.dt); this.send(false);
  }
  private send(cut: boolean) {
    const P = this.P.array as THREE.Vector4[], Q = this.Q.array as THREE.Vector4[], P1 = this.P1.array as THREE.Vector4[], Q1 = this.Q1.array as THREE.Vector4[];
    for (let i = 0; i < this.n; i++) { const b = this.body[i]; P1[i].copy(P[i]); Q1[i].copy(Q[i]); v0.copy(b.home).multiplyScalar(b.scale).applyQuaternion(b.q); P[i].set(b.p.x - v0.x, b.p.y - v0.y, b.p.z - v0.z, b.scale); Q[i].set(b.q.x, b.q.y, b.q.z, b.q.w); if (cut) { P1[i].copy(P[i]); Q1[i].copy(Q[i]); } }
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); this.spray.dispose(); this.jets.dispose(); this.bore.dispose(); }
}
