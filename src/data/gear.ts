import type { BoatStats, RideStats } from './stats.ts';
import type { RideClass } from '../sim/rider.ts';

export type RideId = 'woodskis' | 'slalom' | 'trickskis' | 'kneeboard' | 'beginnerboard' | 'wakeskate' | 'proboard' | 'barefoot' | 'hydrofoil' | 'racefoil' | 'jetfoil' | 'hoverboard' | 'couch' | 'shark' | 'piano' | 'bathtub' | 'trolley' | 'saucer';
export type BoatId = 'skiff' | 'bowrider' | 'eighties' | 'wakeboat' | 'offshore' | 'hydroplane' | 'duckboat';
/** side = sideways on a board, front = facing forward, one foot behind the other or side by side, kneel, sit, lie */
export type Stance = 'side' | 'front' | 'slalom' | 'kneel' | 'sit' | 'stand';
export interface RideDef { id: RideId; name: string; blurb: string; tier: number; price: number; cls: RideClass; stats: RideStats; bonus: number; stance: Stance; secret?: string;
  /** metres, ride space: forward = -z, top of deck = y. Feet (or knees/seat) sit here. */
  feet: { l: [number, number, number]; r: [number, number, number] }; }
export interface BoatDef { id: BoatId; name: string; blurb: string; tier: number; price: number; base: BoatStats; perLevel: number; upCost: number; secret?: string; len: number; beam: number }

