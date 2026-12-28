// Opens the public link in a clean Chrome like a first-time visitor: console errors, load size and time, then a picture and one real run.
import { chromium } from 'playwright';
const url = process.argv[2] ?? 'https://tow-masters.brandocalricia.workers.dev/', out = process.argv[3] ?? '/tmp/live';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal'] }), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errs: string[] = []; let bytes = 0; const big: [number, string][] = [];
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 250)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.message.slice(0, 250))); p.on('requestfailed', (r) => errs.push('request ' + r.url().slice(-80) + ' ' + r.failure()?.errorText));
p.on('response', async (r) => { try { const n = (await r.request().sizes()).responseBodySize; bytes += n; big.push([n, r.url().replace(url, '')]); if (r.status() >= 400) errs.push(`${r.status()} ${r.url()}`); } catch { /* closed */ } });
const t = Date.now(); await p.goto(url); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); console.log(`ready after ${((Date.now() - t) / 1000).toFixed(1)} s, ${(bytes / 1e6).toFixed(1)} MB downloaded`);
await p.waitForTimeout(1500); await p.screenshot({ path: out + '1.jpg', type: 'jpeg', quality: 82 }); await p.keyboard.press('Enter'); await p.waitForTimeout(2500); await p.screenshot({ path: out + '2.jpg', type: 'jpeg', quality: 82 });
console.log(`after first key: ${(bytes / 1e6).toFixed(1)} MB; biggest: ${big.sort((a, b) => b[0] - a[0]).slice(0, 6).map((x) => (x[0] / 1e6).toFixed(1) + ' ' + x[1].slice(0, 50)).join(' | ')}`); console.log(errs.length ? [...new Set(errs)].join('\n') : 'no console errors'); await b.close(); process.exit(errs.length ? 1 : 0);
