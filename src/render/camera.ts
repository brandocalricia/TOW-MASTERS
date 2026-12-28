import * as THREE from 'three/webgpu';
import { clamp, damp, smoothstep } from '../core/rng.ts';
import type { View } from './types.ts';

export interface CamSettings { distance: number; height: number; fov: number; shake: number }
/** Low chase camera. Pulls back and tips down for big air so the landing is always in frame. */
export class ChaseCam {
  pos = new THREE.Vector3(0, 3, 8); look = new THREE.Vector3(); private back = 6.4; private up = 2.3; private fov = 62; private shakeAmt = 0; private x = 0; private ready = false; private roll = 0;
  s: CamSettings = { distance: 1, height: 1, fov: 62, shake: 1 };
  kick(v: number) { this.shakeAmt = Math.min(1, this.shakeAmt + v); }
  snap() { this.ready = false; }
  update(cam: THREE.PerspectiveCamera, v: View, centre: (d: number) => number, waterY: (x: number, z: number) => number) {
    const r = v.rider, dt = v.dt, h = Math.max(0, r.pos.y - r.waterY), air = r.mode === 'air' ? smoothstep(0.4, 7, h) : 0;
    const slow = !this.ready ? 1e6 : 1;
    this.back = damp(this.back, (6.2 + air * 5.5 + v.speed * 0.05) * this.s.distance, 3.2 * slow, dt);
    this.up = damp(this.up, (2.05 + air * 2.6 + h * 0.55) * this.s.height, 5 * slow, dt);
    const bx = v.boat.pos.x, want = r.pos.x + (centre(r.d - this.back) - centre(r.d)) - (r.u * 0.06);
    this.x = damp(this.x, want, 8 * slow, dt);
    this.pos.set(this.x, r.waterY + this.up, -(r.d - this.back));
    this.pos.y = Math.max(this.pos.y, waterY(this.pos.x, this.pos.z) + 0.75);
    this.look.set(r.pos.x * 0.82 + bx * 0.18, r.waterY + 1.1 + h * 0.5, -(r.d + 7 + air * 2));
    cam.position.copy(this.pos);
    if (this.shakeAmt > 0.001) { const a = this.shakeAmt * this.shakeAmt * 0.16 * this.s.shake, t = v.time * 34; cam.position.x += Math.sin(t) * a; cam.position.y += Math.sin(t * 1.31 + 2) * a; this.shakeAmt = damp(this.shakeAmt, 0, 5, dt); }
    cam.lookAt(this.look); this.roll = damp(this.roll, clamp(-r.vu * 0.006, -0.06, 0.06), 4 * slow, dt); cam.rotateZ(this.roll);
    this.fov = damp(this.fov, this.s.fov + smoothstep(10, 24, v.speed) * 13 + air * 3, 2.5 * slow, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    this.ready = true;
  }
}
