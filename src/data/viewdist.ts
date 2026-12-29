// What the "View distance" setting (g.viewDist) means in metres. 1 is the High preset and must give back exactly the numbers the scenery was tuned with.
// Ramps, rails, hazards, coins and their markers are never part of this: they show at full distance at every setting.
/** Share of the tuned distance for tree and grass detail. More than sqrt(1.5) would overfill the draw lists. */
const MOST = Math.sqrt(1.5);
export interface TreeLod { near: number; mid: number; small: number; /** beyond this no single trees are drawn, the ground carries the forest's colour */ far: number }
/** Plants under water: farther out the surface mirrors the sky. */
export const weedReach = (view: number) => 52 * Math.min(1.15, Math.max(0.7, view));
export const NO_LIMIT = 1e9;
/** Distances at which trees turn from full models to light ones to pictures. foliage = the plants setting. */
export function treeLod(foliage: number, view: number): TreeLod {
  const f = Math.sqrt(foliage), k = view === 1 ? f : view > 1 ? Math.max(f, Math.min(MOST, f * view)) : f * view, at = (m: number, least: number) => (view < 1 ? Math.max(Math.min(m * f, least), m * k) : m * k);
  return { near: at(46, 24), mid: at(118, 62), small: at(105, 45), far: view < 1 ? 1900 * view : NO_LIMIT };
}
/** Camera distance up to which the finest and the middle ground blocks are used. */
export const landRange = (view: number): [number, number] => [170 * view, 700 * Math.max(0.7, view)];
/** Buildings and scenes: small things people left on the shore come closer, landmarks and everything already short stay. */
export function sceneReach(reach: number, view: number, /** never gone before this: walls stay behind the ivy that hangs on them */ least = 180): { list: number; /** gone at this distance, shrinking over the last part */ fade: number } {
  if (reach < 340 || reach >= 2000 || view === 1) return { list: reach, fade: NO_LIMIT };
  if (view > 1) return { list: reach * view, fade: NO_LIMIT };
  const fade = Math.max(least, Math.min(reach * view, reach - 140)); return { list: Math.min(reach, fade + 140), fade }; // lists are refilled every 128 m of travel
}
