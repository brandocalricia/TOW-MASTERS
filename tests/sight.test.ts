import { test } from 'node:test';
import assert from 'node:assert/strict';
import { look, share, signsAlong } from './sight.ts';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { signPlace, swellReach } from '../src/render/signplace.ts';

const pc = (x: number) => (100 * x).toFixed(1);
test('2.5 s ahead at top speed every ramp, rail and hazard, or its sign, stands clear of the waves for 97 of 100 positions, in every weather of every map', () => {
  for (const m of MAP_ORDER) for (const w of MAPS[m].weather) {
    const a = look(m, w, 2.5, m === 'storm' ? 4 : 1); assert.ok(a.length > 80, `${m}: only ${a.length} looked at`);
    if (m === 'storm') console.log(`storm, ${w}: ${a.length} positions, body ${pc(share(a, (s) => s.body))} %, with the old signs ${pc(share(a, (s) => s.body || s.old))} %, now ${pc(share(a, (s) => s.both))} %`);
    for (const k of new Set(a.map((s) => s.kind))) { const b = a.filter((s) => s.kind === k); if (b.length >= 30) assert.ok(share(b, (s) => s.both) >= 0.97, `${m} ${w} ${k}: ${pc(share(b, (s) => s.both))} % of ${b.length}`); }
    assert.ok(share(a, (s) => s.both) >= 0.97, `${m} ${w}: ${pc(share(a, (s) => s.both))} %`);
  }
});
test('and on the storm sea already 4 s ahead', () => { for (const w of MAPS.storm.weather) { const v = share(look('storm', w, 4, 3), (s) => s.both); assert.ok(v >= 0.97, `${w}: ${pc(v)} %`); } });
test('the pieces of the sea monster are clear 2.5 s ahead too, on the storm sea and in a squall', () => {
  for (const w of MAPS.storm.weather) { const a = look('storm', w, 2.5, 2, 0, 12); for (const k of new Set(a.map((s) => s.kind))) { const b = a.filter((s) => s.kind === k), v = share(b, (s) => s.both); console.log(`monster, ${w}, ${k}: ${b.length} positions, body ${pc(share(b, (s) => s.body))} %, with its sign ${pc(v)} %`); assert.ok(b.length >= 30 && v >= 0.97, `${w} ${k}: ${pc(v)} % of ${b.length}`); } }
});
test('the sign of the next thing lies on top: no farther sign is painted over a nearer one, and a friendly one steps back behind a hazard', () => {
  let looks = 0, met = 0, hid = 0;
  for (const seed of [101, 202, 303, 404]) signsAlong('storm', 'storm', seed, 4000, (l, cx, cy, cam) => {
    looks++; const seen = new Set<number>(); for (let i = 0; i < l.n; i++) { seen.add(l.order[i]); if (i) assert.ok(l.z[l.order[i]] >= l.z[l.order[i - 1]], 'far to near'); } assert.equal(seen.size, l.n); let bad = false;
    for (let i = 0; i < l.n; i++) for (let j = i + 1; j < l.n; j++) { const f = l.order[i], h = l.order[j], df = cam - l.z[f], dh = cam - l.z[h], near = Math.min(l.s[f] / df, l.s[h] / dh) * 0.5; if (Math.abs((l.x[f] - cx) / df - (l.x[h] - cx) / dh) > near || Math.abs((l.mid[f] - cy) / df - (l.mid[h] - cy) / dh) > near * 0.9) continue; if (l.kind[h] === 1 && l.kind[f] !== 1 && l.a[h] > 0.8) { met++; assert.ok(l.a[f] < 0.75, `a friendly sign of ${l.a[f].toFixed(2)} behind a hazard`); } if (l.kind[f] === 1 && l.kind[h] !== 1 && l.ahead[f] < 70) bad = true; }
    if (bad) hid++;
  });
  console.log(`${looks} looks, ${met} times a friendly sign behind a hazard's, ${hid} looks with a hazard within 70 m behind a friendly sign`); assert.ok(met > 50);
});
test('the check itself sees that bare hazards and the old low signs are not enough on the storm sea', () => { const a = look('storm', 'squall', 2.5, 2); assert.ok(share(a, (s) => s.body || s.old) < 0.9 && share(a, (s) => s.body) < 0.8); });
test('a sign comes down onto its thing smoothly, never jumps, and is solid where waves hide things', () => {
  const p = { y: 0, s: 0, a: 0 }, reach = swellReach(1.75, 1.25);
  for (const kind of [1, 2, 3] as const) for (const top of [-1.5, 0, 2, 9]) {
    let y = NaN; for (let d = 134; d > 5; d -= 0.2) { signPlace(top, reach, d, kind, p); if (y === y) assert.ok(Math.abs(p.y - y) < 0.06, `jump of ${p.y - y} at ${d}`); y = p.y; assert.ok(p.y - p.s / 2 > top); assert.ok(p.a >= 0 && p.a <= 1); if (d > 57 && d < 118) assert.ok(p.a >= 0.8); }
    assert.ok(signPlace(top, reach, 12, kind, p).y < top + 1.2);
  }
});
