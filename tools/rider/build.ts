// Turns the CC0 MakeHuman base mesh, shape targets, rig and assets into compact files for the game.
//   node tools/rider/build.ts [mesh|parts|skins|all]
// Sources (not in the repo): ~/.cache/towmasters-vet/makehuman (git) and ~/.cache/towmasters-vet/mh-sys (system_assets.zip unpacked).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { homedir } from 'node:os';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';

const MH = homedir() + '/.cache/towmasters-vet/makehuman/src/makehuman/data/', SYS = homedir() + '/.cache/towmasters-vet/mh-sys/', OUT = 'public/models/rider/', TEX = 'public/textures/rider/';
mkdirSync(OUT, { recursive: true }); mkdirSync(TEX, { recursive: true });
const what = process.argv[2] ?? 'all';

// ---------- container: JSON head + aligned typed arrays, gzipped
type Arr = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
function pack(file: string, meta: any, arrays: Record<string, Arr>) {
  let off = 0; const dir: Record<string, [string, number, number]> = {}, bufs: Buffer[] = [];
  for (const [k, a] of Object.entries(arrays)) { const pad = (4 - (off % 4)) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); off += pad; } dir[k] = [a.constructor.name, off, a.length]; bufs.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); off += a.byteLength; }
  let head = Buffer.from(JSON.stringify({ ...meta, dir })); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
  const len = Buffer.alloc(4); len.writeUInt32LE(head.length); const z = gzipSync(Buffer.concat([len, head, ...bufs]), { level: 9 });
  writeFileSync(OUT + file, z); console.log(file, (z.length / 1024).toFixed(0), 'KB');
}

// ---------- base mesh
interface Obj { v: number[][]; t: number[][]; f: { g: string; q: [number, number][] }[] }
function readObj(p: string): Obj {
  const o: Obj = { v: [], t: [], f: [] }; let g = '';
  for (const l of readFileSync(p, 'utf8').split('\n')) { const s = l.trim().split(/\s+/); if (s[0] === 'v') o.v.push(s.slice(1, 4).map(Number)); else if (s[0] === 'vt') o.t.push(s.slice(1, 3).map(Number)); else if (s[0] === 'g') g = s[1]; else if (s[0] === 'f') o.f.push({ g, q: s.slice(1).map((c) => { const a = c.split('/'); return [Number(a[0]) - 1, Number(a[1] || a[0]) - 1] as [number, number]; }) }); }
  return o;
}
const base = readObj(MH + '3dobjs/base.obj'), NV = base.v.length;
type Target = Map<number, [number, number, number]>;
const cache = new Map<string, Target>();
function target(p: string): Target {
  let t = cache.get(p); if (t) return t; t = new Map();
  for (const l of readFileSync(MH + 'targets/' + p + '.target', 'utf8').split('\n')) { if (!l || l[0] === '#') continue; const s = l.trim().split(/\s+/).map(Number); if (s.length === 4) t.set(s[0], [s[1], s[2], s[3]]); }
  cache.set(p, t); return t;
}
const sum = (parts: [string, number][]): Target => { const r: Target = new Map(); for (const [p, w] of parts) for (const [i, d] of target(p)) { const q = r.get(i) ?? [0, 0, 0]; r.set(i, [q[0] + d[0] * w, q[1] + d[1] * w, q[2] + d[2] * w]); } return r; };

