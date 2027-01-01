// Shared pieces for showpieces, wildlife, events and hidden areas: mist, falling water, light shafts, animals that bend.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, cos, dot, float, mix, mx_fractal_noise_float, mx_noise_float, normalLocal, normalize, positionGeometry, positionLocal, positionPrevious, positionWorld, sin, smoothstep, transformNormalToView, uniform, uv, varying, vec3, length } from 'three/tsl';
import { G, adds, skyIrradiance } from './shared.ts';
import { loadPack, makePropMaterial, type PropModel, type PropMaterialOptions } from './propbank.ts';
type N = any;

/** Use for every positionNode: keeps motion vectors right for things whose vertices are placed in the shader. */
export const still = (p: () => N): N => (Fn as N)((_: N, b: N) => { const v = (p() as N).toVar(); if (b.needsPreviousData?.()) (positionPrevious as N).assign(v); return v; })();
const up = vec3(0, 1, 0);
export const skyLight = (k = 1): N => (skyIrradiance(up) as N).mul(0.55 * k).add((G.sunColor as N).mul(0.07 * k));

/** Moves a model built along a straight river (x = sideways, -z = forward) onto the real, curving one. */
export function bendInto(mesh: THREE.Mesh, src: THREE.BufferGeometry, centre: (d: number) => number, d0: number, flip = 1) {
  const a = src.attributes.position.array as Float32Array, g = mesh.geometry, b = g.attributes.position.array as Float32Array;
  for (let i = 0; i < a.length; i += 3) { b[i] = centre(d0 - a[i + 2]) + a[i] * flip; b[i + 1] = a[i + 1]; b[i + 2] = a[i + 2]; }
  g.attributes.position.needsUpdate = true; mesh.position.set(0, 0, -d0); g.computeBoundingSphere(); mesh.updateMatrixWorld();
}
/** A model that will be bent: own copy of the positions, everything else shared. */
export function bendable(m: PropModel, mat: THREE.Material, shadow = true): { mesh: THREE.Mesh; src: THREE.BufferGeometry } {
  const src = m.lods[0], g = new THREE.BufferGeometry(); for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]); g.setAttribute('position', (src.attributes.position as THREE.BufferAttribute).clone()); g.setIndex(src.index);
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = shadow; mesh.receiveShadow = true; return { mesh, src };
}

