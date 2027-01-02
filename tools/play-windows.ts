// What "Play Tow Masters.cmd" runs: builds the game if the source is newer than the last build, serves it, and opens it in a window of its own.
// On a laptop with two graphics chips Windows gives browsers the weak one, and a page cannot ask for the other. A start flag can, but only when it starts
// the browser, not when one is already open. So the game gets its own browser profile, in the folder Tow Masters of this Windows user. Progress lives there too.
// Closing the game window stops the server.    TM_HIDDEN=1 opens no window and TM_DEBUG is a port to look inside, both for tests.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ServerResponse } from 'node:http';

/** Riding online goes to the real server. It only talks to its own pages, so the game's messages are passed on from here, without the local address. */
const ONLINE = process.env.TM_ONLINE ?? 'https://tow-masters.brandocalricia.workers.dev';
const PORT = process.env.TM_PORT ?? '4173', URL = `http://localhost:${PORT}/`, env = process.env, vite = ['node_modules/vite/bin/vite.js'];
const stop = (why: string): never => { console.log('\n' + why); process.exit(1); };
const newest = (p: string): number => (!existsSync(p) ? 0 : statSync(p).isDirectory() ? Math.max(0, ...readdirSync(p).map((f) => newest(join(p, f)))) : statSync(p).mtimeMs);
const answers = async () => { try { return (await (await fetch(URL, { signal: AbortSignal.timeout(2000) })).text()).includes('Tow Masters'); } catch { return false; } };

const browser = [['Microsoft/Edge/Application/msedge.exe', 'Edge'], ['Google/Chrome/Application/chrome.exe', 'Chrome']].flatMap(([f]) => [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].map((d) => join(d ?? '', f))).find((f) => existsSync(f));
if (!browser) stop('This needs Microsoft Edge or Google Chrome. Install one of them, then double-click this again.');
if (!existsSync('node_modules/vite')) { console.log('First start: getting the pieces ready...'); const npm = join(process.execPath, '../node_modules/npm/bin/npm-cli.js'); if (spawnSync(process.execPath, [npm, 'ci', '--ignore-scripts'], { stdio: 'inherit' }).status) stop('The pieces could not be fetched. Is this computer online?'); }
if (newest('dist/index.html') < Math.max(...['src', 'public', 'index.html', 'package-lock.json'].map(newest))) { console.log('Building the game, a few seconds...'); if (spawnSync(process.execPath, [...vite, 'build', '--logLevel', 'error'], { stdio: ['ignore', 'ignore', 'inherit'] }).status) stop('The game could not be built.'); }

let game: ReturnType<typeof spawn> | undefined;
if (!(await answers())) {
  // the page asks for /quit when it may not close its own window
  const quit = (q: { method?: string; headers: Record<string, unknown> }, r: ServerResponse) => { const ok = q.method === 'POST' && q.headers['x-tow'] === 'quit'; r.statusCode = ok ? 204 : 403; r.end(); if (ok) setTimeout(() => game?.kill(), 300); };
  const strip = (p: any) => { for (const e of ['proxyReq', 'proxyReqWs']) p.on(e, (r: any) => r.removeHeader('origin')); p.on('error', () => {}); };
  const up = await import('vite').then(({ preview }) => preview({ logLevel: 'silent', preview: { port: Number(PORT), strictPort: true, proxy: { '/api': { target: ONLINE, ws: true, changeOrigin: true, configure: strip } } }, plugins: [{ name: 'quit', configurePreviewServer: (s) => { s.middlewares.use('/quit', quit as never); } }] })).then(answers, () => false);
  if (!up) stop(`The game did not start. Another program may be using port ${PORT}.`);
}
console.log('Tow Masters is running. Quit Game in the menu closes it, F11 puts it in a window.');
const args = [`--app=${URL}?play=game&app=1`, `--user-data-dir=${join(env.TM_PROFILE ?? join(env.USERPROFILE ?? '.', 'Tow Masters'))}`, '--force_high_performance_gpu', '--start-fullscreen', '--no-first-run', '--no-default-browser-check', '--disable-background-mode', '--disable-features=msEdgeStartupBoost', '--autoplay-policy=no-user-gesture-required'];
if (env.TM_HIDDEN) args.push('--headless=new', '--mute-audio', '--window-size=2560,1600'); if (env.TM_DEBUG) args.push(`--remote-debugging-port=${env.TM_DEBUG}`);
game = spawn(browser!, args, { stdio: 'ignore' }); game.on('close', () => process.exit(0));
