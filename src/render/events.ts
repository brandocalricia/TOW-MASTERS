// Plays the rare event a run was dealt (data/events.ts). `active` says what is happening; `onSeen` fires once the player has it in view.
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cos, dot, float, length, mix, mx_noise_float, normalView, normalize, positionGeometry, positionLocal, positionViewDirection, sin, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl';
import type { Ctx, RenderModule, View } from './types.ts';
import { smoothstep as ss } from '../core/rng.ts';
import { RARE_EVENTS, planEvent, type EventId, type PlannedEvent, type RareEvent } from '../data/events.ts';
import { G } from './shared.ts';
import { Puffs, hash, pack, still, swimMaterial } from './fx.ts';
import { makePropMaterial, type PropModel } from './propbank.ts';
import { loadout } from '../game/loadout.ts';
type N = any;
/** 1 = lights may flicker, 0 = reduced flashing (the player's setting, read when an event begins) */
const flash = uniform(1);
/** The sea's own glow, so the glowing tide can turn it up and put it back */
export interface Plankton { get(): number; set(v: number): void }

/** Many small lights in one draw. shape 0 = point, 1 = paper lantern, 2 = streak on water. */
class Lights {
  mesh: THREE.Mesh; a: THREE.InstancedBufferAttribute; c: THREE.InstancedBufferAttribute; readonly n: number;
  constructor(n: number, shape: 0 | 1 | 2, gain = 6) {
    this.n = n; const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ia', this.a); g.setAttribute('ic', this.c);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), ia = attribute('ia', 'vec4') as N, c = varying(attribute('ic', 'vec4') as N) as N, u = (uv() as N).sub(0.5).mul(2);
    if (shape === 2) m.positionNode = still(() => { const p = positionGeometry as N; return ia.xyz.add(vec3(p.x.mul(ia.w), 0.04, p.y.mul(ia.w).mul(1.5))); });
    else m.positionNode = still(() => { const f = normalize(cameraPosition.sub(ia.xyz)) as N, r = normalize(vec3(f.z, 0, f.x.negate())) as N, p = positionGeometry as N, k = ia.w.mul(shape ? 1 : 1).add(length((cameraPosition as N).sub(ia.xyz)).mul(shape ? 0.0006 : 0.0016)) as N; return ia.xyz.add(r.mul(p.x.mul(k))).add(f.cross(r).mul(p.y.mul(k))); });
    const d = length(u) as N; let e: N;
    if (shape === 1) { const w = u.y.mul(0.16).add(0.4), body = float(1).sub(smoothstep(-0.04, 0.03, abs(u.x).sub(w).max(abs(u.y).sub(0.55)))), hot = float(1).sub(length(u.sub(vec3(0, -0.4, 0).xy)).mul(0.85)).max(0); e = body.mul(hot.mul(1.1).add(0.18)).add(float(1).sub(d).max(0).pow(3).mul(0.12)); }
    else if (shape === 2) { const n2 = mx_noise_float(vec3(u.mul(3.2), c.w.mul(9).add((G.time as N).mul(0.7))) as N) as N; e = float(1).sub(d).max(0).mul(smoothstep(0.05, 0.5, n2.add(0.15))).add(float(1).sub(d).max(0).pow(3).mul(0.25)); }
    else e = float(1).sub(smoothstep(0.12, 0.3, d)).add(float(1).sub(d).max(0).pow(3).mul(0.35));
    m.colorNode = c.rgb.mul(e).mul(gain) as N; if (shape !== 1) m.fog = false; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 14; this.mesh.visible = false;
  }
  flush() { this.a.needsUpdate = true; this.c.needsUpdate = true; }
}
/** k = seconds since it began, e = 0..1 presence (fades in and out) */
interface Show { root: THREE.Object3D; begin(v: View, ctx: Ctx, side: number): void; step(k: number, e: number, v: View, ctx: Ctx, side: number): void; /** put back what it changed */ end?(): void }

