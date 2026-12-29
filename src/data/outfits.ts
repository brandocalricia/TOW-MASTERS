// Everything a rider can wear. Prices in Tow Bucks. The rider builder reads `kind`; the shop reads the rest.
import type { Rng } from '../core/rng.ts';
import type { RiderLook, SlotId, Worn } from './look.ts';
import { lookPrice } from './economy.ts';
import { MAPS, type MapId } from './maps.ts';

/** What the garage says about a prize that still lies in a hidden place. */
export const placeHint = (m: MapId) => `It lies in a hidden place in ${MAPS[m].name}.`;

export interface Outfit {
  id: string; name: string; blurb: string; slot: SlotId; price: number;
  /** Default colours, in the order the player can change them (1 to 3). Empty = fixed look. */
  colors: string[]; silly?: boolean;
  /** Never for sale and unnamed until found. The text is the hint on the Secrets page. */
  secret?: string;
  /** Never for sale: a reward everyone can see. The text says what it takes. */
  earn?: string;
  /** These slots are hidden while this item is worn. */
  covers?: SlotId[];
  rarity: Rarity;
  /** Full costumes only: the items it is made of. Each is an item id and its colours: a number picks one of the costume's own. */
  pieces?: [id: string, ...colors: (number | string)[]][];
  /** Drawn as this other item: the same piece in colours nobody sells. */
  like?: string;
  /** The hidden place it lies in. Said only to whoever has found it. */
  place?: string;
  /** Part of this costume. Owning the costume means owning its parts. */
  of?: string;
}
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
const o = (slot: SlotId, id: string, name: string, price: number, blurb: string, colors: string[], x: Partial<Outfit> = {}): Outfit => ({ id, name, blurb, slot, price: lookPrice(price), colors, rarity: x.secret ? 'legendary' : x.earn || slot === 'full' ? 'epic' : price >= 1500 ? 'epic' : price >= 1000 ? 'rare' : price >= 750 ? 'uncommon' : 'common', ...x });
/** A small prize from a hidden place: something that exists, in colours of its own. */
const found = (like: string, slot: SlotId, map: MapId, place: string, id: string, name: string, blurb: string, colors: string[]): Outfit => o(slot, id, name, 0, blurb, colors, { like, place, secret: placeHint(map), rarity: 'epic' });
const BODY: SlotId[] = ['suit', 'top', 'bottom', 'vest', 'neck', 'back'], ALL: SlotId[] = [...BODY, 'gloves', 'feet', 'head', 'eyes'];
const K = '#16191e', W = '#f4f1e8';

const p = (of: string, slot: SlotId, id: string, name: string, price: number, blurb: string, colors: string[], x: Partial<Outfit> = {}): Outfit => o(slot, id, name, price, blurb, colors, { of, silly: true, rarity: of.startsWith('secret') ? 'legendary' : price ? (price >= 1800 ? 'epic' : 'rare') : 'epic', ...x });

