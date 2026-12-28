export type GrabId = 'indy' | 'melon' | 'tail' | 'nose';
export type SurfaceId = 'nosepress' | 'tailpress' | 'butterL' | 'butterR';
export type Dir = 'up' | 'down' | 'left' | 'right';
export type Action = 'left' | 'right' | 'fwd' | 'back' | 'jump' | 'gUp' | 'gDown' | 'gLeft' | 'gRight' | 'alt' | 'sig' | 'restart' | 'pause' | 'music' | 'nextSong' | 'pauseSong' | 'mute' | 'camera';

export const GRABS: Record<GrabId, { name: string; key: Action; pts: number }> = {
  indy: { name: 'Indy', key: 'gRight', pts: 100 }, melon: { name: 'Melon', key: 'gLeft', pts: 100 },
  tail: { name: 'Tailgrab', key: 'gDown', pts: 120 }, nose: { name: 'Nosegrab', key: 'gUp', pts: 130 },
};
export const SURFACE: Record<SurfaceId, { name: string; key: Action; pts: number }> = {
  nosepress: { name: 'Nose Press', key: 'gUp', pts: 60 }, tailpress: { name: 'Tail Press', key: 'gDown', pts: 60 },
  butterL: { name: 'Left Butter', key: 'gLeft', pts: 70 }, butterR: { name: 'Right Butter', key: 'gRight', pts: 70 },
};
export interface Signature { id: string; name: string; key: Action | null; time: number; pts: number; tip: string }
export const SIGNATURES: Signature[] = [
  { id: 'starfish', name: 'Starfish Supreme', key: null, time: 1.1, pts: 1200, tip: 'Just Shift. The easiest one to learn first.' },
  { id: 'helicopter', name: 'The Helicopter', key: 'left', time: 1.25, pts: 1500, tip: 'Swings the board overhead like a rotor.' },
  { id: 'lawnchair', name: 'Lawn Chair Nap', key: 'right', time: 1.25, pts: 1500, tip: 'Lies back, crosses the legs, relaxes.' },
  { id: 'superman', name: 'Superman Tow', key: 'fwd', time: 1.2, pts: 1600, tip: 'Flies flat out behind the rope.' },
  { id: 'coffin', name: 'Coffin Drop', key: 'back', time: 1.2, pts: 1600, tip: 'Arms crossed, stiff as a plank.' },
  { id: 'moonwalk', name: 'Moonwalk', key: 'gUp', time: 1.3, pts: 1700, tip: 'Runs on nothing at all.' },
  { id: 'windmill', name: 'Rope Windmill', key: 'gDown', time: 1.3, pts: 1800, tip: 'Spins the handle around the whole body.' },
  { id: 'airguitar', name: 'Air Guitar Solo', key: 'gLeft', time: 1.3, pts: 1700, tip: 'The board is the guitar.' },
  { id: 'boardflip', name: 'Kickflip From Mars', key: 'gRight', time: 1.35, pts: 2000, tip: 'The board spins under the feet, then comes back.' },
];

export const spinPts = (deg: number) => { const n = Math.abs(deg) / 180; return n === 0 ? 0 : Math.round((70 * n + 24 * n * n + (n > 4 ? 40 * (n - 4) ** 2 : 0)) / 5) * 5; };
export const FLIP_PTS = 300;
export const RAIL_PTS = 90;
export const PASS_PTS = 140;

export type TrickGroup = 'Spins' | 'Flips' | 'Corks' | 'Grabs' | 'Surface' | 'Rails' | 'Handle passes' | 'Signature';
export interface BookTrick {
  id: string; name: string; group: TrickGroup; pts: number; difficulty: 1 | 2 | 3 | 4 | 5; tip: string;
  /** Keys shown in the book, in order. "+" joins keys held together. */
  keys: Action[][];
  /** What the simulation must report for this trick to count. */
  match: { spin?: number; flip?: number; grab?: GrabId; surface?: SurfaceId; rail?: boolean; railspin?: boolean; pass?: number; sig?: string };
}