const M = 'macrodetails/', AW = 'averagemuscle-averageweight';
const targets: Record<string, Target> = {};
for (const g of ['female', 'male']) {
  for (const m of ['min', 'average', 'max']) for (const w of ['min', 'average', 'max']) targets[`u_${g}_young_${m}_${w}`] = target(`${M}universal-${g}-young-${m}muscle-${w}weight`);
  for (const w of ['min', 'average', 'max']) targets[`u_${g}_old_average_${w}`] = target(`${M}universal-${g}-old-averagemuscle-${w}weight`);
  for (const a of ['young', 'old']) for (const r of ['african', 'asian', 'caucasian']) targets[`r_${r}_${g}_${a}`] = target(`${M}${r}-${g}-${a}`);
  for (const h of ['min', 'max']) targets[`h_${g}_${h}`] = target(`${M}height/${g}-young-${AW}-${h}height`);
  targets[`p_${g}`] = target(`${M}proportions/${g}-young-${AW}-idealproportions`);
}
targets.cup_min = target(`breast/female-young-${AW}-mincup-averagefirmness`); targets.cup_max = target(`breast/female-young-${AW}-maxcup-averagefirmness`);
type L = [string, number][];
const lr = (p: string, x: string): L => [[`${p}/l-${x}`, 1], [`${p}/r-${x}`, 1]];
const one = (...p: string[]): L => p.map((x) => [x, 1]);
const inc = (p: string): [L, L] => [one(p + '-decr'), one(p + '-incr')], incLR = (d: string, n: string): [L, L] => [lr(d, n + '-decr'), lr(d, n + '-incr')], two = (a: string, b: string): [L, L] => [one(a), one(b)], twoLR = (d: string, a: string, b: string): [L, L] => [lr(d, a), lr(d, b)];
const ms = (...n: string[]): [L, L] => [one(...n.map((x) => `measure/measure-${x}-decr`)), one(...n.map((x) => `measure/measure-${x}-incr`))];
/** slider id -> [low side, high side] */
const S: Record<string, [L, L]> = {
  shoulders: ms('shoulder-dist'), waist: ms('waist-circ'), hips: ms('hips-circ'), legs: ms('upperleg-height', 'lowerleg-height'), arms: ms('upperarm-circ', 'wrist-circ'), thighs: ms('thigh-circ', 'calf-circ'), neck: ms('neck-circ'),
  belly: [one('stomach/stomach-tone-incr'), [['stomach/stomach-pregnant-incr', 0.55], ['stomach/stomach-tone-decr', 0.7]]], pecs: [one('torso/torso-muscle-pectoral-decr'), one('torso/torso-muscle-pectoral-incr', 'torso/torso-vshape-incr')],
  headW: inc('head/head-scale-horiz'), headH: inc('head/head-scale-vert'), headD: inc('head/head-scale-depth'), headShape: two('head/head-square', 'head/head-oval'), headFat: inc('head/head-fat'), foreH: inc('forehead/forehead-scale-vert'), foreTilt: inc('forehead/forehead-nubian'),
  browH: two('eyebrows/eyebrows-trans-down', 'eyebrows/eyebrows-trans-up'), browA: two('eyebrows/eyebrows-angle-down', 'eyebrows/eyebrows-angle-up'), browD: two('eyebrows/eyebrows-trans-backward', 'eyebrows/eyebrows-trans-forward'),
  eyeS: incLR('eyes', 'eye-scale'), eyeX: twoLR('eyes', 'eye-trans-in', 'eye-trans-out'), eyeY: twoLR('eyes', 'eye-trans-down', 'eye-trans-up'), eyeOpen: incLR('eyes', 'eye-height2'), eyeOut: twoLR('eyes', 'eye-corner2-down', 'eye-corner2-up'), eyeIn: twoLR('eyes', 'eye-corner1-down', 'eye-corner1-up'), eyeFold: twoLR('eyes', 'eye-eyefold-down', 'eye-eyefold-up'), eyeEpi: twoLR('eyes', 'eye-epicanthus-out', 'eye-epicanthus-in'), eyeBag: incLR('eyes', 'eye-bag'),
  noseW: inc('nose/nose-scale-horiz'), noseL: inc('nose/nose-scale-vert'), noseD: inc('nose/nose-scale-depth'), noseBridge: inc('nose/nose-width1'), noseHump: inc('nose/nose-hump'), noseCurve: two('nose/nose-curve-concave', 'nose/nose-curve-convex'), noseTip: two('nose/nose-point-down', 'nose/nose-point-up'), noseTipW: inc('nose/nose-point-width'), noseFlare: inc('nose/nose-flaring'),
  cheekB: incLR('cheek', 'cheek-bones'), cheekV: incLR('cheek', 'cheek-volume'), cheekY: twoLR('cheek', 'cheek-trans-down', 'cheek-trans-up'),
  jawW: inc('chin/chin-bones'), jawH: inc('chin/chin-jaw-drop'), chinW: inc('chin/chin-width'), chinH: inc('chin/chin-height'), chinD: inc('chin/chin-prominent'), chinCleft: inc('chin/chin-cleft'), chin2: inc('neck/neck-double'),
  mouthW: inc('mouth/mouth-scale-horiz'), mouthY: two('mouth/mouth-trans-down', 'mouth/mouth-trans-up'), lipU: inc('mouth/mouth-upperlip-volume'), lipL: inc('mouth/mouth-lowerlip-volume'), lipCupid: inc('mouth/mouth-cupidsbow'), mouthA: two('mouth/mouth-angles-down', 'mouth/mouth-angles-up'), mouthD: two('mouth/mouth-trans-backward', 'mouth/mouth-trans-forward'), dimples: two('mouth/mouth-dimples-out', 'mouth/mouth-dimples-in'),
  earS: incLR('ears', 'ear-scale'), earOut: incLR('ears', 'ear-wing'), earLobe: incLR('ears', 'ear-lobe'), earPoint: twoLR('ears', 'ear-shape-round', 'ear-shape-pointed'),
};
for (const [k, [a, b]] of Object.entries(S)) { targets['-' + k] = sum(a); targets['+' + k] = sum(b); }
const X = 'expression/units/caucasian/', ex = (o: Record<string, number>) => sum(Object.entries(o).map(([k, w]) => [X + k, w]));
const both = (k: string, w: number) => ({ [k.replace('#', 'left')]: w, [k.replace('#', 'right')]: w });
targets.x_blink = ex(both('eye-#-closure', 1));
targets.x_effort = ex({ ...both('eyebrows-#-down', 0.9), ...both('eye-#-slit', 0.7), 'mouth-retraction': 0.7, 'mouth-parling': 0.7, 'nose-compression': 0.6, 'mouth-part-later': 0.4, ...both('nose-#-elevation', 0.4) });
targets.x_joy = ex({ 'mouth-corner-puller': 1, 'mouth-open': 0.32, 'mouth-elevation': 0.45, ...both('eye-#-slit', 0.35), ...both('eyebrows-#-up', 0.35), ...both('nose-#-dilatation', 0.3) });
targets.x_panic = ex({ ...both('eyebrows-#-inner-up', 1), ...both('eyebrows-#-up', 0.6), ...both('eye-#-opened-up', 1), 'mouth-open': 0.75, 'mouth-depression-retraction': 0.6 });
targets.x_relax = ex({ ...both('eye-#-closure', 0.07), 'mouth-corner-puller': 0.24 }); // the resting face: lids over the top of the iris, mouth corners not hanging
targets.x_smile = ex({ 'mouth-corner-puller': 0.6, ...both('eye-#-slit', 0.12) });

