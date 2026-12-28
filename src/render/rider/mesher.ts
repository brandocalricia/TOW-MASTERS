// Collects bound vertices (three base vertices + weights + offset), then places them on any shaped body.
import * as THREE from 'three/webgpu';
import { normalizeAll, type Base, type Shaped } from './body.ts';
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Growable vertex list. Everything here moves with the body it is bound to, so any part fits any shape. */
export class Mesher {
  readonly base: Base; b: number[] = []; w: number[] = [];
  /** offset in metres, rider axes, stretched by `sc` (head size) when k = 1 */ o: number[] = []; k: number[] = [];
  /** distance along the body normal, metres */ off: number[] = []; uv: number[] = []; bone: number[] = []; idx: number[] = [];
  /** 1 = keep the body's own normal (skin), 0 = compute from the triangles */ own: number[] = []; weld: number[] = []; expr: number[] = [];
  /** optional: second bone and its share, fixed normals (rider axes), vertex colours */ bone2: number[] = []; mix2: number[] = []; cn: number[] = []; col: number[] = []; /** hair only: strand direction, and [kind, cut] */ tan: number[] = []; hk: number[] = [];
  /** garments to smooth after placing, and the inner edge of their hems */ smooth: { start: number; end: number; it: number; min: number; edge: Set<number>; /** armour */ stiff?: boolean; /** thick enough to hide the chest below */ thick?: boolean; /** covers the seat: spans it like cloth */ span: boolean; /** worn under a vest */ slim?: boolean; }[] = []; rim = new Map<number, [number, number]>();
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
  /** Everything over the hips moves as one piece, clothes and the skin between them: all take the same evened bone weights. */
  private drape(si: Uint16Array, sw: Float32Array, s: Shaped, pos: Float32Array) {
    if (!this.smooth.length) return; const { bones, slot, A, pure } = even(this.base), K = bones.length, acc = new Float32Array(K), tmp = new Map<number, number>();
    // Over the seat cloth spans hollows, so two layers that touch there come from different points of the skin. What counts is where they are: the same place bends the same way.
    const V = this.base.v, rgn = (q: number) => (this.base.armT[q] >= 0 ? 0 : ss(0.3, -0.2, V[q * 3 + 2]) * ss(-1.2, -0.5, V[q * 3 + 1]) * ss(2.7, 2.1, V[q * 3 + 1]) * ss(1.7, 1.2, Math.abs(V[q * 3]))), G = 26, C = 0.014, R: number[] = []; let y0 = 9; for (let q = 0; q < 13380; q++) if (slot[q] >= 0 && this.base.armT[q] < 0 && V[q * 3 + 2] < 0.3 && V[q * 3 + 1] > -1.3 && V[q * 3 + 1] < 2.8 && Math.abs(V[q * 3]) < 1.8) { R.push(q); y0 = Math.min(y0, s.p[q * 3 + 1]); }
    const W = new Float32Array(G * G * K); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const o = (y * G + x) * K, X = (x - G / 2) * C, Y = y0 + y * C; let t = 0; for (const q of R) { const d = (s.p[q * 3] - X) ** 2 + (s.p[q * 3 + 1] - Y) ** 2, w = 1 / (d * d + 2e-8); t += w; const k = slot[q] * K; for (let b = 0; b < K; b++) W[o + b] += A[k + b] * w; } for (let b = 0; b < K; b++) W[o + b] /= t || 1; }
    for (let i = 0; i < this.n; i++) { // cloth, and the skin that shows above a waistband or below a hem
      let t = Math.min(1, Math.max(0, (3.6 - this.base.v[this.b[i * 3] * 3 + 1]) / 0.8)); if (!t || this.bone[i] >= 0) continue; acc.fill(0); let tot = 0, own = 0; for (let q = 0; q < 3; q++) { const w = this.w[i * 3 + q], k = slot[this.b[i * 3 + q]]; if (w > 0 && k >= 0) { tot += w; own += w * pure[k]; for (let b = 0; b < K; b++) acc[b] += A[k * K + b] * w; } } if (tot < 0.99) continue; const g = rgn(this.b[i * 3]); if (g) { const X = Math.min(G - 1.01, Math.max(0, pos[i * 3] / C + G / 2)), Y = Math.min(G - 1.01, Math.max(0, (pos[i * 3 + 1] - y0) / C)), a = Math.floor(X), c = Math.floor(Y), f = X - a, h = Y - c; for (let b = 0; b < K; b++) { const at = (y: number, x: number) => W[(y * G + x) * K + b], w = (at(c, a) * (1 - f) + at(c, a + 1) * f) * (1 - h) + (at(c + 1, a) * (1 - f) + at(c + 1, a + 1) * f) * h; acc[b] += (w * tot - acc[b]) * g; } } t *= Math.min(1, Math.max(0, own * 4 - 3));
      tmp.clear(); for (let q = 0; q < 4; q++) if (sw[i * 4 + q]) tmp.set(si[i * 4 + q], sw[i * 4 + q] * (1 - t)); for (let b = 0; b < K; b++) if (acc[b] > 1e-4) tmp.set(bones[b], (tmp.get(bones[b]) ?? 0) + (acc[b] / tot) * t);
      const top = [...tmp].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((x, y) => x + y[1], 0) || 1; for (let q = 0; q < 4; q++) { si[i * 4 + q] = top[q]?.[0] ?? 0; sw[i * 4 + q] = (top[q]?.[1] ?? 0) / sum; }
    }
    for (const [q, [i]] of this.rim) { const w = this.weld[i]; for (let k = 0; k < 4; k++) { si[q * 4 + k] = si[w * 4 + k]; sw[q * 4 + k] = sw[w * 4 + k]; } } // hems turn with their edge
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
    this.drape(si, sw, s, pos);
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
/** Bone weights of the hips evened out over the skin, so both halves of a loose seat do not pull apart in a crouch. The same for everybody, worked out once. */
let evened: { bones: number[]; slot: Int32Array; A: Float32Array; /** share of the spine and the legs */ pure: Float32Array } | null = null;
function even(B: Base) {
  if (evened) return evened; const V = B.v, slot = new Int32Array(B.nv).fill(-1), ids: number[] = [], free: number[] = [], bones: number[] = [], lane = new Map<number, number>(), E: number[] = [];
  for (let i = 0; i < 13380; i++) { const y = V[i * 3 + 1], z = V[i * 3 + 2]; if (B.armT[i] >= 0 || y < -1.8 || y > 3.6) continue; slot[i] = ids.length; ids.push(i); const low = Math.min(1, Math.max(0, (0.7 - y) / 0.6)) * Math.min(1, Math.max(0, (1.3 - Math.abs(V[i * 3])) / 0.6)); /* the point between the legs */ free.push(Math.min(1, Math.max(0, (y + 1.7) / (0.9 - 0.5 * low))) * Math.min(1, Math.max(0, (3.4 - y) / 1)) * Math.min(1, Math.max(0, (0.5 + 1.2 * low - z) / 0.6))); for (let q = 0; q < 4; q++) { const b = B.skinI[i * 4 + q]; if (B.skinW[i * 4 + q] > 0 && !lane.has(b)) { lane.set(b, bones.length); bones.push(b); } } }
  const K = bones.length, n = ids.length, A = new Float32Array(n * K); ids.forEach((i, k) => { let t = 0; for (let q = 0; q < 4; q++) t += B.skinW[i * 4 + q]; for (let q = 0; q < 4; q++) if (B.skinW[i * 4 + q] > 0) A[k * K + lane.get(B.skinI[i * 4 + q])!] += B.skinW[i * 4 + q] / t; });
  for (let t = 0; t < B.idx0.length; t += 3) for (let e = 0; e < 3; e++) { const a = slot[B.rv[B.idx0[t + e]]], b = slot[B.rv[B.idx0[t + ((e + 1) % 3)]]]; if (a >= 0 && b >= 0) E.push(a, b); }
  const S = new Float32Array(n * K), C = new Float32Array(n); for (let e = 0; e < E.length; e += 2) { C[E[e]]++; C[E[e + 1]]++; }
  for (let r = 0; r < 40; r++) { S.fill(0); for (let e = 0; e < E.length; e += 2) { const a = E[e] * K, b = E[e + 1] * K; for (let k = 0; k < K; k++) { S[a + k] += A[b + k]; S[b + k] += A[a + k]; } } for (let i = 0; i < n; i++) if (C[i]) for (let k = 0; k < K; k++) A[i * K + k] += (S[i * K + k] / C[i] - A[i * K + k]) * free[i] * 0.9; }
  // Never more than four bones per point: the place along the spine as two neighbours, and one bone per thigh. Dropping the smallest of five would make neighbours jump apart.
  const id = B.boneId, SP = [id.root, id.spine05, id.spine04, id.spine03, id.spine02, id.spine01], R4 = [...SP, id['upperleg01.L'], id['upperleg01.R']], O = new Float32Array(n * 8);
  const limb = (b: number) => /leg|foot|toe|pelvis/.test(B.bones[b].n), pure = new Float32Array(n);
  for (let i = 0; i < n; i++) { let c = 0, at = 0, l = 0, r = 0; bones.forEach((b, k) => { const w = A[i * K + k], q = SP.indexOf(b); if (q < 0 && !limb(b)) return; /* shoulders keep their own weights, see pure */ pure[i] += w; if (q >= 0) { c += w; at += w * q; } else if (b >= id['upperleg01.R']) r += w; else l += w; }); at /= c || 1; const f = Math.min(4, Math.floor(at)); O[i * 8 + f] = c * (1 - at + f); O[i * 8 + f + 1] = c * (at - f); O[i * 8 + 6] = l; O[i * 8 + 7] = r; const p = pure[i]; if (p > 0) for (let k = 0; k < 8; k++) O[i * 8 + k] /= p; }
  return (evened = { bones: R4, slot, A: O, pure });
}
function addFaceW(n: Float32Array, p: Float32Array, a: number, b: number, c: number, wa: number, wb: number, wc: number) {
  a *= 3; b *= 3; c *= 3; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const t of [wa * 3, wb * 3, wc * 3]) { n[t] += x; n[t + 1] += y; n[t + 2] += z; }
}
