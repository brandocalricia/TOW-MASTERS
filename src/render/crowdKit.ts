// The people on the banks. Eight different people for each kind of place, made from the rider's own body and wardrobe (tools/crowd),
// all in one draw: every copy picks its person, its way of standing and the colour of its clothes from its seed.
// The points of all people in all poses lie in one table; the vertex shader reads them there.
import * as THREE from 'three/webgpu';
import { Fn, attribute, float, floor, fract, ivec2, mix, normalWorld, positionGeometry, positionPrevious, positionWorld, texture, textureLoad, transformNormalToView, varying as varying_, vec2 as vec2_, vec3 as vec3_, vec4 as vec4_ } from 'three/tsl';
import { G, nightFill } from './shared.ts'; import { landU, soft } from './landMaterial.ts'; import { turnN } from './landStructures.ts';
type N = any; const varying = varying_ as N, vec2 = vec2_ as N, vec3 = vec3_ as N, vec4 = vec4_ as N, load = textureLoad as N, at = attribute as N;
/** Who stands where. */
const CAST: Record<string, string> = { pine: 'lake', redrock: 'lake', sunken: 'lake', coral: 'beach', neon: 'street', glacier: 'winter' };
/** Metres up to which the full people are drawn (whole cells of 128 m, see Structures). */
export const CROWD_NEAR = 80;
/** From here on, metres, a copy uses the light shape even inside the near cells. */
const SMALL = 62;
/** Seed of the nr-th person of a cell: neighbours are never the same person. Add 1 to the dice r for someone with a fishing rod.
 * Three ways to stand, one with a fishing rod (seed + 1), two ways to sit. */
export const crowdSeed = (nr: number, r: number) => { const own = r >= 1 ? 1 : 0; return own + (((((nr * 3) % 8) + 8) % 8) + Math.min(0.999, r - own)) / 8; };
const PEOPLE = 8, STAND = 3, SIT = 2, SEATED = STAND + 1, POSES = SEATED + SIT, W = 1024;
export interface Crowd { mat: THREE.MeshStandardNodeMaterial; tex: THREE.Texture[]; /** the shape to draw: standing or sitting, near or far */ shape(sit: boolean, far: boolean): THREE.BufferGeometry }

