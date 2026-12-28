// The rider must move like a person: nothing frozen in the air, body parts not all at once, joints inside human limits, nothing that jumps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure, spread, run, Speeds } from '../tools/rider/lab.ts';
import { TEST_LOOKS as PRESETS } from '../tools/rider/testLooks.ts';

const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
for (const gear of ['start', 'end']) test(`${gear} gear: every joint keeps moving in the air and the joints do not all move together`, async () => {
  const m = await measure({ bot: 'strong', gear, seconds: 90 }); assert.ok(m.airs.length >= 8, 'enough jumps'); assert.equal(m.bad, 0);
  // Holding a grab or the bar at full stretch leaves an elbow little to do, so single joints may pause; most jumps have no pause at all.
  const frozen = (lim: number) => m.airs.filter((a) => a.still.some((x) => x > lim)).length / m.airs.length; m.joints.forEach((j, k) => assert.ok(avg(m.airs.map((a) => a.still[k])) < (gear === 'end' ? 0.15 : 0.12), `${j} stands still too long`)); m.joints.forEach((j, k) => assert.ok(m.airs.filter((a) => a.still[k] > 0.25).length <= Math.ceil(m.airs.length * (gear === 'end' ? 0.12 : 0.05)), `${j} pauses in too many jumps`)); if (gear === 'start') assert.ok(frozen(0.25) <= 0.15, `${(frozen(0.25) * 100).toFixed(0)} % of jumps with a pause`); m.joints.forEach((j, k) => assert.ok(Math.max(...m.airs.map((a) => a.still[k])) < 0.8, `${j} froze for ${Math.max(...m.airs.map((a) => a.still[k])).toFixed(2)} s`)); assert.ok(frozen(0.5) <= (gear === 'start' ? 0.05 : 0.1), `${(frozen(0.5) * 100).toFixed(0)} % of jumps with a freeze over 0.5 s`);
  assert.ok(avg(m.airs.map(spread)) > 0.2, `fastest moments spread over ${avg(m.airs.map(spread)).toFixed(2)} of the jump`); assert.ok(avg(m.airs.map((a) => a.step)) < 0.55, 'the joints move as one block');
});
test('ten minutes of riding: knees and elbows stay inside human limits, for the smallest and the largest body', async () => {
  const small = { ...PRESETS[0], body: { ...PRESETS[0].body, height: 0, weight: 0.1 } }, large = { ...PRESETS[0], body: { ...PRESETS[0].body, height: 1, weight: 1 } };
  for (const [look, ride, goofy] of [[small, 'proboard', false], [large, 'proboard', true], [small, 'woodskis', false], [large, 'hydrofoil', false], [PRESETS[0], 'beginnerboard', false]] as const) {
    const m = await measure({ bot: 'average', look, ride, goofy, seconds: 120 }); assert.equal(m.bad, 0); assert.ok(m.knee[0] > 30 && m.knee[1] < 179, `${ride} knee ${m.knee}`); assert.ok(m.elbow[0] > 24 && m.elbow[1] < 179, `${ride} elbow ${m.elbow}`); const lim: Record<string, number> = { spine: 85, neck: 85, shoulder: 178, wrist: 85, hip: 145, ankle: 78 }; for (const [j, x] of Object.entries(m.bent)) assert.ok(x <= lim[j], `${ride} ${j} bent ${x.toFixed(0)} degrees`);
  }
});
test('no limb jumps: hardly any frame turns a joint faster than an arm can swing', async () => {
  let sp: Speeds | null = null, n = 0, bad = 0, k = 0; for await (const f of run({ bot: 'strong' })) { if (f.t > 120) break; sp ??= new Speeds(f.rig); if (f.sim.mode === 'fall') { sp.fresh = true; k = 0; continue; } const v = sp.step(f.rig, 1 / 60); if (++k < 20) continue; n++; if (v.some((x, i) => i > 0 && x > 2500)) bad++; }
  assert.ok(bad / n < 0.004, `${bad} of ${n} frames`);
});
test('the feet stay in the bindings and a holding hand stays on the bar', async () => {
  let foot = 0; const hand: number[] = []; const { Vector3 } = await import('three/webgpu'), a = new Vector3(), b = new Vector3();
  for await (const f of run({ bot: 'strong' })) { if (f.t > 60) break; if (f.sim.mode === 'fall' || f.sim.sig) continue; const g = f.rig, A = f.anim as any;
    for (const k of ['L', 'R'] as const) { const s = f.anim.ride.feet[(k === 'L') !== f.anim.goofy ? 'l' : 'r']; a.set(s[0], s[1], s[2]).applyMatrix4(f.anim.rideM); b.set(g.rest[g.leg[k].end].x, 0, g.rest[g.leg[k].end].z - 0.075); a.sub(g.pos[g.leg[k].end]); foot = Math.max(foot, Math.abs(a.length() - g.ankleY)); if ((k === 'L' ? A.pullL : A.pullR) > 0.995) { b.copy(g.hand[k].grip).applyQuaternion(g.q[g.arm[k].end]).add(g.pos[g.arm[k].end]); hand.push(b.distanceTo(f.anim.handle)); } } }
  assert.ok(foot < 0.045, `ankle off its binding by ${foot.toFixed(3)} m`); hand.sort((x, y) => x - y); assert.ok(hand[Math.floor(hand.length * 0.99)] < 0.125, 'a holding hand slides off the bar'); // the grip sits 0.085 m from the middle of the bar
});
test('wipeouts stay a body: sticks keep their length, nothing explodes, every style ends afloat', async () => {
  for (const style of ['flail', 'plank', 'ball', 'starfish', 'noodle', 'superhero']) for (const why of ['solid', 'landing', 'wobble']) { let last = 0, n = 0; for await (const f of run({ do: 'carve', style, why, fallAt: 1.5, free: false, seed: style.length + why.length })) { if (f.t > 8) break; if (!f.falling) continue; n++; const p = f.doll.p, d = (i: number, j: number) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]); assert.ok(p.every(Number.isFinite)); assert.ok(Math.abs(d(10, 12) - f.rig.leg.L.l2) < 0.14 && Math.abs(d(6, 8) - f.rig.arm.L.l2) < 0.14, `${style} ${why} stretched at ${f.t.toFixed(2)}`); last = p[16] - f.grp.position.y; } assert.ok(n > 200); assert.ok(last > 0.2, `${style} ${why}: floats head up`); }
});
test('no trick puts the board through the rider', async () => {
  const { Vector3, Matrix4 } = await import('three/webgpu'), v = new Vector3(), m = new Matrix4();
  for (const [d, most] of [['jump720', 0], ['back', 0], ['front', 0], ['indy', 0], ['melon', 0], ['nose', 0], ['tail', 0], ['press', 0], ['butter', 0], ['butterL', 0], ['rail', 0], ['sig_starfish', 3], ['sig_lawnchair', 3], ['sig_coffin', 3], ['sig_moonwalk', 3], ['sig_windmill', 3], ['sig_airguitar', 9], ['sig_boardflip', 3], ['sig_helicopter', 12], ['sig_superman', 12]] as const) { let n = 0;
    for await (const f of run({ do: d, gear: 'mid' })) { if (f.t > 4.5) break; if (f.sim.mode === 'fall') continue; const g = f.rig, D = f.anim.dim; m.copy(f.anim.rideM).invert(); let hit = false; const seg = (a: number, b: number, to = 1) => { for (let k = 0; k <= 8; k++) { v.copy(g.pos[a]).lerp(g.pos[b], (to * k) / 8).applyMatrix4(m); if (Math.abs(v.x) < D.w && Math.abs(v.z) < D.l && v.y > -0.06 && v.y < 0.03) hit = true; } };
      for (const s of ['L', 'R'] as const) { const L = g.leg[s], R = g.arm[s]; seg(L.up1, L.lo1); seg(L.lo1, L.end, 0.8); seg(R.up1, R.lo1); seg(R.lo1, R.end, 0.8); } seg(g.id.root, g.id.head); if (hit) n++; }
    assert.ok(n <= most, `${d}: board inside the body in ${n} frames`); }
});
test('riding on the water, regular or switch, the head never jumps against the board', async () => {
  const { Vector3 } = await import('three/webgpu'), h = [new Vector3(), new Vector3(), new Vector3()]; let same = 0, worst = 0, at = '', sw = 0;
  for (const gear of ['mid', 'end']) for await (const f of run({ bot: 'strong', gear })) { if (f.t > 100) break; const g = f.rig; h[0].copy(h[1]); h[1].copy(h[2]); h[2].copy(g.pos[g.id.head]).applyQuaternion(f.anim.groupQ).add(f.anim.groupP).sub(f.st.r.pos); same = f.sim.mode === 'water' ? same + 1 : 0; if (same < 4 || f.t < 0.5) continue; if (f.sim.switched) sw++; const k = h[2].clone().addScaledVector(h[1], -2).add(h[0]).length(); if (k > worst) { worst = k; at = `${gear} ${f.t.toFixed(2)}`; } }
  assert.ok(sw > 300, 'some of it switch'); assert.ok(worst < 0.16, `${worst.toFixed(2)} m in one frame at ${at}`); // it was 0.8 m
});
test('a restart in the middle of a grab starts from a clean stance', async () => {
  let a: any = null; for await (const f of run({ do: 'nose' })) if (f.sim.grabT > 0.5) { a = f; break; }
  a.anim.reset(); const r = a.st.r; Object.assign(r, { mode: 'water', grab: null, grabT: 0, yaw: 0, flip: 0, edge: 0, vy: 0, airT: 0, ttl: 0 }); a.anim.update(a.st);
  const head = a.rig.pos[a.rig.id.head].y - a.rig.pos[a.rig.id.root].y; assert.ok(head > 0.5, `stands upright, head ${head.toFixed(2)} m over the hips`);
});
