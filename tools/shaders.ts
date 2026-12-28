// Records the shaders of every map from the finished game into public/shaders/, so that the menu can build them ahead (src/render/ahead.ts).
//   node tools/shaders.ts <port> [high,medium,low]     run it on a server with the current build, then build again so that dist/ gets the files
//   node tools/shaders.ts <port> --check [map]          enters maps after a stay in the menu and says how many shaders were still missing
// Run it again after changes to materials. Old files do no harm, they only stop helping.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium, type Page } from 'playwright';
import { MAP_ORDER } from '../src/data/maps.ts';

const [port = '5311', what = 'high,medium,low', only] = process.argv.slice(2), DIR = 'public/shaders';
interface Seen { v: string; f: string; line: { g: unknown; v: Record<string, unknown>; f: Record<string, unknown> | null; rest: unknown } }

/** Runs in the page before anything else: notes text and description of every pipeline the game asks for. */
const listen = () => {
  const w = window as any, D = w.GPUDevice.prototype, shader = D.createShaderModule, later = D.createRenderPipelineAsync, now = D.createRenderPipeline, group = D.createBindGroupLayout, layout = D.createPipelineLayout, info = new WeakMap(); w.__tmNoFocus = true; w.__seen = [];
  D.createBindGroupLayout = function (x: any) { const r = group.call(this, x); info.set(r, [...x.entries]); return r; }; D.createPipelineLayout = function (x: any) { const r = layout.call(this, x); info.set(r, [...x.bindGroupLayouts].map((l: any) => info.get(l))); return r; };
  D.createShaderModule = function (x: any) { const r = shader.call(this, x); info.set(r, x.code); return r; };
  const note = (x: any) => { const { label, layout: l, vertex, fragment, ...rest } = x; void label; w.__seen.push(JSON.stringify({ v: info.get(vertex.module), f: fragment ? info.get(fragment.module) : '', line: { g: info.get(l), v: { ...vertex, module: 0 }, f: fragment ? { ...fragment, module: 0 } : null, rest } })); };
  D.createRenderPipelineAsync = function (x: any) { note(x); return later.call(this, x); }; D.createRenderPipeline = function (x: any) { note(x); return now.call(this, x); };
};
const enter = (p: Page, map: string, preset: string) => p.evaluate(async ([map, preset]) => {
  const w = window as any, a = w.__tm.app, s = a.save, from = w.__seen.length, t = performance.now(), raf = () => new Promise((ok) => requestAnimationFrame(ok)); s.flags.tutorial = true; s.goals.includes = () => true; s.pick.map = map; if (preset) a.v.preset = preset; a.play({ free: true });
  while (!(a.state === 'run' && a.game.ctx.map.id === map)) { if (performance.now() - t > 100000) throw new Error('no start on ' + map); await raf(); } const ms = Math.round(performance.now() - t); if (preset) await new Promise((ok) => setTimeout(ok, 5000)); return { ms, seen: w.__seen.slice(from) as string[] };
}, [map, preset]);
const menu = (p: Page) => p.evaluate(async () => { const a = (window as any).__tm.app; a.toMenu(); do await new Promise((ok) => setTimeout(ok, 100)); while (a.state !== 'menu' || a.busy); });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const open = async () => { const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('PAGE', e.message)); await p.addInitScript(listen); await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 }); return p; };
try {
  if (what === '--check') {
    let worst = 1;
    for (const map of only ? [only] : MAP_ORDER.slice(1)) {
      const p = await open(); await p.evaluate((m) => { const s = (window as any).__tm.app.save; s.goals.includes = () => true; s.pick.map = m; }, map);
      const t = Date.now(); await p.waitForFunction((m) => (window as any).__tm.app.ahead.done.some((k: string) => k.endsWith('-' + m)), map, { timeout: 90000 }); const took = Date.now() - t, before = new Set(await p.evaluate(() => (window as any).__seen as string[])), r = await enter(p, map, ''), miss = new Set(r.seen.filter((x) => !before.has(x))).size, all = new Set(r.seen).size; await p.close();
      worst = Math.min(worst, 1 - miss / all); console.log(`${map}: prepared in ${(took / 1000).toFixed(1)} s, entered in ${(r.ms / 1000).toFixed(1)} s, ${miss} of ${all} shaders were not prepared`);
    }
    if (worst < 0.8) { console.log('FAIL  the recorded shaders are out of date: node tools/shaders.ts <port>'); process.exitCode = 1; }
  } else {
    mkdirSync(DIR, { recursive: true });
    for (const preset of what.split(',')) {
      const p = await open(), got = new Map<string, Set<string>>(); for (const map of [...MAP_ORDER.slice(1), MAP_ORDER[0]]) { got.set(map, new Set((await enter(p, map, preset)).seen)); await menu(p); } await p.close();
      const everywhere = (x: string) => [...got.values()].every((s) => s.has(x)); // the title has built those already
      for (const [map, seen] of got) {
        const texts: string[] = [], at = new Map<string, number>(), text = (s: string) => { let i = at.get(s); if (i === undefined) { at.set(s, (i = texts.length)); texts.push(JSON.stringify(s)); } return i; }, lines: string[] = [];
        for (const x of seen) { if (everywhere(x)) continue; const q = JSON.parse(x) as Seen; q.line.v.module = text(q.v); if (q.line.f) q.line.f.module = text(q.f); lines.push(JSON.stringify(q.line)); }
        const file = gzipSync([String(texts.length), ...texts, ...lines].join('\n'), { level: 9 }); writeFileSync(`${DIR}/${preset}-${map}.bin`, file); console.log(`${preset}-${map}: ${lines.length} shaders, ${Math.round(file.length / 1000)} kB`);
      }
    }
  }
} finally { await browser.close(); }
