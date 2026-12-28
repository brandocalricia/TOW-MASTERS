import { createPacer, createRenderer, Frame } from './render/engine.ts';
import { Game, type RunOptions } from './game/game.ts';
import { modules, greyModules } from './game/modules.ts';
import { Keys } from './game/input.ts';
import { QUALITY, type QualityName } from './render/types.ts';
import { MAPS, type MapId } from './data/maps.ts';

const P = new URLSearchParams(location.search);
const map = (P.get('map') ?? 'pine') as MapId;
const renderer = await createRenderer(P.get('gl') === '1');
document.getElementById('app')!.append(renderer.domElement);
const game = new Game(renderer, P.get('grey') === '1' ? greyModules : modules), frame = new Frame();
const strong = P.get('gear') === 'end';
const opts = (): RunOptions => ({
  map, seed: Number(P.get('seed') ?? 7), cls: (P.get('cls') ?? 'board') as RunOptions['cls'], rideBonus: 1, weather: P.get('weather') ?? 'clear', hour: P.has('hour') ? Number(P.get('hour')) : MAPS[map].startHour,
  ride: strong ? { edge: 9, pop: 10, spin: 10, stability: 7, glide: 10 } : { edge: 2, pop: 2, spin: 2, stability: 5, glide: 2 }, boat: strong ? { engine: 9, ballast: 10, tower: 10, hull: 9 } : { engine: 1, ballast: 1, tower: 1, hull: 1 },
});
await game.load(opts(), QUALITY[(P.get('q') ?? 'high') as QualityName]);
await frame.setup(game.ctx, game.view);
const keys = new Keys(game.input);
keys.onAction = (a) => { if (a === 'restart') game.restart(opts()); if (a === 'pause') game.paused = !game.paused; };
if (P.get('bot')) game.autopilot(true, P.get('bot') as 'strong');
addEventListener('resize', () => frame.resize(game.ctx));
let last = performance.now(), hold = false; const pace = createPacer();
renderer.setAnimationLoop((t: number) => { if (hold || !pace(t)) return; const dt = Math.max(0, (t - last) / 1000); last = t; game.frame(dt); frame.render(game.ctx, game.view); });
/** Test hook: advance the game by exact time without waiting for it. */
(window as any).__tm = {
  game, frame, ready: true, hold: (v: boolean) => { hold = v; last = performance.now(); },
  skip: (sec: number) => { for (let i = 0; i < sec * 60; i++) game.frame(1 / 60); }, draw: () => { game.frame(1 / 60); frame.render(game.ctx, game.view); },
};
