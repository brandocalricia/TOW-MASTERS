// The graphics test in Settings: stop it half way, run it twice, and check that the chosen level is the one drawn afterwards.
// node tests/browser/bench.ts <port> <outDir> [width] [height] [query]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { NEUTRAL } from '../../src/data/look.ts';
import { LADDER } from '../../src/data/ladder.ts';
const [port = '5207', dir = '.scratch/bench', w = '1440', h = '900', q = ''] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } }), bad: string[] = [], W = (n: number) => p.waitForTimeout(n), shot = (n: string) => p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 86 });
p.on('pageerror', (e) => bad.push('page error: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push('console: ' + m.text().slice(0, 200)); });
const s = newSave(); s.flags = { tutorial: true, intro: true }; s.look = { ...NEUTRAL }; s.settings = { preset: 'medium' }; await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]);
const app = <T>(f: string) => p.evaluate(`(() => { const a = window.__tm.app; return ${f}; })()`) as Promise<T>, drawn = async () => JSON.stringify(await app('a.game.ctx.quality'));
const settled = async (ms = 180000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await app<boolean>("!a.testing && a.state === 'menu' && !a.busy")) return; await W(100); } bad.push('the test never ended'); };
await p.goto(`http://localhost:${port}/?${q}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await p.keyboard.press('Enter'); await W(900); await p.evaluate(() => (document.querySelector('[data-go=settings]') as HTMLElement).click()); await W(900); const before = await drawn(); await shot('0-settings');
const start = async () => { await p.evaluate(() => (document.querySelector('.sets [data-go=bench]') as HTMLElement).click()); await p.waitForFunction(() => /^Testing: /.test(document.querySelector('.testing h2')?.textContent ?? ''), null, { timeout: 420000 }); };
await start(); await W(1500); await shot('1-running'); await p.keyboard.press('Escape'); await W(200); await settled(); await W(900);
if (await drawn() !== before) bad.push('stopping changed the picture settings'); if (await app("a.save.bench") !== null) bad.push('a stopped test was saved'); if (await app("a.top?.name") !== 'settings') bad.push(`after stopping the player is on ${await app("a.top?.name")}`); if (await app("a.v.preset") !== 'medium') bad.push('stopping changed the preset'); await shot('2-stopped');
const t0 = Date.now(); await start(); await p.waitForSelector('.verdict', { timeout: 420000 }); console.log('took', ((Date.now() - t0) / 1000).toFixed(0), 's'); await W(500); await shot('3-result'); console.log(await p.evaluate(() => [...document.querySelectorAll('.lvl')].map((x) => (x as HTMLElement).innerText.replace(/\n/g, ' ')).join(' | ')));
await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('.verdict .tm-btn')].find((x) => x.textContent === 'Test again')!.click()); await p.waitForSelector('.testing', { timeout: 10000 }); await p.waitForSelector('.verdict', { timeout: 420000 }); await W(300);
await p.keyboard.press('Enter'); await settled(); await W(1200); const r = await app<{ rung: number; name: string; use: boolean }>('a.save.bench'); console.log('chosen', r.name); if (await app("a.v.preset") !== 'auto') bad.push('Use these settings does not switch to Automatic');
if (await drawn() !== JSON.stringify(LADDER[r.rung].q)) bad.push(`drawn ${await drawn()}, chosen ${r.name}`); await shot('4-after'); await p.evaluate(() => (window as any).__tm.app.play({})); await W(6000); if (await drawn() !== JSON.stringify(LADDER[r.rung].q)) bad.push('the run is drawn with other settings'); await p.evaluate(() => (window as any).__tm.app.persist(true));
await p.reload(); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); if (await drawn() !== JSON.stringify(LADDER[r.rung].q)) bad.push('after a reload the picture has other settings');
console.log(bad.length ? [...new Set(bad)].join('\n') : 'benchmark ok'); await b.close(); process.exit(bad.length ? 1 : 0);
