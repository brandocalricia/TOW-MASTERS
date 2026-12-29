// The owner's collision audit, kept: nothing is ridden through, nothing hits thin air, nothing snaps. The full run is npm run collide.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases, play, worldCheck } from '../tools/bots/collide.ts';
import { railSides } from '../tools/bots/railside.ts';
import { BODY, Sim, railHalf, type RideClass } from '../src/sim/rider.ts';
import { Bot, SKILLS } from '../src/sim/bot.ts';
import { MAPS, MAP_ORDER, type MapId } from '../src/data/maps.ts';
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';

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
test('a rail is as wide on the water as it is drawn', () => {
  for (const map of MAP_ORDER) {
    const raw = readFileSync(`public/models/props/${map}.bin`), hl = raw.readUInt32LE(4), heads = JSON.parse(raw.toString('utf8', 8, 8 + hl)), b = gunzipSync(raw.subarray(8 + hl)); let at = 0;
    for (const h of heads) h.lod.forEach((l: any, li: number) => {
      const n = l.nv, P = new Float64Array(n * 3), I = new Int32Array(l.ni); for (let k = 0; k < 3; k++) { let p = 0; for (let i = 0; i < n; i++) { const z = b[at + i] | (b[at + n + i] << 8); p = (p + ((z >> 1) ^ -(z & 1))) & 65535; P[i * 3 + k] = l.lo[k] + p * l.s[k]; } at += n * 2; }
      at += n * (h.tri ? 10 : 14); for (let i = 0, top = 0; i < l.ni; i++) { const q = b[at + i] | (b[at + l.ni + i] << 8) | (b[at + l.ni * 2 + i] << 16); I[i] = top - q; if (!q) top++; } at += l.ni * 3; const m = /^rail_(\w+)_m\d$/.exec(h.name); if (li || !m) return;
      let wide = 0; for (let t = 0; t < l.ni; t += 3) for (let u = 0; u <= 6; u++) for (let v = 0; v <= 6 - u; v++) { let x = 0, y = 0; [u / 6, v / 6, 1 - (u + v) / 6].forEach((w, k) => { x += P[I[t + k] * 3] * w; y += P[I[t + k] * 3 + 1] * w; }); if (y < -0.9 && y > -1.3) wide = Math.max(wide, Math.abs(x)); }
      assert.ok(railHalf(m[1], 1.2) + BODY.ski >= wide + 0.25, `${map} ${h.name} is ${wide.toFixed(2)} m wide at the water, the solid part ${railHalf(m[1], 1.2).toFixed(2)} m`);
    });
  }
});
test('the ferry of Neon Harbor: slow, on the water all the way, clear of landings, always room to pass, hit where it is drawn', async () => {
  const { World, SOLID_SHAPE, RIDER_LAG } = await import('../src/sim/world.ts'), { Land } = await import('../src/render/landHeight.ts'), { probe, solidYaw, driftYaw } = await import('../src/sim/solid.ts'); let n = 0; const names = [0, 0, 0];
  for (let seed = 1; seed <= 30; seed++) {
    const w = new World(MAPS.neon, seed), land = new Land('neon', seed), F = w.ensure(8000);
    for (const f of F) { if (f.skin !== 'ferry') continue; n++; names[f.variant % 3]++; const at = `seed ${seed} at ${f.d} m`;
      assert.ok(Math.abs(f.rate) < 0.42, `${at}: ${f.rate} m across for every metre of river`); assert.ok(f.r > 4 && f.r < 5 && f.len > 3 && f.len < 4, 'it lies across the river');
      for (let bd = f.d - 430; bd < f.d + 40; bd += 4) { const u = World.offsetAt(f, bd); assert.ok(land.shore(f.d, Math.sign(u) || 1) - Math.abs(u) - f.r > 4, `${at}: into the quay`); assert.ok((World.offsetAt(f, bd + 1) - u) * f.rate > 0, 'never stops or turns back'); }
      assert.ok(Math.max(14.2 - f.u - f.r, 14.2 + f.u - f.r) > 11, `${at}: a wide way round`); assert.equal(driftYaw(f, f.d - 200), 0);
      for (const p of F) if ((p.kind === 'ramp' || p.kind === 'rail') && f.d > p.d && f.d < p.d + p.len / 2 + 22) assert.ok(Math.abs(f.u - p.u) > f.r + 1, `${at}: in the landing of a ${p.kind}`);
      // whatever can be picked up is clear of the hull, board and arms included, when the rider gets there
      for (const p of F) if (p.kind !== 'solid' && p.kind !== 'ramp' && p.kind !== 'rail' && p.kind !== 'show' && Math.abs(p.d - f.d) < 12) assert.ok(probe(f, solidYaw(f), p.u - World.offsetAt(f, p.d + RIDER_LAG), p.d - f.d, 0.5) > 0.8, `${at}: a ${p.kind} at ${p.d} m, ${p.u} lies in the hull`);
      assert.equal(F.filter((p) => p.kind === 'coin' && p.d > f.d - 3 && p.d < f.d + 12 && p.u * f.u < 0).length, 5, `${at}: the coin row leads round it`);
      const y = solidYaw(f); assert.ok(probe(f, y, f.r - 0.2, 0, 0.5) < 0 && probe(f, y, -f.r + 0.2, 0, 0.5) < 0 && probe(f, y, 0, 1.5, 0.5) < 0); assert.ok(probe(f, y, f.r + 0.3, 0, 0.5) > 0 && probe(f, y, f.r - 0.3, 1.5, 0.5) > 0.3, 'its round bow is no square corner');
    }
  }
  assert.ok(n > 40, `${n} ferries`); assert.ok(Math.min(...names) > n / 6, `all three ferries sail: ${names}`); assert.ok(SOLID_SHAPE.ferry.h > 4);
});
