// Looks for glitches in the drawn rider of the real game, frame by frame: node tools/rider/glitch.ts "map=pine&bot=strong&gear=mid" [seconds] [port] [shake 0..1]
// A part that jumps shows up as a kick: its path bends more in one frame (second difference, metres) than muscles or water can do. Also checks that feet stay in the bindings and hands on the bar.
import { chromium } from 'playwright';
const [query = 'map=pine&bot=strong&gear=mid', sec = '60', port = '5209', shake = '0'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal'] }), p = await b.newPage({ viewport: { width: 480, height: 320 } });
p.on('pageerror', (e) => console.log('PAGE ' + e.message.slice(0, 300)));
try {
  await p.goto(`http://localhost:${port}/?q=low&${query}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 70000 });
  const out = await p.evaluate(({ sec, shake }) => {
    const t = (window as any).__tm, g = t.game, R = g.modules.find((m: any) => m.name === 'rider').m, water = g.modules.find((m: any) => m.name === 'water'); t.hold(true); if (water) g.modules = g.modules.filter((m: any) => m !== water);
    const V = g.view.rider.pos.constructor, names = ['head', 'hips', 'handL', 'handR', 'footL', 'footR', 'kneeL', 'kneeR', 'elbowL', 'elbowR', 'board', 'nose', 'tail', 'bar'], P = names.map(() => [new V(), new V(), new V()]), worst: Record<string, number> = {}, list: string[] = [], modes: string[] = []; let foot = 0, frames = 0, kicks = 0, seed = 7;
    const rig = R.rig, id = rig.id, bone = [id.head, id.root, rig.arm.L.end, rig.arm.R.end, rig.leg.L.end, rig.leg.R.end, rig.leg.L.lo1, rig.leg.R.lo1, rig.arm.L.lo1, rig.arm.R.lo1], q = new V(); let was = '', since = 0, warm = 0;
    for (let n = 0; n < sec * 60; n++) { seed = (seed * 16807) % 2147483647; const dt = (1 + shake * ((seed / 2147483647) * 2 - 1)) / 60; g.frame(dt); const r = g.view.rider, grp = R.parts.group, tow = g.view.boat.tow, D = R.anim.dim; if (r.mode !== was) { modes.push(r.mode); was = r.mode; since = 0; } else since++;
      if (warm++ < 30) continue; frames++;
      for (let i = 0; i < names.length; i++) { const h = P[i]; h[0].copy(h[1]); h[1].copy(h[2]); if (i < 10) h[2].copy(rig.pos[bone[i]]).applyQuaternion(grp.quaternion).add(grp.position); else if (i < 13) h[2].set(0, 0.03, i === 10 ? 0 : i === 11 ? -D.l : D.l).applyMatrix4(R.board.matrix); else h[2].copy(R.handle.position); h[2].sub(tow); if (warm < 34) continue; const k = q.copy(h[2]).addScaledVector(h[1], -2).add(h[0]).length() * Math.min(1, (1 / 60 / dt) ** 2); if (k > (worst[names[i]] ?? 0)) worst[names[i]] = k; if (k > 0.1) { kicks++; if (list.length < 60) list.push(`${(n / 60).toFixed(2)} ${names[i]} ${k.toFixed(3)} m, ${r.mode} for ${since} frames, grab ${r.grab ?? '-'} sig ${r.sig ?? '-'} surf ${r.surface ?? '-'} yaw ${r.yaw.toFixed(2)} sw ${r.switched} upT ${R.anim.upT.toFixed(2)}`); } }
      if (r.mode !== 'fall' && !r.sig) for (const S of ['L', 'R']) { R.anim.foot(S, q); q.applyMatrix4(R.board.matrix); const f = rig.pos[rig.leg[S].end].clone().applyQuaternion(grp.quaternion).add(grp.position); foot = Math.max(foot, Math.abs(f.distanceTo(q) - rig.ankleY)); } }
    return { frames, kicks, foot: foot.toFixed(3), worst: Object.fromEntries(Object.entries(worst).map(([k, x]) => [k, +x.toFixed(3)])), modes: modes.join(' ').slice(0, 500), list };
  }, { sec: +sec, shake: +shake });
  console.log(`${out.frames} frames, ${out.kicks} kicks over 0.1 m, foot off its binding at most ${out.foot} m\nlargest kick per part ${JSON.stringify(out.worst)}\n${out.modes}\n${out.list.join('\n')}`);
} catch (e) { console.log('FAILED ' + (e as Error).message.slice(0, 400)); } await b.close();
