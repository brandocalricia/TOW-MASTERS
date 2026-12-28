// The view distance in use right now. A change (from the menu, or when the game eases off by itself) glides in over a second or two, so nothing pops.
import * as THREE from 'three/webgpu';
import { attribute, float, uniform } from 'three/tsl';
import { NO_LIMIT } from '../data/viewdist.ts';
type N = any;
export const VIEW = {
  want: 1, now: 1, /** counts up whenever `want` changes */ turn: 0, wait: 0,
  /** where the player looks from; the same for shadows and mirror images, so all agree on what is there */ eye: uniform(new THREE.Vector3()) as N,
  /** The larger of now and want: what has to be loaded and listed. */ get need() { return Math.max(this.now, this.want); },
};
export function setView(v: number, atOnce = false) {
  if (v !== VIEW.want) { VIEW.want = v; VIEW.turn++; VIEW.wait = v > VIEW.now ? 1 : 0; } // farther: finer ground gets a second to arrive first
  if (atOnce) { VIEW.now = v; VIEW.wait = 0; }
}
export function stepView(dt: number, cam: THREE.Camera) {
  (VIEW.eye.value as THREE.Vector3).copy(cam.position); if (VIEW.now === VIEW.want) return;
  if (VIEW.wait > 0) { VIEW.wait -= dt; return; } const s = 0.12 * dt; VIEW.now = Math.abs(VIEW.want - VIEW.now) <= s ? VIEW.want : VIEW.now + Math.sign(VIEW.want - VIEW.now) * s;
}
/** 1 while a copy of a model is inside its distance, then it sinks into its own foot. Each mesh carries its distance in userData.fade. */
const fade = uniform(NO_LIMIT).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.fade ?? NO_LIMIT; }) as N;
export const standing = (): N => { const lim: N = fade, d: N = (attribute('iA', 'vec4') as N).xyz.sub(VIEW.eye).length(), t: N = lim.sub(d).div(lim.mul(0.16)).clamp(0, 1); return t.mul(t).mul((float as N)(3).sub(t.mul(2))); };
