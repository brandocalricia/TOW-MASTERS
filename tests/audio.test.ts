import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { DRIVERS, LINES, type LineTag } from '../src/data/lines.ts';
import { WILD_LINES, WILD_PARTS } from '../src/data/lines-wild.ts';
import { driverPacks } from '../tools/audio/pack-voice.ts';
import { Director, NO_REPEAT, RULES } from '../src/audio/director.ts';
import { ambience } from '../src/audio/loops.ts';
import { ENGINES, PIANO_ROOTS } from '../src/audio/synth.ts';
import { MAPS } from '../src/data/maps.ts';
import { BOATS } from '../src/data/gear.ts';
import { mulberry32 } from '../src/core/rng.ts';
import type { DriverId } from '../src/audio/audio.ts';

const who = Object.keys(DRIVERS) as DriverId[], json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const SWEAR = /\b(damn(ed)?|hell|ass|arse|\w*badass|shit|crap|bloody|bugger\w*|buggered|bastard|pissed|sod)\b|arse-/i;

test('every driver has at least 105 lines and something for every tag', () => {
  for (const d of who) { assert.ok(LINES.filter((l) => l.driver === d).length >= 105); for (const t of Object.keys(RULES) as LineTag[]) assert.ok(LINES.some((l) => l.driver === d && l.tag === t), `${d} has nothing for ${t}`); }
  assert.equal(new Set(LINES.map((l) => l.driver + l.text)).size, LINES.length, 'duplicate line');
});
test('swearing always has a clean twin, and clean text is clean', () => {
  for (const l of LINES) { if (SWEAR.test(l.text)) assert.ok(l.clean, `no clean twin: ${l.text}`); assert.ok(!SWEAR.test(l.clean ?? l.text) , `not clean: ${l.clean ?? l.text}`); if (l.clean) assert.notEqual(l.clean, l.text); }
});
test('every line at every level has its own recording with the same words', () => {
  for (const d of who) for (const [pack, need] of Object.entries(driverPacks(d))) {
    const idx = json(`public/voice/${pack}.json`) as Record<string, [number, number, number, string]>, size = statSync(`public/voice/${pack}.pack`).size, longest = pack.includes('wild') ? 6 : 4.6; assert.ok(need.length > 0, pack);
    for (const { id, text } of need) { const e = idx[id]; assert.ok(e, `no audio for ${id}`); assert.equal(e[3], text, `${id} was recorded with other words`); assert.ok(e[0] + e[1] <= size && e[1] > 2000); assert.ok(e[2] > 0.4 && e[2] < longest, `${id} lasts ${e[2]}`); }
    assert.equal(Object.keys(idx).length, need.length);
  }
});
test('unhinged: about 500 lines per driver, something for every tag, nothing said twice', () => {
  const tags = Object.keys(RULES) as LineTag[]; assert.deepEqual(WILD_PARTS.flat().sort(), [...tags].sort());
  for (const d of who) { const l = WILD_LINES.filter((x) => x.driver === d); assert.ok(l.length >= 480, `${d} ${l.length}`); for (const t of tags) assert.ok(l.filter((x) => x.tag === t).length >= 4, `${d} ${t}`); }
  const plain = (x: string) => x.toLowerCase().replace(/[^a-z ]/g, ''); assert.equal(new Set(WILD_LINES.map((l) => plain(l.text))).size, WILD_LINES.length); assert.equal(new Set([...LINES, ...WILD_LINES].map((l) => l.id)).size, LINES.length + WILD_LINES.length);
});
test('the three levels: wild uses the unhinged lines, falls back to medium, and never leaks into the others', () => {
  const d = new Director(mulberry32(2)); d.driver = 'randy'; d.lang = 'wild'; const a = d.ask('fall:solid', 0, true)!; assert.equal(a.line.part, undefined); assert.equal(a.id, a.line.id, 'before the wild lines arrive: medium');
  d.addWild(WILD_LINES.filter((l) => l.tag !== 'goal')); assert.ok(d.ask('fall:solid', 1000, true)!.line.part); assert.equal(d.ask('goal', 2000, true)!.line.part, undefined, 'no wild line for this tag: medium');
  for (const lang of ['clean', 'medium'] as const) { d.lang = lang; for (let t = 3000; t < 30000; t += 40) { const p = d.ask('fall:solid', t + (lang === 'clean' ? 0 : 1e5)); if (p) assert.equal(p.line.part, undefined); } }
});
test('rider voices have every kind of shout', () => { const idx = Object.keys(json('public/voice/rider.json')); for (const v of ['chill', 'gruff', 'bright', 'bold', 'squeaky', 'posh']) for (const k of ['pop', 'cheer', 'big', 'panic', 'scream', 'hit', 'up']) assert.ok(idx.filter((x) => x.startsWith(`rider_${v}-${k}-`)).length >= (k === 'scream' ? 1 : 2), `${v} ${k}`); });

