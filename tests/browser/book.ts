// The Trick Book in Chrome: every group of tricks is ridden in the real world with the game camera, and a paused run comes back untouched.
//   node tests/browser/book.ts [port] [folder for pictures] [ride, for example couch]
import { chromium } from 'playwright';
const [port = '4200', dir = '/tmp', ride = ''] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), bad: string[] = [];
p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => bad.push(e.message));
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 });
const tm = <T>(f: string) => p.evaluate(`(async () => { const a = window.__tm.app, g = a.game, wait = (ms) => new Promise((r) => setTimeout(r, ms)); ${f} })()`) as Promise<T>;
const shot = (n: string) => p.screenshot({ path: `${dir}/book-${n}.jpg`, type: 'jpeg', quality: 82 });
if (ride) await tm(`if (!a.save.rides.includes('${ride}')) a.save.rides.push('${ride}'); a.save.pick.ride = '${ride}';`);
await tm(`a.play({ free: true }); while (a.state !== 'run') await wait(100); g.autopilot(true, 'strong'); await wait(2500); a.pause(); await wait(300);`);
const before = await tm<string>(`return JSON.stringify([g.sim.t, g.sim.d, g.sim.u, g.score.s.score, g.opts.seed]);`);
for (const id of ['fs360', 'backf', 'indy']) { await tm(`await a.demo.show('${id}');`); const ok = await tm<boolean>(`const t0 = g.sim.t; let air = false; for (let i = 0; i < 40; i++) { await wait(70); if (g.sim.mode === 'air') { air = true; if (g.sim.airT > 0.45) break; } } return air && a.demo.on;`); if (!ok) bad.push(`${id}: no jump was shown`); await shot('paused-' + id); }
await tm(`await a.demo.close();`); const after = await tm<string>(`return JSON.stringify([g.sim.t, g.sim.d, g.sim.u, g.score.s.score, g.opts.seed]);`); if (before !== after) bad.push(`the paused run changed: ${before} -> ${after}`);
await tm(`a.toMenu(); while (a.state !== 'menu') await wait(100); await wait(800);`); await p.locator('[data-go="book"]').click(); await p.waitForTimeout(1800); await tm(`for (let i = 0; i < 60; i++) { await wait(60); if (g.sim.mode === 'air' && g.sim.airT > 0.5) break; }`); await shot('menu');
await p.keyboard.press('Escape'); await p.waitForTimeout(1500); if (await tm<boolean>(`return a.demo.on;`)) bad.push('the demo did not end with the book');
console.log(bad.length ? [...new Set(bad)].join('\n') : 'book ok'); await b.close(); process.exit(bad.length ? 1 : 0);
