// Pictures of every screen. node tests/browser/ui-shots.ts <outDir> <port> <width> <height> [name,name] ["extra query"]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { newSave, newLevels, SAVE_KEY } from '../../src/game/save.ts';
const [dir = '.scratch/ui', port = '5207', w = '1440', hh = '900', only = '', extra = ''] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
export function richSave() { const s = newSave(); s.bucks = 4260; s.rides.push('slalom', 'trickskis', 'kneeboard', 'beginnerboard'); s.boats.bowrider = { ...newLevels(), ballast: 2, engine: 1 }; s.pick.ride = 'beginnerboard'; s.pick.boat = 'bowrider'; s.drivers.push('randy'); s.goals = ['pine1', 'pine2', 'pine4', 'pine5', 'pine7', 'coral1', 'coral7']; s.items.pine = [0, 2, 3]; s.areas = ['Lantern Cove']; s.seen = ['breach']; for (const [id, n, best] of [['fs180', 12, 240], ['bs180', 9, 210], ['fs360', 5, 610], ['front', 3, 720], ['indy', 14, 380], ['tail', 2, 300], ['rail', 4, 520]] as [string, number, number][]) s.book[id] = { n, best, paid: true }; s.pins = ['bs360', 'nose']; s.records = { pine: { score: 41200, combo: 9100, air: 1.8, runs: 9 }, coral: { score: 18000, combo: 3000, air: 1.7, runs: 3 } }; s.recent = [{ map: 'coral', ride: 'kneeboard' }]; s.flags = { tutorial: true, intro: true }; return s; }
const J = {
  title: '', first: `a.save.flags.intro=false; press('Enter')`, menu: `press('Enter')`, play: `menu(); go('play')`, free: `menu(); go('free')`, garage: `menu(); go('garage')`, boats: `menu(); go('garage'); W(500); click('[data-tab=boats]'); W(100); focus('[data-row="bowrider.tower"]')`, clothes: `menu(); go('garage'); W(500); click('[data-tab=clothes]'); W(100)`, colours: `menu(); go('garage'); W(500); click('[data-tab=colours]')`,
  book: `menu(); go('book'); W(400); focus('[data-row=cork360]')`, goals: `menu(); go('goals')`, secrets: `menu(); go('goals'); W(400); focus('[data-tab=secrets]')`, music: `menu(); go('music')`, character: `menu(); go('character')`, credits: `menu(); go('credits')`,
  graphics: `menu(); go('settings')`, controls: `menu(); go('settings'); W(400); focus('[data-sec=controls]')`, access: `menu(); go('settings'); W(400); focus('[data-sec=access]')`, data: `menu(); go('settings'); W(400); focus('[data-sec=data]')`, move: `menu(); go('settings'); W(400); focus('[data-sec=hud]'); W(50); click('[data-go=move]')`,
  bigText: `a.set('text','1.3'); a.set('contrast',true); menu(); go('garage'); W(1500)`, bigPlay: `a.set('text','1.3'); a.set('contrast',true); menu(); go('goals')`, bigResults: `a.set('text','1.3'); a.set('palette','rg'); menu(); a.play({}); W(900); bot(40); fall(); skip(3.3); W(100); press('Space')`,
  run: `menu(); a.play({}); W(900); bot(9)`, tutorial: `menu(); a.play({tutorial:true}); W(900); skip(2)`, tryit: `menu(); a.play({trick:'cork360'}); W(900); skip(2)`, pause: `menu(); a.play({}); W(900); bot(20); a.pause()`,
  replay: `menu(); a.play({}); W(900); bot(45); fall(); skip(3.3); skip(1.5)`, results: `menu(); a.play({}); W(900); bot(70); fall(); skip(3.3); W(100); press('Space')`,
} as Record<string, string>;
const names = only ? only.split(',') : Object.keys(J), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), errs = new Set<string>();
const shoot = async (list: string[]) => {
  const c = await b.newContext({ viewport: { width: +w, height: +hh } }), p = await c.newPage(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.add(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.add('PAGE ' + e.message + (e.stack ?? '').slice(0, 300)));
  await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(richSave())]);
  for (const n of list) {
    try {
      await p.goto(`http://localhost:${port}/?${extra}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 60000 });
      await p.evaluate(async (code) => {
        const t = (window as any).__tm, a = t.app, W = (ms: number) => new Promise((r) => setTimeout(r, ms)), q = (s: string) => document.querySelector(s) as HTMLElement; void a;
        const F: Record<string, unknown> = { a, W, press: async (k: string) => { window.dispatchEvent(new KeyboardEvent('keydown', { code: k, bubbles: true })); await W(450); }, focus: (s: string) => q(s).focus(), click: (s: string) => q(s).click(), go: async (id: string) => { q(`[data-go=${id}]`).click(); await W(450); }, menu: async () => { (F.press as any)('Enter'); await W(500); }, skip: (s: number) => t.skip(s), bot: (s: number) => { a.game.autopilot(true, 'strong'); t.skip(s, 'run'); }, fall: () => { if (a.state === 'run') a.game.sim.fall('landing', ''); a.tick(1 / 60); } };
        const fn = new Function(...Object.keys(F), `return (async()=>{${code.replace(/(^|; )(W|press|go|menu|skip|bot)\(/g, '$1await $2(')}})()`); await fn(...Object.values(F));
      }, J[n]); await p.waitForTimeout(['garage', 'boats', 'book', 'clothes', 'colours'].includes(n) ? 3200 : 900); await p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 88 });
    } catch (e) { errs.add(`${n}: ${(e as Error).message.slice(0, 300)}`); }
  } await c.close();
};
await Promise.all([0, 1].map((k) => shoot(names.filter((_, i) => i % 2 === k)))); console.log([...errs].join('\n') || 'no console errors'); await b.close();
