// Looks at every trick on every ride: do the feet stand on it, does the grabbing hand touch it, does a bone go through it?
//   node tools/rider/audit.ts table [ride,ride|all] [trick,trick|all]
//   node tools/rider/audit.ts strip out.png "ride=couch&tricks=indy,nose&view=side&n=8&zoom=90" (side left front chase q q2 f top; + c = centred on the hips)      one row per trick (also do=carve,wobble,fall,getup from lab.ts)
import * as THREE from 'three/webgpu';
import { DemoBot, matches } from '../../src/game/demo.ts';
import { TRICK_BOOK } from '../../src/data/tricks.ts';
import { RIDES } from '../../src/data/gear.ts';
import { run, DO, type Frame, type RunOpt } from './lab.ts';
import { loadShape, type Shape } from './shape.ts';
import { Paint } from './paint3d.ts';

const v = new THREE.Vector3(), w = new THREE.Vector3(), o3 = new THREE.Vector3(), inv = new THREE.Matrix4(), q = new THREE.Quaternion(), M = new THREE.Matrix4();
const invS = { L: new THREE.Matrix4(), R: new THREE.Matrix4() }, vv = new THREE.Vector3(), rideNow = new THREE.Matrix4();
/** Distance from a point in ride space to the ride. Two skis are measured where each of them really is. */
const near = (S: Shape, p: THREE.Vector3) => { if (!S.halves) return S.dist(p); let d = 9; for (const k of ['L', 'R'] as const) { const x = S.halves[k].dist(vv.copy(p).applyMatrix4(rideNow).applyMatrix4(invS[k])); if (Math.abs(x) < Math.abs(d) || x < 0) d = x; } return d; };
const aim = (f: Frame, S: Shape | null) => { inv.copy(f.anim.rideM).invert(); rideNow.copy(f.anim.rideM); if (S?.halves) for (const k of ['L', 'R'] as const) invS[k].copy(f.anim.skiM[k]).invert(); };
export interface Marks { t: number; mode: string; foot: [number, number]; grab: number; bar: number; seat: number; through: string; free: boolean; grabT: number; ttl: number; airT: number }
/** The middle of the sole, in ride space (needs `inv`). */
const sole = (f: Frame, k: 'L' | 'R', out: THREE.Vector3, z = -0.075) => { const g = f.rig, L = g.leg[k]; return out.set(0, -g.rest[L.end].y, z).applyQuaternion(g.q[L.end]).add(g.pos[L.end]).applyMatrix4(inv); };
export const gripOf = (f: Frame, k: 'L' | 'R', out: THREE.Vector3) => out.copy(f.rig.hand[k].grip).applyQuaternion(f.rig.q[f.rig.arm[k].end]).add(f.rig.pos[f.rig.arm[k].end]);
const segDist = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => { o3.subVectors(b, a); const t = Math.max(0, Math.min(1, w.subVectors(p, a).dot(o3) / o3.lengthSq())); return w.copy(a).addScaledVector(o3, t).distanceTo(p); };
/** Distance from the grabbing hand to what it should hold: the ride, or on bare feet the foot and shin. */
export function touch(f: Frame, S: Shape | null, k: 'L' | 'R'): number {
  gripOf(f, k, v); if (S) return Math.max(0, Math.abs(near(S, v.applyMatrix4(inv))) - 0.015); const g = f.rig; let d = 9; for (const s of ['L', 'R'] as const) { const L = g.leg[s], t = new THREE.Vector3(0, -0.03, -0.17).applyQuaternion(g.q[L.end]).add(g.pos[L.end]); d = Math.min(d, segDist(v, g.pos[L.lo1], g.pos[L.end]) - 0.05, segDist(v, g.pos[L.end], t) - 0.045); } return Math.max(0, d);
}
export function mark(f: Frame, S: Shape | null): Marks {
  const g = f.rig, A = f.anim as any, P = f.anim.pose, r = f.st.r; aim(f, S); const free = (!S && (P.kL > 0.02 || P.kR > 0.02 || P.fl > 0.02 || P.fr > 0.02)) || P.rf > 0.4 || P.fl > 0.5 || P.fr > 0.5 || (P.sh > 0.05 && P.sf < 0.9) || (f.anim.ride.id === 'couch' && !!r.surface); /* legs kick up */
  const st = f.anim.ride.stance, foot = (['L', 'R'] as const).map((k) => { if (free) return 0; if (st === 'kneel') { v.copy(g.pos[g.leg[k].lo1]).applyMatrix4(inv); return Math.max(0, Math.abs(near(S!, v)) - 0.075); } if (!S) { sole(f, k, v); return Math.abs(v.y); } let d = 9; for (const z of [-0.075, 0.02, -0.15]) { d = Math.min(d, Math.abs(near(S, sole(f, k, v, z)))); } if (st === 'sit') d = Math.min(d, Math.abs(S.dist(v.set(0, 0.03 - f.rig.rest[f.rig.leg[k].end].y, 0.055).applyQuaternion(f.rig.q[f.rig.leg[k].end]).add(f.rig.pos[f.rig.leg[k].end]).applyMatrix4(inv)))); /* heels against the front */ return Math.max(0, d - 0.015); }) as [number, number]; if (!S && f.sim.surface) foot[0] = foot[1] = Math.min(foot[0], foot[1]); /* bare feet butter and press on one foot */
  let grab = 0; if (r.grab) grab = Math.min(touch(f, S, 'L') + (A.pullL > 0.5 ? 9 : 0), touch(f, S, 'R') + (A.pullR > 0.5 ? 9 : 0)); if (grab > 8) grab = 0.99; if (r.grab) grab += 1e-4;
  let bar = 0; for (const k of ['L', 'R'] as const) if ((k === 'L' ? A.pullL : A.pullR) > 0.99) bar = Math.max(bar, gripOf(f, k, v).distanceTo(f.anim.handle) - 0.085);
  v.copy(g.pos[g.leg.L.up1]).add(g.pos[g.leg.R.up1]).multiplyScalar(0.5); w.set(0, -0.11, 0.02).applyQuaternion(g.q[g.id.root]); v.add(w).applyMatrix4(inv); const seat = st === 'sit' && S ? Math.max(0, S.dist(v) - Math.max(0, P.up)) : st === 'kneel' ? 0 : 0;
  let through = ''; if (S) { const seg = (name: string, a: number, b: number, from: number, to: number) => { let c = 0; for (let i = 0; i <= 24; i++) { v.copy(g.pos[a]).lerp(g.pos[b], from + ((to - from) * i) / 24).applyMatrix4(inv); if (near(S, v) < 0.012) c++; } if (c) through += name + ' '; };
    for (const k of ['L', 'R'] as const) { const L = g.leg[k], R = g.arm[k]; seg('thigh', L.up1, L.lo1, 0.1, 0.92); seg('shin', L.lo1, L.end, 0.1, 0.85); seg('arm', R.up1, R.lo1, 0, 1); seg('forearm', R.lo1, R.end, 0, 0.85); } seg('trunk', g.id.root, g.spine[4], 0.25, 1); seg('head', g.spine[4], g.id.head, 0, 1); }
  return { t: f.t, mode: f.sim.mode, foot, grab, bar, seat, through, free, grabT: r.grabT, ttl: r.ttl, airT: r.airT };
}
/** Plays until the trick is landed. Gives the time window that shows it. */
export async function clip(o: RunOpt): Promise<{ from: number; to: number; seed: number } | null> {
  const t = TRICK_BOOK.find((x) => x.id === o.book)!; for (const seed of [5, 1, 2, 3]) { let start = 0, was = 'water', railAt = 0; for await (const f of run({ ...o, seed })) { if (f.t > 60) break; if (f.sim.mode === 'air' && was !== 'air' && !(t.match.railspin && was === 'rail')) start = f.t; if (f.sim.mode === 'rail' && was !== 'rail') railAt = f.t; was = f.sim.mode; for (const e of f.ev) if (matches(t, e)) { if (t.match.surface) return { from: f.t - (e as any).time - 0.4, to: f.t + 0.4, seed }; return { from: Math.max(0.2, (t.match.rail ? railAt : start) - 0.6), to: f.t + 0.8, seed }; } } } return null;
}
const cache = new Map<string, any>();
export async function* frames(o: RunOpt, c: { from: number; to: number; seed: number }) { for await (const f of run({ ...o, seed: c.seed })) { if (f.t < c.from) continue; if (f.t > c.to) return; yield f; } }
export interface Row { ride: string; trick: string; foot: number; grab: number; bar: number; seat: number; through: number; what: string; n: number }
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, p90 = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length * 0.9)] : 0; };
export async function audit(ride: string, trick: string, goofy = false): Promise<Row | null> {
  const o: RunOpt = { ride, book: trick, goofy, hz: 60 }, S = await loadShape(ride), c = await clip(o); if (!c) return null; const m: Marks[] = []; for await (const f of frames(o, c)) m.push(mark(f, S)); const names: Record<string, number> = {}; for (const x of m) for (const s of new Set(x.through.trim().split(' '))) if (s) names[s] = (names[s] ?? 0) + 1;
  return { ride, trick, foot: p90(m.filter((x) => !x.free).map((x) => Math.max(...x.foot))), grab: med(m.filter((x) => x.grab && x.grabT > 0.3 && x.ttl > 0.35).map((x) => x.grab)), bar: p90(m.map((x) => x.bar)), seat: med(m.filter((x) => !x.free).map((x) => Math.abs(x.seat))), through: m.filter((x) => x.through).length, what: Object.entries(names).map(([k, n]) => `${k}:${n}`).join(' '), n: m.length };
}
export const LIMIT = { foot: 0.04, grab: 0.05, bar: 0.1, seat: 0.09, through: 3 };
export const faults = (r: Row) => (r.foot > LIMIT.foot ? 1 : 0) + (r.grab > LIMIT.grab ? 1 : 0) + (r.bar > LIMIT.bar ? 1 : 0) + (r.seat > LIMIT.seat ? 1 : 0) + (r.through > LIMIT.through ? 1 : 0);

