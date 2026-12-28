// Every number that decides how fast Tow Bucks come in. Tuned with tools/bots/economy.ts; results in ECONOMY.md.
import type { MapId } from './maps.ts';
export const PAY = {
  /** score pay = scale * (score / par) ^ power. Twice the pay takes far more than twice the score, so no trick can be farmed. */
  scale: 200, power: 0.6,
  /** what an average rider scores on starter gear, so every map pays about the same */
  par: { pine: 22000, coral: 23500, redrock: 28000, neon: 25500, glacier: 26000, sunken: 24500, storm: 25000 } as Record<MapId, number>,
  coin: 2,
  /** different tricks in one run */
  kind: 5, kindMax: 14,
  /** first time ever for a Trick Book trick, times its difficulty */
  firstTrick: 14,
  /** a map not ridden in the last two runs */
  fresh: 0.25,
  /** same map and same ride again and again */
  repeat: [1, 1, 0.9, 0.8, 0.7],
  newRide: 60, newMap: 120, record: 50, secretFirst: 400, secretAgain: 40, show: 30, event: 200, monster: 1000, monsterAgain: 200,
};
export const MAX_LEVEL = 5;
/** Boat upgrade price: the boat's own base cost, rising with the level being bought (1 to 5). */
export const upgradePrice = (upCost: number, level: number) => Math.round((upCost * (0.55 + 0.45 * level)) / 10) * 10;
