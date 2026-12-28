// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import type { ModuleSet } from './game.ts';
import { LandModule } from '../render/land.ts';
import { GreyBoat, GreyProps, GreyRider, GreyWater } from '../render/greybox.ts';
import { Props } from '../render/props.ts';
import { Showpieces } from '../render/showpieces.ts';
import { Wildlife } from '../render/wildlife.ts';
import { EventDirector } from '../render/events.ts';
import { SeaMonster } from '../render/monster.ts';
import { Areas } from '../render/areas.ts';

/** ?boat=offshore&lv=3 for testing; the garage passes real choices. */
function boatFromUrl() { const q = new URLSearchParams(location.search), l = Number(q.get('lv') ?? 0); return { id: (q.get('boat') ?? 'skiff') as BoatId, levels: { engine: l, ballast: l, tower: l, hull: l } }; }
export const greyModules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
export const modules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new Props() }, { name: 'shows', make: () => new Showpieces() }, { name: 'wildlife', make: () => new Wildlife() }, { name: 'events', make: () => new EventDirector() }, { name: 'monster', make: () => new SeaMonster() }, { name: 'areas', make: () => new Areas() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
