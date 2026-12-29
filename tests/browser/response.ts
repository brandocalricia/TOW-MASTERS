// How fast every page and control answers: real keys and clicks on the BUILT game (npm run build, vite preview), with the processor as it is and four times slower.
// first = key to the first changed picture, page = key to the new page being on screen, block = longest stretch in which nothing else could happen.
// Exit code 1, at the processor's own speed only: the middle of the rounds later than 100 ms (50 ms for the next row of a list), anything ever later than 250 ms, a standstill of
// more than 50 ms in the middle or 150 ms at worst, a page that never changes, or fewer than half of the entries measured. The star in the table is stricter: it marks any standstill over 50 ms.
// node tests/browser/response.ts [port] [slowdowns, 1,4] [json file to write] [only names with this text]
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { NEUTRAL } from '../../src/data/look.ts';
import { GOALS } from '../../src/data/goals.ts';
import { CLOTHES } from '../../src/data/cosmetics-shop.ts';
const [port = '5311', slow = '1,4', file = '', only = ''] = process.argv.slice(2), ROUNDS = Number(process.env.ROUNDS ?? 3);
interface Hit { first: number; page: number; block: number; }
interface Line { name: string; page: boolean; hits: Hit[]; }
const s = newSave(); s.flags = { tutorial: true, intro: true }; s.look = { ...NEUTRAL }; s.goals = GOALS.slice(0, 30).map((g) => g.id); s.bucks = 900000; s.sponsor = 99; s.cosmetics.push(...CLOTHES.filter((i) => i.wear !== 'eyes').map((i) => i.id).filter((id) => !s.cosmetics.includes(id))); // so the buying below meets glasses that are still for sale
 s.settings = { replay: false as never };
