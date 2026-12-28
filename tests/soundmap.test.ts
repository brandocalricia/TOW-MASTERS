// Fails when something in the game has no entry in the sound map, or the map asks for a sample that is not shipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as SM from '../src/audio/soundmap.ts';
import { MAPS } from '../src/data/maps.ts';
import { BOATS, RIDES as RIDE_LIST, ride } from '../src/data/gear.ts';
import { RARE_EVENTS } from '../src/data/events.ts';
import { ENGINES } from '../src/audio/synth.ts';

const read = (p: string) => readFileSync(p, 'utf8'), maps = Object.values(MAPS), S = JSON.parse(read('public/sfx/sfx.json')) as { shots: Record<string, [number, number, number]>; loops: Record<string, number> };
/** The members of a string union written in a source file. */
const union = (file: string, name: string) => { const m = read(file).match(new RegExp(`type ${name} =([^;]*);`)); assert.ok(m, `${name} not found in ${file}`); const o = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]); assert.ok(o.length > 1, name); return o; };
const covers = (what: string, need: Iterable<string>, table: object) => { for (const n of need) assert.ok(n in table, `${what} "${n}" is missing from src/audio/soundmap.ts`); };

test('every event of the simulation is in the map', () => { const b = read('src/sim/rider.ts').match(/export type SimEvent =([\s\S]*?);\n/)![1], t = new Set([...b.matchAll(/\bt: '(\w+)'/g)].map((x) => x[1])); assert.ok(t.size >= 20); covers('event', t, SM.EVENTS); });
test('every grade, fall, ride, boat and power-up is in the map', () => {
  covers('grade', union('src/sim/rider.ts', 'Grade'), SM.GRADES); covers('fall', union('src/sim/rider.ts', 'FallWhy'), SM.FALLS); covers('power-up', union('src/sim/world.ts', 'PowerId'), SM.POWERS);
  covers('ride class', RIDE_LIST.map((r) => ride(r.id).cls), SM.RIDES); for (const b of BOATS) assert.ok(S.loops[ENGINES[b.id]?.loop], `boat ${b.id} has no engine`);
});
test('every obstacle, ramp, rail, showpiece, rare event and weather is in the map', () => {
  covers('obstacle', [...union('src/data/maps.ts', 'SolidSkin'), 'monster'], SM.SOLIDS); covers('ramp', [...union('src/data/maps.ts', 'RampSkin'), 'monster'], SM.RAMPS); covers('rail', [...union('src/data/maps.ts', 'RailSkin'), 'monster'], SM.RAILS);
  covers('showpiece', maps.map((m) => m.showpiece.id), SM.SHOWS); covers('rare event', [...RARE_EVENTS.map((e) => e.id), 'monster:tease', 'monster:chase', 'monster:end'], SM.RARE); covers('weather', maps.flatMap((m) => m.weather), SM.WEATHER);
});
test('every menu sound is in the map, and every sound call in the game names one that exists', () => {
  covers('menu sound', union('src/audio/audio.ts', 'UiSound'), SM.UI);
  for (const f of ['src/game/app.ts', 'src/game/game.ts', 'src/ui/screens.ts']) if (existsSync(f)) for (const m of read(f).matchAll(/audio\.(ui|cue|near)\('([\w:-]+)'/g)) assert.ok(m[1] === 'ui' ? m[2] in SM.UI : m[1] === 'near' ? m[2] in SM.NEAR : ['', 'game:', 'event:'].some((p) => SM.ALL.has(p + m[2])), `${f}: audio.${m[1]}('${m[2]}')`);
});
test('silence is always explained, and everything else has a sound', () => { for (const [k, m] of SM.ALL) { if (!m.play) assert.ok(m.why && m.why.length > 8, `${k} is silent without a reason`); assert.ok(m.when && m.sound, k); } for (const [k, v] of Object.entries(SM.SILENT)) assert.ok(v.length > 8, k); });
test('every sample is shipped, and none is shipped for nothing', () => {
  for (const n of SM.NEEDED) assert.ok(S.shots[n], `sample ${n} is not in public/sfx/shots.pack`);
  const loose = read('src/audio/audio.ts') + read('src/audio/loops.ts'); for (const n of Object.keys(S.shots)) assert.ok(SM.NEEDED.includes(n) || loose.includes(`'${n.replace(/\d+$/, '')}`), `sample ${n} is never used`);
  for (const r of Object.values(SM.RAILS)) assert.ok(S.loops[r.loop], r.loop); for (const [k, n] of Object.entries(SM.NEAR)) if (n.loop) assert.ok(S.loops[n.loop], k);
});
test('what is heard often has at least three takes or a changing pitch', () => {
  const often = [SM.EVENTS.pop, SM.EVENTS.land, SM.EVENTS.surface, SM.EVENTS.grab, SM.GAME.turn, SM.GAME.wake, ...Object.entries(SM.RIDES).filter(([k]) => !['heavy', 'shark', 'hover'].includes(k)).map(([, v]) => v)];
  for (const m of often) assert.ok(new Set(m.play!.flatMap((l) => l.s)).size >= 3, `${m.when}: too few takes`); for (const m of often) for (const l of m.play!) assert.ok(l.s.length > 1 || (l.j ?? 0) > 0, `${m.when}: ${l.s[0]} is always the same`);
});
test('docs/SOUND_MAP.md is up to date', async () => { const { mapDoc } = await import('../tools/audio/map-doc.ts'); assert.equal(read('docs/SOUND_MAP.md'), mapDoc(), 'run: node tools/audio/map-doc.ts'); });
