// Every number that decides how fast Tow Bucks come in. Tuned with tools/bots/economy.ts; results in ECONOMY.md.
import type { MapId } from './maps.ts';
export const PAY = {
  /** score pay = scale * (score / par) ^ power. Twice the pay takes far more than twice the score, so no trick can be farmed. */
  scale: 175, power: 0.47,
  /** what an average rider scores on starter gear, so every map pays about the same */
  par: { pine: 29000, coral: 24000, redrock: 43000, neon: 18000, glacier: 19500, sunken: 25000, storm: 21000 } as Record<MapId, number>,
  coin: 3,
  /** different tricks in one run */
  kind: 9, kindMax: 14,
  /** first time ever for a Trick Book trick, times its difficulty */
  firstTrick: 45,
  /** a map not ridden in the last two runs */
  fresh: 0.25,
  /** same map and same ride again and again */
  repeat: [1, 1, 0.9, 0.8, 0.7],
  newRide: 120, newMap: 250, record: 80, secretFirst: 500, secretAgain: 40, show: 40, event: 300,
};
export const MAX_LEVEL = 5;
/** Boat upgrade price: the boat's own base cost, rising with the level being bought (1 to 5). */
export const upgradePrice = (upCost: number, level: number) => Math.round((upCost * (0.55 + 0.45 * level)) / 10) * 10;
