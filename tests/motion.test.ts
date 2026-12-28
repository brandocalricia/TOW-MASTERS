// The rider must move like a person: nothing frozen in the air, body parts not all at once, joints inside human limits, nothing that jumps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure, spread, run, Speeds } from '../tools/rider/lab.ts';
import { TEST_LOOKS as PRESETS } from '../tools/rider/testLooks.ts';

const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
for (const gear of ['start', 'end']) test(`${gear} gear: every joint keeps moving in the air and the joints do not all move together`, async () => {
  const m = await measure({ bot: 'strong', gear, seconds: 90 }); assert.ok(m.airs.length >= 8, 'enough jumps'); assert.equal(m.bad, 0);
  m.joints.forEach((j, k) => { const s = m.airs.map((a) => a.still[k]), over = s.filter((x) => x > 0.25).length; assert.ok(avg(s) < 0.15, `${j} stands still ${avg(s).toFixed(2)} s per jump`); assert.ok(over <= Math.ceil(s.length * 0.12), `${j}: ${over} of ${s.length} jumps with a freeze over 0.25 s`); assert.ok(Math.max(...s) < 0.8, `${j} froze for ${Math.max(...s).toFixed(2)} s`); });
  assert.ok(avg(m.airs.map(spread)) > 0.2, `fastest moments spread over ${avg(m.airs.map(spread)).toFixed(2)} of the jump`); assert.ok(avg(m.airs.map((a) => a.step)) < 0.55, 'the joints move as one block');
});
test('ten minutes of riding: knees and elbows stay inside human limits, for the smallest and the largest body', async () => {
  const small = { ...PRESETS[0], body: { ...PRESETS[0].body, height: 0, weight: 0.1 } }, large = { ...PRESETS[0], body: { ...PRESETS[0].body, height: 1, weight: 1 } };
  for (const [look, ride, goofy] of [[small, 'proboard', false], [large, 'proboard', true], [small, 'woodskis', false], [large, 'hydrofoil', false], [PRESETS[0], 'beginnerboard', false]] as const) {
    const m = await measure({ bot: 'average', look, ride, goofy, seconds: 120 }); assert.equal(m.bad, 0); assert.ok(m.knee[0] > 30 && m.knee[1] < 179, `${ride} knee ${m.knee}`); assert.ok(m.elbow[0] > 25 && m.elbow[1] < 179, `${ride} elbow ${m.elbow}`);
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
