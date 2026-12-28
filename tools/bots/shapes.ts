// Compares what the rider collides with (sim/world.ts) with the models that are drawn: node tools/bots/shapes.ts [-v]
// Solids: the outline of everything between the water and 1.8 m above it, seen from above. Ramps: height of the deck along and across. Rails: height and width of the top.
import { readFileSync, existsSync, writeFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { MAPS, MAP_ORDER } from '../../src/data/maps.ts'; import { SOLID_SHAPE } from '../../src/sim/world.ts';
export interface Model { name: string; P: Float64Array; I: Int32Array }
const cache = new Map<string, Map<string, Model>>();
/** Nearest version of every model in a pack, exactly as the game unpacks it. */
export function loadModels(file: string): Map<string, Model> {
  const had = cache.get(file); if (had) return had; const out = new Map<string, Model>(), raw = readFileSync(file), hl = raw.readUInt32LE(4), heads = JSON.parse(raw.toString('utf8', 8, 8 + hl)) as { name: string; tri: boolean; lod: { nv: number; ni: number; lo: number[]; s: number[] }[] }[], b = gunzipSync(raw.subarray(8 + hl)); let at = 0;
  for (const h of heads) h.lod.forEach((l, li) => { const n = l.nv, P = new Float64Array(n * 3); for (let k = 0; k < 3; k++) { let p = 0; for (let i = 0; i < n; i++) { const z = b[at + i] | (b[at + n + i] << 8); p = (p + ((z >> 1) ^ -(z & 1))) & 65535; P[i * 3 + k] = l.lo[k] + p * l.s[k]; } at += n * 2; }
    at += n * 2; if (!h.tri) at += n * 4; at += n * 8; const I = new Int32Array(l.ni); for (let i = 0, top = 0; i < l.ni; i++) { const q = b[at + i] | (b[at + l.ni + i] << 8) | (b[at + l.ni * 2 + i] << 16); I[i] = top - q; if (!q) top++; } at += l.ni * 3; if (!li) out.set(h.name, { name: h.name, P, I }); });
  cache.set(file, out); return out;
}
/** Points spread over the surface, no two neighbours further apart than `step`. */
export function points(m: Model, step = 0.08): number[] {
  const o: number[] = [], { P, I } = m; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, L = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]), Math.hypot(P[b] - P[c], P[b + 1] - P[c + 1], P[b + 2] - P[c + 2])), n = Math.max(1, Math.ceil(L / step));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; o.push(P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v); } } return o;
}
const PACK: Record<string, string> = { duck: 'pine', log: 'pine', buoy: 'pine', rock: 'pine', canoe: 'pine', jetski: 'neon', container: 'neon' }, dir = 'public/models/props/';
export const solidModel = (map: string, skin: string, v: number) => { const own = `${dir}${map}.bin`; return (existsSync(own) ? loadModels(own).get(`solid_${skin}_${v}`) : undefined) ?? (PACK[skin] ? loadModels(`${dir}${PACK[skin]}.bin`).get(`solid_${skin}_${v}`) : undefined); };
const q = (a: number[], p: number) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN;
if (process.argv[1]?.endsWith('shapes.ts')) {
  const loud = process.argv.includes('-v'), D = 36; let bad = 0; const say = (ok: boolean, s: string) => { if (!ok) bad++; if (!ok || loud) console.log((ok ? 'ok   ' : 'LOOK ') + s); };
  for (const map of MAP_ORDER) { const M = MAPS[map];
    for (const skin of [...new Set([...M.solids.map((x) => x[0]), ...M.movers])]) for (let v = 0; v < 3; v++) { const m = solidModel(map, skin, v), S = SOLID_SHAPE[skin]; if (!m) { say(skin === 'spout', `${map} ${skin} ${v}: no model`); continue; }
      const p = points(m), ext = new Array(D).fill(0); let top = -9, topMid = -9; const r = [0, 0]; for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]], R = Math.hypot(x, z); if (y > top) top = y; if (R < S.r * 0.6 && y > topMid) topMid = y; if (y < 0.05 || y > 1.8) continue; const a = Math.floor(((Math.atan2(z, x) / 6.28318 + 1) % 1) * D); ext[a] = Math.max(ext[a], R); r[0] = Math.max(r[0], Math.abs(x)); r[1] = Math.max(r[1], Math.abs(z)); }
      const most = Math.max(...ext), mid = q(ext, 0.5), least = Math.min(...ext); say(Math.abs(mid - S.r) < 0.35 && most < S.r + 0.5 && Math.abs(Math.min(top, 9) - S.h) < Math.max(0.3, S.h * 0.25), `${map} ${skin} ${v}: collider r ${S.r} h ${S.h}; model reach most ${most.toFixed(2)} middle ${mid.toFixed(2)} least ${least.toFixed(2)}, half size x ${r[0].toFixed(2)} z ${r[1].toFixed(2)}, top ${top.toFixed(2)} (middle ${topMid.toFixed(2)})`); }
    const pack = loadModels(`${dir}${map}.bin`);
    for (const [sz, len, w, h] of [['s', 6.5, 4.4, 1.6], ['b', 8.5, 4.4, 2.3], ['x', 9, 6, 2.6]] as const) for (let v = 0; v < 2; v++) { const m = pack.get(`ramp_${M.ramp}_${sz}${v}`); if (!m) { say(M.ramp === 'wave', `${map} ramp ${sz}${v}: no model (made in code)`); continue; }
      const p = points(m, 0.1), line = new Array(12).fill(-9), wide = [0, 0]; let front = 9, back = -9, high = -9; for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]], t = (len / 2 - z) / len; if (y > high) high = y; if (y > 0.05) { front = Math.min(front, -z); back = Math.max(back, -z); } if (Math.abs(x) < w * 0.35 && t >= 0 && t < 1) line[Math.floor(t * 12)] = Math.max(line[Math.floor(t * 12)], y); if (y > 0.1) { wide[0] = Math.min(wide[0], x); wide[1] = Math.max(wide[1], x); } }
      const off = line.map((y, i) => { const t = (i + 0.8) / 12; return y - h * (0.35 * t + 0.65 * t * t); }), worst = off.reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0); say(Math.abs(worst) < 0.18 && Math.abs(wide[1] - w / 2) < 0.3 && Math.abs(-wide[0] - w / 2) < 0.3 && Math.abs(back - len / 2) < 0.4 && Math.abs(-front - len / 2) < 0.7, `${map} ramp ${sz}${v}: deck off by at most ${worst.toFixed(2)} m [${off.map((x) => x.toFixed(2)).join(' ')}], sides ${wide.map((x) => x.toFixed(2)).join(' ')} (collider ${w / 2}), front ${front.toFixed(2)} back ${back.toFixed(2)} (collider ${len / 2}), highest ${high.toFixed(2)}`); }
    for (const r of map === 'neon' ? [M.rail, 'cable'] : [M.rail]) for (const k of ['m0', 'm1', 'm2', 'e0']) { const m = pack.get(`rail_${r}_${k}`); if (!m) { say(false, `${map} rail ${r} ${k}: no model`); continue; } const p = points(m, 0.08), col = new Map<number, number>(); let z0 = 9, z1 = -9, low = 9; for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]], c = Math.round(z * 4); if (Math.abs(x) < 0.2) col.set(c, Math.max(col.get(c) ?? -9, y)); z0 = Math.min(z0, z); z1 = Math.max(z1, z); low = Math.min(low, y); }
      const tops = [...col.values()]; let half = 0, hi = -9; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] > q(tops, 0.5) - 0.12) half = Math.max(half, Math.abs(p[i])); hi = Math.max(hi, p[i + 1]); } say(Math.abs(q(tops, 0.5)) < 0.08 && Math.abs(q(tops, 0.02)) < 0.25 && hi < 0.25, `${map} rail ${r} ${k}: top against the collider: middle ${q(tops, 0.5).toFixed(2)}, lowest ${q(tops, 0.02).toFixed(2)}, highest ${hi.toFixed(2)}; half width at the top ${half.toFixed(2)}, long ${z0.toFixed(2)}..${z1.toFixed(2)}, lowest point ${low.toFixed(2)}`); }
  }
  console.log(`${bad} to look at`);
}
// --write: fits a turned box with round corners to every solid at nine heights and writes src/data/solidshapes.ts, which the simulation collides with.
// Every slice covers what a body standing at that height would touch: from the slice's height to 1.5 m above it.
export const AT = [0, 0.3, 0.6, 0.9, 1.2, 1.6, 2.2, 3, 4], INSIDE = 0.08;
function fit(p: number[], y0: number, ang: number): number[] | null {
  const c = Math.cos(ang), s = Math.sin(ang), seen = new Set<number>(), X: number[] = [], Z: number[] = []; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] < y0 + 0.05 || p[i + 1] > y0 + 1.5) continue; const x = p[i] * c - p[i + 2] * s, z = p[i] * s + p[i + 2] * c, k = Math.floor(x / 0.08 + 500) * 1000 + Math.floor(z / 0.08 + 500); if (seen.has(k)) continue; seen.add(k); X.push(x); Z.push(z); }
  if (X.length < 6) return null; const x0 = q(X, 0.015), x1 = q(X, 0.985), z0 = q(Z, 0.015), z1 = q(Z, 0.985), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = Math.max(0.06, (x1 - x0) / 2 - INSIDE), hz = Math.max(0.06, (z1 - z0) / 2 - INSIDE); let cr = Math.min(hx, hz);
  for (; cr > 0.05; cr -= 0.05) { let out = 0; for (let i = 0; i < X.length; i++) { const a = Math.abs(X[i] - cx) - hx + cr, b = Math.abs(Z[i] - cz) - hz + cr, d = Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)) - cr; if (d > INSIDE + 0.06) out++; } if (out < X.length * 0.04) break; }
  return [cx, cz, hx, hz, Math.max(0.05, cr)];
}
if (process.argv[1]?.endsWith('shapes.ts') && process.argv.includes('--write')) {
  const out: string[] = []; for (const map of MAP_ORDER) { const M = MAPS[map]; for (const skin of [...new Set([...M.solids.map((x) => x[0]), ...M.movers])].sort()) for (let v = 0; v < 3; v++) { const m = solidModel(map, skin, v); if (!m) continue; const p = points(m, 0.06); let ang = 0, best = 1e9; for (let a = 0; a < 12; a++) { const f = fit(p, 0, (a * Math.PI) / 24); if (f) { const A = 4 * f[2] * f[3] - 0.858 * f[4] * f[4]; if (A < best * 0.96) { best = A; ang = (a * Math.PI) / 24; } } }
    let top = 0; for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]); const row = [ang, top]; for (const y of AT) { const f = fit(p, y, ang); if (!f) break; row.push(...f); } out.push(`  '${map}/${skin}/${v}': [${row.map((n) => +n.toFixed(2)).join(',')}],`); } }
  writeFileSync('src/data/solidshapes.ts', `// Written by node tools/bots/shapes.ts --write from the models in public/models/props. Do not edit by hand.\n// Turn, top, then for each height in AT: middle x and z, half size x and z, corner radius (metres, model axes after the turn).\nexport const AT = [${AT.join(', ')}];\nexport const SHAPES: Record<string, readonly number[]> = {\n${out.join('\n')}\n};\n`); console.log(out.length, 'shapes');
}
