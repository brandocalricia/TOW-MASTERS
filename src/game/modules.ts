// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import type { ModuleSet } from './game.ts';
import { LandModule } from '../render/land.ts';
import { GreyBoat, GreyProps, GreyRider, GreyWater } from '../render/greybox.ts';

export const greyModules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
export const modules: ModuleSet = [{ name: 'land', make: () => new LandModule() }, ...greyModules];
