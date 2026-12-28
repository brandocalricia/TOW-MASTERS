import * as THREE from 'three/webgpu';
import { clamp, damp, smoothstep } from '../core/rng.ts';
import type { SimEvent } from '../sim/rider.ts';
import type { View } from './types.ts';

const tmpV = new THREE.Vector3();
/** motion: 1 = full camera drama, 0 = steady (reduced motion). ramp: slow motion at the top of big airs. */
export interface CamSettings { distance: number; height: number; fov: number; shake: number; motion: number; ramp: boolean }
/**
 * Chase camera that makes a constant boat speed feel fast:
 * chase from behind, lag so the rider pulls away, low passes over the water, banking horizon, field-of-view kicks, speed ramps.
 * The landing area always stays in frame, and nothing here changes the physics.
 */
export class ChaseCam {
  pos = new THREE.Vector3(0, 3, 8); look = new THREE.Vector3();
  s: CamSettings = { distance: 1, height: 1, fov: 62, shake: 1, motion: 1, ramp: true };
  /** Multiplies game time this frame. 1 except at the top of big airs, signature tricks and wipeouts. */
  timeScale = 1;
  /** Set during a wipeout: the tumbling body, so the camera chases it instead of the empty rope. */
  body: THREE.Vector3 | null = null; private wreck = new THREE.Vector3();
  private back = 6.4; private up = 2.3; private fov = 62; private shakeAmt = 0; private x = 0; private lookX = 0; private roll = 0; private ready = false;
  private pull = 0; private pullV = 0; private kickAmt = 0; private kickNow = 0; private low = 0; private rampT = 1; 

  kick(v: number) { this.shakeAmt = Math.min(1, this.shakeAmt + v); }
  /** Sudden wide angle, degrees. Snaps open, eases shut. */
  fovKick(deg: number) { this.kickAmt = Math.max(this.kickAmt, deg); }
  snap() { this.ready = false; this.pull = this.pullV = this.kickAmt = this.kickNow = this.low = 0; this.timeScale = this.rampT = 1; }

  event(e: SimEvent) {
    if (e.t === 'pop') { const big = clamp((e.v - 4) / 8, 0, 1); this.fovKick(6 + 9 * big + (e.perfect ? 3 : 0)); this.pullV += 5 + 7 * big; }
    else if (e.t === 'takeoff') { this.fovKick(5); this.pullV += 4; }
    else if (e.t === 'land') { const a = clamp(e.trick.air / 3, 0, 1); this.kick(0.25 + 0.5 * a); this.fovKick(3 + 6 * a); }
    else if (e.t === 'railon') { this.fovKick(5); this.pullV += 3; }
    else if (e.t === 'sig') { this.fovKick(12); this.pullV += 6; }
    else if (e.t === 'bump') this.kick(0.12 + 0.04 * e.v);
    else if (e.t === 'near') { this.fovKick(4); this.kick(0.18); }
    else if (e.t === 'power' && e.id === 'boost') { this.fovKick(10); this.pullV += 6; }
    else if (e.t === 'fall') { this.kick(0.9); this.fovKick(8); }
  }

  /** Call before stepping the game. Slow at the top, then snap back to full speed well before the water. */
  ramp(v: View, dt: number): number {
    const r = v.rider; let want = 1;
    if (this.s.ramp && this.s.motion > 0.3) {
      if (r.mode === 'air') {
        const total = r.airT + r.ttl, k = r.airT / Math.max(0.1, total);
        // Saved for real moments: a signature trick, or a flip or big spin with serious air. Everything else stays at full speed.
        const trick = r.sig ? 1 : smoothstep(3.4, 6, Math.abs(r.yaw) + Math.abs(r.flip) * 1.2), big = smoothstep(1.7, 2.6, total) * trick;
        if (k > 0.3 && k < 0.52 && r.ttl > 0.6) want = 1 - 0.42 * big;
      } else if (r.mode === 'fall' && r.fallT < 0.55) want = 0.38;
    }
    this.rampT = damp(this.rampT, want, want < this.rampT ? 9 : 16, dt); // eases in, snaps out
    this.timeScale = Math.abs(this.rampT - 1) < 0.004 ? 1 : this.rampT; return this.timeScale;
  }

