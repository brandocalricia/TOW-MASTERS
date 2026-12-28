// Portraits of the three drivers at the wheel, taken in the real game, for the Play page. Needs the dev server.
// node tools/driver-shots.ts <port>   writes public/drivers/<id>.webp
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const [port = '5207'] = process.argv.slice(2), out = new URL('../public/drivers/', import.meta.url); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
for (const id of ['earl', 'randy', 'nigel']) {
  const p = await b.newPage({ viewport: { width: 900, height: 600 } }); p.on('pageerror', (e) => console.log(id, e.message)); await p.goto(`http://localhost:${port}/?map=pine&seed=3&bot=average&q=high&hour=17`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
  await p.evaluate(async (who) => { const t = (window as any).__tm, g = t.game, L = (await import('/src/game/loadout.ts' as string)).loadout, THREE = await import('/node_modules/three/build/three.webgpu.js' as string).catch(() => null) as any; void THREE; t.hold(true); L.driver = who; const { QUALITY } = await import('/src/render/types.ts' as string); await g.load(g.opts, QUALITY.high); await t.frame.setup(g.ctx, g.view); g.freeCam = true;
    for (let i = 0; i < 60; i++) g.frame(1 / 60); const m = g.modules.find((x: any) => x.name === 'driver').m, o = m.body.parts.group; o.updateWorldMatrix(true, true); const R = m.body.rig, at = () => { const q = R.pos[R.id.head], v = q.clone().applyMatrix4(o.matrixWorld); return [v.x, v.y, v.z]; }, h = at(), c = g.ctx.camera; g.sim.step = () => {};
    for (let i = 0; i < 30; i++) { g.frame(1 / 60); o.updateWorldMatrix(true, true); const n = at(); c.fov = 17; c.position.set(n[0] - 1.05, n[1] + 0.1, n[2] - 1.55); c.lookAt(n[0], n[1] + 0.06, n[2]); c.updateProjectionMatrix(); c.updateMatrixWorld(); t.frame.render(g.ctx, g.view); await new Promise((r) => setTimeout(r, 25)); } (window as any).__info = h; }, id);
  console.log(id, await p.evaluate(() => (window as any).__info)); const png = await p.screenshot({ type: 'png' }), webp = await p.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 330; c.height = 220; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 330, 220); return c.toDataURL('image/webp', 0.84); }, 'data:image/png;base64,' + png.toString('base64'));
  writeFileSync(new URL(`${id}.webp`, out), Buffer.from(webp.split(',')[1], 'base64')); await p.close();
}
await b.close();
