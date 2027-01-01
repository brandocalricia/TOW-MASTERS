import { BOATS, RIDES } from '../src/data/gear.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL } from '../src/data/look.ts';
import { LADDER } from '../src/data/ladder.ts';
import { TEST_LOOKS } from '../tools/rider/testLooks.ts';
import { BACKUP_KEY, BROKEN_KEY, SAVE_KEY, SAVE_VERSION, exportCode, importCode, loadSave, migrate, newSave, repair, storeSave, wipeSave, TAB_KEY, type Store } from '../src/game/save.ts';
import { Keeper } from '../src/game/keeper.ts';

const mem = (): Store & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
const rich = () => { const s = newSave(); s.bucks = 1234; s.rides.push('kneeboard'); s.pick.ride = 'kneeboard'; s.goals.push('pine1'); s.book.fs360 = { n: 3, best: 500, paid: true }; s.look = { hair: 'Zoë ✂️' }; return s; };

test('a save survives writing, reading and a round trip through the code', () => {
  const st = mem(), s = rich(); assert.ok(storeSave(st, s)); assert.deepEqual(loadSave(st), { save: s, note: 'ok' });
  assert.deepEqual(importCode(exportCode(s)), s); assert.deepEqual(importCode('  ' + exportCode(s).replace(/(.{40})/g, '$1\n')), s);
});
test('a tested level is found again by its name, also after levels were added above it', () => {
  const s = JSON.parse(JSON.stringify(newSave())), bench = (rung: number, name: string) => repair({ ...s, bench: { rung, name, ms: 9, ok: true, when: 1, pixels: [2560, 1600], backend: 'WebGPU', use: true } }).bench!;
  const high = bench(3, 'High'); assert.equal(high.name, 'High'); assert.equal(LADDER[high.rung].name, 'High'); assert.equal(bench(2, 'gone').rung, 2, 'an unknown name keeps its number');
});
test('a damaged or cut-off code is refused with a clear message', () => {
  const c = exportCode(rich()); assert.throws(() => importCode(c.slice(0, -8)), /missing|damaged/); assert.throws(() => importCode('hello'), /TOW/); assert.throws(() => importCode(c.replace(/-([0-9a-z]+)-/, '-zz-')), /missing or changed/);
});
test('a corrupted save falls back to the last good copy and keeps the broken text', () => {
  const st = mem(), s = rich(); storeSave(st, s); s.bucks = 2000; storeSave(st, s); st.setItem(SAVE_KEY, '{"v":1,"bucks":'); const r = loadSave(st);
  assert.equal(r.note, 'backup'); assert.equal(r.save.bucks, 1234); assert.ok(st.m.get(BROKEN_KEY));
  storeSave(st, r.save); assert.equal(JSON.parse(st.m.get(BACKUP_KEY)!).bucks, 1234, 'broken text never replaces the good backup');
  const st2 = mem(); st2.setItem(SAVE_KEY, 'garbage'); assert.equal(loadSave(st2).note, 'reset'); assert.equal(loadSave(mem()).note, 'new');
});
test('single bad values are repaired without losing the rest', () => {
  const s: any = rich(); s.bucks = 'lots'; s.rides.push('jetpack'); s.boats.skiff.engine = 99; s.pick.map = 'moon'; s.pins = ['fs360', 'nope', 'indy', 'tail', 'nose']; s.totals = null;
  const r = repair(s); assert.equal(r.bucks, 0); assert.deepEqual(r.rides, ['woodskis', 'kneeboard']); assert.equal(r.boats.skiff!.engine, 5); assert.equal(r.pick.map, 'pine'); assert.equal(r.pick.ride, 'kneeboard'); assert.deepEqual(r.pins, ['fs360', 'indy', 'tail']); assert.equal(r.totals.runs, 0); assert.deepEqual(r.goals, ['pine1']);
  for (const bad of [null, 5, [], 'x', {}]) assert.deepEqual(repair(bad), newSave());
});
test('migrations run one after another, and newer or unknown saves are refused', () => {
  const steps = { 1: (o: any) => ({ ...o, gold: o.bucks }), 2: (o: any) => ({ ...o, gold: o.gold * 2 }) };
  assert.deepEqual(migrate({ v: 1, bucks: 5 }, steps, 3), { v: 3, bucks: 5, gold: 10 });
  assert.throws(() => migrate({ v: SAVE_VERSION + 1 }), /newer/); assert.throws(() => migrate({ v: 1 }, {}, 2), /No way/); assert.throws(() => migrate({}), /not a Tow/);
  const st = mem(); st.setItem(SAVE_KEY, JSON.stringify({ v: 999 })); assert.equal(loadSave(st).note, 'newer');
});
test('storage that refuses to work never crashes the game; wiping removes everything', () => {
  const bad: Store = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); }, removeItem: () => {} };
  assert.equal(loadSave(bad).note, 'new'); assert.equal(storeSave(bad, newSave()), false);
  const st = mem(); storeSave(st, rich()); wipeSave(st); assert.equal(st.m.size, 0);
});
test('a version 1 save with a found rider keeps everything and gets the suit instead', () => {
  const old: any = { ...newSave(), v: 1, bucks: 777, riders: ['yeti'] }; old.pick = { ...old.pick, rider: 'yeti' }; old.look = { ...NEUTRAL, name: 'Mine' }; old.flags = { tutorial: true, intro: true };
  const s = repair(migrate(old)); assert.ok(s.bucks >= 777); assert.ok(s.cosmetics.includes('secret_yeti')); assert.equal((s.look as any).name, 'Mine'); assert.equal((s.look as any).outfit.full.id, 'secret_yeti'); assert.ok(!('riders' in s) && !('rider' in s.pick)); assert.ok(s.flags.intro);
});
test('whoever still rode a ready-made rider makes their own, and loses nothing else', () => {
  const old: any = { ...newSave(), v: 1, bucks: 50, look: { ...TEST_LOOKS[3] }, slots: [{ look: { ...TEST_LOOKS[0] }, img: '' }] }; old.flags = { tutorial: true, intro: true };
  const s = repair(migrate(old)); assert.equal(s.look, null); assert.ok(!s.flags.intro && s.flags.tutorial); assert.equal(s.bucks, 50); assert.equal((s.slots[0] as any).look.name, '');
});
test('version 2 saves: Roxy becomes Randy, and the clean-language switch becomes a level', () => {
  const old = (clean?: boolean) => { const s: any = { ...newSave(), v: 2, drivers: ['earl', 'roxy'] }; s.pick = { ...s.pick, driver: 'roxy' }; s.settings = { units: 'mph', ...(clean === undefined ? {} : { clean }) }; return repair(migrate(s)); };
  const a = old(true), b = old(false), c = old(); assert.deepEqual(a.drivers, ['earl', 'randy']); assert.equal(a.pick.driver, 'randy'); assert.deepEqual(a.settings, { units: 'mph', lang: 'clean' }); assert.deepEqual(b.settings, { units: 'mph' }); assert.deepEqual(c.settings, { units: 'mph' });
});
test('version 4: saved money still buys what it bought, whatever was owned', () => {
  const old = { slalom: 350, trickskis: 1500, kneeboard: 2400, piano: 24500, bowrider: 3000, hydroplane: 24000 } as Record<string, number>, all = [...RIDES, ...BOATS];
  for (const bucks of [0, 200, 900, 2600, 7000, 25000, 90000]) for (const owned of [['woodskis'], ['woodskis', 'slalom', 'trickskis', 'kneeboard']]) { const s: any = newSave(); s.v = 3; s.bucks = bucks; s.rides = owned; const n = repair(migrate(s)); assert.ok(n.bucks >= bucks); for (const id in old) if (!owned.includes(id) && old[id] <= bucks) assert.ok(n.bucks >= all.find((x) => x.id === id)!.price, `${id} with ${bucks}`); }
});

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
test('pictures of saved riders may only be pictures inside the save', () => {
  const s: any = rich(), look = { hair: 'x' }; s.slots = [{ look, img: PNG }, { look, img: 'https://example.com/a.png' }, { look, img: 'data:image/svg+xml;base64,AAAA' }, { look, img: 'data:text/html;base64,AAAA' }, { img: PNG }, null, 'x'];
  assert.deepEqual(importCode(exportCode(s)).slots, [{ look, img: PNG }, { look }, { look }, { look }, null, null, null]);
});
/** A keeper whose waiting is done by hand. */
const kept = (st: Store & { memory?: boolean }, id: string, s = rich()) => { const wait: (() => void)[] = [], log: string[] = [], k = new Keeper(st, { save: () => s, onRefused: () => log.push('refused'), onTaken: () => log.push('taken'), later: (f) => wait.push(f), idle: (f) => f() }, id); return { k, s, log, run: () => { for (const f of wait.splice(0)) f(); } }; };
test('a change is written soon, several changes only once, and nothing is written in the moment of the change', () => {
  const st = mem(); let writes = 0; const set = st.setItem; st.setItem = (k, v) => { if (k === SAVE_KEY) writes++; set(k, v); }; const a = kept(st, 'a'); a.k.claim();
  a.s.bucks = 5; a.k.soon(); a.s.bucks = 6; a.k.soon(); a.k.soon(); assert.equal(writes, 0); a.run(); assert.equal(writes, 1); assert.equal(loadSave(st).save.bucks, 6); a.run(); assert.equal(writes, 1);
  a.s.bucks = 7; a.k.soon(); assert.ok(a.k.now()); assert.equal(loadSave(st).save.bucks, 7); a.run(); assert.equal(writes, 2, 'written already'); a.s.bucks = 8; a.k.soon(); a.run(); assert.equal(loadSave(st).save.bucks, 8, 'the next change is written again');
});
test('a full or blocked storage is told once, and a save code that cannot be stored changes nothing', () => {
  const st = mem(), set = st.setItem; let full = false; st.setItem = (k, v) => { if (full && k !== TAB_KEY) throw new Error('full'); set(k, v); }; const a = kept(st, 'a'); a.k.claim(); assert.ok(a.k.now()); full = true;
  a.s.bucks = 99; assert.equal(a.k.now(), false); assert.equal(a.k.now(), false); assert.deepEqual(a.log, ['refused']); const other = rich(); other.bucks = 5; assert.equal(a.k.replace(other), false); assert.equal(a.k.shut, false); full = false; assert.ok(a.k.now(), 'it tries again'); assert.equal(loadSave(st).save.bucks, 99);
  assert.ok(a.k.replace(other)); assert.equal(a.k.now(), false, 'the closing page must not write over it'); assert.equal(loadSave(st).save.bucks, 5);
  const m = kept(Object.assign(mem(), { memory: true }), 'm'); m.k.now(); m.k.now(); assert.deepEqual(m.log, ['refused'], 'a storage that is only pretended'); assert.equal(m.k.replace(other), false);
});
test('a nearly full storage gives up the old copies before the progress', () => {
  const st = mem(), s = rich(), set = st.setItem; storeSave(st, s); storeSave(st, s); st.setItem(BROKEN_KEY, 'x'.repeat(50)); const room = [...st.m.values()].reduce((n, v) => n + v.length, 0); st.setItem = (k, v) => { let n = v.length; for (const [q, w] of st.m) if (q !== k) n += w.length; if (n > room) throw new Error('full'); set(k, v); };
  s.goals.push('coral1', 'coral2'); assert.ok(storeSave(st, s)); assert.deepEqual(loadSave(st).save.goals, s.goals);
});
test('two tabs: the newer one writes, the older one stops and never overwrites it', () => {
  const st = mem(), a = kept(st, 'a'), b = kept(st, 'b'); a.k.claim(); a.s.bucks = 10; assert.ok(a.k.now()); b.k.claim(); b.s.bucks = 20; assert.ok(b.k.now());
  a.s.bucks = 11; a.k.soon(); a.run(); assert.equal(a.k.now(), false); assert.deepEqual(a.log, ['taken']); assert.equal(loadSave(st).save.bucks, 20); assert.deepEqual(b.log, []); assert.equal(a.k.replace(rich()), false);
  const c = kept(st, 'c'); c.k.claim(); assert.equal(b.k.check(), false); assert.ok(c.k.now(), 'the first tab, loaded again, takes it back');
});
test('a save from before online play has no wins: it loads, with none', () => {
  const st = mem(), s = rich(); storeSave(st, s); const old = JSON.parse(st.getItem(SAVE_KEY)!); const box = old.save ?? old.data ?? old; delete box.wins; st.setItem(SAVE_KEY, JSON.stringify(old)); const r = loadSave(st).save; assert.equal(r.wins, 0); assert.equal(r.bucks, s.bucks); assert.deepEqual(r.goals, s.goals);
  for (const junk of ['x', -3, null, {}]) { const q = repair({ ...structuredClone(s), wins: junk } as any); assert.equal(q.wins, 0); }
});
