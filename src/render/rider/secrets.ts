// The three riders you can only find. Whole characters: their look replaces the player's.
import { makeLook, type RiderLook } from '../../data/look.ts';
import { buildRider, type BuildOptions, type RiderParts } from './create.ts';
export const SECRET_LOOKS: Record<string, RiderLook> = {
  yeti: makeLook({ name: 'Yorick', base: [0.4, 0.2, 0.8], skin: '#7f97ab', eyes: '#d29b1e', wrinkles: 0.5, body: { height: 1, weight: 0.86, muscle: 0.95, gender: 1, age: 0.4 }, shape: { shoulders: 1, arms: 1, thighs: 0.8, neck: 1, belly: 0.2, chest: 0.6 }, face: { browD: 1, noseW: 0.6, noseD: -0.3, jawW: 0.9, mouthW: 0.7, headFat: 0.3, earPoint: 0.6, chinD: 0.4 }, hair: { id: 'messy', color: '#a9bccb', tip: '#f3f7fa' }, beard: { id: 'full', color: '#dbe6ee' }, brows: { id: 'bushy', color: '#eef3f6' }, blush: 0.1, outfit: { full: { id: 'secret_yeti', c: [] } }, voice: 'v4', celebration: 'flex', wipeout: 'ball' }),
  diver: makeLook({ name: 'Bertram', body: { height: 0.6, weight: 0.6, muscle: 0.6, gender: 1, age: 0.6 }, outfit: { full: { id: 'secret_diver', c: [] } }, voice: 'v1', celebration: 'bow', wipeout: 'plank' }),
  skeleton: makeLook({ name: 'Bones', body: { height: 0.62, weight: 0.3, muscle: 0.4, gender: 1, age: 0.1 }, hair: { id: 'afro', color: '#e63aa0', tip: '#ff9ad2' }, brows: { id: 'none' }, blush: 0, outfit: { full: { id: 'secret_skeleton', c: [] } }, voice: 'v5', celebration: 'dance', wipeout: 'noodle' }),
};
export const buildSecret = (id: string, o: BuildOptions = {}): Promise<RiderParts> => buildRider(SECRET_LOOKS[id] ?? SECRET_LOOKS.yeti, o);
