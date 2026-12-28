// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import { Water } from '../render/water.ts';
import type { ModuleSet } from './game.ts';
import { GreyBoat, GreyProps, GreyRider, GreyWater } from '../render/greybox.ts';

export const greyModules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
export const modules: ModuleSet = greyModules.map((g) => g.name === 'water' ? { name: 'water', make: () => new Water() } : g);
