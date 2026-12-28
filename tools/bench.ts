// Runs the in-game benchmark in Chrome and prints what each quality rung costs.  node tools/bench.ts [port] [extra query]
import { chromium } from 'playwright';
const [port = '4200', extra = ''] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 932 }, deviceScaleFactor: 2 }), errs: string[] = [];
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${port}/?map=pine&bot=strong&gear=end&weather=mist&${extra}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 });
const r = await p.evaluate(async () => { const t = (window as any).__tm; t.hold(true); return t.bench(); });
for (const s of r.steps) console.log(`${s.name.padEnd(24)} ${s.ms.toFixed(1).padStart(6)} ms  (cpu ${s.cpu.toFixed(1)}, worst ${s.worst.toFixed(1)})`);
console.log(`${r.pixels.join('x')} ${r.backend}: ${r.text}`); console.log(errs.length ? errs : 'no console errors'); await b.close(); process.exit(errs.length ? 1 : 0);