  update(cam: THREE.PerspectiveCamera, v: View, centre: (d: number) => number, waterY: (x: number, z: number) => number) {
    const r = v.rider, dt = v.dt, m = this.s.motion, first = !this.ready;
    const h = Math.max(0, r.pos.y - r.waterY), air = r.mode === 'air' ? smoothstep(0.4, 7, h) : 0;
    const to = (a: number, b: number, rate: number) => (first ? b : damp(a, b, rate, dt));
    const cut = r.mode === 'water' ? clamp(Math.abs(r.vu) / 9, 0, 1) * Math.abs(r.edge) : 0;

    // Lag: every burst makes the rider run away from the camera for a moment, then it catches up.
    if (dt > 0) { this.pullV += (-this.pull * 26 - this.pullV * 7.5 + cut * r.tension * 26) * dt; this.pull = clamp(this.pull + this.pullV * dt, -0.6, 2.6); }
    this.back = to(this.back, (6.0 + air * 5.5 + v.speed * 0.05) * this.s.distance, 3.2);
    const back = this.back + this.pull * m;

    // Low pass: hard cuts and rails skim the camera just over the water. Never lower than needed to see over the wake.
    this.low = to(this.low, r.mode === 'rail' ? 0.75 : cut * smoothstep(0.25, 0.8, r.tension + 0.25), 3.4);
    this.up = to(this.up, (2.05 - 0.85 * this.low * m + air * 2.6 + h * 0.55) * this.s.height, air > 0 ? 6 : 4.2);

    const want = r.pos.x + (centre(r.d - back) - centre(r.d)) - r.u * 0.06;
    this.x = to(this.x, want, 8 - 3.4 * m); this.x = clamp(this.x, want - 2.4, want + 2.4); // lags, but the rider never leaves the picture
    this.pos.set(this.x, r.waterY + this.up, -(r.d - back));
    this.pos.y = Math.max(this.pos.y, waterY(this.pos.x, this.pos.z) + 0.75, waterY(this.pos.x, this.pos.z - 1.6) + 0.6);
    this.lookX = to(this.lookX, r.pos.x * 0.82 + v.boat.pos.x * 0.18, 14);
    this.look.set(this.lookX, r.waterY + 1.1 + h * 0.5 + 0.25 * this.low * m, -(r.d + 7 + air * 2));
    if (r.mode === 'fall' && this.body) {
      // Low and close behind the body, turning with it as it skips.
      if (r.fallT < 0.03) this.wreck.copy(this.body);
      this.wreck.set(damp(this.wreck.x, this.body.x, 9, dt), damp(this.wreck.y, this.body.y, 7, dt), damp(this.wreck.z, this.body.z, 9, dt));
      const k = smoothstep(0, 0.5, r.fallT); this.pos.lerp(tmpV.set(this.wreck.x + 2.2, Math.max(this.wreck.y + 1.5, waterY(this.wreck.x + 2.2, this.wreck.z + 5.4) + 0.9), this.wreck.z + 5.4), k); this.look.lerp(tmpV.copy(this.wreck).setY(this.wreck.y + 0.25), k);
    }
    cam.position.copy(this.pos);
    if (this.shakeAmt > 0.001) {
      const a = this.shakeAmt * this.shakeAmt * 0.16 * this.s.shake, t = v.time * 34;
      cam.position.x += Math.sin(t) * a; cam.position.y += Math.sin(t * 1.31 + 2) * a; this.shakeAmt = damp(this.shakeAmt, 0, 5, dt);
    }
    cam.lookAt(this.look);

    // Banking: the horizon tilts into the turn, more when the rope is loaded.
    const bank = r.mode === 'water' ? clamp(r.vu / 10, -1, 1) * (0.075 + 0.075 * r.tension) : r.mode === 'air' ? clamp(r.vu / 10, -1, 1) * 0.05 : r.mode === 'rail' ? r.railB * 0.06 : 0;
    this.roll = to(this.roll, -bank * m, 3.6); cam.rotateZ(this.roll);

    // Field of view: grows with speed, and kicks wide on every burst.
    this.kickNow = first ? 0 : damp(this.kickNow, this.kickAmt, this.kickAmt > this.kickNow ? 28 : 5, dt); this.kickAmt = damp(this.kickAmt, 0, 5.5, dt);
    this.fov = to(this.fov, this.s.fov + smoothstep(9, 24, v.speed) * 13 + air * 3 + cut * 3.5 * m, 2.5);
    const f = Math.min(98, this.fov + this.kickNow * m);
    if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
    this.ready = true;
  }
}
