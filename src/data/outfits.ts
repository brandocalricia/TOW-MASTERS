// Everything a rider can wear. Prices in Tow Bucks. The rider builder reads `kind`; the shop reads the rest.
import type { Rng } from '../core/rng.ts';
import type { RiderLook, SlotId, Worn } from './look.ts';

export interface Outfit {
  id: string; name: string; blurb: string; slot: SlotId; price: number;
  /** Default colours, in the order the player can change them (1 to 3). Empty = fixed look. */
  colors: string[]; silly?: boolean;
  /** Never for sale. The text is the hint on the Secrets page. */
  secret?: string;
  /** These slots are hidden while this item is worn. */
  covers?: SlotId[];
}
const o = (slot: SlotId, id: string, name: string, price: number, blurb: string, colors: string[], x: Partial<Outfit> = {}): Outfit => ({ id, name, blurb, slot, price, colors, ...x });
const BODY: SlotId[] = ['suit', 'top', 'bottom', 'vest', 'neck'], ALL: SlotId[] = [...BODY, 'gloves', 'feet', 'head', 'eyes'];
const K = '#16191e', W = '#f4f1e8';

export const OUTFITS: Outfit[] = [
  // bottoms
  o('bottom', 'boardshorts', 'Classic Boardshorts', 0, 'Dry in ten minutes. Allegedly.', ['#17395c', '#f2a51e', W]),
  o('bottom', 'shortshorts', 'Short Shorts', 120, 'More leg, more speed.', ['#e23b2e', W, W]),
  o('bottom', 'kneeshorts', 'Long Shorts', 180, 'For cold knees.', ['#2b3a2f', '#c22a24']),
  o('bottom', 'floralshorts', 'Floral Shorts', 260, 'Loud, in a good way.', ['#0f6f78', '#ff8f6b', '#ffe08a']),
  o('bottom', 'checkshorts', 'Checkerboard Shorts', 320, 'Your move.', [K, W, '#e23b2e']),
  o('bottom', 'leggings', 'Swim Leggings', 240, 'Smooth in, smooth out.', ['#1b1c26', '#25b7d3']),
  o('bottom', 'bikinibottom', 'Swim Bottoms', 0, 'Simple and quick.', ['#12304a', '#6fd0e6']),
  o('bottom', 'flameshorts', 'Flame Shorts', 480, 'Proven two miles an hour faster.', [K, '#ff6a1f', '#ffd23e']),
  // tops
  o('top', 'tank', 'Tank Top', 60, 'Sun out, arms out.', [W, '#25b7d3']),
  o('top', 'rashshort', 'Rash Guard', 150, 'Water off a duck. You are the duck.', ['#1c4f8f', K, W]),
  o('top', 'rashlong', 'Long Rash Guard', 210, 'Sunscreen you only put on once.', ['#e2492f', K, W]),
  o('top', 'bikinitop', 'Swim Top', 60, 'Stays put in a double flip.', ['#ffb01f', '#e23b2e']),
  o('top', 'croptop', 'Sport Crop', 140, 'Built for big air.', ['#22252d', '#ff4fa3']),
  o('top', 'hawaiian', 'Holiday Shirt', 380, 'Permanently on vacation.', ['#e0503a', '#ffd35c', '#1f8f8a']),
  o('top', 'stripetee', 'Sailor Tee', 190, 'Ahoy, but casual.', [W, '#17395c']),
  o('top', 'impactvest', 'Impact Vest', 300, 'Slim, light, saves ribs.', ['#e2492f', K, W]),
  o('top', 'lifevest', 'Buckle Life Vest', 0, 'Your mother approves.', ['#d8342a', K, W]),
  // wetsuits
  o('suit', 'springsuit', 'Spring Suit', 420, 'Short legs, short arms, long days.', ['#0e7f86', '#141a20', '#ff7a4d']),
  o('suit', 'shortjohn', 'Short John', 380, 'No sleeves, no worries.', [K, '#e8b62c', '#e8b62c']),
  o('suit', 'longjohn', 'Long John', 520, 'Warm legs, free arms.', ['#234a36', '#e9e2cf', '#e9a23a']),
  o('suit', 'fullsuit', 'Full Wetsuit', 760, 'Four millimetres of confidence.', ['#22252d', '#ff4fa3', W]),
  o('suit', 'retrosuit', 'Retro Ski Suit', 900, 'Rainbow stripes from a better decade.', ['#1c4f8f', W, '#d8342a']),
  o('suit', 'drysuit', 'Dry Suit', 1200, 'Winter is a state of mind.', ['#e2a51f', K, '#8b9299']),
  o('suit', 'camosuit', 'Reef Camo Suit', 1100, 'The fish will never know.', ['#21545a', '#3f8a7a', '#122a33']),
  o('suit', 'carbonsuit', 'Pro Carbon Suit', 2400, 'Panels where panels matter.', ['#1b1e23', '#c8f03c', '#4b525c']),
  // vests over other tops
  o('vest', 'vestslim', 'Slim Vest', 340, 'Goes over anything.', ['#25b7d3', K, W]),
  o('vest', 'vestneon', 'Neon Vest', 420, 'Visible from space.', ['#d7ff2e', '#ff4fa3', K]),
  o('vest', 'vestretro', 'Ski School Vest', 360, 'Foam, four straps, zero regrets.', ['#ffb01f', '#d8342a', W]),
  // gloves
  o('gloves', 'ropegloves', 'Rope Gloves', 110, 'Blisters are optional.', [K, '#e8b62c']),
  o('gloves', 'fingerless', 'Fingerless Gloves', 150, 'Half the glove, twice the cool.', ['#5a3b24', '#d9b98a']),
  o('gloves', 'whitegloves', 'Butler Gloves', 700, 'One does not simply grip.', [W, '#c9c4b6'], { silly: true }),
  // footwear
  o('feet', 'bindingboots', 'Wake Boots', 260, 'Laced to the shin.', [K, '#e2492f']),
  o('feet', 'neoboots', 'Neoprene Boots', 120, 'Warm toes win.', ['#22252d', '#25b7d3']),
  o('feet', 'skateshoes', 'Wet Skate Shoes', 220, 'They squelch. It is fine.', ['#b5322a', W]),
  o('feet', 'socks', 'Sock Look', 90, 'Pulled up. Proudly.', [W, '#e23b2e']),
  // headgear
  o('head', 'cap', 'Snapback', 90, 'Defies the wind and physics.', ['#17395c', '#f2a51e']),
  o('head', 'capback', 'Backwards Cap', 110, 'For style points.', ['#e23b2e', W]),
  o('head', 'visor', 'Sun Visor', 80, 'Hair gets to breathe.', ['#25b7d3', W]),
  o('head', 'beanie', 'Beanie', 130, 'Wool. Wet wool.', ['#d8782a', '#7b3a18']),
  o('head', 'bucket', 'Bucket Hat', 160, 'Shade for the whole head.', ['#e9dcb8', '#3f6b4f']),
  o('head', 'helmet', 'Wake Helmet', 280, 'Looks after the thinking part.', ['#1b1e23', '#e2492f']),
  o('head', 'helmetgloss', 'Candy Helmet', 520, 'Metal-flake and proud.', ['#c0123c', '#ffd23e']),
  o('head', 'aviatorcap', 'Flying Cap', 640, 'Ear flaps for take-off.', ['#6b3f22', '#e9d8b0']),
  o('head', 'headband', 'Sweatband', 70, 'Mostly decorative.', ['#e23b2e', W]),
  o('head', 'captain', 'Captain Hat', 900, 'Outranks the driver.', [W, '#17243c', '#e8b62c']),
  o('head', 'party', 'Party Cone', 450, 'Every lap is a birthday.', ['#ff4fa3', '#25b7d3', '#ffd23e'], { silly: true }),
  o('head', 'crown', 'Lake Crown', 5200, 'Heavy is the head.', ['#e2ae2e', '#b3162c'], { silly: true }),
  o('head', 'viking', 'Horned Helmet', 1800, 'Not historically accurate.', ['#8d949b', '#e9dcb8'], { silly: true }),
  // eyewear
  o('eyes', 'shades', 'Shades', 100, 'Too bright? Too cool.', [K, '#25b7d3']),
  o('eyes', 'aviators', 'Aviators', 240, 'Talk to me, driver.', ['#c9a24a', '#3f5a48']),
  o('eyes', 'goggles', 'Spray Goggles', 260, 'See the wake coming.', ['#22252d', '#ff8a1f', '#e23b2e']),
  o('eyes', 'swimgoggles', 'Racing Goggles', 90, 'Leaves a mark all day.', ['#25b7d3', '#16324a']),
  o('eyes', 'heartshades', 'Heart Shades', 420, 'Love the lake.', ['#e23b8a', '#ff9ac9'], { silly: true }),
  o('eyes', 'mask', 'Dive Mask', 200, 'For the time spent under.', [K, '#25b7d3']),
  // neck
  o('neck', 'chain', 'Gold Chain', 800, 'Sinks if dropped.', ['#e2ae2e']),
  o('neck', 'shelllace', 'Shell Necklace', 120, 'Free, if you find the shells.', [W, '#c98a5a']),
  o('neck', 'bandana', 'Neck Bandana', 90, 'Doubles as a flag.', ['#d8342a', W]),
  o('neck', 'bowtie', 'Bow Tie', 350, 'Black tie optional. Tie not optional.', [K], { silly: true }),
  // silly full outfits
  o('full', 'sharksuit', 'Shark Suit', 6000, 'The food chain, rearranged.', ['#5d7485', '#eef0ee'], { silly: true, covers: ALL }),
  o('full', 'tuxedo', 'Tuxedo', 5200, 'Shaken, stirred, soaked.', [K, W, '#b3162c'], { silly: true, covers: BODY }),
  o('full', 'astronaut', 'Moon Suit', 9500, 'One small hop for a wake.', ['#eceae4', '#e2632a', '#e8b62c'], { silly: true, covers: ALL }),
  o('full', 'dinosaur', 'Inflatable Dinosaur', 12000, 'Extinct. Then this happened.', ['#5b8f3a', '#d9c98a'], { silly: true, covers: ALL }),
  o('full', 'knight', 'Knight Armour', 11000, 'Rust never sleeps.', ['#a9b0b8', '#8c1d2b', '#d9ae45'], { silly: true, covers: ALL }),
  o('full', 'banana', 'Banana', 4200, 'Peels out of every turn.', ['#ffd52e', '#6b4a1a'], { silly: true, covers: BODY }),
  o('full', 'lobster', 'Lobster', 7200, 'Best served fast.', ['#cf2f1f', '#ff8f5a'], { silly: true, covers: ALL }),
  o('full', 'discosuit', 'Disco Fever', 6800, 'Collars built for lift.', ['#f7f2e6', '#d6338a', '#e8b62c'], { silly: true, covers: BODY }),
  o('full', 'wrestler', 'Masked Wrestler', 4800, 'The Tidal Terror enters the ring.', ['#1f49c4', '#ffd23e', '#e23b2e'], { silly: true, covers: [...BODY, 'head', 'eyes', 'feet'] }),
  o('full', 'penguin', 'Penguin', 7800, 'Already dressed for the water.', ['#1a1d24', '#f6f4ee', '#ff9c1f'], { silly: true, covers: ALL }),
  // found, never sold: ??? in the garage until then
  o('full', 'secret_yeti', 'Yeti Suit', 0, 'Came down for the weekend. Never left.', [], { silly: true, covers: ALL, secret: 'Something big left prints where the snow meets the water.' }),
  o('full', 'secret_diver', 'Old Diving Suit', 0, 'Made in 1924. Still mostly dry inside.', [], { silly: true, covers: ALL, secret: 'An air hose trails off into deep, dark water.' }),
  o('full', 'secret_skeleton', 'Skeleton Suit', 0, 'The party outlived the last owner.', [], { silly: true, covers: ALL, secret: 'Dance until midnight, then a little longer.' }),
];
/** Whole characters found through secrets, never bought. They replace the rider's look. */
export interface SecretRider { id: string; name: string; blurb: string; hint: string }
export const SECRET_RIDERS: SecretRider[] = [
  { id: 'yeti', name: 'Yorick the Yeti', blurb: 'Came down for the weekend. Never left.', hint: 'Something big left prints where the snow meets the water.' },
  { id: 'diver', name: 'Brass Bertram, 1924', blurb: 'Still waiting for someone to pull him up.', hint: 'An air hose trails off into deep, dark water.' },
  { id: 'skeleton', name: 'Disco Skeleton', blurb: 'The party outlived him.', hint: 'Dance until midnight, then a little longer.' },
];
export const outfit = (id: string): Outfit | undefined => OUTFITS.find((x) => x.id === id);
export const wear = (id: string): Worn => ({ id, c: [...(outfit(id)?.colors ?? [])] });
export const inSlot = (s: SlotId) => OUTFITS.filter((x) => x.slot === s);
/** What the builder really draws, after full outfits and suits hide what is under them. */
export function visibleOutfit(l: RiderLook): Partial<Record<SlotId, Worn>> {
  const r = { ...l.outfit }, f = r.full && outfit(r.full.id);
  if (f) for (const k of f.covers ?? []) delete r[k];
  if (r.suit) { delete r.top; delete r.bottom; }
  if (!r.full && !r.suit && !r.bottom) r.bottom = wear('boardshorts');
  if (!r.full && !r.suit && !r.top && l.body.gender < 0.5) r.top = wear('bikinitop');
  return r;
}
export function randomOutfit(r: Rng, owned?: (id: string) => boolean): RiderLook['outfit'] {
  const get = (s: SlotId, chance: number): Worn | undefined => { if (r() > chance) return undefined; const a = inSlot(s).filter((x) => (owned ? owned(x.id) : !x.secret)); if (!a.length) return undefined; const x = a[Math.floor(r() * a.length) % a.length]; return wear(x.id); };
  const wild = r() < 0.05, out: RiderLook['outfit'] = {}, put = (s: SlotId, c: number) => { const w = get(s, c); if (w) out[s] = w; };
  put('full', wild ? 1 : 0); if (!out.full) { put('suit', 0.45); if (!out.suit) { put('top', 0.8); put('bottom', 1); } put('vest', out.suit ? 0.25 : 0.1); }
  put('gloves', 0.2); put('feet', 0.2); put('head', wild ? 1 : 0.16); put('eyes', 0.14); put('neck', 0.08);
  return out;
}
