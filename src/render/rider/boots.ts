// The laced boots of the slalom ski, the trick skis and the wakeboards. The model comes from tools/blender/hard/rides_boards.py (nodes boot0, boot1).
// Here each boot is fitted to this rider's foot and lower leg, stands exactly where the pose puts the foot, and its shaft leans with the shin.
// The leg inside is pressed to the lining and the foot is left out, so nothing can come through. After a fall the bare foot is whole again.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cross, float, mix, normalLocal, normalMap, normalize, positionLocal, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import type { RideDef, RideId } from '../../data/gear.ts';
import { hardTextures, loadKit } from '../hard.ts';
import { G } from '../shared.ts';
import type { RiderParts } from './create.ts';
import type { Rig } from './rig.ts';
type N = any;
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Where the model stands: height of the sole, shaft top over the sole, and per boot x, z and the toe's angle from +x (degrees, seen from above). */
const PLACE: Partial<Record<RideId, { sole: number; top: number; at: [number, number, number][] }>> = {
  slalom: { sole: 0.042, top: 0.19, at: [[0, -0.145, 90]] }, trickskis: { sole: 0.04, top: 0.16, at: [[-0.14, 0, 94], [0.14, 0, 86]] },
  beginnerboard: { sole: 0.042, top: 0.176, at: [[0, -0.28, 9], [0, 0.28, -9]] }, proboard: { sole: 0.037, top: 0.203, at: [[0, -0.29, 12], [0, 0.29, -12]] },
};
/** The model's outline: height over the sole, middle, half length, half width. Same numbers as boot() in the Blender script. */
const SHAPE = [[0, 0.005, 0.146, 0.054], [0.031, 0.005, 0.146, 0.0545], [0.046, 0.004, 0.145, 0.0545], [0.062, 0, 0.139, 0.0535], [0.079, -0.013, 0.122, 0.051], [0.096, -0.03, 0.1, 0.048], [0.114, -0.046, 0.081, 0.0455], [0.132, -0.058, 0.068, 0.0445], [0.15, -0.064, 0.062, 0.0445], [0.168, -0.066, 0.061, 0.045], [0.186, -0.066, 0.061, 0.046], [0.204, -0.066, 0.062, 0.0475]];
const row = (T: number[][], h: number, k: number) => { let i = 0; while (i < T.length - 2 && h > T[i + 1][0]) i++; const a = T[i], b = T[i + 1]; return a[k] + (b[k] - a[k]) * clamp((h - a[0]) / (b[0] - a[0]), 0, 1); };
/** [roughness, metal, cloth] per surface of the kit. */
const MR: Record<string, [number, number, number]> = { gel: [0.3, 0, 0], rubber: [0.72, 0, 0], plast: [0.5, 0, 0], carbon: [0.36, 0, 0], vinyl: [0.46, 0, 0.35], fabric: [0.9, 0, 1], steel: [0.34, 1, 0], chrome: [0.15, 1, 0] };
export const hasBoots = (id: RideId) => id in PLACE;

