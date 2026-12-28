// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import type { ModuleSet } from './game.ts';
import { loadout } from './loadout.ts';
import { Water } from '../render/water.ts';
import { Boat } from '../render/boat.ts';
import { Rider } from '../render/rider/rider.ts';
import { BOARD_GRAPHICS } from '../render/rides.ts';
import { GreyBoat, GreyProps, GreyRider, GreyWater } from '../render/greybox.ts';
import { Props } from '../render/props.ts';
import { Showpieces } from '../render/showpieces.ts';
import { Wildlife } from '../render/wildlife.ts';
import { EventDirector } from '../render/events.ts';
import { SeaMonster } from '../render/monster.ts';
import { Areas } from '../render/areas.ts';

export const greyModules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
/** Boat and rider are made again whenever `loadout` changes, the rest stays for the whole map. */
export const modules: ModuleSet = [
  { name: 'water', make: () => new Water() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new Boat({ id: loadout.boat, levels: loadout.levels }) },
  { name: 'rider', make: () => new Rider({ look: loadout.look ?? undefined, secret: loadout.secret ?? undefined, ride: loadout.ride, graphic: loadout.graphic ? BOARD_GRAPHICS[loadout.graphic % BOARD_GRAPHICS.length].id : undefined, rope: loadout.rope }) },
];
