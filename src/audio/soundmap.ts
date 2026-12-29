// The sound map: every moment in the game and what is heard. The game plays straight from this table, docs/SOUND_MAP.md is
// written from it, and tests/soundmap.test.ts fails when a new event, obstacle, showpiece or menu sound is missing here.
import type { PowerId } from '../sim/world.ts';
import type { FallWhy, Grade, RideClass, SimEvent } from '../sim/rider.ts';
import type { MapId, RailSkin, RampSkin, SolidSkin } from '../data/maps.ts';
import type { UiSound } from './audio.ts';

/** One layer of a sound. s: takes to choose from, never the same twice in a row. */
export interface Layer {
  s: readonly string[]; /** loudness, and how much of it depends on the strength of the moment (0..1) */ g: number; k?: number;
  /** playback rate, its random spread, and how much strength lowers it */ r?: number; j?: number; rk?: number;
  /** seconds later */ d?: number; /** muffle above this many Hz */ low?: number; /** share sent to the echo of the place */ echo?: number; /** longest length used */ dur?: number; /** only above this strength */ min?: number;
}
/** play null = deliberately silent, with the reason in why. by: something other than a one-shot makes the sound. */
export interface Moment { when: string; sound: string; play: Layer[] | null; by?: 'loop' | 'driver' | 'music' | 'rider voice'; why?: string }
const L = (s: string | readonly string[], g: number, o: Omit<Layer, 's' | 'g'> = {}): Layer => ({ s: typeof s === 'string' ? s.split(' ') : s, g, ...o });
const M = (when: string, sound: string, ...play: Layer[]): Moment => ({ when, sound, play });
const loop = (when: string, sound: string, ...play: Layer[]): Moment => ({ when, sound, play, by: 'loop' });
const none = (when: string, why: string, by?: Moment['by']): Moment => ({ when, sound: 'nothing', play: null, why, by });

const BIG = 'splashBig1 splashBig2 splashBig3', MID = 'splashMid1 splashMid2 splashMid3', SMALL = 'splashSmall1 splashSmall2 plop1 plop2 plop3', WH = 'whoosh1 whoosh2 whoosh3 wh1 wh2 wh3 wh4', THUD = 'drop1 drop2 drop3', SLAP = 'slapA slapB slapC slapD slapE';

