// Dev page: contact sheets of riders. Open /tools/rider/view.html, or run tools/rider/sheet.ts.
import * as THREE from 'three/webgpu';
import { G } from '../../src/render/shared.ts';
import { buildRider } from '../../src/render/rider/create.ts';
import { TEST_LOOKS as PRESETS } from './testLooks.ts';
import { NEUTRAL as NEUTRAL_LOOK, FACE_GROUPS, FACE, FACE_IDS, BODY_SHAPE, SHAPE_IDS, makeLook, randomLook } from '../../src/data/look.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import * as outfits from '../../src/data/outfits.ts';
import { DriverBody, type DriverId, type Reaction } from '../../src/render/rider/drivers.ts';
import { createRider, type RiderBody } from '../../src/render/rider/index.ts';
import { studio } from '../../src/render/rider/studio.ts';
import { makeBoat } from '../../src/render/boat.ts';
const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? 1500), H = Number(q.get('h') ?? 1000);
const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.get('gl') === '1' }); await r.init(); r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.0; const out = document.createElement('canvas'); out.width = W; out.height = H; document.body.append(out); const o2 = out.getContext('2d')!;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffe6c8, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = sun.shadow.camera.bottom = -1.6; sun.shadow.camera.right = sun.shadow.camera.top = 1.6; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.006; scene.add(sun, sun.target);
function envScene() { const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 24), c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const y = g.attributes.position.getY(i) / 10, k = y > 0 ? [0.42 + 0.5 * (1 - y) ** 3, 0.62 + 0.4 * (1 - y) ** 3, 1.0 + 0.1 * (1 - y)] : [0.13, 0.22, 0.24]; c.set(k, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.BackSide }))); return s; }
const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(envScene() as any).texture; scene.environmentIntensity = 0.85;
const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 50), clear = new THREE.Color(0x5d7f90);
export interface Shot { look: any; view?: [number, number, number, number]; fov?: number; sun?: [number, number, number]; pose?: string; expr?: number[]; opt?: any; t?: number }
/** view = yaw (deg, 0 = from the front), pitch, distance, aim height as a fraction of body height */
async function sheet(shots: Shot[], cols: number) {
  const rows = Math.ceil(shots.length / cols), w = Math.floor(W / cols), h = Math.floor(H / rows), log: string[] = []; r.setClearColor(clear, 1); r.setSize(w, h);
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i], p = await buildRider(s.look, s.opt), [yaw, pitch, dist, aim] = s.view ?? [20, 5, 5.6, 0.5], a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, ay = p.shaped.height * aim; log.push(`${s.look.name} ${p.tris} tris ${p.ms.toFixed(0)}ms h=${p.shaped.height.toFixed(2)} verts=${p.body.geometry.attributes.position.count}`);
    scene.add(p.group); (window as any).__p = p; if (s.expr) for (const o of [p.body, p.hair]) s.expr.forEach((x, k) => o.morphTargetInfluences && (o.morphTargetInfluences[k] = x)); await (window as any).__hook?.(p, s);
    const d = new THREE.Vector3(...(s.sun ?? [-0.55, 0.6, -0.62])).normalize(); sun.target.position.set(0, 0.9, 0); sun.position.copy(d).multiplyScalar(6).add(sun.target.position); G.sunDir.value.copy(d); G.sunColor.value.setRGB(1, 0.9, 0.78).multiplyScalar(5);
    cam.fov = s.fov ?? 28; cam.aspect = w / h; cam.position.set(Math.sin(a) * Math.cos(e) * dist, ay + Math.sin(e) * dist, -Math.cos(a) * Math.cos(e) * dist); cam.lookAt(0, ay, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const x = (i % cols) * w, y = Math.floor(i / cols) * h; for (let k = 0; k < 2; k++) { r.render(scene, cam); if (!k) await new Promise((f) => requestAnimationFrame(f)); } o2.drawImage(r.domElement, x, y); p.dispose();
  }
  return log;
}
/** Hard poses for checking how skin and clothes bend: 'crouch' = heels near the seat, 'up' = arms overhead, 'both'. */
function bend(b: RiderBody, kind: string) {
  const g = b.rig, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Q = (x: number, y: number, z: number, a: number) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z), a), low = kind === 'crouch' || kind === 'both', up = kind === 'up' || kind === 'both', q = new THREE.Quaternion();
  g.trunk(V(0, low ? g.ankleY + g.legLen * 0.46 : g.hipY - 0.01, low ? 0.16 : 0), Q(1, 0, 0, low ? -0.5 : 0), Q(1, 0, 0, low ? -0.55 : 0.05), Q(1, 0, 0, low ? -0.15 : 0.05));
  for (const S of ['L', 'R'] as const) { const s = S === 'L' ? -1 : 1, L = g.leg[S], A = g.arm[S], ft = g.rest[L.end]; g.solve(L, V(s * (low ? 0.2 : 0.11), ft.y, ft.z), V(s * 0.45, 0.1, -1).normalize()); g.endRot(L, Q(0, 1, 0, -s * 0.3)); g.q[g.id[S === 'L' ? 'toe2-1.L' : 'toe2-1.R']].copy(Q(0, 1, 0, -s * 0.3)); const sh = g.pos[A.up1], t = up ? V(sh.x + s * 0.12, sh.y + g.armLen * 0.97, sh.z - 0.03) : low ? V(s * 0.1, sh.y - 0.12, sh.z - g.armLen * 0.8) : V(sh.x + s * g.armLen * 0.42, sh.y - g.armLen * 0.86, sh.z - 0.08); g.clavicle(S, t); g.solve(A, t, V(s, up ? 0 : -0.6, 0.3).normalize()); g.handRot(S, t.clone().sub(g.pos[A.lo1]).normalize(), V(up ? -s : 0, up ? 0 : -1, 0), q); g.endRot(A, q); g.fingers(S, 0.4); }
  g.extras(); g.write();
}
/** store-page close-ups in studio light: [{ look, yaw, smile, dist, aim, t }] */
async function portraits(list: { look: any; yaw?: number; pitch?: number; smile?: number; dist?: number; aim?: number; t?: number; gaze?: boolean; pose?: string }[], cols: number) {
  const rows = Math.ceil(list.length / cols), w = Math.floor(W / cols), h = Math.floor(H / rows), log: string[] = []; sun.visible = false; r.setSize(w, h); const st = studio(scene, r), bg = document.createElement('canvas'); bg.width = 8; bg.height = 256; const g2 = bg.getContext('2d')!, gr = g2.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3d5a63'); gr.addColorStop(0.55, '#6f8a88'); gr.addColorStop(1, '#2c3d45'); g2.fillStyle = gr; g2.fillRect(0, 0, 8, 256); const bt = new THREE.CanvasTexture(bg); bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt;
  for (let i = 0; i < list.length; i++) {
    const s = list[i], t0 = performance.now(), b = await createRider(s.look), ms = performance.now() - t0, a = ((s.yaw ?? 24) * Math.PI) / 180, e = ((s.pitch ?? 3) * Math.PI) / 180, dist = s.dist ?? 1.28; scene.add(b.group); for (let k = 0; k < 3; k++) b.idle((s.t ?? 1.1) + k / 60, 0, s.gaze === false ? null : { yaw: a, pitch: e }, s.smile ?? 0); await (window as any).__hook?.(b.parts, s); if (s.pose) bend(b, s.pose); const f = [b.parts.body, b.parts.hair]; for (const o of f) if (o.morphTargetInfluences) o.morphTargetInfluences[0] = 0;
    const hy = s.pose ? (s.aim ?? 0.8) : b.rig.pos[b.rig.id.head].y + (s.aim ?? 0.085), hx = s.pose ? 0 : b.rig.pos[b.rig.id.head].x; st.aim(hy, dist * 0.45); cam.fov = 20; cam.aspect = w / h; cam.position.set(hx + Math.sin(a) * Math.cos(e) * dist, hy + Math.sin(e) * dist, -Math.cos(a) * Math.cos(e) * dist); cam.lookAt(hx, hy, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (let k = 0; k < 3; k++) { r.render(scene, cam); if (k < 2) await new Promise((q) => requestAnimationFrame(q)); } o2.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h); log.push(`${s.look.name} ${b.parts.tris} tris ${ms.toFixed(0)} ms`); b.dispose();
  }
  st.restore(); st.dispose(); scene.background = null; sun.visible = true; return log;
}
/** drivers at the wheel: [id, boat, reaction or null, yaw, pitch, dist, seconds after the reaction, steering -1..1] */
async function drivers(list: [DriverId, any, Reaction | null, number, number, number, number?, number?][], cols: number) {
  const rows = Math.ceil(list.length / cols), w = Math.floor(W / cols), h = Math.floor(H / rows), log: string[] = []; r.setClearColor(clear, 1); r.setSize(w, h);
  for (let i = 0; i < list.length; i++) {
    const [id, boat, kind, yaw, pitch, dist, after = 1.17, turn = 0] = list[i], b = await makeBoat({ id: boat }), d = await DriverBody.create(id, false); scene.add(b.group); b.group.add(d.parts.group); b.group.updateMatrixWorld(true); const seat = b.driverSeat.position, wr = b.driverSeat.userData.wheelR ?? 0.175; const n = Math.round(after * 60); for (let k = -40; k < n; k++) { if (k === 0 && kind) d.react(kind, 9); d.update(1 / 60, 3 + k / 60, seat, b.wheel ?? null, wr, turn, 10, 0, b.group); } b.group.updateMatrixWorld(true);
    log.push(`${id} ${boat} ${d.parts.tris} tris seat ${seat.toArray().map((x) => x.toFixed(2))} wheel ${b.wheel?.position.toArray().map((x) => x.toFixed(2))} r ${wr}`); const a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, ty = seat.y + 0.42, dir = new THREE.Vector3(-0.55, 0.6, -0.62).normalize(); sun.target.position.set(seat.x, ty, seat.z); sun.position.copy(dir).multiplyScalar(6).add(sun.target.position); G.sunDir.value.copy(dir); G.sunColor.value.setRGB(1, 0.9, 0.78).multiplyScalar(5);
    cam.fov = 28; cam.aspect = w / h; cam.position.set(seat.x + Math.sin(a) * Math.cos(e) * dist, ty + Math.sin(e) * dist, seat.z - Math.cos(a) * Math.cos(e) * dist); cam.lookAt(seat.x, ty, seat.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (let k = 0; k < 2; k++) { r.render(scene, cam); if (!k) await new Promise((f) => requestAnimationFrame(f)); } o2.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h); d.parts.dispose(); b.dispose(); b.group.removeFromParent();
  }
  return log;
}
/** one rider standing for a while: a picture every `every` seconds. { look, rideId, yaw, dist, aim, from, every, n, act: [start, seconds], gaze } */
async function standing(list: any[], cols: number) {
  const n = list.reduce((k, x) => k + (x.n ?? 8), 0), rows = Math.ceil(n / cols), w = Math.floor(W / cols), h = Math.floor(H / rows), log: string[] = []; sun.visible = false; r.setSize(w, h); const st = studio(scene, r); scene.background = new THREE.Color(0x6f8a88); let i = 0;
  for (const x of list) { const b = await createRider(x.look); scene.add(b.group); const y = ((x.yaw ?? 20) * Math.PI) / 180, d = x.dist ?? 5.2, ay = b.parts.shaped.height * (x.aim ?? 0.5); let t = 0; const run = (to: number) => { while (t < to) { t += 1 / 60; const c = x.act ? Math.max(0, x.act[0] + x.act[1] - t) * (t > x.act[0] ? 1 : 0) : 0; b.idle(t, c, x.gaze ? { yaw: y, pitch: 0 } : null, 0.25); } };
    for (let k = 0; k < (x.n ?? 8); k++, i++) { run((x.from ?? 1) + k * (x.every ?? 1)); st.aim(ay + 0.5, d * 0.45); cam.fov = 24; cam.aspect = w / h; cam.position.set(Math.sin(y) * d, ay + 0.15, -Math.cos(y) * d); cam.lookAt(0, ay, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (let q = 0; q < 2; q++) { r.render(scene, cam); if (!q) await new Promise((f) => requestAnimationFrame(f)); } o2.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h); } b.dispose(); }
  st.restore(); st.dispose(); scene.background = null; sun.visible = true; return log;
}
Object.assign(window as any, { standing, sheet, drivers, portraits, NEUTRAL_LOOK, FACE_GROUPS, FACE, FACE_IDS, BODY_SHAPE, SHAPE_IDS, PRESETS, makeLook, randomLook, mulberry32, outfits, __r: r, THREE, __ready: true });
