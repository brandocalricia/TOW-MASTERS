// A tiny picture maker for the checks: solid shapes with real depth, no browser. Good enough to see a knee inside a couch.
import * as THREE from 'three/webgpu';
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3(), L = new THREE.Vector3(0.45, 0.8, 0.4).normalize();
export class Paint {
  readonly px: Uint8ClampedArray; private z: Float32Array; readonly w: number; readonly h: number; private rt = new THREE.Vector3(); private up = new THREE.Vector3(); private fw = new THREE.Vector3(); private C = new THREE.Vector3(); private zoom = 100;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.px = new Uint8ClampedArray(w * h * 4); this.z = new Float32Array(w * h); }
  /** fw = where the camera looks, C = the point in the middle of the picture */
  start(C: THREE.Vector3, yaw: number, pitch: number, zoom: number, waterY: number) {
    this.C.copy(C); this.zoom = zoom; this.fw.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); this.rt.crossVectors(this.fw, e.set(0, 1, 0)).normalize(); this.up.crossVectors(this.rt, this.fw); this.z.fill(1e9); const wl = this.h / 2 - (waterY - C.y) * zoom; for (let i = 0; i < this.w * this.h; i++) { const w = Math.floor(i / this.w) > wl; this.px.set(w ? [104, 150, 160, 255] : [196, 208, 212, 255], i * 4); }
  }
  /** world triangle, colour 0..255 */
  tri(p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3, col: readonly number[]) {
    n.subVectors(q, p).cross(e.subVectors(r, p)); const l = n.length(); if (l < 1e-9) return; n.divideScalar(l); if (n.dot(this.fw) > 0) n.negate(); const sh = 0.42 + 0.58 * Math.max(0, n.dot(L)) + 0.12 * Math.abs(n.dot(this.fw));
    const X: number[] = [], Y: number[] = [], Z: number[] = []; for (const v of [p, q, r]) { e.subVectors(v, this.C); X.push(this.w / 2 + e.dot(this.rt) * this.zoom); Y.push(this.h / 2 - e.dot(this.up) * this.zoom); Z.push(e.dot(this.fw)); }
    const ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(ar) < 1e-6) return; const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(this.w - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(this.h - 1, Math.ceil(Math.max(...Y)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((X[1] - x - 0.5) * (Y[2] - y - 0.5) - (X[2] - x - 0.5) * (Y[1] - y - 0.5)) / ar, v = ((X[2] - x - 0.5) * (Y[0] - y - 0.5) - (X[0] - x - 0.5) * (Y[2] - y - 0.5)) / ar, w = 1 - u - v; if (u < -0.001 || v < -0.001 || w < -0.001) continue; const z = u * Z[0] + v * Z[1] + w * Z[2], i = y * this.w + x; if (z < this.z[i]) { this.z[i] = z; this.px[i * 4] = col[0] * sh; this.px[i * 4 + 1] = col[1] * sh; this.px[i * 4 + 2] = col[2] * sh; } }
  }
  ball(p: THREE.Vector3, r: number, col: readonly number[]) {
    e.subVectors(p, this.C); const X = this.w / 2 + e.dot(this.rt) * this.zoom, Y = this.h / 2 - e.dot(this.up) * this.zoom, Z = e.dot(this.fw), R = r * this.zoom; for (let y = Math.max(0, Math.floor(Y - R)); y <= Math.min(this.h - 1, Y + R); y++) for (let x = Math.max(0, Math.floor(X - R)); x <= Math.min(this.w - 1, X + R); x++) { const dx = (x + 0.5 - X) / R, dy = (y + 0.5 - Y) / R, q = 1 - dx * dx - dy * dy; if (q <= 0) continue; const s = Math.sqrt(q), z = Z - s * r, i = y * this.w + x; if (z >= this.z[i]) continue; this.z[i] = z; const sh = 0.4 + 0.45 * Math.max(0, -dy) + 0.35 * s; for (let k = 0; k < 3; k++) this.px[i * 4 + k] = col[k] * sh; }
  }
  limb(p: THREE.Vector3, q: THREE.Vector3, r: number, r2: number, col: readonly number[]) { const m = Math.max(1, Math.ceil(p.distanceTo(q) * this.zoom / 1.6)); for (let k = 0; k <= m; k++) this.ball(a.copy(p).lerp(q, k / m), r + (r2 - r) * k / m, col); }
  mesh(tris: Float32Array, m: THREE.Matrix4, col: readonly number[]) { for (let i = 0; i < tris.length; i += 9) this.tri(a.fromArray(tris, i).applyMatrix4(m), b.fromArray(tris, i + 3).applyMatrix4(m), c.fromArray(tris, i + 6).applyMatrix4(m), col); }
}