/** Soft lit mist and spray. Fixed pool; spawn() reuses the oldest. */
export class Puffs {
  mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private s: Float32Array; private k = 0; readonly max: number; live = 0;
  constructor(max: number, o: { tint?: THREE.ColorRepresentation; density?: number; glow?: number } = {}) {
    this.max = max; const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = max;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ia', this.a); g.setAttribute('ib', this.b); this.s = new Float32Array(max * 8); // x y z vx vy vz age life ; size in a.w, alpha b.x, seed b.y
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), ia = attribute('ia', 'vec4') as N, ib = attribute('ib', 'vec2') as N, sd = varying(ib.y) as N;
    m.positionNode = still(() => { const f = normalize(cameraPosition.sub(ia.xyz)) as N, r = normalize(vec3(f.z, 0, f.x.negate())) as N, u = f.cross(r), p = positionGeometry as N, c = cos(ib.y.mul(40).add(ib.y.mul(G.time as N).mul(0.6))) as N, s = sin(ib.y.mul(40).add(ib.y.mul(G.time as N).mul(0.6))) as N; return ia.xyz.add(r.mul(p.x.mul(c).sub(p.y.mul(s))).add(u.mul(p.x.mul(s).add(p.y.mul(c)))).mul(ia.w)); });
    const c = (uv() as N).sub(0.5).mul(2), n = mx_fractal_noise_float(vec3(c.mul(1.3), sd.mul(31).add((G.time as N).mul(0.12))) as N, 3) as N, d = float(1).sub(length(c).add(n.mul(0.45))).clamp(0, 1);
    const near = smoothstep(1.2, 5, length((cameraPosition as N).sub(positionWorld)));
    m.opacityNode = d.mul(d).mul(varying(ib.x) as N).mul(o.density ?? 1).mul(near) as N; const t = new THREE.Color(o.tint ?? 0xffffff);
    m.colorNode = skyLight(1.05).mul(vec3(t.r, t.g, t.b)).add(vec3(t.r, t.g, t.b).mul(o.glow ?? 0)) as N; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.visible = false;
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, alpha: number) {
    const k = this.k; this.k = (k + 1) % this.max; const s = this.s, i = k * 8; s[i] = x; s[i + 1] = y; s[i + 2] = z; s[i + 3] = vx; s[i + 4] = vy; s[i + 5] = vz; s[i + 6] = 0; s[i + 7] = life; this.b.setXY(k, 0, (k * 0.618) % 1); this.size[k] = size; this.alpha[k] = alpha;
  }
  private size: number[] = []; private alpha: number[] = [];
  update(dt: number, gravity = 0, grow = 0.6) {
    this.live = 0; const s = this.s;
    for (let k = 0; k < this.max; k++) {
      const i = k * 8; if (s[i + 7] <= 0) continue; s[i + 6] += dt; const t = s[i + 6] / s[i + 7]; if (t >= 1) { s[i + 7] = 0; this.b.setX(k, 0); this.a.setW(k, 0); continue; }
      this.live++; s[i + 4] -= gravity * dt; s[i] += s[i + 3] * dt; s[i + 1] += s[i + 4] * dt; s[i + 2] += s[i + 5] * dt;
      this.a.setXYZW(k, s[i], s[i + 1], s[i + 2], this.size[k] * (0.5 + grow * t)); this.b.setX(k, this.alpha[k] * Math.min(1, t * 6) * (1 - t));
    }
    this.mesh.visible = this.live > 0; if (this.live) { this.a.needsUpdate = true; this.b.needsUpdate = true; }
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** Sheet of falling water. uv.y = metres fallen, uv.x = metres across; the vertex attribute edge (0..1) thins the sides. */
export function fallMaterial(density = 1): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), u = uv() as N, e = varying(attribute('edge', 'float') as N) as N, t = G.time as N;
  const fall = u.y.sub(t.mul(7.5).add(u.y.mul(-0.12).mul(0))), a = mx_fractal_noise_float(vec3(u.x.mul(2.1), fall.mul(0.23), t.mul(0.3)) as N, 4) as N, b = mx_noise_float(vec3(u.x.mul(9), fall.mul(0.6), 3) as N) as N;
  const torn = mx_noise_float(vec3(u.x.mul(1.4), fall.mul(0.55), 9) as N).mul(smoothstep(1, 12, u.y)).mul(0.55) as N; // the sheet breaks up on its way down
  const d = a.mul(0.95).add(b.mul(0.35)).add(0.42).clamp(0, 1), thin = smoothstep(0, 14, u.y).mul(0.35), k = smoothstep(0.05, 0.55, d.sub(thin.mul(0.5)).add(torn));
  m.opacityNode = k.mul(e).mul(density).mul(smoothstep(0.8, 4, length((cameraPosition as N).sub(positionWorld)))) as N; const back = dot(normalize((cameraPosition as N).sub(positionWorld)), (G.sunDir as N).negate()).max(0).pow(4);
  m.colorNode = mix(vec3(0.42, 0.6, 0.66), vec3(1, 1, 1), d).mul(skyLight(1.1)).add((G.sunColor as N).mul(back.mul(0.09))) as N; return m;
}
/** Churned water where a fall hits: a low, ragged bank of white along a line, thick at the water and torn at the top. uv.x = metres along, uv.y = 0 at the water, 1 at the top. */
export function boilMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), u = uv() as N, e = varying(attribute('edge', 'float') as N) as N, t = G.time as N;
  const n = mx_fractal_noise_float(vec3(u.x.mul(1.3), u.y.mul(2.2).sub(t.mul(1.9)), t.mul(0.6)) as N, 4) as N, k = float(1).sub(u.y).add(n.mul(0.75)).sub(0.15);
  m.opacityNode = smoothstep(0.1, 0.65, k).mul(e).mul(0.85).mul(smoothstep(0.8, 3.5, length((cameraPosition as N).sub(positionWorld)))) as N; m.colorNode = mix(vec3(0.62, 0.76, 0.8), vec3(1, 1, 1), k.clamp(0, 1)).mul(skyLight(1.05)) as N; return m;
}
/** Two banks leaning away from each other along the line a to b, each `h` high. */
export function boilGeometry(a: THREE.Vector3, b: THREE.Vector3, h = 1.1): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], E: number[] = [], I: number[] = [], w = a.distanceTo(b), nx = Math.max(6, Math.round(w)), dx = (b.x - a.x) / w, dz = (b.z - a.z) / w; let o = 0;
  for (const s of [-1, 1]) { for (let j = 0; j <= 4; j++) for (let i = 0; i <= nx; i++) { const q = i / nx, v = j / 4, out = s * (0.15 + v * 0.9 + 0.2 * Math.sin(q * 9 + s)); P.push(a.x + (b.x - a.x) * q - dz * out, -0.7 + v * (h + 0.7) * (0.8 + 0.2 * Math.sin(q * 13 + s * 2)), a.z + (b.z - a.z) * q + dx * out); U.push(q * w + s * 7, v); E.push(Math.min(1, Math.min(q, 1 - q) * 7)); } for (let j = 0; j < 4; j++) for (let i = 0; i < nx; i++) { const k = o + j * (nx + 1) + i; I.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); } o += 5 * (nx + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); return g;
}
/** Water sheet leaving a lip and arcing outward. lip(s) and foot(s) give both ends for s in 0..1 along the lip. */
export function fallGeometry(lip: (s: number, o: THREE.Vector3) => void, foot: (s: number, o: THREE.Vector3) => void, nx = 14, ny = 22): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], E: number[] = [], I: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), l0 = new THREE.Vector3(), l1 = new THREE.Vector3(); lip(0, l0); lip(1, l1); const w = l0.distanceTo(l1);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s = i / nx, t = j / ny; lip(s, a); foot(s, b); const q = Math.sqrt(t); p.set(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * q); P.push(p.x, p.y, p.z); U.push(s * w, t * (a.y - b.y)); E.push(Math.min(1, Math.min(s, 1 - s) * 6) * Math.min(1, t * 12 + 0.5)); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; I.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); g.setIndex(I); return g;
}
/** Dusty beams of light. Each shaft is two crossed quads; uv.y runs down the beam. */
export function shaftMaterial(color: THREE.ColorRepresentation, k = 1): THREE.MeshBasicNodeMaterial {
  const m = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), u = uv() as N, c = new THREE.Color(color), across = float(1).sub(abs(u.x.sub(0.5)).mul(2)).max(0);
  const dust = mx_fractal_noise_float((positionWorld as N).mul(vec3(0.5, 0.35, 0.5)).add(vec3(0, (G.time as N).mul(-0.12), (G.time as N).mul(0.08))) as N, 3) as N, near = smoothstep(1, 9, length((cameraPosition as N).sub(positionWorld)));
  m.colorNode = (G.sunColor as N).mul(0.09).add(skyIrradiance(up).mul(0.06)).mul(vec3(c.r, c.g, c.b)).mul(across.pow(1.5)).mul(smoothstep(0, 0.08, u.y)).mul(float(1).sub(u.y).pow(1.2)).mul(dust.mul(0.7).add(0.75)).mul(near).mul(k) as N; m.fog = false; return m;
}
export function shaftGeometry(list: { a: [number, number, number]; b: [number, number, number]; w: number }[]): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], I: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s1 = new THREE.Vector3(), s2 = new THREE.Vector3(); let k = 0;
  for (const s of list) { a.set(...s.a); b.set(...s.b); d.subVectors(b, a).normalize(); s1.set(0, 0, 1).cross(d).normalize(); s2.crossVectors(d, s1); for (const q of [s1, s2]) { const w = s.w / 2, w2 = w * 1.5; P.push(a.x - q.x * w, a.y - q.y * w, a.z - q.z * w, a.x + q.x * w, a.y + q.y * w, a.z + q.z * w, b.x - q.x * w2, b.y - q.y * w2, b.z - q.z * w2, b.x + q.x * w2, b.y + q.y * w2, b.z + q.z * w2); U.push(0, 0, 1, 0, 0, 1, 1, 1); I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); k += 4; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

/** Animal with a flexing spine. Swimming mammals beat up and down. mesh.userData.flex = [phase, amount]. */
const flexU = uniform(new THREE.Vector2()).onObjectUpdate(({ object }: any, self: any) => { const f = object.userData.flex; if (f) self.value.set(f[0], f[1]); }) as N;
export function swimMaterial(length_: number, o: PropMaterialOptions = {}): THREE.MeshStandardNodeMaterial {
  const m = makePropMaterial({ ...o, noWaterline: true }); m.positionNode = still(() => { const p = positionLocal as N, k = p.z.div(length_), a = smoothstep(-0.25, 0.55, k); return p.add(vec3(0, (sin as N)(flexU.x.sub(k.mul(4.2))).mul(a).mul(flexU.y).mul(length_ * 0.16).add(k.mul(k).mul(flexU.y).mul(length_ * -0.1)), 0)); }); return m;
}
/** Up to max birds in one draw. set() places one; wings beat in the shader. */
export class Flock {
  mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; n = 0; private g: THREE.InstancedBufferGeometry; readonly max: number;
  constructor(m: PropModel, max: number) {
    this.max = max; const s = m.lods[0], g = this.g = new THREE.InstancedBufferGeometry(); g.index = s.index; for (const k of ['position', 'normal', 'tint']) g.setAttribute(k, s.attributes[k]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ia', this.a); g.setAttribute('ib', this.b);
    const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }), ia = attribute('ia', 'vec4') as N, ib = attribute('ib', 'vec4') as N, t = varying(attribute('tint', 'vec4') as N) as N; // ia: position, scale; ib: yaw, bank, phase, beat
    const turn = (v: N) => { const cb = cos(ib.y) as N, sb = sin(ib.y) as N, c = cos(ib.x) as N, s2 = sin(ib.x) as N, x = v.x.mul(cb).sub(v.y.mul(sb)), y = v.x.mul(sb).add(v.y.mul(cb)); return vec3(x.mul(c).add(v.z.mul(s2)), y, v.z.mul(c).sub(x.mul(s2))) as N; };
    mat.positionNode = still(() => { const p = positionGeometry as N, w = abs(p.x), f = sin(ib.z.sub(w.mul(2.2))).mul(ib.w).add(0.12), q = vec3(p.x.mul(float(1).sub(f.mul(f).mul(0.28))), p.y.add(w.mul(f)).sub(sin(ib.z).mul(ib.w).mul(0.05)), p.z); return turn(q).mul(ia.w).add(ia.xyz); });
    mat.normalNode = (transformNormalToView as N)(varying(turn(normalLocal))); mat.colorNode = t.rgb.mul(t.rgb) as N; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, scale: number, yaw: number, bank: number, phase: number, beat: number) { if (this.n >= this.max) return; this.a.setXYZW(this.n, x, y, z, scale); this.b.setXYZW(this.n++, yaw, bank, phase, beat); }
  end() { this.mesh.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) { this.a.needsUpdate = true; this.b.needsUpdate = true; } }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
export const pack = loadPack;
export const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
