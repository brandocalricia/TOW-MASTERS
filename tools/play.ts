// The game as a real player meets it: any Chromium browser, a visible window, the default settings, from the first click. Counts stutters, not averages.
//   node tools/play.ts <url> <map> <seconds> [chrome|brave] [seed save: new|end]
// Prints per ten seconds: pictures a second, late ones (over 1.5 beats of the screen), hitches (over 50 ms), and what the page itself was doing in the worst ones.
import { chromium } from 'playwright'; import { writeFileSync } from 'node:fs'; import { loadavg } from 'node:os';
import { newSave, SAVE_KEY } from '../src/game/save.ts'; import { MAP_ORDER } from '../src/data/maps.ts';
const [url = 'http://localhost:4200/', map = 'pine', secs = '120', which = 'chrome', kind = 'new'] = process.argv.slice(2), S = Number(secs);
const brave = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', opt = which === 'brave' ? { executablePath: brave } : { channel: 'chrome' };
const b = await chromium.launch({ ...opt, headless: false, ignoreDefaultArgs: ['--disable-field-trial-config'], args: ['--start-maximized', '--mute-audio'] }); // no graphics flags: exactly what a player has
const s = newSave(); s.flags = { intro: true, tutorial: true, adult: true } as never; s.settings = { autoPause: false } as never; s.pick = { ...s.pick, map } as never; if (map !== 'pine' || kind === 'end') for (let g = 1; g <= 8; g++) for (const m of MAP_ORDER) s.goals.push(`${m}${g}`);
const c = await b.newContext({ viewport: null }), p = await c.newPage(), errs: string[] = []; await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, [SAVE_KEY, JSON.stringify(s)]);
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 180000 }); const ready = (Date.now() - t0) / 1000, load = loadavg()[0]; await p.bringToFront(); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
const r = await p.evaluate(async (S) => {
  const tm = (window as any).__tm, a = tm.app, g = a.game, wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), long: [number, number][] = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch { /* not there */ }
  const click = performance.now(); a.play({}); while (a.state !== 'run') await wait(16); const start = performance.now() - click; g.autopilot(true, 'average');
  const dts: number[] = [], rows: { t: number; fps: number; late: number; hitch: number; worst: number; step: number }[] = [], bad: string[] = []; let prev = 0, n = 0, late = 0, hitch = 0, worst = 0, from = performance.now(), restarts = 0, busy = false; const t0 = from;
  await new Promise<void>((done) => { const f = (t: number) => { const now = performance.now();
    if (prev && !busy) { const ms = t - prev; dts.push(ms); n++; if (ms > 25) late++; if (ms > 50) { hitch++; const l = long.filter((e) => e[0] + e[1] > prev - 30 && e[0] < t).map((e) => Math.round(e[1])).join('+'); if (bad.length < 40) bad.push(`${((t - t0) / 1000).toFixed(1)}s ${ms.toFixed(0)}ms page ${l || 'idle'} d ${Math.round(g.sim.bd)}`); } worst = Math.max(worst, ms); } prev = t;
    if (now - from > 10000) { rows.push({ t: Math.round((now - t0) / 1000), fps: +(1000 * n / (now - from)).toFixed(1), late, hitch, worst: +worst.toFixed(0), step: (a.breath?.at ?? 0) + (a.eased ?? 0) * 10 }); n = late = hitch = worst = 0; from = now; }
    if (!busy && a.state !== 'run') { busy = true; (async () => { await wait(1800); restarts++; a.restart(true); await wait(150); while (a.state !== 'run') await wait(16); g.autopilot(true, 'average'); prev = 0; busy = false; })(); }
    if (now - t0 < S * 1000) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
  const beat = [...dts].sort((x, y) => x - y)[Math.floor(dts.length / 2)]; let jitter = 0; for (let i = 1; i < dts.length; i++) jitter += Math.abs(dts[i] - dts[i - 1]); return { start: Math.round(start), rows, bad, beat, jitter: +(jitter / dts.length).toFixed(2), late: dts.filter((x) => x > 25).length, n: dts.length, restarts, size: [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio], preset: a.v?.preset, gpu: (a.renderer?.backend as any)?.isWebGPUBackend ? 'WebGPU' : 'WebGL' };
}, S);
console.log(`${which} ${map}: ready ${ready.toFixed(1)} s, ride starts after ${r.start} ms, ${r.gpu}, ${r.preset}, ${r.size.join('x')}, load ${load.toFixed(1)}, beat ${r.beat.toFixed(1)} ms, jitter ${r.jitter} ms, late ${r.late} of ${r.n} (${(100 * r.late / r.n).toFixed(2)} %), restarts ${r.restarts}, errors ${errs.length}`);
for (const x of r.rows) console.log(`  ${String(x.t).padStart(4)} s  ${x.fps} fps  late ${x.late}  hitches ${x.hitch}  worst ${x.worst}  step ${x.step}`); if (r.bad.length) console.log('  hitches: ' + r.bad.join(' | ')); if (errs.length) console.log([...new Set(errs)].slice(0, 5).join('\n'));
writeFileSync(`.scratch/play-${which}-${map}.json`, JSON.stringify({ ready, ...r, errs })); await b.close();
