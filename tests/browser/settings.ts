// Every setting, changed on the real page with real keys: does the change reach the game, and does Reset line bring it back?
// node tests/browser/settings.ts <port> [ids,ids]
import { chromium } from 'playwright';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { NEUTRAL } from '../../src/data/look.ts';
import { SETTINGS } from '../../src/data/settings.ts';
const [port = '5207', only = ''] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), bad: string[] = [];
p.on('pageerror', (e) => bad.push('page error: ' + e.message));
const s = newSave(); s.flags = { tutorial: true, intro: true, adult: true }; s.look = { ...NEUTRAL }; s.pins = ['fs360'];
await p.addInitScript(([k, v]) => { localStorage.setItem(k, v); const w = window as any; w.__tmNoFocus = true; w.__fs = 0; Element.prototype.requestFullscreen = async function () { w.__fs = 1; }; }, [SAVE_KEY, JSON.stringify(s)]);
/** What the game itself holds or draws after the change, not what the menu says. */
const G = 'a.game.ctx.quality', hud = (id: string) => `getComputedStyle(a.hud.part('${id}')).display`, V: Record<string, string> = {
  fullscreen: 'window.__fs', play: '[a.cap, a.autoRung].join()', fpsLimit: 'T.limit()', brightness: 'T.bright()', fps: 'getComputedStyle(document.querySelector(".fpsbox")).display',
  camDist: 'a.game.cam.s.distance', camHeight: 'a.game.cam.s.height', fov: 'a.game.cam.s.fov', motion: 'a.game.cam.s.motion', shake: 'a.game.cam.s.shake', ramp: 'a.game.cam.s.ramp',
  landHelp: 'a.options().landHelp', hints: hud('hints'), nextBuy: 'T.nextBuy()', replay: 'T.replay()', autoPause: 'T.autoPause()', countIn: 'T.countIn()', day: '[a.game.dayMinutes, a.game.timePaused].join()', units: 'a.hud.units',
  rumble: 'a.v.rumble', toggleGrabs: 'a.keys.toggleGrabs', invertFlips: 'T.flips()', mouse: '[a.nav.mouse, a.ui.classList.contains("nomouse")].join()', lang: 'T.audio().lang', talk: 'T.audio().frequency', muteBlur: 'T.blur()',
  hudAll: hud('score'), hudSize: 'a.hud.part("score").style.scale', hudOpacity: 'a.hud.root.style.opacity', 'h.score': hud('score'), 'h.live': 'a.hud.part("live").style.display', others: 'a.game.ctx.others', quiet: 'a.notices.quietly', 'h.combo': hud('combo'), 'h.flow': hud('flow'), 'h.speed': hud('speed'), 'h.balance': hud('balance'), 'h.trick': hud('trick'), 'h.pins': hud('pins'), 'h.power': hud('power'), 'h.ahead': hud('ahead'), 'h.goals': hud('toast'), 'h.music': hud('song'),
  text: 'getComputedStyle(document.documentElement).fontSize', contrast: 'getComputedStyle(document.querySelector(".vals")).borderImageSource.length > 9', subtitles: 'T.audio().subtitles', subSize: 'getComputedStyle(a.hud.part("subs").firstElementChild ?? a.hud.part("subs")).getPropertyValue("--subs")', markers: 'a.game.modules.map((q) => q.m.markers).find((x) => x !== undefined)', palette: 'getComputedStyle(document.documentElement).getPropertyValue("--good")',
  calm: '[a.game.cam.s.shake, a.game.cam.s.motion, a.game.cam.s.ramp].join()', still: 'document.documentElement.hasAttribute("data-still")', noFlash: 'T.flash()', speed: 'T.speed()',
};
await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 }); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
await p.evaluate(async () => {
  const { audio } = await import('/src/audio/audio.ts' as string), { G } = await import('/src/render/shared.ts' as string), a = (window as any).__tm.app, vols: Record<string, number> = {}, drv = {}; const sv = audio.setVolume.bind(audio), sd = audio.setDriver.bind(audio); audio.setVolume = (k: string, v: number) => { vols[k] = v; sv(k, v); }; audio.setDriver = (o: object) => { Object.assign(drv, o); sd(o); }; a.applySettings();
  const inRun = (f: () => unknown) => { const was = a.state; a.state = 'run'; try { return f(); } finally { a.state = was; } };
  (window as any).T = { vol: (k: string) => vols[k], audio: () => drv, limit: () => (window as any).__tm.limit(), flash: () => G.flashAmt.value, bright: () => a.frame.brightness?.value ?? a.frame.post?.brightness?.value ?? a.renderer.domElement.style.filter,
    blur: () => { window.dispatchEvent(new Event('blur')); const v = vols.master; window.dispatchEvent(new Event('focus')); return v; }, speed: () => inRun(() => { a.applySettings(); return a.game.timeScale; }),
    autoPause: () => { let n = 0; const q = a.pause; a.pause = () => { n++; }; inRun(() => window.dispatchEvent(new Event('blur'))); window.dispatchEvent(new Event('focus')); a.pause = q; return n; },
    flips: () => { const g = a.game, m = g.sim.mode, i = { ...g.input }; g.sim.mode = 'air'; g.input.fwd = true; g.input.back = false; const r = g.flipped().fwd; g.sim.mode = m; Object.assign(g.input, i); return r; },
    replay: () => { let n = 0; const q = a.game.startReplay, z = a.settle, r = a.showResults, was = a.state; a.game.startReplay = () => { n++; return false; }; a.settle = a.showResults = () => {}; a.state = 'wipeout'; a.afterFall(); a.game.startReplay = q; a.settle = z; a.showResults = r; a.state = was; a.hud.root.style.display = ''; return n; },
    countIn: () => { let n = 0; const q = a.count, c = a.clear, was = a.state; a.count = () => { n++; }; a.clear = () => {}; a.state = 'paused'; a.resume(); a.count = q; a.clear = c; a.state = was; a.game.paused = false; a.keys.enabled = false; return n; },
    nextBuy: async () => { const { garage } = await import('/src/ui/garage.ts' as string), st = a.stage.show, purse = a.save.bucks; a.stage.show = async () => {}; a.save.bucks = 400; /* enough for the first ride in the list */ const sc = garage(a); a.ui.append(sc.el); let n = 0; for (const r of sc.el.querySelectorAll('[data-row]')) { (r as any).onfocus?.(); r.dispatchEvent(new Event('focus')); n += /Best next buy/.test(sc.el.textContent) ? 1 : 0; } sc.el.remove(); a.stage.show = st; a.save.bucks = purse; return n > 0; } };
});
await p.evaluate(() => (document.querySelector('[data-go=settings]') as HTMLElement).click()); await p.waitForTimeout(900);
let n = 0; for (const x of SETTINGS) {
  if (only && !only.split(',').includes(x.id)) continue; const probe = x.id.startsWith('g.') ? `JSON.stringify(${G}['${x.id.slice(2)}'])` : x.id === 'preset' ? `JSON.stringify(${G})` : x.id.startsWith('v.') ? `T.vol('${x.id.slice(2)}')` : V[x.id]; if (!probe) { bad.push(`${x.id}: no probe for this setting, add one`); continue; }
  const read = () => p.evaluate(`(async () => { const a = window.__tm.app, T = window.T; return String(await (${probe})); })()`) as Promise<string>;
  if (!(await p.evaluate((id) => { const e = document.querySelector(`.sets [data-set="${id}"]`) as HTMLElement; e?.focus(); return !!e; }, x.id))) { await p.evaluate((q) => (document.querySelector(`[data-sec=${q}]`) as HTMLElement).focus(), x.section); await p.waitForTimeout(60); await p.evaluate((id) => (document.querySelector(`.sets [data-set="${id}"]`) as HTMLElement).focus(), x.id); }
  await p.waitForTimeout(40); const before = await read(), top = x.type === 'range' ? await p.evaluate((id) => Number((window as any).__tm.app.v[id]), x.id) >= x.max : x.type === 'pick' ? x.options.at(-1)![0] === x.def : false; await p.keyboard.press(top ? 'Shift+ArrowLeft' : x.type === 'range' ? 'Shift+ArrowRight' : 'ArrowRight'); await p.waitForTimeout(60); let after = await read();
  if (after === before && x.id === 'g.water') { await p.keyboard.press('ArrowLeft'); after = await read(); } n++; if (after === before) bad.push(`${x.id} (${x.name}): the game does not notice the change (${before})`);
  await p.keyboard.press('x'); await p.waitForTimeout(60); const back = await read(); if (back !== before && !(x.id === 'fullscreen')) bad.push(`${x.id}: Reset line gives ${back}, was ${before}`); if (process.argv.includes('-v')) console.log(x.id, before.slice(0, 40), '->', after.slice(0, 40));
  if (x.id === 'preset' || x.id.startsWith('g.')) await p.evaluate(() => (window as any).__tm.app.set('preset', 'auto'));
}
// Unhinged asks for the age once, and nothing changes until the answer.
if (!only) { const asked = await p.evaluate(() => { const a = (window as any).__tm.app; a.save.flags.adult = false; a.set('lang', 'wild'); return [a.top?.name, a.v.lang]; }); if (asked[0] !== 'ask' || asked[1] === 'wild') bad.push('Unhinged came on without the age question: ' + asked.join(', ')); await p.keyboard.press('Escape'); if (await p.evaluate(() => (window as any).__tm.app.v.lang === 'wild')) bad.push('Esc on the age question turned Unhinged on'); }
console.log(bad.length ? [...new Set(bad)].join('\n') : 'every setting reaches the game', `(${n} settings)`); await b.close(); process.exit(bad.length ? 1 : 0);
