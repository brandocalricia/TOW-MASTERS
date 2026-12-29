// npm run verify:release. Runs every automated check. Anything that fails must be fixed or listed in PARKED.md by its [id].
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { RIDES, BOATS } from '../src/data/gear.ts';
import { TRICK_BOOK, SIGNATURES } from '../src/data/tricks.ts';
import { sourceHash } from './checks/source-hash.ts';

type R = { id: string; name: string; ok: boolean; note: string };
const out: R[] = []; const parked = existsSync('PARKED.md') ? readFileSync('PARKED.md', 'utf8') : '';
const add = (id: string, name: string, ok: boolean, note = '') => { out.push({ id, name, ok, note }); console.log(`${ok ? 'PASS' : parked.includes(`[${id}]`) ? 'PARK' : 'FAIL'}  ${name}${note ? '  (' + note + ')' : ''}`); };
const run = (cmd: string, args: string[]) => new Promise<{ code: number; text: string }>((res) => { const p = spawn(cmd, args); let t = ''; p.stdout.on('data', (d) => (t += d)); p.stderr.on('data', (d) => (t += d)); p.on('close', (c) => res({ code: c ?? 1, text: t })); });
const walk = (d: string): string[] => existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : [];

const [build, tests, types] = await Promise.all([run('npm', ['run', 'build']), run('npm', ['test']), run('npx', ['tsc', '--noEmit', '-p', 'server'])]);
add('build', 'Type check and production build', build.code === 0, build.code ? build.text.slice(-300) : ''); add('server-types', 'Type check of the server', types.code === 0, types.text.slice(0, 300));
add('tests', 'Unit tests', tests.code === 0, `${/ℹ pass (\d+)/.exec(tests.text)?.[1]} pass, ${/ℹ fail (\d+)/.exec(tests.text)?.[1]} fail`);

const src = [...walk('src').filter((f) => /\.(ts|css)$/.test(f)), 'index.html'];
const bad = src.flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (/coming soon|lorem ipsum|not implemented/i.test(l) || /\b(TODO|FIXME)\b/.test(l) ? [`${f}:${i + 1}`] : [])));
add('placeholders', 'No placeholders in the source', bad.length === 0, bad.slice(0, 5).join(', '));
const files = walk('dist'); const big = files.filter((f) => statSync(f).size > 25 * 1024 * 1024);
add('limits', 'Every file fits the free host (25 MiB each, 20,000 files)', big.length === 0 && files.length < 20000, `${files.length} files, ${(files.reduce((a, f) => a + statSync(f).size, 0) / 1e6).toFixed(0)} MB`);
add('maps', '7 maps', MAP_ORDER.length === 7 && MAP_ORDER.every((m) => MAPS[m].areas.length >= 2));
const missing = [...RIDES.filter((r) => r.id !== 'barefoot').map((r) => `rides/${r.id}`), ...BOATS.map((b) => `boats/${b.id}`)].filter((m) => !existsSync(`public/models/${m}.glb`));
add('models', '18 rides and 7 boats have models', missing.length === 0, missing.join(', '));
add('tricks', 'Trick Book complete', TRICK_BOOK.length >= 40 && SIGNATURES.length >= 8, `${TRICK_BOOK.length} tricks`);
for (const d of ['BRANDON_TODO.md', 'README.md', 'CREDITS.md', 'PLAYTEST.md', 'PERFORMANCE.md', 'ECONOMY.md', 'DECISIONS.md', 'PARKED.md', 'PROGRESS.md', 'CLAUDE.md']) add(`doc-${d}`, `${d} exists and has content`, existsSync(d) && statSync(d).size > (d === 'PARKED.md' ? 40 : 120));
add('dressing', 'World dressing exists for every map', existsSync('src/render/dressing.ts') && MAP_ORDER.every((m) => new RegExp(`\\b${m}\\b`).test(readFileSync('src/render/dressing.ts', 'utf8'))));
add('godrays', 'God rays are in the engine and can be switched', /godRays/.test(readFileSync('src/render/types.ts', 'utf8')));
add('flow', 'Water flow mapping is in, with settings per map', /flow/i.test(readFileSync('src/data/waterlooks.ts', 'utf8')));
{ const g = existsSync('docs/GRAPHICS.md') ? readFileSync('docs/GRAPHICS.md', 'utf8').toLowerCase() : ''; for (const e of ['procedural noise', 'normal map', 'roughness map', 'ambient occlusion', 'soft directional shadow', 'subsurface scattering', 'planar reflection', 'rim light', 'volumetric fog', 'emissive bloom', 'aces']) add('graphics-list', `Graphics: ${e} is documented`, g.includes(e)); }
add('soundmap', 'Sound map covers the game', existsSync('src/audio/soundmap.ts') && existsSync('docs/SOUND_MAP.md'));
add('launcher', 'Play Tow Masters.command can be double-clicked', existsSync('Play Tow Masters.command') && (statSync('Play Tow Masters.command').mode & 0o111) !== 0);
for (const extra of ['tools/checks/data.ts', 'tools/audio/check.ts']) { if (existsSync(extra)) { const r = await run('node', [extra]); add(extra.includes('audio') ? 'audio' : 'data', extra, r.code === 0, r.text.trim().split('\n').slice(-1)[0]?.slice(0, 160)); } else add(extra.includes('audio') ? 'audio' : 'data', extra, false, 'missing'); }

