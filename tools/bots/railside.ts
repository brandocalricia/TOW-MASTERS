// Does anybody get through a rail? Every rail kind on its map, 18 rides, from both sides, slow to fast, on the water and in low air, with the keys held toward the rail all the time.
// A pass counts when the rider changes sides without having been on top, also after a trip and also in the fall. node tools/bots/railside.ts [-v]
import { Sim, DT, noInput, railHalf } from '../../src/sim/rider.ts'; import { MAPS, MAP_ORDER, type MapId } from '../../src/data/maps.ts'; import { RIDES } from '../../src/data/gear.ts'; import type { Feature } from '../../src/sim/world.ts';
const stats = { edge: 9, pop: 6, spin: 6, stability: 6, glide: 5 }, boat = { engine: 6, ballast: 5, tower: 5, hull: 5 };
export interface Pass { n: number; through: number; inside: number; deepest: number; ex: string[] }
export function railSides(every = 1): Map<string, Pass> {
  const out = new Map<string, Pass>(); let k = 0;
  for (const map of MAP_ORDER) for (const skin of [MAPS[map].rail, ...(map === 'neon' ? ['cable'] : []), ...(map === 'pine' ? ['monster'] : [])]) for (const ride of RIDES) for (const speed of [9.5, 14.5, 23]) for (const side of [-1, 1]) for (const vu of [1, 3, 6, 9, 13]) for (const air of [-1, 0.2, 0.6]) for (const at of [-9, 0, 6]) {
    if (k++ % every) continue; const key = `${map} ${skin}`, o = out.get(key) ?? { n: 0, through: 0, inside: 0, deepest: 0, ex: [] }; out.set(key, o); o.n++;
    const s = new Sim({ map: MAPS[map as MapId], seed: 3, ride: stats, boat, cls: ride.cls, hazards: false }) as any, i = noInput(); s.world.ensure = () => []; s.world.features.length = 0; s.bd = 700; s.speed = speed; const h = 1.2, gap = 1.9 + vu * 0.15;
    const f = { id: 7, kind: 'rail', skin, d: 0, u: -side * 1.5, y: 0, len: 24, w: 0.9, h, r: 0, rate: 0, variant: 0, spot: '', done: false } as Feature; s.u = f.u + side * gap; s.place(); f.d = s.d + speed * (gap / vu) * 0.6 - at; if (s.d > f.d + 6) f.d = s.d - 4; s.world.features.push(f); s.y = s.prevSurf = s.surfaceAt(s.u, s.r, s.d);
    if (air >= 0) { s.mode = 'air'; s.airT = 0.4; s.y += air; s.vy = 1.5; } s.vu = -side * vu; let on = false, over = false, bad = false, front = true, knocked = false;
    for (let n = 0; n < 240 && s.d < f.d + 12.2; n++) {
      s.speed = speed; i.right = s.mode === 'water' && side < 0; i.left = s.mode === 'water' && side > 0; s.step(i); let why = ''; for (const e of s.events) { if (e.t === 'fall') why = e.why; if (e.t === 'bump') knocked = true; } s.events.length = 0; const top = h + s.liftOf(f, s.d), du = s.u - f.u; if (s.mode === 'rail') { on = true; break; } if (s.mode === 'fall') { if (why === 'solid' && Math.sign(s.fallV.x - Math.sin(s.heading(s.d)) * s.fallV.d) === -side && Math.abs(s.fallV.x) > 1.2) bad = true; break; }
      if (s.y - s.under() > top - 0.26 && Math.abs(du) < 1.2) over = true; const along = Math.abs(s.d - f.d) < f.len / 2; if (front && along) { front = false; if (du * side < 0 && !knocked) break; /* rode past in front of it, untouched */ } if (along && !over) { const deep = railHalf(skin, top - s.y) - Math.abs(du); if (deep > 0.05) { o.inside++; o.deepest = Math.max(o.deepest, deep); } if (du * side < 0) { bad = true; break; } }
    }
    if (bad && !on && !over) { o.through++; if (o.ex.length < 4) o.ex.push(`${ride.id} ${speed} m/s, sideways ${vu}, ${air < 0 ? 'water' : 'air ' + air}, at ${at}, ${s.mode}, t ${s.t.toFixed(2)}`); }
  }
  return out;
}
if (process.argv[1]?.endsWith('railside.ts')) { let bad = 0; for (const [k, o] of railSides()) { bad += o.through; console.log(`${k.padEnd(18)} ${o.n} tries, went through ${o.through}, steps with the body inside the drawn rail ${o.inside}${o.inside ? `, deepest ${o.deepest.toFixed(2)} m` : ''}${o.ex.length ? '\n     ' + o.ex.join('\n     ') : ''}`); } void DT; process.exitCode = bad ? 1 : 0; }