function meteors(): Show {
  const n = 110, q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n; const s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { s[i * 4] = hash(i * 3) * 0.95 + 0.02; s[i * 4 + 1] = hash(i * 7); s[i * 4 + 2] = hash(i * 11); s[i * 4 + 3] = 0.45 + hash(i * 13) ** 3 * 1.5; } g.setAttribute('is', new THREE.InstancedBufferAttribute(s, 4));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), is = attribute('is', 'vec4') as N, t = (G.time as N).mul(0.17).add(is.x).fract().mul(5.8) as N, life = varying(t) as N;
  m.positionNode = still(() => { const az = is.y.sub(0.5).mul(2.6), el = is.z.mul(0.55).add(0.3), dir = normalize(vec3(sin(az), el, (cos(az) as N).negate())) as N, vel = normalize(vec3(is.y.sub(0.5).mul(1.3).add(0.75), -0.55, 0.12)) as N, head = dir.mul(3200).add(vel.mul(t.mul(1100))), side = normalize(dir.cross(vel)) as N, p = positionGeometry as N, len = smoothstep(0, 0.35, t).mul(620).mul(is.w); return (cameraPosition as N).add(head).add(vel.mul(p.x.sub(0.5).mul(len))).add(side.mul(p.y.mul(is.w.mul(20)))); });
  const u = uv() as N, core = float(1).sub(abs(u.y.sub(0.5)).mul(2)).max(0).pow(2.5), tail = u.x.pow(2.6), fade = float(1).sub(smoothstep(0.7, 1.7, life)).mul(smoothstep(0, 0.08, life));
  m.colorNode = mix(vec3(0.25, 0.7, 1), vec3(1, 0.95, 0.85), tail).mul(core).mul(tail).mul(fade).mul((flash as N).mul(15).add(7)) as N; m.fog = false;
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; return { root: mesh, begin() {}, step(_k, e) { g.instanceCount = Math.round(n * e * (0.35 + 0.65 * flash.value)); mesh.visible = g.instanceCount > 0; } };
}
/** Three leaps, each timed so the whale hangs in the air just ahead of the rider and falls back beside them. */
function breach(w: Map<string, PropModel>): Show {
  const root = new THREE.Group(), mesh = new THREE.Mesh(w.get('whale')!.lods[0], swimMaterial(13.4)), sp = new Puffs(320, { density: 0.95, tint: 0xdcefff }), Z = 1.5; mesh.castShadow = true; mesh.frustumCulled = false; mesh.scale.setScalar(Z); mesh.userData.flex = [0, 0.35]; root.add(mesh, sp.mesh); let d = 0, last = -1, wet = false, up = false;
  return { root, begin() { last = -1; }, step(k, _e, v, ctx, side) {
    const c = Math.floor(k / 8.5), t = k - c * 8.5, T = 3.3; if (c !== last) { last = c; d = v.rider.d + v.speed * 3.1 + 33; wet = up = true; }
    const sd = side * (c === 1 ? -1 : 1), a = (t - 1.6) / T, x = ctx.sim.path.centre(d) + sd * (18.5 + Math.max(0, a) * 4), z = -d - a * 8, w0 = ctx.waterY(x, -d); mesh.visible = a > -0.4 && a < 1.3 && c < 3;
    const y = -12 + 4 * 20.5 * a * (1 - a), th = 1.3 - 1.75 * Math.max(0, Math.min(1.1, a)); mesh.position.set(x, w0 + y, z); mesh.rotation.set(th, -ctx.sim.heading(d) + sd * 0.35, sd * Math.max(0, a) * 1.9, 'YXZ'); (mesh.userData.flex as number[])[0] = k * 2;
    if (c > 2) { sp.update(v.dt, 9, 1.1); return; }
    // the water domes, tears open, streams off the body, and the fall throws up a wall of white
    if (up && a > 0.1) { up = false; for (let i = 0; i < 46; i++) { const h = hash(i * 1.9 + c), q = hash(i * 3.1 + c), an = h * 6.283; sp.spawn(x + Math.cos(an) * 3.4, w0 + 0.2, z + Math.sin(an) * 3.4, Math.cos(an) * (2 + 4 * q), 5 + 9 * q, Math.sin(an) * (2 + 4 * q), 2.6 + 2.6 * h, 1.7 + h, 0.95); } }
    if (a > 0.05 && a < 0.8) for (let i = 0; i < 2; i++) { const h = hash(k * 31 + i), q = hash(k * 57 + i), s = (h - 0.5) * 13; sp.spawn(x + (q - 0.5) * 3, Math.max(w0 + 0.3, w0 + y + Math.sin(th) * s), z - Math.cos(th) * s, (q - 0.5) * 2, 0.5, 0, 1.6 + 1.8 * q, 1.2, 0.8); }
    if (wet && a > 0.84) { wet = false; for (let i = 0; i < 130; i++) { const h = hash(i * 1.3 + c), q = hash(i * 2.7 + c), an = h * 6.283, r = 3 + 5 * hash(i * 5.1); sp.spawn(x + Math.cos(an) * r, w0 + 0.3, z - 2 + Math.sin(an) * r * 1.5, Math.cos(an) * (3 + 7 * q), 7 + 15 * q * q, Math.sin(an) * (3 + 7 * q), 3.5 + 5 * q, 2.4 + h * 1.2, 0.98); } }
    sp.update(v.dt, 9, 1.1); } };
}
function saucer(w: Map<string, PropModel>): Show {
  const root = new THREE.Group(), mat = makePropMaterial({ noWaterline: true }), mesh = new THREE.Mesh(w.get('saucer')!.lods[0], mat); mesh.castShadow = true; mesh.scale.setScalar(1.25); mesh.userData.rim = new THREE.Color(0.2, 0.7, 1);
  const cone = new THREE.CylinderGeometry(1.6, 6.5, 1, 40, 1, true).translate(0, -0.5, 0), bm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), u = uv() as N, face = abs(dot(normalView as N, positionViewDirection as N)) as N;
  bm.colorNode = vec3(0.25, 1, 0.8).mul(face.pow(1.6)).mul(u.y.mul(0.75).add(0.12)).mul((sin as N)(u.y.mul(46).add((G.time as N).mul(9))).mul((flash as N).mul(0.18)).add(0.82)).mul(0.6) as N; bm.fog = false; const beam = new THREE.Mesh(cone, bm); beam.renderOrder = 15; root.add(mesh, beam);
  const wake = new Puffs(40, { tint: 0xa8ffe8, density: 0.45, glow: 0.12 }); root.add(wake.mesh); return { root, begin() {}, step(k, e, v, ctx, side) {
    const inn = ss(0, 3.5, k), out = ss(27.5, 29.5, k), d = v.rider.d + 34 + 26 * (1 - inn) * 6 + Math.sin(k * 0.6) * 9 + out * out * 900, u = side * (17 + Math.sin(k * 0.43) * 3) * (k > 13 && k < 22 ? Math.cos(ss(13, 15.5, k) * Math.PI) : k >= 22 ? -1 : 1), y = 13 + Math.sin(k * 1.1) * 1.4 + 60 * (1 - inn) + out * 380, x = ctx.sim.path.centre(Math.min(d, v.rider.d + 200)) + u; mesh.position.set(x, y, -d); mesh.rotation.set(Math.sin(k * 0.6 + 1.5) * 0.16, k * 1.5, Math.cos(k * 0.43) * -0.18 * side);
    beam.visible = inn > 0.95 && out < 0.05; const wy = ctx.waterY(x, -d); beam.position.set(x, y - 0.9, -d); beam.scale.set(1, Math.max(0.1, y - 0.9 - wy), 1); if (beam.visible && hash(k * 91) < 0.35) { const a = hash(k * 17) * 6.28; wake.spawn(x + Math.cos(a) * 6, wy + 0.3, -d + Math.sin(a) * 6, Math.cos(a) * -2, 2.5, Math.sin(a) * -2, 2.5, 1.6, 0.5); } wake.update(v.dt); mesh.visible = e > 0; } };
}
function ghost(w: Map<string, PropModel>): Show {
  const root = new THREE.Group(), mat = makePropMaterial({ noWaterline: true }); mat.transparent = true; const p = positionLocal as N, n = mx_noise_float(p.mul(0.45).add(vec3(0, (G.time as N).mul(0.25), 0)) as N) as N; mat.opacityNode = n.mul(0.35).add(0.72).mul(smoothstep(-0.8, 1.2, p.y)).clamp(0, 1) as N;
  const mesh = new THREE.Mesh(w.get('ghost')!.lods[0], mat); mesh.userData.rim = new THREE.Color(1.6, 5.4, 4); const fog = new Puffs(70, { tint: 0xbfe8dc, density: 0.4, glow: 0.05 }); root.add(mesh, fog.mesh); let d = 0; mat.depthWrite = true;
  return { root, begin(v) { d = v.rider.d + 150; }, step(k, e, v, ctx, side) { d += v.dt * v.speed * 0.72; const u = side * (33 - 6 * ss(4, 20, k)), x = ctx.sim.path.centre(d) + u, w0 = ctx.waterY(x, -d); mesh.position.set(x, w0 - 0.2 - 5 * (1 - e), -d); mesh.rotation.set(Math.sin(k * 0.5) * 0.03, -ctx.sim.heading(d) - side * 0.1, Math.sin(k * 0.7) * 0.05); if (hash(k * 77) < 0.7) { const a = hash(k * 13), b = hash(k * 29); fog.spawn(x + (a - 0.5) * 16, w0 + 0.8, -d + (b - 0.5) * 34, -side * 0.6, 0.15, 0, 10 + 6 * a, 5, 0.55 * e); } fog.update(v.dt); } };
}
/** The sea lights up by itself wherever something stirs it: wake, crests, splashes. A few sparks drift between. */
function glowtide(p: Plankton): Show {
  const L = new Lights(170, 0, 2.2); let base = 0, on = false, init = false; const root = L.mesh as THREE.Object3D;
  return { root, begin() { if (!on) base = p.get(); on = true; init = false; }, end() { if (on) p.set(base); on = false; }, step(_k, e, v, ctx) {
    p.set(base + (3.2 - base) * e); const A = L.a.array as Float32Array;
    for (let i = 0; i < L.n; i++) { const k = i * 4; let d = -A[k + 2]; if (!init || d < v.rider.d - 14 || d > v.rider.d + 120) { d = v.rider.d + (init ? 90 + hash(i + v.time) * 28 : -10 + hash(i) * 125); A[k] = ctx.sim.path.centre(d) + (hash(i * 3.1 + v.time) - 0.5) * 46; A[k + 2] = -d; A[k + 3] = 0.03 + hash(i * 7) * 0.05; } if (((i + Math.floor(v.time * 60)) & 3) === 0 || !init) A[k + 1] = ctx.waterY(A[k], A[k + 2]) + 0.06; const q = (0.45 + 0.4 * Math.sin(v.time * 1.1 + i * 2)) * e; L.c.setXYZW(i, 0.08 * q, 0.7 * q, q, 0); } init = true; L.flush(); L.mesh.visible = e > 0; } };
}
function lanterns(): Show {
  const L = new Lights(210, 1, 3.4); let d0 = 0; return { root: L.mesh, begin(v) { d0 = v.rider.d; }, step(k, e, v, ctx) {
    for (let i = 0; i < L.n; i++) { const b = hash(i * 1.7), t = Math.max(0, k - hash(i * 5.3) * 14), span = 420; let d = d0 + 30 + b * span; while (d < v.rider.d - 10) d += span; const sd = i & 1 ? 1 : -1, u = sd * (15.5 + hash(i * 3.9) ** 1.5 * 60) + Math.sin(v.time * 0.23 + i) * 2, y = 0.5 + t * (1.0 + hash(i * 2.3) * 1.1) + Math.sin(v.time * 0.9 + i * 2) * 0.3, f = (0.75 + 0.25 * flash.value * Math.sin(v.time * 9 + i * 7)) * e * Math.min(1, t * 0.8); L.a.setXYZW(i, ctx.sim.path.centre(d) + u, y, -d, 1.5); L.c.setXYZW(i, f, 0.44 * f, 0.11 * f, 0); } L.flush(); L.mesh.visible = e > 0; } };
}
const SHAPES: ((i: number, n: number, o: number[]) => void)[] = [
  (i, n, o) => { // a rider on a board, holding a handle
    const seg: [number, number, number, number, number][] = [[-9, -9, 9, -7, 3], [-3, -8, 0, -1, 2], [4, -7.6, 0.6, -1, 2], [0.3, -1, -1.5, 7, 3], [-1.2, 5.5, 7, 4.5, 2], [7, 3, 7, 6, 1], [7, 4.5, 26, 9, 3]], T = 19, k = (i / n) * T; let a = 0; for (const s of seg) { if (k < a + s[4]) { const t = (k - a) / s[4]; o[0] = s[0] + (s[2] - s[0]) * t; o[1] = s[1] + (s[3] - s[1]) * t; o[2] = 0; return; } a += s[4]; } const t = ((k - a) / (T - a)) * 6.283; o[0] = -1.8 + Math.cos(t) * 2; o[1] = 9.6 + Math.sin(t) * 2; o[2] = 0; },
  (i, n, o) => { const t = (i / n) * 6.283, r = 1 + 0.12 * ((i % 3) - 1); o[0] = 16 * Math.sin(t) ** 3 * 0.8 * r; o[1] = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.8 * r; o[2] = 0; },
  (i, n, o) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; o[0] = Math.cos(a) * r * 13; o[1] = y * 13; o[2] = Math.sin(a) * r * 13; },
  (i, n, o) => { const t = i / n, row = i % 5; o[0] = (t - 0.5) * 60; o[1] = Math.sin(t * 12.6) * 5 + row * 2 - 5; o[2] = row * 2; },
];
function drones(): Show {
  const L = new Lights(300, 0, 5), a = [0, 0, 0], b = [0, 0, 0], cols = [[0.1, 0.9, 1], [1, 0.12, 0.5], [0.4, 0.55, 1], [1, 0.6, 0.1]]; return { root: L.mesh, begin() {}, step(k, e, v, ctx, side) {
    const s = Math.floor(k / 9), t = ss(6.8, 8.8, k - s * 9), A = SHAPES[s % 4], B = SHAPES[(s + 1) % 4], d = v.rider.d + 105, x = ctx.sim.path.centre(d) + side * 26, rot = Math.sin(k * 0.4) * 0.5, c = Math.cos(rot), sn = Math.sin(rot), ca = cols[s % 4], cb = cols[(s + 1) % 4];
    for (let i = 0; i < L.n; i++) { A(i, L.n, a); B((i * 7) % L.n, L.n, b); const m = t * t * (3 - 2 * t), px = a[0] + (b[0] - a[0]) * m, py = a[1] + (b[1] - a[1]) * m + Math.sin(m * Math.PI) * (hash(i) - 0.5) * 10, pz = a[2] + (b[2] - a[2]) * m + Math.sin(m * Math.PI) * (hash(i * 3) - 0.5) * 14; const rise = ss(0, 1, e * 1.4 - hash(i * 5) * 0.4); L.a.setXYZW(i, x + px * c + pz * sn, 4 + rise * (30 + py), -d + pz * c - px * sn, 0.42); const q = (0.75 + flash.value * 0.25 * Math.sin(k * 5 + i * 0.13)) * Math.min(1, e * 3); L.c.setXYZW(i, (ca[0] + (cb[0] - ca[0]) * m) * q, (ca[1] + (cb[1] - ca[1]) * m) * q, (ca[2] + (cb[2] - ca[2]) * m) * q, 0); } L.flush(); L.mesh.visible = e > 0; } };
}
function jellies(): Show {
  const pr: THREE.Vector2[] = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * 1.75; pr.push(new THREE.Vector2(Math.sin(a) * 1.0 + (i > 13 ? -(i - 13) * 0.05 : 0), Math.cos(a) * 0.72)); } const bell = new THREE.LatheGeometry(pr.reverse(), 40), P = [...bell.attributes.position.array], U = [...bell.attributes.uv.array], K = Array(P.length / 3).fill(0), I = [...bell.index!.array]; let o = K.length;
  for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.283, r = k % 3 ? 0.88 : 0.35, w = k % 3 ? 0.025 : 0.12, len = k % 3 ? 4.6 : 3; for (let j = 0; j <= 14; j++) for (const s of [-1, 1]) { P.push(Math.cos(a) * r - Math.sin(a) * w * s, -0.12 - (j / 14) * len, Math.sin(a) * r + Math.cos(a) * w * s); U.push(k / 18, j / 14); K.push(1); } for (let j = 0; j < 14; j++) I.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2); o += 30; }
  const n = 18, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); g.instanceCount = n; const ia = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('ia', ia);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), A = attribute('ia', 'vec4') as N, kd = attribute('kind', 'float') as N, vk = varying(kd) as N, t = G.time as N, beat = (sin as N)(t.mul(1.9).add(A.w.mul(37))) as N, sc = A.w.mul(1.0) as N, u = uv() as N, vp = varying(positionGeometry) as N;
  m.positionNode = still(() => { const p = positionGeometry as N, open = smoothstep(0.7, -0.35, p.y).mul(beat).mul(0.2).add(1), drop = p.y.negate().max(0).mul(kd), wig = vec3((sin as N)(drop.mul(1.7).sub(t.mul(2.1)).add(A.w.mul(9))).mul(drop).mul(0.16), beat.mul(0.09), (cos as N)(drop.mul(1.3).sub(t.mul(1.7)).add(A.w.mul(5))).mul(drop).mul(0.16)); return vec3(p.x.mul(open), p.y, p.z.mul(open)).add(wig).mul(sc).add(A.xyz); });
  const nrm = normalize(vec3(vp.x, vp.y.max(0).mul(1.3), vp.z)) as N, rim = float(1).sub(abs(dot(nrm, normalize((cameraPosition as N).sub(varying(positionLocal)) as N)))).pow(1.5) as N, rays = (sin as N)(u.x.mul(6.283 * 12)).mul(0.5).add(0.5).pow(4), hue = varying(A.w.mul(7.3).fract()) as N, col = mix(vec3(0.15, 0.55, 1), vec3(0.85, 0.2, 0.9), hue);
  m.colorNode = col.mul(mix(rim.mul(1.1).add(rays.mul(0.35)).add(0.1), float(1).sub(u.y).pow(1.3).mul(0.55), vk)).mul((G.night as N).mul(0.12).add(0.55)) as N; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 14; let d0 = 0;
  return { root: mesh, begin(v) { d0 = v.rider.d; }, step(k, e, v, ctx) { for (let i = 0; i < n; i++) { let d = d0 + 40 + hash(i * 1.9) * 260; while (d < v.rider.d - 12) d += 260; const s = 1.6 + hash(i * 4.1) ** 2 * 4.2, t2 = Math.max(0, k - hash(i * 6.1) * 9), u2 = (i & 1 ? 1 : -1) * (17 + hash(i * 2.7) * 28); ia.setXYZW(i, ctx.sim.path.centre(d) + u2 + Math.sin(k * 0.3 + i) * 1.5, -s * 1.2 + (t2 * 0.95 + Math.sin(k * 1.9 + i) * 0.2) * e - (1 - e) * 4, -d, s); } ia.needsUpdate = true; mesh.visible = e > 0; } };
}

