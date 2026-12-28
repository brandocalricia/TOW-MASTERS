// A pair of skis is one model with both skis in it. Here it is cut down the middle, so each ski follows its own foot.
import * as THREE from 'three/webgpu';
import type { Animator } from './pose.ts';
type Side = 'L' | 'R';
export class Skis {
  private half: Record<Side, THREE.Object3D>; private made: THREE.BufferGeometry[] = []; private inv = new THREE.Matrix4();
  /** `board` holds the ride and its boots, in ride space. */
  constructor(board: THREE.Group) {
    const L = new THREE.Group(), R = new THREE.Group(); board.updateMatrixWorld(true); const toRide = new THREE.Matrix4().copy(board.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const kid of [...board.children]) {
      const twin = kid.clone(true), a: THREE.Mesh[] = [], b: THREE.Mesh[] = []; kid.traverse((o) => { if ((o as THREE.Mesh).isMesh) a.push(o as THREE.Mesh); }); twin.traverse((o) => { if ((o as THREE.Mesh).isMesh) b.push(o as THREE.Mesh); });
      a.forEach((o, i) => {
        m.multiplyMatrices(toRide, o.matrixWorld); const g = o.geometry, P = g.attributes.position, n = g.index ? g.index.count : P.count, left: number[] = [], right: number[] = [];
        for (let k = 0; k < n; k += 3) { let x = 0; const t = [0, 1, 2].map((q) => (g.index ? g.index.getX(k + q) : k + q)); for (const q of t) x += v.fromBufferAttribute(P, q).applyMatrix4(m).x; (x < 0 ? left : right).push(...t); }
        const cut = (idx: number[]) => { const h = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) h.setAttribute(k, g.attributes[k]); h.setIndex(idx); h.boundingSphere = g.boundingSphere?.clone() ?? null; h.boundingBox = g.boundingBox?.clone() ?? null; this.made.push(h); return h; };
        o.visible = o.visible && left.length > 0; b[i].visible = b[i].visible && right.length > 0; b[i].geometry = cut(right); o.geometry = cut(left);
      });
      L.add(kid); R.add(twin);
    }
    for (const o of [L, R]) { o.matrixAutoUpdate = false; board.add(o); } this.half = { L, R };
  }
  private start = { L: new THREE.Matrix4(), R: new THREE.Matrix4() }; private t = 0; private p = new THREE.Vector3(); private e = new THREE.Euler(); private q = new THREE.Quaternion(); private one = new THREE.Vector3(1, 1, 1);
  /** In a crash the bindings let go of each foot on its own: the two skis drift and turn apart from where they were. */
  part(dt: number) {
    if (!this.t) for (const k of ['L', 'R'] as const) this.start[k].copy(this.half[k].matrix); this.t += dt; const u = 1 - Math.exp(-this.t * 1.6);
    for (const k of ['L', 'R'] as const) { const s = k === 'L' ? -1 : 1; this.p.set(s * 0.75 * u, 0.12 * u * (s > 0 ? 1 : 0), s * 0.9 * u); this.q.setFromEuler(this.e.set(s * 0.25 * u, -s * 0.8 * u - 0.3 * u, s * 0.5 * u)); this.half[k].matrix.compose(this.p, this.q, this.one).multiply(this.start[k]); }
  }
  /** After the pose. */
  follow(A: Animator) { this.t = 0; this.inv.copy(A.rideM).invert(); this.half.L.matrix.multiplyMatrices(this.inv, A.skiM.L); this.half.R.matrix.multiplyMatrices(this.inv, A.skiM.R); }
  dispose() { for (const g of this.made) g.dispose(); }
}
