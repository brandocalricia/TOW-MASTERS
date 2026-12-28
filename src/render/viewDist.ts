// The view distance in use right now. A change (from the menu, or when the game eases off by itself) glides in over a second or two, so nothing pops.
import * as THREE from 'three/webgpu';
import { attribute, float, uniform, varying } from 'three/tsl';
import { NO_LIMIT } from '../data/viewdist.ts';
type N = any;
export const VIEW = {
  want: 1, now: 1, /** counts up whenever `want` changes */ turn: 0, wait: 0,
  /** where the player looks from; the same for shadows and mirror images, so all agree on what is there */ eye: uniform(new THREE.Vector3()) as N,
  /** The larger of now and want: what has to be loaded and listed. */ get need() { return Math.max(this.now, this.want); },
};
export function setView(v: number, atOnce = false) {
  if (v !== VIEW.want) { VIEW.want = v; VIEW.turn++; VIEW.wait = 1; } // a second for finer ground to arrive, or for the shaders of what will dissolve
  if (atOnce) { VIEW.now = v; VIEW.wait = 0; }
}
let last = 0;
/** `time` is the clock of the picture: it goes on in the pause menu, so a change shows while the slider is moved. */
export function stepView(time: number, cam: THREE.Camera) {
  const dt = Math.min(0.1, Math.max(0, time - last)); last = time;
  (VIEW.eye.value as THREE.Vector3).copy(cam.position); if (VIEW.now === VIEW.want) return;
  if (VIEW.wait > 0) { VIEW.wait -= dt; return; } const s = 0.12 * dt; VIEW.now = Math.abs(VIEW.want - VIEW.now) <= s ? VIEW.want : VIEW.now + Math.sign(VIEW.want - VIEW.now) * s;
}
/** Distance at which a model is gone. Each mesh carries it in userData.fade. */
const fade = uniform(NO_LIMIT).onObjectUpdate(({ object }: any, self: any) => { self.value = object.userData.fade ?? NO_LIMIT; }) as N;
/** 1 up to 84 % of its distance, 0 at the end of it. */
const left = (): N => fade.sub((attribute('iA', 'vec4') as N).xyz.sub(VIEW.eye).length()).div(fade.mul(0.16)).clamp(0, 1);
/** Size of a copy: 1 while it is drawn solid by its normal mesh, else 0. */
export const solid = (): N => left().greaterThanEqual(1).select(float(1), float(0));
/** Size of a copy in the mesh for the edge: 1 only while it dissolves. */
export const leaving = (): N => { const t: N = left(); return t.lessThan(1).and(t.greaterThan(0)).select(float(1), float(0)); };
/** Share of the pixels a dissolving copy still has. */
export const share = (): N => { const t: N = (varying as N)(left()); return t.mul(t).mul((float as N)(3).sub(t.mul(2))); };
