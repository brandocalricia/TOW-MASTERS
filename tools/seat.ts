// A seat for a play tester who thinks slowly: a real hidden browser with real keys and clicks. The game's clock stands still between two messages.
// node tools/seat.ts <port of the seat> <address of the game> [new|ready|all] [width] [height] [pixels per CSS pixel]
//   new: a first start. ready: rider made and tutorial done, nothing bought. all: everything unlocked (.scratch/unlock-everything.txt).
// Talk to it with: curl -s localhost:<seat> --data-binary 'hold a 800; wait 300; tap Space; shot'
//   hold <key> <ms> | down <key> | up <key> | tap <key> | wait <ms> | click <x> <y> | point <x> <y> | wheel <y> | type <text> | text <visible text to click> | until <menu|run|wipeout|results...> | film <ms between> <count> | zoom <x> <y> <w> <h> | reload | goto <address> | drag <x> <y> <to x> <to y>
// Keys by their Playwright names: a, d, w, s, Space, ArrowLeft, Enter, Escape, Shift, Tab. Every answer ends with what is on the screen in words and the path of a picture.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { newSave, importCode, SAVE_KEY } from '../src/game/save.ts';
import { NEUTRAL } from '../src/data/look.ts';
const [port = '7001', url = 'http://localhost:4173/', who = 'new', w = '1440', h = '900', dpr = '1'] = process.argv.slice(2), dir = `.scratch/seat/${port}`; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr })).newPage(), errors: string[] = []; p.on('pageerror', (e) => errors.push('PAGE ERROR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 300)); });
let save = null as ReturnType<typeof newSave> | null; if (who !== 'new') { save = who === 'all' && existsSync('.scratch/unlock-everything.txt') ? importCode(readFileSync('.scratch/unlock-everything.txt', 'utf8')) : newSave(); save.flags = { ...save.flags, tutorial: true, intro: true }; save.look = { ...NEUTRAL, name: 'Tester' }; }
await p.addInitScript(([k, v]) => {
  const g = window as any; g.__tmNoFocus = true; if (v && !localStorage.getItem(k)) localStorage.setItem(k, v);
  // one clock for pictures and for performance.now, which stops while the seat is held
  const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window); let lost = 0, since = -1, id = 1e6; const waiting = new Map<number, FrameRequestCallback>();
  performance.now = () => (since >= 0 ? since : now()) - lost; const ask = (i: number, f: FrameRequestCallback) => raf((t) => { if (!waiting.has(i)) return; if (since >= 0) return; waiting.delete(i); f(t - lost); });
  window.requestAnimationFrame = (f) => { const i = ++id; waiting.set(i, f); if (since < 0) ask(i, f); return i; }; window.cancelAnimationFrame = (i) => { if (!waiting.delete(i)) caf(i); };
  g.__hold = (on: boolean) => { if (on === since >= 0) return; if (on) since = now(); else { lost += now() - since; since = -1; for (const [i, f] of waiting) ask(i, f); } };
}, [SAVE_KEY, save ? JSON.stringify(save) : ''] as const);
const hold = (on: boolean) => p.evaluate((on) => (window as any).__hold?.(on), on), ready = () => p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
await p.goto(url); await ready(); await p.waitForTimeout(1200); await hold(true); let n = 0;
const look = () => p.evaluate(() => { const a = (window as any).__tm.app, m = a.game?.sim, r = (x: number) => Math.round(x * 100) / 100, riding = a.state !== 'menu' && m;
  const text = [...document.querySelectorAll('#ui')].map((e) => (e as HTMLElement).innerText).join('\n').replace(/\s*\n\s*/g, ' | ').slice(0, 1400), f = document.activeElement as HTMLElement | null;
  return `state: ${a.state}` + (riding ? `; rider: ${m.mode}, ${r(m.u)} m ${m.u < 0 ? 'left' : 'right'} of the boat's line, ${r(m.y - m.waterY)} m above the water, ridden ${Math.round(m.d)} m, speed ${r(m.speed)}, wobble ${r(m.wobble)}, flow ${r(m.flow)}, score ${a.game.score?.s?.score}` : '') + `; focus: ${f && f !== document.body ? (f.innerText || f.getAttribute('aria-label') || f.tagName).slice(0, 60).replace(/\s+/g, ' ') : 'nothing'}\nwords on screen: ${text}`; });
const shot = async (clip?: { x: number; y: number; width: number; height: number }) => { const f = `${process.cwd().replace(/\\/g, '/')}/${dir}/${String(++n).padStart(4, '0')}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 88, ...(clip ? { clip, scale: 'device' as const } : {}) }); return f; };
async function run(text: string): Promise<string> {
  const out: string[] = []; errors.length = 0; let pic = false; await hold(false);
  try {
    for (const line of text.split(';').map((x) => x.trim()).filter(Boolean)) {
      const [c, ...r] = line.split(/\s+/), rest = line.slice(c.length).trim();
      if (c === 'hold') { await p.keyboard.down(r[0]); await p.waitForTimeout(+r[1] || 200); await p.keyboard.up(r[0]); } else if (c === 'down') await p.keyboard.down(r[0]); else if (c === 'up') await p.keyboard.up(r[0]); else if (c === 'tap') await p.keyboard.press(r[0], { delay: 50 });
      else if (c === 'wait') await p.waitForTimeout(Math.min(20000, +r[0])); else if (c === 'click') await p.mouse.click(+r[0], +r[1]); else if (c === 'point') await p.mouse.move(+r[0], +r[1]); else if (c === 'wheel') await p.mouse.wheel(0, +r[0]); else if (c === 'type') await p.keyboard.type(rest, { delay: 30 });
      else if (c === 'text') await p.getByText(rest, { exact: false }).first().click({ timeout: 4000 }); else if (c === 'until') await p.waitForFunction((s) => (window as any).__tm?.ready && (window as any).__tm.app.state === s, r[0], { timeout: 60000 }); else if (c === 'goto') { await p.goto(r[0]); await ready(); await p.waitForTimeout(1000); } else if (c === 'drag') { await p.mouse.move(+r[0], +r[1]); await p.mouse.down(); await p.mouse.move(+r[2], +r[3], { steps: 12 }); await p.mouse.up(); } else if (c === 'reload') { await p.reload(); await ready(); await p.waitForTimeout(1000); }
      else if (c === 'film') { for (let i = 0; i < Math.min(12, +r[1] || 4); i++) { await p.waitForTimeout(+r[0] || 200); await hold(true); out.push('picture: ' + await shot()); await hold(false); } pic = true; } else if (c === 'zoom') { await hold(true); out.push('picture: ' + await shot({ x: +r[0], y: +r[1], width: +r[2], height: +r[3] })); await hold(false); pic = true; } else if (c === 'shot') { /* one always follows */ } else out.push(`unknown word: ${c}`);
    }
  } catch (e) { out.push('DID NOT WORK: ' + (e as Error).message.split('\n')[0]); }
  await p.waitForTimeout(60); await hold(true); out.push(await look()); if (!pic || /shot/.test(text)) out.push('picture: ' + await shot()); if (errors.length) out.push(...new Set(errors)); return out.join('\n') + '\n';
}
let queue: Promise<unknown> = Promise.resolve();
createServer((q, a) => { let t = ''; q.on('data', (x) => (t += x)); q.on('end', () => { queue = queue.then(() => run(t)).then((s) => a.end(s), (e) => a.end('SEAT BROKEN: ' + e.message + '\n')); }); }).listen(+port, '127.0.0.1', () => console.log(`seat ${port} ready`));
