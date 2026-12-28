// A slow, clumsy first-time player: reads for a while, presses wrong keys, holds too long, reacts late. Real key presses, real time.
// node tests/browser/clumsy.ts <port> <seed> ["extra query"]   Prints how long each tutorial step took and every fall.
import { chromium } from 'playwright';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { mulberry32 } from '../../src/core/rng.ts';
const [port = '5207', seed = '1', extra = 'grey=1'] = process.argv.slice(2), R = mulberry32(+seed), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1000, height: 640 } });
p.on('pageerror', (e) => console.log('PAGE', e.message)); const s = newSave(); s.flags = { tutorial: false, intro: true };
await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]);
await p.goto(`http://localhost:${port}/?${extra}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 60000 });
await p.evaluate(() => { const a = (window as any).__tm.app; (window as any).__falls = []; const ev = a.event.bind(a); a.event = (e: any) => { if (e.t === 'fall') (window as any).__falls.push(`${a.tut?.i}:${e.why ?? e.cause ?? '?'}`); if (e.t === 'land') (window as any).__lands = ((window as any).__lands ?? 0) + 1; ev(e); }; a.play({ tutorial: true }); }); await p.waitForFunction(() => !!(window as any).__tm.app.tut && (window as any).__tm.app.state === 'run', null, { timeout: 60000 });
const look = () => p.evaluate(() => { const a = (window as any).__tm.app, m = a.game.sim, t = a.tut; const f = t?.mine?.find((x: any) => x.d - x.len / 2 > m.d - 2); return { on: !!t, i: t?.i ?? -1, wait: t?.wait ?? 0, stuck: !!t?.stuck, u: m.u as number, vu: m.vu as number, mode: m.mode as string, t: m.t as number, state: a.state as string, f: f ? { d: f.d - f.len / 2 - m.d, u: f.u } : null, title: document.querySelector('.teach h2, .hud h2')?.textContent ?? '' }; });
type L = Awaited<ReturnType<typeof look>>; const down = new Set<string>(), W = (ms: number) => p.waitForTimeout(ms), press = async (k: string) => { if (!down.has(k)) { down.add(k); await p.keyboard.down(k); } }, lift = async (...ks: string[]) => { for (const k of ks.length ? ks : [...down]) if (down.delete(k)) await p.keyboard.up(k); };
const hold = async (k: string, ms: number) => { await press(k); await W(ms); await lift(k); }, slow = () => W(250 + R() * 450), pick = <T>(l: T[]) => l[Math.floor(R() * l.length)], until = async (ok: (l: L) => boolean, ms: number) => { const e = Date.now() + ms; let l = await look(); while (!ok(l) && Date.now() < e && l.on) { await W(60); l = await look(); } return ok(l); };
/** Swing to one side, come back at the wake, try to pop on it. The timing is off by up to a quarter of a second. */
const jump = async (then: () => Promise<void> = async () => {}) => { const l = await look(), side = l.u >= 0 ? 1 : -1, out = side > 0 ? 'd' : 'a', back = side > 0 ? 'a' : 'd'; await press(out); await until((x) => Math.abs(x.u) > 6, 2600); await lift(out); await W(150 + R() * 300); await press(back); await press('Space'); await until((x) => Math.abs(x.u) < 3.6, 2600); await W(R() * 250); await lift(); if (await until((x) => x.mode === 'air', 500)) { await then(); await until((x) => x.mode !== 'air', 2500); } await slow(); };
const DO: ((n: number) => Promise<void>)[] = [
  async (n) => { if (n === 0) { await hold('ArrowLeft', 900); await slow(); await hold('ArrowRight', 700); return; } const k = pick(['a', 'd']); await hold(k, n < 3 ? 350 : 1100 + R() * 900); await slow(); },
  async () => { const k = pick(['a', 'd']), o = k === 'a' ? 'd' : 'a'; await hold(k, 1300 + R() * 1500); await W(R() * 500); await hold(o, 900 + R() * 900); await slow(); },
  async (n) => { if (n < 3) { await hold('Space', 80 + R() * 200); await slow(); } else if (n < 6) { await hold('Space', 500 + R() * 900); await slow(); } else await jump(); },
  async (n) => { if (n === 0) { await hold('ArrowUp', 800); return; } await jump(async () => { await W(150 + R() * 350); await hold(pick(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']), 250 + R() * 700); }); },
  async (n) => { if (n === 0) { await hold('a', 500); return; } await jump(async () => { await W(120 + R() * 300); await hold(pick(['a', 'd']), 200 + R() * 600); }); },
  async (n) => { if (n === 0) { await hold('w', 500); return; } await jump(async () => { await W(120 + R() * 300); await hold(pick(['w', 's']), 300 + R() * 500); }); },
  async () => { await jump(async () => { if (R() < 0.6) { await W(200); await hold(pick(['ArrowUp', 'ArrowLeft']), 300 + R() * 300); } }); await hold('ArrowDown', 700 + R() * 1200); },
  async () => jump(),
  async (n) => { if (n === 0) { await hold('Shift', 200); return; } await jump(async () => { await W(150 + R() * 400); await hold('Shift', 100 + R() * 200); }); },
  async () => { const l = await look(); if (!l.f) { await W(200); return; } const e = l.f.u - l.u; if (Math.abs(e) > 0.5) await hold(e > 0 ? 'd' : 'a', Math.min(700, 120 + Math.abs(e) * 110)); else if (l.f.d < 12 && l.f.d > 0) { await press('Space'); await until((x) => !x.f || x.f.d < 4 + R() * 3, 1500); await lift(); await W(900); await hold(pick(['a', 'd']), 120); } else await W(160); },
  async () => { const l = await look(); if (l.f && l.f.d < 30 && Math.abs(l.f.u - l.u) < 1.8) { await W(200 + R() * 250); await hold(l.f.u > l.u ? 'a' : 'd', 500 + R() * 400); } else await W(120); },
];
const t0 = Date.now(); let skips = 0, at = -1, n = 0, since = 0, sim0 = 0; const rows: string[] = [], shots: number[] = [];
while (Date.now() - t0 < 420000) {
  const l = await look(); if (!l.on) break; if (l.i !== at) { if (at >= 0) { rows.push(`step ${at}: ${((Date.now() - since) / 1000).toFixed(0)} s, ${n} tries`); console.log(rows.at(-1)); } at = l.i; n = 0; since = Date.now(); if (!sim0) sim0 = l.t; await lift(); await W(1800 + R() * 2600); }
  if (l.wait > 0 || l.mode === 'fall' || l.state !== 'run') { await W(150); continue; } if (R() < 0.06) { await W(2500 + R() * 3500); continue; } if (R() < 0.05) await hold(pick(['w', 's', 'q', 'f', 'ArrowDown']), 200);
  if (n === 12 && !shots.includes(at)) { shots.push(at); await p.screenshot({ path: `.scratch/clumsy-${seed}-${at}.jpg`, type: 'jpeg' }); } if (l.stuck && n > 3) { await W(1500); console.log(`step ${l.i}: gives up, Enter`); skips++; await p.keyboard.press('Enter'); await W(400); continue; } await DO[l.i](n++);
}
const e = await p.evaluate(() => ({ tut: !!(window as any).__tm.app.tut, falls: (window as any).__falls, sim: (window as any).__tm.game.sim.t, state: (window as any).__tm.app.state, top: (window as any).__tm.app.top?.name, lands: (window as any).__lands }));
console.log(JSON.stringify({ finished: !e.tut, skips, seconds: Math.round((Date.now() - t0) / 1000), ...e })); await b.close(); process.exit(e.tut ? 1 : 0);