/** Three hours of a busy player: random events every second or so. */
function ride(d: Director, hours = 3, seed = 5) {
  const r = mulberry32(seed), tags: LineTag[] = ['bigair', 'perfect', 'combo', 'signature', 'nearmiss', 'hazard', 'hazardL', 'rail', 'sketchy', 'saved', 'fall:solid', 'fall:landing', 'fall:wobble', 'respawn', 'start', 'power', 'idle', 'idle', 'rain', 'secret'], said: { t: number; id: string; p: number; len: number; interrupt: boolean; tag: string }[] = [];
  for (let t = 0; t < hours * 3600; t += 0.4 + r() * 1.6) { const tag = tags[Math.floor(r() * tags.length)], p = d.ask(tag, t); if (p) { const len = 1.5 + r() * 2.5; d.playing(t, len); said.push({ t, id: p.line.id, p: RULES[tag].p, len, interrupt: p.interrupt, tag: p.line.tag }); } }
  return said;
}
test('no line comes back within ten minutes', () => { for (const w of who) for (const f of [0, 0.5, 1]) { const d = new Director(mulberry32(3)); d.driver = w; d.frequency = f; const last = new Map<string, number>(), s = ride(d); assert.ok(s.length > 60); for (const x of s) { const b = last.get(x.id); assert.ok(b === undefined || x.t - b >= NO_REPEAT, `${x.id} after ${x.t - b!}`); last.set(x.id, x.t); } } });
test('gaps are kept, and only big moments interrupt small talk', () => { for (const f of [0, 0.5, 1]) { const d = new Director(mulberry32(9)); d.frequency = f; const s = ride(d); for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], end = a.t + a.len; if (b.t < end) { assert.ok(b.interrupt && b.p === 3 && a.p < 2); continue; } assert.ok(b.t - end >= d.gap(b.p) - 1e-6, `gap ${b.t - end} for ${b.tag}`); } } });
test('the talk setting changes how much he talks', () => { const n = [0, 0.5, 1].map((f) => { const d = new Director(mulberry32(4)); d.frequency = f; return ride(d, 0.15).length; }); assert.ok(n[0] < n[1] && n[1] < n[2], n.join(' ')); });
test('clean mode never picks a swear word, and off means silent', () => {
  const d = new Director(mulberry32(1)); d.lang = 'clean'; let twins = 0; for (let t = 0; t < 40000; t += 7) for (const tag of ['fall:solid', 'bigair', 'combo', 'squall', 'monster'] as LineTag[]) { const p = d.ask(tag, t); if (p) { assert.ok(!SWEAR.test(p.text), p.text); if (p.id.endsWith('c')) twins++; } } assert.ok(twins > 20);
  d.lang = 'medium'; let rude = 0; for (let t = 50000; t < 90000; t += 7) { const p = d.ask('fall:solid', t); if (p && SWEAR.test(p.text)) rude++; } assert.ok(rude > 5); d.on = false; assert.equal(d.ask('fall:solid', 1e6), null);
});
test('effects, ambience, engines and music files are all there', () => {
  const s = json('public/sfx/sfx.json') as { shots: Record<string, [number, number, number]>; loops: Record<string, number> }, size = statSync('public/sfx/shots.pack').size; for (const [o, l] of Object.values(s.shots)) assert.ok(o + l <= size);
  for (const m of Object.values(MAPS)) for (const w of m.weather) for (let h = 0; h < 24; h += 2) { const a = ambience(m.id, h, w); assert.ok(Object.values(a).reduce((x, y) => x + y, 0) > 0.2, `${m.id} is silent at ${h} in ${w}`); for (const k in a) { assert.ok(s.loops[k], k); assert.ok(existsSync(`public/sfx/loops/${k}.m4a`)); } }
  for (const b of BOATS) assert.ok(s.loops[ENGINES[b.id]?.loop], b.id);
  for (const n of PIANO_ROOTS) assert.ok(s.shots['piano' + n], 'piano ' + n);
  const t = json('public/music/tracks.json') as { genre: string; file: string; licence: string; source: string; bytes: number }[]; for (const g of new Set(['house', 'surf', 'punk', ...t.map((x) => x.genre)])) assert.ok(t.filter((x) => x.genre === g).length >= 4); for (const x of t) { assert.ok(existsSync('public/music/' + x.file)); if (x.licence !== 'added by owner') assert.match(x.licence, /^CC(0| BY) /); }
});