const watch = `(() => {
  const w = window.__resp = { t: 0, first: 0, page: 0, tasks: [], name: '', armed: false };
  const paint = (k) => { if (w[k]) return; w[k] = -1; requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => { w[k] = performance.now(); }; c.port2.postMessage(0); }); };
  const start = (e) => { if (w.armed) { w.armed = false; w.t = e.timeStamp; } };
  for (const n of ['keydown', 'pointerdown', 'input']) window.addEventListener(n, start, true);
  const seen = () => { if (!w.t) return; paint('first'); const top = window.__tm?.app?.top; if (!top || top.name !== w.name || w.any) paint('page'); };
  const go = () => { const o = new MutationObserver((l) => { if (l.some((m) => { const n = m.target.nodeType === 1 ? m.target : m.target.parentElement; return n && !n.closest('.hud,[data-live]') && n.tagName !== 'CANVAS'; })) seen(); }); o.observe(document.getElementById('ui'), { subtree: true, childList: true, attributes: true, characterData: true }); };
  document.addEventListener('focusin', seen, true); document.addEventListener('scroll', seen, true); if (document.getElementById('ui')) go(); else document.addEventListener('DOMContentLoaded', go);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) w.tasks.push([e.startTime, e.duration]); }).observe({ type: 'longtask' });
})()`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), load0 = loadavg()[0], all: Record<string, Line[]> = {}, bad: string[] = [], idle: Record<string, [number, number]> = {};
for (const rate of slow.split(',').map(Number)) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage(), cdp = await c.newCDPSession(p); p.on('pageerror', (e) => bad.push('page error: ' + e.message));
  await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]); await p.addInitScript(watch);
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready && !document.getElementById('boot'), null, { timeout: 150000 }); await p.waitForTimeout(2500); await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const lines: Line[] = (all[rate] = []), W = (n: number) => p.waitForTimeout(n), top = () => p.evaluate(() => (window as any).__tm.app.top?.name as string | undefined);
  const hit = async (name: string, act: () => Promise<unknown>, page = false, settle = 450) => {
    if (only && !name.includes(only) && !page) { await act(); await W(60); return; } await p.evaluate((pg) => { const w = (window as any).__resp; Object.assign(w, { t: 0, first: 0, page: 0, armed: true, any: !pg, name: (window as any).__tm.app.top?.name ?? '' }); }, page); await act();
    if (page) await p.waitForFunction(() => (window as any).__resp.page > 0, null, { timeout: 8000 }).catch(() => bad.push(`${name}: the page never changed`)); await W(settle);
    const r = await p.evaluate((until) => { const w = (window as any).__resp, l = w.tasks.filter(([t, d]: number[]) => t + d > w.t && t < w.t + until).map((x: number[]) => x[1]); return { t: w.t, first: w.first - w.t, page: w.page - w.t, block: Math.max(0, ...l) }; }, settle + 300);
    if (!r.t || r.first < 0) { bad.push(`${name}: nothing changed`); return; } let L = lines.find((x) => x.name === name); if (!L) lines.push((L = { name, page, hits: [] })); L.hits.push(r);
  };
  const key = (k: string) => () => p.keyboard.press(k), click = (q: string) => async () => { const o = await p.locator(q).first().boundingBox(); if (!o) { bad.push('not there: ' + q); return; } await p.mouse.click(o.x + o.width / 2, o.y + o.height / 2); };
  const focus = async (q: string) => { await p.evaluate((x) => (document.querySelector(x) as HTMLElement | null)?.focus(), q); await W(250); }, still = async (name: string) => { const f = await p.evaluate(() => new Promise<[number, number]>((ok) => { const l: number[] = []; let t = performance.now(); const step = () => { const n = performance.now(); l.push(n - t); t = n; if (l.length < 60) requestAnimationFrame(step); else { l.sort((x, y) => x - y); ok([l[30], l[57]]); } }; requestAnimationFrame(step); })); idle[`${rate}x ${name}`] = f; };
  const open = async (id: string, name = id) => { await focus(`[data-go=${id}]`); await hit('open ' + name, key('Enter'), true, 900); }, back = async (name: string) => { await hit('back from ' + name, key('Escape'), true, 700); };
  await p.keyboard.press('Enter'); await p.waitForFunction(() => (window as any).__tm.app.top?.name === 'menu'); await W(900); await still('menu');
  for (let r = 0; r < ROUNDS; r++) {
    await hit('menu: next row', key('ArrowDown')); await hit('menu: row under the mouse', () => p.mouse.move(200 + r, 420 + r * 40).then(() => p.keyboard.press('ArrowDown')));
    await open('play'); if (!r) await still('play'); await focus('[data-id=map]'); await hit('play: other map', key('ArrowRight')); await hit('play: next row', key('ArrowDown')); await back('play');
    await open('garage'); if (!r) await still('garage'); await hit('garage: next piece', key('ArrowDown')); await hit('garage: next kind', key('ArrowRight')); await hit('garage: next piece (long list)', key('ArrowDown')); await hit('garage: tab', click('[data-tab=clothes]')); await hit('garage: kind', click('[data-pick=eyes]')); await hit('garage: next piece', key('ArrowDown')); await hit('garage: filter', key('f')); for (let i = 0; i < 3; i++) await key('f')();
    await W(300); for (let i = 0; i <= r + 1; i++) await key('ArrowDown')(); await W(500); await hit('garage: buy, first Enter', key('Enter')); await hit('garage: buy, second Enter', key('Enter')); await hit('garage: boats', click('[data-tab=boats]')); await hit('garage: next boat', key('ArrowDown'), false, 900); await back('garage');
    await open('character'); if (!r) await still('character'); const slider = p.locator('.tm-screen input[type=range], .tm-screen [data-adjust]').first(); if (await slider.count()) { await slider.focus(); await W(200); await hit('character: slider', key('ArrowRight')); } const tab = '#tmc-Clothes'; await hit('character: clothes', click(tab)); await hit('character: clothes kind', click('[data-kind=head]')); await hit('character: put on', async () => { const o = p.locator('.tm-screen .tm-grid button:visible'); await o.nth(1 + r).click(); }); await hit('character: Esc asks', key('Escape')); await hit('back from character', key('Enter'), true, 700); if ((await top()) !== 'menu') bad.push('stuck in character: ' + (await top()));
    await open('book'); if (!r) await still('book'); await hit('book: next trick', key('ArrowDown')); await back('book'); if ((await top()) !== 'menu') { bad.push('not back in the menu: ' + (await top())); }
    await open('goals'); await hit('goals: next', key('ArrowDown')); await back('goals');
    await open('music'); if (!r) await still('music'); await hit('music: next row', key('ArrowDown')); await p.keyboard.press('Slash'); await W(200); if (await p.evaluate(() => document.activeElement?.tagName) !== 'INPUT') await p.locator('.tm-screen input').first().focus(); await hit('music: search, a letter', key('a')); await hit('music: search, second letter', key('r')); await key('Backspace')(); await key('Backspace')(); await W(300); await p.evaluate(() => (document.activeElement as HTMLElement).blur()); for (let i = 0; i < 4 && (await top()) === 'music'; i++) { if (i) await W(300); await hit('back from music', key('Escape'), false, 700); } if ((await top()) !== 'menu') bad.push('stuck in music');
    await open('settings'); if (!r) await still('settings'); await hit('settings: section', key('ArrowDown')); await hit('settings: section audio', click('[data-sec=audio]')); await hit('settings: slider step', key('ArrowRight')); await hit('settings: slider step', key('ArrowLeft')); await hit('settings: next row', key('ArrowDown')); await hit('settings: section graphics', click('[data-sec=graphics]')); await hit('settings: section hud', click('[data-sec=hud]')); await hit('settings: toggle', key('Enter')); await key('Enter')(); await W(200); await back('settings');
  }
  await focus('[data-go=play]'); await key('Enter')(); await W(1200); await p.evaluate(() => { (window as any).__tm.app.play({}); }); await p.waitForFunction(() => (window as any).__tm.app.state === 'run', null, { timeout: 90000 }); await W(2500);
  for (let r = 0; r < ROUNDS; r++) {
    await p.waitForFunction(() => (window as any).__tm.app.state === 'run', null, { timeout: 30000 }); await hit('ride: pause', key('Escape'), true, 600); if ((await top()) !== 'pause') { bad.push('no pause menu: ' + (await top())); break; } if (!r) await still('pause'); await hit('pause: next row', key('ArrowDown')); await focus('[data-id=subs]'); await hit('pause: subtitles', key('Enter')); await key('Enter')();
    await focus('[data-go=resume]'); await hit('pause: close', key('Enter'), true, 700); await W(400);
    if (await p.evaluate(() => (window as any).__tm.app.state !== 'run')) { await p.evaluate(() => (window as any).__tm.app.restart?.()); await W(1500); }
  }
  await c.close();
}
await b.close();
const med = (l: number[]) => [...l].sort((x, y) => x - y)[l.length >> 1], n = (x: number) => String(Math.round(x)).padStart(5), rates = Object.keys(all), names = [...new Set(rates.flatMap((r) => all[r].map((l) => l.name)))]; let over = 0; const fail: string[] = [];
console.log('ms, middle of the rounds / worst'.padEnd(34) + rates.map((r) => `| ${r}x first    page   block  `).join(''));
for (const name of names) { let t = name.padEnd(34); for (const r of rates) { const l = all[r].find((x) => x.name === name); if (!l) { t += '|      -'; continue; } const f = l.hits.map((x) => x.first), g = l.hits.map((x) => x.page), k = l.hits.map((x) => x.block), goal = /next/.test(name) ? 50 : 100, late = med(l.page ? g : f) > goal || Math.max(...k) > 50; if (late) over++; if (r === '1') { const m = med(l.page ? g : f), worst = Math.max(...(l.page ? g : f)), stop = Math.max(...k); if (m > goal || worst > 250) fail.push(`${name}: answered after ${Math.round(m)} ms, at worst ${Math.round(worst)} (goal ${goal})`); if (med(k) > 50 || stop > 150) fail.push(`${name}: the page stood still for ${Math.round(med(k))} ms, at worst ${Math.round(stop)}`); } t += `|${n(med(f))}/${n(Math.max(...f)).trim().padEnd(5)}${l.page ? n(med(g)) : '     '} ${n(med(k))}/${n(Math.max(...k)).trim().padEnd(4)}${late ? '*' : ' '}`; } console.log(t); }
console.log('\nstanding still, time per picture (middle / slow):', Object.entries(idle).map(([k, v]) => `${k} ${v.map((x) => x.toFixed(0)).join('/')}`).join(', ')); console.log(`load of the computer ${load0.toFixed(0)} before, ${loadavg()[0].toFixed(0)} after (over about 15 the numbers say little)`); console.log(`${over} entries over the goal (*)`); fail.push(...new Set(bad)); if (!only && names.length < 30) fail.push(`only ${names.length} things were measured`); console.log(fail.length ? fail.map((x) => 'FAIL  ' + x).join('\n') : 'every answer in time');
if (file) writeFileSync(file, JSON.stringify({ when: new Date().toISOString(), all, idle, bad, load: [load0, loadavg()[0]] }));
process.exitCode = fail.length ? 1 : 0;