export const OUTFITS: Outfit[] = [
  // bottoms
  o('bottom', 'boardshorts', 'Classic Boardshorts', 0, 'Dry in ten minutes. Allegedly.', ['#17395c', '#f2a51e', W]),
  o('bottom', 'shortshorts', 'Short Shorts', 0, 'More leg, more speed.', ['#e23b2e', W, W]),
  o('bottom', 'kneeshorts', 'Long Shorts', 0, 'For cold knees.', ['#2b3a2f', '#c22a24']),
  o('bottom', 'floralshorts', 'Floral Shorts', 790, 'Loud, in a good way.', ['#0f6f78', '#ff8f6b', '#ffe08a']),
  o('bottom', 'checkshorts', 'Checkerboard Shorts', 0, 'Your move.', [K, W, '#e23b2e'], { earn: 'Finish all 8 goals in Pine Hollow.' }),
  o('bottom', 'leggings', 'Swim Leggings', 0, 'Smooth in, smooth out.', ['#1b1c26', '#25b7d3']),
  o('bottom', 'bikinibottom', 'Swim Bottoms', 0, 'Simple and quick.', ['#12304a', '#6fd0e6']),
  o('bottom', 'flameshorts', 'Flame Shorts', 1020, 'Proven two miles an hour faster.', [K, '#ff6a1f', '#ffd23e']),
  o('bottom', 'cargoshorts', 'Cargo Shorts', 780, 'Six pockets full of lake.', ['#8a7a55', '#4b3a24']),
  o('bottom', 'rippedjeans', 'Ripped Jeans', 1150, 'The rips came free.', ['#4a6f9c', '#c98f66']),
  o('bottom', 'joggers', 'Track Joggers', 800, 'Built for running late.', ['#1b1e23', '#f4f1e8']),
  o('bottom', 'plaidpants', 'Plaid Trousers', 940, 'Your grandfather golfs in these.', ['#2f5d50', '#f2c14e', '#e23b2e']),
  o('bottom', 'kilt', 'Kilt', 1300, 'Mind the wind.', ['#8c1d2b', '#1d3a2f', '#f2c14e']),
  o('bottom', 'hulaskirt', 'Grass Skirt', 1080, 'Mows itself.', ['#9aa84a', '#ff5fa8', '#ffd23e'], { silly: true }),
  o('bottom', 'sweatpants', 'Grey Sweats', 680, 'Sunday, all week.', ['#9a9da3', '#22252d']),
  o('bottom', 'neontights', 'Neon Tights', 790, 'The eighties called. They want more.', ['#2a1f4a', '#ff4fa3', '#37e0d5']),
  // tops
  o('top', 'tank', 'Tank Top', 0, 'Sun out, arms out.', [W, '#25b7d3']),
  o('top', 'rashshort', 'Rash Guard', 0, 'Water off a duck. You are the duck.', ['#1c4f8f', K, W]),
  o('top', 'rashlong', 'Long Rash Guard', 740, 'Sunscreen you only put on once.', ['#e2492f', K, W]),
  o('top', 'bikinitop', 'Swim Top', 0, 'Stays put in a double flip.', ['#ffb01f', '#e23b2e']),
  o('top', 'croptop', 'Sport Crop', 0, 'Built for big air.', ['#22252d', '#ff4fa3']),
  o('top', 'hawaiian', 'Holiday Shirt', 910, 'Permanently on vacation.', ['#e0503a', '#ffd35c', '#1f8f8a']),
  o('top', 'stripetee', 'Sailor Tee', 720, 'Ahoy, but casual.', [W, '#17395c']),
  o('top', 'impactvest', 'Impact Vest', 830, 'Slim, light, saves ribs.', ['#e2492f', K, W]),
  o('top', 'lifevest', 'Buckle Life Vest', 0, 'Your mother approves.', ['#d8342a', K, W]),
  o('top', 'openshirt', 'Sunset Shirt', 940, 'Buttons are for the office.', ['#ff7a4d', '#1d5a4f', '#ffd35c']),
  o('top', 'hoodie', 'Hoodie', 820, 'Holds four litres when wet.', ['#5a6b7d', '#f4f1e8']),
  o('top', 'footballjersey', 'Football Jersey', 1100, 'Number 87 on the lake, number one at home.', ['#173a7a', W, '#e23b2e']),
  o('top', 'hoopsjersey', 'Hoops Jersey', 860, 'Nothing but wet.', ['#7a2fb0', '#ffd23e', W]),
  o('top', 'varsity', 'Varsity Jacket', 1650, 'Captain of the falling team.', ['#8c1d2b', '#f2ead6']),
  o('top', 'denimjacket', 'Denim Jacket', 1350, 'Broken in by every fall.', ['#4a6f9c', W]),
  o('top', 'tiedye', 'Tie-Dye Tee', 720, 'Made in a bucket. Proud of it.', ['#ff4fa3', '#ffd23e', '#25b7d3']),
  o('top', 'flannel', 'Open Flannel', 890, 'Lumberjack on a day off.', ['#b3262b', '#16191e', '#f2c14e']),
  o('top', 'meshtop', 'Mesh Top', 640, 'Eighty percent holes. Dries first.', ['#22252d', '#d7ff2e']),
  o('top', 'raincoat', 'Yellow Raincoat', 1200, 'Dry until the first jump.', ['#ffc61a', '#2a3440']),
  o('top', 'sweater', 'Grandma Sweater', 980, 'She counted every stitch.', ['#b3262b', '#1d5a3f']),
  o('top', 'referee', 'Referee Shirt', 760, 'Blow the whistle on yourself.', [W, K]),
  // wetsuits
  o('suit', 'springsuit', 'Spring Suit', 0, 'Short legs, short arms, long days.', ['#0e7f86', '#141a20', '#ff7a4d']),
  o('suit', 'shortjohn', 'Short John', 910, 'No sleeves, no worries.', [K, '#e8b62c', '#e8b62c']),
  o('suit', 'longjohn', 'Long John', 1060, 'Warm legs, free arms.', ['#234a36', '#e9e2cf', '#e9a23a']),
  o('suit', 'fullsuit', 'Full Wetsuit', 1310, 'Four millimetres of confidence.', ['#22252d', '#ff4fa3', W]),
  o('suit', 'retrosuit', 'Retro Ski Suit', 1460, 'Rainbow stripes from a better decade.', ['#1c4f8f', W, '#d8342a']),
  o('suit', 'drysuit', 'Dry Suit', 1770, 'Winter is a state of mind.', ['#e2a51f', K, '#8b9299']),
  o('suit', 'camosuit', 'Reef Camo Suit', 1660, 'The fish will never know.', ['#21545a', '#3f8a7a', '#122a33']),
  o('suit', 'carbonsuit', 'Pro Carbon Suit', 0, 'Panels where panels matter.', ['#1b1e23', '#c8f03c', '#4b525c'], { earn: 'Finish all 8 goals in Storm Front.' }),
  // vests over other tops
  o('vest', 'vestslim', 'Slim Vest', 870, 'Goes over anything.', ['#25b7d3', K, W]),
  o('vest', 'vestneon', 'Neon Vest', 960, 'Visible from space.', ['#d7ff2e', '#ff4fa3', K]),
  o('vest', 'vestretro', 'Ski School Vest', 900, 'Foam, four straps, zero regrets.', ['#ffb01f', '#d8342a', W]),
  o('vest', 'leathervest', 'Leather Vest', 1250, 'Road rules, on water.', ['#2a211d', '#e9dcb8']),
  o('vest', 'puffervest', 'Puffer Vest', 1050, 'Like wearing a warm ladder.', ['#e2632a', '#22252d']),
  o('vest', 'hivis', 'High-Vis Vest', 620, 'Officially in charge of nothing.', ['#ff7a1a', '#d7ff2e']),
  // gloves
  o('gloves', 'ropegloves', 'Rope Gloves', 630, 'Blisters are optional.', [K, '#e8b62c']),
  o('gloves', 'fingerless', 'Fingerless Gloves', 670, 'Half the glove, twice the cool.', ['#5a3b24', '#d9b98a']),
  o('gloves', 'whitegloves', 'Butler Gloves', 1250, 'One does not simply grip.', [W, '#c9c4b6'], { silly: true }),
  o('gloves', 'boxinggloves', 'Boxing Gloves', 1300, 'Down in round one.', ['#d8202a', W], { silly: true }),
  o('gloves', 'foamfinger', 'Foam Finger', 1150, 'Number one at letting go.', ['#1f6fe0', W], { silly: true }),
  o('gloves', 'spikedgloves', 'Spiked Gloves', 1080, 'Hugs by appointment.', ['#1b1e23', '#c9ced4']),
  o('gloves', 'drivinggloves', 'Driving Gloves', 860, 'You are not driving. Fine.', ['#8a5a30', '#4b2e1a']),
  // footwear
  o('feet', 'bindingboots', 'Wake Boots', 790, 'Laced to the shin.', [K, '#e2492f']),
  o('feet', 'neoboots', 'Neoprene Boots', 650, 'Warm toes win.', ['#22252d', '#25b7d3']),
  o('feet', 'skateshoes', 'Wet Skate Shoes', 750, 'They squelch. It is fine.', ['#b5322a', W]),
  o('feet', 'socks', 'Sock Look', 0, 'Pulled up. Proudly.', [W, '#e23b2e']),
  o('feet', 'runners', 'Runners', 840, 'Faster on paper.', ['#25b7d3', '#ff7a4d']),
  o('feet', 'hightops', 'High Tops', 920, 'Ankles in canvas.', ['#1b1e23', '#e23b2e']),
  o('feet', 'slides', 'Slides with Socks', 610, 'A choice. A bold one.', [W, '#1f49c4']),
  o('feet', 'cowboyboots', 'Cowboy Boots', 1400, 'This lake is big enough for both of us.', ['#7a4a26', '#e9d8b0']),
  o('feet', 'clogs', 'Foam Clogs', 660, 'Ugly. Comfy. Floats.', ['#3bbf57', '#f4f1e8']),
  o('feet', 'rainboots', 'Rain Boots', 700, 'Keep the water in.', ['#e23b2e', '#f4f1e8']),
  // headgear
  o('head', 'cap', 'Snapback', 0, 'Defies the wind and physics.', ['#17395c', '#f2a51e']),
  o('head', 'capback', 'Backwards Cap', 630, 'For style points.', ['#e23b2e', W]),
  o('head', 'visor', 'Sun Visor', 600, 'Hair gets to breathe.', ['#25b7d3', W]),
  o('head', 'beanie', 'Beanie', 660, 'Wool. Wet wool.', ['#d8782a', '#7b3a18']),
  o('head', 'bucket', 'Bucket Hat', 690, 'Shade for the whole head.', ['#e9dcb8', '#3f6b4f']),
  o('head', 'helmet', 'Wake Helmet', 810, 'Looks after the thinking part.', ['#1b1e23', '#e2492f']),
  o('head', 'helmetgloss', 'Candy Helmet', 1060, 'Metal-flake and proud.', ['#c0123c', '#ffd23e']),
  o('head', 'aviatorcap', 'Flying Cap', 1180, 'Ear flaps for take-off.', ['#6b3f22', '#e9d8b0']),
  o('head', 'headband', 'Sweatband', 0, 'Mostly decorative.', ['#e23b2e', W]),
  o('head', 'captain', 'Captain Hat', 0, 'Outranks the driver.', [W, '#17243c', '#e8b62c'], { earn: 'Finish all 8 goals in Coral Cay.' }),
  o('head', 'party', 'Party Cone', 990, 'Every lap is a birthday.', ['#ff4fa3', '#25b7d3', '#ffd23e'], { silly: true }),
  o('head', 'crown', 'Lake Crown', 0, 'Heavy is the head.', ['#e2ae2e', '#b3162c'], { silly: true, earn: 'Finish every goal on every map.' }),
  o('head', 'viking', 'Horned Helmet', 0, 'Not historically accurate.', ['#8d949b', '#e9dcb8'], { silly: true, earn: 'Finish all 8 goals in Glacier Fjord.' }),
  o('head', 'cowboyhat', 'Cowboy Hat', 1150, 'Hold on to it. Yee and haw.', ['#a8794a', '#4b2e1a']),
  o('head', 'durag', 'Durag', 720, 'Waves on waves.', ['#1b1e23']),
  o('head', 'fuzzybucket', 'Fuzzy Bucket Hat', 880, 'Do not let it dry near dogs.', ['#ff8fc4', '#ffffff']),
  o('head', 'chefhat', 'Chef Hat', 930, 'Serving one lake, chilled.', [W], { silly: true }),
  o('head', 'vikingbraids', 'Braided Viking', 1700, 'Horns, braids, no map.', ['#8d949b', '#d8a24a'], { silly: true }),
  o('head', 'bunnyears', 'Bunny Ears', 850, 'For better hops.', [W, '#ffb3cc'], { silly: true }),
  o('head', 'halo', 'Halo', 2200, 'Nobody is convinced.', ['#ffe27a'], { silly: true }),
  o('head', 'trafficcone', 'Traffic Cone', 1020, 'Found it. Kept it.', ['#ff6a1f', W], { silly: true }),
  o('head', 'headphones', 'Big Headphones', 1180, 'The driver talks. You nod.', ['#22252d', '#e23b2e']),
  o('head', 'mohawkhelmet', 'Mohawk Helmet', 1550, 'Safety with an attitude.', ['#1b1e23', '#3bff6a']),
  o('head', 'tophat', 'Top Hat', 1450, 'Most of it is rabbit.', [K, '#b3162c']),
  o('head', 'sombrero', 'Sombrero', 1500, 'Shade for you and a friend.', ['#e2c07a', '#d8342a', '#1f8f8a'], { silly: true }),
  o('head', 'propeller', 'Propeller Cap', 1350, 'Lift not guaranteed.', ['#e23b2e', '#ffd23e', '#1f49c4'], { silly: true }),
  // eyewear
  o('eyes', 'shades', 'Shades', 0, 'Too bright? Too cool.', [K, '#25b7d3']),
  o('eyes', 'aviators', 'Aviators', 770, 'Talk to me, driver.', ['#c9a24a', '#3f5a48']),
  o('eyes', 'goggles', 'Spray Goggles', 790, 'See the wake coming.', ['#22252d', '#ff8a1f', '#e23b2e']),
  o('eyes', 'swimgoggles', 'Racing Goggles', 620, 'Leaves a mark all day.', ['#25b7d3', '#16324a']),
  o('eyes', 'heartshades', 'Heart Shades', 0, 'Love the lake.', ['#e23b8a', '#ff9ac9'], { silly: true, earn: 'Finish all 8 goals in Redrock Run.' }),
  o('eyes', 'mask', 'Dive Mask', 730, 'For the time spent under.', [K, '#25b7d3']),
  o('eyes', 'skishades', 'Ski Shades', 980, 'One lens, no brakes.', [W, '#ff5fa8', '#37d5ff']),
  o('eyes', 'pixelshades', 'Pixel Shades', 1100, 'Deal with it, in 8 bits.', [K]),
  o('eyes', 'starshades', 'Star Shades', 870, 'Five points each. You win.', ['#ffd23e', '#e23b8a'], { silly: true }),
  o('eyes', 'laservisor', 'Laser Visor', 2400, 'Glows. Does not cut steel.', ['#22252d', '#ff2a2a']),
  o('eyes', 'eyepatch', 'Eye Patch', 690, 'Twice the squint.', [K]),
  o('eyes', 'roundshades', 'Round Shades', 740, 'Imagine all the wipeouts.', ['#c9a24a', '#2f6fb0']),
  // neck
  o('neck', 'chain', 'Gold Chain', 1350, 'Sinks if dropped.', ['#e2ae2e']),
  o('neck', 'shelllace', 'Shell Necklace', 650, 'Free, if you find the shells.', [W, '#c98a5a']),
  o('neck', 'bandana', 'Neck Bandana', 620, 'Doubles as a flag.', ['#d8342a', W]),
  o('neck', 'bowtie', 'Bow Tie', 880, 'Black tie optional. Tie not optional.', [K], { silly: true }),
  o('neck', 'thickchains', 'Stacked Chains', 2300, 'Gym membership for the neck.', ['#e2ae2e', '#cfd3d8']),
  o('neck', 'medallion', 'Medallion', 1500, 'First place in something.', ['#e2ae2e', '#b3162c']),
  o('neck', 'scarf', 'Long Scarf', 780, 'Always two metres behind you.', ['#e23b2e', '#ffd23e']),
  o('neck', 'lei', 'Flower Lei', 700, 'Aloha, and hold on.', ['#ff5fa8', '#ffd23e', W]),
  o('neck', 'neckphones', 'Headphones, Resting', 990, 'Leaking bass since morning.', ['#f4f1e8', '#25b7d3']),
  // back
  o('back', 'cape', 'Hero Cape', 1600, 'No powers included.', ['#d8342a', '#ffd23e']),
  o('back', 'angelwings', 'Angel Wings', 4500, 'Earned nowhere. Bought here.', [W, '#e8c56a']),
  o('back', 'backpack', 'Tiny Backpack', 1050, 'Lunch, but soup now.', ['#3f6b4f', '#e2a51f']),
  o('back', 'fairywings', 'Fairy Wings', 3200, 'Dust not included.', ['#8fe3ff', '#ff9ae0'], { silly: true }),
  o('back', 'jetpack', 'Broken Jetpack', 5200, 'Warranty void when wet.', ['#c9ced4', '#e2492f']),
  o('back', 'turtleshell', 'Turtle Shell', 2600, 'Slow in every shop but this one.', ['#4f7a3a', '#c9a86a'], { silly: true }),
  // silly full outfits
  o('full', 'sharksuit', 'Shark Suit', 4800, 'The food chain, rearranged.', ['#5d7485', '#eef0ee'], { silly: true, covers: ALL, pieces: [['sharkhood', 0, 1], ['sharktop', 0, 1], ['sharktail', 0, 1], ['sharkmitts', 0], ['sharkfeet', 0, 1]] }),
  o('full', 'tuxedo', 'Tuxedo', 4200, 'Shaken, stirred, soaked.', [K, W, '#b3162c'], { silly: true, covers: BODY, pieces: [['tuxjacket', 0, 1, 2], ['tuxtrousers', 0, 2], ['bowtie', 2], ['dressshoes', 0]] }),
  o('full', 'astronaut', 'Moon Suit', 0, 'One small hop for a wake.', ['#eceae4', '#e2632a', '#e8b62c'], { earn: 'Ride 320 minutes at night.', silly: true, covers: ALL, pieces: [['moonhelmet', 0, 1], ['moontop', 0, 1, 2], ['moonlegs', 0, 1], ['moongloves', '#b3b5ba', 1], ['moonboots', '#9ea1a8', 1], ['moonpack', 0, 1]] }),
  o('full', 'dinosaur', 'Inflatable Dinosaur', 9600, 'Extinct. Then this happened.', ['#5b8f3a', '#d9c98a'], { silly: true, covers: ALL, pieces: [['dinohead', 0, 1], ['dinotop', 0, 1], ['dinolegs', 0, 1], ['dinofeet', 0, 1]] }),
  o('full', 'knight', 'Knight Armour', 0, 'Rust never sleeps.', ['#a9b0b8', '#8c1d2b', '#d9ae45'], { silly: true, covers: ALL, earn: 'Finish all 8 goals in Sunken City.', pieces: [['knighthelm', 0, 1, 2], ['breastplate', 0, 1, 2], ['legplates', 0, 1, 2], ['gauntlets', 0, 2], ['sabatons', 0, 1, 2]] }),
  // only won online: put together from things that exist, in colors nobody sells
  o('full', 'winfirst', 'First Past the Buoy', 0, 'You were there. So was everybody else, a little later.', ['#15193d', '#ffdb1f', '#ff3d68'], { earn: 'Win a ride online.', rarity: 'rare', covers: BODY, pieces: [['tank', 1, 0], ['boardshorts', 0, 1, 2], ['headband', 2, 1], ['socks', 1, 2]] }),
  o('full', 'winfive', 'Final Whistle', 0, 'The referee has left the lake. This is his shirt.', ['#f4f1e8', '#ff3d68', '#15193d'], { earn: 'Win 5 rides online.', covers: BODY, pieces: [['referee', 0, 1], ['joggers', 2, 1], ['capback', 1, 0], ['runners', 1, 0]] }),
  o('full', 'winfifteen', 'Night League', 0, 'Seen from the far shore, mostly by its lights.', ['#16191e', '#8d6bff', '#37e0d5'], { earn: 'Win 15 rides online.', covers: ALL, pieces: [['retrosuit', 0, 1, 2], ['helmetgloss', 1, 2], ['skishades', 0, 1, 2], ['neoboots', 0, 2], ['ropegloves', 0, 1]] }),
  o('full', 'winforty', 'Lake Legend', 0, 'They will name a jetty after you.', ['#f4f1e8', '#d8a63a', '#16191e'], { earn: 'Win 40 rides online.', rarity: 'legendary', covers: BODY, pieces: [['varsity', 0, 1], ['leggings', 0, 1], ['tophat', 0, 1], ['aviators', 1, 2], ['chain', 1], ['whitegloves', 0, 1], ['hightops', 0, 1]] }),
  // for the last hours of a career: put together from things that exist, won by riding on
  o('full', 'headliner', 'Headliner', 0, 'The band never showed up. Nobody noticed.', ['#56109c', '#ffc21f', '#16191e'], { earn: 'Ride for 1,100 minutes.', silly: true, covers: BODY, pieces: [['tuxjacket', 0, 2, 1], ['discoflares', 2, 0, 1], ['discoshoes', 1, 0], ['starshades', 1, 0], ['thickchains', 1, 1]] }),
  o('full', 'longhaul', 'Long Haul', 0, 'All day out, and still on the same lake.', ['#2b3f63', '#c98a4a', '#e9d8b0'], { earn: 'Ride for 1,000 minutes.', covers: BODY, pieces: [['denimjacket', 0, 2], ['rippedjeans', 0, 1], ['cowboyboots', 1, 2], ['cowboyhat', 1, 0], ['aviators', 1, 0]] }),
  o('full', 'sirshark', 'Sir Bites-a-Lot', 0, 'Knighted for services to the food chain.', ['#5d7485', '#eef0ee', '#b9c2ca'], { earn: 'Ride for 1,200 minutes.', silly: true, covers: ALL, pieces: [['sharkhood', 0, 1], ['breastplate', 2, '#8c1d2b', '#d9ae45'], ['legplates', 2, '#8c1d2b', '#d9ae45'], ['sharkmitts', 0], ['sharkfeet', 0, 1]] }),
  o('full', 'stormchaser', 'Storm Chaser', 0, 'The forecast said stay home. The forecast is not your boss.', ['#a80f08', '#16191e', '#ffb01f'], { earn: 'Ride for 1,250 minutes.', covers: ALL, pieces: [['drysuit', 0, 1, 2], ['helmet', 1, 0], ['goggles', 1, 2, 0], ['neoboots', 1, 0], ['ropegloves', 1, 0]] }),
  o('full', 'southpole', 'Penguin on Leave', 0, 'Two weeks off. Has not checked a single egg.', ['#1a1d24', '#f6f4ee', '#ff9c1f'], { earn: 'Ride for 1,400 minutes.', silly: true, covers: ALL, pieces: [['penguinhood', 0, 1, 2], ['hawaiian', '#0f8f8a', '#ffd35c', '#ff5fa8'], ['floralshorts', '#ff5fa8', '#ffe08a', '#0f6f78'], ['lei', 2, '#ff5fa8', 1], ['penguinfeet', 2]] }),
  o('full', 'oldchamp', 'Undefeated-ish', 0, 'Won it once. Has not taken it off since.', ['#5a1030', '#e2ae2e', '#f4f1e8'], { earn: 'Ride for 850 minutes.', silly: true, covers: BODY, pieces: [['luchatights', 0, 1, 2], ['luchacape', 0, 1], ['medallion', 1, 0], ['foamfinger', 1, 2], ['headband', 1, 0]] }),
  o('full', 'banana', 'Banana', 3400, 'Peels out of every turn.', ['#ffd52e', '#6b4a1a'], { silly: true, covers: [...BODY, 'head'], pieces: [['bananapeel', 0, 1], ['bananalegs', 0, 1], ['bananashoes', 1]] }),
  o('full', 'lobster', 'Lobster', 5800, 'Best served fast.', ['#cf2f1f', '#ff8f5a'], { silly: true, covers: ALL, pieces: [['lobsterhood', 0, 1], ['lobstershell', 0, 1], ['lobstertail', 0, 1], ['lobsterclaws', 0, 1], ['lobsterfeet', 0, 1]] }),
  o('full', 'discosuit', 'Disco Fever', 0, 'Collars built for lift.', ['#f7f2e6', '#d6338a', '#e8b62c'], { silly: true, covers: BODY, earn: 'Finish all 8 goals in Neon Harbor.', pieces: [['discojacket', 0, 1, 2], ['discoflares', 0, 1, 2], ['discoshoes', 1, 2], ['chain', 2], ['aviators', '#c9a24a', '#8a5a1c']] }),
  o('full', 'wrestler', 'Masked Wrestler', 3800, 'The Tidal Terror enters the ring.', ['#1f49c4', '#ffd23e', '#e23b2e'], { silly: true, covers: [...BODY, 'head', 'eyes', 'feet'], pieces: [['luchamask', 0, 1], ['luchatights', 0, 1, 2], ['luchaboots', 2, 1], ['luchacape', 0, 1]] }),
  o('full', 'penguin', 'Penguin', 6200, 'Already dressed for the water.', ['#1a1d24', '#f6f4ee', '#ff9c1f'], { silly: true, covers: ALL, pieces: [['penguinhood', 0, 1, 2], ['penguintop', 0, 1, 2], ['penguinlegs', 0, 1, 2], ['penguinfeet', 2]] }),
  // found, never sold: ??? in the garage until then
  o('full', 'secret_yeti', 'Yeti Suit', 0, 'Came down for the weekend. Never left.', [], { silly: true, covers: ALL, secret: 'Something big left prints where the snow meets the water.', pieces: [['yetihood'], ['yeticoat'], ['yetilegs'], ['yetipaws'], ['yetiboots', '#7f9cb3', '#20232b'], ['yetiscarf']] }),
  o('full', 'secret_diver', 'Old Diving Suit', 0, 'Made in 1924. Still mostly dry inside.', [], { silly: true, covers: ALL, secret: 'An air hose trails off into deep, dark water.', pieces: [['diverhelmet'], ['divertop'], ['diverlegs'], ['divergloves'], ['diverboots']] }),
  o('full', 'secret_skeleton', 'Skeleton Suit', 0, 'The party outlived the last owner.', [], { silly: true, covers: ALL, secret: 'Dance until midnight, then a little longer.', pieces: [['bonetop'], ['boneleggings'], ['bonegloves'], ['bonefeet', '#0c0c0e', '#f0ecdc']] }),
  o('full', 'dinnerjacket', 'Dinner Guest', 0, 'Invited to the seafood night. Did not read the menu.', ['#f4f1e8', '#a81408', '#15161a'], { earn: 'Ride for 1,350 minutes.', silly: true, covers: ALL, pieces: [['lobsterhood', 1, '#e8602a'], ['tuxjacket', 0, 0, 1], ['tuxtrousers', 2, 1], ['bowtie', 1], ['lobsterclaws', 1, '#e8602a'], ['dressshoes', 2]] }),
  o('full', 'raider', 'Saturday Night Raider', 0, 'Burned down three dance floors.', ['#0f6b5c', '#e8b62c', '#f4f1e8'], { earn: 'Ride for 1,500 minutes.', silly: true, covers: [...BODY, 'head'], pieces: [['viking', '#8d949b', '#e9dcb8'], ['discojacket', 0, 1, 2], ['discoflares', 0, 1, 2], ['thickchains', 1, 1], ['discoshoes', 1, 0]] }),
  // one small thing in each hidden place; ropes, spray, board art and paint for the others are in cosmetics-shop.ts
  found('bandana', 'neck', 'coral', 'Shipwreck Lagoon', 'castaway', 'Castaway Bandana', 'Cut from the last flag on the island.', ['#16191e', '#f2ead6']),
  found('helmet', 'head', 'neon', 'Drydock Nine', 'foreman', 'Foreman Helmet', 'Number nine is stamped inside.', ['#f09a00', '#15193d']),
  found('scarf', 'neck', 'glacier', 'Aurora Bay', 'aurorascarf', 'Aurora Scarf', 'Green at dusk, violet by midnight.', ['#0fa868', '#5526d6']),
  found('bucket', 'head', 'sunken', 'Market Atrium', 'markethat', 'Market Hat', 'Still has the price tag, in a coin nobody takes.', ['#e2c07a', '#b3262b']),
  found('medallion', 'neck', 'sunken', 'Clocktower Gardens', 'stoppedwatch', 'Stopped Watch', 'Right twice a day.', ['#b87333', '#f4f1e8']),
  // the costumes in pieces: wear one with anything, or all of them for the whole thing
  p('sharksuit', 'head', 'sharkhood', 'Shark Hood', 1500, 'Your head is in its mouth. You did this.', ['#5d7485', '#eef0ee']),
  p('sharksuit', 'top', 'sharktop', 'Shark Top', 1300, 'Dorsal fin included. Theme music is not.', ['#5d7485', '#eef0ee']),
  p('sharksuit', 'bottom', 'sharktail', 'Shark Tail Pants', 1400, 'Steers itself.', ['#5d7485', '#eef0ee']),
  p('sharksuit', 'gloves', 'sharkmitts', 'Shark Mitts', 600, 'Hand fins. Finger fins sold nowhere.', ['#5d7485']),
  p('sharksuit', 'feet', 'sharkfeet', 'Shark Slippers', 600, 'Quiet on the approach.', ['#5d7485', '#eef0ee']),
  p('tuxedo', 'top', 'tuxjacket', 'Tuxedo Jacket', 2100, 'Goes with a flower, or with swim shorts.', [K, W, '#b3162c']),
  p('tuxedo', 'bottom', 'tuxtrousers', 'Tuxedo Trousers', 1300, 'Pressed once. Never again.', [K, '#b3162c']),
  p('tuxedo', 'feet', 'dressshoes', 'Dress Shoes', 900, 'Polished by lake water.', ['#15161a']),
  p('astronaut', 'head', 'moonhelmet', 'Moon Helmet', 0, 'Gold visor. No bugs in your teeth.', ['#eceae4', '#e2632a']),
  p('astronaut', 'top', 'moontop', 'Moon Suit Top', 0, 'Buttons that do nothing, proudly.', ['#eceae4', '#e2632a', '#e8b62c']),
  p('astronaut', 'bottom', 'moonlegs', 'Moon Suit Trousers', 0, 'Tested in a vacuum cleaner.', ['#eceae4', '#e2632a']),
  p('astronaut', 'gloves', 'moongloves', 'Moon Gloves', 0, 'Built for rocks and ropes.', ['#b3b5ba', '#e2632a']),
  p('astronaut', 'feet', 'moonboots', 'Moon Boots', 0, 'One giant squelch.', ['#9ea1a8', '#e2632a']),
  p('astronaut', 'back', 'moonpack', 'Life Support Pack', 0, 'Mostly sandwiches.', ['#eceae4', '#e2632a']),
  p('dinosaur', 'head', 'dinohead', 'Dinosaur Head', 3600, 'You look out through the neck.', ['#5b8f3a', '#d9c98a']),
  p('dinosaur', 'top', 'dinotop', 'Dinosaur Belly', 3000, 'Inflated with lake air.', ['#5b8f3a', '#d9c98a']),
  p('dinosaur', 'bottom', 'dinolegs', 'Dinosaur Tail', 3300, 'Sixty kilos of swagger.', ['#5b8f3a', '#d9c98a']),
  p('dinosaur', 'feet', 'dinofeet', 'Dinosaur Feet', 1500, 'Three toes. Zero grip.', ['#5b8f3a', '#d9c98a']),
  p('knight', 'head', 'knighthelm', 'Knight Helmet', 0, 'Plume dries in an hour.', ['#a9b0b8', '#8c1d2b', '#d9ae45']),
  p('knight', 'top', 'breastplate', 'Breastplate', 0, 'Stops arrows, not water.', ['#a9b0b8', '#8c1d2b', '#d9ae45']),
  p('knight', 'bottom', 'legplates', 'Leg Plates', 0, 'Clanks on every landing.', ['#a9b0b8', '#8c1d2b', '#d9ae45']),
  p('knight', 'gloves', 'gauntlets', 'Gauntlets', 0, 'Throw one down.', ['#a9b0b8', '#d9ae45']),
  p('knight', 'feet', 'sabatons', 'Steel Shoes', 0, 'Not a flotation device.', ['#a9b0b8', '#8c1d2b', '#d9ae45']),
  p('banana', 'top', 'bananapeel', 'Banana Peel', 3000, 'One size fits all fruit.', ['#ffd52e', '#6b4a1a'], { covers: ['head', 'vest', 'neck', 'back'] }),
  p('banana', 'bottom', 'bananalegs', 'Banana Tights', 800, 'A little bruised.', ['#ffd52e', '#6b4a1a']),
  p('banana', 'feet', 'bananashoes', 'Stem Shoes', 500, 'Brown, but still good.', ['#6b4a1a']),
  p('lobster', 'head', 'lobsterhood', 'Lobster Hood', 1700, 'Feelers feel everything.', ['#cf2f1f', '#ff8f5a']),
  p('lobster', 'top', 'lobstershell', 'Lobster Shell', 1300, 'Market price.', ['#cf2f1f', '#ff8f5a']),
  p('lobster', 'bottom', 'lobstertail', 'Lobster Tail', 1600, 'Butter not included.', ['#cf2f1f', '#ff8f5a']),
  p('lobster', 'gloves', 'lobsterclaws', 'Lobster Claws', 2000, 'Firm handshake.', ['#cf2f1f', '#ff8f5a']),
  p('lobster', 'feet', 'lobsterfeet', 'Lobster Feet', 700, 'Eight fewer than usual.', ['#cf2f1f', '#ff8f5a']),
  p('discosuit', 'top', 'discojacket', 'Disco Jacket', 0, 'Open to the navel. By law.', ['#f7f2e6', '#d6338a', '#e8b62c']),
  p('discosuit', 'bottom', 'discoflares', 'Disco Flares', 0, 'Each leg has its own spray.', ['#f7f2e6', '#d6338a', '#e8b62c']),
  p('discosuit', 'feet', 'discoshoes', 'Platform Shoes', 0, 'Taller, wobblier, better.', ['#d6338a', '#e8b62c']),
  p('wrestler', 'head', 'luchamask', 'Wrestling Mask', 1300, 'Nobody must know. Everybody knows.', ['#1f49c4', '#ffd23e']),
  p('wrestler', 'bottom', 'luchatights', 'Champion Tights', 1200, 'The belt was a gift. From you.', ['#1f49c4', '#ffd23e', '#e23b2e']),
  p('wrestler', 'feet', 'luchaboots', 'Ring Boots', 900, 'Laced for drama.', ['#e23b2e', '#ffd23e']),
  p('wrestler', 'back', 'luchacape', 'Champion Cape', 1500, 'Enter every wake like a legend.', ['#1f49c4', '#ffd23e']),
  p('penguin', 'head', 'penguinhood', 'Penguin Hood', 1900, 'Beak forward, dignity behind.', ['#1a1d24', '#f6f4ee', '#ff9c1f']),
  p('penguin', 'top', 'penguintop', 'Penguin Top', 2100, 'Flightless. Until the ramp.', ['#1a1d24', '#f6f4ee', '#ff9c1f']),
  p('penguin', 'bottom', 'penguinlegs', 'Penguin Pants', 1500, 'Waddle comes free.', ['#1a1d24', '#f6f4ee', '#ff9c1f']),
  p('penguin', 'feet', 'penguinfeet', 'Penguin Feet', 1100, 'Six toes, all orange.', ['#ff9c1f']),
  p('secret_yeti', 'head', 'yetihood', 'Yeti Hood', 0, 'Horns are real. Do not ask.', []),
  p('secret_yeti', 'top', 'yeticoat', 'Yeti Fur Coat', 0, 'Drips for a week.', []),
  p('secret_yeti', 'bottom', 'yetilegs', 'Yeti Fur Legs', 0, 'Shaved never.', []),
  p('secret_yeti', 'gloves', 'yetipaws', 'Yeti Paws', 0, 'High fives hurt.', []),
  p('secret_yeti', 'feet', 'yetiboots', 'Yeti Boots', 0, 'These left the prints.', ['#7f9cb3', '#20232b']),
  p('secret_yeti', 'neck', 'yetiscarf', 'Yeti Scarf', 0, 'Knitted by its grandmother.', []),
  p('secret_diver', 'head', 'diverhelmet', 'Diving Helmet', 0, 'Window opens for snacks.', [], { covers: ['neck'] }),
  p('secret_diver', 'top', 'divertop', 'Canvas Diving Top', 0, 'Lead in the chest pocket.', []),
  p('secret_diver', 'bottom', 'diverlegs', 'Canvas Diving Trousers', 0, 'Belt goes down first.', []),
  p('secret_diver', 'gloves', 'divergloves', 'Diving Gloves', 0, 'Smell of 1924.', []),
  p('secret_diver', 'feet', 'diverboots', 'Brass-Toe Boots', 0, 'Nine kilos each. Allegedly.', []),
  p('secret_skeleton', 'top', 'bonetop', 'Bone Top', 0, 'Count your ribs.', []),
  p('secret_skeleton', 'bottom', 'boneleggings', 'Bone Leggings', 0, 'Good for a rattle.', []),
  p('secret_skeleton', 'gloves', 'bonegloves', 'Bone Gloves', 0, 'All twenty-seven of them.', []),
  p('secret_skeleton', 'feet', 'bonefeet', 'Bone Feet', 0, 'Ticklish to the core.', ['#0c0c0e', '#f0ecdc']),
];
for (const x of OUTFITS) { const f = x.of && OUTFITS.find((q) => q.id === x.of); if (f) { if (f.earn) x.earn = f.earn; if (f.secret) x.secret = f.secret; } } // a piece of a prize is a prize too
/** Yours from the first minute. */
export const isBasic = (x: Outfit) => x.price === 0 && !x.secret && !x.earn;
export const outfit = (id: string): Outfit | undefined => OUTFITS.find((x) => x.id === id);
export const wear = (id: string): Worn => ({ id, c: [...(outfit(id)?.colors ?? [])] });
export const inSlot = (s: SlotId) => OUTFITS.filter((x) => x.slot === s);
/** Everything that comes with an item: the pieces of a costume, or nothing. */
export const comesWith = (id: string): string[] => (outfit(id)?.pieces ?? []).map((x) => x[0]);
/** What the builder really draws: costumes taken apart into their pieces, and nothing that is hidden under something else. */
export function visibleOutfit(l: RiderLook): Partial<Record<SlotId, Worn>> {
  const r = { ...l.outfit }, hide = (id: string) => { for (const k of outfit(id)?.covers ?? []) delete r[k]; }, full = r.full, f = full && outfit(full.id);
  if (full && f?.pieces) { hide(f.id); delete r.full; for (const [id, ...c] of f.pieces) { const q = outfit(id)!; r[q.slot] ??= { id, c: c.map((x) => (typeof x === 'number' ? full.c[x] ?? f.colors[x] : x)) }; } }
  for (const [k, w] of Object.entries(r)) if (r[k as SlotId]) hide(w.id);
  for (const w of Object.values(r)) if (w) { const like = outfit(w.id)?.like; if (like) r[outfit(like)!.slot] = { id: like, c: w.c }; }
  if (r.suit) { delete r.top; delete r.bottom; }
  if (!r.full && !r.suit && !r.bottom) r.bottom = wear('boardshorts');
  if (!r.full && !r.suit && !r.top && l.body.gender < 0.5) r.top = wear('bikinitop');
  return r;
}
export function randomOutfit(r: Rng, owned?: (id: string) => boolean): RiderLook['outfit'] {
  const get = (s: SlotId, chance: number): Worn | undefined => { if (r() > chance) return undefined; const a = inSlot(s).filter((x) => (owned ? owned(x.id) : !x.secret)); if (!a.length) return undefined; const x = a[Math.floor(r() * a.length) % a.length]; return wear(x.id); };
  const wild = r() < 0.05, out: RiderLook['outfit'] = {}, put = (s: SlotId, c: number) => { const w = get(s, c); if (w) out[s] = w; };
  put('full', wild ? 1 : 0); if (!out.full) { put('suit', 0.45); if (!out.suit) { put('top', 0.8); put('bottom', 1); } put('vest', out.suit ? 0.25 : 0.1); }
  put('gloves', 0.2); put('feet', 0.2); put('head', wild ? 1 : 0.16); put('eyes', 0.14); put('neck', 0.08); put('back', 0.05);
  return out;
}
/** Clothes that hold the arms away from the body. */
export const isWide = (l: RiderLook) => { const v = visibleOutfit(l); return !!v.full || /^(sharktop|moontop|dinotop|penguintop|breastplate|bananapeel|yeticoat|divertop)$/.test(v.top?.id ?? ''); };
