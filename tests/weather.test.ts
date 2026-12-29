// The weather of a ride grows with the distance, in waves with short breathers, the same for everybody on a course.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { GUSTY, gust, weatherRise, weatherWave } from '../src/data/weather.ts'; import { DayNight, WEATHER, grow, type Weather } from '../src/render/daynight.ts'; import { intensity } from '../src/sim/world.ts'; import { MAPS, MAP_ORDER } from '../src/data/maps.ts'; import { ambience } from '../src/audio/loops.ts';
const mean = (f: (d: number) => number, a: number, b: number) => { let s = 0, n = 0; for (let d = a; d < b; d += 5) { s += f(d); n++; } return s / n; };
const at = (id: string, d: number, seed = 7): Weather => { const o = { ...WEATHER[id], tint: [1, 1, 1] as [number, number, number] }; grow(WEATHER[id], o, weatherWave(d), weatherRise(d), gust(d, seed), GUSTY[id] ?? { wind: 0.2, fog: 0 }); return o; };

test('the weather starts calm and gets stronger kilometre by kilometre', () => {
  assert.ok(weatherWave(0) < 0.05 && weatherRise(0) < 0.2); let last = -1; for (const [a, b] of [[0, 550], [550, 1100], [1100, 2200], [2200, 3300], [5000, 7000]]) { const m = mean(weatherWave, a, b); assert.ok(m > last + 0.03, `${a} m: ${m}`); last = m; } assert.ok(last > 0.8);
});
test('it moves on the curve of the hazards: its peaks and breathers stand at the same places, and breathers are short', () => {
  for (let d = 200; d < 12000; d += 3) assert.ok((intensity(d + 3) - intensity(d)) * (weatherWave(d + 3) - weatherWave(d)) >= 0);
  const hi = Math.max(...Array.from({ length: 553 }, (_, i) => weatherWave(6000 + i))), lo = Math.min(...Array.from({ length: 553 }, (_, i) => weatherWave(6000 + i))); assert.ok(hi > 0.97 && lo < 0.7, `${lo} to ${hi}`);
  let calm = 0; for (let i = 0; i < 553; i++) if (weatherWave(6000 + i) < (hi + lo) / 2) calm++; assert.ok(calm / 553 < 0.45, `breather ${calm} of 553 m`);
  let low = 0; for (let d = 0; d < 14000; d += 10) { const v = weatherRise(d); assert.ok(v > low - 0.13, `clouds open again at ${d}`); low = Math.max(low, v); }
});
test('nothing jumps: at 25 m/s no part of any weather changes by more than a few per cent in one picture', () => {
  for (const id of Object.keys(WEATHER)) { let a = at(id, 0); for (let d = 0.42; d < 9000; d += 0.42) { const b = at(id, d); for (const k of ['rain', 'snow', 'cover', 'gloom', 'sun', 'sat', 'wet'] as const) assert.ok(Math.abs(b[k] - a[k]) < 0.01, `${id} ${k} at ${d}`); for (const k of ['wind', 'fog', 'haze'] as const) assert.ok(Math.abs(Math.log(b[k] / a[k])) < 0.03, `${id} ${k} at ${d}`); a = b; } }
});
test('hazards stay as visible as in the tuned table: fog, haze, rain and snow never go beyond it, on any map', () => {
  for (const m of MAP_ORDER) for (const id of MAPS[m].weather) for (let d = 0; d < 15000; d += 17) { const w = at(id, d, d), f = WEATHER[id]; for (const k of ['fog', 'haze', 'rain', 'snow', 'gloom', 'cover'] as const) assert.ok(w[k] <= Math.max(f[k], k === 'cover' ? 0.3 : 0) + 1e-9, `${id} ${k}`); for (const k of ['rain', 'snow'] as const) if (f[k]) assert.ok(w[k] > 0.05, 'there from the first picture on, so nothing is built during the ride'); }
});
test('whiteout and storm come in gusts of fog and wind', () => {
  for (const id of ['whiteout', 'storm', 'squall']) { let turns = 0, up = false, last = at(id, 5000).fog, lo = 1e9, hi = 0, wl = 1e9, wh = 0; for (let d = 5005; d < 7000; d += 5) { const w = at(id, d), v = w.fog; if (v > last !== up) { up = v > last; turns++; } last = v; lo = Math.min(lo, v); hi = Math.max(hi, v); wl = Math.min(wl, w.wind); wh = Math.max(wh, w.wind); } assert.ok(turns > 14 && turns < 90, `${id}: ${turns}`); assert.ok(hi > lo * 1.9 && wh > wl * 1.7, `${id}: fog ${lo} to ${hi}, wind ${wl} to ${wh}`); }
  assert.notEqual(gust(3000, 1).toFixed(3), gust(3000, 2).toFixed(3));
});
test('two riders at the same place of a course see the same strength, whatever their clocks say', () => {
  const a = new DayNight(), b = new DayNight(); for (const [x, hour] of [[a, 9], [b, 21]] as const) { x.setMap(MAPS.glacier); x.setWeather('whiteout', true); x.setHour(hour, true); }
  for (let i = 0; i < 500; i++) { b.ride(i * 3, 42); b.update(1 / 60, 21); } a.ride(2400, 42); a.update(1 / 30, 9); b.ride(2400, 42); b.update(1 / 144, 21); for (const k of ['fog', 'snow', 'wind', 'cover', 'gloom', 'sun'] as const) assert.equal(a.w[k], b.w[k]);
});
test('rain and wind are heard as strong as they are seen', () => {
  for (const [m, w, k] of [['pine', 'rain', 'rain'], ['sunken', 'downpour', 'rainHeavy'], ['storm', 'storm', 'rainHeavy'], ['glacier', 'whiteout', 'arctic']]) assert.ok(ambience(m, 12, w, 0)[k] < ambience(m, 12, w, 0.5)[k] && ambience(m, 12, w, 0.5)[k] < ambience(m, 12, w, 1)[k]);
});
