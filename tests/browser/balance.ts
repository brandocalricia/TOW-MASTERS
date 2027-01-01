// The balance meter: a wobble shows at once, points to the key that saves it, pressing that key saves the rider, pressing nothing ends in the water; it also works on rails and can be switched off.
// node tests/browser/balance.ts <port> [folder for pictures]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { NEUTRAL } from '../../src/data/look.ts';
const [port = '5207', dir = '.scratch/balance'] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), bad: string[] = [], W = (n: number) => p.waitForTimeout(n); mkdirSync(dir, { recursive: true });
p.on('pageerror', (e) => bad.push('page error: ' + e.message)); const s = newSave(); s.flags = { tutorial: true, intro: true }; s.look = { ...NEUTRAL }; s.settings = { autoPause: false, replay: false };
await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]);
const need = (ok: boolean, what: string) => { if (!ok) bad.push(what); }, shot = (n: string) => p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 85 });
const see = () => p.evaluate(() => { const a = (window as any).__tm.app, e = a.hud.part('balance') as HTMLElement, m = a.game.sim; return { on: getComputedStyle(e).display !== 'none' && Number(e.style.opacity) > 0.9, word: e.querySelector('.word')!.textContent ?? '', now: e.querySelector('.key.now')?.textContent ?? '', mode: m.mode as string, wobble: m.wobble as number, dir: m.wobbleDir as number }; });
/** Calm water, nothing in the way, and a wobble to one side. */
const tip = (side: number, k = 0.3) => p.evaluate(([side, k]) => { const m = (window as any).__tm.app.game.sim; m.wobble = k; m.wobbleDir = side; m.wobbleT = 0; }, [side, k]);
const ride = async () => { await p.evaluate(() => (window as any).__tm.app.play({})); await p.waitForFunction(() => { const a = (window as any).__tm.app; return a.state === 'run' && a.game.sim.mode === 'water'; }, null, { timeout: 60000 }); await W(1500); };
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await ride();
need(!(await see()).on, 'the meter shows while nothing wobbles');
for (const side of [1, -1]) { await tip(side); await W(120); const q = await see(), key = side > 0 ? 'a' : 'd'; need(q.on && q.word.includes('Wobble') && q.now.toLowerCase() === key, `tipping ${side > 0 ? 'right' : 'left'}: ${JSON.stringify(q)}`); await shot(side > 0 ? 'right' : 'left'); const t0 = await p.evaluate(() => (window as any).__tm.app.game.sim.t); await p.keyboard.down(key); await p.waitForFunction((t0) => { const m = (window as any).__tm.app.game.sim; return m.wobble === 0 || m.mode === 'fall' || m.t - t0 > 0.6; }, t0); await W(60); const r = await see(); /* in the game's own time: a busy computer runs it slower */ await p.keyboard.up(key); need(r.wobble === 0 && r.mode === 'water' && r.word === 'Saved!', `the shown key did not save: ${JSON.stringify(r)}`); await W(900); need(!(await see()).on, 'the meter stays after the save'); }
await p.evaluate(() => { const a = (window as any).__tm.app, m = a.game.sim; m.mode = 'rail'; m.railB = 0.5; a.hud.tick({ dt: 0.016 }, a.game.score, m, true); (window as any).__rail = [a.hud.part('balance').querySelector('.word').textContent, a.hud.part('balance').querySelector('.key.now')?.textContent]; m.mode = 'water'; m.railB = 0; });
const rail = await p.evaluate(() => (window as any).__rail as string[]); need(/Lean back/.test(rail[0]) && rail[1]?.toLowerCase() === 'a', `rail: ${rail}`); await W(900);
await tip(1, 0.6); await W(200); await shot('danger'); await W(1300); need(['fall'].includes((await see()).mode) || await p.evaluate(() => (window as any).__tm.app.state !== 'run'), 'a wobble nobody saves does not end in the water');
await p.evaluate(() => (window as any).__tm.app.set('h.balance', false)); need(!(await see()).on, 'the meter cannot be switched off');
console.log(bad.length ? [...new Set(bad)].map((x) => 'FAIL  ' + x).join('\n') : 'balance meter ok'); await b.close(); process.exit(bad.length ? 1 : 0);
