// Small pictures of every named ramp, rail and big sight, taken in the real game, for the goals page and the signs during a ride.
// node tools/spot-shots.ts <port of a running server> [map,map]   writes public/spots/<name>.webp
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { SPOTS, World } from '../src/sim/world.ts';
import { MAPS, MAP_ORDER, type MapId } from '../src/data/maps.ts';
import { spotFile } from '../src/data/goals.ts';
const [port = '5207', only = ''] = process.argv.slice(2), out = new URL('../public/spots/', import.meta.url); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
for (const m of (only ? only.split(',') : MAP_ORDER) as MapId[]) {
  const names = [...SPOTS[m], MAPS[m].showpiece.name]; let seed = 1, far = 1e9; for (let q = 1; q < 600; q++) { const f = new World(MAPS[m], q).ensure(0, 2600), d = Math.max(...names.map((n) => f.find((x) => x.spot === n && x.kind !== 'coin')?.d ?? 1e9)); if (d < far) { far = d; seed = q; } }
  const p = await b.newPage({ viewport: { width: 960, height: 600 } }); await p.goto(`http://localhost:${port}/?map=${m}&seed=${seed}&bot=average&q=high`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
  const order = new World(MAPS[m], seed).ensure(0, 2600); names.sort((x, y) => order.findIndex((f) => f.spot === x) - order.findIndex((f) => f.spot === y));
  for (const n of names) {
    const ok = await p.evaluate(async (name) => { const t = (window as any).__tm, g = t.game, s = g.sim, wait = (k: number) => new Promise((r) => setTimeout(r, k)); g.freeCam = true; let f: any; s.fall = () => {}; t.hold(true); const find = () => s.world.features.find((x: any) => x.spot === name && x.kind !== 'coin'); for (let i = 0; i < 2600 && !((f = find()) && f.d - s.d < 34); i++) { t.skip(0.12); if (i % 40 === 0) await wait(0); } if (!f) return false;
      for (const x of g.modules) { if (x.name === 'boat' && x.m.model?.group) x.m.model.group.visible = false; if (x.m.body?.parts?.group) x.m.body.parts.group.visible = false; } const step = s.step; s.step = () => {}; const c = g.ctx.camera, big = f.kind === 'ramp' && f.w > 5; const place = (d: number, u: number, y: number) => ({ x: s.path.centre(d) + u, y, z: -d }); const a = place(f.d - f.len / 2 - (big ? 22 : f.kind === 'rail' ? 5 : 8), f.u + (f.u > 0 ? -1 : 1) * (big ? 5 : 4.5), big ? 4.4 : 3), l = place(f.d + (f.kind === 'rail' ? 2 : 0), f.u * (big ? 0.5 : 1), big ? 3.6 : 0.9);
      for (let i = 0; i < 26; i++) { c.fov = 50; c.position.set(a.x, a.y, a.z); c.lookAt(l.x, l.y, l.z); c.updateProjectionMatrix(); g.frame(1 / 60); c.position.set(a.x, a.y, a.z); c.lookAt(l.x, l.y, l.z); c.updateMatrixWorld(); t.frame.render(g.ctx, g.view); await wait(30); } s.step = step; return true; }, n);
    if (!ok) { console.log('not found', m, n); continue; }
    const png = await p.screenshot({ type: 'png' }), webp = await p.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 320, 200); return c.toDataURL('image/webp', 0.8); }, 'data:image/png;base64,' + png.toString('base64'));
    writeFileSync(new URL(spotFile(n), out), Buffer.from(webp.split(',')[1], 'base64')); console.log(m, n, Math.round(webp.length * 0.75 / 1024), 'KB'); 
  }
  await p.close();
}
await b.close();
