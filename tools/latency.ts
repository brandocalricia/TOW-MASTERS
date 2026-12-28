// Presses real keys in real Chrome and measures how long until the rider moves on screen.
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal'] }), p = await b.newPage({ viewport: { width: 1280, height: 800 } });
await p.goto(`http://localhost:${process.argv[2] ?? 5173}/?map=pine&grey=1`); await p.waitForFunction(() => (window as any).__tm?.ready); await p.waitForTimeout(1500);
await p.evaluate(() => { const g = (window as any).__tm.game, w = window as any; w.lat = []; addEventListener('keydown', (e) => { const t0 = performance.now(), e0 = g.view.rider.edge, q0 = g.view.rider.quat.clone(); let frames = 0; const f = () => { frames++; if (Math.abs(g.view.rider.edge - e0) > 0.05 || g.view.rider.quat.angleTo(q0) > 0.02) w.lat.push([(e as KeyboardEvent).code, +(performance.now() - t0).toFixed(1), frames]); else if (frames < 30) requestAnimationFrame(f); }; requestAnimationFrame(f); }, true); });
for (let i = 0; i < 12; i++) { const k = i % 2 ? 'KeyA' : 'KeyD'; await p.keyboard.down(k); await p.waitForTimeout(350); await p.keyboard.up(k); await p.waitForTimeout(500); }
const l = (await p.evaluate(() => (window as any).lat)) as [string, number, number][]; const ms = l.map((x) => x[1]).sort((a, b) => a - b);
console.log(`presses ${l.length}, median ${ms[Math.floor(ms.length / 2)]} ms, worst ${ms.at(-1)} ms, frames until visible: ${l.map((x) => x[2]).join(' ')}`); await b.close();
