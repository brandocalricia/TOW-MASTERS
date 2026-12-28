// Dresses random riders in random single items and looks for skin or cloth that comes through the cloth above it, standing, crouched and reaching. Only what a camera around the rider sees counts.
//   npm run dev, then: node tools/rider/mixes.ts [first] [count] [port] [extra query, for example &gl=1]
// Prints the worst mixes; ends with an error if any is over the limit. See mix() and through() in view.ts.
import { chromium } from 'playwright';
const [first = '0', count = '50', port = '5206', extra = ''] = process.argv.slice(2), LIMIT = 3; // cm2 that a camera sees in the worst pose and view: a fingernail or two
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage(), errs: string[] = [];
p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
await p.goto(`http://localhost:${port}/tools/rider/view.html?w=64&h=64${extra}`); await p.waitForFunction(() => (window as any).__ready, null, { timeout: 30000 });
const all: { i: number; area: number; bare: number; view: string; skin: number; cloth: number; pose: string; at: string; tris: number; wear: string }[] = [];
for (let i = +first; i < +first + +count; i += 10) all.push(...(await p.evaluate(([a, n]) => (window as any).mixcheck(a, n), [i, Math.min(10, +first + +count - i)])));
await b.close(); all.sort((x, y) => y.area - x.area); const bad = all.filter((x) => x.area > LIMIT);
for (const x of all.slice(0, Math.max(6, Math.min(25, bad.length)))) console.log(`#${x.i} seen ${x.area.toFixed(1)} cm2 (${x.pose}, view ${x.view}; in all skin ${x.skin.toFixed(0)}, cloth ${x.cloth.toFixed(0)}) ${x.at} ${x.tris} tris | ${x.wear}`);
console.log(`bare hems (cm2): ${[...all].sort((x, y) => y.bare - x.bare).slice(0, 6).map((x) => `#${x.i} ${x.bare.toFixed(0)}`).join(", ")}`); console.log(`${all.length} mixes, ${bad.length} over ${LIMIT} cm2, most triangles ${Math.max(...all.map((x) => x.tris))}`); for (const e of new Set(errs)) console.log('ERROR ' + e); if (bad.length || errs.length) process.exitCode = 1;
