// Eight goals per map. Checked from the facts of a run (src/game/facts.ts), never from drawing code.
import type { MapId } from './maps.ts';
import type { RunStats } from '../sim/score.ts';

export type GoalReq =
  | { k: 'stat'; stat: keyof RunStats; n: number }
  /** a trick carrying `tag` (see tagsOf in facts.ts), started at a named spot */
  | { k: 'spot'; spot: string; tag: string }
  | { k: 'count'; tag: string; n: number }
  /** collectibles add up over many runs */
  | { k: 'items'; n: number }
  | { k: 'secret'; area: string };
export interface Goal {
  id: string; map: MapId; name: string; /** What to do, in everyday words. {left}, {jump}, {grab} and so on turn into the player's own keys (goalText in src/ui/goal.ts). */ text: string;
  req: GoalReq; diff: 1 | 2 | 3 | 4 | 5; pay: number; hidden?: boolean;
  /** Trick Book page that shows how. */ trick?: string; /** Named place, for the picture and the heads-up during a ride. */ place?: string; /** What is counted, for "3 of 5 near misses". */ unit?: string;
}

export const COLLECT: Record<MapId, { one: string; many: string }> = {
  pine: { one: 'lost lure', many: 'lost lures' }, coral: { one: 'bottled message', many: 'bottled messages' }, redrock: { one: 'fossil', many: 'fossils' },
  neon: { one: 'arcade token', many: 'arcade tokens' }, glacier: { one: 'frozen flask', many: 'frozen flasks' }, sunken: { one: 'museum piece', many: 'museum pieces' }, storm: { one: 'black box', many: 'black boxes' },
};
export const ITEMS_PER_MAP = 5;

type Row = [name: string, text: string, req: GoalReq, diff: Goal['diff'], more?: Pick<Goal, 'hidden' | 'trick' | 'place' | 'unit'>];
const score = (n: number): GoalReq => ({ k: 'stat', stat: 'score', n });
const stat = (s: keyof RunStats, n: number): GoalReq => ({ k: 'stat', stat: s, n });
const count = (tag: string, n: number): GoalReq => ({ k: 'count', tag, n });
const spot = (s: string, tag: string): GoalReq => ({ k: 'spot', spot: s, tag });
const items: GoalReq = { k: 'items', n: ITEMS_PER_MAP };
const secret = (area: string): GoalReq => ({ k: 'secret', area });
const points = (n: number) => `Score ${n.toLocaleString('en-US')} points in one run.`;
const pick = (what: string) => `Pick up all 5 ${what}. They float far out at the sides. The ones you find stay found.`;
const slide = (n: number) => `Slide along ${n === 1 ? 'any rail' : `${n} rails in one run`}. Jump on with {jump}, then keep your balance with {left} and {right}.`;
/** The rules, checked by tools/bots/quests.ts: every map opens with the first ride and the first boat, from goals an average player meets in a few runs.
 *  Those are the first score, the rail, the seventh goal and the big sight. The named ramp and the high score are extras, and may be hard. */
