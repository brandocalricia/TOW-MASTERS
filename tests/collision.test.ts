// The owner's collision audit, kept: nothing is ridden through, nothing hits thin air, nothing snaps. The full run is npm run collide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases, play, worldCheck } from '../tools/bots/collide.ts';
import { railSides } from '../tools/bots/railside.ts';
import { Sim, type RideClass } from '../src/sim/rider.ts';
import { Bot, SKILLS } from '../src/sim/bot.ts';
import { MAPS, type MapId } from '../src/data/maps.ts';

const sample = (kind: string, every: number) => { let n = 0, k = 0; const bad: string[] = []; for (const c of cases(kind)) { if (k++ % every) continue; n++; const t = play(c); if (t.issues.size) bad.push(`${c.cls} ${c.what} ${[...t.issues]}`); } return { n, bad }; };
test('ramps: up the foot, against the side, off the edge, from the air, with every kind of ride', () => { const r = sample('ramp', 5); assert.ok(r.n > 400); assert.deepEqual(r.bad, []); });
test('rails: end-on, side-on, from above to the last metre, with every kind of ride', () => { const r = sample('rail', 5); assert.ok(r.n > 400); assert.deepEqual(r.bad, []); });
test('nobody gets through a rail: every kind, every ride, both sides, slow to fast, keys held toward it, on the water and in low air', () => { let n = 0; for (const [k, o] of railSides(37)) { n += o.n; assert.equal(o.through, 0, `${k}: ${o.ex}`); } assert.ok(n > 1000); });
test('solids: the collider is what is drawn, on every map', () => { const r = sample('solid', 29); assert.ok(r.n > 700); assert.ok(r.bad.length <= r.n * 0.01, `${r.bad.length} of ${r.n}: ${r.bad.slice(0, 5).join('; ')}`); });
test('no boat meets a drifting thing, nothing stands inside anything else', () => { assert.deepEqual([...worldCheck(4, 5000)].map(([k, o]) => `${k} ${o.ex}`), []); });
test('a rider never moves further in a step than his speed allows', () => {
  for (const [map, cls] of [['pine', 'board'], ['storm', 'heavy'], ['glacier', 'foil'], ['neon', 'hover']] as [MapId, RideClass][]) {
    const s = new Sim({ map: MAPS[map], seed: 9, ride: { edge: 6, pop: 7, spin: 6, stability: 7, glide: 6 }, boat: { engine: 6, ballast: 6, tower: 6, hull: 6 }, cls, freeRide: true }), b = new Bot(SKILLS.average, 9); let u = s.u, y = s.y, r = s.r, was = s.mode;
    for (let n = 0; n < 150 * 120; n++) { s.step(b.step(s)); const back = s.events.some((e) => e.t === 'respawn'); s.events.length = 0; s.fresh.length = 0; if (!back && s.mode !== 'fall' && was !== 'fall') { const at = `${map} ${cls} ${s.t.toFixed(2)} s, ${was} to ${s.mode}`; assert.ok(Math.abs(s.u - u) < 0.24, `sideways ${(s.u - u).toFixed(2)} m, ${at}`); assert.ok(Math.abs(s.y - y) < 0.3, `up ${(s.y - y).toFixed(2)} m, ${at}`); assert.ok(Math.abs(s.r - r) < 0.12, `along ${(s.r - r).toFixed(2)} m, ${at}`); } u = s.u; y = s.y; r = s.r; was = s.mode; }
  }
});
test('a falling body bounces off what stands in its way', async () => {
  const THREE = await import('three/webgpu'), { run } = await import('../tools/rider/lab.ts'), { Ragdoll, fallStart } = await import('../src/render/rider/ragdoll.ts'), { Bumpers } = await import('../src/render/rider/bumpers.ts'), { probe, sizeSolid, solidYaw } = await import('../src/sim/solid.ts');
  let rig: any = null, grp: any = null; for await (const f of run({ do: 'ride' })) if (f.t > 0.5) { rig = f.rig; grp = f.grp; break; }
  const inside = (bump: boolean) => {
    const s = new Sim({ map: MAPS.glacier, seed: 3, ride: { edge: 5, pop: 6, spin: 6, stability: 6, glide: 5 }, boat: { engine: 5, ballast: 5, tower: 5, hull: 5 }, cls: 'board', hazards: false }) as any; s.world.ensure = () => []; s.world.features.length = 0; s.bd = 700; s.speed = 18; s.place(); s.y = s.surfaceAt(0, s.r, s.d);
    const f = sizeSolid('glacier', { id: 5, kind: 'solid', skin: 'iceberg', d: s.d + 5, u: 0, y: 0, len: 0, w: 0, h: 3.2, r: 2.2, rate: 0, variant: 0, spot: '', done: false }); s.world.features.push(f); s.fall('landing', '');
    const v = new THREE.Vector3(), w = new THREE.Vector3(), c = { trip: 0, yaw: 0, flip: 0 }; grp.position.set(s.path.centre(s.d), s.y, -s.d); grp.quaternion.identity(); fallStart(77, 'landing', s, v, w, c); const doll = new Ragdoll(); doll.start(rig, grp, v, w, 77, 'flail', c); if (bump) { const b = new Bumpers(); b.gather(s); doll.bump = b; }
    let n = 0; for (let i = 0; i < 180; i++) { doll.step(1 / 60, () => 0); for (let k = 0; k < 14; k++) { assert.ok(Number.isFinite(doll.p[k * 3])); if (probe(f, solidYaw(f) - s.heading(f.d), doll.p[k * 3] - s.path.centre(f.d), -doll.p[k * 3 + 2] - f.d, Math.max(0, doll.p[k * 3 + 1])) < -0.15) n++; } } return n;
  };
  const without = inside(false), now = inside(true); assert.ok(without > 40, `the test really flies at it (${without})`); assert.ok(now < without * 0.05, `${now} of ${without} points inside`);
});
test('a falling body does not slide through or under a rail', async () => {
  const THREE = await import('three/webgpu'), { run } = await import('../tools/rider/lab.ts'), { Ragdoll, fallStart } = await import('../src/render/rider/ragdoll.ts'), { Bumpers } = await import('../src/render/rider/bumpers.ts');
  let rig: any = null, grp: any = null; for await (const f of run({ do: 'ride' })) if (f.t > 0.5) { rig = f.rig; grp = f.grp; break; }
  for (const vu of [4, 9]) for (const side of [-1, 1]) for (const seed of [5, 77, 301]) {
    const s = new Sim({ map: MAPS.coral, seed: 3, ride: { edge: 5, pop: 6, spin: 6, stability: 6, glide: 5 }, boat: { engine: 5, ballast: 5, tower: 5, hull: 5 }, cls: 'board', hazards: false }) as any; s.world.ensure = () => []; s.world.features.length = 0; s.bd = 700; s.speed = 14; s.place(); s.y = s.surfaceAt(0, s.r, s.d);
    s.world.features.push({ id: 5, kind: 'rail', skin: 'pontoon', d: s.d + 6, u: side * 1.1, y: 0, len: 30, w: 0.9, h: 1.2, r: 0, rate: 0, variant: 0, spot: '', done: false }); s.vu = side * vu; s.fall('wobble', '');
    const v = new THREE.Vector3(), w = new THREE.Vector3(), c = { trip: 0, yaw: 0, flip: 0 }; grp.position.set(s.path.centre(s.d), s.y, -s.d); grp.quaternion.identity(); fallStart(seed, 'wobble', s, v, w, c); const doll = new Ragdoll(); doll.start(rig, grp, v, w, seed, 'flail', c); const b = new Bumpers(); b.gather(s); doll.bump = b; let over = false;
    for (let i = 0; i < 240; i++) { doll.step(1 / 60, () => 0); const d = -doll.cm(2), u = doll.cm(0) - s.path.centre(d) - side * 1.1; if (doll.cm(1) > 1.2) over = true; if (Math.abs(d - s.d - 6) < 15 && !over) assert.ok(u * side < 0.1, `vu ${vu}, seed ${seed}: ${(u * side).toFixed(2)} m past the middle after ${(i / 60).toFixed(2)} s`); }
  }
});