// ---------- rig: 163 bones down to what a rider needs
const rig = JSON.parse(readFileSync(MH + 'rigs/default.mhskel', 'utf8')), rawW = JSON.parse(readFileSync(MH + 'rigs/default_weights.mhw', 'utf8')).weights as Record<string, [number, number][]>;
const side = (s: string) => ['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((k) => `finger${f}-${k}`)), 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toe2-1'].map((b) => b + s);
const keep = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head', 'eye.L', 'eye.R', ...side('.L'), ...side('.R')];
const up = (b: string): string => { if (/^toe\d-/.test(b)) return 'toe2-1' + b.slice(-2); let c: string | null = b; while (c && !keep.includes(c)) c = rig.bones[c].parent; return c ?? 'root'; };
const bones = keep.map((n) => { const p = rig.bones[n].parent; return { n, p: p ? keep.indexOf(up(p)) : -1, h: rig.joints[rig.bones[n].head] as number[], t: rig.joints[rig.bones[n].tail] as number[] }; });
const acc: Map<number, number>[] = Array.from({ length: NV }, () => new Map());
for (const [b, l] of Object.entries(rawW)) { const k = keep.indexOf(up(b)); for (const [i, w] of l) acc[i].set(k, (acc[i].get(k) ?? 0) + w); }
{ // The rig's weights have small steps from point to point, which shows as torn-looking clothing edges once the arms come down: even them out, except in the hands and face.
  const nb: Set<number>[] = Array.from({ length: NV }, () => new Set()); for (const q of base.f) if (q.g === 'body') q.q.forEach((c, i) => { const d = q.q[(i + 1) % q.q.length][0]; nb[c[0]].add(d); nb[d].add(c[0]); });
  const fixed = acc.map((m, i) => !nb[i].size || base.v[i][1] > 6.3 || [...m.keys()].some((k) => /finger|wrist|eye/.test(keep[k])));
  for (let it = 0; it < 12; it++) { const old = acc.map((m) => new Map(m)); for (let i = 0; i < NV; i++) { if (fixed[i]) continue; const m = new Map<number, number>(); for (const [k, w] of old[i]) m.set(k, w * 0.4); for (const j of nb[i]) for (const [k, w] of old[j]) m.set(k, (m.get(k) ?? 0) + (w * 0.6) / nb[i].size); acc[i] = m; } }
}
const skinI = new Uint8Array(NV * 4), skinW = new Uint8Array(NV * 4);
acc.forEach((m, i) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((q, x) => q + x[1], 0) || 1; let left = 255; l.forEach(([b, w], k) => { const v = k === l.length - 1 ? left : Math.min(left, Math.round((w / s) * 255)); left -= v; skinI[i * 4 + k] = b; skinW[i * 4 + k] = v; }); if (!l.length) skinW[i * 4] = 255; });

