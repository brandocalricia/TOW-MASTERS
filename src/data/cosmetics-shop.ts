// Everything in the shop that only changes looks. Colours here; clothes come from src/data/outfits.ts.
import { OUTFITS, placeHint, type Rarity } from './outfits.ts';
import { MAPS, MAP_ORDER, type MapId } from './maps.ts';
import type { SlotId } from './look.ts';
import { lookPrice } from './economy.ts';
export type Slot = 'rope' | 'spray' | 'graphic' | 'boatskin' | 'outfit';
export type { Rarity } from './outfits.ts';
export interface ShopItem { /** how special it is, for the label in the shop */ rarity?: Rarity; /** the picture moves */ moves?: boolean; id: string; name: string; slot: Slot; price: number; blurb: string; color?: number; color2?: number; /** how a rope or spray behaves: src/render/rider/ropefx.ts, paint() in src/game/app.ts */ style?: string; silly?: boolean; index?: number; /** clothes only: the costume it is a part of */ of?: string; /** clothes only: where it is worn */ wear?: SlotId; /** never sold: what it takes to get it */ earn?: string; /** never sold and unnamed until found: the hint */ secret?: string; /** the hidden place it lies in, said only to whoever has found it */ place?: string }

const rope = (id: string, name: string, price: number, color: number, color2: number, blurb: string, style?: string, rarity: Rarity = style || price >= 2400 ? 'epic' : price >= 1200 ? 'rare' : 'common'): ShopItem => ({ id: 'rope-' + id, name, slot: 'rope', price: lookPrice(price), color, color2, blurb, rarity, style, moves: ['rainbow', 'pulse', 'bulbs', 'zap', 'fuse'].includes(style ?? '') || undefined });
const spray = (id: string, name: string, price: number, color: number, blurb: string, color2 = color, style?: string, rarity: Rarity = style || price >= 2400 ? 'epic' : price >= 1200 ? 'rare' : 'common'): ShopItem => ({ id: 'spray-' + id, name, slot: 'spray', price: lookPrice(price), color, color2, blurb, rarity, style, moves: color2 !== color || style === 'cycle' || undefined });
/** Lies in a hidden place: no price, no name until it is found. */
const lost = (i: ShopItem, map: MapId, place: string): ShopItem => ({ ...i, price: 0, rarity: 'epic', secret: placeHint(map), place });
export const ROPES: ShopItem[] = [
  rope('yellow', 'Marina Yellow', 0, 0xffe14a, 0x222222, 'Came with the boat.'),
  rope('red', 'Lifeguard Red', 620, 0xe8323c, 0xffffff, 'Easy to spot. Easy to grab.'),
  rope('blue', 'Pool Lane Blue', 620, 0x1f8fe0, 0xffffff, 'Borrowed from a swimming club.'),
  rope('lime', 'Sour Lime', 720, 0x9be22d, 0x1a3a1a, 'Slightly radioactive.'),
  rope('pink', 'Bubblegum', 720, 0xff5fa8, 0xffffff, 'Does not taste of bubblegum.'),
  rope('stripe', 'Barber Shop', 900, 0xffffff, 0xd3202c, 'Hypnotic at full speed.'),
  rope('gold', 'Show-Off Gold', 2560, 0xd8a63a, 0x5a3d0a, 'Heavier than it looks. Or is it?'),
  rope('lights', 'Party Lights', 3040, 0xffb347, 0x37d5ff, 'Powered by pure optimism.', 'bulbs'),
  rope('hose', 'Garden Hose', 640, 0x2f9e44, 0xf2d43a, 'Turn off the tap first.'),
  rope('glow', 'Glow Stick', 2200, 0x8dff3a, 0x2affc0, 'Bend, shake, hold on.', 'glow'),
  rope('runway', 'Runway Lights', 2700, 0x4fb4ff, 0x10131a, 'You are cleared for takeoff.', 'pulse'),
  rope('chain', 'Gold Chain', 3400, 0xffc94a, 0x4a2c06, 'Goes with every outfit.', 'chain'),
  rope('fuse', 'Short Fuse', 3600, 0xff5a14, 0xcfc3a8, 'Whatever you do, do it quickly.', 'fuse'),
  rope('zap', 'Extension Lead', 3900, 0x59a8ff, 0x0c1024, 'Plugged in at the marina.', 'zap'),
  rope('rainbow', 'Double Rainbow', 4400, 0xff5fa8, 0x37d5ff, 'All the way across the lake.', 'rainbow', 'legendary'),
  { ...rope('fame', 'Hall of Fame', 0, 0xffc93a, 0x1a1030, 'Your name is on it, in very small letters.', 'zap', 'legendary'), earn: 'Ride for 1,600 minutes.' },
  { ...rope('firstlight', 'First Light', 0, 0xff8a4a, 0x2a1238, 'For whoever was on the lake before the birds.', 'pulse', 'legendary'), earn: 'Ride for 750 minutes.' },
  { ...rope('comet', 'Comet Tail', 0, 0x3f9dff, 0xdfe9ff, 'Comes round once in a career.', 'fuse', 'legendary'), earn: 'Ride for 1,150 minutes.' },
  lost(rope('mill', 'Mill Chain', 0, 0xc07a45, 0x351a0b, 'Held the gate for sixty years. It can hold you.', 'chain'), 'pine', 'Mill Pond'),
  lost(rope('echo', 'Second Echo', 0, 0xffa04a, 0x3a1a12, 'Whatever you shout comes back along the line.', 'pulse'), 'redrock', 'Echo Basin'),
  lost(rope('sign', 'Borrowed Sign', 0, 0xff3fae, 0x2ff0ff, 'It used to say NOODLES.', 'bulbs'), 'neon', 'Rooftop Canal'),
];
export const SPRAYS: ShopItem[] = [
  spray('white', 'Plain Water', 0, 0xffffff, 'Wet. Classic.'),
  spray('aqua', 'Pool Party', 660, 0x7fe9ff, 'Smells faintly of chlorine.'),
  spray('peach', 'Peach Fizz', 760, 0xffb38a, 'Best at sunset.'),
  spray('mint', 'Mint Rinse', 760, 0x9dffcf, 'Dentists approve.'),
  spray('violet', 'Grape Soda', 1050, 0xb58bff, 'Stains nothing. Probably.'),
  spray('ember', 'Campfire', 1550, 0xff7a33, 'Not actually hot.'),
  spray('cash', 'Liquid Assets', 2800, 0xffd75a, 'Money well spent, literally.'),
  spray('rainbow', 'Full Rainbow', 3200, 0xff5fa8, 'Every colour, one after the other.', 0x37d5ff, 'cycle', 'legendary'),
  spray('raspberry', 'Blue Raspberry', 820, 0x4a86ff, 'Your tongue will know.'),
  spray('ink', 'Squid Ink', 1300, 0x4a22b8, 'The squid said it was fine.'),
  spray('cotton', 'Cotton Candy', 1700, 0xff9ad2, 'Two flavours, no calories.', 0x8fd4ff),
  spray('toxic', 'Do Not Drink', 2100, 0xa6ff2e, 'Shines in the dark, which is worrying.', undefined, 'glow'),
  spray('plankton', 'Night Swim', 2400, 0x35ffd8, 'Lights up after sunset.', 0x3a8dff, 'glow'),
  spray('lava', 'Volcano Day', 2600, 0xff3a12, 'Boat insurance does not cover this.', 0xffb020, 'glow'),
  { ...spray('champagne', 'Champagne', 0, 0xffe2a0, 'More than a whole day of your life. Cheers.', 0xffb04a, 'glow', 'legendary'), earn: 'Ride for 1,450 minutes.' },
  { ...spray('rosegold', 'Rose Gold', 0, 0xff8f9f, 'Looks expensive. Is lake.', 0xffcf8a, 'glow', 'legendary'), earn: 'Ride for 800 minutes.' },
  lost(spray('firefly', 'Fireflies', 0, 0xffd05a, 'They followed you out.', 0xff8a2a, 'glow'), 'pine', 'Lantern Cove'),
  lost(spray('deepend', 'The Deep End', 0, 0x2f6bff, 'Nobody has touched the bottom yet.', 0x16d8ff, 'glow'), 'coral', 'Blue Hole'),
  lost(spray('clearing', 'Patch of Sky', 0, 0xfff0b0, 'Two minutes of good weather, to go.', 0x7fc8ff), 'storm', 'Eye of the Storm'),
];
/** `index` is the place in BOARD_GRAPHICS (src/render/rides.ts): the art fits all 18 rides, printed on boards and wrapped around everything else. */
const G = (i: number, id: string, name: string, rarity: Rarity, price: number, blurb: string, more: Partial<ShopItem> = {}): ShopItem => ({ id: 'graphic-' + id, name, slot: 'graphic', rarity, price: lookPrice(price), blurb, index: i, ...more });
const MOVES = { moves: true };
export const GRAPHICS: ShopItem[] = [
  G(0, 'stock', 'Factory Fresh', 'common', 0, 'How it left the shed.'),
  G(1, 'one', 'Tidal', 'common', 690, 'Paper waves and one red sun.'), G(2, 'two', 'Marsh Camo', 'common', 830, 'Hides you from ducks.'), G(24, 'checker', 'Corner Diner', 'common', 860, 'Pancakes until midnight.'),
  G(20, 'zebra', 'Crosswalk', 'common', 900, 'Look both ways.'), G(4, 'four', 'Contour', 'common', 940, 'A map to nowhere useful.'), G(17, 'digicamo', 'Blizzard Digital', 'common', 980, 'Snow, but in low resolution.'), G(18, 'dunes', 'Dune Patrol', 'common', 980, 'Sand gets everywhere.'),
  G(10, 'lake', 'Pine Lake Club', 'common', 1020, 'Members get a free sandwich.'), G(5, 'five', 'Number 7', 'common', 1120, 'Faster because of the stripes.'), G(26, 'terrazzo', 'Hotel Lobby', 'common', 1120, 'Please do not run.'), G(8, 'eight', 'Lumberjack', 'common', 1180, 'Smells of pancakes and pine.'),
  G(7, 'seven', 'Voltage', 'rare', 1260, 'Do not ride in the rain. You will ride in the rain.'), G(25, 'memphis', 'Saturday Morning', 'rare', 1320, 'Best with cereal.'), G(11, 'fade', 'Sundown', 'rare', 1380, 'Golden hour, all day.'), G(36, 'ember', 'Ember', 'rare', 1380, 'Hot from nose to tail.'),
  G(19, 'leopard', 'Aunt Sheila', 'rare', 1450, 'She has the matching coat.'), G(27, 'blueprint', 'Patent Pending', 'rare', 1500, 'Figure 2: do not fall off.'), G(3, 'three', 'Arcade 84', 'rare', 1620, 'Insert coin.'), G(6, 'six', 'Koi Pond', 'rare', 1620, 'Please do not feed the board.'),
  G(23, 'cassette', 'Mixtape', 'rare', 1700, 'Flip it over halfway down the lake.'), G(21, 'sushi', 'Conveyor Belt', 'rare', 1760, 'Eat the red plates last.'), G(22, 'pizza', 'Extra Cheese', 'rare', 1820, 'Ready in 30 minutes or you swim.'),
  G(14, 'pixel', 'High Score', 'epic', 2060, 'Eight bits of trouble.'), G(15, 'comic', 'Issue One', 'epic', 2150, 'Every landing makes a noise.'), G(12, 'graffiti', 'Back Alley', 'epic', 2280, 'The wall wants it back.'), G(9, 'nine', 'Prism', 'epic', 2360, 'Cut from one very large gem.'), G(13, 'wave', 'Old Print Wave', 'epic', 2480, 'Two hundred years old and still breaking.'), G(16, 'glass', 'Cathedral', 'epic', 2560, 'Quiet please.'),
  G(33, 'ripple', 'Pool Floor', 'epic', 2880, 'The deep end moves with you.', MOVES), G(29, 'holo', 'Holo Foil', 'epic', 3100, 'Changes colour when you do.', MOVES), G(32, 'grid', 'Night Drive', 'legendary', 3600, 'The road goes on forever.', MOVES), G(35, 'jelly', 'Jellyfish Hour', 'legendary', 3900, 'They light up when the sun goes down.', MOVES),
  G(28, 'lava', 'Floor Is Lava', 'legendary', 0, 'Keep both feet on the board.', { ...MOVES, earn: 'Finish 36 goals.' }), G(34, 'aurora', 'Northern Lights', 'legendary', 0, 'Bring a warm hat.', { ...MOVES, earn: 'Ride for two hours at night.' }),
  G(30, 'galaxy', 'Deep Space', 'legendary', 0, 'In space nobody hears you fall.', { ...MOVES, earn: 'Land 6,500 tricks.' }), G(31, 'mercury', 'Liquid Chrome', 'legendary', 0, 'It never quite sits still.', { ...MOVES, earn: 'Land 330 tricks perfectly.' }),
  G(39, 'goldkoi', 'Golden Carp', 'legendary', 0, 'It outgrew the pond.', { earn: 'Ride for 1,550 minutes.' }),
  G(40, 'sunstone', 'Sunstone', 'legendary', 0, 'Warm to the touch, even in Glacier Fjord.', { earn: 'Ride for 1,050 minutes.' }),
  lost(G(37, 'ochre', 'Red Ochre', 'epic', 0, 'Somebody drew this with a thumb.'), 'redrock', 'Painted Cave'), lost(G(38, 'oldice', 'Old Ice', 'epic', 0, 'Ten thousand years to make. Do not lick it.'), 'glacier', 'Crystal Cavern'),
];
/** The two colours a paint shows in the shop list, as in render/boatskins.ts. */
const PAINT: Record<string, [number, number]> = { stock: [0x7fc4c8, 0x9a5a2c], racing: [0x1746c8, 0xf4f2ec], jungle: [0x4a5a2e, 0xe8dfb8], rustbucket: [0x9a5a2c, 0x2a1a12], tiger: [0xf08a1e, 0x15161a], retro: [0x18c5c0, 0xff4fa0], woody: [0x7a3a1a, 0xf2d9a0], flames: [0xff6a1a, 0x15161a], shark: [0x4d6472, 0xf4f2ec], candy: [0xd0102c, 0xfff4e0], midnight: [0x15161a, 0xc9992e], chrome: [0xdfe5ec, 0x8d98a6], nebula: [0x7a4bff, 0x15193d], gold: [0xffc648, 0x3a2404], pilot: [0x2f8dff, 0x101420], lowtide: [0x4f7a72, 0xb0683a] };
const B = (id: string, name: string, rarity: Rarity, price: number, blurb: string, more: Partial<ShopItem> = {}): ShopItem => ({ id: 'boatskin-' + id, name, slot: 'boatskin', color: PAINT[id][0], color2: PAINT[id][1], rarity, price: lookPrice(price), blurb, ...more });
/** Paint for the boat, bought once and good for all seven. The id after "boatskin-" is the one in src/render/boatskins.ts. */
export const BOATSKINS: ShopItem[] = [
  B('stock', 'Dealer Paint', 'common', 0, 'The colours it was sold in.'), B('racing', 'Sunday Racer', 'common', 1400, 'Two stripes, twice the opinion.'), B('jungle', 'Where Did I Park', 'common', 1500, 'Works a little too well.'),
  B('rustbucket', 'Barn Find', 'common', 1200, 'Costs extra to look this bad.'), B('tiger', 'House Cat', 'rare', 2100, 'Hates water. Loves speed.'), B('retro', 'Neon Summer', 'rare', 2300, 'Smells of hairspray.'), B('woody', 'Grandpa Varnish', 'rare', 2500, 'Forty coats. Do not touch.'),
  B('flames', 'Hot Rod', 'rare', 2700, 'Paint cannot burn on a lake. Probably.'), B('shark', 'Friendly Bite', 'epic', 3300, 'Swimmers get out much faster now.'), B('candy', 'Candy Flake', 'epic', 3600, 'Glitter all the way down.', { moves: true }), B('midnight', 'Black Tie', 'epic', 4200, 'Matte black, gold trim, no smiling.'),
  B('chrome', 'Rolling Mirror', 'legendary', 0, 'Every fingerprint counts.', { earn: 'Ride for 900 minutes.' }), B('nebula', 'Star Hauler', 'legendary', 0, 'Towing at the speed of light, roughly.', { moves: true, earn: 'Ride for 950 minutes.' }), B('gold', 'Solid Gold', 'legendary', 0, 'Floats. Nobody knows why.', { earn: 'Finish 48 goals.' }),
  B('pilot', 'Pilot Light', 'legendary', 0, 'Burns blue. Something is very efficient.', { earn: 'Ride for 1,300 minutes.' }),
  lost(B('lowtide', 'Low Tide', 'epic', 0, 'Copper, rust and a few barnacles.'), 'storm', 'Graveyard Shoal'),
];
/** What the unsold looks take: a counter in save.totals, or the number of finished goals. progress.ts turns these into feats. */
export const LOOK_PRIZES: { id: string; count: 'goals' | 'night' | 'tricks' | 'perfects' | 'rails' | 'distance' | 'coins' | 'nears' | 'time'; need: number }[] = [
  { id: 'boatskin-gold', count: 'goals', need: 48 }, { id: 'graphic-lava', count: 'goals', need: 36 }, { id: 'graphic-aurora', count: 'night', need: 7200 }, { id: 'graphic-galaxy', count: 'tricks', need: 6500 }, { id: 'graphic-mercury', count: 'perfects', need: 330 },
  // The ladder: one every 50 minutes on the water, from the middle of a career to past its end. Minutes and not tricks or distance, because those run up to an hour apart between two riders by then (npm run economy counts the waits of 100 careers).
  { id: 'rope-firstlight', count: 'time', need: 45000 }, { id: 'spray-rosegold', count: 'time', need: 48000 }, { id: 'oldchamp', count: 'time', need: 51000 }, { id: 'boatskin-chrome', count: 'time', need: 54000 },
  { id: 'boatskin-nebula', count: 'time', need: 57000 }, { id: 'longhaul', count: 'time', need: 60000 }, { id: 'graphic-sunstone', count: 'time', need: 63000 }, { id: 'headliner', count: 'time', need: 66000 },
  { id: 'rope-comet', count: 'time', need: 69000 }, { id: 'sirshark', count: 'time', need: 72000 }, { id: 'stormchaser', count: 'time', need: 75000 }, { id: 'boatskin-pilot', count: 'time', need: 78000 },
  { id: 'dinnerjacket', count: 'time', need: 81000 }, { id: 'southpole', count: 'time', need: 84000 }, { id: 'spray-champagne', count: 'time', need: 87000 }, { id: 'raider', count: 'time', need: 90000 },
  { id: 'graphic-goldkoi', count: 'time', need: 93000 }, { id: 'rope-fame', count: 'time', need: 96000 },
];
/** Clothes come straight from the wardrobe the character creator uses, so both always agree on names and prices. */
export const CLOTHES: ShopItem[] = OUTFITS.map((o) => ({ id: o.id, name: o.name, slot: 'outfit', price: o.price, blurb: o.blurb, silly: o.silly, wear: o.slot, earn: o.earn, secret: o.secret, place: o.place, rarity: o.rarity, of: o.of }));
export const forSale = (i: ShopItem) => !i.earn && !i.secret;
export const SHOP: readonly ShopItem[] = [...ROPES, ...SPRAYS, ...GRAPHICS, ...BOATSKINS, ...CLOTHES];
const byId = new Map(SHOP.map((i) => [i.id, i]));
export const shopItem = (id: string) => byId.get(id);
/** Hidden place -> the small prize that lies in it. Every place has exactly one (tests/prizes.test.ts). */
export const PLACE_PRIZE: ReadonlyMap<string, ShopItem> = new Map(MAP_ORDER.flatMap((m) => MAPS[m].areas).flatMap((a) => SHOP.filter((i) => i.place === a).map((i) => [a, i] as const)));
/** What kind of thing it is, in a word. */
export const lookWord = (i: ShopItem) => ({ rope: 'rope', spray: 'spray', graphic: 'ride look', boatskin: 'boat paint', outfit: 'clothes' })[i.slot];
/** Owned from the first minute. */
export const FREE_ITEMS = SHOP.filter((i) => i.price === 0 && forSale(i)).map((i) => i.id);
