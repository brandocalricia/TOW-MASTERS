// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import type { ModuleSet } from './game.ts';
import { Boat } from '../render/boat.ts';
import { Rider } from '../render/rider/rider.ts';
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
export const modules: ModuleSet = greyModules.map((m) => (m.name === 'boat' ? { name: 'boat', make: () => new Boat() } : m.name === 'rider' ? { name: 'rider', make: () => new Rider() } : m));