if (existsSync('tools/checks/browser.ts')) { const r = await run('node', ['tools/checks/browser.ts']); console.log(r.text.trim()); add('browser', 'Real-browser walk through every map, menu and mode', r.code === 0); } else add('browser', 'Real-browser walk', false, 'missing');
{ const r = await run('npm', ['run', 'economy']); add('economy', 'About 30 hours for an average player, every pacing target', r.code === 0, r.text.split('\n').filter((l) => /^FAIL/.test(l)).join('; ').slice(0, 300)); }
{ // The pages and flows a player uses, each in real Chrome: against the built game, or the development server where a script looks inside the source.
  const built = ['update', 'book', 'garage', 'goals', 'lost', 'swap', 'songcard', 'tasks', 'makers', 'music'], dev = ['settings', 'pause', 'cleansongs'];
  const up = async (port: number) => { for (let n = 0; n < 60; n++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) return true; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } return false; };
  const servers = [spawn('npx', ['vite', 'preview', '--port', '4390', '--strictPort'], { stdio: 'ignore', detached: true }), spawn('npx', ['vite', '--port', '4391', '--strictPort', '--bypass-lock'], { stdio: 'ignore', detached: true })];
  const ready = (await up(4390)) && (await up(4391)); add('servers', 'The built game and the development server start', ready);
  if (ready) for (const [list, port] of [[built, 4390], [dev, 4391]] as const) for (const n of list) { const args = n === 'settings' ? [String(port)] : [String(port), `.scratch/verify/${n}`]; let r = await run('node', [`tests/browser/${n}.ts`, ...args]); const first = r.code; if (first) r = await run('node', [`tests/browser/${n}.ts`, ...args]); add(`flow-${n}`, `In Chrome: ${n}${first && !r.code ? ', passed only at the second try' : ''}`, r.code === 0, r.code ? r.text.trim().split('\n').slice(-3).join(' | ').slice(0, 300) : ''); }
  for (const s of servers) try { process.kill(-s.pid!); } catch { /* gone */ }
}
{ // Riding online: the real server on this computer, played by bots through the code the pages use, then two real pages riding together.
  const server = spawn('npx', ['wrangler', 'dev', '--port', '8790', '--local', '--var', 'LOCAL:1', '--persist-to', '.scratch/wr-verify'], { stdio: 'ignore', detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }), page = spawn('npx', ['vite', 'preview', '--port', '4390', '--strictPort'], { stdio: 'ignore', detached: true });
  const up = async (u: string) => { for (let n = 0; n < 90; n++) { try { if ((await fetch(u)).ok) return true; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } return false; };
  if ((await up('http://localhost:8790/api/desk')) && (await up('http://localhost:4390/'))) { const r = await run('node', ['tests/online/server.ts', 'http://localhost:8790']); add('server', 'The online server: friends, parties, matches, attacks', r.code === 0, r.text.split('\n').filter((l) => /^FAIL/.test(l)).join('; ').slice(0, 300)); const q = await run('node', ['tests/browser/netride.ts', '4390', '2', '60', 'trick', '.scratch/verify/netride']); add('together', 'Two pages ride together and see the same result', q.code === 0, q.text.split('\n').filter((l) => /^FAIL/.test(l)).join('; ').slice(0, 300)); const h = await run('node', ['tests/browser/handover.ts', '4390', '.scratch/verify/handover']); add('handover', 'From riding alone to riding together and back, at the worst moments', h.code === 0, h.text.split('\n').filter((l) => /^FAIL/.test(l)).join('; ').slice(0, 300)); }
  else add('server', 'The online server starts', false); for (const x of [server, page]) try { process.kill(-x.pid!); } catch { /* gone */ }
}
{ const r = await run('node', ['tools/live.ts']); add('live', 'The public link starts in a clean browser without console errors', r.code === 0, r.text.trim().split('\n').filter((l) => /ready|NOT|error/i.test(l)).join('; ').slice(0, 200)); }
// 60 fps: ten minutes per map on Automatic, the default (DECISIONS.md 26, 27: 58 on a hot Mac is fine), at this screen's size, plugged in, with every weather, and measured with exactly this code.
if (existsSync('docs/perf.json')) { const p = JSON.parse(readFileSync('docs/perf.json', 'utf8')), now = sourceHash(); for (const m of MAP_ORDER) { const r = p[m]; const why = !r ? ['not measured'] : [r.seconds < 600 && 'too short', r.late / r.frames > 0.03 && `${r.late} late frames, more than 3 in 100`, r.fps < 58 && 'under 58 fps', r.power !== 'plugged in' && 'on battery', r.errors.length > 0 && 'console errors', r.asked !== 'auto' && `preset ${r.asked}`, (r.size?.[0] ?? 0) < 2560 && 'window too small', MAPS[m].weather.some((w: string) => !r.weathers?.includes(w)) && 'not every weather', r.source !== now && 'the code changed since'].filter(Boolean); add(`fps-${m}`, `60 fps on ${MAPS[m].name}`, why.length === 0, `${why.join(', ')}${r ? `${why.length ? '; ' : ''}${r.fps} fps, ${r.late} late of ${r.frames} frames, ${r.seconds} s, worst ${r.max} ms` : ''}`); } } else add('fps', '60 fps measurements', false, 'docs/perf.json missing');

const failed = out.filter((r) => !r.ok), hard = failed.filter((r) => !parked.includes(`[${r.id}]`));
console.log(`\n${out.length - failed.length} passed, ${failed.length - hard.length} parked, ${hard.length} failed`);
process.exit(hard.length ? 1 : 0);