// ---------- UV layout, same numbers in src/render/rider/atlas.ts
const px = (t: number[]) => [t[0] * 2048, (1 - t[1]) * 2048], A = 2048;
const HEAD = { x: 0, y: 0, w: 1400, h: 736 }, BODY = { x: 0, y: 738, w: 1024, h: 1310 };
const comp = (() => { const par = base.t.map((_, i) => i), f = (a: number): number => (par[a] === a ? a : (par[a] = f(par[a]))); for (const q of base.f) for (const c of q.q) par[f(c[1])] = f(q.q[0][1]); return f; })();
const minX = new Map<number, number>(), minY = new Map<number, number>();
for (const q of base.f) if (q.g === 'body') for (const c of q.q) { const r = comp(c[1]), p = px(base.t[c[1]]); minX.set(r, Math.min(minX.get(r) ?? 1e9, p[0])); minY.set(r, Math.min(minY.get(r) ?? 1e9, p[1])); }
function atlasUV(t: number): [number, number] {
  const p = px(base.t[t]), r = comp(t), x0 = Math.round(minX.get(r)!), y0 = Math.round(minY.get(r)!);
  if (x0 > 1300 && x0 < 1325) return [(HEAD.x + ((1743 - p[1]) / 1370) * (HEAD.w - 8) + 4) / A, (HEAD.y + ((p[0] - 1313) / 722) * (HEAD.h - 8) + 4) / A];
  if (y0 > 740 && y0 < 760) return [(1412 + (p[0] - 24) * 0.12) / A, (4 + (p[1] - 752) * 0.12) / A]; // eye sockets
  if (y0 > 1760 && x0 > 1540) return [(1460 + (p[0] - 1552) * 0.36) / A, (4 + (p[1] - 1769) * 0.36) / A]; // mouth
  return [(BODY.x + 2 + ((p[0] - 19) / 1544) * (BODY.w - 6)) / A, (BODY.y + 2 + ((p[1] - 54) / 1974) * (BODY.h - 6)) / A];
}
const tri = (q: [number, number][]): [number, number][][] => {
  if (q.length === 4) { const d = (a: number, b: number) => Math.hypot(...base.v[q[a][0]].map((x, k) => x - base.v[q[b][0]][k])); if (d(1, 3) < d(0, 2)) return [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]; }
  return q.slice(2).map((_, i) => [q[0], q[i + 1], q[i + 2]]);
};

