// Turntable pictures from the command line, several per browser start:
//   PORT=5204 SIZE=1600x1100 node tools/look.ts out1.png "model=boats/skiff" out2.png "model=rides/couch&views=30,20" ...
import { chromium } from 'playwright';
const a = process.argv.slice(2), port = process.env.PORT ?? '5204', [w, h] = (process.env.SIZE ?? '1600x1100').split('x').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
for (let i = 0; i < a.length; i += 2) {
  const p = await b.newPage({ viewport: { width: w, height: h } }), errs: string[] = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 500)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  await p.goto(`http://localhost:${port}/turntable.html?${a[i + 1]}`);
  try { await p.waitForFunction(() => (window as any).__tt?.ready, null, { timeout: 45000 }); await p.evaluate(async () => { for (let k = 0; k < 12; k++) await new Promise((r) => requestAnimationFrame(r)); }); await p.waitForTimeout(400); await p.screenshot({ path: a[i] }); } catch (e) { errs.push('FAILED ' + (e as Error).message.slice(0, 200)); }
  console.log(a[i], JSON.stringify(await p.evaluate(() => (window as any).__tt?.stats).catch(() => null)), [...new Set(errs)].slice(0, 6).join('\n')); await p.close();
}
await b.close();
