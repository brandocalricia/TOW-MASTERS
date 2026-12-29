// Other riders in the picture, without a network: three ghosts driven by the autopilot ride along (src/game/ghostBots.ts).
//   node tests/browser/ghosts.ts <port of a dev server> [part] : parts: check (default), maps, tricks, modes, near, gl, cost. Contact sheets go to .scratch/ghosts/.
// Exit code 1 on any problem.
import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
const port = process.argv[2] ?? '5231', part = process.argv[3] ?? 'check', DIR = '.scratch/ghosts', W = +(process.argv[4] ?? 960), H = Math.round(W * 0.6), bad: string[] = []; mkdirSync(DIR, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const MAPS = ['pine', 'coral', 'redrock', 'neon', 'glacier', 'sunken', 'storm'], THREE_ = [{ ahead: 9, aside: 5, ride: 'proboard' }, { ahead: 22, aside: -5, ride: 'couch', boat: 'skiff' }, { ahead: 48, aside: 2, ride: 'woodskis', boat: 'offshore', mate: true }];
interface Step { skip?: number; js?: string; name?: string }
async function open(query: string, list: unknown[] = THREE_): Promise<Page> {
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/powerPreference/.test(m.text()))) bad.push(`${query}: ${m.text().slice(0, 400)}`); }); p.on('pageerror', (e) => bad.push(`${query}: PAGE ${(e.stack ?? e.message).slice(0, 500)}`));
  await p.goto(`http://localhost:${port}/?bot=strong&${query}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
  await p.evaluate(async (list) => {
    const t = (window as any).__tm, g = t.game, w = window as any; t.hold(true); const { GhostBots } = await import('/src/game/ghostBots.ts' as string), { SKILLS } = await import('/src/sim/bot.ts' as string), m = g.modules.find((x: any) => x.name === 'ghosts').m;
    w.gb = new GhostBots(g, list, SKILLS.strong); w.gm = m; const u = m.update.bind(m); m.update = (v: any, c: any) => { w.gb.step(v.dt); if (w.gput) w.gput(w.gb, v, c); u(v, c); };
    w.go = async (sec: number) => { const water = g.modules, some = water.filter((x: any) => x.name !== 'water'); g.modules = some; for (let i = 0; i < sec * 60 - 20; i++) g.frame(1 / 60); g.modules = water; for (let i = 0; i < 20; i++) { g.frame(1 / 60); w.gcam?.(g); t.frame.render(g.ctx, g.view); await new Promise((r) => requestAnimationFrame(r)); } };
    w.still = async (n: number) => { for (let i = 0; i < n; i++) { g.timeScale = 0.0001; w.gb.running = false; g.frame(1 / 60); w.gcam?.(g); t.frame.render(g.ctx, g.view); await new Promise((r) => requestAnimationFrame(r)); } g.timeScale = 1; w.gb.running = true; };
    w.before = { draws: t.frame.counts.draws }; await m.prepare(w.gb.ghosts); g.ctx.ghosts = w.gb.ghosts; await w.go(1); await w.still(60);
  }, list as any); return p;
}
async function film(name: string, p: Page, steps: Step[], cols = 3, out: Buffer[] = []): Promise<void> {
  for (const s of steps) { if (s.js) await p.evaluate(`(async()=>{const g=__tm.game,gb=window.gb,ctx=g.ctx;${s.js}})()`); await p.evaluate(async (k) => { const w = window as any; if (k) await w.go(k); await w.still(8); }, s.skip ?? 0); out.push(await p.screenshot()); }
  if (name) await sheet(name, out, cols);
}
async function sheet(name: string, t: Buffer[], cols: number) { await sharp({ create: { width: cols * W, height: Math.ceil(t.length / cols) * H, channels: 3, background: '#111' } }).composite(t.map((input, i) => ({ input, left: (i % cols) * W, top: Math.floor(i / cols) * H }))).png().toFile(`${DIR}/${name}.png`); console.log(`${DIR}/${name}.png`); }
const say = (ok: boolean, what: string) => { console.log(ok ? 'ok   ' : 'BAD  ', what); if (!ok) bad.push(what); };
try {
  if (part === 'check' || part === 'gl') {
    const gl = part === 'gl' ? '&gl=1' : '', p = await open(`map=pine&hour=15${gl}`), look = () => p.evaluate(() => { const w = window as any, m = w.gm, t = w.__tm; return { visible: m.over.mesh.visible, draws: t.frame.counts.draws, tri: t.frame.counts.triangles, bodies: m.all.length, tris: m.all.map((o: any) => [o.body.body.geometry.index.count / 3, o.body.boatCount / 3 | 0]), names: [...document.querySelectorAll('.ghost-name')].filter((e) => (e as HTMLElement).style.display !== 'none').map((e) => e.textContent), share: m.all.map((o: any) => ({ ...o.now })), depth: m.over.mesh.material.depthWrite }; });
    const a = await look(); console.log(JSON.stringify(a)); say(a.bodies === 3 && a.visible, 'three ghosts are drawn'); say(!a.depth, 'they write no depth');
    await film('', p, [{ js: "ctx.others='hidden'", skip: 3 }]); const c = await look(); say(!c.visible && !c.names.length, 'hidden: nothing is drawn, no names'); console.log(`draws with ghosts ${a.draws}, without ${c.draws}`);
    await film('', p, [{ js: "ctx.others='ghost';window.gput=(gb)=>{for(const s of gb.setup)s.ahead=0}", skip: 3 }]); const d = await look(); say(d.share.every((s: any) => s.boat + s.boatLine === 0), 'boats on top of the own one are not drawn'); await p.evaluate(() => { (window as any).gput = null; (window as any).__tm.game.ctx.ghosts = []; }); await film('', p, [{ skip: 1 }]); const e = await look(); say(!e.visible && e.bodies === 0, 'leaving: everything is gone'); await film(part, p, [{ js: "ctx.ghosts=gb.ghosts;gb.setup[0].ahead=9;gb.setup[1].ahead=22;gb.setup[2].ahead=48", skip: 8 }, { skip: 2 }, { skip: 2 }, { skip: 2 }], 2); await p.close();
  }
  if (part === 'maps') { for (const [tag, hour, wx] of [['day', 14, ''], ['night', 23, ''], ['fog', 8, '&weather=fog']] as const) { const out: Buffer[] = []; for (const m of MAPS) { const p = await open(`map=${m}&hour=${hour}${wx}`); await film('', p, [{ skip: 4 }], 1, out); await p.close(); } await sheet('maps-' + tag, out, 3); } }
  if (part === 'modes') { const p = await open('map=coral&hour=15'); await film('modes', p, [{ skip: 2 }, ...['outline', 'solid', 'hidden'].map((m) => ({ js: `ctx.others='${m}';window.__k=0`, skip: 1 })), { js: "ctx.others='ghost';gb.ghosts.forEach(x=>x.stale=true);", skip: 1 }], 2); await p.close(); }
  if (part === 'near') { const p = await open('map=pine&hour=15'); const put = (a: number, s: number) => `gb.setup.forEach((q,i)=>{q.ahead=${a}+i*3;q.aside=${s}+i*2.4})`; await film('near', p, [[0, 1], [3, -2], [6, 0], [-4, 2], [14, -3], [30, 0]].map(([a, s]) => ({ js: put(a, s), skip: 1.5 })), 3); await p.close(); }
  if (part === 'tricks') { const p = await open('map=coral&hour=15', [{ ahead: 7, aside: 4 }, { ahead: 7, aside: -7, ride: 'slalom' }, { ahead: 16, aside: 0, ride: 'jetfoil' }]); await film('tricks', p, Array.from({ length: 12 }, () => ({ skip: 1.7 })), 4); await p.close(); }
  if (part === 'cost') {
    const p = await open('map=pine&hour=15'); const r = await p.evaluate(async () => { const w = window as any, t = w.__tm, g = t.game, list = g.ctx.ghosts, cpu: number[] = [], on: number[] = [], off: number[] = [], q = g.ctx.renderer.backend.device.queue; const one = async () => { g.frame(1 / 60); const a = performance.now(); t.frame.render(g.ctx, g.view); await q.onSubmittedWorkDone(); return performance.now() - a; };
      const u = w.gm.update; w.gm.update = (v: any, c: any) => { const a = performance.now(); u(v, c); cpu.push(performance.now() - a); }; for (let k = 0; k < 40; k++) { g.ctx.others = k & 1 ? 'hidden' : 'ghost'; for (let i = 0; i < 45; i++) { const ms = await one(); if (i > 25) (k & 1 ? off : on).push(ms); await new Promise((r) => requestAnimationFrame(r)); } } void list; const mid = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1]; return { on: mid(on), off: mid(off), cpu: mid(cpu) }; }); console.log(JSON.stringify(r)); await p.close();
  }
} catch (e) { bad.push((e as Error).message.slice(0, 1200)); } finally { await b.close(); }
if (bad.length) { console.log([...new Set(bad)].slice(0, 12).join('\n')); process.exit(1); }