const SKIN = [235, 178, 130], SKIN2 = [255, 214, 170], LEG = [58, 100, 180], LEG2 = [120, 170, 240], TOP = [205, 62, 46], SHOE = [40, 40, 44];
export function drawFrame(p: Paint, f: Frame, S: Shape | null, view: string, zoom: number) {
  const g = f.rig, GQ = f.grp.quaternion, GP = f.grp.position, W = (x: THREE.Vector3) => x.clone().applyQuaternion(GQ).add(GP), P = (i: number) => W(g.pos[i]), C = new THREE.Vector3(f.sim.x, Math.max(f.sim.y, f.sim.waterY) + 0.8, -f.sim.d); if (f.falling) C.set(GP.x, Math.max(f.sim.waterY + 0.35, GP.y), GP.z); if (view.endsWith('c')) { C.copy(P(g.id.root)); view = view.slice(0, -1); }
  p.start(C, f.st.r.heading + (view === 'side' ? -Math.PI / 2 : view === 'left' ? Math.PI / 2 : view === 'front' ? Math.PI : view === 'q' ? -0.8 : view === 'q2' ? 0.8 : view === 'f' ? Math.PI - 0.8 : 0), view === 'top' ? 1.2 : 0.22, zoom, f.sim.waterY);
  for (const k of ['L', 'R'] as const) { const A = g.arm[k], L = g.leg[k], c1 = k === 'L' ? SKIN : SKIN2, c2 = k === 'L' ? LEG : LEG2; p.limb(P(A.up1), P(A.lo1), 0.048, 0.04, c1); p.limb(P(A.lo1), P(A.end), 0.04, 0.03, c1); p.limb(P(A.end), P(g.hand[k].fingers[2][0]), 0.035, 0.038, c1); p.ball(W(gripOf(f, k, new THREE.Vector3())), 0.036, c1); p.limb(P(L.up1), P(L.lo1), 0.085, 0.06, c2); p.limb(P(L.lo1), P(L.end), 0.058, 0.04, c2); const foot = (z: number) => W(new THREE.Vector3(0, 0.03 - g.rest[L.end].y, z).applyQuaternion(g.q[L.end]).add(g.pos[L.end])); p.limb(foot(0.04), foot(-0.16), 0.034, 0.03, SHOE); }
  const R = P(g.id.root), s2 = P(g.spine[2]), s4 = P(g.spine[4]), hd = P(g.id.head); p.limb(P(g.leg.L.up1), P(g.leg.R.up1), 0.095, 0.095, [40, 58, 130]); p.limb(R, s2, 0.11, 0.115, [150, 50, 60]); p.limb(s2, s4, 0.115, 0.12, TOP); p.limb(P(g.arm.L.up1), P(g.arm.R.up1), 0.062, 0.062, TOP); p.limb(P(g.id.neck01), hd, 0.05, 0.05, SKIN2); const hq = (x: number, y: number, z: number) => W(new THREE.Vector3(x, y, z).applyQuaternion(g.q[g.id.head]).add(g.pos[g.id.head])); p.ball(hq(0, 0.08, 0), 0.098, SKIN2); p.ball(hq(0, 0.11, 0.025), 0.1, [90, 60, 36]); p.ball(hq(0, 0.06, -0.105), 0.02, [230, 40, 40]);
  if (!f.falling) { M.compose(GP, GQ, new THREE.Vector3(1, 1, 1)); if (S?.halves) for (const k of ['L', 'R'] as const) p.mesh(S.halves[k].tris, new THREE.Matrix4().multiplyMatrices(M, f.anim.skiM[k]), k === 'L' ? [150, 92, 196] : [190, 130, 220]); else if (S) p.mesh(S.tris, M.multiply(f.anim.rideM), [150, 92, 196]); const h = W(f.anim.handle), rail = new THREE.Vector3(0.15, 0, 0).applyQuaternion(q.copy(GQ).multiply(f.anim.handleQ)); p.limb(h.clone().sub(rail), h.clone().add(rail), 0.016, 0.016, [255, 226, 40]); p.limb(h, h.clone().lerp(f.st.boatTow, 0.12), 0.007, 0.007, [255, 240, 120]); }
}
const FONT_H = 14;
export async function strip(out: string, p: URLSearchParams) {
  const sharp = (await import('sharp')).default, ride = p.get('ride') ?? 'proboard', views = (p.get('view') ?? 'side').split(','), n = Number(p.get('n') ?? 8), zoom = Number(p.get('zoom') ?? 88), W = Number(p.get('w') ?? 190), H = Number(p.get('h') ?? 200), rides = ride.split(','), items = (p.get('do') ? p.get('do')!.split(',').map((x) => 'do:' + x) : (p.get('tricks') ?? 'indy').split(',')), rows = rides.length * items.length * views.length, lab: string[] = [], img = Buffer.alloc(W * n * rows * H * 3), P = new Paint(W, H); let row = 0;
  for (const rd of rides) { const S = await loadShape(rd); for (const it of items) { const doIt = it.startsWith('do:') ? it.slice(3) : '', o: RunOpt = { ride: rd, goofy: p.get('goofy') === '1' ? true : undefined, gear: 'mid', boat: p.get('boat') ?? undefined, ...(doIt ? { do: doIt.replace('fall', 'ride').replace('getup', 'ride').replace('cheer', 'ride'), fallAt: /fall|getup/.test(doIt) ? 1 : undefined } : { book: it }) }; const c = doIt ? { from: Number(p.get('from') ?? (doIt === 'getup' ? 2.7 : 0.9)), to: Number(p.get('to') ?? (doIt === 'getup' ? 4.9 : 4)), seed: 5 } : await clip(o); if (!c) { lab.push(`<text x="4" y="${row * H + 14}" font-size="13" fill="red">${rd} ${it}: never landed</text>`); row += views.length; continue; }
    let k = 0; const a = c.from + Number(p.get('trim') ?? 0) * (c.to - c.from), b = c.to - 0.05 - Number(p.get('trim') ?? 0) * (c.to - c.from); for await (const f of frames(o, c)) { if (doIt === 'cheer' && f.t < c.from + 0.02) f.anim.celebrate(3); if (f.t < a + ((b - a) * k) / (n - 1) - 0.009 || k >= n) continue; views.forEach((vw, vi) => { drawFrame(P, f, S, vw, zoom); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, d = (((row + vi) * H + y) * W * n + k * W + x) * 3; const edge = x === W - 1 || y === H - 1; for (let ch = 0; ch < 3; ch++) img[d + ch] = edge ? 60 : P.px[s + ch]; } }); const m = f.falling ? null : mark(f, S); lab.push(`<text x="${k * W + 3}" y="${row * H + 12}" font-size="11" font-family="Menlo,monospace">${k ? '' : rd + ' ' + it + ' '}${f.sim.mode === 'air' ? 'a' + f.sim.airT.toFixed(2) : f.sim.mode}${m?.grab ? ' g' + (m.grab * 100).toFixed(0) : ''}${m && Math.max(...m.foot) > 0.03 ? ' f' + (Math.max(...m.foot) * 100).toFixed(0) : ''}</text>${m?.through ? `<text x="${k * W + 3}" y="${row * H + 24}" font-size="10" font-family="Menlo,monospace" fill="#b00">${m.through}</text>` : ''}`); k++; }
    row += views.length; } }
  void FONT_H; await sharp(img, { raw: { width: W * n, height: rows * H, channels: 3 } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * n}" height="${rows * H}">${lab.join('')}</svg>`) }]).jpeg({ quality: 88 }).toFile(out);
}
void cache; void DO; void DemoBot;
if (process.argv[1]?.endsWith('audit.ts')) {
  const [, , cmd, a, b] = process.argv; if (cmd === 'strip') await strip(a, new URLSearchParams(b));
  else { const rides = !a || a === 'all' ? RIDES.map((r) => r.id as string) : a.split(','), tricks = !b || b === 'all' ? TRICK_BOOK.map((t) => t.id) : b.split(','); for (const r of rides) for (const t of tricks) { const x = await audit(r, t); console.log(x ? JSON.stringify(x) : JSON.stringify({ ride: r, trick: t, none: 1 })); } }
}
