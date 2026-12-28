// Creates the renderer and draws a frame. Owner: sky helper (passes, upscaling, post).
import * as THREE from 'three/webgpu';
import type { Ctx } from './types.ts';

export async function createRenderer(forceWebGL = false): Promise<THREE.WebGPURenderer> {
  const r = new THREE.WebGPURenderer({ antialias: false, forceWebGL, powerPreference: 'high-performance' });
  await r.init(); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true;
  return r;
}
export class Frame {
  private hemi?: THREE.HemisphereLight; private sun?: THREE.DirectionalLight;
  async setup(ctx: Ctx) {
    ctx.scene.background = new THREE.Color(0x9cc7e0); this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x35505a, 2.2); this.sun = new THREE.DirectionalLight(0xffe2b8, 3); this.sun.position.set(30, 50, -40);
    ctx.scene.add(this.hemi, this.sun);
  }
  resize(ctx: Ctx) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); ctx.renderer.setSize(innerWidth, innerHeight); }
  render(ctx: Ctx) { ctx.renderer.render(ctx.scene, ctx.camera); }
}
