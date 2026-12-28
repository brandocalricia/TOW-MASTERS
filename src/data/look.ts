// Everything that describes a rider's appearance. Plain JSON, versioned, safe to store and share.
// Sliders run -1..1 (0 = average) unless the comment says 0..1. All riders are adults.
import type { Rng } from '../core/rng.ts';

export const LOOK_VERSION = 1;
export type SliderDef = { id: string; name: string; lo: string; hi: string };
export type FaceGroup = 'Head' | 'Brow' | 'Eyes' | 'Nose' | 'Cheeks' | 'Jaw' | 'Mouth' | 'Ears';
const s = (id: string, name: string, lo: string, hi: string): SliderDef => ({ id, name, lo, hi });

/** 0..1 sliders. */
export const BODY_BASE: SliderDef[] = [
  s('height', 'Height', 'Short', 'Tall'), s('weight', 'Weight', 'Light', 'Heavy'), s('muscle', 'Muscle', 'Soft', 'Ripped'),
  s('gender', 'Build', 'Feminine', 'Masculine'), s('age', 'Age', 'Young adult', 'Old legend'),
];
/** -1..1 sliders. */
export const BODY_SHAPE: SliderDef[] = [
  s('shoulders', 'Shoulders', 'Narrow', 'Wide'), s('chest', 'Chest', 'Flat', 'Full'), s('waist', 'Waist', 'Slim', 'Thick'), s('belly', 'Belly', 'Flat', 'Round'),
  s('hips', 'Hips', 'Narrow', 'Wide'), s('legs', 'Leg length', 'Short', 'Long'), s('arms', 'Arms', 'Slim', 'Thick'), s('thighs', 'Thighs', 'Slim', 'Thick'), s('neck', 'Neck', 'Slim', 'Thick'),
];
export const FACE: Record<FaceGroup, SliderDef[]> = {
  Head: [s('headW', 'Width', 'Narrow', 'Wide'), s('headH', 'Height', 'Short', 'Tall'), s('headD', 'Depth', 'Flat', 'Deep'), s('headShape', 'Shape', 'Square', 'Oval'), s('headFat', 'Fullness', 'Lean', 'Full'), s('foreH', 'Forehead', 'Low', 'High'), s('foreTilt', 'Forehead slope', 'Sloped', 'Round')],
  Brow: [s('browH', 'Height', 'Low', 'High'), s('browA', 'Angle', 'Down', 'Up'), s('browD', 'Ridge', 'Soft', 'Strong')],
  Eyes: [s('eyeS', 'Size', 'Small', 'Big'), s('eyeX', 'Spacing', 'Close', 'Wide'), s('eyeY', 'Height', 'Low', 'High'), s('eyeOpen', 'Opening', 'Narrow', 'Round'), s('eyeOut', 'Outer corner', 'Down', 'Up'), s('eyeIn', 'Inner corner', 'Down', 'Up'), s('eyeFold', 'Lid fold', 'Low', 'High'), s('eyeEpi', 'Inner fold', 'Open', 'Covered'), s('eyeBag', 'Bags', 'Smooth', 'Puffy')],
  Nose: [s('noseW', 'Width', 'Slim', 'Wide'), s('noseL', 'Length', 'Short', 'Long'), s('noseD', 'Depth', 'Flat', 'Big'), s('noseBridge', 'Bridge', 'Thin', 'Broad'), s('noseHump', 'Hump', 'None', 'Strong'), s('noseCurve', 'Curve', 'Scooped', 'Arched'), s('noseTip', 'Tip', 'Down', 'Up'), s('noseTipW', 'Tip width', 'Sharp', 'Round'), s('noseFlare', 'Nostrils', 'Slim', 'Flared')],
  Cheeks: [s('cheekB', 'Cheekbones', 'Soft', 'High'), s('cheekV', 'Fullness', 'Hollow', 'Full'), s('cheekY', 'Height', 'Low', 'High')],
  Jaw: [s('jawW', 'Jaw', 'Soft', 'Strong'), s('jawH', 'Jaw length', 'Short', 'Long'), s('chinW', 'Chin width', 'Pointed', 'Wide'), s('chinH', 'Chin height', 'Short', 'Tall'), s('chinD', 'Chin', 'Back', 'Forward'), s('chinCleft', 'Cleft', 'None', 'Deep'), s('chin2', 'Under chin', 'Tight', 'Soft')],
  Mouth: [s('mouthW', 'Width', 'Narrow', 'Wide'), s('mouthY', 'Height', 'Low', 'High'), s('lipU', 'Upper lip', 'Thin', 'Full'), s('lipL', 'Lower lip', 'Thin', 'Full'), s('lipCupid', 'Lip bow', 'Flat', 'Sharp'), s('mouthA', 'Corners', 'Down', 'Up'), s('mouthD', 'Depth', 'Back', 'Forward'), s('dimples', 'Dimples', 'None', 'Deep')],
  Ears: [s('earS', 'Size', 'Small', 'Big'), s('earOut', 'Angle', 'Flat', 'Out'), s('earLobe', 'Lobes', 'Small', 'Big'), s('earPoint', 'Shape', 'Round', 'Pointed')],
};
export const FACE_GROUPS = Object.keys(FACE) as FaceGroup[];
export const FACE_IDS = FACE_GROUPS.flatMap((g) => FACE[g].map((x) => x.id));
export const SHAPE_IDS = BODY_SHAPE.map((x) => x.id);

