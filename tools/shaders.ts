// Records the shaders of every map from the finished game into public/shaders/, so that the menu can build them ahead (src/render/ahead.ts).
//   node tools/shaders.ts <port> [high,medium,low]     run it on a server with the current build, then build again so that dist/ gets the files
//   node tools/shaders.ts <port> --check               records High again and fails when fewer than 9 in 10 are in the files; part of npm run verify:release
// Run it again after changes to materials. Old files do no harm, they only stop helping.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { chromium, type Page } from 'playwright';
import { MAP_ORDER } from '../src/data/maps.ts';

const [port = '5311', what = 'high,medium,low'] = process.argv.slice(2), DIR = 'public/shaders';
interface Seen { v: string; f: string; line: { g: unknown; v: Record<string, unknown>; f: Record<string, unknown> | null; rest: unknown } }

/** Runs in the page before anything else: notes text and description of every pipeline the game asks for. */
const listen = () => {
  const w = window as any, D = w.GPUDevice.prototype, shader = D.createShaderModule, later = D.createRenderPipelineAsync, now = D.createRenderPipeline, group = D.createBindGroupLayout, layout = D.createPipelineLayout, info = new WeakMap(); w.__tmNoFocus = true; w.__seen = [];
  D.createBindGroupLayout = function (x: any) { const r = group.call(this, x); info.set(r, [...x.entries]); return r; }; D.createPipelineLayout = function (x: any) { const r = layout.call(this, x); info.set(r, [...x.bindGroupLayouts].map((l: any) => info.get(l))); return r; };
  D.createShaderModule = function (x: any) { const r = shader.call(this, x); info.set(r, x.code); return r; };
  const note = (x: any) => { const { label, layout: l, vertex, fragment, ...rest } = x; void label; w.__seen.push(JSON.stringify({ v: info.get(vertex.module), f: fragment ? info.get(fragment.module) : '', line: { g: info.get(l), v: { ...vertex, module: 0 }, f: fragment ? { ...fragment, module: 0 } : null, rest } })); };
  D.createRenderPipelineAsync = function (x: any) { note(x); return later.call(this, x); }; D.createRenderPipeline = function (x: any) { note(x); return now.call(this, x); };
};
/** Which buildings, areas and events come into view depends on the course, so the courses are fixed: the check rides the first, a recording both. */
const COURSES = [777, 4242];
const enter = (p: Page, map: string, preset: string, courses: number[]) => p.evaluate(async ([map, preset, courses]) => {
  const w = window as any, a = w.__tm.app, s = a.save, from = w.__seen.length, t = performance.now(), raf = () => new Promise((ok) => requestAnimationFrame(ok)); s.flags.tutorial = true; s.goals.includes = () => true; s.pick.map = map; a.v.preset = preset; a.seed = courses[0]; a.play({ free: true });
  while (!(a.state === 'run' && a.game.ctx.map.id === map)) { if (performance.now() - t > 100000) throw new Error('no start on ' + map); await raf(); } await new Promise((ok) => setTimeout(ok, 5000));
  for (const c of courses.slice(1)) { const o = a.game.sim; a.seed = c; a.restart(); while (!(a.state === 'run' && a.game.sim !== o)) { if (performance.now() - t > 150000) throw new Error('no restart on ' + map); await raf(); } await new Promise((ok) => setTimeout(ok, 5000)); }
  return w.__seen.slice(from) as string[];
}, [map, preset, courses] as const);
const menu = (p: Page) => p.evaluate(async () => { const a = (window as any).__tm.app; a.toMenu(); do await new Promise((ok) => setTimeout(ok, 100)); while (a.state !== 'menu' || a.busy); });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const open = async () => { const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('PAGE', e.message)); await p.addInitScript(listen); await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 }); return p; };
/** Rides every map once and returns the lines of each file. */
async function record(preset: string, courses: number[]): Promise<Map<string, { texts: string[]; lines: string[] }>> {
  const p = await open(), got = new Map<string, Set<string>>(), out = new Map<string, { texts: string[]; lines: string[] }>(); for (const map of [...MAP_ORDER.slice(1), MAP_ORDER[0]]) { got.set(map, new Set(await enter(p, map, preset, courses))); await menu(p); } await p.close();
  const everywhere = (x: string) => [...got.values()].every((s) => s.has(x)); // the title has built those already
  for (const [map, seen] of got) {
    const texts: string[] = [], at = new Map<string, number>(), text = (s: string) => { let i = at.get(s); if (i === undefined) { at.set(s, (i = texts.length)); texts.push(JSON.stringify(s)); } return i; }, lines: string[] = [];
    for (const x of seen) { if (everywhere(x)) continue; const q = JSON.parse(x) as Seen; q.line.v.module = text(q.v); if (q.line.f) q.line.f.module = text(q.f); lines.push(JSON.stringify(q.line)); } out.set(map, { texts, lines });
  }
  return out;
}
/** Every pipeline of a file written out in full, so that two recordings can be compared whatever their order. */
const whole = (r: { texts: string[]; lines: string[] }) => new Set(r.lines.map((l) => { const q = JSON.parse(l) as Seen['line']; q.v.module = r.texts[q.v.module as number]; if (q.f) q.f.module = r.texts[q.f.module as number]; return JSON.stringify(q); }));
const load = (file: string) => { const l = gunzipSync(readFileSync(file)).toString().split('\n'), n = Number(l[0]); return { texts: l.slice(1, n + 1), lines: l.slice(n + 1) }; };

try {
  if (what === '--check') {
    const now = await record('high', COURSES.slice(0, 1)); let bad = 0;
    for (const [map, r] of now) { const f = `${DIR}/high-${map}.bin`, need = whole(r), old = existsSync(f) ? whole(load(f)) : new Set<string>(), hit = [...need].filter((x) => old.has(x)).length, share = hit / Math.max(1, need.size); if (share < 0.9) bad++; console.log(`${share < 0.9 ? 'FAIL' : 'PASS'}  ${map}: ${hit} of ${need.size} shaders are recorded as the game asks for them now`); }
    if (bad) { console.log('The recorded shaders are out of date. Build, serve dist/, run node tools/shaders.ts <port>, and build again.'); process.exitCode = 1; }
  } else {
    mkdirSync(DIR, { recursive: true });
    for (const preset of what.split(',')) for (const [map, r] of await record(preset, COURSES)) { const file = gzipSync([String(r.texts.length), ...r.texts, ...r.lines].join('\n'), { level: 9 }); writeFileSync(`${DIR}/${preset}-${map}.bin`, file); console.log(`${preset}-${map}: ${r.lines.length} shaders, ${Math.round(file.length / 1000)} kB`); }
  }
} finally { await browser.close(); }
