// The 60 fps test. Plays the real game in a visible Chrome window at the screen's real resolution, with display, sound and music, and logs every late frame.
//   node tools/perf.ts <map,map|all> <seconds> [port] [preset, auto = what a new player gets] [frame rate limit, 0 = none]    (run it on a built version: npm run build, npx vite preview --port 4173)
// The clock is sped up so each map gets a full day and night, and every weather of the map comes in turn. Results are merged into docs/perf.json.
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { loadavg } from 'node:os';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { newLevels, newSave, SAVE_KEY } from '../src/game/save.ts';
import { NEUTRAL } from '../src/data/look.ts';
import { RIDES } from '../src/data/gear.ts';
import { LADDER } from '../src/data/ladder.ts';
import { sourceHash } from './checks/source-hash.ts';
const [which = 'pine', secs = '60', port = '4173', preset = 'auto', fpsLimit = '60'] = process.argv.slice(2);
const S = Number(secs), file = 'docs/perf.json', src = sourceHash();
const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const power = execSync('pmset -g batt').toString().includes('AC Power') ? 'plugged in' : 'battery';
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--enable-unsafe-webgpu', '--start-maximized', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
for (const map of which === 'all' ? MAP_ORDER : which.split(',') as (typeof MAP_ORDER)[number][]) {
  const s = newSave(); s.flags = { intro: true, tutorial: true, adult: true }; s.look = { ...NEUTRAL }; s.settings = { preset, fpsLimit, autoPause: false, replay: false } as never; s.rides = RIDES.map((r) => r.id); const lv = newLevels(); for (const k in lv) (lv as unknown as Record<string, number>)[k] = 5;
  s.boats = { ...s.boats, hydroplane: lv } as never; s.pick = { ...s.pick, map, ride: 'proboard', boat: 'hydroplane', hour: 5 } as never; s.clock = 5; for (let g = 1; g <= 8; g++) for (const m of MAP_ORDER) s.goals.push(`${m}${g}`);
  const c = await b.newContext({ viewport: null }), p = await c.newPage(), errs: string[] = []; await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); }, [SAVE_KEY, JSON.stringify(s)]); { const w = await c.newCDPSession(p), { windowId } = await w.send('Browser.getWindowForTarget'); for (let i = 0; i < 6; i++) { await w.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } }); await p.waitForTimeout(1500); if (await p.evaluate(() => innerWidth > screen.width * 0.95)) break; await w.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); await p.waitForTimeout(800); } } // a window manager may give the window half the screen
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 }); await p.bringToFront(); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  const load0 = loadavg()[0];
  const r = await p.evaluate(async ([S, weathers]) => {
    const tm = (window as any).__tm, a = tm.app, g = a.game, wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), pickOptions = a.options.bind(a); let n = 0; const used: string[] = [];
    a.options = () => { const w = (weathers as string[])[n++ % (weathers as string[]).length]; used.push(w); return { ...pickOptions(), weather: w }; };
    a.play({}); while (a.state !== 'run') await wait(50); g.dayMinutes = Math.max(0.5, (S as number) / 60); g.hour = 5; g.autopilot(true, 'strong'); await wait(2500);
    const minutes: number[] = [], steps: [number, number][] = []; let step = -1;
    const late: { at: number; ms: number; hour: number; d: number; weather: string; long: string }[] = [], dts: number[] = [], cpu: number[] = [], change: number[] = [], longs: PerformanceEntry[] = [];
    try { new PerformanceObserver((l) => longs.push(...l.getEntries())).observe({ entryTypes: ['longtask'] }); } catch { /* not supported */ }
    const t0 = performance.now(), turn = Math.max(45, (S as number) / ((weathers as string[]).length * 2)) * 1000; let prev = 0, falls = 0, since = t0, quietUntil = 0, going = false, fellAt = 0;
    const again = () => { if (going) return; going = true; const hour = g.hour; fellAt = 0; a.restart(true); (async () => { await wait(150); while (a.state !== 'run') await wait(20); g.hour = hour; g.autopilot(true, 'strong'); quietUntil = performance.now() + 600; since = performance.now(); going = false; })(); };
    // A fast screen calls many more times than the game draws: only calls with a new picture count.
    let drew = false; const tick = a.tick.bind(a); a.tick = (dt: number) => { drew = true; tick(dt); };
    await new Promise<void>((res) => { const f = (t: number) => {
      if (!drew) { if (t - t0 < (S as number) * 1000 + 20000) requestAnimationFrame(f); else res(); return; } drew = false;
      if (prev) { const ms = t - prev; if (a.state === 'run' && !going && t > quietUntil && !fellAt) { dts.push(ms); let c = 0; for (const k in g.cost) c += g.cost[k]; cpu.push(c); if (ms > 25) { const i = Math.floor((t - t0) / 60000); while (minutes.length <= i) minutes.push(0); minutes[i]++; } if (ms > 25) late.push({ at: +((t - t0) / 1000).toFixed(2), ms: +ms.toFixed(1), hour: +g.hour.toFixed(2), d: Math.round(g.sim.bd), weather: used[used.length - 1], long: longs.filter((e) => e.startTime + e.duration > prev - 40 && e.startTime < t).map((e) => e.duration.toFixed(0) + 'ms').join(',') }); } else change.push(ms); }
      prev = t; const at = (a.breath?.at ?? 0) + (a.eased ?? 0) * 10; if (at !== step) steps.push([+((t - t0) / 1000).toFixed(1), step = at]); if (g.sim.mode === 'fall' && !fellAt) { fellAt = t; falls++; } if ((fellAt && t - fellAt > 1500) || t - since > turn) again();
      if (t - t0 < (S as number) * 1000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const s = [...dts].sort((x, y) => x - y), q = (x: number) => +(s[Math.floor(s.length * x)] ?? 0).toFixed(2), sum = (x: number[]) => x.reduce((i, j) => i + j, 0), minute = (x: number[]) => x.filter((v) => v > 25).length, per = Math.round(dts.length / Math.max(1, (S as number) / 60));
    return { frames: dts.length, fps: +(1000 * dts.length / sum(dts)).toFixed(2), p50: q(0.5), p99: q(0.99), p999: q(0.999), max: +(s.at(-1) ?? 0).toFixed(1), late: late.length, lateList: late.slice(0, 40), lateByMinute: minutes, steps, base: a.autoRung, firstMinuteLate: minute(dts.slice(0, per)), lastMinuteLate: minute(dts.slice(-per)), cpuMs: +(sum(cpu) / cpu.length).toFixed(2), cost: g.cost, falls, runs: used.length, weathers: [...new Set(used)], betweenRuns: { frames: change.length, worst: +Math.max(0, ...change).toFixed(1) }, music: !a.dead && !!document.querySelector('audio') || undefined, preset: a.v?.preset, size: [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio] };
  }, [S, MAPS[map].weather] as const);
  // seconds spent on each picture level
  const levels: Record<string, number> = {}; r.steps.forEach(([t, k], i) => { const n = LADDER[Math.min(LADDER.length - 1, r.base + Math.floor(k / 10))].name; levels[n] = Math.round((levels[n] ?? 0) + (r.steps[i + 1]?.[0] ?? S) - t); }); console.log(map, levels);
  all[map] = { levels, ...r, asked: preset, seconds: S, power, load: [+load0.toFixed(1), +loadavg()[0].toFixed(1)], errors: errs, when: new Date().toISOString(), commit: execSync('git rev-parse --short HEAD').toString().trim(), source: src };
  console.log(`${map}: ${r.fps} fps, p99 ${r.p99} ms, worst ${r.max} ms, late frames ${r.late}/${r.frames}, cpu ${r.cpuMs} ms, ${r.size.join('x')}, ${preset}, ${r.runs} runs in ${r.weathers.join(' and ')}, ${power}, load ${load0.toFixed(1)}, errors ${errs.length}`); if (r.late) console.log('  ' + r.lateList.slice(0, 8).map((l) => `${l.at}s ${l.ms}ms hour ${l.hour} d ${l.d} ${l.weather} [${l.long}]`).join('\n  '));
  writeFileSync(file, JSON.stringify(all, null, 1)); await c.close();
}
await b.close();