export interface Named { id: string; name: string }
const N = (o: Record<string, string>): Named[] => Object.entries(o).map(([id, name]) => ({ id, name }));
export const HAIR = N({ shaved: 'Shaved', buzz: 'Buzz Cut', crew: 'Crew Cut', fade: 'Skin Fade', undercut: 'Undercut', pixie: 'Pixie', messy: 'Bedhead', sidepart: 'Side Part', quiff: 'Quiff', surfer: 'Surfer Shag', curly: 'Short Curls', afro: 'Afro', hitop: 'High Top', twists: 'Twists', locs: 'Locs', locslong: 'Long Locs', cornrows: 'Cornrows', braids: 'Box Braids', mohawk: 'Mohawk', mullet: 'Mullet', bob: 'Bob', bangs: 'Bob with Bangs', long: 'Long Straight', wavy: 'Long Waves', curlylong: 'Big Curls', ponytail: 'Ponytail', highpony: 'High Pony', bun: 'Top Knot', spacebuns: 'Space Buns', plait: 'Side Plait', bald: 'Bald on Top' });
export const BEARDS = N({ none: 'Clean', stubble: 'Stubble', moustache: 'Moustache', handlebar: 'Handlebar', goatee: 'Goatee', short: 'Short Beard', full: 'Full Beard', long: 'Sea Captain', chops: 'Mutton Chops' });
export const BROWS = N({ natural: 'Natural', thin: 'Thin', thick: 'Thick', arched: 'Arched', straight: 'Straight', bushy: 'Bushy', slit: 'Slit', none: 'None' });
export const PAINTS = N({ none: 'None', zinc: 'Zinc Nose', eyeblack: 'Eye Black', stripes: 'War Stripes', tiger: 'Tiger', skull: 'Skull', bandit: 'Bandit', bolt: 'Lightning', shark: 'Shark Grin', star: 'Star Eye', split: 'Half and Half', camo: 'Camo' });
export const TATTOOS = N({ anchor: 'Anchor', wave: 'Big Wave', swallow: 'Swallow', compass: 'Compass', skull: 'Skull', octopus: 'Octopus', sun: 'Sun', heart: 'Heart and Banner', palm: 'Palm', bolt: 'Bolt', dagger: 'Dagger', fish: 'Fish Bones', bands: 'Bands', prop: 'Propeller' });
export const TATTOO_SPOTS = N({ armL: 'Left upper arm', armR: 'Right upper arm', foreL: 'Left forearm', foreR: 'Right forearm', chest: 'Chest', back: 'Back', calfL: 'Left calf', calfR: 'Right calf', neck: 'Neck', belly: 'Stomach' });
export const SCARS = N({ none: 'None', brow: 'Through the brow', cheek: 'Cheek', chin: 'Chin', nose: 'Across the nose', lip: 'Lip' });
export const VOICES = N({ v1: 'Gravel', v2: 'Bright', v3: 'Chill', v4: 'Booming', v5: 'Squeaky', v6: 'Posh' });
export const CELEBRATIONS = N({ fist: 'Fist Pump', wave: 'Big Wave', flex: 'Double Flex', bow: 'Polite Bow', dance: 'Boat Dance', horns: 'Rock Horns', kiss: 'Kiss the Crowd', point: 'Point to the Sky' });
export const WIPEOUTS = N({ flail: 'Windmill Arms', plank: 'Stiff as a Plank', ball: 'Cannonball', starfish: 'Starfish', noodle: 'Wet Noodle', superhero: 'Superhero' });