/** Everything the simulation reports. */
export const EVENTS: Record<SimEvent['t'], Moment> = {
  pop: M('Rider pops off the wake', 'board slaps off the water, a spray of drops, air', L(SLAP, 0.6, { k: 0.5, r: 0.85, j: 0.1, rk: 0.12 }), L(THUD, 0.15, { k: 0.35, r: 1.1, j: 0.1 }), L(SMALL, 0.4, { k: 0.3, j: 0.12, d: 0.02 }), L(MID, 0, { k: 0.65, j: 0.12, r: 1.15, min: 0.3 })),
  takeoff: M('Rider leaves the water without a jump, or off a ramp', 'soft air', L('whAir1 whAir2', 0.3, { k: 0.6, j: 0.1 })),
  land: M('Rider comes down', 'depends on the ride, see "Rides"; the grade adds its own layer', L(SLAP, 0.35, { k: 0.65, r: 0.95, rk: 0.2, j: 0.08 }), L(BIG, 0, { k: 0.85, j: 0.1, min: 0.5 })),
  surface: M('A press or butter ends', 'small splash', L(SMALL, 0.9, { j: 0.15 }), L(SLAP, 0.4, { r: 1.15, j: 0.1 })),
  railon: M('Rider gets onto a rail', 'depends on the material, see "Rails"', ...[]),
  railoff: M('Rider leaves a rail', 'a lighter knock of the same material', ...[]),
  grab: M('A hand grabs the board', 'glove on board', L('grab1 grab2 grab3', 0.6, { r: 1.1, j: 0.12, echo: 0.1 })),
  pass: M('The handle goes behind the back', 'rope swish and a grip', L('whoosh1 whoosh2 wh2', 0.35, { r: 1.3, j: 0.1 }), L('grab1 grab2 grab3', 0.7, { d: 0.1, r: 1.25, j: 0.1 })),
  sig: M('A signature trick starts', 'a rush of air building', L('riseAir', 0.8, { echo: 0.2 }), L('whSpin', 0.4, { d: 0.05, r: 0.8 })),
  coin: M('A coin is picked up', 'a coin; each one in a row is a note higher', L('coinBright', 0.42, { echo: 0.08 })),
  power: M('A power-up is picked up', 'depends on the power-up, see "Power-ups"', ...[]),
  item: M('A collectible is picked up', 'spray can rattle and a spray', L('shake', 0.6), L('spray', 0.7, { d: 0.25 })),
  secret: M('A hidden area is found', 'harp notes opening up, then the driver', L('harpC', 0.6, { echo: 0.6 }), L('harpC', 0.55, { r: 1.26, d: 0.12, echo: 0.6 }), L('harpC', 0.5, { r: 1.498, d: 0.24, echo: 0.6 }), L('harpC', 0.55, { r: 2, d: 0.38, echo: 0.7 }), L('riseAir', 0.35, { r: 0.8 })),
  show: M('A showpiece begins', 'depends on the showpiece, see "Showpieces"', ...[]),
  near: M('An obstacle passes within an arm', 'a hard, low whoosh past the ear', L('flyby1 flyby2', 1, { k: 0.4, j: 0.08 }), L('whoosh2 wh3', 0.35, { r: 0.65, j: 0.05 })),
  nosig: M('The signature key is pressed before the Flow meter is full', 'a short, dull knock', L('hollow1 hollow2', 0.3, { r: 0.7 })),
  bump: M('The rider brushes along something and stumbles', 'one dull knock and a scrub of the board', L(THUD, 0.6, { k: 0.5, r: 0.95, j: 0.1 }), L('grab2 cloth1', 0.4, { r: 0.8, j: 0.1 }), L(SMALL, 0.3, { d: 0.04 })),
  shield: M('The shield saves the rider', 'the bubble bursts, a knock behind it', L('balloon', 0.7, { r: 0.85 }), L(THUD, 0.5, { d: 0.02 }), L(MID, 0.4, { d: 0.05 })),
  fall: M('The rider falls', 'depends on what was hit; then flight, a big splash and water over the ears', ...[]),
  respawn: M('Free ride: the rider is back up', 'water running off', L('plunge1 plunge2', 0.5, { r: 1.1 }), L(SMALL, 0.4, { d: 0.18 })),
  switch: M('The rider turns the board around on the water', 'short scrub of the board', L('grab2 cloth1', 0.35, { r: 0.8, j: 0.1 }), L('splashSmall1 plop2', 0.25, { d: 0.05 })),
  saved: M('A wobble is saved', 'the rope snaps tight; rider and driver react', L('creak3 creak1', 1, { r: 1.35, dur: 0.5 }), L('grab1 grab3', 0.7, { d: 0.04 }), L(SMALL, 0.3, { d: 0.05 })),
  smash: M('The mechanical shark eats an obstacle', 'jaws, splinters, splash', L('clip', 0.9, { r: 0.7 }), L('crate', 0.9, { r: 0.9, j: 0.1, d: 0.04 }), L(MID, 0.6, { d: 0.08 })),
  monster: M('The sea monster appears, attacks, leaves', 'depends on the phase, see "Rare events"', ...[]),
};
/** Layers a landing grade adds. */
export const GRADES: Record<Grade, Moment> = {
  perfect: M('Perfect landing', 'two bright marimba notes', L('marimba', 0.42, { r: 1.498, echo: 0.2 }), L('marimba', 0.42, { r: 2, d: 0.07, echo: 0.25 })),
  clean: none('Clean landing', 'the landing itself is enough, and it is the most common one'),
  sketchy: M('Sketchy landing', 'extra scrub and a messy splash', L('splashMid3 splashMid1', 0.5, { r: 0.8, j: 0.08 }), L('cloth2', 0.4, { d: 0.05 })),
};
export const FALLS: Record<FallWhy, Moment> = {
  landing: none('Fell on landing', 'the scream and the big splash carry it; the splash is the punch line', 'rider voice'), solid: M('Hit an obstacle', 'depends on the obstacle, see "Obstacles"', ...[]), wobble: none('Lost balance', 'the scream and the big splash carry it', 'rider voice'),
  signature: none('Signature trick not finished', 'the scream and the big splash carry it', 'rider voice'), rail: M('Fell off a rail', 'one knock of the rail before the splash', L('hollow1 hollow2 hollow3', 0.7, { r: 0.8 })),
};
/** How the ride meets the water: played on every landing with the height of the jump as strength. */
export const RIDES: Record<RideClass, Moment> = {
  ski: M('Skis land', 'two hard slaps, one after the other', L(SLAP, 0.4, { k: 0.4, r: 1.2, j: 0.08, d: 0.05 }), L(MID, 0.22, { k: 0.7, j: 0.1 })),
  board: M('Wakeboard lands', 'flat slap and a sheet of spray', L(MID, 0.4, { k: 0.7, j: 0.1 }), L(THUD, 0.15, { k: 0.4, r: 0.9 })),
  knee: M('Kneeboard lands', 'low, padded thump', L(THUD, 0.4, { k: 0.5, r: 0.8, j: 0.06 }), L(MID, 0.25, { k: 0.7, r: 0.9, j: 0.1 })),
  skate: M('Wakeskate lands', 'shoes on a wooden deck', L('landWood1 landWood2', 0.45, { k: 0.4, j: 0.08 }), L(MID, 0.2, { k: 0.7, j: 0.1 })),
  foot: M('Bare feet land', 'wet slaps', L(SLAP, 0.55, { k: 0.3, r: 1.35, j: 0.1 }), L(SLAP, 0.4, { k: 0.3, r: 1.25, j: 0.1, d: 0.06 }), L('splashSmall1 splashSmall2', 0.3, { k: 0.5 })),
  foil: M('Hydrofoil lands', 'almost nothing: the wing slices in', L('splashSmall1 plop1 plop3', 0.22, { k: 0.45, j: 0.12 })),
  hover: M('Hoverboard or saucer lands', 'a cushion of air, no contact', L('whLow1 whLow2', 0.35, { k: 0.5, r: 1.2, j: 0.06 })),
  heavy: M('Couch, piano or bathtub lands', 'something that should not be out here hits the water', L(BIG, 0.3, { k: 0.75, r: 0.9, j: 0.08 }), L('heavy1 heavy2', 0.35, { k: 0.6, j: 0.05 })),
  shark: M('Mechanical shark lands', 'body slam and a clank inside', L(BIG, 0.25, { k: 0.75, j: 0.1 }), L('gate', 0.16, { k: 0.3, r: 1.3, j: 0.08 })),
};
/** Extra layer for single rides, on landings. */
export const RIDE_EXTRA: Record<string, Moment> = {
  couch: M('The couch lands', 'cushions and springs', L('sofa1 sofa2', 0.8, { r: 1.2, j: 0.06, dur: 1.2 })), bathtub: M('The bathtub lands', 'ceramic', L('ceramic', 0.4, { r: 0.55 })), trolley: M('The trolley lands', 'loose metal', L('cart', 0.6, { dur: 0.7, j: 0.08 })),
  piano: M('The piano lands, pops, grabs, spins', 'chords and notes that follow the trick'),
};
const HIT = (what: string, sound: string, ...l: Layer[]) => M(`Hit: ${what}`, sound, ...l, L('slapB', 0.4, { d: 0.02, r: 0.8 }));
const wood = [L('wood1 landWood2', 1, { r: 0.8 }), L('twigs', 0.6, { d: 0.03 })], rock = [L('rock1 rock2', 1), L(THUD, 0.8, { r: 0.7 })], steel = [L('drum1 drum2', 0.8, { r: 0.8 }), L('heavy1', 0.7)], ice = [L('iceA iceB iceC', 0.9, { r: 0.85, j: 0.1 }), L(THUD, 0.7, { r: 0.8 })], plastic = [L('hollow1 hollow2 hollow3', 1, { r: 0.7 }), L('drop1', 0.6)];
export const SOLIDS: Record<SolidSkin | 'monster', Moment> = {
  buoy: HIT('buoy', 'hollow plastic and its bell', ...plastic, L('metal2', 0.3, { d: 0.05, r: 0.8 })), log: HIT('log', 'dull wood, splinters', ...wood), rock: HIT('rock', 'stone', ...rock), dock: HIT('dock', 'planks breaking', L('crate', 1), ...wood), canoe: HIT('canoe', 'hollow hull', L('hollow2', 1, { r: 0.6 }), L('wood1', 0.7)),
  sandbar: HIT('sandbar', 'a heavy sack into wet sand', L('sack1 sack2', 1, { r: 0.85 }), L('cloth2', 0.5)), catamaran: HIT('catamaran', 'fibreglass hull and rattling rigging', ...plastic, L('chain', 0.35, { d: 0.05, dur: 0.9 })), reefpole: HIT('reef pole', 'a wooden pole', ...wood), pillar: HIT('rock pillar', 'stone', ...rock), boulder: HIT('boulder', 'stone', ...rock),
  container: HIT('shipping container', 'a huge steel box', ...steel, L('gate', 0.8, { r: 0.75, echo: 0.6 })), channelmark: HIT('channel marker', 'steel post and bell', ...steel, L('metal2', 0.4, { r: 0.6, echo: 0.5 })), jetski: HIT('jet ski', 'plastic hull', ...plastic, L('can', 0.4)), iceberg: HIT('iceberg', 'ice cracks', ...ice), icefloe: HIT('ice floe', 'ice cracks', ...ice),
  column: HIT('stone column', 'stone', ...rock), statue: HIT('statue', 'stone, a chip falls', ...rock, L('ceramic', 0.35, { d: 0.12, r: 0.8 })), tree: HIT('tree', 'wood and branches', ...wood, L('treefall', 0.35, { dur: 1.1 })), wreck: HIT('wreck', 'rotten planks and iron', L('crate', 1, { r: 0.85 }), L('drum1', 0.5, { r: 0.7 })),
  mine: HIT('old mine', 'it goes off, comically large', L('explode1', 1.1), L('splashBig3', 1, { d: 0.12, r: 0.7 }), L('explodeFar', 0.5, { d: 0.35 })), spout: HIT('water spout', 'swallowed by wind and water', L('whLow1', 1, { r: 0.7 }), L(BIG, 0.9, { r: 0.8 })), duck: HIT('giant rubber duck', 'one enormous squeak', L('squeak1 squeak2 squeak3', 1.1, { r: 0.55, j: 0.06 })), ferry: HIT('harbor ferry', 'a big hollow steel hull and its rail', ...steel, L('gate', 0.7, { r: 0.6, echo: 0.6 }), L('chain', 0.3, { d: 0.08, dur: 0.9 })), monster: HIT('sea monster', 'wet flesh and a growl', L('sack1', 1, { r: 0.7 }), L('growl', 0.8, { d: 0.1 })),
};
export const RAMPS: Record<RampSkin | 'monster', Moment> = {
  wood: M('Up a wooden ramp', 'planks under the board', L('rampWood', 0.6)), slider: M('Up an inflatable slider', 'wet rubber', L('rampRubber', 0.6)), rockramp: M('Up a rock ledge', 'board on stone', L('rampStone', 0.6)), steel: M('Up a steel ramp', 'board on steel plate', L('rampMetal', 0.55)),
  ice: M('Up an ice ramp', 'edge on ice', L('rampIce', 0.6)), stairs: M('Up drowned stairs', 'rattling over steps', L('rampStone', 0.6, { r: 1.25 })), wave: M('Up a wave face', 'only a rush of water', L('plunge1 plunge2', 0.5, { r: 0.7 })), monster: M('Up the monster\'s back', 'wet hide', L('rampRubber', 0.7, { r: 0.65 })),
};
interface Rail extends Moment { loop: string; rate: number; cut: number; off: Layer[] }
const rail = (when: string, sound: string, l: string, rate: number, cut: number, on: Layer[], off: Layer[]): Rail => ({ when, sound, play: on, by: 'loop', loop: l, rate, cut, off });
export const RAILS: Record<RailSkin | 'cable' | 'monster', Rail> = {
  cable: rail('Slide on the hanging cable', 'thin steel, singing', 'railMetal', 1.35, 9000, [L('metalDrop', 0.5, { r: 1.5, j: 0.08 })], [L('metalDrop', 0.3, { r: 1.9 })]),
  lograil: rail('Slide on a log', 'wood on wood, low', 'railWood', 0.85, 2600, [L('landWood1 landWood2 wood1', 0.8, { j: 0.08 })], [L('hollow1 hollow3', 0.4, { r: 1.2 })]), pontoon: rail('Slide on a pontoon', 'hollow plastic drums', 'railPlastic', 1, 3600, [L('hollow1 hollow2 hollow3', 0.8, { r: 0.75, j: 0.08 })], [L('hollow2', 0.4)]),
  archrail: rail('Slide on a stone arch', 'board on sandstone', 'railStone', 1, 4200, [L('rock1 rock2', 0.6, { r: 1.2 })], [L('rock2', 0.3, { r: 1.5 })]), barge: rail('Slide on a barge edge', 'steel, ringing', 'railMetal', 1, 7000, [L('drum1 drum2 metalDrop', 0.6, { j: 0.1 })], [L('metal2', 0.25, { r: 0.8 })]),
  icerail: rail('Slide on an ice ridge', 'edge scraping ice', 'railIce', 1, 9000, [L('iceA iceB iceC', 0.55, { r: 1.2, j: 0.1 })], [L('iceB', 0.3, { r: 1.5 })]), roof: rail('Slide on a drowned roof', 'rattling tiles', 'railStone', 1.25, 5200, [L('ceramic', 0.5, { r: 0.9, j: 0.1 })], [L('ceramic', 0.3, { r: 1.2 })]),
  mast: rail('Slide on a lost mast', 'old wet timber', 'railWood', 0.7, 2000, [L('wood1 landWood1', 0.8, { r: 0.8 })], [L('hollow3', 0.4, { r: 0.8 })]), monster: rail('Slide along the monster', 'slick hide', 'railPlastic', 0.6, 1500, [L('sack1 sack2', 0.8, { r: 0.8 })], [L('plunge1', 0.5)]),
};
/** on = picked up, off = runs out. */
export const POWERS: Record<PowerId, { on: Moment; off: Moment }> = {
  magnet: { on: M('Coin magnet starts', 'a clank and a hum of small coins', L('clip', 0.8, { r: 0.8 }), L('coinsFloor', 0.45, { d: 0.12, dur: 1.2 })), off: M('Coin magnet ends', 'one coin drops', L('coinCup', 0.45)) },
  boost: { on: M('Score boost starts', 'something ignites', L('fireWhoosh', 0.9), L('rocket', 0.35, { dur: 1.4 })), off: M('Score boost ends', 'it fizzles out', L('sizzle', 0.5, { dur: 1.2 })) },
  slowmo: { on: M('Slow motion pick-up starts', 'a tape machine slows; music and world go dull', L('tapeStop', 0.8), L('suck', 0.5)), off: M('Slow motion pick-up ends', 'the tape comes back up to speed', L('scratch1', 0.5), L('whoosh2', 0.4, { d: 0.05 })) },
  shield: { on: M('Shield bubble appears', 'a big soft bubble', L('mouthPop', 0.8, { r: 0.6 }), L('plop2', 0.5, { r: 0.7, d: 0.05 })), off: none('Shield bubble used up', 'the shield event already bursts it') },
};
/** Things the simulation does not report. Play them with audio.cue(name, strength 0..1, pan -1..1). The ones marked * the audio code finds by itself. */
export const GAME = {
  step: M('* Combo multiplier goes up', 'a marimba note, one step higher each time', L('marimba', 0.3, { echo: 0.1 })),
  bank: M('* Combo is banked', 'a short run of marimba notes up to the tonic, more for a bigger combo', L('marimba', 0.4, { r: 1.189, echo: 0.15 }), L('marimba', 0.4, { r: 1.498, d: 0.07, echo: 0.15 }), L('marimba', 0.45, { r: 2, d: 0.14, echo: 0.2 }), L('coinsFloor', 0.3, { k: 0.8, d: 0.16, dur: 0.8, min: 0.4 })),
  lost: M('* Combo is lost', 'a record scratch', L('scratch1', 0.5, { r: 0.85 })),
  flowfull: M('* Flow meter is full', 'a cymbal swells and the music opens up', L('riseCymbal', 0.45, { r: 1.15 }), L('marimba', 0.4, { r: 2, d: 0.55, echo: 0.4 })),
  wobble: M('* The rider starts to wobble', 'the board chatters', L('landWood1 hollow2', 0.3, { r: 1.4, j: 0.1 }), L('splashSmall2 plop1', 0.4, { j: 0.1 })),
  wake: M('* The board crosses the wake', 'a small slap and spray', L(SMALL, 0.28, { r: 0.9, j: 0.15 }), L('slapC', 0.14, { r: 1.2, j: 0.1 })),
  turn: M('* Half a turn in the air', 'one swish per half turn, faster turns are higher', L(WH, 0.2, { k: 0.3, j: 0.06, r: 0.85 })),
  kick: M('* Wide-angle kick on a big pop', 'a deep push of air under the pop', L('whLow2', 0.6, { r: 0.85, j: 0.05, dur: 0.9 })),
  slowin: M('* Live slow motion begins at the top of a big trick', 'the world is sucked in and goes dull', L('suck', 0.42, { r: 0.8, j: 0.12 })),
  slowout: M('* Slow motion snaps back', 'a hard whoosh back to full speed', L('whoosh3 wh2 wh4', 0.45, { r: 0.8, j: 0.08 }), L('whLow1 whLow2', 0.35, { j: 0.08 })),
  siglanded: M('* A signature trick is landed', 'orchestra drum, crowd if one is near', L('bigdrum1 bigdrum2', 0.75, { echo: 0.4 }), L('gong', 0.25, { d: 0.02, dur: 2.5 })),
  splash: M('* The rider hits the water after a fall', 'the biggest splash in the game, then water over the ears', L(BIG, 1, { r: 0.9, j: 0.06 }), L('heavy1 heavy2', 0.5), L('slapA', 0.6, { r: 0.75 }), L(MID, 0.45, { d: 0.35, r: 0.8 }), L(SMALL, 0.35, { d: 0.9 })),
  replayin: M('Replay starts', 'a tape deck: button, whirr', L('deckButton', 0.8), L('tapeRoll', 0.5, { d: 0.08, dur: 0.9, r: 1.2 })), replayout: M('Replay ends', 'tape stops', L('tapeStop', 0.7), L('deckButton', 0.6, { d: 0.25 })),
  countdown: M('Countdown: 3, 2, 1', 'drum sticks', L('stickHit', 0.8)), go: M('Countdown: go', 'both sticks and a crash of air', L('stickHit', 0.9, { r: 1.26 }), L('riseCymbal', 0.3, { r: 1.6 })),
  runstart: M('A run begins', 'the rope comes tight, then the driver', L('creak1 creak2 creak3', 0.7), L('grab1 grab2', 0.4, { d: 0.1 }), L('plunge1', 0.5, { d: 0.1 })),
  record: M('Personal best passed during a run', 'big drum and a cheer, then the driver', L('bigdrum1', 0.6), L('cheer2', 0.45, { d: 0.1 })),
  goal: M('A goal is finished', 'sticker slap, spray, two notes', L('stampA', 0.8), L('spray', 0.5, { d: 0.12 }), L('marimba', 0.45, { r: 1.498, d: 0.1 }), L('marimba', 0.45, { r: 2.245, d: 0.2 })),
  tutorialstep: M('A tutorial step works', 'marker tick and two notes', L('tickWood', 0.6), L('marimba', 0.45, { r: 1.26, d: 0.03 }), L('marimba', 0.45, { r: 1.888, d: 0.13 })), tutorialdone: M('The tutorial is finished', 'crowd, popper', L('balloon', 0.6, { r: 1.2 }), L('mouthPop', 0.6, { d: 0.04 }), L('cheer1', 0.5, { d: 0.05 })),
  tally: M('Results: numbers count up', 'one mechanical counter tick per line, not per digit', L('tickKey', 0.6)), stamp: M('Results: the stamp', 'rubber stamp on paper', L('stampA stampB stampC', 1), L('drop2', 0.5)), payout: M('Results: Tow Bucks paid out', 'cash register', L('register', 0.7)),
  mapopen: M('A new map opens', 'big paper rip, cheer', L('paperRip', 0.8), L('cheer3', 0.45, { d: 0.15 })), cheer: M('People on shore see a big trick', 'cheer and clapping, by distance', L('cheer1 cheer2 cheer3', 0.8, { echo: 0.4 }), L('applause1 applause2', 0.5, { d: 0.5, echo: 0.3 })), ooh: M('People on shore see a wipeout', 'a gasp, then a laugh', L('gasp', 0.7, { echo: 0.3 }), L('crowdLaugh', 0.4, { d: 0.9, echo: 0.3 })),
  photo: M('Photo or thumbnail taken', 'camera shutter', L('shutter', 0.8)),
} satisfies Record<string, Moment>;
/** Feature kind 'show'. */
export const SHOWS: Record<string, Moment> = {
  waterfall: loop('Pine Hollow: The Ledge', 'the roar of the falls grows and passes', L('splashBig2', 0.4, { d: 1, low: 3000 })), dolphins: M('Coral Cay: Dolphin Escort', 'clicks and whistles, bodies leaving and entering the water', L('dolphin1', 0.7), L(MID, 0.6, { d: 0.9 }), L('dolphin2', 0.6, { d: 1.7 }), L(MID, 0.6, { d: 2.4 }), L('dolphin1', 0.5, { d: 3.4, r: 1.1 }), L(MID, 0.5, { d: 4 })),
  slot: loop('Redrock Run: The Slot', 'wind squeezed between the walls; every sound echoes harder', L('whLow2', 0.7, { r: 0.6, echo: 1 })), bridge: M('Neon Harbor: Bridge Cable', 'the cable sings, traffic overhead', L('gate', 0.4, { r: 0.4, echo: 0.9 }), L('horn2', 0.3, { d: 1.4, low: 1800, echo: 0.8 })),
  calving: M('Glacier Fjord: The Calving', 'cracks, a long roar, the wave', L('iceA', 1, { r: 0.6, echo: 0.9 }), L('ice', 0.8, { d: 0.5, r: 0.8, echo: 0.9 }), L('explodeFar', 0.9, { d: 1.1, r: 0.8, echo: 0.8 }), L('splashBig3', 1, { d: 1.9, r: 0.6, echo: 0.7 }), L('thunderFar', 0.6, { d: 1.2 })),
  cathedral: M('Sunken City: Drowned Cathedral', 'one old bell under the vault', L('churchBell', 0.6, { r: 0.8, echo: 1 }), L('churchBell', 0.4, { r: 0.8, d: 3.2, echo: 1 })), rogue: M('Storm Front: Rogue Wave', 'a wall of water, thunder behind it', L('whLow1', 1, { r: 0.45 }), L('splashBig1', 1, { d: 1.3, r: 0.55 }), L('splashBig3', 0.9, { d: 1.9, r: 0.65 }), L('thunder3', 0.6, { d: 0.4 })),
};
/** src/data/events.ts, plus the phases of the sea monster. Start with audio.cue('event:meteors'). */
export const RARE: Record<string, Moment> = {
  meteors: M('Falling Stars', 'far, soft whooshes overhead', L('flyby1', 0.4, { r: 0.5, low: 2500, echo: 0.8 }), L('flyby2', 0.35, { r: 0.45, d: 2.2, low: 2200, echo: 0.8 }), L('explodeFar', 0.25, { d: 4, low: 700, echo: 0.8 }), L('flyby1', 0.35, { r: 0.4, d: 6.5, low: 2200, echo: 0.8 })),
  breach: M('The Big Splash', 'whale song, then tons of water', L('whale', 0.7, { echo: 0.7 }), L('splashBig3', 1.1, { d: 3.2, r: 0.5, echo: 0.6 }), L('bigdrum2', 0.5, { d: 3.2, r: 0.7 }), L('splashBig1', 0.8, { d: 3.8, r: 0.6, echo: 0.6 }), L('whale', 0.5, { d: 7, r: 0.9, echo: 0.8 })),
  saucer: M('Unregistered Vehicle', 'an engine from somewhere else', L('ufo', 0.6, { echo: 0.7 }), L('ufo', 0.4, { d: 6, r: 0.8, echo: 0.8 })), ghostship: M('The Pale Lady', 'timbers, a bell nobody rings', L('shipCreak', 0.7, { r: 0.7, echo: 0.8 }), L('churchBell', 0.3, { d: 1.8, r: 0.6, echo: 1 }), L('swingCreak1', 0.5, { d: 4, r: 0.6, echo: 0.8 }), L('wolf', 0.15, { d: 6, r: 0.6, low: 900, echo: 1 }), L('churchBell', 0.22, { d: 9, r: 0.6, echo: 1 })),
  glowtide: M('Living Light', 'high soft harp notes in the spray', L('harpC', 0.3, { r: 2, echo: 0.9 }), L('harpC', 0.25, { r: 2.52, d: 0.5, echo: 0.9 }), L('harpC', 0.25, { r: 3, d: 1.1, echo: 0.9 }), L('harpC', 0.2, { r: 4, d: 1.8, echo: 0.9 })), lanterns: M('Festival of Wishes', 'a crowd far off, small fires lifting', L('fireWhoosh', 0.25, { r: 0.9, echo: 0.5 }), L('cheer1', 0.3, { d: 0.6, low: 1600, echo: 0.8 }), L('applause1', 0.25, { d: 3.5, low: 1800, echo: 0.8 })),
  drones: M('Swarm Theatre', 'hundreds of small rotors', L('drones', 0.6, { echo: 0.4 }), L('drones', 0.5, { d: 7, r: 1.12, echo: 0.4 })), jellies: M('The Rising', 'slow bubbles, low harp', L('plop1', 0.4, { r: 0.5, echo: 0.9 }), L('harpC', 0.35, { r: 0.5, d: 0.3, echo: 1 }), L('plop3', 0.35, { r: 0.45, d: 1.6, echo: 0.9 }), L('harpC', 0.3, { r: 0.749, d: 2.2, echo: 1 })),
  leviathan: M('Old Hollowback is near', 'something breathes under the boat', L('growl', 0.6, { r: 0.6, low: 700, echo: 0.8 }), L('bigdrum1', 0.6, { r: 0.6, d: 0.4 })), 'monster:tease': M('Sea monster: shadow and ripples', 'a growl under water, the birds stop', L('growl', 0.6, { r: 0.6, low: 700, echo: 0.8 }), L('shipCreak', 0.3, { r: 0.4, d: 1.5, low: 900 })),
  'monster:chase': M('Sea monster: it rises', 'a roar over the whole river, tons of water', L('roar', 1, { echo: 0.8 }), L('splashBig3', 1, { d: 0.2, r: 0.55 }), L('bigdrum1', 0.9, { r: 0.8 }), L('bigdrum2', 0.8, { d: 0.45, r: 0.7 })), 'monster:roar': M('Sea monster: again during the chase', 'a shorter roar', L('roar roar2', 0.8, { r: 1.1, j: 0.08, echo: 0.7 })), 'monster:end': M('Sea monster: it dives', 'a last low call and a splash', L('growl', 0.8, { r: 0.8, echo: 0.8 }), L('splashBig1', 1, { d: 0.6, r: 0.6 })),
};
/** Living things and lived-in places along the shore. Loops are fed by audio.near(kind, metres, pan) every frame; the rest are cues. */
export const NEAR: Record<string, Moment & { loop?: string; reach: number }> = {
  campfire: { ...loop('A campfire near the water', 'crackling'), loop: 'bedFire', reach: 45 }, bar: { ...loop('A bar or cafe on the shore', 'people talking, glasses'), loop: 'bedBar', reach: 60 }, crowd: { ...loop('People on a jetty or beach', 'people talking; they cheer a big trick'), loop: 'bedBar', reach: 50 }, market: { ...loop('Market stalls', 'people talking'), loop: 'bedBar', reach: 55 }, waterfall: { ...loop('Falling water', 'roar'), loop: 'bedFall', reach: 140 },
  moored: { ...M('Moored boats and docks', 'wood and rope creaking', L('swingCreak1 swingCreak2 shipCreak', 0.4, { j: 0.1, low: 5000 })), reach: 35 }, flags: { ...M('Flags and sails', 'cloth in the wind', L('flag', 0.4)), reach: 30 }, gull: { ...M('Gulls overhead', 'a single call', L('gullCall1 gullCall2', 0.45, { j: 0.08, echo: 0.4 })), reach: 60 }, duck: { ...M('Ducks take off', 'quacks', L('quack1 quack2', 0.45, { j: 0.1 })), reach: 40 },
  seal: { ...M('Seals on the ice', 'barks', L('seal1 seal2', 0.5, { j: 0.08, echo: 0.5 })), reach: 70 }, whale: { ...M('A whale in the distance', 'song', L('whale', 0.4, { low: 2500, echo: 0.8 })), reach: 200 }, owl: { ...M('An owl at night', 'hoots', L('owl', 0.35, { echo: 0.6 })), reach: 80 }, wolf: { ...M('Far wolves on the fjord at night', 'a howl', L('wolf', 0.3, { low: 2200, echo: 1 })), reach: 300 }, eagle: { ...M('A bird of prey over the canyon', 'a cry', L('eagle', 0.35, { low: 5000, echo: 0.8 })), reach: 200 }, horn: { ...M('Ships in the harbor and at sea', 'a horn', L('horn2', 0.35, { low: 3000, echo: 0.7 })), reach: 400 },
  fireflies: { ...none('Fireflies', 'they make no sound; the crickets of the place cover them'), reach: 0 }, fishshadows: { ...none('Fish under the board', 'under water and silent'), reach: 0 }, lamps: { ...none('Lamps, windows, neon signs', 'too far to be heard over a boat engine'), reach: 0 },
};
export const WEATHER: Record<string, Moment> = {
  clear: none('Clear', 'the ambience of the map is the sound'), rain: loop('Rain', 'rain on water'), sunshower: loop('Sun shower', 'light rain'), downpour: loop('Downpour', 'heavy rain, thunder'), mist: none('Mist', 'mist is quiet; the driver may remark on it', 'driver'), fog: none('Fog', 'fog is quiet; ship horns are heard more', 'driver'), haze: none('Haze', 'no sound of its own'), swell: loop('Swell', 'more hull slaps and louder water'),
  dust: loop('Dust', 'harder wind'), drylightning: M('Dry lightning', 'thunder after the flash', L('thunder1 thunder2 thunder3', 0.9)), snow: loop('Snow', 'soft wind'), whiteout: loop('Whiteout', 'howling wind'), storm: loop('Storm', 'sea, wind, rain, thunder'), squall: loop('Squall', 'heavy rain, wind, thunder'), eye: loop('The eye', 'the storm falls silent, a few gulls'),
  lightning: M('A lightning strike, audio.thunder(near)', 'a crack when it is close, a rumble when it is far, delayed by distance', L('thunder1 thunder2 thunder3', 1)),
};
export const UI: Record<UiSound, Moment> = {
  move: M('Focus moves to another button', 'the edge of a sticker', L('tickWood', 0.28, { r: 1.2, echo: 0 })), ok: M('A button is pressed', 'a cap clicks on', L('penCap', 0.6, { dur: 0.3 }), L('drop3', 0.25, { r: 1.3 })), back: M('One level back', 'paper flicked away', L('paperFlick', 0.55)), buy: M('Something is bought', 'cash register and a sticker slapped on', L('register', 0.8), L('stampA', 0.5, { d: 0.05 })), deny: M('Not possible: too expensive, locked', 'two dull knocks', L('knock', 0.6, { r: 0.8 })),
  unlock: M('Something new is unlocked', 'spray and three rising notes', L('spray', 0.7), L('marimba', 0.5, { d: 0.05 }), L('marimba', 0.5, { r: 1.26, d: 0.15 }), L('marimba', 0.55, { r: 1.498, d: 0.25 }), L('marimba', 0.5, { r: 2, d: 0.35, echo: 0.2 })), tick: M('A slider or a number moves', 'counter tick', L('tickKey', 0.4)), stamp: M('Screen wipe, a stamp lands', 'rubber stamp', L('stampA stampB stampC', 0.75, { j: 0.04 })),
  toggle: M('A switch is flipped', 'light switch', L('switchSmall switchWall', 0.6, { dur: 0.4 })), slider: M('A slider is dragged', 'one dial click per step', L('dial', 0.4)), tab: M('Another tab', 'a page turns', L('page', 0.5, { r: 1.2 })), open: M('A panel opens', 'paper pulled out', L('paperRip', 0.35, { r: 1.3, dur: 0.5 })), close: M('A panel closes', 'paper crumpled', L('paperBall', 0.35, { r: 1.3, dur: 0.5 })), equip: M('Gear is put on', 'a clip snaps shut', L('clip', 0.7), L('zip', 0.35, { d: 0.05, r: 1.3, dur: 0.6 })),
  type: M('A key is remapped or a code typed', 'one key', L('tickKey', 0.5, { r: 0.9 })), paint: M('A colour or sticker is chosen', 'a short spray', L('spray', 0.5, { r: 1.15, dur: 0.35 })), pin: M('A trick is pinned to the screen', 'a sticker pressed on', L('stampB', 0.5, { r: 1.2 })), error: M('A save could not be read', 'a buzzer', L('buzz', 0.4, { dur: 0.4 })),
};
/** Moments of the interface that stay silent on purpose. */
export const SILENT: Record<string, string> = {
  'mouse hover': 'the focus sound would chatter as the pointer crosses the menu; only keyboard focus and clicks sound', 'score counting up in the HUD': 'the bank sound marks it once', 'subtitles': 'they repeat a voice', 'now playing pop-up': 'the song itself is the sound', 'HUD fades': 'no cause to hear', 'loading bar': 'the music carries it', 'scrolling lists': 'continuous motion', 'time of day jump': 'the ambience changes under it', 'edging and carving': 'a loop that follows the edge, not an event', 'clean landing': 'the landing itself',
};
/** Loops that follow the game continuously. */
export const LOOPS: Record<string, string> = {
  engine: 'one recorded engine per boat; speed sets the pitch, rope pull sets the effort, distance dulls it', wind: 'recorded wind, louder and higher with speed and in the air', rush: 'recorded river water under the board, gone in the air, almost gone on a foil', hiss: 'spray thrown by the edge', press: 'the board pushed deeper in a press or butter', wash: 'propeller wash behind the boat', rail: 'material of the rail under the board', hum: 'jet foil, hoverboard, saucer and shark motors', cart: 'the trolley rattles whenever it is on water', rope: 'creaks when the pull is strong', hull: 'the boat meets a wave', ambience: 'recorded places by map, hour and weather', echo: 'canyon, harbor, ice and vault echoes', under: 'after a fall everything is dull until the rider surfaces', music: 'dull under water, in slow motion and in the pause menu; opens up with Flow; steps back for the driver',
};
export const mapRail: Record<MapId, RailSkin> = { pine: 'lograil', coral: 'pontoon', redrock: 'archrail', neon: 'barge', glacier: 'icerail', sunken: 'roof', storm: 'mast' };
/** Every moment by one flat name, for audio.cue and the checks: 'game:bank', 'show:slot', 'event:breach', 'near:duck' ... */
export const ALL: ReadonlyMap<string, Moment> = new Map<string, Moment>([
  ...Object.entries(EVENTS).map(([k, v]) => ['sim:' + k, v] as const), ...Object.entries(GRADES).map(([k, v]) => ['grade:' + k, v] as const), ...Object.entries(FALLS).map(([k, v]) => ['fall:' + k, v] as const), ...Object.entries(RIDES).map(([k, v]) => ['ride:' + k, v] as const), ...Object.entries(RIDE_EXTRA).map(([k, v]) => ['ride+' + k, v] as const), ...Object.entries(SOLIDS).map(([k, v]) => ['hit:' + k, v] as const),
  ...Object.entries(RAMPS).map(([k, v]) => ['ramp:' + k, v] as const), ...Object.entries(RAILS).map(([k, v]) => ['rail:' + k, v] as const), ...Object.entries(POWERS).flatMap(([k, v]) => [['on:' + k, v.on] as const, ['off:' + k, v.off] as const]), ...Object.entries(GAME as Record<string, Moment>).map(([k, v]) => ['game:' + k, v] as const), ...Object.entries(SHOWS).map(([k, v]) => ['show:' + k, v] as const),
  ...Object.entries(RARE).map(([k, v]) => [(k.startsWith('monster:') ? '' : 'event:') + k, v] as const), ...Object.entries(NEAR).map(([k, v]) => ['near:' + k, v] as const), ...Object.entries(WEATHER).map(([k, v]) => ['weather:' + k, v] as const), ...Object.entries(UI).map(([k, v]) => ['ui:' + k, v] as const),
]);
/** Volume channels of the settings screen, 'master' aside. Every moment and every loop belongs to exactly one. */
export type Channel = 'music' | 'engine' | 'effects' | 'reward' | 'ambience' | 'driver' | 'rider' | 'menu';
const REWARD = new Set(['sim:coin', 'sim:power', 'sim:item', 'sim:secret', 'grade:perfect', 'game:step', 'game:bank', 'game:lost', 'game:flowfull', 'game:siglanded', 'game:record', 'game:goal', 'game:tutorialstep', 'game:tutorialdone', 'game:payout', 'game:mapopen', 'ui:unlock']);
const MENU = new Set(['game:replayin', 'game:replayout', 'game:countdown', 'game:go', 'game:tally', 'game:stamp', 'game:photo']), OUTSIDE = new Set(['show', 'event', 'monster', 'near', 'weather']);
/** The channel of a moment, by its name in ALL. */
export function channelOf(name: string): Channel {
  const kind = name.split(':')[0]; if (REWARD.has(name) || kind === 'on' || kind === 'off') return 'reward'; if (kind === 'ui' || MENU.has(name)) return 'menu';
  return OUTSIDE.has(kind) || name === 'game:cheer' || name === 'game:ooh' ? 'ambience' : 'effects';
}
/** The channel of everything in LOOPS. */
export const LOOP_CHANNEL: Record<string, Channel> = { engine: 'engine', wash: 'engine', hull: 'engine', wind: 'effects', rush: 'effects', hiss: 'effects', press: 'effects', rail: 'effects', hum: 'effects', cart: 'effects', rope: 'effects', under: 'effects', echo: 'effects', ambience: 'ambience', music: 'music' };
/** Sample names the table needs, so that the pack holds exactly these. */
export const NEEDED: readonly string[] = [...new Set([...ALL.values()].flatMap((m) => [...(m.play ?? []), ...('off' in m ? (m as Rail).off : [])]).flatMap((l) => l.s))].sort();
