// Can the rider see it in time? Straight lines from the ride camera to things and their signs, over the waves the ride really has (sim/waves.ts plus the wake).
import { Sim } from '../src/sim/rider.ts';
import { FLOATS } from '../src/sim/solid.ts';
import type { Feature } from '../src/sim/world.ts';
import { MAPS, type MapId } from '../src/data/maps.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { ROUGH, signPlace, swellReach, type SignKind } from '../src/render/signplace.ts';

export const FAST = { ride: { edge: 10, pop: 10, spin: 10, stability: 10, glide: 10 }, boat: { engine: 10, ballast: 10, tower: 10, hull: 10 } };
export interface Seen { kind: string; body: boolean; sign: boolean; old: boolean; both: boolean }
/** Every ramp, rail and hazard of real courses, looked at once from `seconds` away at top speed, from a random lane and moment. */
export function look(map: MapId, weather: string, seconds: number, seeds: number, metres = 5000): Seen[] {
  const out: Seen[] = [], place = { y: 0, s: 0, a: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const s = new Sim({ map: MAPS[map], seed: seed * 101, ...FAST, cls: 'board', weather }), r = mulberry32(seed * 77 + 5), v = s.tun.vTop, c = (d: number) => s.path.centre(d); s.speed = v; const course: Feature[] = s.world.features.slice(); course.push(...s.world.ensure(metres));
    const water = (x: number, d: number) => s.waterAt(x - c(d), s.bd - 3.2 - d, d); // as Game.waterY
    let cx = 0, cy = 0, cd = 0; const clear = (x: number, y: number, d: number) => { for (let q = 1.5; q < d - cd - 1.6; q += 0.8) { const k = q / (d - cd); if (water(cx + (x - cx) * k, cd + q) > cy + (y - cy) * k) return false; } return true; };
    const amp = swellReach(MAPS[map].sea.swell, s.swellAmt);
    for (const f of course) {
      if ((f.kind !== 'solid' && f.kind !== 'ramp' && f.kind !== 'rail') || f.d < 400) continue;
      const kind: SignKind = f.kind === 'solid' ? 1 : f.kind === 'ramp' ? 2 : 3, first = f.kind === 'rail' ? f.d - f.len / 2 : f.d; s.t = 20 + r() * 600; const d = first - seconds * v, u = (r() * 2 - 1) * 9; s.bd = d + 21;
      // the ride camera (render/camera.ts) behind a rider standing on the water
      const x = c(d) + u, back = 6 + v * 0.05; cd = d - back; cx = x + c(cd) - c(d) - u * 0.06; cy = Math.max(water(x, d) + 2.05, water(cx, cd) + 0.75, water(cx, cd + 1.6) + 0.6);
      const fu = f.rate ? f.u - f.rate * (f.d + 20 - s.bd) : f.u, X = c(first) + fu, base = kind === 1 ? (FLOATS.has(f.skin) ? water(X, f.d) : 0) : s.liftOf(f, first), h = Math.min(f.h, 9.5), top = base + h, at = kind === 2 ? first + f.len / 2 : first;
      const body = clear(X, base + h * 0.5, at) || clear(X - f.r * 0.6, base + h * 0.5, at) || clear(X + f.r * 0.6, base + h * 0.5, at);
      // a sign counts when its upper two thirds are clear
      const os = 0.42 * (1 + (first - d) * 0.011), old = kind === 1 && first - d < 125 && clear(X, top + 0.55 + os * 0.6 - os * 0.17, first);
      let sign = old; if (MAPS[map].sea.swell > ROUGH) { signPlace(top, amp, first - d, kind, place); sign = place.a > 0.3 && clear(X, place.y - place.s * 0.17, first); }
      out.push({ kind: kind === 1 ? f.skin : f.kind, body, sign, old, both: body || sign });
    }
  }
  return out;
}
export const share = (a: Seen[], f: (s: Seen) => boolean) => (a.length ? a.filter(f).length / a.length : 1);