const T: Record<MapId, Row[]> = {
  pine: [
    ['First ripples', points(5000) + ' Every trick you land counts.', score(5000), 1],
    ['Talk of the lake', points(40000), score(40000), 3],
    ['Tackle box', pick('lost lures'), items, 2],
    ['Mill worker', 'Take the Old Mill Kicker and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('Old Mill Kicker', 'spin360'), 2, { trick: 'fs360' }],
    ['Busy beaver', slide(1), count('rail', 1), 1, { trick: 'rail', place: 'Beaver Log', unit: 'rails' }],
    ['Over the edge', 'Jump the ramp at The Ledge, the big waterfall, and hold your board in the air with {grab}.', spot('The Ledge', 'grab'), 2, { trick: 'indy' }],
    ['Small talk', 'Get your combo to x5. After a trick, start the next one before the pink bar runs out.', stat('maxMult', 5), 2, { trick: 'tailpress', unit: 'combo' }],
    ['Someone left a light on', 'Lanterns hang where nobody docks.', secret('Lantern Cove'), 3, { hidden: true }],
  ],
  coral: [
    ['Sun cream on', points(8000), score(8000), 1],
    ['Island legend', points(55000), score(55000), 3],
    ['You have mail', pick('bottled messages'), items, 2],
    ['Feathers up', 'Take the Parrot Slider and land a flip. Hold {fwd} or {back} in the air.', spot('Parrot Slider', 'flip'), 3, { trick: 'backf' }],
    ['Room service', slide(2), count('rail', 2), 2, { trick: 'rail', place: 'Cabana Pontoon', unit: 'rails' }],
    ['Swim team', 'When dolphins swim beside you, take the ramp and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('Dolphin Escort', 'spin360'), 2, { trick: 'fs360' }],
    ['Close shave', 'Ride very close past 4 obstacles in one run, without touching them.', stat('nears', 4), 2, { unit: 'close calls' }],
    ['Darker than the rest', 'The reef has a hole in it. The water there is the wrong blue.', secret('Blue Hole'), 3, { hidden: true }],
  ],
  redrock: [
    ['Dust yourself off', points(10000), score(10000), 1],
    ['Loudest echo', points(110000), score(110000), 4],
    ['Bone collector', pick('fossils'), items, 2],
    ['Meep meep', 'Take Coyote Ledge and land a flip. Hold {fwd} or {back} in the air.', spot('Coyote Ledge', 'flip'), 3, { trick: 'backf' }],
    ['Pick the lock', slide(2), count('rail', 2), 2, { trick: 'rail', place: 'Keyhole Rail', unit: 'rails' }],
    ['Thread the needle', 'Jump the ramp in The Slot, where the walls close in, and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('The Slot', 'spin360'), 2, { trick: 'fs360' }],
    ['Still standing', 'Ride for 1 minute 30 without falling.', stat('time', 90), 2, { unit: 'seconds' }],
    ['Older than the river', 'Someone painted these walls before there were boats.', secret('Painted Cave'), 3, { hidden: true }],
  ],
  neon: [
    ['City lights', points(10000), score(10000), 1],
    ['Name on the billboard', points(80000), score(80000), 4],
    ['Insert coin', pick('arcade tokens'), items, 2],
    ['Street food', 'Take the Night Market Ramp, then flip and turn in the same jump. Hold {back} and {left} together in the air.', spot('Night Market Ramp', 'cork'), 3, { trick: 'cork360' }],
    ['Heavy cargo', slide(2), count('rail', 2), 2, { trick: 'rail', place: 'Barge 88', unit: 'rails' }],
    ['High voltage', 'Jump the ramp under the big bridge and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('Bridge Cable', 'spin360'), 2, { trick: 'fs360' }],
    ['Wrong foot forward', 'Land 5 half turns (180s) in one run. Tap {left} or {right} in the air and the board turns to face the other way.', count('halfturn', 5), 2, { trick: 'fs180', unit: 'half turns' }],
    ['Up where the pigeons live', 'A canal should not be on a roof. And yet.', secret('Rooftop Canal'), 3, { hidden: true }],
  ],
  glacier: [
    ['Numb toes', points(8000), score(8000), 1],
    ['Coldest name in the fjord', points(95000), score(95000), 4],
    ['Still warm', pick('frozen flasks'), items, 2],
    ['Brain freeze', 'Take Blue Tongue, then flip and hold your board in the same jump. Hold {fwd} or {back}, and {grab} with it.', spot('Blue Tongue', 'flipgrab'), 4, { trick: 'backf' }],
    ['Lick the pole', slide(1), count('rail', 1), 1, { trick: 'rail', place: 'Frostbite Rail', unit: 'rails' }],
    ['Shatterproof', 'Where the ice wall breaks, take the ramp and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('The Calving', 'spin360'), 2, { trick: 'fs360' }],
    ['Ice in the veins', 'Land 2 perfect tricks in one run. Point straight ahead when you touch the water.', stat('perfects', 2), 2, { unit: 'perfect landings' }],
    ['It hums', 'One wall of ice is hollow, and it glows.', secret('Crystal Cavern'), 3, { hidden: true }],
  ],
  sunken: [
    ['High tide', points(12000), score(12000), 1],
    ['Mayor of nowhere', points(120000), score(120000), 4],
    ['Do not touch', pick('museum pieces'), items, 2],
    ['Sunday best', 'Take the Cathedral Steps and land a signature trick: fill the Flow bar, then press {sig} in the air.', spot('Cathedral Steps', 'sig'), 4, { trick: 'starfish' }],
    ['Loose tiles', slide(2), count('rail', 2), 2, { trick: 'rail', place: 'Rooftop Run', unit: 'rails' }],
    ['Hit the high note', 'Jump the ramp inside the drowned cathedral and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('Drowned Cathedral', 'spin360'), 2, { trick: 'fs360' }],
    ['Hold on tight', 'Hold your board with {grab} on 5 jumps in one run. Let go before you land.', count('grab', 5), 2, { trick: 'indy', unit: 'grabs' }],
    ['Stopped at half past', 'The gardens grew up around the clock.', secret('Clocktower Gardens'), 3, { hidden: true }],
  ],
  storm: [
    ['Bad idea', points(12000), score(12000), 1],
    ['The sea knows your name', points(180000), score(180000), 5],
    ['What went wrong', pick('black boxes'), items, 3],
    ['Do not look down', 'Take the Widowmaker and flip twice in one jump. Press {fwd} or {back} at once and keep holding.', spot('Widowmaker', 'flip2'), 5, { trick: 'back2' }],
    ['Crow’s nest', slide(1), count('rail', 1), 2, { trick: 'rail', place: 'Lost Mast', unit: 'rails' }],
    ['Rogue agent', 'Ride up the giant Rogue Wave and turn all the way round (a 360). Hold {left} or {right} in the air.', spot('Rogue Wave', 'spin360'), 3, { trick: 'fs360' }],
    ['Long way from shore', 'Ride 1,000 metres without falling.', stat('distance', 1000), 2, { unit: 'metres' }],
    ['Suddenly quiet', 'In the middle of it all there is a patch of sun.', secret('Eye of the Storm'), 4, { hidden: true }],
  ],
};
/** Tow Bucks per goal: grows with the map and with how hard it is. */
export const GOAL_PAY = { base: 45, perMap: 3.2 };
const order = Object.keys(T) as MapId[];
export const GOALS: Goal[] = order.flatMap((map, mi) => T[map].map(([name, text, req, diff, more], i) => ({
  id: `${map}${i + 1}`, map, name, text, req, diff, ...(req.k === 'spot' ? { place: req.spot } : {}), ...more, pay: Math.round((GOAL_PAY.base * diff * (1 + GOAL_PAY.perMap * mi)) / 10) * 10,
})));
export const goalsOf = (m: MapId) => GOALS.filter((g) => g.map === m);
/** File name of a named place's picture in public/spots. */
export const spotFile = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.webp';
/** Hidden places give away a little more after every few rides on their map without finding them. The first line is the old riddle; the place itself is never named. */
export const secretHints = (riddle: string, right: boolean): string[] => [riddle, `${riddle} Stay out wide, further than the coins ever go.`, `${riddle} Look ${right ? 'right' : 'left'}, as far out as the rope lets you go.`, `${riddle} Look ${right ? 'right' : 'left'}. Something stands in front of it, so swing round that and cut back out hard.`];
export const hintLevel = (runs: number): number => (runs >= 10 ? 3 : runs >= 6 ? 2 : runs >= 3 ? 1 : 0);
