// Film strip of a run: node tools/strip.ts out.png "map=pine&bot=strong" start step count [port] [js run once before]
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const [out, query, start = '8', step = '0.15', count = '12', port = '5173', js = ''] = process.argv.slice(2);
const dir = mkdtempSync(tmpdir() + '/strip-');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('PAGE', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
await p.goto(`http://localhost:${port}/?${query}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 60000 });
await p.evaluate((s) => { const t = (window as any).__tm; t.hold(true); t.skip(s); }, Number(start)); if (js) await p.evaluate(js);
for (let i = 0; i < Number(count); i++) { await p.evaluate(async (s) => { const t = (window as any).__tm; t.skip(s); t.draw(); await new Promise((r) => requestAnimationFrame(r)); }, Number(step)); await p.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png` }); }
await b.close();
const cols = Math.min(4, Number(count));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', `${dir}/%03d.png`, '-vf', `scale=480:-1,tile=${cols}x${Math.ceil(Number(count) / cols)}`, '-frames:v', '1', out]);
