// What a falling body and its loose board bump into: the same outlines the simulation uses, in world space.
import { FLOATS, SQUARE, driftYaw, probe, solidYaw, touch } from '../../sim/solid.ts';
import { World, type Feature } from '../../sim/world.ts';
import { railHalf, type Sim } from '../../sim/rider.ts';

const SKIN = 0.09, MOST = 10;
export class Bumpers {
  private near: Feature[] = []; private x = new Float64Array(MOST); private z = new Float64Array(MOST); private base = new Float64Array(MOST); private yaw = new Float64Array(MOST); private sim: Sim | null = null;
  /** Everything within reach of a fall that starts here. */
  gather(sim: Sim) { this.sim = sim; this.near.length = 0; for (const f of sim.world.features) if ((f.kind === 'solid' || f.kind === 'ramp' || f.kind === 'rail') && !f.hidden && f.d + f.len / 2 > sim.d - 8 && f.d - f.len / 2 < sim.d + 22 && this.near.length < MOST) this.near.push(f); }
  /** Once a frame: where they are now. */
  update(water: (x: number, z: number) => number) { const s = this.sim; if (!s) return; for (let i = 0; i < this.near.length; i++) { const f = this.near[i], d = f.d; this.x[i] = s.path.centre(d) + World.offsetAt(f, s.bd); this.z[i] = -d; this.yaw[i] = f.kind === 'solid' ? solidYaw(f) + driftYaw(f, s.bd) - (SQUARE.has(f.skin) ? 0 : s.heading(d)) : 0; this.base[i] = f.kind === 'solid' && FLOATS.has(f.skin) ? water(this.x[i], -d) : 0; } }
  /** The way out for a point, in out[0..2]; false when it touches nothing. */
  push(x: number, y: number, z: number, out: Float64Array): boolean {
    const s = this.sim; if (!s) return false;
    for (let i = 0; i < this.near.length; i++) {
      const f = this.near[i], dd = this.z[i] - z;
      if (Math.abs(dd) > f.len / 2 + 1) continue;
      if (f.kind === 'solid') {
        const h = y - this.base[i]; if (h > f.h) continue; const g = probe(f, this.yaw[i], x - this.x[i], dd, Math.max(0, h)); if (g >= SKIN) continue;
        const up = f.h - h; if (up < SKIN - g && up < 0.4) { out[0] = 0; out[1] = up; out[2] = 0; } else { out[0] = touch.nu * (SKIN - g); out[1] = 0; out[2] = -touch.nd * (SKIN - g); } return true;
      }
      const d = f.d + dd, du = x - s.path.centre(d) - f.u, ramp = f.kind === 'ramp', top = (ramp ? s.rampTop(f, d) : f.h + s.liftOf(f, d)) + SKIN, half = (ramp ? f.w / 2 : railHalf(f.skin, top - y)) + SKIN, end = f.len / 2 - Math.abs(dd) + SKIN, side = half - Math.abs(du); if (end <= 0 || side <= 0) continue;
      const up = top - y; if (up <= 0) continue; // a rail stands on posts and floats, down to the water: nobody slides through under it
      out[0] = out[1] = out[2] = 0; if (up < side && (up < end || dd < 0)) out[1] = up; else if (side < end || dd < 0) out[0] = Math.sign(du || 1) * side; else out[2] = -end; return true;
    }
    return false;
  }
}
