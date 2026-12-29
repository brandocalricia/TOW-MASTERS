// Small pictures of every hair style, beard, face paint and piece of clothing for the rider maker: public/looks/<kind>-<id>.webp, 128 x 128, loaded only when their list is open.
// node tools/look-thumbs.ts <port of a running dev server> [only: hair,beard,paint,top,...  or single pieces: full:crown,top:tee]
import { chromium } from 'playwright';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { BEARDS, HAIR, NEUTRAL, PAINTS, type RiderLook } from '../src/data/look.ts';
import { OUTFITS, wear } from '../src/data/outfits.ts';
const [port = '5207', only = ''] = process.argv.slice(2), N = 1000; mkdirSync('public/looks', { recursive: true });
/** Where to look: height as a share of the body, width of the picture in metres, page of the maker, and from behind. */
const AT: Record<string, [number, number, string, boolean?]> = { hair: [0.93, 0.44, 'Hair'], beard: [0.89, 0.3, 'Hair'], paint: [0.905, 0.32, 'Hair'], full: [0.52, 1.95, 'Clothes'], suit: [0.52, 1.85, 'Clothes'], top: [0.7, 0.86, 'Clothes'], bottom: [0.34, 1.05, 'Clothes'], vest: [0.72, 0.74, 'Clothes'], head: [0.95, 0.5, 'Clothes'], eyes: [0.925, 0.34, 'Clothes'], neck: [0.83, 0.46, 'Clothes'], back: [0.68, 1.1, 'Clothes', true], gloves: [0.5, 0.95, 'Clothes'], feet: [0.075, 0.52, 'Clothes'] };
const VIEW: Record<string, [number, number]> = { Hair: [0.92, 1.8], Clothes: [0.53, 4.5] };
const jobs: { kind: string; id: string; look: RiderLook }[] = [], bare = (f: (l: RiderLook) => void) => { const l = structuredClone(NEUTRAL); l.outfit = {}; f(l); return l; }, want = (k: string) => !only || only.split(',').includes(k);
if (want('hair')) for (const x of HAIR) jobs.push({ kind: 'hair', id: x.id, look: bare((l) => { l.hair.id = x.id; }) }); if (want('beard')) for (const x of BEARDS) jobs.push({ kind: 'beard', id: x.id, look: bare((l) => { l.beard.id = x.id; }) }); if (want('paint')) for (const x of PAINTS) jobs.push({ kind: 'paint', id: x.id, look: bare((l) => { l.paint.id = x.id; l.paint.color = '#e23b2e'; }) });
for (const x of [...OUTFITS].sort((a, b) => a.slot.localeCompare(b.slot))) if (want(x.slot)) jobs.push({ kind: x.slot, id: x.id, look: bare((l) => { l.outfit[x.slot] = wear(x.id); }) });
if (only.includes(':')) { const l = only.split(','); jobs.length = 0; for (const x of OUTFITS) if (l.includes(`${x.slot}:${x.id}`)) jobs.push({ kind: x.slot, id: x.id, look: bare((q) => { q.outfit[x.slot] = wear(x.id); }) }); }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: N, height: N }, deviceScaleFactor: 2 }), q = await b.newPage(); p.on('pageerror', (e) => console.error('page error', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.error(m.text().slice(0, 300)); });
await p.route('**/look-thumbs', (r) => r.fulfill({ contentType: 'text/html', headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }, body: '<!doctype html><body style="margin:0"><div id="host" style="position:fixed;inset:0;background:#cfe3e6"></div>' })); await p.goto(`http://localhost:${port}/look-thumbs`);
await p.addStyleTag({ content: '.tmc{display:block!important}.tmc-view{position:absolute!important;inset:0}.tmc-side,.tmc-tools,.tmc-busy{position:absolute;left:-9999px!important;opacity:0!important}' });
await p.evaluate(async (l) => { const m = await import('/src/ui/creator.ts' as string); (window as any).c = await m.openCreator(document.getElementById('host'), l, () => {}, { still: () => (window as any).side ?? 0.4 }); }, jobs[0].look);
await p.waitForFunction(() => (document.querySelector('.tmc-view canvas') as HTMLElement).style.opacity === '', null, { timeout: 90000 }); let page = '', turned = false, sum = 0;
for (const j of jobs) {
  const [aim, wide, tab, behind = false] = AT[j.kind], tall = 1.75, view = VIEW[tab], px = N / (2 * view[1] * Math.tan(Math.PI / 12)), size = wide * px, y = N / 2 - (aim - view[0]) * tall * px;
  if (tab !== page) { page = tab; await p.evaluate((t) => document.getElementById(`tmc-${t}`)!.click(), tab); await p.waitForTimeout(1800); }
  if (behind !== turned) { turned = behind; await p.evaluate((q) => { (window as any).side = q; }, behind ? Math.PI - 0.5 : 0.4); }
  await p.evaluate((l) => (window as any).c.set(l), j.look); await p.waitForTimeout(j.kind === 'paint' ? 4500 : 900); /* paint on the skin arrives a moment after the shape */ await p.waitForFunction(() => !document.querySelector('.tmc-busy')!.classList.contains('on'), null, { timeout: 30000 }); await p.waitForTimeout(150);
  const png = await p.screenshot({ type: 'png', clip: { x: N / 2 - size / 2, y: Math.max(0, Math.min(N - size, y - size / 2)), width: size, height: size } });
  const out = await q.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 128, 128); return c.toDataURL('image/webp', 0.78); }, `data:image/png;base64,${png.toString('base64')}`);
  const f = `public/looks/${j.kind}-${j.id}.webp`; writeFileSync(f, Buffer.from(out.split(',')[1], 'base64')); sum += statSync(f).size;
}
console.log(`${jobs.length} pictures, ${Math.round(sum / 1024)} KB together`); await b.close();