/** How open each vertex is to the light, 0..255, from 160 rays up to 2.4 dm long. Finds nostrils, lips, eye sockets, ears, under the chin. */
function openness(v: number[][], tris: number[][], used: Set<number>, NV2: number): Uint8Array {
  type N3 = [number, number, number]; const sub = (a: number[], b: number[]): N3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a: number[], b: number[]): N3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const C = 0.25, grid = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (x + 100) * 65536 + (y + 100) * 256 + z + 100, nor = Array.from({ length: NV2 }, () => [0, 0, 0]);
  tris.forEach((t, i) => { const [a, b, c] = t.map((q) => v[q]), n = cr(sub(b, a), sub(c, a)); for (const q of t) for (let k = 0; k < 3; k++) nor[q][k] += n[k]; const lo = [0, 1, 2].map((k) => Math.floor(Math.min(a[k], b[k], c[k]) / C)), hi = [0, 1, 2].map((k) => Math.floor(Math.max(a[k], b[k], c[k]) / C)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z); let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(i); } });
  const out = new Uint8Array(NV2).fill(255), R = 160, MAX = 2.4, dirs = Array.from({ length: R }, (_, i) => { const u = (i + 0.5) / R, a = i * 2.39996, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]; });
  const seen = new Uint32Array(tris.length); let ray = 0;
  for (const i of used) {
    const n = nor[i], l = Math.hypot(...n) || 1, N = n.map((x) => x / l), T = cr(N, Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), tl = Math.hypot(...T), T1 = T.map((x) => x / tl), B = cr(N, T1), o = v[i].map((x, k) => x + N[k] * 0.012); let open = 0;
    for (const d of dirs) {
      const D = [0, 1, 2].map((k) => T1[k] * d[0] + B[k] * d[1] + N[k] * d[2]); let best = MAX; ray++;
      for (let s = 0; s < best; s += C * 0.5) { const l2 = grid.get(key(Math.floor((o[0] + D[0] * s) / C), Math.floor((o[1] + D[1] * s) / C), Math.floor((o[2] + D[2] * s) / C))); if (l2) for (const t of l2) { if (seen[t] === ray) continue; seen[t] = ray; const [a, b, c] = tris[t].map((q) => v[q]), e1 = sub(b, a), e2 = sub(c, a), p = cr(D, e2), det = dt(e1, p); if (Math.abs(det) < 1e-9) continue; const q = sub(o, a), u = dt(q, p) / det; if (u < 0 || u > 1) continue; const w = cr(q, e1), vv = dt(D, w) / det; if (vv < 0 || u + vv > 1) continue; const h = dt(e2, w) / det; if (h > 0.004 && h < best) best = h; } }
      open += best >= MAX ? 1 : Math.pow(best / MAX, 0.7);
    } out[i] = Math.round((open / R) * 255);
  } return out;
}
async function mesh() {
  await MeshoptSimplifier.ready;
  const map = new Map<string, number>(), vi: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const q of base.f) if (q.g === 'body') for (const t of tri(q.q)) for (const [v, vt] of t) { const k = v + '/' + vt; let i = map.get(k); if (i === undefined) { i = vi.length; map.set(k, i); vi.push(v); uv.push(...atlasUV(vt)); } idx.push(i); }
  const pos = new Float32Array(vi.flatMap((v) => base.v[v]));
  // Fewer triangles where nobody looks, full detail on the face. Uses existing vertices only, so every shape target still works.
  const body = sum([[`${M}universal-male-young-${AW}`, 0.5], [`${M}universal-female-young-${AW}`, 0.5]]), pose = pos.slice(); vi.forEach((v, i) => { const d = body.get(v); if (d) for (let k = 0; k < 3; k++) pose[i * 3 + k] += d[k]; });
  const lock = new Uint8Array(vi.length); vi.forEach((_, i) => { const y = pos[i * 3 + 1], z = pos[i * 3 + 2], x = Math.abs(pos[i * 3]); if (y > 6.25 && z > 0.55 && x < 0.72) lock[i] = 1; const q = vi[i], hand = [0, 1, 2, 3].reduce((a, k) => a + (/finger|wrist/.test(keep[skinI[q * 4 + k]]) ? skinW[q * 4 + k] : 0), 0); if (y > -7.1 && y < 6.2 && hand < 90) lock[i] = 1; }); // the trunk and limbs carry painted lines, so their triangles must match the paint
  const attr = new Float32Array(uv), lods: Record<string, Uint32Array> = {};
  for (const [name, n, err, lk] of [['idx0', 17500, 0.02, lock], ['idx1', 6500, 0.02, null]] as [string, number, number, Uint8Array | null][]) {
    const [r, e] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), pose, 3, attr, 2, [16, 16], lk, n * 3, err, ['LockBorder']); lods[name] = r; console.log(name, r.length / 3, 'tris of', idx.length / 3, 'error', e);
  }
  // Shape targets: 16-bit, 0.1 mm steps, index list delta-coded.
  const T: Record<string, [number, number]> = {}, ids: number[] = [], ds: number[] = [];
  for (const [k, t] of Object.entries(targets)) { const s = ids.length; let last = 0; const l = [...t].filter(([, d]) => Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) > 0.0015).sort((a, b) => a[0] - b[0]); for (const [i, d] of l) { ids.push(i - last); last = i; ds.push(Math.round(d[0] * 1000), Math.round(d[1] * 1000), Math.round(d[2] * 1000)); } T[k] = [s, l.length]; }
  const n = ids.length, dp = new Int16Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) dp[k * n + i] = ds[i * 3 + k];
  const grp = (g: string) => [...new Set(base.f.filter((q) => q.g === g).flatMap((q) => q.q.map((c) => c[0])))];
  const shell = (g: string) => new Uint16Array(base.f.filter((q) => q.g === g).flatMap((q) => tri(q.q).flat().map((c) => c[0])));
  pack('base.bin', { bones, targets: T, eyes: { l: grp('helper-l-eye'), r: grp('helper-r-eye') } }, {
    v: new Float32Array(base.v.flat()), skinI, skinW, rv: new Uint16Array(vi), uv: new Float32Array(uv), idxFull: new Uint32Array(idx), ...lods, ti: new Uint16Array(ids), td: dp, ao: openness(base.v, base.f.filter((q) => q.g === 'body').flatMap((q) => tri(q.q).map((t) => t.map((c) => c[0]))), new Set(vi), NV), tights: shell('helper-tights'), skirt: shell('helper-skirt'),
  });
}