export const SKIN_NATURAL = ['#f6dcc8', '#f0c9ac', '#e6b691', '#d9a178', '#c68a60', '#ae7249', '#935b38', '#77472c', '#5d3623', '#452719', '#331c13'];
export const SKIN_FANTASY = ['#8fb7a2', '#7fa6d6', '#b08bd0', '#d9718c', '#b9c0c8', '#d8b34a'];
export const HAIR_COLORS = ['#15110f', '#2a1c14', '#46301f', '#6b4527', '#8f6237', '#b98d54', '#dcc08a', '#efe3c6', '#a2401d', '#c9602a', '#8b8b8b', '#e8e8e6', '#1fb6c9', '#2d5be0', '#7a35d6', '#e63aa0', '#e0332c', '#58c23a'];
export const EYE_COLORS = ['#3b2314', '#5f3a1c', '#8a5a26', '#7d7a3a', '#4c7a45', '#3d7f8c', '#4a7fb5', '#86a9c4', '#7d8792', '#7b4bb0', '#d29b1e', '#c93434'];
export const PAINT_COLORS = ['#f4f4ee', '#17181a', '#e23b2e', '#ffb01f', '#25b7d3', '#ff4fa3', '#3bbf57', '#4a55e0'];

export interface Tattoo { design: string; spot: string; color: string; size: number }
/** An item worn in a slot, with up to three colours. */
export interface Worn { id: string; c: string[] }
export type SlotId = 'full' | 'suit' | 'top' | 'bottom' | 'vest' | 'gloves' | 'feet' | 'head' | 'eyes' | 'neck';
export interface RiderLook {
  v: number; name: string;
  /** 0..1 each */
  body: { height: number; weight: number; muscle: number; gender: number; age: number };
  /** -1..1, missing = 0 */
  shape: Record<string, number>;
  /** Blend of the three base heads, any positive weights. */
  base: [number, number, number];
  face: Record<string, number>;
  skin: string; eyes: string; freckles: number; wrinkles: number; blush: number; scar: string;
  hair: { id: string; color: string; tip: string }; beard: { id: string; color: string }; brows: { id: string; color: string };
  paint: { id: string; color: string; color2: string }; tattoos: Tattoo[];
  outfit: Partial<Record<SlotId, Worn>>;
  goofy: boolean; celebration: string; wipeout: string; voice: string;
}

type Part = Partial<Omit<RiderLook, 'body' | 'hair' | 'beard' | 'brows' | 'paint'>> & { body?: Partial<RiderLook['body']>; hair?: Partial<RiderLook['hair']>; beard?: Partial<RiderLook['beard']>; brows?: Partial<RiderLook['brows']>; paint?: Partial<RiderLook['paint']> };
export function makeLook(p: Part = {}): RiderLook {
  const hc = p.hair?.color ?? '#46301f';
  return {
    v: LOOK_VERSION, name: p.name ?? 'Rider', body: { height: 0.52, weight: 0.45, muscle: 0.6, gender: 1, age: 0.08, ...p.body }, shape: { ...p.shape }, base: p.base ?? [0, 0, 1], face: { ...p.face },
    skin: p.skin ?? SKIN_NATURAL[2], eyes: p.eyes ?? EYE_COLORS[1], freckles: p.freckles ?? 0, wrinkles: p.wrinkles ?? 0, blush: p.blush ?? 0.35, scar: p.scar ?? 'none',
    hair: { id: 'messy', color: hc, tip: p.hair?.tip ?? hc, ...p.hair }, beard: { id: 'none', color: hc, ...p.beard }, brows: { id: 'natural', color: hc, ...p.brows },
    paint: { id: 'none', color: PAINT_COLORS[0], color2: PAINT_COLORS[1], ...p.paint }, tattoos: p.tattoos ?? [],
    outfit: p.outfit ?? {}, goofy: p.goofy ?? false, celebration: p.celebration ?? 'fist', wipeout: p.wipeout ?? 'flail', voice: p.voice ?? 'v3',
  };
}
const W = (id: string, ...c: string[]): Worn => ({ id, c });

