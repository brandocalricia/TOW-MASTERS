// The seams between riding alone and riding together: matches that begin or vanish at the worst moment. Needs the online server.
// node tests/browser/handover.ts [port] [picture folder]
import { chromium, type Page } from 'playwright';
import { mkdirSync } from 'node:fs';
import { newSave, SAVE_KEY } from '../../src/game/save.ts';
import { NEUTRAL } from '../../src/data/look.ts';
const [port = '5310', dir = '.scratch/handover'] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const bad: string[] = [], ok = (v: unknown, m: string, more: unknown = '') => { console.log(v ? 'ok   ' : 'FAIL ', m, more); if (!v) bad.push(m); }, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
async function player(name: string): Promise<Page> {
  const c = await b.newContext({ viewport: { width: 800, height: 500 } }), p = await c.newPage(); p.on('pageerror', (e) => ok(false, `${name}: ${e.message}`)); const s = newSave(); s.flags = { tutorial: true, intro: true }; s.look = { ...NEUTRAL }; s.settings = { preset: 'low' };
  await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); (window as any).__tmNoFocus = true; }, [SAVE_KEY, JSON.stringify(s)]); await p.goto(`http://localhost:${port}/`); await p.waitForFunction(() => (window as any).__tm?.ready && !document.getElementById('boot'), null, { timeout: 150000 }); await p.keyboard.press('Enter'); await wait(700);
  await p.evaluate((n) => (window as any).__tm.app.net.signUp(n), name); await p.waitForFunction(() => (window as any).__tm.app.net.on.me, null, { timeout: 30000 }); return p;
}
const js = <T,>(p: Page, code: string) => p.evaluate((c) => (0, eval)(`(()=>{const a=__tm.app,n=a.net,o=n.on,g=a.game;${c}})()`), code) as Promise<T>, till = (p: Page, code: string, ms = 60000) => p.waitForFunction((c) => (0, eval)(`(()=>{const a=__tm.app,n=a.net,o=n.on,g=a.game;return !!(${c})})()`), code, { timeout: ms }).then(() => true, () => false);
const state = (p: Page) => js<string>(p, `return JSON.stringify({state:a.state,stage:n.stage,top:a.top&&a.top.name,phase:n.room&&n.room.phase,net:!!g.net,cover:document.querySelectorAll('.load').length,mods:g.modules.length,set:g.set.length})`);
const calm = async (p: Page, what: string) => { const good = await till(p, `a.state==='menu'&&!a.busy&&a.top&&a.top.name!=='vote'&&!g.net&&n.stage==='off'&&!document.querySelector('.load')&&g.modules.length===g.set.length`, 60000); ok(good, what, good ? '' : await state(p)); if (!good) await p.screenshot({ path: `${dir}/${bad.length}.jpg`, type: 'jpeg' }); };
const rules = (map: string, mode = 'free', bots = 2) => `o.act({t:'rules',rules:{map:'${map}',mode:'${mode}',bots:${bots},seconds:60}});o.act({t:'start'})`;
try {
  const p = await player('Seam A'); const party = async () => { await js(p, `if(!o.party)o.newParty()`); await till(p, `o.party&&o.party.phase!=='ride'`, 9000); };
  // 1. leaving while the map is being built, on another map
  await party(); await js(p, rules('coral')); await till(p, `n.stage==='loading'&&a.state==='loading'`, 9000); await wait(700); await js(p, `n.leave()`); await calm(p, 'leaving in the middle of loading');
  // 2. a match for a second party arrives while the first is still loading
  const q = await player('Seam B'); await js(q, `o.newParty()`); await till(q, 'o.party', 9000); const code = await js<string>(q, 'return o.party.code');
  await party(); await js(p, rules('redrock')); await till(p, `n.stage==='loading'&&a.state==='loading'`, 9000); await wait(500); await js(p, `o.join('${code}')`); await till(q, 'o.party.seats.length===2', 9000); await js(q, rules('pine')); ok(await till(p, `n.stage==='riding'&&g.net&&g.ctx.map.id==='pine'&&g.modules.length===g.set.length&&!document.querySelector('.load')`, 90000), 'a second match replaces the first while it loads', await state(p));
  // 3. watching: changing riders faster than they are built leaves nobody behind in the world
  const count = `(()=>{let k=0;g.ctx.scene.traverse(()=>k++);return k})()`; await js(p, 'n.leave()'); await calm(p, 'leaving a ride'); await js(q, `o.act({t:'stop'})`); await till(q, "n.stage==='done'", 20000); await wait(800); await js(q, rules('pine')); await till(q, "n.stage==='riding'", 60000); await js(p, `o.join('${code}',true)`); ok(await till(p, `n.stage==='riding'&&g.follow>=0`, 90000), 'watching begins'); await wait(4000); await js(p, `window.__f=g.follow;window.__n=${count}`);
  for (let i = 0; i < 7; i++) { await js(p, 'n.other(1)'); await wait(40); } await wait(6000); for (let i = 0; i < 6 && !(await js<boolean>(p, 'return g.follow===__f')); i++) { await js(p, 'n.other(1)'); await wait(2500); } const [was, now] = await js<[number, number]>(p, `return [__n,${count}]`); ok(Math.abs(now - was) < 60, 'quick changes of rider leave nothing behind', `${was} parts before, ${now} after`);
  ok(await js<boolean>(p, `const r=g.modules.filter(m=>m.name==='boat').length===1;return r`), 'one boat'); await js(p, 'n.leave()'); await calm(p, 'leaving while watching');
  // 4. a match begins during a ride alone: that ride is paid, the match starts, and afterwards riding alone works
  await js(q, `o.act({t:'stop'})`); await wait(1200); await js(p, `o.join('${code}')`); await till(p, 'o.party', 9000); await js(p, `a.play({})`); await till(p, `a.state==='run'`); await js(p, `g.autopilot(true,'strong')`); await wait(9000); const before = await js<number>(p, 'return a.save.totals.runs'); await js(q, rules('pine', 'trick')); ok(await till(p, `n.stage==='riding'&&g.net`, 90000), 'a match begins during a ride alone'); ok((await js<number>(p, 'return a.save.totals.runs')) === before + 1, 'the ride alone was banked first');
  // 5. Esc opens the menu over the ride, a dare is refused, the ride goes on
  await wait(6000); await p.keyboard.press('Escape'); await wait(500); ok(await js<boolean>(p, `return a.depth>0&&a.state==='run'&&!g.paused`), 'the menu opens over a ride that goes on'); const d0 = await js<number>(p, 'return g.net.predict.n'); await wait(1000); ok((await js<number>(p, 'return g.net.predict.n')) - d0 > 60, 'still riding behind the menu'); await p.keyboard.press('Escape');
  ok(await till(p, `n.stage==='done'&&a.top.name==='netresults'`, 90000), 'results'); await js(p, 'n.leave();a.toMenu()'); await calm(p, 'back in the menu');
  // 6. a vote that never becomes a ride
  await party(); await js(p, `o.act({t:'rules',rules:{map:'vote',mode:'trick',bots:1}});o.act({t:'start'})`); ok(await till(p, `a.top&&a.top.name==='vote'`, 9000), 'the vote page'); await p.keyboard.press('Escape'); await calm(p, 'Esc leaves the vote');
  await js(p, 'a.play({})'); ok(await till(p, `a.state==='run'&&g.sim.d>3&&!g.net&&!g.sim.free`, 60000), 'riding alone works after all of it', await state(p));
} catch (e) { ok(false, String(e).slice(0, 300)); }
await b.close(); console.log(bad.length ? `FAILED ${bad.length}` : 'all good'); process.exit(bad.length ? 1 : 0);
