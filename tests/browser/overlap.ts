// No text over text: every page and the riding display, first at the hardest setting (largest text, strong contrast, display at 145 %, 1280 x 720), then at normal ones.
// node tests/browser/overlap.ts <port> <outDir> [big|wide|plain] [page,page]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { newLevels, newSave, SAVE_KEY } from '../../src/game/save.ts';
import { NEUTRAL } from '../../src/data/look.ts';
const [port = '5207', dir = '.scratch/overlap', which = '', only = ''] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const MODES: Record<string, { w: number; h: number; set: Record<string, unknown> }> = {
  big: { w: 1280, h: 720, set: { text: '1.3', contrast: true, hudSize: 1.45, subSize: 1.35, fps: true } }, wide: { w: 1280, h: 720, set: { hudSize: 1.5, fps: true } }, plain: { w: 1440, h: 900, set: {} },
};
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), bad: string[] = [];
/** Runs in the page: pairs of texts that lie on each other. Every line of text counts with the height of its letters, cut to what its boxes let through. */
const find = `window.__over = (root) => {
  const out = [], runs = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode()); ) {
    const text = n.data.trim(), el = n.parentElement; if (!text || el.closest('script,style,[inert],option')) continue; let o = 1, clip = [0, 0, innerWidth, innerHeight], hide = false;
    for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); o *= Number(c.opacity); if (c.display === 'none' || (e === el && c.visibility !== 'visible')) hide = true; if (e !== document.body && e !== document.documentElement && c.overflow !== 'visible') { const r = e.getBoundingClientRect(); clip = [Math.max(clip[0], r.left), Math.max(clip[1], r.top), Math.min(clip[2], r.right), Math.min(clip[3], r.bottom)]; } }
    if (hide || o < 0.08) continue; const g = document.createRange(); g.selectNodeContents(n);
    for (const r of g.getClientRects()) { const pad = r.height * 0.2, a = [Math.max(clip[0], r.left), Math.max(clip[1], r.top + pad), Math.min(clip[2], r.right), Math.min(clip[3], r.bottom - pad)]; if (a[2] - a[0] > 2 && a[3] - a[1] > 2) runs.push({ a, el, n, text: text.slice(0, 32) }); }
  }
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) { const p = runs[i], q = runs[j]; if (p.n === q.n) continue; const w = Math.min(p.a[2], q.a[2]) - Math.max(p.a[0], q.a[0]), h = Math.min(p.a[3], q.a[3]) - Math.max(p.a[1], q.a[1]); if (w > 3 && h > 3) out.push('"' + p.text + '" / "' + q.text + '" ' + Math.round(w) + 'x' + Math.round(h)); }
  return [...new Set(out)];
};
/** The parts of the riding display against each other, as whole boxes. */
window.__parts = (root) => {
  const l = [...root.children].filter((e) => { const c = getComputedStyle(e); return c.display !== 'none' && Number(c.opacity) > 0.08 && e.textContent.trim(); }).map((e) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of [e, ...e.querySelectorAll('*')]) { if (q === e && e.children.length) continue; const r = q.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); } return { n: e.className, a: [x0, y0, x1, y1] }; }), out = [];
  for (let i = 0; i < l.length; i++) { const p = l[i]; if (p.a[0] < -2 || p.a[1] < -2 || p.a[2] > innerWidth + 2 || p.a[3] > innerHeight + 2) out.push(p.n + ' leaves the window'); for (let j = i + 1; j < l.length; j++) { const q = l[j], w = Math.min(p.a[2], q.a[2]) - Math.max(p.a[0], q.a[0]), h = Math.min(p.a[3], q.a[3]) - Math.max(p.a[1], q.a[1]); if (w > 2 && h > 2) out.push(p.n + ' over ' + q.n + ' ' + Math.round(w) + 'x' + Math.round(h)); } }
  return out;
};`;
const s = newSave(); s.flags = { tutorial: true, intro: true }; s.look = { ...NEUTRAL }; s.bucks = 128460; s.pins = ['fs360', 'indy', 'cork360']; s.goals = ['pine1', 'pine2', 'pine4', 'coral1']; s.rides.push('slalom', 'beginnerboard'); s.boats.bowrider = { ...newLevels(), ballast: 2 }; s.pick.ride = 'beginnerboard'; s.pick.boat = 'bowrider'; s.areas = ['Lantern Cove'];
for (const [mode, m] of Object.entries(MODES)) {
  if (which && which !== mode) continue; const c = await b.newContext({ viewport: { width: m.w, height: m.h } }), p = await c.newPage(); p.on('pageerror', (e) => bad.push(`${mode}: page error ${e.message}`)); await p.addInitScript(find);
  await p.addInitScript(([k, v]) => { if (!sessionStorage.getItem('put')) { localStorage.setItem(k, v); sessionStorage.setItem('put', '1'); } (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify({ ...s, settings: m.set })]);
  const W = (n: number) => p.waitForTimeout(n), look = async (name: string, hud = false) => { const l = await p.evaluate((h) => { const w = window as any, a = w.__tm.app; return h ? [...w.__over(a.hud.root), ...w.__parts(a.hud.root)] : w.__over(a.top.el); }, hud); for (const x of l) bad.push(`${mode} ${name}: ${x}`); await p.screenshot({ path: `${dir}/${mode}-${name}.jpg`, type: 'jpeg', quality: 86 }); console.log(`${mode} ${name}: ${l.length || 'clean'}`); };
  const wants = (n: string) => !only || only.split(',').includes(n), go = (id: string) => p.evaluate((i) => (document.querySelector(`[data-go=${i}]`) as HTMLElement).click(), id), back = async () => { await p.evaluate(() => (window as any).__tm.app.back()); await W(500); };
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready && !document.getElementById('boot'), null, { timeout: 150000 }); if (wants('title')) await look('title'); await p.keyboard.press('Enter'); await W(900); if (wants('menu')) await look('menu');
  for (const id of ['play', 'free', 'garage', 'goals', 'book', 'music', 'settings', 'credits']) { if (!wants(id)) continue; await go(id); await W(1300); const n = await p.evaluate(() => (window as any).__tm.app.top.el.querySelectorAll('[role=tab],[data-sec],button[data-tab]').length); await look(id); for (let i = 1; i < Math.min(n, 13); i++) { await p.keyboard.press('KeyE'); await W(350); await look(`${id}-${i}`); } await back(); }
  if (wants('character')) { await go('character'); await p.waitForFunction(() => document.querySelector('#tmc-done'), null, { timeout: 60000 }); await W(1500); for (let i = 0; i < 8; i++) { await look(`character-${i}`); await p.keyboard.press('KeyE'); await W(300); } await p.evaluate(() => (window as any).__tm.app.toMenu()); await W(1500); }
  if (wants('hud') || wants('results')) {
    await p.evaluate(() => (window as any).__tm.app.play({})); await p.waitForFunction(() => (window as any).__tm.app.state === 'run', null, { timeout: 90000 }); await W(300); await p.evaluate(() => (window as any).__tm.hold(true));
    // the fullest the display can be: everything at once, long words, a seven-digit score
    await p.evaluate(() => { const a = (window as any).__tm.app, h = a.hud; a.game.score.s.score = 1284750; h.sample(); h.part('score').textContent = '1,284,750'; h.pop('Switch Backside 720 Melon', 'perfect', '+12,480'); h.part('trick').style.opacity = '1'; h.part('trick').style.transform = ''; h.say('Captain Nigel', 'That was the finest piece of seamanship I have witnessed since the great regatta of nineteen seventy four, and I was asleep for most of that one.', 5); h.part('subs').style.opacity = '1'; }); await W(150); await look('hud-full', true);
    const seen: Record<string, number> = {}; const l = await p.evaluate(() => { const w = window as any, t = w.__tm, a = t.app, out: Record<string, number> = {}; a.game.autopilot(true, 'strong'); a.game.sim.fall = () => {}; for (let i = 0; i < 240; i++) { t.skip(0.25, 'run'); for (const x of w.__parts(a.hud.root)) { const k = x.replace(/ \d+x\d+$/, ''); out[k] = Math.max(out[k] ?? 0, 1); } for (const x of w.__over(a.hud.root)) out[x.replace(/ \d+x\d+$/, '').replace(/[\d,]+/g, '#')] = 1; } return out; }); Object.assign(seen, l); for (const x in seen) bad.push(`${mode} ride: ${x}`); console.log(`${mode} a minute of riding: ${Object.keys(seen).length || 'clean'}`); await p.screenshot({ path: `${dir}/${mode}-ride.jpg`, type: 'jpeg', quality: 86 });
    await p.evaluate(() => { const a = (window as any).__tm.app; (window as any).__tm.hold(false); delete a.game.sim.fall; a.pause(); }); await W(700); await look('pause'); await p.evaluate(() => { const a = (window as any).__tm.app; a.resume(true); a.game.bot = null; a.game.sim.fall('solid', 'canoe'); }); await p.waitForFunction(() => ['results', 'replay'].includes((window as any).__tm.app.state), null, { timeout: 30000 }); await W(600); if (await p.evaluate(() => (window as any).__tm.app.state === 'replay')) { await p.keyboard.press('Space'); await W(400); } await p.waitForFunction(() => (window as any).__tm.app.top?.name === 'results', null, { timeout: 20000 }); await W(1400); await look('results');
    if (!/You hit a canoe\./.test(await p.evaluate(() => (document.querySelector('.results') as HTMLElement).innerText))) bad.push(`${mode} results: the reason is missing`); await p.evaluate(() => (window as any).__tm.app.toMenu()); await W(2500);
  }
  if (wants('lesson')) { await p.evaluate(() => (window as any).__tm.app.play({ tutorial: true })); await p.waitForFunction(() => (window as any).__tm.app.state === 'run', null, { timeout: 90000 }); await W(1500); await look('lesson', true); await p.evaluate(() => { const h = (window as any).__tm.app.hud; h.pop('Switch Backside 720 Melon', 'sketchy', 'Let go of the arrow before you land'); h.message('Goal: Busy beaver', '+120 Tow Bucks'); }); await W(500); await look('lesson-trick', true); }
  await c.close();
}
console.log(bad.length ? [...new Set(bad)].join('\n') : 'no text over text'); await b.close(); process.exit(bad.length ? 1 : 0);
