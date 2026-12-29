// Every number that decides how fast Tow Bucks come in. Tuned with tools/bots/economy.ts; results in ECONOMY.md.
import type { MapId } from './maps.ts';
export const PAY = {
  /** score pay = scale * (score / par) ^ power. Twice the pay takes far more than twice the score, so no trick can be farmed. */
  scale: 165, power: 0.69,
  /** what an average rider scores on starter gear, so every map pays about the same */
  par: { pine: 22000, coral: 23500, redrock: 28000, neon: 25500, glacier: 26000, sunken: 24500, storm: 25000 } as Record<MapId, number>,
  /** every line of a run is multiplied by its map: the later the map, the better the pay */
  map: { pine: 1, coral: 1.2, redrock: 1.65, neon: 1.95, glacier: 2.3, sunken: 2.8, storm: 3.3 } as Record<MapId, number>,
  coin: 2,
  /** different tricks in one run */
  kind: 4, kindMax: 14,
  /** first time ever for a Trick Book trick, times its difficulty */
  firstTrick: 10,
  /** a map not ridden in the last two runs */
  fresh: 0.25,
  /** same map and same ride again and again */
  repeat: [1, 1, 0.9, 0.8, 0.7],
  newRide: 40, newMap: 80, record: 40, secretFirst: 400, secretAgain: 40, show: 30, event: 200, monster: 1000, monsterAgain: 200,
};
/** Sponsors: the second thing that multiplies a run. One star for every goal, ride, boat, boat upgrade and hidden place (starsOf in progress.ts). */
export interface Sponsor { stars: number; name: string; pay: number }
export const SPONSORS: readonly Sponsor[] = [
  { stars: 0, name: 'No sponsor yet', pay: 1 },
  { stars: 8, name: 'Gus’s Bait Shop', pay: 1.1 },
  { stars: 18, name: 'Lakeside Snack Bar', pay: 1.2 },
  { stars: 32, name: 'Soggy Sock Laundry', pay: 1.3 },
  { stars: 50, name: 'Big Dave’s Boat Repair', pay: 1.45 },
  { stars: 75, name: 'Quack Sunscreen', pay: 1.6 },
  { stars: 105, name: 'Fizz Tsunami Soda', pay: 1.8 },
  { stars: 134, name: 'Channel Splash TV', pay: 2 },
  { stars: 154, name: 'Moonwater Watches', pay: 2.25 },
  { stars: 168, name: 'Rubber Duck Airlines', pay: 2.5 },
  { stars: 180, name: 'The Admiral’s Bank', pay: 2.8 },
  { stars: 198, name: 'Hollowback Root Beer', pay: 3.2 },
  { stars: 214, name: 'World Tow Tour', pay: 3.8 },
];
const nice = (n: number) => { const s = n < 1000 ? 10 : n < 5000 ? 50 : n < 20000 ? 100 : n < 100000 ? 500 : 1000; return Math.round(n / s) * s; };
/** Price of something that only changes looks. The shop lists say how special a piece is (600 a simple cap, 9600 the best costume); pay grows through a career, so prices spread out much further than that. A more special piece always costs more. */
export const LOOKS = { from: 600, price: 250, power: 1.98 };
export const lookPrice = (worth: number) => (worth <= 0 ? 0 : nice(LOOKS.price * (worth / LOOKS.from) ** LOOKS.power));
export const MAX_LEVEL = 5;
/** Boat upgrade price: the boat's own base cost, rising with the level being bought (1 to 5). */
export const upgradePrice = (upCost: number, level: number) => Math.round((upCost * (0.55 + 0.45 * level)) / 10) * 10;