const S = (edge: number, pop: number, spin: number, stability: number, glide: number): RideStats => ({ edge, pop, spin, stability, glide });
const side = (w: number, y: number): RideDef['feet'] => ({ l: [0, y, -w], r: [0, y, w] });
const two = (w: number, y: number, z = 0): RideDef['feet'] => ({ l: [-w, y, z], r: [w, y, z] });
/** What a player calls it: "hold your skis". */
export const RIDE_WORD: Record<RideId, string> = { woodskis: 'skis', slalom: 'ski', trickskis: 'skis', kneeboard: 'board', beginnerboard: 'board', wakeskate: 'board', proboard: 'board', barefoot: 'feet', hydrofoil: 'foil', racefoil: 'foil', jetfoil: 'foil', hoverboard: 'board', couch: 'couch', shark: 'shark', piano: 'piano', bathtub: 'tub', trolley: 'trolley', saucer: 'saucer' };
export const RIDES: RideDef[] = [
  { id: 'woodskis', name: 'Splintery Wooden Skis', blurb: 'Grandpa swears they still float.', tier: 1, price: 0, cls: 'ski', stats: S(3, 2, 2, 5, 2), bonus: 1, stance: 'front', feet: two(0.15, 0.053, 0.0) },
  { id: 'slalom', name: 'Slalom Ski', blurb: 'One ski. Twice the attitude.', tier: 1, price: 350, cls: 'ski', stats: S(6, 2, 2, 4, 3), bonus: 1.05, stance: 'slalom', feet: { l: [0, 0.045, -0.145], r: [0, 0.035, 0.2] } },
  { id: 'trickskis', name: 'Trick Skis', blurb: 'Short, finless and slippery.', tier: 1, price: 2300, cls: 'ski', stats: S(3, 3, 6, 4, 2), bonus: 1.08, stance: 'front', feet: two(0.14, 0.04) },
  { id: 'kneeboard', name: 'Kneeboard', blurb: 'Low, stable, surprisingly rowdy.', tier: 2, price: 5800, cls: 'knee', stats: S(4, 3, 5, 9, 2), bonus: 1.05, stance: 'kneel', feet: two(0.12, 0.066, 0.01) },
  { id: 'beginnerboard', name: 'Beginner Wakeboard', blurb: 'Your first real board.', tier: 2, price: 7500, cls: 'board', stats: S(5, 5, 4, 6, 4), bonus: 1.1, stance: 'side', feet: side(0.28, 0.042) },
  { id: 'wakeskate', name: 'Wakeskate', blurb: 'No bindings. Pure trust.', tier: 2, price: 9500, cls: 'skate', stats: S(6, 5, 7, 3, 4), bonus: 1.22, stance: 'side', feet: side(0.27, 0.017) },
  { id: 'proboard', name: 'Pro Carbon Wakeboard', blurb: 'Stiff, light, extremely serious.', tier: 3, price: 14000, cls: 'board', stats: S(7, 8, 7, 6, 5), bonus: 1.35, stance: 'side', feet: side(0.29, 0.037) },
  { id: 'barefoot', name: 'Barefoot', blurb: 'No gear. No mercy. Huge points.', tier: 3, price: 11000, cls: 'foot', stats: S(4, 3, 5, 1, 2), bonus: 1.75, stance: 'front', feet: two(0.13, 0) },
  { id: 'hydrofoil', name: 'Hydrofoil', blurb: 'Quiet. Smooth. Slightly smug.', tier: 3, price: 18500, cls: 'foil', stats: S(5, 6, 5, 6, 8), bonus: 1.15, stance: 'side', feet: side(0.26, 0.064) },
  { id: 'racefoil', name: 'Carbon Race Foil', blurb: 'Cuts like a scalpel.', tier: 4, price: 27000, cls: 'foil', stats: S(10, 6, 6, 4, 8), bonus: 1.25, stance: 'side', feet: side(0.26, 0.068) },
  { id: 'jetfoil', name: 'Jet Foil', blurb: 'It has a jet. On a foil.', tier: 4, price: 32000, cls: 'foil', stats: S(7, 9, 7, 6, 9), bonus: 1.22, stance: 'side', feet: side(0.27, 0.1) },
  { id: 'hoverboard', name: 'Hoverboard', blurb: 'Yes, it works on water.', tier: 5, price: 37000, cls: 'hover', stats: S(8, 9, 10, 7, 9), bonus: 1.05, stance: 'side', feet: side(0.25, 0.09) },
  { id: 'couch', name: 'Living-Room Couch', blurb: 'Remote included. Lost in cushions.', tier: 5, price: 35500, cls: 'heavy', stats: S(4, 10, 4, 10, 6), bonus: 3.2, stance: 'sit', feet: two(0.16, 0.43, 0.02) },
  { id: 'shark', name: 'Mechanical Shark', blurb: 'Eats buoys. Asks no questions.', tier: 5, price: 40000, cls: 'shark', stats: S(8, 9, 7, 8, 7), bonus: 1.3, stance: 'sit', feet: two(0.3, 0.72, 0.03) },
  { id: 'piano', name: 'Grand Piano', blurb: 'Every trick is a tune.', tier: 5, price: 43500, cls: 'heavy', stats: S(5, 10, 8, 8, 10), bonus: 3.2, stance: 'stand', feet: two(0.18, 0.988, 0.2) },
  { id: 'bathtub', name: 'Royal Bathtub', blurb: 'Hot water. Cold blood.', tier: 5, price: 0, secret: 'Find 12 of the 14 hidden areas.', cls: 'heavy', stats: S(6, 10, 9, 9, 8), bonus: 3.6, stance: 'sit', feet: two(0.16, 0.3, 0.1) },
  { id: 'trolley', name: 'Runaway Trolley', blurb: 'One wheel always wobbles.', tier: 4, price: 0, secret: 'Save 330 wobbles.', cls: 'skate', stats: S(7, 8, 9, 2, 7), bonus: 1.5, stance: 'stand', feet: two(0.12, 0.436, -0.03) },
  { id: 'saucer', name: 'Borrowed Saucer', blurb: 'They will want this back.', tier: 5, price: 0, secret: 'Something in the night sky.', cls: 'hover', stats: S(9, 10, 10, 8, 10), bonus: 0.95, stance: 'stand', feet: two(0.18, 0.4, 0) },
];
export const BOATS: BoatDef[] = [
  { id: 'skiff', name: 'Rusty Skiff', blurb: 'Leaks a bit. Smells a lot.', tier: 1, price: 0, base: { engine: 1, ballast: 1, tower: 1, hull: 1 }, perLevel: 0.6, upCost: 150, len: 4.8, beam: 1.9 },
  { id: 'bowrider', name: 'Sundowner 19', blurb: 'Cup holders for the whole family.', tier: 2, price: 9000, base: { engine: 3, ballast: 2, tower: 2, hull: 3 }, perLevel: 0.6, upCost: 300, len: 5.9, beam: 2.3 },
  { id: 'eighties', name: 'Vantano Turbo 86', blurb: 'Stripes make it faster.', tier: 3, price: 16000, base: { engine: 5, ballast: 3, tower: 3, hull: 4 }, perLevel: 0.65, upCost: 800, len: 6.2, beam: 2.3 },
  { id: 'wakeboat', name: 'Ridgeline W24', blurb: 'Built to make waves. Literally.', tier: 4, price: 31000, base: { engine: 4, ballast: 6, tower: 6, hull: 6 }, perLevel: 0.7, upCost: 1900, len: 7.2, beam: 2.6 },
  { id: 'offshore', name: 'Marlowe Offshore 38', blurb: 'Two engines. No indoor voice.', tier: 5, price: 38000, base: { engine: 7, ballast: 5, tower: 5, hull: 6 }, perLevel: 0.6, upCost: 7800, len: 9.4, beam: 2.6 },
  { id: 'hydroplane', name: 'Miss Thunderclap', blurb: 'Technically a low-flying aircraft.', tier: 5, price: 42000, base: { engine: 8, ballast: 6, tower: 6, hull: 5 }, perLevel: 0.6, upCost: 13800, len: 8.4, beam: 3.8 },
  { id: 'duckboat', name: 'Sir Quacksalot', blurb: 'Twenty feet of rubber dignity.', tier: 5, price: 0, secret: 'Tame something enormous.', base: { engine: 6, ballast: 8, tower: 8, hull: 8 }, perLevel: 0.4, upCost: 3700, len: 6.4, beam: 4.2 },
];
export const ride = (id: RideId) => RIDES.find((r) => r.id === id)!;
export const boat = (id: BoatId) => BOATS.find((b) => b.id === id)!;
