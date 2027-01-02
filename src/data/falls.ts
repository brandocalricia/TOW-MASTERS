// Why a ride ended, in one plain line for the results page.
const THINGS: Record<string, string> = {
  buoy: 'a buoy', log: 'a floating log', rock: 'a rock', dock: 'a dock', canoe: 'a canoe', sandbar: 'a sandbar', catamaran: 'a catamaran', reefpole: 'a reef pole', pillar: 'a rock pillar', boulder: 'a boulder', container: 'a shipping container', channelmark: 'a channel marker',
  jetski: 'a jet ski', iceberg: 'an iceberg', icefloe: 'an ice floe', column: 'a stone column', statue: 'a statue', tree: 'a tree', wreck: 'a shipwreck', mine: 'an old sea mine', spout: 'a water spout', duck: 'a giant rubber duck', ferry: 'the harbor ferry',
  wood: 'the side of a ramp', slider: 'the side of a ramp', rockramp: 'the side of a ramp', steel: 'the side of a ramp', ice: 'the side of a ramp', stairs: 'the side of some steps', wave: 'the side of a wave ramp',
  lograil: 'the side of a rail', pontoon: 'the side of a pontoon', archrail: 'the side of a rail', barge: 'the side of a barge', icerail: 'the side of a rail', roof: 'the side of a roof', mast: 'the side of a fallen mast',
};
export interface Fall { why: string; skin: string; /** turn and flip in the air when it happened, radians */ yaw: number; flip: number; /** the sea monster was after the rider */ hunted?: boolean; /** an arrow was still held when the board came down */ held?: boolean; /** points of the unfinished combo that went with it */ lost?: number }
export function fallText(f: Fall | null): string {
  if (!f) return 'You ended the run.'; if (f.hunted) return 'The sea monster got you.';
  if (f.why === 'solid') return `You hit ${THINGS[f.skin] ?? 'something hard'}.`;
  if (f.why === 'signature') return 'You touched down before the signature trick was finished.';
  if (f.why === 'landing') { const off = (a: number, step: number) => Math.abs(a - Math.round(a / step) * step), flip = off(f.flip, Math.PI * 2); return flip * 0.85 >= off(f.yaw, Math.PI) ? (flip > 2.4 ? 'You landed on your head.' : 'You landed on your back.') : 'You landed sideways and caught an edge.'; }
  return f.why === 'wobble' ? (THINGS[f.skin] ? `You clipped ${THINGS[f.skin]} and lost your balance.${/^the side/.test(THINGS[f.skin]) ? ' Ride at it from the end.' : ''}` : f.held ? 'You still held a grab when you landed. Let go of the arrow before you come down.' : 'You landed crooked and lost your balance. Finish the turn before you come down.') : 'You fell off a rail.';
}
export const FALL_THINGS = THINGS;