/** Where every player starts: a plain adult halfway between everything, in free clothes, waiting to be shaped. Reset comes back here. */
export const NEUTRAL: RiderLook = makeLook({ name: '', base: [0.6, 0.6, 0.7], skin: '#c68a60', eyes: '#5f3a1c', blush: 0.2, body: { height: 0.5, weight: 0.46, muscle: 0.55, gender: 0.5, age: 0.1 }, hair: { id: 'crew', color: '#3a281b' }, outfit: { top: W('rashshort', '#2f6f8f', '#1a1d22', '#f4f1e8'), bottom: W('boardshorts', '#17395c', '#f2a51e', '#f4f1e8') } });

const pick = <T,>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length) % a.length];
/** A random adult that still looks like a person: strong choices in a few places, small variation elsewhere. */
export function randomLook(r: Rng, outfits?: (r: Rng) => RiderLook['outfit']): RiderLook {
  const tri = () => (r() + r() + r()) / 1.5 - 1, base: [number, number, number] = [r() ** 2, r() ** 2, r() ** 2];
  base[Math.floor(r() * 3) % 3] += 0.8;
  const dark = base[0] / (base[0] + base[1] + base[2]), tone = Math.max(0, Math.min(SKIN_NATURAL.length - 1, Math.round(1.5 + dark * 6 + tri() * 2)));
  const gender = r() < 0.12 ? r() : r() < 0.5 ? r() * 0.12 : 1 - r() * 0.12, age = r() < 0.7 ? r() * 0.3 : r() * 0.95, face: Record<string, number> = {}, shape: Record<string, number> = {};
  for (const id of FACE_IDS) face[id] = Math.round(tri() * 38) / 100;
  for (const id of SHAPE_IDS) shape[id] = Math.round(tri() * 45) / 100;
  const natural = r() < 0.82, hc = age > 0.6 && r() < 0.7 ? pick(r, ['#8b8b8b', '#e8e8e6', '#c9c9c6']) : natural ? HAIR_COLORS[Math.min(11, Math.floor(r() * (tone > 4 ? 4 : 10)))] : pick(r, HAIR_COLORS.slice(12)), hair = pick(r, HAIR).id;
  return makeLook({
    name: pick(r, ['Ace', 'Bee', 'Chip', 'Dot', 'Echo', 'Finn', 'Gus', 'Hex', 'Indigo', 'Jett', 'Koa', 'Lux', 'Moss', 'Nix', 'Oz', 'Pip', 'Quinn', 'Remy', 'Sky', 'Taz']),
    body: { height: Math.min(1, Math.max(0, 0.5 + tri() * 0.5)), weight: Math.min(1, Math.max(0, 0.48 + tri() * 0.5)), muscle: Math.min(1, Math.max(0.1, 0.6 + tri() * 0.4)), gender, age }, shape, base, face,
    skin: r() < 0.05 ? pick(r, SKIN_FANTASY) : SKIN_NATURAL[tone], eyes: EYE_COLORS[Math.min(9, Math.floor(r() ** (tone > 4 ? 3 : 1) * 10))], freckles: r() < 0.25 ? r() : 0, wrinkles: Math.max(0, age - 0.2) * r(), blush: 0.2 + r() * 0.4, scar: r() < 0.1 ? pick(r, SCARS).id : 'none',
    hair: { id: hair, color: hc, tip: r() < 0.2 ? pick(r, HAIR_COLORS) : hc }, beard: { id: gender > 0.5 && r() < 0.55 ? pick(r, BEARDS).id : 'none', color: hc }, brows: { id: pick(r, BROWS.slice(0, 6)).id, color: natural ? hc : '#2a1c14' },
    paint: { id: r() < 0.12 ? pick(r, PAINTS).id : 'none', color: pick(r, PAINT_COLORS), color2: pick(r, PAINT_COLORS) }, tattoos: r() < 0.35 ? Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ design: pick(r, TATTOOS).id, spot: pick(r, TATTOO_SPOTS).id, color: '#1b2430', size: 0.8 + r() * 0.5 })) : [],
    outfit: outfits?.(r) ?? structuredClone(NEUTRAL.outfit), goofy: r() < 0.4, celebration: pick(r, CELEBRATIONS).id, wipeout: pick(r, WIPEOUTS).id, voice: pick(r, VOICES).id,
  });
}

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const hex = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const one = (v: unknown, list: Named[], d: string) => (list.some((x) => x.id === v) ? (v as string) : d);
/** Repairs anything read from a save or an import code. Unknown values fall back, numbers are clamped, old versions pass through here. */
export function cleanLook(x: any): RiderLook {
  const d = makeLook(), o = x && typeof x === 'object' ? x : {}, map = (src: any, ids: string[]) => { const r: Record<string, number> = {}; for (const id of ids) { const v = num(src?.[id], -1, 1, 0); if (v) r[id] = v; } return r; };
  const slots: SlotId[] = ['full', 'suit', 'top', 'bottom', 'vest', 'gloves', 'feet', 'head', 'eyes', 'neck'], outfit: RiderLook['outfit'] = {};
  for (const k of slots) { const w = o.outfit?.[k]; if (w && typeof w.id === 'string') outfit[k] = { id: w.id.slice(0, 40), c: Array.isArray(w.c) ? w.c.slice(0, 3).map((c: unknown) => hex(c, '#808080')) : [] }; }
  const base = [0, 1, 2].map((i) => num(o.base?.[i], 0, 5, 0)) as [number, number, number]; if (base[0] + base[1] + base[2] < 0.01) base[2] = 1;
  return {
    v: LOOK_VERSION, name: typeof o.name === 'string' ? o.name.slice(0, 24) : d.name,
    body: { height: num(o.body?.height, 0, 1, 0.5), weight: num(o.body?.weight, 0, 1, 0.45), muscle: num(o.body?.muscle, 0, 1, 0.6), gender: num(o.body?.gender, 0, 1, 1), age: num(o.body?.age, 0, 1, 0.1) },
    shape: map(o.shape, SHAPE_IDS), base, face: map(o.face, FACE_IDS), skin: hex(o.skin, d.skin), eyes: hex(o.eyes, d.eyes), freckles: num(o.freckles, 0, 1, 0), wrinkles: num(o.wrinkles, 0, 1, 0), blush: num(o.blush, 0, 1, 0.35), scar: one(o.scar, SCARS, 'none'),
    hair: { id: one(o.hair?.id, HAIR, 'messy'), color: hex(o.hair?.color, d.hair.color), tip: hex(o.hair?.tip, hex(o.hair?.color, d.hair.color)) }, beard: { id: one(o.beard?.id, BEARDS, 'none'), color: hex(o.beard?.color, d.beard.color) }, brows: { id: one(o.brows?.id, BROWS, 'natural'), color: hex(o.brows?.color, d.brows.color) },
    paint: { id: one(o.paint?.id, PAINTS, 'none'), color: hex(o.paint?.color, d.paint.color), color2: hex(o.paint?.color2, d.paint.color2) },
    tattoos: (Array.isArray(o.tattoos) ? o.tattoos : []).slice(0, 6).filter((t: any) => t && TATTOOS.some((q) => q.id === t.design) && TATTOO_SPOTS.some((q) => q.id === t.spot)).map((t: any) => ({ design: t.design, spot: t.spot, color: hex(t.color, '#1b2430'), size: num(t.size, 0.5, 1.6, 1) })),
    outfit, goofy: !!o.goofy, celebration: one(o.celebration, CELEBRATIONS, 'fist'), wipeout: one(o.wipeout, WIPEOUTS, 'flail'), voice: one(o.voice, VOICES, 'v3'),
  };
}
