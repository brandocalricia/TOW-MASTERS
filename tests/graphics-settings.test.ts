import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { SETTINGS } from '../src/data/settings.ts';
import { QUALITY } from '../src/render/types.ts';
import { NO_LIMIT, landRange, sceneReach, treeLod } from '../src/data/viewdist.ts';
import { tune } from '../src/data/stats.ts';
import { World } from '../src/sim/world.ts';
import { MAPS } from '../src/data/maps.ts';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []));
/** Code only: a setting that is merely mentioned in a comment is still a dead setting. */
const bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
const code = ['src/render', 'src/game', 'src/ui'].flatMap(files).filter((f) => !f.endsWith('render/types.ts')), text = new Map(code.map((f) => [f, bare(readFileSync(f, 'utf8'))]));
/** Files that act on a setting: the graphics switches through the quality object, the rest through the player's values. */
export function readers(id: string): string[] {
  const g = id.startsWith('g.'), key = g ? id.slice(2) : id, re = g ? new RegExp(`(?:\\bq|\\bquality)\\??\\.${key}\\b`) : new RegExp(`\\bv\\.${key}\\b|===\\s*'${key}'`);
  return [...text].filter(([f, s]) => (g ? !f.startsWith('src/ui') : true) && re.test(s)).map(([f]) => f);
}
test('every graphics setting changes something: render or game code reads it', () => {
  const all = SETTINGS.filter((s) => s.section === 'graphics'); assert.ok(all.length > 20);
  assert.deepEqual(all.filter((s) => !readers(s.id).length).map((s) => s.id), [], 'settings without any effect');
});
test('every switch of a quality preset has a reader too', () => { for (const k of Object.keys(QUALITY.high)) if (k !== 'name') assert.ok(readers('g.' + k).length, k); });
test('the check itself notices a dead setting and is not fooled by comments', () => {
  assert.deepEqual(readers('g.noSuchThing'), []); assert.deepEqual(readers('noSuchThing'), []);
  assert.ok(!/quality\.aerial/.test(bare('/** Scales with quality.aerial. */ let a = 1; // quality.aerial\n'))); assert.ok(/quality\.aerial/.test(bare('if (ctx.quality.aerial) go();')));
});

test('view distance: High keeps the tuned numbers exactly', () => {
  assert.equal(QUALITY.high.viewDist, 1);
  for (const f of [0.35, 0.65, 0.85, 1, 1.35]) { const k = Math.sqrt(f); assert.deepEqual(treeLod(f, 1), { near: 46 * k, mid: 118 * k, small: 105 * k, far: NO_LIMIT }); }
  assert.deepEqual(landRange(1), [170, 700]); for (const r of [200, 420, 1200, 8000]) assert.deepEqual(sceneReach(r, 1), { list: r, fade: NO_LIMIT });
});
test('view distance: less is never more, and nothing is still showing when it leaves the lists', () => {
  const steps = Array.from({ length: 91 }, (_, i) => 0.5 + i / 100);
  for (let i = 1; i < steps.length; i++) for (const f of [0.2, 0.35, 1, 1.5]) {
    const a = treeLod(f, steps[i - 1]), b = treeLod(f, steps[i]); for (const k of ['near', 'mid', 'small', 'far'] as const) assert.ok(a[k] <= b[k] + 1e-9, `${k} ${f} ${steps[i]}`);
    assert.ok(b.near < b.mid * 0.75 && b.mid <= 118 * Math.sqrt(1.5) + 1e-9, 'the three tree versions keep their order and fit their lists');
    assert.ok(landRange(steps[i - 1])[0] <= landRange(steps[i])[0] && landRange(steps[i])[0] < landRange(steps[i])[1] * 0.72 - 50);
  }
  for (const v of steps) for (const r of [340, 420, 700, 1200, 1900]) { const s = sceneReach(r, v); if (v < 1) assert.ok(s.fade <= s.list - 128 && s.fade >= 180 && s.list <= r, `${r} at ${v}`); else assert.ok(s.list >= r); } // lists are refilled every 128 m
  for (const v of steps) for (const r of [200, 330, 2200, 6500]) assert.equal(sceneReach(r, v).list, r, 'short ranges and landmarks stay');
});
test('ramps, rails and hazards show at least 2.5 s ahead at top speed, whatever the settings', () => {
  const fast = tune({ edge: 10, pop: 10, spin: 10, stability: 10, glide: 10 }, { engine: 10, ballast: 10, tower: 10, hull: 10 }).vTop * 1.5; // half as fast again as the fastest boat, for boosts
  const w = new World(MAPS.pine, 7); w.ensure(5000); const last = Math.max(...w.features.filter((f) => f.kind !== 'show').map((f) => f.d)); assert.ok(last - 5000 > fast * 2.5, `${last - 5000} m ahead`);
  for (const f of ['src/render/props.ts', 'src/render/propbank.ts', 'src/sim/world.ts', 'src/render/seaforms.ts']) assert.ok(!/viewDist|VIEW\b/.test(bare(readFileSync(f, 'utf8'))), `${f} must not depend on the view distance`);
});
