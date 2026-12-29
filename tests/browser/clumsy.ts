// A slow, clumsy first-time player: reads for a while, presses wrong keys, holds too long, reacts late. Real key presses, real time.
// node tests/browser/clumsy.ts <port> <seed,seed,...> ["extra query"]   The first seed plays the whole tutorial, the others stop at their first trick. All ride side by side.
// Prints how long each tutorial step took, every fall, and two times from the first moment of the ride: to the first clean landing the game
// itself names and pays as a trick (trickName in src/sim/score.ts: a plain jump counts from 0.75 s of air on, as "Straight Air"), and to the first grab, spin or flip landed clean.
// Exit code 1 when something is broken: the tutorial cannot be finished, a page error, or somebody has no clean landing after 90 s.
// Exit code 3 when only the goal is missed: somebody needs more than 60 s for the first, or the middle player (the slower one of the middle two) more than 60 s for a grab, spin or flip.
// The release check fails for both, on two lines, so that a missed goal never hides a broken tutorial.
import { chromium } from 'playwright';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import { existsSync, mkdirSync } from 'node:fs';
const [port = '5207', seeds = '1', extra = 'grey=1'] = process.argv.slice(2), LIMIT = 60, bad: string[] = [], b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
if (!existsSync('.scratch')) mkdirSync('.scratch');
/** One player from the first second. whole = to the end of the tutorial, else only to the first trick. */
async function player(seed: number, whole: boolean): Promise<{ jump: number; trick: number }> {
const R = mulberry32(seed), c = await b.newContext({ viewport: { width: 1000, height: 640 } }), p = await c.newPage();
p.on('pageerror', (e) => bad.push(`seed ${seed}: page error ${e.message}`)); const s = newSave(); s.flags = { tutorial: false, intro: true };
await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]);
await p.goto(`http://localhost:${port}/?${extra}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 60000 });
await p.evaluate(() => { const a = (window as any).__tm.app; (window as any).__falls = []; const ev = a.event.bind(a); a.event = (e: any) => { if (e.t === 'fall') (window as any).__falls.push(`${a.tut?.i}:${e.why ?? e.cause ?? '?'}`); if (e.t === 'land') { const w = window as any, k = e.trick; w.__lands = (w.__lands ?? 0) + 1; if (k.grade !== 'sketchy') { if (k.air > 0.75 || k.grabs.length || k.spin || k.flip || k.sig) w.__jump ??= a.game.sim.t; if (k.grabs.length || k.spin || k.flip || k.sig) w.__trick ??= a.game.sim.t; } } ev(e); }; a.play({ tutorial: true }); }); await p.waitForFunction(() => !!(window as any).__tm.app.tut && (window as any).__tm.app.state === 'run', null, { timeout: 60000 });
const look = () => p.evaluate(() => { const a = (window as any).__tm.app, m = a.game.sim, t = a.tut; const f = t?.mine?.find((x: any) => x.d - x.len / 2 > m.d - 2); return { trick: (window as any).__trick as number | undefined, on: !!t, i: t?.i ?? -1, wait: t?.wait ?? 0, stuck: !!t?.stuck, u: m.u as number, vu: m.vu as number, mode: m.mode as string, t: m.t as number, state: a.state as string, f: f ? { d: f.d - f.len / 2 - m.d, u: f.u } : null, title: document.querySelector('.teach h2, .hud h2')?.textContent ?? '' }; });
type L = Awaited<ReturnType<typeof look>>; const down = new Set<string>(), W = (ms: number) => p.waitForTimeout(ms), press = async (k: string) => { if (!down.has(k)) { down.add(k); await p.keyboard.down(k); } }, lift = async (...ks: string[]) => { for (const k of ks.length ? ks : [...down]) if (down.delete(k)) await p.keyboard.up(k); };
const hold = async (k: string, ms: number) => { await press(k); await W(ms); await lift(k); }, slow = () => W(250 + R() * 450), pick = <T>(l: T[]) => l[Math.floor(R() * l.length)], until = async (ok: (l: L) => boolean, ms: number) => { const e = Date.now() + ms; let l = await look(); while (!ok(l) && Date.now() < e && l.on) { await W(60); l = await look(); } return ok(l); };
/** Swing to one side, come back at the wake, try to pop on it. The timing is off by up to a quarter of a second. */
const jump = async (then: () => Promise<void> = async () => {}) => { const l = await look(), side = l.u >= 0 ? 1 : -1, out = side > 0 ? 'd' : 'a', back = side > 0 ? 'a' : 'd'; await press(out); await until((x) => Math.abs(x.u) > 6, 2600); await lift(out); await W(150 + R() * 300); await press(back); await press('Space'); await until((x) => Math.abs(x.u) < 3.6, 2600); await W(R() * 250); await lift(); if (await until((x) => x.mode === 'air', 500)) { await then(); await until((x) => x.mode !== 'air', 2500); } await slow(); };
const DO: ((n: number) => Promise<void>)[] = [
  async (n) => { if (n === 0) { await hold('ArrowLeft', 900); await slow(); await hold('ArrowRight', 700); return; } const only = await p.evaluate(() => { const l = [...document.querySelectorAll('.teach .keys kbd, .teach .keys .key')]; return l.length === 1 ? l[0].textContent!.trim().toLowerCase() : ''; }); const k = (only === 'a' || only === 'd') && R() < 0.75 ? only : pick(['a', 'd']); /* once the card shows a single key, three in four times that one */ await hold(k, n < 3 ? 350 : 1100 + R() * 900); await slow(); },
  async () => { const k = pick(['a', 'd']), o = k === 'a' ? 'd' : 'a'; await hold(k, 1300 + R() * 1500); await W(R() * 500); await hold(o, 900 + R() * 900); await slow(); },
  async (n) => { if (n < 3) { await hold('Space', 80 + R() * 200); await slow(); } else if (n < 6) { await hold('Space', 500 + R() * 900); await slow(); } else await jump(); },
  async (n) => { if (n === 0) { await hold('ArrowUp', 800); return; } await jump(async () => { await W(150 + R() * 350); await hold(pick(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']), 250 + R() * 700); }); },
  async (n) => { if (n === 0) { await hold('a', 500); return; } await jump(async () => { await W(120 + R() * 300); await hold(pick(['a', 'd']), 200 + R() * 600); }); },
  async (n) => { if (n === 0) { await hold('w', 500); return; } await jump(async () => { await W(120 + R() * 300); await hold(pick(['w', 's']), 300 + R() * 500); }); },
  async () => { await jump(async () => { if (R() < 0.6) { await W(200); await hold(pick(['ArrowUp', 'ArrowLeft']), 300 + R() * 300); } }); await hold('ArrowDown', 700 + R() * 1200); },
  async () => jump(),
  async (n) => { if (n === 0) { await hold('Shift', 200); return; } await jump(async () => { await W(150 + R() * 400); await hold('Shift', 100 + R() * 200); }); },
  async () => { const l = await look(); if (!l.f) { await W(200); return; } const e = l.f.u - l.u; if (Math.abs(e) > 0.5) await hold(e > 0 ? 'd' : 'a', Math.min(700, 120 + Math.abs(e) * 110)); else if (l.f.d < 12 && l.f.d > 0) { await press('Space'); await until((x) => !x.f || x.f.d < 4 + R() * 3, 1500); await lift(); await W(900); await hold(pick(['a', 'd']), 120); } else await W(160); },
  async () => { const l = await look(); if (l.f && l.f.d < 30 && Math.abs(l.f.u - l.u) < 1.8) { await W(200 + R() * 250); await hold(l.f.u > l.u ? 'a' : 'd', 500 + R() * 400); } else await W(120); },
];
const t0 = Date.now(); let skips = 0, at = -1, n = 0, since = 0, sim0 = 0; const rows: string[] = [], shots: number[] = [];
while (Date.now() - t0 < 420000) {
  const l = await look(); if (!l.on || (!whole && l.trick !== undefined)) break; if (!whole && l.t > 150) break; if (l.i !== at) { if (at >= 0) { rows.push(`seed ${seed} step ${at}: ${((Date.now() - since) / 1000).toFixed(0)} s, ${n} tries`); console.log(rows.at(-1)); } at = l.i; n = 0; since = Date.now(); if (!sim0) sim0 = l.t; await lift(); await W(1800 + R() * 2600); }
  if (l.wait > 0 || l.mode === 'fall' || l.state !== 'run') { await W(150); continue; } if (R() < 0.06) { await W(2500 + R() * 3500); continue; } if (R() < 0.05) await hold(pick(['w', 's', 'q', 'f', 'ArrowDown']), 200);
  if (n === 12 && !shots.includes(at)) { shots.push(at); await p.screenshot({ path: `.scratch/clumsy-${seed}-${at}.jpg`, type: 'jpeg' }); } if (l.stuck && n > 3) { await W(1500); console.log(`seed ${seed} step ${l.i}: gives up, Enter`); skips++; await p.keyboard.press('Enter'); await W(400); continue; } await DO[l.i](n++);
}
const e = await p.evaluate(() => { const w = window as any, a = w.__tm.app; return { tut: !!a.tut, falls: w.__falls, ride: w.__tm.game.sim.t, state: a.state, top: a.top?.name, lands: w.__lands ?? 0, jump: w.__jump ?? null, trick: w.__trick ?? null }; });
console.log(JSON.stringify({ seed, ...(whole ? { finished: !e.tut, skips } : {}), seconds: Math.round((Date.now() - t0) / 1000), ...e })); if (whole && e.tut) bad.push(`seed ${seed}: the tutorial was not finished after ${Math.round((Date.now() - t0) / 1000)} s`); await c.close(); return { jump: e.jump ?? Infinity, trick: e.trick ?? Infinity };
}
const list = seeds.split(',').map(Number), got = await Promise.all(list.map((s, i) => player(s, i === 0).catch((e) => { bad.push(`seed ${s}: ${(e as Error).message.slice(0, 300)}`); return null; })));
const slow: string[] = []; got.forEach((g, i) => { if (g && !(g.jump <= LIMIT)) (g.jump > 90 ? bad : slow).push(`seed ${list[i]}: first clean landing after ${g.jump.toFixed(0)} s, more than ${LIMIT}`); }); const sorted = (k: 'jump' | 'trick') => got.flatMap((g) => (g ? [g[k]] : [])).sort((x, y) => x - y), jumps = sorted('jump'), tricks = sorted('trick'), mid = tricks[tricks.length >> 1];
if (mid > LIMIT) slow.push(`the middle player lands the first grab, spin or flip after ${mid.toFixed(0)} s, more than ${LIMIT}`);
console.log(`first clean landing after ${jumps.map((x) => x.toFixed(0)).join(', ')} s; first grab, spin or flip after ${tricks.map((x) => x.toFixed(0)).join(', ')} s, ${tricks.filter((x) => x > LIMIT).length} of ${tricks.length} over ${LIMIT}`);
for (const l of [...bad, ...slow]) console.log('FAIL  ' + l); if (!bad.length && !slow.length) console.log('every first-time player gets there'); await b.close(); process.exit(bad.length ? 1 : slow.length ? 3 : 0);
