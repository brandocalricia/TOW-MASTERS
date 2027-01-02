// npm run verify:release. Runs every automated check. Anything that fails must be fixed or listed in PARKED.md by its [id].
// node tools/verify-release.ts [group,group]   Groups: code, numbers, pages, online, looks, live, speed; without one, all of them. Any group but code needs an up to date dist/ (npm run build).
// The full text of every check lands in .scratch/verify/<id>.txt. A check in the browser that fails gets one second try, and the line says so.
// Ports, if the usual ones are taken: VERIFY_BUILT, VERIFY_DEV, VERIFY_PLAIN, VERIFY_ONLINE.
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS, MAP_ORDER } from '../src/data/maps.ts';
import { RIDES, BOATS } from '../src/data/gear.ts';
import { TRICK_BOOK, SIGNATURES } from '../src/data/tricks.ts';
import { sourceHash } from './checks/source-hash.ts';

type R = { id: string; name: string; ok: boolean; note: string };
const out: R[] = []; const parked = existsSync('PARKED.md') ? readFileSync('PARKED.md', 'utf8') : '';
const add = (id: string, name: string, ok: boolean, note = '') => { out.push({ id, name, ok, note }); console.log(`${ok ? 'PASS' : parked.includes(`[${id}]`) ? 'PARK' : 'FAIL'}  ${name}${note ? '  (' + note + ')' : ''}`); };
const GROUPS = ['code', 'numbers', 'pages', 'online', 'looks', 'live', 'speed'], asked = process.argv[2]?.split(',') ?? GROUPS, on = (g: string) => asked.includes(g); mkdirSync('.scratch/verify', { recursive: true });
for (const g of asked) if (!GROUPS.includes(g)) { console.log(`FAIL  there is no group ${g}, only ${GROUPS.join(', ')}`); process.exit(1); }
const PORT = { built: process.env.VERIFY_BUILT ?? '4390', dev: process.env.VERIFY_DEV ?? '4391', plain: process.env.VERIFY_PLAIN ?? '4392', online: process.env.VERIFY_ONLINE ?? '8790' }, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Runs a command to its end, or stops it after so many minutes. */
const run = (cmd: string, args: string[], minutes = 15, env: Record<string, string> = {}) => new Promise<{ code: number; text: string }>((res) => { const p = spawn(cmd, args, { env: { ...process.env, ...env } }); let t = ''; const end = setTimeout(() => { t += `\nFAIL  still not finished after ${minutes} minutes, stopped`; p.kill('SIGTERM'); setTimeout(() => p.kill('SIGKILL'), 8000).unref(); }, minutes * 60000); p.stdout.on('data', (d) => (t += d)); p.stderr.on('data', (d) => (t += d)); p.on('error', (e) => { t += `\nFAIL  ${e.message}`; res({ code: 1, text: t }); }); p.on('close', (c) => { clearTimeout(end); res({ code: c ?? 1, text: t }); }); });
/** What a failed check said was wrong: its own lines about it, or else its last words. */
const why = (text: string) => { const l = text.trim().split('\n').map((x) => x.trim()).filter(Boolean), hit = [...new Set(l.filter((x) => /^(FAIL|WRONG|BAD|NOTES|AssertionError|Error)/.test(x)))]; return (hit.length ? hit.slice(0, 5) : l.slice(-3)).join(' | ').slice(0, 500); };
/** One check as a command. Browser checks get a second try. fine: other exit codes that do not count against this line. Lines that start with NOTE are repeated behind a pass. */
const check = async (id: string, name: string, args: string[], o: { again?: boolean; minutes?: number; env?: Record<string, string>; fine?: number[] } = {}) => { const t0 = Date.now(); let r = await run('node', args, o.minutes, o.env); const good = (x: { code: number }) => x.code === 0 || !!o.fine?.includes(x.code), first = r; if (!good(r) && o.again !== false) r = await run('node', args, o.minutes, o.env); writeFileSync(`.scratch/verify/${id}.txt`, first === r ? r.text : `${first.text}\n\n===== second try =====\n${r.text}`); const s = `${Math.round((Date.now() - t0) / 1000)} s`; const notes = [...r.text.matchAll(/^NOTE {2}(.+)$/gm)].map((m) => `; ${m[1]}`).join(''); add(id, name, good(r), !good(r) ? why(r.text) : (first !== r ? `${s}, only at the second try, at first: ${why(first.text)}` : s) + notes); return r; };
const up = async (u: string) => { for (let n = 0; n < 120; n++) { try { if ((await fetch(u)).ok) return true; } catch { /* not yet */ } await sleep(500); } return false; };
let said = ''; /** An old server on our port would be tested instead of this code. */ const taken = async (port: string) => fetch(`http://localhost:${port}/`).then(() => true, () => false);
const open: ReturnType<typeof spawn>[] = [], serve = (args: string[], env: Record<string, string> = {}) => { const p = spawn('npx', args, { stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: { ...process.env, ...env } }); for (const s of [p.stdout, p.stderr]) s!.on('data', (d) => { said = (said + d).slice(-4000); }); open.push(p); return p; }, stop = () => { for (const s of open.splice(0)) try { process.kill(-s.pid!); } catch { /* gone */ } };
process.on('exit', stop); for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => process.exit(1));
const walk = (d: string): string[] => existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : [];

