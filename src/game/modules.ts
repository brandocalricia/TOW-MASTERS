// Which module draws what. Finished modules replace the grey ones here; ?grey=1 forces the plain shapes.
import type { ModuleSet } from './game.ts';
import { loadout } from './loadout.ts';
import { LandModule } from '../render/land.ts';
import { Water, caustics } from '../render/water.ts';
import { causticHook } from '../render/propbank.ts';
import { Boat } from '../render/boat.ts';
import { Rider } from '../render/rider/rider.ts';
import { Driver } from '../render/rider/drivers.ts';
import { BOARD_GRAPHICS } from '../render/rides.ts';
import { GreyBoat, GreyProps, GreyRider, GreyWater } from '../render/greybox.ts';
import { Props } from '../render/props.ts';
import { Showpieces } from '../render/showpieces.ts';
import { Wildlife } from '../render/wildlife.ts';
import { EventDirector } from '../render/events.ts';
import { SeaMonster } from '../render/monster.ts';
import { Areas } from '../render/areas.ts';
import { Precipitation } from '../render/precip.ts';
import { Ghosts } from '../render/ghosts.ts';

export const greyModules: ModuleSet = [
  { name: 'water', make: () => new GreyWater() }, { name: 'props', make: () => new GreyProps() },
  { name: 'boat', make: () => new GreyBoat() }, { name: 'rider', make: () => new GreyRider() },
];
causticHook.fn = caustics; // light lines under docks, hulls and ramps
let water: Water | null = null;
/** Boat and rider are made again whenever `loadout` changes, the rest stays for the whole map. */
export const modules: ModuleSet = [
  { name: 'land', make: () => new LandModule() }, { name: 'water', make: () => (water = new Water()) },
  { name: 'props', make: () => new Props() }, { name: 'shows', make: () => new Showpieces() }, { name: 'areas', make: () => new Areas() },
  { name: 'wildlife', make: () => new Wildlife() }, { name: 'events', make: () => new EventDirector({ get: () => water?.plankton ?? 0, set: (v) => water?.setPlankton(v) }) }, { name: 'monster', make: () => new SeaMonster() }, { name: 'precip', make: () => new Precipitation() },
  { name: 'boat', make: () => new Boat({ id: loadout.boat, levels: loadout.levels, skin: loadout.skin }) },
  { name: 'rider', make: () => new Rider({ look: loadout.look ?? undefined, ride: loadout.ride, graphic: loadout.graphic ? BOARD_GRAPHICS[loadout.graphic % BOARD_GRAPHICS.length].id : undefined, rope: loadout.rope }) },
  { name: 'driver', make: () => new Driver({ id: loadout.driver }) }, { name: 'ghosts', make: () => new Ghosts() },
];
