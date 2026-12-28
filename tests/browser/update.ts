// A new version goes online while the game is open: files of the old one are gone. The page must load again once, and never in a loop or during a run.
//   node tests/browser/update.ts [port]   (a built version)
import { chromium } from 'playwright';
const port = process.argv[2] ?? '4200', url = `http://localhost:${port}/`, bad: string[] = [];
const t0 = Date.now(), step = (x: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s ${x}`);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--mute-audio'] });
setTimeout(() => { console.log('gave up after 100 s'); process.exit(2); }, 100000).unref();
// 1. the style sheet is missing at the very start, the first time only
{ const p = await b.newPage(); let loads = 0, gone = true; p.on('load', () => loads++); await p.route('**/assets/index-*.css', (r) => { if (!gone) return r.continue(); gone = false; return r.fulfill({ status: 404, body: '' }); });
  await p.goto(url); await p.waitForTimeout(3500); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 45000 }).catch(() => bad.push('did not start after a missing style sheet')); step(`style sheet, loaded ${loads} times`); if (loads !== 2) bad.push(`style sheet missing once: loaded ${loads} times, not 2`); await p.close(); }
// 2. a later part stays missing: one reload from the menu, then no loop; nothing during a run
{ const p = await b.newPage(); let loads = 0; p.on('load', () => loads++); await p.goto(url); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 45000 }); const fire = () => p.evaluate(() => { window.dispatchEvent(new Event('vite:preloadError', { cancelable: true })); });
  await p.evaluate(() => { const a = (window as any).__tm.app; a.play({ free: true }); }); await p.waitForFunction(() => (window as any).__tm.app.state === 'run', null, { timeout: 45000 }); step('in a run'); await fire(); await p.waitForTimeout(800); if (loads !== 1) bad.push('reloaded during a run');
  await p.evaluate(() => (window as any).__tm.app.toMenu()); await p.waitForFunction(() => (window as any).__tm.app.state === 'menu', null, { timeout: 30000 }); step('in the menu'); await fire(); await p.waitForTimeout(1500); if (loads !== 2) bad.push(`from the menu: loaded ${loads} times, not 2`);
  await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 45000 }); await fire(); await p.waitForTimeout(1500); if (loads !== 2) bad.push('reloads in a loop'); }
console.log(bad.length ? bad.join('\n') : 'update ok'); await b.close(); process.exit(bad.length ? 1 : 0);
