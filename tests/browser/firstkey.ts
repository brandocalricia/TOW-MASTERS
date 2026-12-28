// The first key press on the built game: how long the page stands still for it, how long the sound desk stood in the way before it, what the browser
// complains about, and whether sound really runs afterwards. The real autoplay rule is on, and only the page's own scripts run before the key
// (a script sent in by Playwright would count as a click). A fresh browser each time, because only the first sound device of a browser is slow.
// node tests/browser/firstkey.ts [port] [chrome|brave] [rounds] [ms to wait on the title before the key]
import { chromium } from 'playwright';
import { loadavg } from 'node:os';
const [port = '5311', which = 'chrome', rounds = '3', wait = '4000'] = process.argv.slice(2), BRAVE = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
const watch = `(() => {
  const w = window.__key = { handler: 0, tasks: [], ctor: [], pieces: [], state: [], ctx: null, title: 0 }, A = window.AudioContext;
  window.AudioContext = class extends A { constructor(o) { const t = performance.now(); super(o); w.ctor.push([Math.round(t), +(performance.now() - t).toFixed(1)]); w.ctx = this; w.state.push(this.state); this.addEventListener('statechange', () => w.state.push(this.state + ' at ' + Math.round(performance.now()))); } };
  const idle = window.requestIdleCallback.bind(window); window.requestIdleCallback = (f, o) => idle((d) => { const t = performance.now(); f(d); const e = performance.now() - t; if (e > 2) w.pieces.push(+e.toFixed(1)); }, o);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) w.tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'keydown' && !w.handler) { w.handler = +(e.processingEnd - e.processingStart).toFixed(1); w.at = Math.round(e.startTime); w.shown = Math.round(e.duration); } }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  const t = setInterval(() => { if (window.__tm?.app?.top && !document.getElementById('boot')) { clearInterval(t); w.title = Math.round(performance.now()); dispatchEvent(new Event('blur')); dispatchEvent(new Event('focus')); /* sets the main volume, which must not wake the sound yet */ console.log('title is up'); } }, 50);
})()`;
let bad = 0;
for (let i = 0; i < Number(rounds); i++) {
  const b = await chromium.launch({ ...(which === 'brave' ? { executablePath: BRAVE } : { channel: 'chrome' }), headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=document-user-activation-required'] });
  try {
    const c = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), log: string[] = []; let up = false; p.on('console', (m) => { if (m.text() === 'title is up') up = true; if (m.type() === 'warning' || m.type() === 'error') log.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => log.push('ERROR ' + e.message));
    await p.addInitScript(watch); await p.goto(`http://localhost:${port}/`);
    for (let t = 0; t < 1200 && !up; t++) await new Promise((r) => setTimeout(r, 100)); await new Promise((r) => setTimeout(r, Number(wait))); const quiet = log.length;
    await p.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 4000));
    const r = await p.evaluate(() => { const w = (window as any).__key, a = (window as any).__tm.app; return { handler: w.handler, shown: w.shown, after: w.tasks.filter(([t, d]: number[]) => t + d > w.at && t < w.at + 1500).map(([t, d]: number[]) => `${d} ms at +${t - w.at}`), ctorMs: w.ctor, title: w.title, key: w.at, longPieces: w.pieces.slice(0, 12), state: w.state, now: w.ctx?.state, clock: +(w.ctx?.currentTime ?? 0).toFixed(1), page: a.top?.name, song: a.save.music?.now?.id ?? null }; });
    const sound = log.filter((x) => /AudioContext|autoplay|user gesture|play\(\)/i.test(x)); if (sound.length || r.now !== 'running') bad++;
    console.log(which, JSON.stringify(r), '| said before the key:', quiet, '| about sound:', JSON.stringify(sound), '| other:', JSON.stringify([...new Set(log.filter((x) => !sound.includes(x)))].slice(0, 3)), '| load', loadavg()[0].toFixed(0));
  } finally { await b.close(); }
}
process.exitCode = bad ? 1 : 0;
