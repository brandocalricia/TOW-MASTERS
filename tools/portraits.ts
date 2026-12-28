// Renders the starting riders' portraits with the real creator view. Needs a running dev server: node tools/portraits.ts 5207
import { chromium } from 'playwright';
import { PRESETS } from '../src/data/look.ts';
const port = process.argv[2] ?? '5207', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 900, height: 480 } });
p.on('pageerror', (e) => console.log('error', e.message)); await p.route('**/portrait-page', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#0f8f99"><div id="h" style="position:fixed;inset:0"></div>' })); await p.goto(`http://localhost:${port}/portrait-page`);
await p.evaluate(async () => { const m = await import('/src/ui/creator.ts' as string); (window as any).c = await m.openCreator(document.getElementById('h')!, null, () => {}); (document.getElementById('tmc-Face') as HTMLElement).click(); document.querySelectorAll<HTMLElement>('.tmc-tools,.tmc-busy').forEach((x) => (x.style.visibility = 'hidden')); });
for (const l of PRESETS) {
  await p.evaluate((x) => (window as any).c.set(x), l); await p.waitForTimeout(400); await p.waitForFunction(() => !document.querySelector('.tmc-busy.on'), null, { timeout: 30000 }); await p.waitForTimeout(900);
  const n = l.name.toLowerCase().replace(/\W+/g, '-'), q = (await p.locator('.tmc-view').boundingBox())!, h = q.height * 0.8, w = Math.min(q.width, h * 0.86); await p.screenshot({ path: `public/ui/portraits/${n}.jpg`, type: 'jpeg', quality: 84, clip: { x: q.x + (q.width - w) / 2, y: q.y + q.height * 0.18, width: w, height: h } });
}
await b.close(); console.log(PRESETS.length, 'portraits');
