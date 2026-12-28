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
  { id: 'starfish', name: 'Starfish Supreme', key: null, time: 1.1, pts: 1200, tip: 'The easiest one to learn first.' },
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
  id: string; name: string; group: TrickGroup; pts: number; difficulty: 1 | 2 | 3 | 4 | 5;
  /** Exactly what to do, in order. {left}, {jump} and so on stand for the player's own keys: show it with keyText from ui/goal.ts. */
  tip: string;
  /** What it takes: speed, height, a rail, Flow. */
  needs: string;
  /** The same moves for the test's player: which key, when it goes down after take-off, and when it is let go. */
  moves: Move[];
  /** Keys shown in the book, in order. "+" joins keys held together. */
  keys: Action[][];
  /** What the simulation must report for this trick to count. */
  match: { spin?: number; flip?: number; grab?: GrabId; surface?: SurfaceId; rail?: boolean; railspin?: boolean; pass?: number; sig?: string };
}

export interface Move { key: Action; /** seconds after take-off (for a second tap: after the first) */ at: number; /** let go when the turn has reached this many degrees */ turn?: number; /** or the flip */ flip?: number; /** or after this many seconds */ hold?: number }
/** How Flow is filled. Said once, on the signature pages of the book. */
export const FLOW_HELP = 'Flow fills with every clean landing (long jumps and perfect landings fill it fastest), every rail slide, and every obstacle you pass closely. Hidden places give half a meter. Sketchy landings add nothing. Six perfect jumps or ten clean ones fill it. A full meter waits until you use it, and one signature trick empties it.';
/** Degrees a second with a plain ride and with the best one: how long a key is held depends on it. */
const SLOW = 390, FAST = 740, FLIP_SLOW = 375, FLIP_FAST = 635, sec = (deg: number, rate: number) => (deg / rate + 0.03).toFixed(1);
const held = (deg: number, slow = SLOW, fast = FAST) => `about ${sec(deg, slow)} seconds on a plain ride, ${sec(deg, fast)} on the best`;
const POP = 'Cut at the wake, hold {jump} and let it go at the top, and let go of the steering too.';

const book: BookTrick[] = [];
const airFor = (deg: number) => { const t = deg / FAST + 0.25; return deg <= 180 ? 'Any jump off the wake.' : deg <= 360 ? 'A good jump off the wake, about one second of air.' : `At least ${t.toFixed(1)} seconds of air and high Spin: ${deg <= 540 ? 'a ramp, or a big wake' : 'a big wake with strong Pop, or a big ramp'}.`; };
for (const deg of [180, 360, 540, 720, 900, 1080, 1260, 1440]) {
  const diff = Math.min(5, Math.ceil(deg / 300)) as 1 | 2 | 3 | 4 | 5, at = deg - 52, turns = deg === 180 ? 'half a turn' : deg === 360 ? 'one full turn' : `${String(deg / 360).replace('.5', '½').replace(/^0/, '')} turns`;
  const say = (k: string) => `${POP} In the air hold {${k}} for ${turns}: ${held(at)}. Let go a little before you are round, the board finishes the turn.`;
  book.push({ id: `fs${deg}`, name: `Frontside ${deg}`, group: 'Spins', pts: spinPts(deg), difficulty: diff, keys: [['jump'], ['left']], match: { spin: -deg }, tip: say('left'), needs: airFor(deg), moves: [{ key: 'left', at: 0.05, turn: at }] });
  book.push({ id: `bs${deg}`, name: `Backside ${deg}`, group: 'Spins', pts: spinPts(deg), difficulty: diff, keys: [['jump'], ['right']], match: { spin: deg }, tip: say('right'), needs: airFor(deg), moves: [{ key: 'right', at: 0.05, turn: at }] });
}
const flip = (id: string, name: string, k: 'fwd' | 'back', n: number, pts: number, difficulty: 2 | 4) => book.push({ id, name, group: 'Flips', pts, difficulty, keys: [['jump'], [k]], match: { flip: k === 'fwd' ? n : -n }, moves: [{ key: k, at: 0.05, flip: n * 360 - 90 }], needs: n > 1 ? 'Two seconds of air on a plain ride, 1.4 on the best: a big wake or a ramp.' : 'About one second of air: a good jump off the wake.',
  tip: `${POP} In the air hold {${k}} ${n > 1 ? 'through the first flip and' : ''} until the water comes back into view${n > 1 ? ' the second time' : ''}: ${held(n * 360 - 90, FLIP_SLOW, FLIP_FAST)}. Let go, the flip finishes itself. Touch no steering key.`.replace(/ +/g, ' ') });
