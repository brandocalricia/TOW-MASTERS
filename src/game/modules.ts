// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import type { ModuleSet } from './game.ts';
import { Boat } from '../render/boat.ts';
import { Rider } from '../render/rider/rider.ts';
import { GreyBoat, GreyProps, GreyRider, GreyWater } from '../render/greybox.ts';

export const greyModules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
export const modules: ModuleSet = greyModules.map((m) => (m.name === 'boat' ? { name: 'boat', make: () => new Boat() } : m.name === 'rider' ? { name: 'rider', make: () => new Rider() } : m));
