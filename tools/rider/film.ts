// Contact sheet of the running game around the rider. One page load, many frames.
//   node tools/rider/film.ts out.png "map=pine&hour=16&bot=strong&gear=end" "<js expression: array of steps>" cols tileW tileH [port]
// step = { skip: seconds, js?: code run before skipping, cam?: [right, up, forward, lookUp], after?: code run after skipping }
import { chromium } from 'playwright'; import sharp from 'sharp';
const [out, query, steps, cols = '4', tw = '480', th = '400', port = '5206'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +tw, height: +th } }), errs: string[] = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 500)); else if (m.text().startsWith('>')) console.log(m.text()); }); p.on('pageerror', (e) => errs.push('PAGE ' + (e.stack ?? e.message).slice(0, 600))); const tiles: Buffer[] = [];
try {
  await p.goto(`http://localhost:${port}/?${query}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 70000 }); await p.evaluate(() => { (window as any).__tm.hold(true); (window as any).__tm.game.freeCam = true; });
  const list = (await p.evaluate(`(${steps})`)) as any[]; for (const s of list) {
    await p.evaluate(async (s) => {
      const t = (window as any).__tm, g = t.game; if (!g.__f) { g.__f = g.fillView.bind(g); g.fillView = (k: number, d: number) => { g.__f(k, d); const r = g.view.rider, o = (window as any).__o; if (o) { const { q, lift, ...x } = o; Object.assign(r, x); if (lift !== undefined) r.pos.y = r.waterY + lift; if (q) { r.quat.identity(); if (x.yaw) r.quat.set(0, Math.sin(-x.yaw / 2), 0, Math.cos(-x.yaw / 2)); } } }; } if (s.over !== undefined) (window as any).__o = s.over; if (s.js) await (0, eval)(s.js); t.skip(s.skip ?? 0); if (s.after) (0, eval)(s.after);
      const place = () => { if (!s.cam) return; const r = g.view.rider, m = g.modules.find((x: any) => x.name === 'rider').m, w = s.at === 'boat' ? { x: g.view.boat.pos.x, y: g.view.boat.pos.y + 1, z: g.view.boat.pos.z } : (m.where ?? r.pos), c = g.ctx.camera, [x, y, z, l] = s.cam, a = r.heading, C = Math.cos(a), S = Math.sin(a); c.fov = s.fov ?? 40; c.updateProjectionMatrix(); c.position.set(w.x + x * C - z * S, w.y - 1 + y, w.z - x * S - z * C); c.lookAt(w.x, w.y - 1 + (l ?? 0.9), w.z); c.updateMatrixWorld(); };
      place(); for (let i = 0; i < (s.settle ?? 6); i++) { g.timeScale = 0.0001; g.frame(1 / 60); place(); t.frame.render(g.ctx, g.view); await new Promise((r) => requestAnimationFrame(r)); } g.timeScale = 1;
    }, s); tiles.push(await p.screenshot());
  }
} catch (e) { errs.push('FAILED ' + (e as Error).message.slice(0, 500)); }
if (tiles.length) await sharp({ create: { width: +cols * +tw, height: Math.ceil(tiles.length / +cols) * +th, channels: 3, background: '#222' } }).composite(tiles.map((input, i) => ({ input, left: (i % +cols) * +tw, top: Math.floor(i / +cols) * +th }))).png().toFile(out);
console.log([...new Set(errs)].slice(0, 8).join('\n') || 'no console errors'); await b.close();
