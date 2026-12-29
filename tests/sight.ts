// Can the rider see it in time? Straight lines from the ride camera to things and their signs, over the waves the ride really has (sim/waves.ts plus the wake).
import { Sim } from '../src/sim/rider.ts';
import { FLOATS } from '../src/sim/solid.ts';
import type { Feature } from '../src/sim/world.ts';
import { MAPS, type MapId } from '../src/data/maps.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { RISE, ROUGH, risen, riseSign, signPlace, swellReach, type SignKind } from '../src/render/signplace.ts';
import { SignList } from '../src/render/signlist.ts';

export const FAST = { ride: { edge: 10, pop: 10, spin: 10, stability: 10, glide: 10 }, boat: { engine: 10, ballast: 10, tower: 10, hull: 10 } };
export interface Seen { kind: string; body: boolean; sign: boolean; old: boolean; both: boolean }
/** How far a piece of the sea monster is up when the rider, at speed v, is `ahead` metres before it (as render/monster.ts moves it). */
const riseAt = (ahead: number, v: number) => { let k = 0; for (let d = 135; d > ahead; d -= v / 60) k += (risen(d) - k) * (1 - Math.exp(-RISE / 60)); return k; };
/** The pieces of `count` sea monsters, met one after the other. */
function monsters(s: Sim, count: number): Feature[] { const out: Feature[] = []; s.d = s.bd = 500; for (let i = 0, tries = 0; i < count && tries < 400; tries++) { s.summon(i * 31 + 7, 0, 0.5); const m = s.monster!; m.step(s); if (m.phase === 'waiting') { s.bd += 60; continue; } out.push(...m.parts); s.bd = m.to + 60; s.monster = null; i++; } return out; }
/** Every ramp, rail and hazard of real courses, looked at once from `seconds` away at top speed, from a random lane and moment. hunted: the pieces of that many sea monsters per seed instead. */
export function look(map: MapId, weather: string, seconds: number, seeds: number, metres = 5000, hunted = 0): Seen[] {
  const out: Seen[] = [], place = { y: 0, s: 0, a: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const s = new Sim({ map: MAPS[map], seed: seed * 101, ...FAST, cls: 'board', weather }), r = mulberry32(seed * 77 + 5), v = s.tun.vTop, c = (d: number) => s.path.centre(d); s.speed = v; const course: Feature[] = hunted ? monsters(s, hunted) : s.world.features.slice(); if (!hunted) course.push(...s.world.ensure(metres));
    const water = (x: number, d: number) => s.waterAt(x - c(d), s.bd - 3.2 - d, d); // as Game.waterY
    let cx = 0, cy = 0, cd = 0; const clear = (x: number, y: number, d: number) => { for (let q = 1.5; q < d - cd - 1.6; q += 0.8) { const k = q / (d - cd); if (water(cx + (x - cx) * k, cd + q) > cy + (y - cy) * k) return false; } return true; };
    const amp = swellReach(MAPS[map].sea.swell, s.swellAmt);
    for (const f of course) {
      if ((f.kind !== 'solid' && f.kind !== 'ramp' && f.kind !== 'rail') || f.d < 400) continue;
      const kind: SignKind = f.kind === 'solid' ? 1 : f.kind === 'ramp' ? 2 : 3, first = f.kind === 'rail' ? f.d - f.len / 2 : f.d; s.t = 20 + r() * 600; const d = first - seconds * v, u = (r() * 2 - 1) * 9; s.bd = d + 21;
      // the ride camera (render/camera.ts) behind a rider standing on the water
      const x = c(d) + u, back = 6 + v * 0.05; cd = d - back; cx = x + c(cd) - c(d) - u * 0.06; cy = Math.max(water(x, d) + 2.05, water(cx, cd) + 0.75, water(cx, cd + 1.6) + 0.6);
      const fu = f.rate ? f.u - f.rate * (f.d + 20 - s.bd) : f.u, X = c(first) + fu, base = kind === 1 && !hunted ? (FLOATS.has(f.skin) ? water(X, f.d) : 0) : s.liftOf(f, first), h = Math.min(f.h, 9.5), up = hunted ? riseAt(f.d - d, v) : 1, sunk = (kind === 1 ? 9 : 7) * (1 - up) * (up > 0.984 ? 0 : 1), top = base + h, at = kind === 2 ? first + f.len / 2 : first;
      const body = clear(X, base - sunk + h * 0.5, at) || clear(X - f.r * 0.6, base - sunk + h * 0.5, at) || clear(X + f.r * 0.6, base - sunk + h * 0.5, at);
      // a sign counts when its upper two thirds are clear
      const os = 0.42 * (1 + (first - d) * 0.011), old = kind === 1 && first - d < 125 && clear(X, top + 0.55 + os * 0.6 - os * 0.17, first);
      let sign = old; if (MAPS[map].sea.swell > ROUGH) { signPlace(top, amp, first - d, kind, place); sign = place.a * riseSign(up) > 0.3 && clear(X, place.y - place.s * 0.17, first); }
      out.push({ kind: kind === 1 ? f.skin : f.kind, body, sign, old, both: body || sign });
    }
  }
  return out;
}
/** Rides along a course and hands every picture's signs, arranged as they are drawn, to `see`. The list is filled in a shuffled order, as Props does after its first removals. */
export function signsAlong(map: MapId, weather: string, seed: number, metres: number, see: (l: SignList, cx: number, cy: number, cz: number) => void) {
  const s = new Sim({ map: MAPS[map], seed, ...FAST, cls: 'board', weather }), r = mulberry32(seed), l = new SignList(), course = [...s.world.features, ...s.world.ensure(metres + 200)].filter((f) => f.kind === 'solid' || f.kind === 'ramp' || f.kind === 'rail'), v = s.tun.vTop, back = 6 + v * 0.05;
  for (let i = course.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = course[i]; course[i] = course[j]; course[j] = t; }
  for (let d = 400; d < metres; d += 5) {
    s.t = d / v; s.bd = d + 21; l.begin(MAPS[map].sea.swell, s.swellAmt);
    for (const f of course) { const first = f.kind === 'rail' ? f.d - f.len / 2 : f.d, x = s.path.centre(first) + f.u - (f.rate ? f.rate * (f.d + 20 - s.bd) : 0), base = f.kind !== 'solid' ? s.liftOf(f, first) : FLOATS.has(f.skin) ? s.waterAt(x - s.path.centre(f.d), s.bd - 3.2 - f.d, f.d) : 0; if (first - d > 6 && first - d < 140) l.put(x, base + Math.min(f.h, 9.5), -first, f.kind === 'solid' ? 1 : f.kind === 'ramp' ? 2 : 3, first - d, { mx: 0, my: NaN }); }
    const cx = s.path.centre(d - back), cy = s.waterAt(0, 30, d - back) + 2.4; l.arrange(cx, cy, back - d); see(l, cx, cy, back - d);
  }
}
export const share = (a: Seen[], f: (s: Seen) => boolean) => (a.length ? a.filter(f).length / a.length : 1);