// ---------- MakeHuman clothes, hair, teeth: vertices bound to three base vertices + offset
async function part(name: string, dir: string, file: string, max: number) {
  await MeshoptSimplifier.ready;
  const o = readObj(`${SYS}${dir}/${file}.obj`), clo = readFileSync(`${SYS}${dir}/${dir.split('/').pop()}.mhclo`, 'utf8').split('\n'), sc = [1, 1, 1], bind: number[][] = [], del: number[] = []; let mode = '';
  for (const l of clo) {
    const s = l.trim().split(/\s+/), ax = ['x_scale', 'y_scale', 'z_scale'].indexOf(s[0]); if (ax >= 0) { sc[ax] = Math.abs(base.v[+s[1]][ax] - base.v[+s[2]][ax]) / +s[3]; continue; }
    if (s[0] === 'verts') { mode = 'v'; continue; } if (s[0] === 'delete_verts') { mode = 'd'; continue; } if (!s[0] || s[0][0] === '#') continue;
    if (mode === 'v') { const n = s.map(Number); if (n.some(Number.isNaN)) continue; bind.push(n.length >= 9 ? n : [n[0], n[0], n[0], 1, 0, 0, 0, 0, 0]); }
    else if (mode === 'd') for (let i = 0; i < s.length; i++) { if (s[i + 1] === '-') { for (let k = +s[i]; k <= +s[i + 2]; k++) del.push(k); i += 2; } else if (!Number.isNaN(+s[i])) del.push(+s[i]); }
  }
  const map = new Map<string, number>(), vi: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const q of o.f) for (let i = 2; i < q.q.length; i++) for (const c of [q.q[0], q.q[i - 1], q.q[i]]) { const k = c.join('/'); let j = map.get(k); if (j === undefined) { j = vi.length; map.set(k, j); vi.push(c[0]); uv.push(o.t[c[1]]?.[0] ?? 0, 1 - (o.t[c[1]]?.[1] ?? 0)); } idx.push(j); }
  const pos = new Float32Array(vi.flatMap((v) => { const b = bind[v]; return [0, 1, 2].map((k) => b[3] * base.v[b[0]][k] + b[4] * base.v[b[1]][k] + b[5] * base.v[b[2]][k] + b[6 + k] * sc[k]); }));
  let tris = new Uint32Array(idx); if (tris.length / 3 > max) tris = new Uint32Array(MeshoptSimplifier.simplifyWithAttributes(tris, pos, 3, new Float32Array(uv), 2, [0.5, 0.5], null, max * 3, 0.03, [])[0]);
  const used = new Map<number, number>(), ni = new Uint16Array(tris.length); tris.forEach((v, i) => { let k = used.get(v); if (k === undefined) used.set(v, (k = used.size)); ni[i] = k; }); const Lv = [...used.keys()];
  pack(name + '.bin', { del, src: dir }, { b: new Uint16Array(Lv.flatMap((i) => bind[vi[i]].slice(0, 3))), w: new Float32Array(Lv.flatMap((i) => bind[vi[i]].slice(3, 6))), o: new Float32Array(Lv.flatMap((i) => [0, 1, 2].map((k) => bind[vi[i]][6 + k] * sc[k]))), uv: new Float32Array(Lv.flatMap((i) => [uv[i * 2], uv[i * 2 + 1]])), idx: ni });
  console.log('  ', name, tris.length / 3, 'tris', Lv.length, 'verts');
}
const HAIRS = ['afro01', 'bob01', 'bob02', 'braid01', 'long01', 'ponytail01', 'short01', 'short02', 'short03', 'short04'];
async function parts() {
  await part('teeth', 'teeth/teeth_base', 'teeth_base', 1100); await part('lashes', 'eyelashes/eyelashes02', 'eyelashes02', 999);
  await part('tux', 'clothes/male_elegantsuit01', 'male_elegantsuit01', 8000); await part('overalls', 'clothes/male_worksuit01', 'male_worksuit01', 7000); await part('sneakers', 'clothes/shoes05', 'shoes05', 2600); await part('shoes', 'clothes/shoes01', 'shoes01', 2400);
  if (process.argv.includes('stockhair')) for (const h of HAIRS) await part('mh_' + h, 'hair/' + h, h, 6000);
}

