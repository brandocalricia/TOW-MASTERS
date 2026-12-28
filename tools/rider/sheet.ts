// node tools/rider/sheet.ts out.png "<js returning [shots, cols]>" [w] [h] [port] [extra query]
import { chromium } from 'playwright';
const [out, js, w = '1500', h = '1000', port = '5206', extra = ''] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } }), errs: string[] = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 500)); }); p.on('pageerror', (e) => errs.push('PAGE ' + (e.stack ?? e.message).slice(0, 500)));
try { await p.goto(`http://localhost:${port}/tools/rider/view.html?w=${w}&h=${h}${extra}`); await p.waitForFunction(() => (window as any).__ready, null, { timeout: 30000 }); const log = await p.evaluate(`(async()=>{const r=await (async()=>{${js}})();if(r[2]==="log")return r[0];return await (r[2]==="s"?standing:r[2]==="p"?portraits:r[2]?drivers:sheet)(r[0],r[1])})()`); console.log((log as string[]).join('\n')); await p.screenshot({ path: out }); } catch (e) { errs.push('FAILED ' + (e as Error).message.slice(0, 4000)); }
console.log([...new Set(errs)].slice(0, 8).join('\n') || 'no console errors'); await b.close();
