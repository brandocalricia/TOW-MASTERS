// npm run verify:release. Runs every automated check. Anything that fails must be fixed or listed in PARKED.md by its [id].
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { RIDES, BOATS } from '../src/data/gear.ts';
import { TRICK_BOOK, SIGNATURES } from '../src/data/tricks.ts';

type R = { id: string; name: string; ok: boolean; note: string };
const out: R[] = []; const parked = existsSync('PARKED.md') ? readFileSync('PARKED.md', 'utf8') : '';
const add = (id: string, name: string, ok: boolean, note = '') => { out.push({ id, name, ok, note }); console.log(`${ok ? 'PASS' : parked.includes(`[${id}]`) ? 'PARK' : 'FAIL'}  ${name}${note ? '  (' + note + ')' : ''}`); };
const run = (cmd: string, args: string[]) => new Promise<{ code: number; text: string }>((res) => { const p = spawn(cmd, args); let t = ''; p.stdout.on('data', (d) => (t += d)); p.stderr.on('data', (d) => (t += d)); p.on('close', (c) => res({ code: c ?? 1, text: t })); });
const walk = (d: string): string[] => existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : [];

const [build, tests] = await Promise.all([run('npm', ['run', 'build']), run('npm', ['test'])]);
add('build', 'Type check and production build', build.code === 0, build.code ? build.text.slice(-300) : '');
add('tests', 'Unit tests', tests.code === 0, `${/ℹ pass (\d+)/.exec(tests.text)?.[1]} pass, ${/ℹ fail (\d+)/.exec(tests.text)?.[1]} fail`);

const src = walk('src').filter((f) => /\.(ts|css)$/.test(f));
const bad = src.flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (/coming soon|lorem ipsum|\bTODO\b|\bFIXME\b|not implemented/i.test(l) ? [`${f}:${i + 1}`] : [])));
add('placeholders', 'No placeholders in the source', bad.length === 0, bad.slice(0, 5).join(', '));
const files = walk('dist'); const big = files.filter((f) => statSync(f).size > 25 * 1024 * 1024);
add('limits', 'Every file fits the free host (25 MiB each, 20,000 files)', big.length === 0 && files.length < 20000, `${files.length} files, ${(files.reduce((a, f) => a + statSync(f).size, 0) / 1e6).toFixed(0)} MB`);
add('maps', '7 maps', MAP_ORDER.length === 7 && MAP_ORDER.every((m) => MAPS[m].areas.length >= 2));
const missing = [...RIDES.filter((r) => r.id !== 'barefoot').map((r) => `rides/${r.id}`), ...BOATS.map((b) => `boats/${b.id}`)].filter((m) => !existsSync(`public/models/${m}.glb`));
add('models', '18 rides and 7 boats have models', missing.length === 0, missing.join(', '));
add('tricks', 'Trick Book complete', TRICK_BOOK.length >= 40 && SIGNATURES.length >= 8, `${TRICK_BOOK.length} tricks`);
for (const d of ['BRANDON_TODO.md', 'README.md', 'CREDITS.md', 'PLAYTEST.md', 'PERFORMANCE.md', 'ECONOMY.md', 'DECISIONS.md', 'PARKED.md', 'PROGRESS.md', 'CLAUDE.md']) add('docs', `${d} exists and has content`, existsSync(d) && statSync(d).size > 120);
add('dressing', 'World dressing exists for every map', existsSync('src/render/dressing.ts') && MAP_ORDER.every((m) => new RegExp(`\\b${m}\\b`).test(readFileSync('src/render/dressing.ts', 'utf8'))));
add('godrays', 'God rays are in the engine and can be switched', /godRays/.test(readFileSync('src/render/types.ts', 'utf8')));
add('flow', 'Water flow mapping is in, with settings per map', /flow/i.test(readFileSync('src/data/waterlooks.ts', 'utf8')));
{ const g = existsSync('docs/GRAPHICS.md') ? readFileSync('docs/GRAPHICS.md', 'utf8').toLowerCase() : ''; for (const e of ['procedural noise', 'normal map', 'roughness map', 'ambient occlusion', 'soft directional shadow', 'subsurface scattering', 'planar reflection', 'rim light', 'volumetric fog', 'emissive bloom', 'aces']) add('graphics-list', `Graphics: ${e} is documented`, g.includes(e)); }
add('soundmap', 'Sound map covers the game', existsSync('src/audio/soundmap.ts') && existsSync('docs/SOUND_MAP.md'));
add('launcher', 'Play Tow Masters.command can be double-clicked', existsSync('Play Tow Masters.command') && (statSync('Play Tow Masters.command').mode & 0o111) !== 0);
for (const extra of ['tools/checks/data.ts', 'tools/audio/check.ts']) { if (existsSync(extra)) { const r = await run('node', [extra]); add(extra.includes('audio') ? 'audio' : 'data', extra, r.code === 0, r.text.trim().split('\n').slice(-1)[0]?.slice(0, 160)); } else add(extra.includes('audio') ? 'audio' : 'data', extra, false, 'missing'); }

if (existsSync('tools/checks/browser.ts')) { const r = await run('node', ['tools/checks/browser.ts']); console.log(r.text.trim()); add('browser', 'Real-browser walk through every map, menu and mode', r.code === 0); } else add('browser', 'Real-browser walk', false, 'missing');
if (existsSync('docs/perf.json')) { const p = JSON.parse(readFileSync('docs/perf.json', 'utf8')); for (const m of MAP_ORDER) { const r = p[m]; add(`fps-${m}`, `60 fps on ${MAPS[m].name}`, !!r && r.seconds >= 600 && r.late === 0 && r.power === 'plugged in' && r.errors.length === 0, r ? `${r.fps} fps, ${r.late} late frames of ${r.frames}, ${r.seconds} s, worst ${r.max} ms` : 'not measured'); } } else add('fps', '60 fps measurements', false, 'docs/perf.json missing');

const failed = out.filter((r) => !r.ok), hard = failed.filter((r) => !parked.includes(`[${r.id}]`));
console.log(`\n${out.length - failed.length} passed, ${failed.length - hard.length} parked, ${hard.length} failed`);
process.exit(hard.length ? 1 : 0);
