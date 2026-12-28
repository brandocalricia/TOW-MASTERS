// Dev page: contact sheets of riders. Open /tools/rider/view.html, or run tools/rider/sheet.ts.
import * as THREE from 'three/webgpu';
import { G } from '../../src/render/shared.ts';
import { buildRider } from '../../src/render/rider/create.ts';
import { PRESETS, makeLook, randomLook } from '../../src/data/look.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import * as outfits from '../../src/data/outfits.ts';
import { DriverBody, type DriverId, type Reaction } from '../../src/render/rider/drivers.ts';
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
/** drivers at the wheel: [id, boat, reaction or null, yaw, pitch, dist] */
async function drivers(list: [DriverId, any, Reaction | null, number, number, number][], cols: number) {
  const rows = Math.ceil(list.length / cols), w = Math.floor(W / cols), h = Math.floor(H / rows), log: string[] = []; r.setClearColor(clear, 1); r.setSize(w, h);
  for (let i = 0; i < list.length; i++) {
    const [id, boat, kind, yaw, pitch, dist] = list[i], b = await makeBoat({ id: boat }), d = await DriverBody.create(id, false); scene.add(b.group); b.group.add(d.parts.group); b.group.updateMatrixWorld(true); const seat = b.driverSeat.position, wr = b.driverSeat.userData.wheelR ?? 0.175; if (kind) d.react(kind, 9); for (let k = 0; k < 70; k++) d.update(1 / 60, 3 + k / 60, seat, b.wheel ?? null, wr, 0, 10, 0, b.group); b.group.updateMatrixWorld(true);
    log.push(`${id} ${boat} ${d.parts.tris} tris seat ${seat.toArray().map((x) => x.toFixed(2))} wheel ${b.wheel?.position.toArray().map((x) => x.toFixed(2))} r ${wr}`); const a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, ty = seat.y + 0.42, dir = new THREE.Vector3(-0.55, 0.6, -0.62).normalize(); sun.target.position.set(seat.x, ty, seat.z); sun.position.copy(dir).multiplyScalar(6).add(sun.target.position); G.sunDir.value.copy(dir); G.sunColor.value.setRGB(1, 0.9, 0.78).multiplyScalar(5);
    cam.fov = 28; cam.aspect = w / h; cam.position.set(seat.x + Math.sin(a) * Math.cos(e) * dist, ty + Math.sin(e) * dist, seat.z - Math.cos(a) * Math.cos(e) * dist); cam.lookAt(seat.x, ty, seat.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (let k = 0; k < 2; k++) { r.render(scene, cam); if (!k) await new Promise((f) => requestAnimationFrame(f)); } o2.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h); d.parts.dispose(); b.dispose(); b.group.removeFromParent();
  }
  return log;
}
Object.assign(window as any, { sheet, drivers, PRESETS, makeLook, randomLook, mulberry32, outfits, __r: r, THREE, __ready: true });