async function pack(name: string): Promise<any> {
  const r = await fetch(`models/crowd/${name}.bin`); if (!r.ok) throw new Error(`crowd ${name} missing (${r.status})`); let buf = await r.arrayBuffer(); const h = new Uint8Array(buf, 0, 2);
  if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // some hosts already unpack it
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), raw = new Uint8Array(buf, 4 + n), o: any = { ...head };
  for (const [k, [t, off, len]] of Object.entries(head.dir as Record<string, [string, number, number]>)) {
    if (t === 'u8') { o[k] = raw.subarray(off, off + len); continue; } const step = +t.split('_')[1] || 0, a = new Int32Array(len); // two-byte numbers: low bytes, then high bytes, as steps from the neighbour
    for (let i = 0; i < len; i++) { const x = raw[off + i] | (raw[off + len + i] << 8); a[i] = step ? ((x >> 1) ^ -(x & 1)) + (i >= step ? a[i - step] : 0) : t[0] === 'i' ? (x << 16) >> 16 : x; if (step) a[i] &= 0xffff; } o[k] = a;
  }
  return o;
}
async function picture(name: string): Promise<THREE.Texture> {
  const bmp = await createImageBitmap(await (await fetch(`models/crowd/${name}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'none' });
  const t = new THREE.Texture(bmp as any); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}
/** A direction in one number: two times twelve bits on the unfolded octahedron. */
const fold = (x: number, y: number, z: number) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l; if (z < 0) { const a = (1 - Math.abs(v)) * (u < 0 ? -1 : 1), b = (1 - Math.abs(u)) * (v < 0 ? -1 : 1); u = a; v = b; } return Math.round((u * 0.5 + 0.5) * 4095) * 4096 + Math.round((v * 0.5 + 0.5) * 4095); };

export async function crowd(map: string, cheerAt: N, cheerT: N): Promise<Crowd> {
  const cast = CAST[map] ?? 'lake', [k, pic] = await Promise.all([pack(cast), picture(cast)]), [TW, TH] = k.size as [number, number], B = k.bones as number, count = [0, 0]; // most corners of any person, near and far
  // table: 2 cells per person, size and pose, then the corners (point, u, v, share of the arm), then the points of every pose
  let size = 2 * PEOPLE * 2 * POSES; for (let i = 0; i < PEOPLE; i++) for (let f = 0; f < 2; f++) { size += k[`i${i}${f}`].length + 2 * POSES * k.people[i].v[f]; count[f] = Math.max(count[f], k[`i${i}${f}`].length); }
  const T = new Float32Array(Math.ceil(size / W) * W * 4), M = new Float32Array(B * 12); let o = 2 * PEOPLE * 2 * POSES;
  for (let i = 0; i < PEOPLE; i++) for (let f = 0; f < 2; f++) {
    const idx = k[`i${i}${f}`] as Int32Array, P = k[`p${i}${f}`] as Int32Array, U = k[`u${i}${f}`] as Int32Array, bi = k[`b${i}${f}`] as Uint8Array, bw = k[`w${i}${f}`] as Uint8Array, nv = k.people[i].v[f] as number, nc = idx.length, corner = o, arms = k.arms as number[];
    const share = (v: number) => { let a = 0; for (let c = 0; c < 3; c++) { const w = c ? bw[(c - 1) * nv + v] : 255 - bw[v] - bw[nv + v]; a += arms[bi[c * nv + v]] * w; } return a / 255; };
    for (let q = 0; q < nc; q++, o++) { const v = idx[q]; T[o * 4] = v; T[o * 4 + 1] = U[v * 2] / 8 / TW; T[o * 4 + 2] = U[v * 2 + 1] / 8 / TH; T[o * 4 + 3] = share(v); }
    const nor = new Float32Array(nv * 3), X = new Float32Array(nv * 3); // creases are where the picture is cut, so normals are shared by place
    for (let s = 0; s < 2 * POSES; s++) { // the second round has the arms straight, for cheering
      const base = o, m = k[`m${i}`] as Int32Array; for (let b = 0; b < B; b++) { const q = (s * B + b) * 7; let x = m[q] / 32767, y = m[q + 1] / 32767, z = m[q + 2] / 32767, w = m[q + 3] / 32767; const l = Math.hypot(x, y, z, w) || 1; x /= l; y /= l; z /= l; w /= l; const g = k.child[i] as number; M.set([(1 - 2 * (y * y + z * z)) * g, 2 * (x * y - w * z) * g, 2 * (x * z + w * y) * g, (m[q + 4] / 32767) * 3, 2 * (x * y + w * z) * g, (1 - 2 * (x * x + z * z)) * g, 2 * (y * z - w * x) * g, (m[q + 5] / 32767) * 3, 2 * (x * z - w * y) * g, 2 * (y * z + w * x) * g, (1 - 2 * (x * x + y * y)) * g, (m[q + 6] / 32767) * 3], b * 12); }
      for (let v = 0; v < nv; v++) { const x = (P[v * 3] / 4095 - 0.5) * 2.5, y = (P[v * 3 + 1] / 4095 - 0.5) * 2.5 + 1, z = (P[v * 3 + 2] / 4095 - 0.5) * 2.5; let a = 0, b = 0, c = 0; for (let j = 0; j < 3; j++) { const w = (j ? bw[(j - 1) * nv + v] : 255 - bw[v] - bw[nv + v]) / 255, q = bi[j * nv + v] * 12; if (!w) continue; a += w * (M[q] * x + M[q + 1] * y + M[q + 2] * z + M[q + 3]); b += w * (M[q + 4] * x + M[q + 5] * y + M[q + 6] * z + M[q + 7]); c += w * (M[q + 8] * x + M[q + 9] * y + M[q + 10] * z + M[q + 11]); } X[v * 3] = a; X[v * 3 + 1] = b; X[v * 3 + 2] = c; }
      const at = new Map<number, number>(), one = new Int32Array(nv); for (let v = 0; v < nv; v++) { const key = P[v * 3] * 16777216 + P[v * 3 + 1] * 4096 + P[v * 3 + 2], w = at.get(key); one[v] = w ?? v; if (w === undefined) at.set(key, v); }
      nor.fill(0); for (let q = 0; q < nc; q += 3) { const a = idx[q] * 3, b = idx[q + 1] * 3, c = idx[q + 2] * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [idx[q], idx[q + 1], idx[q + 2]]) { const e = one[v] * 3; nor[e] += x; nor[e + 1] += y; nor[e + 2] += z; } }
      for (let v = 0; v < nv; v++, o++) { const e = one[v] * 3; T[o * 4] = X[v * 3]; T[o * 4 + 1] = X[v * 3 + 1]; T[o * 4 + 2] = X[v * 3 + 2]; T[o * 4 + 3] = fold(nor[e], nor[e + 1], nor[e + 2]); }
      if (s >= POSES) continue; const e = 2 * ((f * PEOPLE + i) * POSES + s) * 4; T[e] = base; T[e + 1] = corner; T[e + 2] = nc; T[e + 3] = POSES * nv; T.set(k.people[i].pivot[s], e + 4);
    }
  }
  const data = new THREE.DataTexture(T, W, T.length / 4 / W, THREE.RGBAFormat, THREE.FloatType); data.needsUpdate = true;
  return { mat: material(data, pic, cheerAt, cheerT), tex: [data, pic], shape(sit, far) { const n = count[+far], p = new Float32Array(n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { p[i * 3] = i; p[i * 3 + 1] = far ? 1 : 0; p[i * 3 + 2] = sit ? 1 : 0; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from({ length: n }, (_, i) => i), 1)); return g; } };
}

function material(data: THREE.DataTexture, pic: THREE.Texture, cheerAt: N, cheerT: N): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8 }), iA: N = at('iA', 'vec4'), iB: N = at('iB', 'vec4'), s: N = fract(iB.w), angler: N = iB.w.greaterThanEqual(1), t: N = G.time, own: N = positionGeometry, sit: N = own.z.greaterThan(0.5);
  const cell = (i: N): N => { const y: N = floor(i.add(0.5).div(W)); return load(data, ivec2(i.sub(y.mul(W)), y)); }, dice = (k: number): N => fract(s.mul(k).add(0.137));
  const who: N = floor(s.mul(PEOPLE)).min(PEOPLE - 1), way: N = sit.select(floor(dice(131.7).mul(SIT)).min(SIT - 1).add(SEATED), angler.select(float(STAND), floor(dice(131.7).mul(STAND)).min(STAND - 1))), away: N = iA.z.negate().sub(landU.camD).abs().greaterThan(SMALL).select(float(1), own.y), row: N = away.mul(PEOPLE).add(who).mul(POSES).add(way).mul(2);
  const head: N = cell(row).toVar(), pivot: N = cell(row.add(1)).toVar(), c: N = cell(head.y.add(own.x.lessThan(head.z).select(own.x, float(0)))).toVar(), q0: N = cell(head.x.add(c.x)).toVar(); // unused corners all fall on the first point
  const oct: N = vec2(floor(q0.w.div(4096)), q0.w.sub(floor(q0.w.div(4096)).mul(4096))).div(4095).mul(2).sub(1), up: N = float(1).sub(oct.x.abs()).sub(oct.y.abs()), dn: N = up.negate().max(0), n0: N = vec3(oct.x.sub(oct.x.greaterThanEqual(0).select(dn, dn.negate())), oct.y.sub(oct.y.greaterThanEqual(0).select(dn, dn.negate())), up).normalize();
  const age: N = t.sub(cheerT), near: N = soft(130, 70, iA.xyz.sub(cheerAt).length()), joy: N = soft(0, 0.22, age.sub(s.mul(0.35))).mul(soft(4.6, 3.2, age)).mul(near).mul(angler.select(float(0), float(1))), hello: N = soft(0.35, 0.6, t.mul(0.5).add(s.mul(50)).sin()).mul(dice(77.3).greaterThan(0.6).and(angler.not()).select(float(1), float(0)));
  const left: N = c.w.greaterThan(0), sd: N = left.select(float(1), float(-1)), lift: N = left.select(joy.max(hello), joy), a: N = lift.mul(t.mul(11).add(s.mul(20)).add(sd).sin().mul(0.3).add(2.4)).add(t.mul(1.1).add(s.mul(9)).add(sd).sin().mul(0.03)).mul(c.w.abs()).toVar(), ca: N = a.cos(), sa: N = a.sin().mul(sd), pv: N = left.select(pivot.xy, pivot.zw);
  const q: N = mix(q0.xyz, cell(head.x.add(head.w).add(c.x)).xyz, lift.mul(c.w.abs().greaterThan(0.01).select(float(1), float(0)))).toVar();
  const swing = (y: N, z: N) => vec2(y.mul(ca).add(z.mul(sa)), z.mul(ca).sub(y.mul(sa))), nr: N = swing(n0.y, n0.z), normal: N = vec3(n0.x, nr.x, nr.y);
  m.positionNode = Fn(() => {
    const r: N = swing(q.y.sub(pv.x), q.z.sub(pv.y)), p: N = vec3(q.x, r.x.add(pv.x), r.y.add(pv.y)).toVar();
    // weight goes slowly from one foot to the other: hips first, shoulders less, feet and seat stay
    const calm: N = sit.select(p.y.sub(0.55).max(0).mul(0.35), soft(0, 0.85, p.y).sub(soft(0.95, 1.5, p.y).mul(0.45))), sway: N = t.mul(0.55).add(s.mul(40)).sin().add(t.mul(0.23).add(s.mul(70)).sin()); p.z.addAssign(sway.mul(calm).mul(0.016)); p.x.addAssign(p.y.mul(t.mul(0.9).add(s.mul(30)).sin()).mul(calm).mul(0.012));
    const w: N = turnN(p.mul(iB.x), iA.w).add(iA.xyz).toVar(); w.y.addAssign(sit.select(float(0), t.mul(8.5).add(s.mul(17)).sin().abs().mul(0.36).mul(joy))); (positionPrevious as N).assign(w); return w;
  })();
  m.normalNode = transformNormalToView(varying(turnN(normal, iA.w)).normalize()) as N;
  // the marked garment of each person changes its hue from copy to copy; greys, whites and skin stay
  const px: N = (texture as N)(pic, varying(c.yz)), pick: N = floor(dice(253.9).mul(5)), h: N = varying(pick.lessThan(1).select(float(0), pick.lessThan(2).select(float(0.5), pick.lessThan(3).select(float(-0.55), pick.lessThan(4).select(float(2.7), float(3.7)))))), hc: N = h.cos(), hs: N = h.sin().mul(0.57735), third: N = px.rgb.dot(vec3(1 / 3, 1 / 3, 1 / 3)).mul(hc.oneMinus()), v: N = px.rgb, turned: N = v.mul(hc).add(vec3(v.z.sub(v.y), v.x.sub(v.z), v.y.sub(v.x)).mul(hs)).add(third).max(0.004), dull: N = mix(turned.dot(vec3(0.3, 0.6, 0.1)).mul(vec3(1, 1, 1)), turned, h.abs().greaterThan(0.1).select(float(0.72), float(1)));
  const look: N = mix(v, dull, px.a.sub(0.5).mul(2).clamp(0, 1)).toVar(); m.colorNode = vec4(look, 1); m.emissiveNode = (nightFill as N)(look, normalWorld, positionWorld).mul(0.6); return m; // after dark a little of the light the rider gets
}