interface Leg { side: 'L' | 'R'; /** foot target on the deck, and the toe's turn */ at: THREE.Vector3; yaw: number; /** middle of the rest foot */ x: number; z: number; /** body height, fore middle, half depth, side middle, half width */ T: number[][]; len: number; wide: number; mid: number; midS: number; pivot: THREE.Vector3; /** undoes the toe's turn */ back: THREE.Quaternion; foot: number; shin: number; /** top of the shaft in body height */ edge: number; uq: N; up: N; uo: N }
/** Two skis: one for each foot. */ type Pair<T> = { readonly L: T; readonly R: T };
export class Boots {
  readonly mesh: THREE.Mesh; private legs: Leg[]; private full: { m: THREE.SkinnedMesh; whole: THREE.BufferGeometry; in: THREE.BufferGeometry; /** what differs between the two looks: positions, skin joints, and which part of the index is drawn */ pos: [ArrayLike<number>, ArrayLike<number>]; si: [ArrayLike<number>, ArrayLike<number>]; draw: [number, number] }[] = []; private feet: number[][]; private inside = false;
  private q = new THREE.Quaternion(); private turn = new THREE.Quaternion(); private v = new THREE.Vector3(); /** how far the last ankle is from its boot (m) */ slip = 0;
  static async make(P: RiderParts, rig: Rig, def: RideDef, goofy: boolean): Promise<Boots> { return new Boots(P, rig, def, goofy, await loadKit(`rides/${def.id}`)); }
  private constructor(P: RiderParts, rig: Rig, def: RideDef, goofy: boolean, src: THREE.Group) {
    const pl = PLACE[def.id]!, side = def.stance === 'side', C = P.shaped.p, B = P.base.v, AT = P.base.armT, sg = goofy ? -1 : 1;
    this.legs = (['L', 'R'] as const).slice(0, pl.at.length).map((S) => {
      const f = side && goofy !== (S === 'R') ? def.feet.r : side ? def.feet.l : S === 'L' ? def.feet.l : def.feet.r, sn = S === 'L' ? -1 : 1, yaw = (side ? -Math.PI / 2 * sg : 0) - sn * (side ? 0.2 : def.stance === 'slalom' ? 0.05 : 0.09), A = rig.rest[rig.id['foot.' + S]], x = A.x, z = A.z - 0.075;
      const T: number[][] = Array.from({ length: 24 }, (_, i) => [0.05 + i * 0.012, -9, 9, -9, 9]); let f0 = 9, f1 = -9, s0 = 9, s1 = -9;
      for (let i = 0; i < 13380; i++) { if (AT[i] >= 0 || C[i * 3] * sn < 0.005 || Math.abs(B[i * 3]) < 0.2) continue; const y = C[i * 3 + 1], fo = z - C[i * 3 + 2], sd = C[i * 3] - x; if (y < 0.06) { f0 = Math.min(f0, fo); f1 = Math.max(f1, fo); s0 = Math.min(s0, sd); s1 = Math.max(s1, sd); } for (const r of T) if (Math.abs(y - r[0]) < 0.011) { r[1] = Math.max(r[1], fo); r[2] = Math.min(r[2], fo); r[3] = Math.max(r[3], sd); r[4] = Math.min(r[4], sd); } }
      const R = T.filter((r) => r[1] > -8).map((r) => [r[0], (r[1] + r[2]) / 2, (r[1] - r[2]) / 2, (r[3] + r[4]) / 2, (r[3] - r[4]) / 2]);
      return { side: S, at: new THREE.Vector3(f[0], f[1], f[2]), yaw, x, z, T: R, len: f1 - f0, wide: s1 - s0, mid: (f0 + f1) / 2, midS: (s0 + s1) / 2, pivot: new THREE.Vector3(0, rig.ankleY, 0.075).applyAxisAngle(this.v.set(0, 1, 0), yaw).add(this.v.set(f[0], f[1], f[2])), back: new THREE.Quaternion().setFromAxisAngle(this.v.set(0, 1, 0), -yaw), foot: rig.id['foot.' + S], shin: rig.id['lowerleg02.' + S], edge: 0, uq: uniform(new THREE.Vector4(0, 0, 0, 1)), up: uniform(new THREE.Vector3()), uo: uniform(new THREE.Vector3()) };
    });
    for (const L of this.legs) (L.up.value as THREE.Vector3).copy(L.pivot);
    // --- one mesh for both boots
    const pos: number[] = [], nor: number[] = [], uvs: number[] = [], col: number[] = [], mr: number[] = [], bend: number[] = [], idx: number[] = [], M = new THREE.Matrix4(), nm = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); src.updateMatrixWorld(true);
    for (const [n, L] of this.legs.entries()) {
      const k = side && goofy ? 1 - n : n, [mx, mz, deg] = pl.at[k], a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), kl = clamp((L.len + 0.034) / 0.3, 0.8, 1.12), kw = clamp((L.wide + 0.02) / 0.114, 0.8, 1.15), kh = (kl + 1) / 2; L.edge = pl.sole + pl.top * kh - L.at.y; // the goofy rider's left foot is the back one
      src.children.find((o) => o.name === 'boot' + k)!.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry, P0 = g.attributes.position, N0 = g.attributes.normal, U0 = g.attributes.uv, C0 = g.attributes.color, look = MR[(m.material as THREE.Material).name] ?? MR.plast, base = pos.length / 3; M.copy(m.matrixWorld);
        for (let i = 0; i < P0.count; i++) {
          p.fromBufferAttribute(P0, i).applyMatrix4(M); nm.fromBufferAttribute(N0, i).transformDirection(M); const dx = p.x - mx, dy = mz - p.z, fo = dx * ca + dy * sa, sd = dx * sa - dy * ca, h = p.y - pl.sole, H = h > 0 ? h * kh : h, body = p.y - h + H - L.at.y;
          let F = L.mid + (fo - 0.005) * kl, D = L.midS * 0.7 + sd * kw; const w = ss(0.066, 0.118, h);
          if (w > 0) { const c = row(SHAPE, h, 1), a0 = row(SHAPE, h, 2), b0 = row(SHAPE, h, 3), R = Math.hypot((fo - c) / a0, sd / b0), out = (r: number, m: number) => (R > 0.72 ? r + 0.019 + (R - 1) * m : (R / 0.72) * (r + 0.019 - 0.28 * m)) /* the wall keeps its thickness, whatever leg is inside */, u = Math.max(R, 1e-4), F2 = row(L.T, body, 1) + ((fo - c) / a0 / u) * out(row(L.T, body, 2), a0), D2 = row(L.T, body, 3) + (sd / b0 / u) * out(row(L.T, body, 4), b0); F += (F2 - F) * w; D += (D2 - D) * w; }
          p.set(D, H + pl.sole, -F).applyAxisAngle(Y, L.yaw); pos.push(p.x + L.at.x, p.y, p.z + L.at.z);
          const nf = nm.x * ca - nm.z * sa, nd = nm.x * sa + nm.z * ca; nm.set(nd, nm.y, -nf).applyAxisAngle(Y, L.yaw); nor.push(nm.x, nm.y, nm.z); uvs.push(U0.getX(i), U0.getY(i)); col.push(C0.getX(i), C0.getY(i), C0.getZ(i), C0.getW(i)); mr.push(...look); bend.push(ss(rig.ankleY - 0.012, rig.ankleY + 0.062, body), n);
        }
        const ix = g.index!; for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
      });
    }
    const g = new THREE.BufferGeometry(), F = (n: string, a: number[], s: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', pos, 3); F('normal', nor, 3); F('uv', uvs, 2); F('color', col, 4); F('mr', mr, 3); F('bend', bend, 2); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, this.material()); this.mesh.name = 'boots'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    // --- the leg inside
    this.feet = this.legs.map((L) => { const foot = rig.id['foot.' + L.side], out: number[] = []; for (let i = 0; i < rig.p.parent.length; i++) for (let q = i; q >= 0; q = rig.p.parent[q]) if (q === foot) { out.push(i); break; } return out; });
    for (const m of [P.body, P.hair, P.gear]) if (m) { const t = this.press(m, rig, P); if (t) this.full.push({ m, whole: m.geometry, in: t.g, pos: [m.geometry.attributes.position.array, t.g.attributes.position.array.slice()], si: [m.geometry.attributes.skinIndex.array, t.g.attributes.skinIndex.array.slice()], draw: [m.geometry.index!.count, t.n] }); }
    this.wear(true);
  }
  private material(): THREE.Material {
    const T = hardTextures(), m = new THREE.MeshStandardNodeMaterial(), c: N = attribute('color', 'vec4'), k: N = attribute('mr', 'vec3'), b: N = attribute('bend', 'vec2'), U: N = uv(), gr: N = texture(T.grunge, U.mul(0.8)), q0: N = this.legs[0].uq, q1: N = (this.legs[1] ?? this.legs[0]).uq, p0: N = this.legs[0].up, p1: N = (this.legs[1] ?? this.legs[0]).up, o0: N = this.legs[0].uo, o1: N = (this.legs[1] ?? this.legs[0]).uo;
    m.positionNode = Fn(() => { // every ring of the shaft turns its own share of the way
      const q: N = normalize(mix(vec4(0, 0, 0, 1), mix(q0, q1, b.y), b.x)).toVar(), o: N = mix(p0, p1, b.y), turn = (v: N): N => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2)); (normalLocal as N).assign(turn(normalLocal)); return turn((positionLocal as N).sub(o)).add(o).add(mix(o0, o1, b.y).mul(b.x));
    })();
    const weave: N = (texture(T.cloth, U.mul(22)) as N).a, cl: N = smoothstep(0.6, 1, k.z); m.colorNode = c.rgb.mul(c.rgb).mul(mix(float(0.6), float(1), c.a)).mul(mix(gr.r.mul(0.14).add(0.93), weave.mul(0.5).add(0.72), cl)); m.aoNode = c.a; m.metalnessNode = k.y; m.roughnessNode = k.x.add(gr.r.sub(0.5).mul(0.14)).mul(mix(float(1), float(0.6), G.wet as N));
    m.normalNode = normalMap(mix((texture(T.vinyl, U.mul(9)) as N).rgb, (texture(T.cloth, U.mul(22)) as N).rgb, cl) as N, vec2(k.z.mul(0.7).add(0.06), k.z.mul(0.7).add(0.06)) as N) as N; m.side = THREE.DoubleSide; return m;
  }
  /** The same mesh with the leg fitting its boot: no foot, and cloth, fur and costume gathered into the opening. */
  private press(m: THREE.SkinnedMesh, rig: Rig, P0: RiderParts): { g: THREE.BufferGeometry; n: number } | null {
    const g = m.geometry, P = g.attributes.position.array as Float32Array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, n = P.length / 3, pos = P.slice(), SI = si.slice() as Uint16Array, low = new Uint8Array(n), LEG = this.legs.map((L) => new Set(['lowerleg01.', 'lowerleg02.'].map((k) => rig.id[k + L.side]))), FOOT = this.feet.map((f) => new Set(f)), A = P0.atlas.col.image.width as number, orm = P0.atlas.orm.image.data as Uint8Array, uvA = m === P0.body ? (g.attributes.uv.array as Float32Array) : null; let any = 0;
    const skin = (i: number) => !!uvA && orm[(Math.min(A - 1, Math.floor(uvA[i * 2 + 1] * A)) * A + Math.min(A - 1, Math.floor(uvA[i * 2] * A))) * 4] > 180, clad = this.legs.map(() => 0), high = this.legs.map(() => 0), sideOf = (i: number) => this.legs.findIndex((_, j) => { let on = 0; for (let a = 0; a < 4; a++) if (LEG[j].has(si[i * 4 + a]) || FOOT[j].has(si[i * 4 + a])) on += sw[i * 4 + a]; return on >= 0.5; });
    for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; if (uvA && y < 0.35 && !skin(i)) { const j = sideOf(i); if (j >= 0 && y > this.legs[j].edge - 0.04 && y < this.legs[j].edge + 0.01) clad[j]++; if (j >= 0 && y > this.legs[j].edge + 0.05 && y < this.legs[j].edge + 0.09) high[j]++; } }
    for (let i = 0; i < n; i++) for (const [j, L] of this.legs.entries()) {
      let on = 0; for (let a = 0; a < 4; a++) if (LEG[j].has(si[i * 4 + a]) || FOOT[j].has(si[i * 4 + a])) on += sw[i * 4 + a]; if (on < 0.5) continue;
      const y = P[i * 3 + 1], edge = L.edge; if (y < edge - 0.04) { low[i] = 1; any++; } else if (clad[j] > 6 && y < edge + (high[j] > 6 ? 0.055 : 0.015) && skin(i)) low[i] = 1; /* nobody sees skin under cloth */ for (let a = 0; a < 4; a++) if (FOOT[j].has(si[i * 4 + a])) SI[i * 4 + a] = L.shin; /* all that shows above the boot is shin */ if (y > edge + 0.075) break;
      const cf = row(L.T, y, 1), cs = row(L.T, y, 3), rf = row(L.T, y, 2), rs = row(L.T, y, 4), f = L.z - P[i * 3 + 2] - cf, s = P[i * 3] - L.x - cs, r = Math.hypot(f / rf, s / rs), tight = 0.95 + 0.05 * ss(edge, edge + 0.02, y); if (clad[j] > 6 && skin(i)) { const u = 1 - 0.13 * ss(edge + 0.08, edge + 0.03, y); pos[i * 3 + 2] = L.z - (cf + f * u); pos[i * 3] = L.x + cs + s * u; /* skin under cloth stays under it */ } else if (r > tight) { const e = r - tight, u = (tight + e / (1 + 6 * e * (1 - ss(edge + 0.002, edge + 0.07, y)))) / r; /* layers keep their order */ pos[i * 3 + 2] = L.z - (cf + f * u); pos[i * 3] = L.x + cs + s * u; any++; } break;
    }
    if (!any) return null; const t = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) t.setAttribute(k, g.attributes[k]); t.setAttribute('position', new THREE.BufferAttribute(pos, 3)); t.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); t.morphAttributes = g.morphAttributes; t.morphTargetsRelative = g.morphTargetsRelative;
    const ix = g.index!.array, keep: number[] = []; for (let i = 0; i < ix.length; i += 3) if (!(low[ix[i]] && low[ix[i + 1]] && low[ix[i + 2]])) keep.push(ix[i], ix[i + 1], ix[i + 2]); const inside = keep.length; for (let i = 0; i < ix.length; i++) keep.push(ix[i]); /* first the leg in its boot, then the whole leg */ t.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1)); t.setDrawRange(0, inside); return { g: t, n: inside };
  }
  /** Feet in the boots, or out of them after a fall. */
  wear(on: boolean) { if (on === this.inside) return; this.inside = on; for (const f of this.full) { f.m.geometry = f.in; const k = on ? 1 : 0; for (const [name, a] of [['position', f.pos[k]], ['skinIndex', f.si[k]]] as const) { const t = f.in.attributes[name] as THREE.BufferAttribute; t.array.set(a); t.needsUpdate = true; } f.in.setDrawRange(on ? 0 : f.draw[1], on ? f.draw[1] : f.draw[0]); } /* one mesh for both, so nothing has to be prepared again in the middle of a trick */ if (!on) for (const L of this.legs) { (L.uq.value as THREE.Vector4).set(0, 0, 0, 1); (L.uo.value as THREE.Vector3).set(0, 0, 0); } }
  /** After the pose: turns the shafts. Call after rig.write(); ride = where the board stands in rider space. */
  follow(rig: Rig, ride: THREE.Quaternion | Pair<THREE.Quaternion>, at: THREE.Vector3 | Pair<THREE.Vector3>) {
    if (!this.inside) return; for (const L of this.legs) { const p = 'L' in at ? at[L.side] : at; this.q.copy('L' in ride ? ride[L.side] : ride).invert();
      this.turn.copy(this.q).multiply(rig.q[L.shin]).multiply(L.back); if (this.turn.w < 0) this.turn.set(-this.turn.x, -this.turn.y, -this.turn.z, -this.turn.w); (L.uq.value as THREE.Vector4).set(this.turn.x, this.turn.y, this.turn.z, this.turn.w);
      this.v.copy(rig.pos[L.foot]).sub(p).applyQuaternion(this.q).sub(L.pivot); this.slip = this.v.length(); (L.uo.value as THREE.Vector3).copy(this.v.clampLength(0, 0.04));
    }
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); for (const f of this.full) { f.m.geometry = f.whole; f.in.dispose(); } }
}
