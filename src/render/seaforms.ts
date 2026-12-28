// Things made of water: the breaking wave used as a ramp in Storm Front, and the waterspout.
import * as THREE from 'three/webgpu';
import { attribute, bumpMap, cameraPosition, dot, float, mix, mx_fractal_noise_float, normalWorld, normalize, positionLocal, positionWorld, positionGeometry, smoothstep, uv, varying, vec3, vec4, sin, abs } from 'three/tsl';
import { G, nightFill, skyIrradiance } from './shared.ts';
import type { PropModel } from './propbank.ts';
type N = any;

/** A wave whose back is exactly the ramp the physics uses, breaking away from the rider at the lip. uv.x = foam, uv.y = 0..1 height in the wave. */
export function waveRampModel(L: number, W: number, h: number, variant: number): PropModel {
  const nx = 46, ny = 54, g = new THREE.BufferGeometry(), pos: number[] = [], f: number[] = [], idx: number[] = [], S = 2.4;
  const top = (t: number) => h * (0.35 * t + 0.65 * t * t);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const s = i / nx, x = (s - 0.5) * (W + S * 2), side = Math.max(0, (Math.abs(x) - W / 2) / S), fall = Math.cos(Math.min(1, side) * Math.PI) * 0.5 + 0.5, wob = Math.sin(x * 1.7 + variant * 2) * 0.12 + Math.sin(x * 4.1) * 0.05;
    let y: number, d: number, foam = 0; const v = j / ny;
    if (v < 0.62) { const t = v / 0.62; d = -L / 2 + L * t; y = top(t) - 0.25 * Math.max(0, 1 - t * 14); foam = Math.max(0, t * 5.5 - 4.7); }
    else { const t = (v - 0.62) / 0.38, a = t * Math.PI * 1.15; d = L / 2 + Math.sin(a) * h * 0.42 * (1 - t * 0.35) + (wob + 0.1) * t * 2 * (1 - t); y = h * (0.5 + 0.5 * Math.cos(Math.min(t * 1.08, 1) * Math.PI)) - t * 0.35 + 0.1 * Math.sin(Math.min(1, t * 6) * Math.PI); foam = t < 0.42 ? 1 : Math.max(0.35, 1 - t * 0.8); }
    pos.push(x + Math.sign(x) * side * 0.3, y * fall - 0.55 * side * side - (side > 0.98 ? 2.5 : side > 0 ? 0.05 : 0) - (j === 0 ? 1.5 : 0), -(d - side * L * 0.1)); f.push(Math.min(1, foam * (0.4 + 0.6 * fall)), Math.max(0, y / h) * fall);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, b, c, b, e, c); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f, 2)); g.setIndex(idx); g.computeVertexNormals(); return { name: 'wave', tri: false, lods: [g, g] };
}
export function waveMaterial(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), info = uv() as N, p = positionGeometry as N, t = G.time as N;
  const n1 = mx_fractal_noise_float(vec3(p.x.mul(1.3), p.z.mul(0.55).add(t.mul(1.5)), t.mul(0.25)) as N, 4) as N, n2 = mx_fractal_noise_float(vec3(p.x.mul(5), p.z.mul(2.2).add(t.mul(3)), p.y.mul(3)) as N, 3) as N;
  const lace = smoothstep(0.05, 0.3, n1.add(n2.mul(0.5)).add(info.x.mul(1.35)).sub(0.42)), streak = smoothstep(0.3, 0.6, abs(n1)).mul(0.35), foam = lace.max(streak.mul(info.y)).clamp(0, 1);
  const view = normalize((cameraPosition as N).sub(positionWorld)), back = dot(view, (G.sunDir as N).negate()).max(0).pow(2).add(0.3), thin = smoothstep(0.35, 1, info.y);
  m.colorNode = mix(vec3(0.02, 0.09, 0.105), vec3(0.82, 0.87, 0.88), foam) as N; m.roughnessNode = mix(float(0.16), float(0.85), foam) as N; m.metalnessNode = float(0) as N;
  m.emissiveNode = vec3(0.05, 0.36, 0.32).mul(thin.add(0.12)).mul((skyIrradiance(vec3(0, 1, 0)) as N).mul(0.5).add((G.sunColor as N).mul(back).mul(0.1))).mul(float(1).sub(foam)) as N;
  m.normalNode = bumpMap(n1.mul(0.35).add(n2.mul(0.08)).add(foam.mul(0.06)) as N) as N;
  m.emissiveNode = (m.emissiveNode as N).add((nightFill as N)(m.colorNode, normalWorld, positionWorld).mul(1.4)).add(vec3(0.05, 0.3, 0.32).mul(foam).mul(smoothstep(0.55, 1, info.y)).mul((G.night as N).smoothstep(0.05, 0.6)).mul(0.5)) as N; // after dark its crest glows a little
  return m;
}
export function spoutModel(): PropModel {
  const pr: THREE.Vector2[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40, y = t * 34 - 0.4; pr.push(new THREE.Vector2(0.75 + 0.9 * Math.exp(-y / 1.1) + 0.25 * Math.sin(t * 9) * t + 7.5 * t ** 5, y)); }
  const a = new THREE.LatheGeometry(pr, 40);
  const low: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const t = i / 14; low.push(new THREE.Vector2(1.5 + 2.6 * t ** 1.6, -0.4 + 3.2 * t * (1 - 0.35 * t))); } // the ring of spray at its foot: an open bowl, not a copy of the funnel, which spread over the whole sky from near by
  const parts = [1, 0.62, 0].map((k, j) => { if (j === 2) return new THREE.LatheGeometry(low, 40); const c = a.clone(), q = c.attributes.position; for (let i = 0; i < q.count; i++) { q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } return c; });
  const g = new THREE.BufferGeometry(), P: number[] = [], U: number[] = [], K: number[] = [], I: number[] = []; let o = 0;
  parts.forEach((c, j) => { P.push(...c.attributes.position.array); U.push(...c.attributes.uv.array); for (let i = 0; i < c.attributes.position.count; i++) K.push(j); for (const i of c.index!.array) I.push(i + o); o += c.attributes.position.count; c.dispose(); }); a.dispose();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('shell', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return { name: 'spout', tri: false, lods: [g, g] };
}
export function spoutMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), shell = varying(attribute('shell', 'float') as N) as N, u = uv() as N, t = G.time as N, y = positionGeometry.y as N;
  const bend: N = (sin as N)(y.mul(0.16).add(t.mul(0.7))).mul(y.mul(0.05)); const ang: N = u.x.mul(Math.PI * 2), waist: N = (sin as N)(ang.mul(2).add(y.mul(0.9)).sub(t.mul(4))).mul(0.09).add((sin as N)(ang.mul(3).sub(y.mul(1.7)).add(t.mul(5.3))).mul(0.06)).add((sin as N)(y.mul(2.3).add(t.mul(3.1))).mul(0.07)).mul(smoothstep(0.3, 2.5, y)).add(1); // a twisting outline, not a pipe
  const pg = positionGeometry as N, wob = waist.sub(1); m.positionNode = (positionLocal as N).add(vec3(pg.x.mul(wob).add(bend), 0, pg.z.mul(wob).add(bend.mul(0.6)))) as N;
  const an: N = u.x.mul(Math.PI * 2).add(t.mul(mix(float(5), float(8), shell.mul(0.5)))).add(y.mul(0.55)), n = mx_fractal_noise_float(vec3(sin(an).mul(2.6), sin(an.add(1.57)).mul(2.6), y.mul(0.5).sub(t.mul(2.2)).add(shell.mul(7))) as N, 4) as N;
  const dens = n.mul(0.9).add(0.5).clamp(0, 1), edge = abs(dot(normalize(varying(vec3(positionGeometry.x, 0, positionGeometry.z) as N)), normalize((cameraPosition as N).sub(positionWorld)))).pow(0.8), rim = smoothstep(-0.4, 0.5, y);
  // a bright core inside a dark skin reads against bright cloud and against black sky alike; the storm flickers inside it
  const ring = smoothstep(1.5, 2, shell), spray = float(1).sub(smoothstep(0.2, 1.7, y.add(n.mul(1.1)))).mul(ring).mul(0.7), streak = smoothstep(0.46, 0.78, dens), night = G.night as N, face = smoothstep(0.4, 0.72, edge) as N;
  const pulse = (sin as N)(t.mul(2.3)).mul((sin as N)(t.mul(3.7).add(1))).max(0).pow(3).mul(G.flashAmt as N).add((G.flash as N).mul(1.5)), inner = (smoothstep(26, 0, y) as N).mul(pulse.mul(1.2).add(0.25)).mul(mix(float(0.12), float(0.14), night));
  m.opacityNode = dens.mul(0.15).add(0.85).mul(smoothstep(0.02, 0.6, (edge as N).add(dens.sub(0.5).mul(0.7)))).mul(mix(float(0.98), float(0.85), smoothstep(8, 30, y))).mul(rim).mul(float(1).sub(smoothstep(24, 34, y))).mul(mix(float(1), spray, ring) as N).mul(smoothstep(1, 5, (cameraPosition as N).sub(positionWorld).length())) as N;
  const around = normalize(varying(vec3(positionGeometry.x, 0, positionGeometry.z) as N)) as N, lit = around.dot(G.sunDir as N).mul(0.35).add(0.65); // one side in the light: a round column, not a white strip
  const low = smoothstep(0.115, 0.075, (G.trueSunDir as N).y).mul(float(1).sub(night.mul(0.8))); // dark against a bright sky, bright once the sun is nearly down
  const white = (skyIrradiance(vec3(0, 1, 0)) as N).mul(mix(float(0.95), float(1.5), night)).mul(lit).add((G.sunColor as N).mul(0.045).mul(lit)), core = white.mul(mix(mix(float(0.06), float(0.9), low), mix(mix(float(0.34), float(2.5), low), float(1.4), night), streak)).add(vec3(0.3, 0.95, 1).mul(inner));
  m.colorNode = mix(white.mul(0.07), core, face.max(ring)) as N; return m;
}
