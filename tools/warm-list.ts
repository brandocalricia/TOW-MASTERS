// Which files does each map need before the first picture? Writes src/data/warm.json, so the game can ask for all of them at once.
// node tools/warm-list.ts [port]   (against vite preview; run it again when models or textures are added or renamed)
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { MAP_ORDER } from '../src/data/maps.ts';
const port = process.argv[2] ?? '4200', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), got: Record<string, string[]> = {};
for (const m of MAP_ORDER) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); await p.goto(`http://localhost:${port}/?map=${m}&nowarm=1`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 });
  got[m] = await p.evaluate(() => (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((r) => r.encodedBodySize > 20000).sort((x, y) => x.startTime - y.startTime).map((r) => decodeURI(new URL(r.name).pathname).slice(1)).filter((f) => /^(models|textures|sfx)\//.test(f))); got[m] = [...new Set(got[m])]; console.log(m, got[m].length, 'files'); await p.close();
}
await b.close(); const maps = Object.values(got), all = maps[0].filter((f) => maps.every((l) => l.includes(f)));
writeFileSync('src/data/warm.json', JSON.stringify({ all, ...Object.fromEntries(Object.entries(got).map(([m, l]) => [m, l.filter((f) => !all.includes(f))])) }, null, 1) + '\n'); console.log('for every map:', all.length);
