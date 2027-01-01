// Release check of the game's data: everything can be reached, everything for sale has a sensible price, nothing is listed twice. Exit code 1 on any problem.
import { MAPS, MAP_ORDER } from '../../src/data/maps.ts';
import { BOATS, RIDES } from '../../src/data/gear.ts';
import { GOALS, goalsOf } from '../../src/data/goals.ts';
import { GRAPHICS, PLACE_PRIZE, ROPES, SHOP, SPRAYS } from '../../src/data/cosmetics-shop.ts';
import { OUTFITS, isBasic } from '../../src/data/outfits.ts';
import { readFileSync } from 'node:fs';
import { SECTIONS, SETTINGS } from '../../src/data/settings.ts';
import { TRICK_BOOK } from '../../src/data/tricks.ts';
import { SPOTS, World } from '../../src/sim/world.ts';
import { FEATS } from '../../src/game/progress.ts';
import { findDemo } from '../../src/game/demo.ts';
import { DEFAULT_KEYS } from '../../src/game/input.ts';

const bad: string[] = [], need = (ok: boolean, t: string) => { if (!ok) bad.push(t); };
const unique = (what: string, ids: string[]) => { const s = new Set<string>(); for (const i of ids) { need(!s.has(i), `${what}: "${i}" is listed twice`); s.add(i); } };
unique('rides', RIDES.map((r) => r.id)); unique('boats', BOATS.map((b) => b.id)); unique('shop', SHOP.map((i) => i.id)); unique('goals', GOALS.map((g) => g.id)); unique('goal names', GOALS.map((g) => g.name)); unique('tricks', TRICK_BOOK.map((t) => t.id)); unique('settings', SETTINGS.map((s) => s.id)); unique('outfits', OUTFITS.map((o) => o.id));
for (const [kind, l] of [['ride', RIDES], ['boat', BOATS]] as const) { need(l[0].price === 0 && !l[0].secret, `the first ${kind} must be free`); for (const x of l.slice(1)) { if (x.secret) need(FEATS.some((f) => f.kind === kind && f.id === x.id), `${x.name} is secret but nothing unlocks it`); else need(x.price > 0, `${x.name} has no price`); } }
const STATS = /stat|bonus|edge|pop|spin|stability|glide|engine|ballast|tower|hull|speed|score|pay/i;
for (const o of OUTFITS) { need(!Object.keys(o).some((k) => STATS.test(k)), `${o.name} has a stat, clothes are looks only`); if (o.secret || o.earn) { need(o.price === 0, `${o.name} is a reward and has a price`); need(FEATS.some((f) => f.kind === 'outfit' && f.id === (o.of ?? o.id)), `${o.name} can never be unlocked`); } }
need(OUTFITS.filter(isBasic).length >= 12, 'too few free basics to make different looks'); need(OUTFITS.filter((o) => o.secret && o.slot === 'full').length === 3, 'three hidden suits expected');
for (const f of FEATS) if (f.kind === 'outfit') need(OUTFITS.some((o) => o.id === f.id && (o.secret || o.earn)), `feat ${f.id} gives an outfit that does not exist or is for sale`); else if (f.kind === 'ride') need(RIDES.some((r) => r.id === f.id), `feat ${f.id} gives a missing ride`);
need(OUTFITS.length >= 60 && OUTFITS.filter((o) => o.silly).length >= 10, `clothes: ${OUTFITS.length}, silly: ${OUTFITS.filter((o) => o.silly).length}`); for (const i of SHOP) need(Number.isInteger(i.price) && i.price >= 0, `${i.name} has a strange price`);
for (const l of [ROPES, SPRAYS, GRAPHICS]) need(l[0].price === 0 && l.length >= 8, `${l[0].slot}: needs a free first item and at least 8 in total`);
need(PLACE_PRIZE.size === MAP_ORDER.flatMap((m) => MAPS[m].areas).length, 'every hidden place needs its own prize');
for (const m of MAP_ORDER) {
  const g = goalsOf(m), i = MAP_ORDER.indexOf(m); need(g.length === 8, `${m} has ${g.length} goals`); need(g.filter((x) => x.hidden).length === 1, `${m} needs exactly one secret goal`); need(g.filter((x) => x.req.k === 'items').length === 1, `${m} needs one collecting goal`); if (i) need(MAPS[m].needGoals > 0 && MAPS[m].needGoals <= 6, `${m} asks for ${MAPS[m].needGoals} goals, leaving no choice`);
  // Ride 9 km of the real generator and make sure every spot, collectible and hidden place really turns up.
  const spots = new Set<string>(), items = new Set<number>(), areas = new Set<string>(); for (let seed = 1; seed <= 6; seed++) for (const f of new World(MAPS[m], seed).ensure(9000)) { if (f.spot) spots.add(f.spot); if (f.kind === 'item') items.add(f.variant); if (f.kind === 'secret') areas.add(f.skin); }
  for (const s of [...SPOTS[m], MAPS[m].showpiece.name]) need(spots.has(s), `${m}: "${s}" never appears`); need(items.size === 5, `${m}: only ${items.size} of 5 collectibles appear`); for (const a of MAPS[m].areas) need(areas.has(a), `${m}: hidden place "${a}" never appears`);
  for (const x of g) { if (x.req.k === 'spot') need(spots.has(x.req.spot), `${x.name}: spot missing`); need(x.pay > 0 && x.text.length > 8, `${x.name}: no pay or text`); }
}
for (const t of TRICK_BOOK) need(!!findDemo(t.id), `no demo could be performed for ${t.name}`);
/** Section 10 of the spec, item by item. */
const SPEC: Record<string, string[]> = {
  graphics: ['play', 'fpsLimit', 'preset', 'g.scale', 'fullscreen', 'brightness', 'fps', 'g.water', 'g.ssr', 'g.caustics', 'g.clouds', 'g.shadows', 'g.ao', 'g.foliage', 'g.particles', 'g.viewDist', 'g.bloom', 'g.motionBlur', 'g.taa', 'g.aerial', 'g.lensDrops'],
  camera: ['fov', 'camDist', 'camHeight', 'shake', 'motion', 'ramp'], gameplay: [ 'landHelp', 'units', 'hints', 'replay', 'day', 'nextBuy'], controls: ['toggleGrabs'], audio: ['v.master', 'v.music', 'v.effects', 'v.ambience', 'v.driver', 'v.rider', 'v.menu', 'muteBlur', 'lang', 'talk'],
  hud: ['hudAll', 'hudSize', 'hudOpacity', 'h.score', 'h.combo', 'h.flow', 'h.speed', 'h.trick'], access: ['markers', 'text', 'contrast', 'subtitles', 'calm', 'noFlash', 'speed', 'palette'], data: [],
};
for (const s of SECTIONS) { need(s.id in SPEC, `unknown settings page ${s.id}`); for (const id of SPEC[s.id] ?? []) need(SETTINGS.some((x) => x.id === id && x.section === s.id), `settings: ${s.id} is missing "${id}"`); }
for (const s of SETTINGS) need(s.help.length > 10 && /[.]$/.test(s.help), `setting "${s.name}" needs a one-sentence explanation`); { const page = readFileSync('src/ui/settings.ts', 'utf8'); for (const k of Object.keys(DEFAULT_KEYS)) need(page.includes(`['${k}', `), `key "${k}" cannot be changed in the settings`); }
for (const b of ['master', 'music', 'engine', 'effects', 'reward', 'ambience', 'driver', 'rider', 'menu']) { const v = SETTINGS.find((x) => x.id === 'v.' + b); need(v?.type === 'range' && v.min === 0 && v.step <= 0.01, `volume "${b}" is not an exact slider`); } unique('default keys', Object.values(DEFAULT_KEYS));
console.log(bad.map((x) => 'FAIL  ' + x).join('\n') || 'every item is reachable and priced'); console.log(`data: ${RIDES.length} rides, ${BOATS.length} boats, ${SHOP.length} shop items, ${GOALS.length} goals, ${FEATS.length} secrets, ${SETTINGS.length} settings, ${bad.length} problems`); process.exit(bad.length ? 1 : 0);
