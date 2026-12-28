// The 60 fps test. Runs the real game in a visible Chrome window at the screen's real resolution and logs every late frame.
//   node tools/perf.ts <map|all> <seconds> [port] [extra query]
// The clock is sped up so each run covers a full day and night. Results are merged into docs/perf.json.
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { MAP_ORDER } from '../src/data/maps.ts';
const [which = 'pine', secs = '60', port = '4173', extra = ''] = process.argv.slice(2);
const S = Number(secs), file = 'docs/perf.json';
const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const power = execSync('pmset -g batt').toString().includes('AC Power') ? 'plugged in' : 'battery';
const b = await chromium.launch({ channel: 'chrome', headless: false, args: ['--enable-unsafe-webgpu', '--start-maximized', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
for (const map of which === 'all' ? MAP_ORDER : which.split(',')) {
  const c = await b.newContext({ viewport: null }), p = await c.newPage(); const errs: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${port}/?map=${map}&bot=strong&gear=end&${extra}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 }); await p.bringToFront(); await p.waitForTimeout(3000);
  const r = await p.evaluate(async ([S]) => {
    const tm = (window as any).__tm, g = tm.game; g.dayMinutes = Math.max(0.5, (S as number) / 60); g.hour = 5;
    const late: { at: number; ms: number; hour: number; d: number; long: string }[] = [], dts: number[] = [], cpu: number[] = []; const longs: PerformanceEntry[] = [];
    try { new PerformanceObserver((l) => longs.push(...l.getEntries())).observe({ entryTypes: ['longtask'] }); } catch { /* not supported */ }
    let gpu: any = null; const t0 = performance.now(); let prev = 0, falls = 0;
    await new Promise<void>((res) => { const f = (t: number) => {
      if (prev) { const ms = t - prev; dts.push(ms); if (ms > 25) late.push({ at: +((t - t0) / 1000).toFixed(2), ms: +ms.toFixed(1), hour: +g.hour.toFixed(2), d: Math.round(g.sim.bd), long: longs.filter((e) => e.startTime + e.duration > prev - 40 && e.startTime < t).map((e) => e.duration.toFixed(0) + 'ms').join(',') }); }
      prev = t; let c = 0; for (const k in g.cost) c += g.cost[k]; cpu.push(c);
      if (g.sim.mode === 'fall' && g.sim.fallT > 2) { falls++; g.restart({ ...g.opts, seed: g.opts.seed + 1 }); g.autopilot(true, 'strong'); }
      if (t - t0 < (S as number) * 1000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    try { gpu = await tm.frame.gpuTimes?.(); } catch { /* optional */ }
    const s = [...dts].sort((a, b) => a - b), q = (x: number) => +s[Math.floor(s.length * x)].toFixed(2), minute = (a: number[]) => a.filter((v) => v > 25).length;
    const per = Math.round(dts.length / Math.max(1, (S as number) / 60));
    return { frames: dts.length, fps: +(1000 * dts.length / dts.reduce((a, b) => a + b, 0)).toFixed(2), p50: q(0.5), p99: q(0.99), p999: q(0.999), max: +s.at(-1)!.toFixed(1), late: late.length, lateList: late.slice(0, 40), firstMinuteLate: minute(dts.slice(0, per)), lastMinuteLate: minute(dts.slice(-per)), cpuMs: +(cpu.reduce((a, b) => a + b, 0) / cpu.length).toFixed(2), cost: g.cost, gpu, falls, size: [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio] };
  }, [S]);
  all[map] = { ...r, seconds: S, power, errors: errs, when: new Date().toISOString(), commit: execSync('git rev-parse --short HEAD').toString().trim() };
  console.log(`${map}: ${r.fps} fps, p99 ${r.p99} ms, worst ${r.max} ms, late frames ${r.late}/${r.frames}, cpu ${r.cpuMs} ms, ${r.size.join('x')}, ${power}, errors ${errs.length}`); if (r.late) console.log('  ' + r.lateList.slice(0, 8).map((l) => `${l.at}s ${l.ms}ms hour ${l.hour} d ${l.d} [${l.long}]`).join('\n  '));
  await c.close();
}
await b.close(); writeFileSync(file, JSON.stringify(all, null, 1));
