// Changes boat, driver, ride and look between runs and checks that exactly one of each is in the scene, and the right one.
// node tests/browser/swap.ts <port> [outDir]
import { chromium } from 'playwright';
import { newLevels, newSave, SAVE_KEY } from '../../src/game/save.ts';
const [port = '5207', out = ''] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1100, height: 700 } }), bad: string[] = [];
p.on('pageerror', (e) => bad.push('page error: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push('console: ' + m.text().slice(0, 200)); });
const s = newSave(); s.flags = { tutorial: true, intro: true }; s.boats.bowrider = newLevels(); s.boats.wakeboat = newLevels(); s.drivers = ['earl', 'randy', 'nigel']; s.rides.push('slalom');
await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]);
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
let base = -1;
for (const [boat, driver, ride] of [['skiff', 'earl', 'woodskis'], ['skiff', 'randy', 'woodskis'], ['wakeboat', 'randy', 'woodskis'], ['bowrider', 'nigel', 'slalom'], ['skiff', 'earl', 'woodskis']]) {
  const r = await p.evaluate(async ([boat, driver, ride]) => {
    const a = (window as any).__tm.app, W = (ms: number) => new Promise((k) => setTimeout(k, ms)); Object.assign(a.save.pick, { boat, driver, ride }); const t0 = performance.now(); a.play({}); await W(50); while (a.busy || a.state !== 'run') await W(20); await W(900);
    const g = a.game, S = g.ctx.scene, boats = S.children.filter((c: any) => c.name.startsWith('boat-')), mod = (n: string) => g.modules.find((m: any) => m.name === n)?.m, d = mod('driver'), grp = d.body.parts.group; let holders = 0; S.traverse((o: any) => { if (o === grp) holders++; });
    return { ms: Math.round(performance.now() - t0 - 900), boats: boats.map((c: any) => c.name), same: mod('boat').model.group === boats[0], driver: d.id, sits: grp.parent === boats[0], extra: boats[0].children.filter((c: any) => c.type === 'Group' && c !== grp).length, holders, kids: S.children.length };
  }, [boat, driver, ride]);
  if (r.boats.length !== 1 || r.boats[0] !== 'boat-' + boat || !r.same) bad.push(`${boat}: boats in the scene ${r.boats}`); if (r.driver !== driver || !r.sits || r.holders !== 1) bad.push(`${driver}: driver is ${r.driver}, in the boat ${r.sits}, found ${r.holders}`);
  if (boat === 'skiff') { if (base < 0) base = r.kids; else if (r.kids !== base) bad.push(`things are left behind in the scene: ${base} before, ${r.kids} after`); } console.log(boat, driver, ride, JSON.stringify(r));
  if (out) { await p.evaluate(() => { const g = (window as any).__tm.game; g.freeCam = true; }); await p.evaluate(() => { const g = (window as any).__tm.game, c = g.ctx.camera, v = g.view.boat.pos; g.paused = true; c.position.set(v.x + 2.6, v.y + 2.1, v.z + 3.4); c.lookAt(v.x + 0.2, v.y + 1, v.z - 1.2); c.fov = 45; c.updateProjectionMatrix(); }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/swap-${boat}-${driver}.jpg`, type: 'jpeg', quality: 88 }); await p.evaluate(() => { const g = (window as any).__tm.game; g.freeCam = false; g.paused = false; }); }
}
console.log(bad.length ? bad.join('\n') : 'swap ok'); await b.close(); process.exit(bad.length ? 1 : 0);
