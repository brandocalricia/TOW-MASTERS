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
export interface Goal { id: string; map: MapId; name: string; text: string; req: GoalReq; diff: 1 | 2 | 3 | 4 | 5; pay: number; hidden?: boolean }

export const COLLECT: Record<MapId, { one: string; many: string }> = {
  pine: { one: 'lost lure', many: 'lost lures' }, coral: { one: 'bottled message', many: 'bottled messages' }, redrock: { one: 'fossil', many: 'fossils' },
  neon: { one: 'arcade token', many: 'arcade tokens' }, glacier: { one: 'frozen flask', many: 'frozen flasks' }, sunken: { one: 'museum piece', many: 'museum pieces' }, storm: { one: 'black box', many: 'black boxes' },
};
export const ITEMS_PER_MAP = 5;

type Row = [name: string, text: string, req: GoalReq, diff: Goal['diff'], hidden?: boolean];
const score = (n: number): GoalReq => ({ k: 'stat', stat: 'score', n });
const spot = (s: string, tag: string): GoalReq => ({ k: 'spot', spot: s, tag });
const items: GoalReq = { k: 'items', n: ITEMS_PER_MAP };
const T: Record<MapId, Row[]> = {
  pine: [
    ['First ripples', 'Score 6,000 in one run.', score(6000), 1],
    ['Talk of the lake', 'Score 40,000 in one run.', score(40000), 3],
    ['Tackle box', 'Find all 5 lost lures. They can be spread over many runs.', items, 2],
    ['Mill worker', 'Spin a 360 or more off the Old Mill Kicker.', spot('Old Mill Kicker', 'spin360'), 2],
    ['Busy beaver', 'Slide the Beaver Log.', spot('Beaver Log', 'rail'), 2],
    ['Over the edge', 'Grab the board while you jump The Ledge.', spot('The Ledge', 'grab'), 2],
    ['Small talk', 'Reach a x6 multiplier in one combo.', { k: 'stat', stat: 'maxMult', n: 6 }, 2],
    ['Someone left a light on', 'Lanterns hang where nobody docks. Cut far, far to the side.', { k: 'secret', area: 'Lantern Cove' }, 3, true],
  ],
  coral: [
    ['Sun cream on', 'Score 10,000 in one run.', score(10000), 1],
    ['Island legend', 'Score 55,000 in one run.', score(55000), 3],
    ['You have mail', 'Find all 5 bottled messages. They can be spread over many runs.', items, 2],
    ['Feathers up', 'Land any flip off the Parrot Slider.', spot('Parrot Slider', 'flip'), 3],
    ['Room service', 'Slide the Cabana Pontoon.', spot('Cabana Pontoon', 'rail'), 2],
    ['Swim team', 'Spin a 540 or more with the Dolphin Escort.', spot('Dolphin Escort', 'spin540'), 3],
    ['Close shave', 'Get 8 near misses in one run.', { k: 'stat', stat: 'nears', n: 8 }, 2],
    ['Darker than the rest', 'The reef has a hole in it. The water there is the wrong blue.', { k: 'secret', area: 'Blue Hole' }, 3, true],
  ],
  redrock: [
    ['Dust yourself off', 'Score 16,000 in one run.', score(16000), 1],
    ['Loudest echo', 'Score 110,000 in one run.', score(110000), 4],
    ['Bone collector', 'Find all 5 fossils. They can be spread over many runs.', items, 2],
    ['Meep meep', 'Land any flip off Coyote Ledge.', spot('Coyote Ledge', 'flip'), 3],
    ['Pick the lock', 'Slide the Keyhole Rail.', spot('Keyhole Rail', 'rail'), 2],
    ['Thread the needle', 'Spin a 540 or more through The Slot.', spot('The Slot', 'spin540'), 3],
    ['Still standing', 'Stay up for 2 minutes 30.', { k: 'stat', stat: 'time', n: 150 }, 3],
    ['Older than the river', 'Someone painted these walls before there were boats.', { k: 'secret', area: 'Painted Cave' }, 3, true],
  ],
  neon: [
    ['City lights', 'Score 14,000 in one run.', score(14000), 1],
    ['Name on the billboard', 'Score 80,000 in one run.', score(80000), 4],
    ['Insert coin', 'Find all 5 arcade tokens. They can be spread over many runs.', items, 2],
    ['Street food', 'Land a cork or a misty off the Night Market Ramp.', spot('Night Market Ramp', 'cork'), 3],
    ['Heavy cargo', 'Slide Barge 88.', spot('Barge 88', 'rail'), 2],
    ['High voltage', 'Spin a 720 or more under the Bridge Cable.', spot('Bridge Cable', 'spin720'), 4],
    ['Wrong foot forward', 'Land 6 switch tricks in one run.', { k: 'stat', stat: 'switchTricks', n: 6 }, 2],
    ['Up where the pigeons live', 'A canal should not be on a roof. And yet.', { k: 'secret', area: 'Rooftop Canal' }, 3, true],
  ],
  glacier: [
    ['Numb toes', 'Score 16,000 in one run.', score(16000), 1],
    ['Coldest name in the fjord', 'Score 95,000 in one run.', score(95000), 4],
    ['Still warm', 'Find all 5 frozen flasks. They can be spread over many runs.', items, 2],
    ['Brain freeze', 'Flip and grab in the same jump off Blue Tongue.', spot('Blue Tongue', 'flipgrab'), 4],
    ['Lick the pole', 'Slide the Frostbite Rail.', spot('Frostbite Rail', 'rail'), 2],
    ['Shatterproof', 'Spin a 720 or more at The Calving.', spot('The Calving', 'spin720'), 4],
    ['Ice in the veins', 'Land 10 perfect tricks in one run.', { k: 'stat', stat: 'perfects', n: 10 }, 3],
    ['It hums', 'One wall of ice is hollow, and it glows.', { k: 'secret', area: 'Crystal Cavern' }, 3, true],
  ],
  sunken: [
    ['High tide', 'Score 20,000 in one run.', score(20000), 1],
    ['Mayor of nowhere', 'Score 120,000 in one run.', score(120000), 4],
    ['Do not touch', 'Find all 5 museum pieces. They can be spread over many runs.', items, 2],
    ['Sunday best', 'Land a signature trick off the Cathedral Steps.', spot('Cathedral Steps', 'sig'), 4],
    ['Loose tiles', 'Slide the Rooftop Run.', spot('Rooftop Run', 'rail'), 2],
    ['Hit the high note', 'Spin a 900 or more in the Drowned Cathedral.', spot('Drowned Cathedral', 'spin900'), 5],
    ['Pass it on', 'Do 5 handle passes in one run.', { k: 'stat', stat: 'passes', n: 5 }, 3],
    ['Stopped at half past', 'The gardens grew up around the clock.', { k: 'secret', area: 'Clocktower Gardens' }, 3, true],
  ],
  storm: [
    ['Bad idea', 'Score 25,000 in one run.', score(25000), 1],
    ['The sea knows your name', 'Score 180,000 in one run.', score(180000), 5],
    ['What went wrong', 'Find all 5 black boxes. They can be spread over many runs.', items, 3],
    ['Do not look down', 'Land a double flip off the Widowmaker.', spot('Widowmaker', 'flip2'), 5],
    ['Crow’s nest', 'Slide the Lost Mast.', spot('Lost Mast', 'rail'), 3],
    ['Rogue agent', 'Spin a 900 or more off the Rogue Wave.', spot('Rogue Wave', 'spin900'), 5],
    ['Long way from shore', 'Ride 3 kilometres in one run.', { k: 'stat', stat: 'distance', n: 3000 }, 3],
    ['Suddenly quiet', 'In the middle of it all there is a patch of sun.', { k: 'secret', area: 'Eye of the Storm' }, 4, true],
  ],
};
/** Tow Bucks per goal: grows with the map and with how hard it is. */
export const GOAL_PAY = { base: 130, perMap: 0.55 };
const order = Object.keys(T) as MapId[];
export const GOALS: Goal[] = order.flatMap((map, mi) => T[map].map(([name, text, req, diff, hidden], i) => ({
  id: `${map}${i + 1}`, map, name, text, req, diff, hidden, pay: Math.round((GOAL_PAY.base * diff * (1 + GOAL_PAY.perMap * mi)) / 10) * 10,
})));
export const goalsOf = (m: MapId) => GOALS.filter((g) => g.map === m);