const book: BookTrick[] = [];
for (const deg of [180, 360, 540, 720, 900, 1080, 1260, 1440]) {
  const diff = Math.min(5, Math.ceil(deg / 300)) as 1 | 2 | 3 | 4 | 5;
  book.push({ id: `fs${deg}`, name: `Frontside ${deg}`, group: 'Spins', pts: spinPts(deg), difficulty: diff, keys: [['jump'], ['left']], match: { spin: -deg }, tip: deg < 400 ? 'Hold through the air and let go just before you are straight. The board finishes the turn for you.' : 'Cut in hard, pop at the top of the wake, then hold the spin early.' });
  book.push({ id: `bs${deg}`, name: `Backside ${deg}`, group: 'Spins', pts: spinPts(deg), difficulty: diff, keys: [['jump'], ['right']], match: { spin: deg }, tip: deg < 400 ? 'Same as frontside, other way round. Release a touch early.' : 'Needs real air. A ramp or a bigger wake makes this much easier.' });
}
book.push({ id: 'front', name: 'Front Flip', group: 'Flips', pts: FLIP_PTS, difficulty: 2, keys: [['jump'], ['fwd']], match: { flip: 1 }, tip: 'Hold W until you are past upside down. The flip finishes itself.' });
book.push({ id: 'backf', name: 'Back Flip', group: 'Flips', pts: FLIP_PTS, difficulty: 2, keys: [['jump'], ['back']], match: { flip: -1 }, tip: 'Hold S off the wake and let go when you see the water again.' });
book.push({ id: 'front2', name: 'Double Front Flip', group: 'Flips', pts: FLIP_PTS * 2.5, difficulty: 4, keys: [['jump'], ['fwd']], match: { flip: 2 }, tip: 'Only from a ramp or with strong pop. Hold W right away.' });
book.push({ id: 'back2', name: 'Double Back Flip', group: 'Flips', pts: FLIP_PTS * 2.5, difficulty: 4, keys: [['jump'], ['back']], match: { flip: -2 }, tip: 'Commit from the very start of the jump.' });
book.push({ id: 'cork360', name: 'Cork 360', group: 'Corks', pts: FLIP_PTS + spinPts(360) + 150, difficulty: 3, keys: [['jump'], ['back', 'left']], match: { flip: -1, spin: 360 }, tip: 'Back flip and spin at the same time.' });
book.push({ id: 'cork720', name: 'Cork 720', group: 'Corks', pts: FLIP_PTS + spinPts(720) + 150, difficulty: 4, keys: [['jump'], ['back', 'left']], match: { flip: -1, spin: 720 }, tip: 'Let go of the flip first, keep the spin going.' });
book.push({ id: 'misty360', name: 'Misty 360', group: 'Corks', pts: FLIP_PTS + spinPts(360) + 150, difficulty: 3, keys: [['jump'], ['fwd', 'right']], match: { flip: 1, spin: 360 }, tip: 'Front flip and spin together.' });
for (const g of Object.keys(GRABS) as GrabId[]) book.push({ id: g, name: GRABS[g].name, group: 'Grabs', pts: GRABS[g].pts, difficulty: 1, keys: [['jump'], [GRABS[g].key]], match: { grab: g }, tip: 'Hold it longer for more points. Let go before you land.' });
for (const s of Object.keys(SURFACE) as SurfaceId[]) book.push({ id: s, name: SURFACE[s].name, group: 'Surface', pts: SURFACE[s].pts, difficulty: 1, keys: [[SURFACE[s].key]], match: { surface: s }, tip: 'Hold it on the water to keep your combo alive between jumps.' });
book.push({ id: 'rail', name: 'Rail Slide', group: 'Rails', pts: RAIL_PTS, difficulty: 2, keys: [['jump'], ['left', 'right']], match: { rail: true }, tip: 'Pop onto the rail, then tap A and D to stay balanced.' });
book.push({ id: 'railspin', name: 'Rail Spin-Out', group: 'Rails', pts: RAIL_PTS + spinPts(180), difficulty: 3, keys: [['jump'], ['left']], match: { railspin: true }, tip: 'Pop off the rail and spin at least 180 before the water.' });
book.push({ id: 'pass', name: 'Handle Pass', group: 'Handle passes', pts: PASS_PTS, difficulty: 2, keys: [['jump'], ['left', 'alt']], match: { pass: 1 }, tip: 'Tap E while you are spinning.' });
book.push({ id: 'pass2', name: 'Double Handle Pass', group: 'Handle passes', pts: PASS_PTS * 2, difficulty: 3, keys: [['jump'], ['left', 'alt'], ['alt']], match: { pass: 2 }, tip: 'Two taps of E, half a spin apart.' });
for (const s of SIGNATURES) book.push({ id: s.id, name: s.name, group: 'Signature', pts: s.pts, difficulty: 3, keys: [['jump'], s.key ? ['sig', s.key] : ['sig']], match: { sig: s.id }, tip: s.tip + ' Needs a full Flow meter.' });
export const TRICK_BOOK: readonly BookTrick[] = book;