if (on('code')) {
const [build, tests, types] = await Promise.all([run('npm', ['run', 'build']), run('npm', ['test']), run('npx', ['tsc', '--noEmit', '-p', 'server'])]);
add('build', 'Type check and production build', build.code === 0, build.code ? build.text.slice(-300).trim() : ''); add('server-types', 'Type check of the server', types.code === 0, types.text.slice(0, 300));
add('tests', 'Unit tests', tests.code === 0, `${/ℹ pass (\d+)/.exec(tests.text)?.[1]} pass, ${/ℹ fail (\d+)/.exec(tests.text)?.[1]} fail${tests.code ? ': ' + [...new Set([...tests.text.matchAll(/^\s*✖ (.+?) \(/gm)].map((m) => m[1]))].slice(0, 5).join('; ') : ''}`);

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
{ // a check nobody runs is no check: every script in tests/browser is named here or in tools/checks/browser.ts, or is a tool for the hand
  const self = ['tools/verify-release.ts', 'tools/checks/browser.ts'].map((f) => readFileSync(f, 'utf8')).join('\n'), HAND = ['over', 'firstload', 'ui-shots'] /* over is part of overlap and online; the other two only print or take pictures */; const lost = readdirSync('tests/browser').map((f) => f.replace(/\.ts$/, '')).filter((n) => !HAND.includes(n) && !new RegExp(`(['/])${n}(\\.ts)?'`).test(self)); add('complete', 'Every browser test is part of this release check', lost.length === 0, lost.length ? `never run: ${lost.join(', ')}` : ''); }
add('soundmap', 'Sound map covers the game', existsSync('src/audio/soundmap.ts') && existsSync('docs/SOUND_MAP.md'));
add('launcher', 'Play Tow Masters.command can be double-clicked', existsSync('Play Tow Masters.command') && (process.platform === 'win32' ? execSync('git ls-files -s "Play Tow Masters.command"').toString().startsWith('100755') : (statSync('Play Tow Masters.command').mode & 0o111) !== 0)); add('launcher-windows', 'Play Tow Masters.cmd is there, with Windows line ends', existsSync('Play Tow Masters.cmd') && !/[^\r]\n/.test(readFileSync('Play Tow Masters.cmd', 'latin1')));
for (const extra of ['tools/checks/data.ts', 'tools/audio/check.ts']) { if (existsSync(extra)) { const r = await run('node', [extra]); add(extra.includes('audio') ? 'audio' : 'data', extra, r.code === 0, r.text.trim().split('\n').slice(-1)[0]?.slice(0, 160)); } else add(extra.includes('audio') ? 'audio' : 'data', extra, false, 'missing'); }
}

