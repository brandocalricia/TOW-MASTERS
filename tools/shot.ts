// Screenshots in real Chrome with the GPU. Usage:
//   node tools/shot.ts out.png "map=pine&hour=18&bot=strong" [skipSeconds] [port] [js]
// The last argument runs in the page before the picture (window.__tm.game is available). Prints console errors.
import { chromium } from 'playwright';
const [out = 'shot.png', query = '', skip = '6', port = '5173', js = ''] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errs: string[] = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 600)); });
p.on('pageerror', (e) => errs.push('PAGE ' + e.message + '\n' + (e.stack ?? '').slice(0, 400)));
await p.goto(`http://localhost:${port}/?${query}`);
try {
  await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 60000 });
  await p.evaluate((s) => { const t = (window as any).__tm; t.hold(true); t.skip(s); }, Number(skip));
  if (js) await p.evaluate(js);
  await p.evaluate(async () => { const t = (window as any).__tm; for (let i = 0; i < 40; i++) { t.draw(); await new Promise((r) => requestAnimationFrame(r)); } });
  await p.screenshot({ path: out });
} catch (e) { errs.push('FAILED ' + (e as Error).message.slice(0, 300)); }
console.log([...new Set(errs)].slice(0, 12).join('\n') || 'no console errors', '\nbackend:', await p.evaluate(() => (window as any).__tm?.game?.renderer?.backend?.constructor?.name).catch(() => '?'));
await b.close();
