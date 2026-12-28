// Collects bound vertices (three base vertices + weights + offset), then places them on any shaped body.
import * as THREE from 'three/webgpu';
import { normalizeAll, type Base, type Shaped } from './body.ts';

/** Growable vertex list. Everything here moves with the body it is bound to, so any part fits any shape. */
export class Mesher {
  readonly base: Base; b: number[] = []; w: number[] = [];
  /** offset in metres, rider axes, stretched by `sc` (head size) when k = 1 */ o: number[] = []; k: number[] = [];
  /** distance along the body normal, metres */ off: number[] = []; uv: number[] = []; bone: number[] = []; idx: number[] = [];
  /** 1 = keep the body's own normal (skin), 0 = compute from the triangles */ own: number[] = []; weld: number[] = []; expr: number[] = [];
  /** optional: second bone and its share, fixed normals (rider axes), vertex colours */ bone2: number[] = []; mix2: number[] = []; cn: number[] = []; col: number[] = []; /** hair only: strand direction, and [kind, cut] */ tan: number[] = []; hk: number[] = [];
  /** garments to smooth after placing, and the inner edge of their hems */ smooth: { start: number; end: number; it: number; min: number; edge: Set<number> }[] = []; rim = new Map<number, [number, number]>();
  constructor(base: Base) { this.base = base; }
  /** Drops everything after vertex n and index i (parts that depend on the exact shape are added again). */
  cut(n: number, i: number) { this.b.length = this.w.length = this.o.length = n * 3; this.uv.length = n * 2; this.k.length = this.off.length = this.bone.length = this.own.length = this.weld.length = this.expr.length = n; this.idx.length = i; }
  get n() { return this.k.length; }
  add(a: number, b: number, c: number, wa: number, wb: number, wc: number, u: number, v: number, off = 0, ox = 0, oy = 0, oz = 0, scaled = 0, bone = -1, own = 0, weld = -1, expr = 1): number {
    const i = this.n; this.b.push(a, b, c); this.w.push(wa, wb, wc); this.o.push(ox, oy, oz); this.k.push(scaled); this.off.push(off); this.uv.push(u, v); this.bone.push(bone); this.own.push(own); this.weld.push(weld < 0 ? i : weld); this.expr.push(expr); return i;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  /** Final positions in rider space. */
  positions(s: Shaped): Float32Array {
    const n = this.n, out = new Float32Array(n * 3), { p, n: nr, head } = s;
    for (let i = 0; i < n; i++) {
      const j = i * 3, sc = this.k[i], off = this.off[i];
      for (let q = 0; q < 3; q++) { let x = 0, m = 0; for (let t = 0; t < 3; t++) { const w = this.w[j + t]; if (w) { x += p[this.b[j + t] * 3 + q] * w; m += nr[this.b[j + t] * 3 + q] * w; } } out[j + q] = x + m * off + this.o[j + q] * (sc ? head[q] : 1); }
    }
    return out;
  }
  /** Loose cloth over the hips moves as one piece: its bone weights are evened out, so both halves of the seat do not pull apart in a crouch. */
  private drape(si: Uint16Array, sw: Float32Array) {
    const V = this.base.v, { weld, idx } = this;
    for (const { start, end, it } of this.smooth) {
      if (it < 20) continue; const slot = new Map<number, number>(), ids: number[] = [], free: number[] = [], bones: number[] = [], lane = new Map<number, number>();
      for (let i = start; i < end; i++) { if (weld[i] !== i || this.bone[i] >= 0) continue; let y = 0, z = 0; for (let t = 0; t < 3; t++) { const q = this.b[i * 3 + t] * 3, w = this.w[i * 3 + t]; y += V[q + 1] * w; z += V[q + 2] * w; } const f = Math.min(1, Math.max(0, (y + 1.5) / 0.9)) * Math.min(1, Math.max(0, (3.4 - y) / 1)) * Math.min(1, Math.max(0, (0.5 - z) / 0.6)); if (y < -1.8 || y > 3.6) continue; slot.set(i, ids.length); ids.push(i); free.push(f); for (let q = 0; q < 4; q++) if (sw[i * 4 + q] > 0 && !lane.has(si[i * 4 + q])) { lane.set(si[i * 4 + q], bones.length); bones.push(si[i * 4 + q]); } }
      const K = bones.length, n = ids.length; if (!n) continue; let A = new Float32Array(n * K); const E: number[] = []; ids.forEach((i, k) => { for (let q = 0; q < 4; q++) if (sw[i * 4 + q] > 0) A[k * K + lane.get(si[i * 4 + q])!] += sw[i * 4 + q]; });
      for (let t = 0; t < idx.length; t += 3) { if (idx[t] < start || idx[t] >= end) continue; const a = slot.get(weld[idx[t]]), b = slot.get(weld[idx[t + 1]]), c = slot.get(weld[idx[t + 2]]); if (a !== undefined && b !== undefined) E.push(a, b); if (b !== undefined && c !== undefined) E.push(b, c); if (c !== undefined && a !== undefined) E.push(c, a); }
      for (let r = 0; r < 40; r++) { const S = new Float32Array(n * K), C = new Float32Array(n); for (let e = 0; e < E.length; e += 2) { const a = E[e], b = E[e + 1]; C[a]++; C[b]++; for (let k = 0; k < K; k++) { S[a * K + k] += A[b * K + k]; S[b * K + k] += A[a * K + k]; } } for (let i = 0; i < n; i++) if (C[i]) for (let k = 0; k < K; k++) A[i * K + k] += (S[i * K + k] / C[i] - A[i * K + k]) * free[i] * 0.9; }
      ids.forEach((i, k) => { const top = bones.map((b, q): [number, number] => [b, A[k * K + q]]).sort((x, y) => y[1] - x[1]).slice(0, 4), tot = top.reduce((s, x) => s + x[1], 0) || 1; for (let q = 0; q < 4; q++) { si[i * 4 + q] = top[q]?.[0] ?? 0; sw[i * 4 + q] = (top[q]?.[1] ?? 0) / tot; } });
      for (let i = start; i < end; i++) { const w = weld[i]; if (w !== i && slot.has(w)) for (let q = 0; q < 4; q++) { si[i * 4 + q] = si[w * 4 + q]; sw[i * 4 + q] = sw[w * 4 + q]; } }
    }
    for (const [q, [i]] of this.rim) { const w = weld[i]; for (let k = 0; k < 4; k++) { si[q * 4 + k] = si[w * 4 + k]; sw[q * 4 + k] = sw[w * 4 + k]; } } // hems turn with their edge
  }
  geometry(s: Shaped, pos = this.positions(s), ao = false): THREE.BufferGeometry {
    const n = this.n, g = new THREE.BufferGeometry(), nor = new Float32Array(n * 3), acc = new Float32Array(n * 3), { idx, weld } = this;
    for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; addFaceW(acc, pos, a, b, c, weld[a], weld[b], weld[c]); }
    normalizeAll(acc);
    for (let i = 0; i < n; i++) { const j = i * 3, src = weld[i] * 3; if (this.own[i]) { let x = 0, y = 0, z = 0; for (let t = 0; t < 3; t++) { const w = this.w[j + t], q = this.b[j + t] * 3; x += s.n[q] * w; y += s.n[q + 1] * w; z += s.n[q + 2] * w; } nor[j] = x; nor[j + 1] = y; nor[j + 2] = z; } else { nor[j] = acc[src]; nor[j + 1] = acc[src + 1]; nor[j + 2] = acc[src + 2]; } }
    if (this.cn.length === n * 3) nor.set(this.cn);
    normalizeAll(nor);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), B = this.base, tmp = new Map<number, number>();
    for (let i = 0; i < n; i++) {
      if (this.bone[i] >= 0) { const m = this.mix2[i] ?? 0; si[i * 4] = this.bone[i]; sw[i * 4] = 1 - m; if (m) { si[i * 4 + 1] = this.bone2[i]; sw[i * 4 + 1] = m; } continue; }
      tmp.clear(); for (let t = 0; t < 3; t++) { const w = Math.max(0, this.w[i * 3 + t]), v = this.b[i * 3 + t] * 4; if (w > 0) for (let q = 0; q < 4; q++) { const x = B.skinW[v + q] * w; if (x) tmp.set(B.skinI[v + q], (tmp.get(B.skinI[v + q]) ?? 0) + x); } }
      let tot = 0; for (let q = 0; q < 4; q++) { let bi = -1, bw = 0; for (const [k, x] of tmp) if (x > bw) { bw = x; bi = k; } if (bi < 0) break; tmp.delete(bi); si[i * 4 + q] = bi; sw[i * 4 + q] = bw; tot += bw; } for (let q = 0; q < 4; q++) sw[i * 4 + q] /= tot || 1;
    }
    this.drape(si, sw);
    const morph = s.expr.map((e) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = this.expr[i]; if (k) for (let q = 0; q < 3; q++) { let x = 0; for (let t = 0; t < 3; t++) x += e[this.b[i * 3 + t] * 3 + q] * this.w[i * 3 + t]; o[i * 3 + q] = x * k; } } return new THREE.BufferAttribute(o, 3); });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); if (this.expr.some((x) => x)) { g.morphAttributes.position = morph; g.morphTargetsRelative = true; }
    if (ao) { const A = new Float32Array(n); for (let i = 0; i < n; i++) { const j = i * 3; A[i] = this.bone[i] >= 0 ? 1 : (B.ao[this.b[j]] * this.w[j] + B.ao[this.b[j + 1]] * this.w[j + 1] + B.ao[this.b[j + 2]] * this.w[j + 2]) / 255; } // cloth spans the small hollows, so it must not carry the navel's shade
      for (let r = 0; r < 10; r++) { const S = new Float32Array(n), C = new Uint16Array(n); for (let t = 0; t < idx.length; t += 3) { const a = weld[idx[t]], b = weld[idx[t + 1]], c = weld[idx[t + 2]]; if (this.own[a] || this.bone[a] >= 0) continue; const x = A[a] + A[b] + A[c]; S[a] += x; S[b] += x; S[c] += x; C[a] += 3; C[b] += 3; C[c] += 3; } for (let i = 0; i < n; i++) if (C[i]) A[i] = S[i] / C[i]; } for (let i = 0; i < n; i++) if (!this.own[i] && this.bone[i] < 0) A[i] = A[weld[i]];
      g.setAttribute('ao', new THREE.BufferAttribute(A, 1)); }
    if (this.hk.length) { const t = new Float32Array(n * 4); for (let i = 0; i < n; i++) { t[i * 4] = this.tan[i * 3]; t[i * 4 + 1] = this.tan[i * 3 + 1]; t[i * 4 + 2] = this.tan[i * 3 + 2]; t[i * 4 + 3] = 1; } g.setAttribute('tangent', new THREE.BufferAttribute(t, 4)); g.setAttribute('hk', new THREE.BufferAttribute(new Float32Array(this.hk), 2)); }
    if (this.col.length) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), this.col.length / n));
    return g;
  }
}
function addFaceW(n: Float32Array, p: Float32Array, a: number, b: number, c: number, wa: number, wb: number, wc: number) {
  a *= 3; b *= 3; c *= 3; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const t of [wa * 3, wb * 3, wc * 3]) { n[t] += x; n[t + 1] += y; n[t + 2] += z; }
}
