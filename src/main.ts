import { shopItem } from './data/cosmetics-shop.ts';
import './ui/style.css';
import * as Engine from './render/engine.ts';
import { Game, type RunOptions } from './game/game.ts';
import { modules, greyModules } from './game/modules.ts';
import { Keys } from './game/input.ts';
import { QUALITY, type QualityName } from './render/types.ts';
import { MAPS, type MapId } from './data/maps.ts';
import { App } from './game/app.ts';
import { loadout } from './game/loadout.ts';
import type { BoatId, RideId } from './data/gear.ts';
import { makeTextures } from './ui/art.ts';
import { phone } from './ui/screens.ts';
import { debugBox } from './ui/debug.ts';

const P = new URLSearchParams(location.search), app = document.getElementById('app')!, ui = document.getElementById('ui')!;
let pacer: ((t: number) => boolean) | undefined = Engine.createPacer(60), limit = 60; const set = P.get('grey') === '1' ? greyModules : modules;
/** Touch-only devices cannot play, so they get a friendly page and download nothing heavy. */
const isPhone = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
let hold = false;
function loop(renderer: any, tick: (dt: number) => void) { let last = performance.now(); const line = new Engine.Line(renderer); renderer.setAnimationLoop((t: number) => { if (hold) { last = t; return; } if (!line.room() || (pacer && !pacer(t))) return; const dt = Math.max(0, (t - last) / 1000); last = t; tick(dt); line.sent(dt); }); }

const boot = document.getElementById('boot'); if (P.has('map')) boot?.remove();
if (isPhone && !P.has('map')) { boot?.remove(); ui.remove(); app.replaceWith(phone()); (window as any).__tm = { ready: true, phone: true }; }
else {
  makeTextures(); await Promise.race([Promise.all(['400 40px "Bowlby One"', '400 40px Knewave', '600 20px "Barlow Semi Condensed"', '800 20px "Barlow Semi Condensed"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]);
  try { const renderer = await Engine.createRenderer(P.get('gl') === '1'); app.append(renderer.domElement); if (P.get('map')! in MAPS) await direct(renderer); else await menus(renderer); } catch (e) { const p = document.createElement('p'); p.setAttribute('role', 'alert'); p.textContent = 'The game could not start. Reload the page to try again.'; boot?.append(p); throw e; }
}

/** Frame rate limit from the settings, 0 = none. */
function pace(n: number) { if (n !== limit) { limit = n; pacer = n ? Engine.createPacer(n) : undefined; } }
/** The real game: title, menus, runs. */
async function menus(renderer: any) {
  let store: Storage; try { store = localStorage; store.getItem('x'); } catch { const m = new Map<string, string>(); store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), memory: true } as unknown as Storage; }
  const a = new App(renderer, set, ui, store), dbg = P.get('debug') === '1' ? debugBox({ game: a.game, frame: a.frame, map: (m) => { a.save.pick.map = m as MapId; location.search = `?map=${m}&debug=1`; }, time: (h) => a.setTime(h) }) : null;
  (window as any).__tm = { limit: () => limit, app: a, game: a.game, frame: a.frame, ready: false, hold: (v: boolean) => { hold = v; }, skip: (sec: number, while_ = '') => { const all = a.game.modules; a.game.modules = all.filter((m) => m.name !== 'water'); a.draws = false; for (let i = 0; i < sec * 60 && (!while_ || a.state === while_); i++) a.tick(1 / 60); a.draws = true; if (a.game.modules.length < all.length) a.game.modules = all; }, draw: () => a.tick(1 / 60) };
  loop(renderer, (dt) => { pace(a.cap); a.tick(dt); dbg?.(dt); }); if (P.has('play')) a.startIn(P.get('play')!); await a.boot(); (window as any).__tm.ready = true;
}
/** ?map=...: straight into a run without menus, for tests and screenshots. */
async function direct(renderer: any) {
  ui.style.display = P.get('debug') === '1' ? '' : 'none'; const map = P.get('map') as MapId, game = new Game(renderer, set), frame: any = new Engine.Frame(), strong = P.get('gear') === 'end';
  const opts = (): RunOptions => ({
    map, seed: Number(P.get('seed') ?? 7), cls: (P.get('cls') ?? 'board') as RunOptions['cls'], rideBonus: 1, weather: P.get('weather') ?? 'clear', hour: P.has('hour') ? Number(P.get('hour')) : MAPS[map].startHour,
    ride: strong ? { edge: 9, pop: 10, spin: 10, stability: 7, glide: 10 } : { edge: 2, pop: 2, spin: 2, stability: 5, glide: 2 }, boat: strong ? { engine: 9, ballast: 10, tower: 10, hull: 9 } : { engine: 1, ballast: 1, tower: 1, hull: 1 },
  });
  // ?boat=offshore&lv=3&ride=couch pick the gear that is drawn
  const lv = Number(P.get('lv') ?? 0), byClass: Record<string, RideId> = { ski: 'woodskis', board: 'proboard', knee: 'kneeboard', skate: 'wakeskate', foot: 'barefoot', foil: 'hydrofoil', hover: 'hoverboard', heavy: 'couch', shark: 'shark' };
  const line = shopItem('rope-' + P.get('rope')); if (line) loadout.rope = { color: line.color!, color2: line.color2!, style: line.style };
  loadout.boat = (P.get('boat') ?? 'skiff') as BoatId; loadout.levels = { engine: lv, ballast: lv, tower: lv, hull: lv }; loadout.ride = (P.get('ride') ?? byClass[P.get('cls') ?? 'board']) as RideId;
  await game.load(opts(), QUALITY[(P.get('q') ?? 'high') as QualityName]); game.frame(1 / 60); await frame.setup(game.ctx, game.view);
  const keys = new Keys(game.input); game.onStepped = () => keys.seen(); keys.onAction = (a) => { if (a === 'restart') game.restart(opts()); if (a === 'pause') game.paused = !game.paused; }; if (P.get('bot')) game.autopilot(true, P.get('bot') as 'strong');
  window.addEventListener('resize', () => frame.resize(game.ctx)); const setTime = (h: number) => { game.hour = h; frame.setHour?.(h); }, dbg = P.get('debug') === '1' ? debugBox({ game, frame, map: (m) => { P.set('map', m); location.search = P.toString(); }, time: setTime }) : null;
  loop(renderer, (dt) => { game.frame(dt); frame.render(game.ctx, game.view); dbg?.(dt); });
  /** Test hook: advance the game by exact time without waiting for it. */
  (window as any).__tm = { game, frame, ready: true, bench: async (o = {}) => (await import('./game/benchmark.ts')).run(game, frame, o), hold: (v: boolean) => { hold = v; }, skip: (sec: number) => { for (let i = 0; i < sec * 60; i++) game.frame(1 / 60); }, draw: () => { game.frame(1 / 60); frame.render(game.ctx, game.view); } };
}
