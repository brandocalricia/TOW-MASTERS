// Release check in real Chrome: every map loads, every menu opens by keyboard, phones get their page, nothing logs an error. Exit code 1 on any problem.
// node tools/checks/browser.ts [port of a running server] [part]. Without a port it serves dist/ itself.
// Parts: menus, switch, extras, solid, shaders or map names with commas. Parts can run side by side when the machine is quiet (above a load of about 30 pages time out); without a part everything runs.
import { chromium, type BrowserContextOptions, type Page } from 'playwright';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { walk } from '../../tests/browser/walk.ts';
import { switching } from '../../tests/browser/switching.ts';
import { solid } from '../../tests/browser/solid.ts';
import { MAP_ORDER } from '../../src/data/maps.ts';

const DIR = 'docs/shots/check', given = process.argv[2], part = process.argv[3], want = part?.split(','); mkdirSync(DIR, { recursive: true }); let server: ChildProcess | null = null; const port = given ?? '5311';
if (!given) { if (!existsSync('dist/index.html')) { console.log('FAIL  dist/ is missing, run npm run build first'); process.exit(1); } server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', port, '--strictPort'], { stdio: 'ignore' }); for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 150)); } }
const URL0 = `http://localhost:${port}/`, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), out: { name: string; bad: string[] }[] = [];
/** Runs one check on its own page and collects everything the page complains about. */
async function on(name: string, o: BrowserContextOptions, f: (p: Page) => Promise<string[]>) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o }), p = await c.newPage(), bad: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') bad.push('console: ' + m.text().slice(0, 300)); }); p.on('pageerror', (e) => bad.push('error: ' + e.message.slice(0, 300))); p.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) bad.push('missing: ' + r.url()); }); p.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()}: ${r.url()}`); });
  try { bad.push(...(await f(p))); } catch (e) { bad.push('crashed: ' + (e as Error).message.slice(0, 300)); } await c.close(); out.push({ name, bad }); console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name}${bad.length ? '\n      ' + [...new Set(bad)].slice(0, 12).join('\n      ') : ''}`);
}
const pic = (p: Page, n: string) => p.screenshot({ path: `${DIR}/${n}.jpg`, type: 'jpeg', quality: 80 }).then(() => {});
const maps = async () => { for (const m of MAP_ORDER.filter((x) => !want || want.includes(x))) await on(`map ${m}`, {}, async (p) => { await p.goto(`${URL0}?map=${m}&bot=strong&gear=end`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await p.waitForFunction(() => (window as any).__tm.game.sim.distance > 60, null, { timeout: 40000 }).catch(() => {}); await pic(p, 'map-' + m); const d = await p.evaluate(async () => { const t = (window as any).__tm; let lit = 0; for (let n = 0; n < 60; n++) { lit = Math.max(lit, t.game.renderer.info.render.drawCalls); await new Promise(requestAnimationFrame); } /* a fast screen calls several times for a picture, and the count starts at 0 each time */ return { d: t.game.sim.distance as number, lit }; }); return [d.d < 10 ? 'the boat did not move' : '', d.lit < 2 ? 'nothing is drawn' : ''].filter(Boolean); }); };
const menus = () => on('keyboard walk through every menu', {}, (p) => walk(p, URL0, (n) => pic(p, n)));
const quick = () => on('quick changes of page, preset and window size', {}, (p) => switching(p, URL0));
const extras = async () => {
  await on('phones get a friendly page', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (p) => { await p.goto(URL0); await p.waitForFunction(() => (window as any).__tm?.ready); await pic(p, 'phone'); return (await p.locator('.phone h1').isVisible()) ? [] : ['the phone page did not show']; });
  await on('older graphics fallback', {}, async (p) => { await p.goto(`${URL0}?gl=1`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await p.waitForTimeout(800); await pic(p, 'webgl'); return []; });
};
const solids = () => on('nothing solid is invisible', {}, (p) => solid(p, URL0, [...MAP_ORDER])).then(() => on('nothing solid is invisible when shaders take 20 s each', {}, (p) => solid(p, URL0, ['pine'], 20000)));
const recorded = () => { const r = spawnSync('node', ['tools/shaders.ts', port, '--check'], { encoding: 'utf8' }), bad = r.status === 0 ? [] : (r.stdout + r.stderr).trim().split('\n').filter((l) => !l.startsWith('PASS')); out.push({ name: 'recorded shaders', bad }); console.log(`${bad.length ? 'FAIL' : 'PASS'}  recorded shaders fit the game${bad.length ? '\n      ' + bad.slice(0, 9).join('\n      ') : ''}`); };
for (const w of want ?? []) if (!['menus', 'switch', 'extras', 'solid', 'shaders', ...MAP_ORDER].includes(w)) { console.log(`FAIL  unknown part ${w}`); process.exit(1); }
await Promise.all([!want || want.includes('menus') ? menus().then(() => (!want || want.includes('switch') ? quick() : undefined)) : want.includes('switch') ? quick() : null, maps().then(() => (!want || want.includes('extras') ? extras() : undefined))]); if (!want || want.includes('solid')) await solids(); await b.close(); if (!want || want.includes('shaders')) recorded(); /* alone, after everything else */ server?.kill(); const n = out.filter((o) => o.bad.length).length; console.log(`${out.length - n} of ${out.length} browser checks passed`); process.exit(n ? 1 : 0);