// ---------- textures
async function skins() {
  const src: [string, string][] = [['f0', 'young_caucasian_female2'], ['m0', 'young_asian_male'], ['f1', 'old_caucasian_female'], ['m1', 'old_caucasian_male'], ['fd', 'middleage_african_female'], ['md', 'young_african_male']];
  const png = (d: string) => `${SYS}skins/${d}/${readFileSync(`${SYS}skins/${d}/${d}.mhmat`, 'utf8').match(/diffuseTexture\s+(\S+)/)![1].split('/').pop()}`;
  for (const [n, d] of src) {
    const img = await sharp(png(d)).removeAlpha().png().toBuffer();
    const h = await sharp(img).extract({ left: 1313, top: 373, width: 722, height: 1370 }).png().toBuffer();
    await sharp(h).rotate(90).resize(HEAD.w - 8, HEAD.h - 8, { fit: 'fill' }).webp({ quality: 88 }).toFile(`${TEX}${n}_head.webp`);
    const b = await sharp(img).extract({ left: 19, top: 54, width: 1544, height: 1974 }).png().toBuffer();
    await sharp(b).resize(BODY.w - 6, BODY.h - 6, { fit: 'fill' }).webp({ quality: 80 }).toFile(`${TEX}${n}_body.webp`);
  }
  const cp = (f: string, n: string, s: number) => sharp(SYS + f).resize(s, s, { fit: 'fill' }).webp({ quality: 84, alphaQuality: 92 }).toFile(`${TEX}${n}.webp`);
  if (process.argv.includes('stockhair')) for (const h of HAIRS) await cp(`hair/${h}/${h === 'afro01' ? 'afro' : h}_diffuse.png`, 'mh_' + h, 1024);
  await cp('eyelashes/eyelashes02/eyelashes02.png', 'lashes', 256); await cp('teeth/teeth_base/teeth.png', 'teeth', 256); await cp('clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png', 'tux', 1024); await cp('clothes/male_worksuit01/male_worksuit01_diffuse.png', 'overalls', 1024); await cp('clothes/shoes05/shoes05_diffuse.png', 'sneakers', 512); await cp('clothes/shoes01/shoes01_diffuse.png', 'shoes', 512);
}
if (what === 'mesh' || what === 'all') await mesh();
if (what === 'parts' || what === 'all') await parts();
if (what === 'skins' || what === 'all') await skins();
