// Everything in the shop that only changes looks. Colours here; clothes come from src/data/outfits.ts.
import { OUTFITS } from './outfits.ts';
import type { SlotId } from './look.ts';
export type Slot = 'rope' | 'spray' | 'graphic' | 'outfit';
export interface ShopItem { id: string; name: string; slot: Slot; price: number; blurb: string; color?: number; color2?: number; silly?: boolean; index?: number; /** clothes only: where it is worn */ wear?: SlotId }

const rope = (id: string, name: string, price: number, color: number, color2: number, blurb: string): ShopItem => ({ id: 'rope-' + id, name, slot: 'rope', price, color, color2, blurb });
const spray = (id: string, name: string, price: number, color: number, blurb: string, color2 = color): ShopItem => ({ id: 'spray-' + id, name, slot: 'spray', price, color, color2, blurb });
export const ROPES: ShopItem[] = [
  rope('yellow', 'Marina Yellow', 0, 0xffe14a, 0x222222, 'Came with the boat.'),
  rope('red', 'Lifeguard Red', 300, 0xe8323c, 0xffffff, 'Easy to spot. Easy to grab.'),
  rope('blue', 'Pool Lane Blue', 300, 0x1f8fe0, 0xffffff, 'Borrowed from a swimming club.'),
  rope('lime', 'Sour Lime', 450, 0x9be22d, 0x1a3a1a, 'Slightly radioactive.'),
  rope('pink', 'Bubblegum', 450, 0xff5fa8, 0xffffff, 'Does not taste of bubblegum.'),
  rope('stripe', 'Barber Shop', 700, 0xffffff, 0xd3202c, 'Hypnotic at full speed.'),
  rope('gold', 'Show-Off Gold', 3000, 0xd8a63a, 0x5a3d0a, 'Heavier than it looks. Or is it?'),
  rope('lights', 'Party Lights', 3800, 0xffb347, 0x37d5ff, 'Powered by pure optimism.'),
];
export const SPRAYS: ShopItem[] = [
  spray('white', 'Plain Water', 0, 0xffffff, 'Wet. Classic.'),
  spray('aqua', 'Pool Party', 350, 0x7fe9ff, 'Smells faintly of chlorine.'),
  spray('peach', 'Peach Fizz', 500, 0xffb38a, 'Best at sunset.'),
  spray('mint', 'Mint Rinse', 500, 0x9dffcf, 'Dentists approve.'),
  spray('violet', 'Grape Soda', 900, 0xb58bff, 'Stains nothing. Probably.'),
  spray('ember', 'Campfire', 1600, 0xff7a33, 'Not actually hot.'),
  spray('cash', 'Liquid Assets', 3500, 0xffd75a, 'Money well spent, literally.'),
  spray('rainbow', 'Full Rainbow', 4000, 0xff5fa8, 'Every colour at once.', 0x37d5ff),
];
const G = (i: number, id: string, name: string, price: number, blurb: string): ShopItem => ({ id: 'graphic-' + id, name, slot: 'graphic', price, blurb, index: i });
export const GRAPHICS: ShopItem[] = [
  G(0, 'stock', 'Factory Fresh', 0, 'How it left the shed.'), G(1, 'one', 'Shop Copy', 400, 'Everyone starts somewhere.'), G(2, 'two', 'Two Tone', 600, 'Twice the tones.'),
  G(3, 'three', 'Loud Shirt', 800, 'Worn by uncles everywhere.'), G(4, 'four', 'Night Bus', 1000, 'Last stop: the water.'), G(5, 'five', 'Static', 1200, 'Is this thing on?'),
  G(6, 'six', 'Bad Weather', 1700, 'Forecast: you.'), G(7, 'seven', 'Deep End', 2300, 'No lifeguard on duty.'), G(8, 'eight', 'Hot Sauce', 3000, 'Rinse eyes with water.'), G(9, 'nine', 'Signature Series', 3600, 'Signed by nobody famous.'),
];
/** Clothes come straight from the wardrobe the character creator uses, so both always agree on names and prices. */
export const CLOTHES: ShopItem[] = OUTFITS.filter((o) => !o.secret).map((o) => ({ id: o.id, name: o.name, slot: 'outfit', price: o.price, blurb: o.blurb, silly: o.silly, wear: o.slot }));
export const SHOP: readonly ShopItem[] = [...ROPES, ...SPRAYS, ...GRAPHICS, ...CLOTHES];
const byId = new Map(SHOP.map((i) => [i.id, i]));
export const shopItem = (id: string) => byId.get(id);
/** Owned from the first minute. */
export const FREE_ITEMS = SHOP.filter((i) => i.price === 0).map((i) => i.id);