flip('front', 'Front Flip', 'fwd', 1, FLIP_PTS, 2); flip('backf', 'Back Flip', 'back', 1, FLIP_PTS, 2); flip('front2', 'Double Front Flip', 'fwd', 2, FLIP_PTS * 2.5, 4); flip('back2', 'Double Back Flip', 'back', 2, FLIP_PTS * 2.5, 4);
book.push({ id: 'cork360', name: 'Cork 360', group: 'Corks', pts: FLIP_PTS + spinPts(360) + 150, difficulty: 3, keys: [['jump'], ['back', 'left']], match: { flip: -1, spin: 360 }, moves: [{ key: 'back', at: 0.05, flip: 270 }, { key: 'left', at: 0.05, turn: 308 }], needs: 'About 1.2 seconds of air.', tip: `${POP} In the air hold {back} and {left} together: ${held(300)}. Let go of both a little before you are round. Either key may come first.` });
book.push({ id: 'cork720', name: 'Cork 720', group: 'Corks', pts: FLIP_PTS + spinPts(720) + 150, difficulty: 4, keys: [['jump'], ['back', 'left']], match: { flip: -1, spin: 720 }, moves: [{ key: 'back', at: 0.05, flip: 270 }, { key: 'left', at: 0.05, turn: 668 }], needs: 'At least 1.3 seconds of air and high Spin.', tip: `${POP} In the air hold {back} and {left} together. Let go of {back} when the water comes back into view, keep {left} until a little before the second turn is round: ${held(660)}.` });
book.push({ id: 'misty360', name: 'Misty 360', group: 'Corks', pts: FLIP_PTS + spinPts(360) + 150, difficulty: 3, keys: [['jump'], ['fwd', 'right']], match: { flip: 1, spin: 360 }, moves: [{ key: 'fwd', at: 0.05, flip: 270 }, { key: 'right', at: 0.05, turn: 308 }], needs: 'About 1.2 seconds of air.', tip: `${POP} In the air hold {fwd} and {right} together: ${held(300)}. Let go of both a little before you are round. Either key may come first.` });
for (const g of Object.keys(GRABS) as GrabId[]) book.push({ id: g, name: GRABS[g].name, group: 'Grabs', pts: GRABS[g].pts, difficulty: 1, keys: [['jump'], [GRABS[g].key]], match: { grab: g }, moves: [{ key: GRABS[g].key, at: 0.2, hold: 0.45 }], needs: 'Any jump off the wake.', tip: `${POP} In the air hold {${GRABS[g].key}} for a quarter of a second or longer; longer pays more. Let go before you land. It can be added to any spin or flip.` });
for (const s of Object.keys(SURFACE) as SurfaceId[]) book.push({ id: s, name: SURFACE[s].name, group: 'Surface', pts: SURFACE[s].pts, difficulty: 1, keys: [[SURFACE[s].key]], match: { surface: s }, moves: [{ key: SURFACE[s].key, at: 0, hold: 0.8 }], needs: 'Nothing. It works anywhere on the water.', tip: `On the water, hold {${SURFACE[s].key}} for half a second or longer, then let go. It counts when you let go or jump, and keeps your combo alive between jumps.` });
book.push({ id: 'rail', name: 'Rail Slide', group: 'Rails', pts: RAIL_PTS, difficulty: 2, keys: [['jump'], ['left', 'right']], match: { rail: true }, moves: [{ key: 'jump', at: 0, hold: 0.4 }], needs: 'A rail. It carries you to its end by itself.', tip: 'Ride straight behind the rail. Hold {jump} and let go about half a second before its front end; you land on it and lock on. On top, tap {left} or {right} against the side you tip to. Stay on for at least a quarter of a second.' });
book.push({ id: 'railspin', name: 'Rail Spin-Out', group: 'Rails', pts: RAIL_PTS + spinPts(180), difficulty: 3, keys: [['jump'], ['left']], match: { railspin: true }, moves: [{ key: 'left', at: 0.05, turn: 120 }], needs: 'A rail. You may come down on the water or on the rail again.', tip: `On a rail, hold {jump} and let go to hop off. In the air hold {left} or {right} for half a turn: ${held(120)}. Let go a little before you are round.` });
book.push({ id: 'pass', name: 'Handle Pass', group: 'Handle passes', pts: PASS_PTS, difficulty: 2, keys: [['jump'], ['left', 'alt']], match: { pass: 1 }, moves: [{ key: 'left', at: 0.05, turn: 308 }, { key: 'alt', at: 0.3, hold: 0.1 }], needs: 'A spin of 180 or more. Easiest on a full turn.', tip: `${POP} In the air hold {left} or {right} to spin and tap {alt} once while the board is turning. Finish the turn: let go of the spin key a little before you are round.` });
book.push({ id: 'pass2', name: 'Double Handle Pass', group: 'Handle passes', pts: PASS_PTS * 2, difficulty: 3, keys: [['jump'], ['left', 'alt'], ['alt']], match: { pass: 2 }, moves: [{ key: 'left', at: 0.05, turn: 668 }, { key: 'alt', at: 0.25, hold: 0.08 }, { key: 'alt', at: 0.65, hold: 0.08 }], needs: 'A spin of 540 or more, so there is time for two.', tip: `${POP} In the air hold {left} or {right} to spin. Tap {alt} twice while the board is turning, about half a second apart. Let go of the spin key a little before you are round.` });
for (const s of SIGNATURES) book.push({ id: s.id, name: s.name, group: 'Signature', pts: s.pts, difficulty: 3, keys: [['jump'], s.key ? ['sig', s.key] : ['sig']], match: { sig: s.id }, moves: [{ key: 'sig', at: 0.15, hold: 0.25 }, ...(s.key ? [{ key: s.key, at: 0.15, hold: 0.5 }] : [])], needs: 'A full Flow meter. The trick gives you the air it needs.', tip: `${s.tip} ${POP} In the air press {sig}${s.key ? ` and {${s.key}} together; either may come first, and {${s.key}} stays down for a moment` : ' alone, with no other key'}. It then runs by itself.` });
export const TRICK_BOOK: readonly BookTrick[] = book;