if (on('numbers')) { // robot players and prices: only the processor, so side by side
  await Promise.all([check('bots', 'Robot players on every map with starter gear: runs of 2 to 4 minutes, skill pays', ['tools/bots/run-bots.ts', '160', 'all', 'start'], { again: false, minutes: 40 }), check('bots-end', 'The same with the best gear', ['tools/bots/run-bots.ts', '160', 'all', 'end'], { again: false, minutes: 40 }), check('economy', 'About 30 hours for an average player, every pacing target', ['tools/bots/economy.ts'], { again: false })]);
}
const pages = on('pages'), looks = on('looks');
if (pages || looks) { // Real Chrome against the built game, or the development server where a script looks inside the source. One after another: they measure time.
  const busy: string[] = []; for (const q of [PORT.built, PORT.dev]) if (await taken(q)) busy.push(q);
  if (!busy.length) { serve(['vite', 'preview', '--port', PORT.built, '--strictPort', '--bypass-lock']); serve(['vite', '--port', PORT.dev, '--strictPort', '--bypass-lock']); }
  const ready = !busy.length && (await up(`http://localhost:${PORT.built}/`)) && (await up(`http://localhost:${PORT.dev}/`)); add('servers', 'The built game and the development server start', ready, busy.length ? `port ${busy.join(' and ')} already in use` : ready ? '' : said.trim().split('\n').slice(0, 4).join(' | ').slice(0, 400));
  const flow = (n: string, name: string, port: string, more: string[] = [], o = {}) => check(`flow-${n}`, `In Chrome: ${name}`, [`tests/browser/${n}.ts`, port, ...more], o), dir = (n: string) => `.scratch/verify/${n}`;
  if (ready && pages) {
    await check('browser', 'Real-browser walk through every map, menu and mode', ['tools/checks/browser.ts', PORT.built]);
    for (const [n, name] of [['update', 'a new version while playing'], ['book', 'the Trick Book'], ['garage', 'the garage'], ['goals', 'goals'], ['lost', 'a lost picture'], ['swap', 'changing the ride'], ['songcard', 'the song card'], ['tasks', 'tasks'], ['makers', 'the rider maker'], ['music', 'the music player']]) await flow(n, name, PORT.built, [dir(n)]);
    await flow('broken', 'files that do not arrive, full storage, two tabs, lost graphics', PORT.built);
    await flow('lesson', 'lessons and the tutorial', PORT.built, [dir('lesson')]);
    await flow('overlap', 'no text over text, on every page and three sizes', PORT.built, [dir('overlap')]);
    await flow('bench', 'the graphics test in Settings', PORT.built, [dir('bench')]);
    await flow('firstkey', 'the first key wakes the sound and is answered at once', PORT.built, ['chrome', '2']);
    await flow('balance', 'a wobble is shown, and the shown key saves it', PORT.built, ['.scratch/verify/balance']);
    await flow('pad', 'everything with a simulated controller, Xbox and PlayStation', PORT.built, [dir('pad')]);
    await flow('modes', 'play modes, and any frame rate limit is kept', PORT.built, ['.scratch/verify/modes']);
    await flow('response', 'every page and control answers in time', PORT.built, ['1']);
    { const r = await flow('clumsy', 'eight clumsy first-time players land something, and one finishes the tutorial', PORT.built, ['1,2,3,4,5,6,7,8'], { fine: [3] }), times = /^first clean landing.*$/m.exec(r.text)?.[0] ?? 'no times'; add('first-trick', 'Every clumsy first-time player lands a trick within 60 s', r.code === 0, r.code ? `${why(r.text)} | ${times}` : times); }
    await check('plainhost', 'On a plain host without special headers, as the backup link', ['tools/checks/plainhost.ts', PORT.plain]);
    await flow('settings', 'settings', PORT.dev); for (const n of ['pause', 'cleansongs']) await flow(n, n === 'pause' ? 'the pause menu' : 'songs without swearing', PORT.dev, [dir(n)]);
    await flow('ghosts', 'other riders are drawn, hidden and taken away', PORT.dev);
    await check('shore', 'Nothing solid in the lane or inside a hidden place, 5 km of every map', ['tools/shore-check.ts', PORT.built]);
  }
  if (ready && looks) { await check('pictures', 'Pictures of every map at dawn, noon, dusk and night, and of every preset (docs/shots/check)', ['tools/checks/pictures.ts', PORT.built]); await check('shapes', 'Bodies and faces at the ends of the sliders (docs/shots/check)', ['tools/checks/pictures.ts', PORT.dev, 'shapes']); }
  stop();
}
if (on('online')) { // Riding online: the real server on this computer, which also hands out the built game as in real life. First bots through the code the pages use, then real pages.
  const home = `http://localhost:${PORT.online}`, full = await taken(PORT.online); if (!full) serve(['wrangler', 'dev', '--port', PORT.online, '--local', '--var', 'LOCAL:1', '--persist-to', '.scratch/wr-verify'], { WRANGLER_SEND_METRICS: 'false' });
  if (!full && (await up(`${home}/api/desk`)) && (await up(`${home}/`))) {
    await check('server', 'The online server: friends, parties, matches, attacks', ['tests/online/server.ts', home]);
    await check('together', 'Two pages ride together and see the same result', ['tests/browser/netride.ts', PORT.online, '2', '60', 'trick', '.scratch/verify/netride']);
    await check('handover', 'From riding alone to riding together and back, at the worst moments', ['tests/browser/handover.ts', PORT.online, '.scratch/verify/handover']);
    const groups: [string, string, string][] = [['online-people', 'sign-up, friends, party, a shared ride', 'first,friends,link,quiet,card,party,ride'], ['online-watch', 'watching a friend', 'watch'], ['online-sizes', 'every online page at every size', 'sizes'], ['online-match', 'a dare, finding opponents', 'dare,match'], ['online-four', 'four riders, watching, block and report', 'four,back']];
    const parts = [...readFileSync('tests/browser/online.ts', 'utf8').matchAll(/^  \['(\w+)', async/gm)].map((m) => m[1]), rest = parts.filter((x) => !groups.some((g) => g[2].split(',').includes(x))); if (rest.length) groups.push(['online-rest', rest.join(', '), rest.join(',')]);
    for (const [id, name, list] of groups) { const own = list.split(',').filter((x) => parts.includes(x)); if (own.length) await check(id, `Online pages in Chrome: ${name}`, ['tests/browser/online.ts', PORT.online, own.join(','), `.scratch/verify/${id}`]); }
  } else add('server', 'The online server starts', false, full ? `port ${PORT.online} already in use` : `nothing answers on port ${PORT.online}: ${said.trim().slice(-300)}`);
  stop();
}
if (on('live')) await check('live', 'The public link starts in a clean browser without console errors', ['tools/live.ts']);
if (on('speed')) {
// 60 fps: ten minutes per map on Automatic, the default (DECISIONS.md 26, 27: 58 on a hot Mac is fine), at this screen's size, plugged in, with every weather, and measured with exactly this code.
if (existsSync('docs/perf.json')) { const p = JSON.parse(readFileSync('docs/perf.json', 'utf8')), now = sourceHash(); for (const m of MAP_ORDER) { const r = p[m]; const why = !r ? ['not measured'] : [r.seconds < 600 && 'too short', r.late / r.frames > 0.03 && `${r.late} late frames, more than 3 in 100`, r.fps < 58 && 'under 58 fps', r.power !== 'plugged in' && 'on battery', r.errors.length > 0 && 'console errors', r.asked !== 'auto' && `preset ${r.asked}`, (r.size?.[0] ?? 0) < 2560 && 'window too small', MAPS[m].weather.some((w: string) => !r.weathers?.includes(w)) && 'not every weather', r.source !== now && 'the code changed since'].filter(Boolean); add(`fps-${m}`, `60 fps on ${MAPS[m].name}`, why.length === 0, `${why.join(', ')}${r ? `${why.length ? '; ' : ''}${r.fps} fps, ${r.late} late of ${r.frames} frames, ${r.seconds} s, worst ${r.max} ms` : ''}`); } } else add('fps', '60 fps measurements', false, 'docs/perf.json missing');
}

const failed = out.filter((r) => !r.ok), hard = failed.filter((r) => !parked.includes(`[${r.id}]`));
if (hard.length) console.log('\n' + hard.map((r) => `FAIL  [${r.id}] ${r.name}${r.note ? ': ' + r.note : ''}`).join('\n'));
console.log(`\n${out.length - failed.length} passed, ${failed.length - hard.length} parked, ${hard.length} failed`);
process.exit(hard.length ? 1 : 0);
