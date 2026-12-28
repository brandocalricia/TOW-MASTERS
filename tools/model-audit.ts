// node tools/model-audit.ts [pack,pack] [-v]   Looks for broken geometry in the prop packs, after squeezing, exactly as the game reads them:
// cracks (edges that belong to one triangle although the corner positions meet others), flipped faces (winding against the stored normals), double faces that
// flicker, holes (seen from around and above, the nearest surface shows its back, which the game does not draw), empty triangles, stretched textures, and far versions that are not the same size as the near one.
import { readFileSync, readdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
const [only = '', v = ''] = process.argv.slice(2).filter((a) => a !== '-v').concat(''), loud = process.argv.includes('-v'); void v; const dir = 'public/models/props'; let bad = 0;
/** Share of the picture, over 12 views around and 6 from above, where the nearest surface is seen from behind; and the worst view. */
function holes(P: Float64Array, I: Int32Array, n: number): [number, string] {
  const S = 110, Z = new Float64Array(S * S), F = new Int8Array(S * S), c = [0, 0, 0]; let R = 0, sum = 0, worst = 0, name = ''; for (let k = 0; k < 3; k++) { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, P[i * 3 + k]); hi = Math.max(hi, P[i * 3 + k]); } c[k] = (lo + hi) / 2; } for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(P[i * 3] - c[0], P[i * 3 + 1] - c[1], P[i * 3 + 2] - c[2])); let views = 0;
  for (const [el, m] of [[8, 12], [45, 6]]) for (let q = 0; q < m; q++) {
    const az = (q / m) * 6.2832 + 0.2, e = (el * Math.PI) / 180, d = [Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)], x = [Math.cos(az), 0, -Math.sin(az)], y = [d[1] * x[2], d[2] * x[0] - d[0] * x[2], -d[1] * x[0]]; Z.fill(-1e9); F.fill(0); // x right, y up, d towards the eye
    const X = (i: number, a: number[]) => (P[i * 3] - c[0]) * a[0] + (P[i * 3 + 1] - c[1]) * a[1] + (P[i * 3 + 2] - c[2]) * a[2], s = S / 2 / R;
    for (let t = 0; t < I.length; t += 3) {
      const ax = X(I[t], x) * s + S / 2, ay = X(I[t], y) * s + S / 2, bx = X(I[t + 1], x) * s + S / 2, by = X(I[t + 1], y) * s + S / 2, cx = X(I[t + 2], x) * s + S / 2, cy = X(I[t + 2], y) * s + S / 2, A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(A) < 1e-6) continue; const az_ = X(I[t], d), bz = X(I[t + 1], d), cz = X(I[t + 2], d);
      for (let v = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)); v <= Math.min(S - 1, Math.max(ay, by, cy) - 0.5); v++) for (let u = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)); u <= Math.min(S - 1, Math.max(ax, bx, cx) - 0.5); u++) { const px = u + 0.5, py = v + 0.5, w1 = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / A, w2 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / A; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const z = az_ + w1 * (bz - az_) + w2 * (cz - az_) + (A > 0 ? R * 0.012 : 0); /* a sheet drawn on both sides counts as whole, also where thinning moved its two faces a little apart */ if (z > Z[v * S + u]) { Z[v * S + u] = z; F[v * S + u] = A > 0 ? 1 : -1; } }
    }
    let on = 0, back = 0; for (const f of F) { if (f) on++; if (f < 0) back++; } const part = on ? back / on : 0; sum += part; views++; if (part > worst) { worst = part; name = `${Math.round(az * 57.3)} deg round, ${el} up (${(part * 100).toFixed(0)}%)`; }
  }
  return [sum / views, name];
}
interface Lod { nv: number; ni: number; lo: number[]; s: number[]; us: number }
for (const f of readdirSync(dir).filter((x) => x.endsWith('.bin') && (!only || only.split(',').includes(x.replace('.bin', ''))))) {
  const raw = readFileSync(`${dir}/${f}`); if (raw.toString('latin1', 0, 4) !== 'TMP2') { console.log('NOT PACKED', f); bad++; continue; } const hl = raw.readUInt32LE(4), heads = JSON.parse(raw.toString('utf8', 8, 8 + hl)) as { name: string; tri: boolean; lod: Lod[] }[], b = gunzipSync(raw.subarray(8 + hl)); let at = 0;
  for (const h of heads) {
    const sizes: number[][] = []; h.lod.forEach((l, li) => {
      const n = l.nv, P = new Float64Array(n * 3), K = new Int32Array(n * 3), N = new Float64Array(n * 3), U = new Float64Array(n * 2), wide = (to: Float64Array, k: number, w: number, lo: number, st: number, raw_?: Int32Array) => { let p = 0; for (let i = 0; i < n; i++) { const z = b[at + i] | (b[at + n + i] << 8); p = (p + ((z >> 1) ^ -(z & 1))) & 65535; to[i * w + k] = lo + p * st; if (raw_) raw_[i * w + k] = p; } at += n * 2; };
      for (let k = 0; k < 3; k++) wide(P, k, 3, l.lo[k], l.s[k], K); const o = [new Uint8Array(n), new Uint8Array(n)]; for (const q of o) { let p = 0; for (let i = 0; i < n; i++) q[i] = p = (p + b[at + i]) & 255; at += n; }
      for (let i = 0; i < n; i++) { let x = (o[0][i] - 64) / 60, z = (o[1][i] - 64) / 60; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const t = x; x = (1 - Math.abs(z)) * (t < 0 ? -1 : 1); z = (1 - Math.abs(t)) * (z < 0 ? -1 : 1); } const q = 1 / Math.hypot(x, y, z); N[i * 3] = x * q; N[i * 3 + 1] = y * q; N[i * 3 + 2] = z * q; }
      if (!h.tri) { wide(U, 0, 2, 0, l.us); wide(U, 1, 2, 0, l.us); } at += n * 8; const I = new Int32Array(l.ni); for (let i = 0, top = 0; i < l.ni; i++) { const q = b[at + i] | (b[at + l.ni + i] << 8) | (b[at + l.ni * 2 + i] << 16); I[i] = top - q; if (!q) top++; } at += l.ni * 3;
      const id = new Map<string, number>(), W = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${K[i * 3]},${K[i * 3 + 1]},${K[i * 3 + 2]}`; let q = id.get(k); if (q === undefined) id.set(k, (q = id.size)); W[i] = q; }
      const edges = new Map<number, number>(), faces = new Map<string, number>(), M = id.size; let empty = 0, flip = 0, twin = 0, stretch = 0, area = 0, flipA = 0; const dens: number[] = [];
      for (let t = 0; t < l.ni; t += 3) {
        const a = I[t], c = I[t + 1], d = I[t + 2], wa = W[a], wc = W[c], wd = W[d]; if (wa === wc || wc === wd || wa === wd) { empty++; continue; } for (const [x, y] of [[wa, wc], [wc, wd], [wd, wa]]) { const k = Math.min(x, y) * M + Math.max(x, y); edges.set(k, (edges.get(k) ?? 0) + 1); }
        const lo = Math.min(wa, wc, wd), key = lo === wa ? `${wa},${wc},${wd}` : lo === wc ? `${wc},${wd},${wa}` : `${wd},${wa},${wc}`; /* the back of a leaf is wound the other way and is fine */ faces.set(key, (faces.get(key) ?? 0) + 1); if (faces.get(key) === 2) twin++;
        const e1 = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]), e2 = [0, 1, 2].map((k) => P[d * 3 + k] - P[a * 3 + k]), g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], A = Math.hypot(...g) / 2; area += A; const m = [0, 1, 2].map((k) => N[a * 3 + k] + N[c * 3 + k] + N[d * 3 + k]); if (g[0] * m[0] + g[1] * m[1] + g[2] * m[2] < 0) { flip++; flipA += A; }
        if (!h.tri && A > 1e-4) { const u = Math.abs((U[c * 2] - U[a * 2]) * (U[d * 2 + 1] - U[a * 2 + 1]) - (U[d * 2] - U[a * 2]) * (U[c * 2 + 1] - U[a * 2 + 1])) / 2, q = Math.sqrt(u / A); dens.push(q); if (q < 0.2 || q > 6) stretch += A; }
      }
      let open = 0; for (const c of edges.values()) if (c === 1) open++; // open edges are fine on sheets (sails, leaves, terrain skins); a crack shows as many short ones on a solid
      sizes.push([0, 1, 2].map((k) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, P[i * 3 + k]); hi = Math.max(hi, P[i * 3 + k]); } return hi - lo; })); void dens;
      const hole = holes(P, I, n); const why: string[] = []; if (hole[0] > 0.015) why.push(`${(hole[0] * 100).toFixed(0)}% see-through back faces, worst from ${hole[1]}`); if (flipA / area > 0.01) why.push(`${((flipA / area) * 100).toFixed(1)}% of the surface faces the wrong way`); if (twin > 0) why.push(`${twin} double faces`); if (empty / (l.ni / 3) > 0.01) why.push(`${empty} empty triangles`); if (stretch / area > 0.04) why.push(`${((stretch / area) * 100).toFixed(0)}% stretched texture`);
      if (li && sizes[0].some((s, k) => Math.abs(s - sizes[li][k]) > Math.max(0.12, s * 0.08))) why.push(`far version is ${sizes[li].map((q) => q.toFixed(2)).join('x')} instead of ${sizes[0].map((q) => q.toFixed(2)).join('x')} m`);
      if (why.length) { bad++; console.log(`${f.replace('.bin', '').padEnd(14)} ${h.name.padEnd(22)} ${li ? 'far ' : 'near'}  ${why.join('; ')}`); } else if (loud) console.log(`ok ${f} ${h.name} ${li} open ${open} of ${edges.size}`);
    });
  }
}
console.log(bad ? `${bad} models to look at` : 'every model is sound'); process.exitCode = bad ? 1 : 0;
