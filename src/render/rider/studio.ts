// Portrait light for the creator and close-ups: a warm key with soft shadows, a big soft fill, a cool rim, and softboxes that show up in the eyes.
import * as THREE from 'three/webgpu';
import { G } from '../shared.ts';
export interface Studio { /** call before each render: points everything at `y` metres up and tells the shared skin and hair shading about the key */ aim(y: number, size: number): void; restore(): void; dispose(): void }
const KEY = new THREE.Vector3(-0.62, 0.55, -0.72).normalize(), KEYC = new THREE.Color(1, 0.86, 0.7).multiplyScalar(4.1);
export function studio(scene: THREE.Scene, r: THREE.WebGPURenderer): Studio {
  const key = new THREE.DirectionalLight(0xffffff, 1), rimL = new THREE.DirectionalLight(0x9fd4ff, 3.6), rimR = new THREE.DirectionalLight(0xffc9a0, 1.3), fill = new THREE.DirectionalLight(0xbfd2ff, 0.55); key.color.copy(KEYC);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.006; key.shadow.radius = 6; scene.add(key, key.target, rimL, rimL.target, rimR, rimR.target, fill, fill.target);
  const room = new THREE.Scene(), box = (w: number, h: number, p: [number, number, number], c: number, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.2, 0.19, 0.2), side: THREE.BackSide }))); box(5, 5, [-6, 5, -7], 0xffe2c0, 9); box(9, 7, [8, 2, -6], 0xc4d8ff, 1.5); box(8, 8, [0, 10, 0], 0xffffff, 2); box(4, 8, [6, 3, 8], 0xa8d4ff, 4); box(14, 14, [0, -9, 0], 0xc08a68, 0.5);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(room as any, 0.02).texture, old = scene.environment, oldI = scene.environmentIntensity; scene.environment = env; scene.environmentIntensity = 0.75; room.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); });
  const d0 = G.sunDir.value.clone(), c0 = G.sunColor.value.clone(), place = (l: THREE.DirectionalLight, y: number, x: number, h: number, z: number) => { l.target.position.set(0, y, 0); l.position.set(x, y + h, z); };
  return {
    aim(y, size) { d0.copy(G.sunDir.value); c0.copy(G.sunColor.value); key.target.position.set(0, y, 0); key.position.copy(KEY).multiplyScalar(5).add(key.target.position); const c = key.shadow.camera; if (c.right !== size) { c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 9; c.updateProjectionMatrix(); } place(rimL, y, 3, 2, 3.4); place(rimR, y, -3.4, 1, 2.6); place(fill, y, 3, 0.4, -3); G.sunDir.value.copy(KEY); G.sunColor.value.copy(KEYC); },
    restore() { G.sunDir.value.copy(d0); G.sunColor.value.copy(c0); }, dispose() { scene.environment = old; scene.environmentIntensity = oldI; env.dispose(); pm.dispose(); for (const l of [key, rimL, rimR, fill]) { l.removeFromParent(); l.target.removeFromParent(); l.dispose(); } },
  };
}
