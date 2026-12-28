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

/** Where a new player starts: a plain, friendly face with everything still to be decided. */
export const NEUTRAL_LOOK: RiderLook = makeLook({
  name: 'Rider', base: [0.35, 0.35, 0.6], skin: '#c98f66', eyes: '#5f3a1c', blush: 0.45, body: { height: 0.5, weight: 0.42, muscle: 0.6, gender: 0.55, age: 0.06 },
  face: { eyeS: 0.12, mouthA: 0.15, browA: 0.1, cheekB: 0.12, headShape: 0.15 }, hair: { id: 'sidepart', color: '#46301f', tip: '#5d4229' }, brows: { id: 'natural', color: '#3a281b' },
  outfit: { top: W('lifevest', '#1f8fb0', '#17304a', '#f4f1e8'), bottom: W('boardshorts', '#17304a', '#25b7d3', '#f4f1e8') }, voice: 'v3', celebration: 'wave',
});
/** Short name for the same look. */
export const NEUTRAL = NEUTRAL_LOOK;
/** Test riders for the contact sheets in tools/rider. Not shown to players. */
export const PRESETS: RiderLook[] = [
  makeLook({ name: 'Cody', base: [0, 0.1, 1], skin: '#e3b08a', eyes: '#4a7fb5', freckles: 0.25, body: { height: 0.6, weight: 0.42, muscle: 0.72 }, shape: { shoulders: 0.25, waist: -0.2 }, face: { jawW: 0.35, chinW: 0.2, browD: 0.2, eyeS: 0.1, noseW: -0.1, lipL: 0.15, cheekB: 0.25, headShape: 0.2 }, hair: { id: 'surfer', color: '#8f6237', tip: '#dcc08a' }, brows: { color: '#6b4527' }, beard: { id: 'stubble', color: '#6b4527' }, outfit: { top: W('impactvest', '#e2492f', '#16202c', '#f4f1e8'), bottom: W('boardshorts', '#17395c', '#f2a51e', '#f4f1e8') } }),
  makeLook({ name: 'Marisol', base: [0.15, 0.2, 0.9], skin: '#c08256', eyes: '#5f3a1c', body: { gender: 0, height: 0.45, weight: 0.42, muscle: 0.62 }, shape: { hips: 0.15, waist: -0.2 }, face: { eyeS: 0.25, lipU: 0.3, lipL: 0.35, cheekB: 0.35, noseW: -0.05, headShape: 0.5, eyeOut: 0.25, jawW: -0.1 }, hair: { id: 'wavy', color: '#2a1c14', tip: '#6b4527' }, brows: { id: 'arched', color: '#2a1c14' }, outfit: { suit: W('springsuit', '#0e7f86', '#141a20', '#ff7a4d') }, voice: 'v2', celebration: 'dance' }),
  makeLook({ name: 'Dre', base: [1, 0, 0.1], skin: '#6a3f28', eyes: '#3b2314', body: { height: 0.68, weight: 0.45, muscle: 0.82 }, shape: { shoulders: 0.35 }, face: { jawW: 0.35, lipU: 0.1, headShape: 0.2, noseW: -0.2, cheekB: 0.3, chinD: 0.1 }, hair: { id: 'fade', color: '#15110f' }, brows: { color: '#15110f' }, beard: { id: 'goatee', color: '#15110f' }, outfit: { suit: W('shortjohn', '#1a1d22', '#e8b62c', '#e8b62c'), gloves: W('ropegloves', '#1a1d22', '#e8b62c') }, tattoos: [{ design: 'compass', spot: 'armL', color: '#15110f', size: 1 }], voice: 'v4', celebration: 'flex' }),
  makeLook({ name: 'Yuna', base: [0, 1, 0.1], skin: '#efcaa9', eyes: '#3b2314', body: { gender: 0.04, height: 0.36, weight: 0.38, muscle: 0.55 }, face: { eyeS: 0.2, headShape: 0.45, lipL: 0.2, noseTip: 0.15, jawW: -0.25, cheekV: 0.1, eyeOut: 0.15 }, hair: { id: 'bangs', color: '#15110f', tip: '#e63aa0' }, brows: { id: 'straight', color: '#2a1c14' }, outfit: { suit: W('fullsuit', '#22252d', '#ff4fa3', '#f4f1e8'), feet: W('bindingboots', '#f4f1e8', '#ff4fa3') }, voice: 'v5', celebration: 'wave' }),
  makeLook({ name: 'Gunnar', base: [0, 0, 1], skin: '#eec1a3', eyes: '#86a9c4', body: { height: 0.86, weight: 0.68, muscle: 0.85, age: 0.28 }, shape: { shoulders: 0.4, chest: 0.3 }, face: { jawW: 0.6, browD: 0.45, noseD: 0.2, chinW: 0.35, headShape: -0.2 }, hair: { id: 'undercut', color: '#c9602a' }, brows: { id: 'thick', color: '#a2401d' }, beard: { id: 'full', color: '#a2401d' }, blush: 0.6, outfit: { top: W('lifevest', '#c22a24', '#16181c', '#f4f1e8'), bottom: W('kneeshorts', '#2b3a2f', '#c22a24') }, voice: 'v4', goofy: true }),
  makeLook({ name: 'Amara', base: [1, 0.05, 0.1], skin: '#5d3623', eyes: '#3b2314', body: { gender: 0, height: 0.62, weight: 0.43, muscle: 0.7 }, face: { eyeS: 0.25, headShape: 0.4, cheekB: 0.4, noseW: -0.3, jawW: -0.05, noseFlare: -0.2 }, hair: { id: 'afro', color: '#1c1310' }, brows: { id: 'arched', color: '#15110f' }, outfit: { top: W('bikinitop', '#ffb01f', '#e23b2e'), bottom: W('shortshorts', '#ffb01f', '#e23b2e', '#f4f1e8') }, voice: 'v2', celebration: 'kiss' }),
  makeLook({ name: 'Kai', base: [0.15, 0.7, 0.4], skin: '#a96f47', eyes: '#3b2314', body: { height: 0.58, weight: 0.6, muscle: 0.78 }, shape: { shoulders: 0.3, chest: 0.2 }, face: { jawW: 0.35, cheekV: 0.15, noseW: 0.1, lipL: 0.2, browD: 0.2 }, hair: { id: 'bun', color: '#15110f' }, brows: { id: 'thick', color: '#15110f' }, beard: { id: 'short', color: '#15110f' }, outfit: { bottom: W('boardshorts', '#0f8f7a', '#ffe08a', '#143b3f') }, tattoos: [{ design: 'wave', spot: 'chest', color: '#1b2430', size: 1.2 }, { design: 'bands', spot: 'foreR', color: '#1b2430', size: 1 }], voice: 'v3', celebration: 'horns' }),
  makeLook({ name: 'Saoirse', base: [0, 0, 1], skin: '#f6dcc8', eyes: '#4c7a45', freckles: 0.9, blush: 0.6, body: { gender: 0.05, height: 0.5, weight: 0.44, muscle: 0.5 }, face: { eyeS: 0.15, headShape: 0.3, noseTip: 0.25, lipU: 0.05, cheekV: 0.15, eyeX: 0.1, chinW: -0.15 }, hair: { id: 'plait', color: '#c9602a', tip: '#dc8a4c' }, brows: { color: '#a2401d' }, outfit: { suit: W('longjohn', '#234a36', '#e9e2cf', '#e9a23a') }, voice: 'v2', celebration: 'bow' }),
  makeLook({ name: 'Big Sal', base: [0.1, 0, 1], skin: '#dda981', eyes: '#5f3a1c', body: { height: 0.44, weight: 0.95, muscle: 0.45, age: 0.45 }, shape: { belly: 0.6, neck: 0.3 }, face: { headFat: 0.5, noseD: 0.3, noseTipW: 0.4, cheekV: 0.4, jawW: 0.1, chin2: 0.4 }, hair: { id: 'bald', color: '#46301f' }, brows: { id: 'bushy', color: '#2a1c14' }, beard: { id: 'moustache', color: '#2a1c14' }, outfit: { top: W('hawaiian', '#e0503a', '#ffd35c', '#1f8f8a'), bottom: W('boardshorts', '#e6d3a6', '#8a5a26', '#8a5a26') }, voice: 'v1', celebration: 'dance' }),
  makeLook({ name: 'Priya', base: [0.25, 0.25, 0.7], skin: '#a26a43', eyes: '#5f3a1c', body: { gender: 0, height: 0.42, weight: 0.5, muscle: 0.5 }, face: { eyeS: 0.35, browA: 0.15, lipL: 0.25, headShape: 0.35, noseL: 0.1, cheekB: 0.15, eyeOut: 0.1 }, hair: { id: 'highpony', color: '#15110f' }, brows: { id: 'thick', color: '#15110f' }, outfit: { top: W('rashlong', '#7a35d6', '#ffb01f', '#f4f1e8'), bottom: W('leggings', '#1b1c26', '#ffb01f') }, voice: 'v6', celebration: 'point' }),
  makeLook({ name: 'Walt', base: [0, 0, 1], skin: '#e4b395', eyes: '#86a9c4', wrinkles: 0.8, body: { height: 0.5, weight: 0.4, muscle: 0.62, age: 0.86 }, face: { jawW: 0.3, noseD: 0.3, earS: 0.35, browD: 0.3, cheekV: -0.3 }, hair: { id: 'quiff', color: '#e8e8e6' }, brows: { id: 'bushy', color: '#c9c9c6' }, beard: { id: 'handlebar', color: '#e8e8e6' }, outfit: { suit: W('retrosuit', '#1c4f8f', '#f4f1e8', '#d8342a') }, voice: 'v1', celebration: 'flex', goofy: true }),
  makeLook({ name: 'Zee', base: [0.7, 0.1, 0.4], skin: '#8a5434', eyes: '#d29b1e', body: { gender: 0.35, height: 0.55, weight: 0.36, muscle: 0.55 }, shape: { shoulders: -0.1 }, face: { cheekB: 0.5, jawW: 0.1, lipU: 0.1, eyeS: 0.15, headShape: 0.2, noseW: -0.25 }, hair: { id: 'locs', color: '#2a1c14', tip: '#1fb6c9' }, brows: { id: 'slit', color: '#15110f' }, paint: { id: 'bolt', color: '#1fb6c9' }, outfit: { top: W('tank', '#f4f1e8', '#1fb6c9'), bottom: W('boardshorts', '#15171c', '#1fb6c9', '#ff4fa3') }, voice: 'v3', celebration: 'horns' }),
  makeLook({ name: 'Ingrid', base: [0, 0, 1], skin: '#f0c9ac', eyes: '#4a7fb5', wrinkles: 0.5, body: { gender: 0, height: 0.72, weight: 0.45, muscle: 0.75, age: 0.55 }, face: { cheekB: 0.5, jawW: 0.15, noseL: 0.15, eyeS: 0.05, headShape: 0.2 }, hair: { id: 'pixie', color: '#dcdad4' }, brows: { id: 'thin', color: '#8b8b8b' }, outfit: { suit: W('fullsuit', '#12304a', '#6fd0e6', '#f4f1e8'), gloves: W('ropegloves', '#12304a', '#6fd0e6') }, voice: 'v6', celebration: 'point' }),
  makeLook({ name: 'Mateo', base: [0.1, 0.35, 0.8], skin: '#b87a50', eyes: '#3b2314', body: { height: 0.4, weight: 0.4, muscle: 0.68, age: 0.05 }, face: { eyeS: 0.1, jawW: 0.15, lipL: 0.2, browH: -0.1, noseW: 0 }, hair: { id: 'mullet', color: '#1c1310', tip: '#46301f' }, brows: { id: 'thick', color: '#15110f' }, beard: { id: 'moustache', color: '#15110f' }, outfit: { top: W('rashshort', '#f2a51e', '#1a1d22', '#e23b2e'), bottom: W('shortshorts', '#e23b2e', '#f4f1e8', '#f4f1e8'), eyes: W('shades', '#1a1d22', '#e23b2e') }, voice: 'v5', celebration: 'horns', goofy: true }),
];