export class EventDirector implements RenderModule {
  active: RareEvent | null = null; onSeen: (id: EventId) => void = () => {}; onStart: (e: RareEvent) => void = () => {};
  private shows = new Map<EventId, Show>(); private g = new THREE.Group(); private plan: PlannedEvent | null = null; private planned = false; private k = 0; private told = false; private side = 1; private warm = 0; private forced: EventId | null = null;
  private sea: Plankton;
  constructor(sea: Plankton = { get: () => 0, set: () => {} }) { this.sea = sea; }
  async init(ctx: Ctx) {
    const w = await pack('wild.bin'), id = ctx.map.id, make: Record<string, () => Show> = { meteors, breach: () => breach(w), saucer: () => saucer(w), ghostship: () => ghost(w), glowtide: () => glowtide(this.sea), lanterns, drones, jellies };
    for (const e of RARE_EVENTS) if (e.maps.includes(id) && make[e.id]) { const s = make[e.id](); this.shows.set(e.id, s); this.g.add(s.root); } ctx.scene.add(this.g);
  }
  reset() { if (this.active) this.shows.get(this.active.id)?.end?.(); this.active = null; this.planned = false; this.forced = null; for (const s of this.shows.values()) s.root.visible = false; }
  /** Starts an event now, for tests and the debug overlay. */
  force(id: EventId) { this.forced = id; }
  update(v: View, ctx: Ctx) {
    if (this.warm < 10) { this.warm++; for (const s of this.shows.values()) s.root.visible = true; if (this.warm === 10) for (const s of this.shows.values()) s.root.visible = false; }
    if (!this.planned && v.rider.d > 60) { this.planned = true; this.plan = ctx.sim.free ? null : planEvent(ctx.map.id, v.hour, v.weather, ctx.seed); }
    if (!this.active) {
      const f = this.forced, go = f ? RARE_EVENTS.find((e) => e.id === f)! : this.plan && v.rider.d > this.plan.at ? this.plan.event : null; if (!go) return;
      this.side = f ? 1 : this.plan!.side; this.plan = null; this.forced = null; this.active = go; this.k = 0; this.told = false; flash.value = loadout.noFlash ? 0 : 1; if (go.id === 'leviathan') ctx.sim.summon(); else this.shows.get(go.id)?.begin(v, ctx, this.side); this.onStart(go);
    }
    const a = this.active!; this.k += v.dt; const e = ss(0, 3, this.k) * (1 - ss(a.seconds - 4, a.seconds, this.k)), s = this.shows.get(a.id);
    if (s) { s.root.visible = true; s.step(this.k, e, v, ctx, this.side); } if (!this.told && this.k > 5) { this.told = true; this.onSeen(a.id); }
    if (a.id === 'leviathan' ? ctx.sim.monster?.phase === 'done' || !ctx.sim.monster : this.k > a.seconds) { if (s) { s.root.visible = false; s.end?.(); } this.active = null; }
  }
  dispose() { this.g.removeFromParent(); this.g.traverse((o: any) => o.material?.dispose()); }
}