const pick = <T,>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length) % a.length];
const weighted = <T,>(r: Rng, a: readonly (readonly [T, number])[]): T => { let q = r() * a.reduce((s, x) => s + x[1], 0); for (const [x, w] of a) if ((q -= w) <= 0) return x; return a[a.length - 1][0]; };
const HAIR_M: [string, number][] = [['buzz', 3], ['crew', 5], ['fade', 4], ['undercut', 3], ['messy', 5], ['sidepart', 5], ['quiff', 3], ['surfer', 3], ['curly', 3], ['shaved', 1], ['mullet', 1], ['bun', 1.5], ['long', 0.7]], HAIR_F: [string, number][] = [['ponytail', 5], ['highpony', 4], ['bun', 4], ['long', 4], ['wavy', 5], ['bob', 4], ['bangs', 3], ['plait', 3], ['pixie', 3], ['surfer', 1], ['curly', 1.5], ['curlylong', 3]], HAIR_C: [string, number][] = [['afro', 3], ['twists', 2], ['locs', 2], ['locslong', 1], ['braids', 3], ['cornrows', 2], ['curlylong', 2], ['fade', 2], ['hitop', 0.6]];
/** A random adult you could meet on a dock: parts that belong together, small differences in the face. About one in twenty is wild. */
export function randomLook(r: Rng, outfits?: (r: Rng) => RiderLook['outfit']): RiderLook {
  const wild = r() < 0.05, tri = () => (r() + r() + r()) / 1.5 - 1, base: [number, number, number] = [r() * 0.25, r() * 0.25, r() * 0.25], mostly = Math.floor(r() * 3) % 3; base[mostly] += 0.75; if (r() < 0.3) base[Math.floor(r() * 3) % 3] += 0.5;
  const total = base[0] + base[1] + base[2], b0 = base[0] / total, b1 = base[1] / total, b2 = base[2] / total, tone = Math.max(0, Math.min(SKIN_NATURAL.length - 1, Math.round(1.6 + b0 * 6.6 + (1 - b2) * 1.4 + tri() * 1.4)));
  const gender = r() < 0.06 ? 0.3 + r() * 0.4 : r() < 0.5 ? r() * 0.1 : 1 - r() * 0.12, male = gender > 0.5, age = r() < 0.75 ? r() * 0.25 : 0.25 + r() * 0.6, k = wild ? 60 : 27, face: Record<string, number> = {}, shape: Record<string, number> = {};
  for (const id of FACE_IDS) face[id] = Math.round(tri() * k) / 100; for (const id of SHAPE_IDS) shape[id] = Math.round(tri() * (wild ? 60 : 30)) / 100;
  if (!wild) { for (const id of ['eyeX', 'eyeY', 'mouthY', 'mouthD', 'earPoint', 'chin2', 'eyeBag']) face[id] = Math.round((face[id] ?? 0) * 50) / 100; face.mouthA = Math.max(0, face.mouthA); face.browA = Math.max(-0.08, face.browA); }
  const dark = tone > 5, grey = age > 0.5 && r() < 0.75, hc = grey ? pick(r, ['#8b8b8b', '#e8e8e6', '#b5b2ac']) : wild ? pick(r, HAIR_COLORS.slice(12)) : HAIR_COLORS[weighted(r, dark ? [[0, 6], [1, 3], [2, 1]] : tone > 3 || b1 > 0.5 ? [[0, 5], [1, 5], [2, 3], [3, 1]] : [[0, 1], [1, 3], [2, 4], [3, 4], [4, 3], [5, 3], [6, 2], [8, 1], [9, 1]])];
  const hair = wild ? pick(r, HAIR).id : age > 0.55 && male && r() < 0.45 ? 'bald' : b0 > 0.5 && r() < 0.7 ? weighted(r, HAIR_C) : weighted(r, male ? HAIR_M : HAIR_F), brow = grey ? '#a8a49c' : wild ? '#2a1c14' : hc === '#dcc08a' || hc === '#b98d54' ? '#8f6237' : hc, eye = dark || b1 > 0.5 ? weighted(r, [[0, 6], [1, 4], [2, 1]]) : weighted(r, [[1, 3], [2, 2], [3, 2], [4, 2], [5, 1], [6, 3], [7, 2], [8, 1]]);
  return makeLook({
    name: pick(r, ['Ace', 'Bee', 'Chip', 'Dot', 'Echo', 'Finn', 'Gus', 'Hex', 'Indigo', 'Jett', 'Koa', 'Lux', 'Moss', 'Nix', 'Oz', 'Pip', 'Quinn', 'Remy', 'Sky', 'Taz']),
    body: { height: Math.min(1, Math.max(0, (male ? 0.56 : 0.46) + tri() * 0.35)), weight: Math.min(1, Math.max(0, 0.45 + tri() * 0.36 + age * 0.12)), muscle: Math.min(1, Math.max(0.15, 0.58 + tri() * 0.3 - age * 0.15)), gender, age }, shape, base, face,
    skin: wild && r() < 0.4 ? pick(r, SKIN_FANTASY) : SKIN_NATURAL[tone], eyes: EYE_COLORS[eye], freckles: tone < 4 && r() < 0.25 ? 0.3 + r() * 0.6 : 0, wrinkles: Math.max(0, age - 0.25) * (0.5 + r() * 0.6), blush: 0.25 + r() * 0.35, scar: r() < 0.04 ? pick(r, SCARS).id : 'none',
    hair: { id: hair, color: hc, tip: wild ? pick(r, HAIR_COLORS) : hc }, beard: { id: male && gender > 0.8 && r() < 0.5 ? (wild ? pick(r, BEARDS).id : weighted(r, [['stubble', 6], ['short', 4], ['goatee', 2], ['moustache', 1.5], ['full', 2], ['long', 0.4]])) : 'none', color: hc }, brows: { id: male ? weighted(r, [['natural', 5], ['thick', 2], ['straight', 2], ['bushy', age > 0.5 ? 2 : 0.3]]) : weighted(r, [['natural', 5], ['thin', 1.5], ['arched', 3], ['straight', 1]]), color: brow },
    paint: { id: wild || r() < 0.02 ? pick(r, PAINTS).id : 'none', color: pick(r, PAINT_COLORS), color2: pick(r, PAINT_COLORS) }, tattoos: r() < 0.25 ? Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ design: pick(r, TATTOOS).id, spot: pick(r, TATTOO_SPOTS).id, color: '#1b2430', size: 0.8 + r() * 0.4 })) : [],
    outfit: outfits?.(r) ?? NEUTRAL_LOOK.outfit, goofy: r() < 0.4, celebration: pick(r, CELEBRATIONS).id, wipeout: pick(r, WIPEOUTS).id, voice: pick(r, VOICES).id,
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
