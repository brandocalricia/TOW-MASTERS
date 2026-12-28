// Every setting in the game: what it is called, what it does, its limits and its default. The menu is built from this list.
import { QUALITY, type Quality, type QualityName } from '../render/types.ts';

export type SectionId = 'graphics' | 'gameplay' | 'controls' | 'audio' | 'hud' | 'access' | 'data';
export const SECTIONS: { id: SectionId; name: string }[] = [
  { id: 'graphics', name: 'Graphics' }, { id: 'gameplay', name: 'Gameplay' }, { id: 'controls', name: 'Controls' }, { id: 'audio', name: 'Audio' }, { id: 'hud', name: 'Screen' }, { id: 'access', name: 'Accessibility' }, { id: 'data', name: 'Save data' },
];
type Base = { id: string; section: SectionId; name: string; help: string; group?: string };
export type Setting = Base & (
  | { type: 'toggle'; def: boolean }
  | { type: 'range'; def: number; min: number; max: number; step: number; show: (v: number) => string }
  | { type: 'pick'; def: string; options: [string, string][] }
);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const T = (section: SectionId, id: string, name: string, def: boolean, help: string, group?: string): Setting => ({ id, section, name, help, type: 'toggle', def, group });
const R = (section: SectionId, id: string, name: string, def: number, min: number, max: number, step: number, help: string, show: (v: number) => string = pct, group?: string): Setting => ({ id, section, name, help, type: 'range', def, min, max, step, show, group });
const P = (section: SectionId, id: string, name: string, def: string, options: [string, string][], help: string, group?: string): Setting => ({ id, section, name, help, type: 'pick', def, options, group });
const lvl = (...n: string[]): [string, string][] => n.map((x, i) => [String(i), x]);

export const SETTINGS: Setting[] = [
  P('graphics', 'preset', 'Preset', 'auto', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra'], ['custom', 'Custom']], 'Sets everything below in one go. Automatic picks what suits this computer.'),
  R('graphics', 'g.scale', 'Render resolution', 0.62, 0.4, 1, 0.01, 'How many pixels are drawn before the picture is sharpened up. Lower is faster.'),
  T('graphics', 'fullscreen', 'Fullscreen', false, 'Fills the whole screen with the game.'),
  R('graphics', 'fov', 'Field of view', 62, 50, 85, 1, 'Wider shows more to the sides and feels faster.', (v) => `${v}°`),
  R('graphics', 'brightness', 'Brightness', 1, 0.6, 1.5, 0.02, 'Turn it until the third buoy in the picture is only just visible.'),
  T('graphics', 'fps', 'Show frame rate', false, 'Puts a small frames-per-second counter in the corner.'),
  P('graphics', 'g.water', 'Water detail', '2', lvl('Simple', 'Good', 'Full'), 'How finely the waves and ripples are drawn.', 'Effects'),
  T('graphics', 'g.ssr', 'Water reflections', true, 'Mirrors the boat, rider and shore in the water.', 'Effects'),
  T('graphics', 'g.caustics', 'Light through water', true, 'Dancing light patterns on shallow ground and hulls.', 'Effects'),
  P('graphics', 'g.clouds', 'Clouds', '2', lvl('Painted', 'Light', 'Full'), 'Full clouds have real depth and catch the sunset.', 'Effects'),
  P('graphics', 'g.shadows', 'Shadows', '2', lvl('Off', 'Soft', 'Full'), 'How sharp shadows are and how far away they are drawn.', 'Effects'),
  T('graphics', 'g.ao', 'Contact shading', true, 'Darkens creases and corners so things sit together.', 'Effects'),
  R('graphics', 'g.foliage', 'Plants and trees', 1, 0.2, 1.5, 0.05, 'How densely the shores are planted.', pct, 'Effects'),
  R('graphics', 'g.particles', 'Spray and splashes', 1, 0.2, 1.5, 0.05, 'How many drops fly off the board and the boat.', pct, 'Effects'),
  R('graphics', 'g.viewDist', 'View distance', 1, 0.5, 1.4, 0.05, 'How far away detail is drawn.', pct, 'Effects'),
  T('graphics', 'g.bloom', 'Glow', true, 'Soft glow around the sun, lamps and neon.', 'Effects'),
  T('graphics', 'g.motionBlur', 'Motion blur', true, 'Blurs fast scenery. Never the rider or the hazards.', 'Effects'),
  T('graphics', 'g.taa', 'Edge smoothing', true, 'Removes jagged edges and shimmering.', 'Effects'),
  T('graphics', 'g.aerial', 'Distance haze', true, 'Far hills fade into the colour of the sky.', 'Effects'),
  T('graphics', 'g.lensDrops', 'Drops on the lens', true, 'Water splashes onto the camera and runs off.', 'Effects'),
  T('graphics', 'g.godRays', 'God rays', true, 'Shafts of sun and moonlight between clouds, trees and walls.', 'Effects'),
  T('graphics', 'g.fog', 'Drifting fog', true, 'Mist, dust and spray with real depth, lit by sun, moon and lamps.', 'Effects'),
  T('graphics', 'g.rim', 'Light edges', true, 'Sun and moonlight catch the edges of rider, boat and hazards.', 'Effects'),

  R('gameplay', 'camDist', 'Camera distance', 1, 0.7, 1.5, 0.05, 'How far the camera stays behind you.'),
  R('gameplay', 'camHeight', 'Camera height', 1, 0.7, 1.6, 0.05, 'Higher shows more of the water ahead.'),
  R('gameplay', 'shake', 'Camera shake', 1, 0, 1.5, 0.1, 'How much big landings rattle the camera.', (v) => (v === 0 ? 'Off' : pct(v))),
  R('gameplay', 'motion', 'Camera drama', 1, 0, 1, 0.1, 'How much the camera swoops, leans and stretches with your speed.', (v) => (v === 0 ? 'Off' : pct(v))),
  T('gameplay', 'ramp', 'Slow motion on big tricks', true, 'Time slows for a moment at the top of a huge jump.'),
  P('gameplay', 'landHelp', 'Landing help', '1', [['0', 'Off'], ['1', 'Normal'], ['1.5', 'Strong']], 'Gently finishes your turn when you are nearly straight. Strong also forgives rough landings.'),
  P('gameplay', 'units', 'Speed units', 'kmh', [['kmh', 'km/h'], ['mph', 'mph'], ['kn', 'Knots']], 'How speed and distance are shown.'),
  T('gameplay', 'hints', 'Key hints', true, 'Shows which keys work right now, at the bottom of the screen.'),
  T('gameplay', 'nextBuy', 'Best next buy', true, 'Marks the item in the garage that helps you most for its price.'),
  T('gameplay', 'replay', 'Best trick replay', true, 'Shows your best trick in slow motion after a run. Any key skips it.'),
  P('gameplay', 'day', 'Length of a day', '60', [['20', '20 minutes'], ['60', '60 minutes'], ['120', '2 hours'], ['0', 'Paused']], 'How long a full day and night takes. It never changes your score.'),

  T('controls', 'toggleGrabs', 'Press once to grab', false, 'On: tap an arrow key to grab and tap again to let go. Off: hold it.'),
  T('controls', 'mouse', 'Mouse in menus', true, 'Off hides the mouse pointer and ignores it.'),

  R('audio', 'v.master', 'Everything', 0.9, 0, 1, 0.05, 'Turns the whole game up or down.'),
  R('audio', 'v.music', 'Music', 0.7, 0, 1, 0.05, 'The soundtrack.'),
  R('audio', 'v.effects', 'Effects', 0.9, 0, 1, 0.05, 'Engine, carving, splashes and landings.'),
  R('audio', 'v.ambience', 'Surroundings', 0.7, 0, 1, 0.05, 'Wind, birds, rain and the city.'),
  R('audio', 'v.driver', 'Driver voice', 0.9, 0, 1, 0.05, 'The person shouting at you from the boat.'),
  R('audio', 'v.rider', 'Rider voice', 0.8, 0, 1, 0.05, 'Your own grunts and cheers.'),
  R('audio', 'v.menu', 'Menu sounds', 0.6, 0, 1, 0.05, 'Clicks and stamps in the menus.'),
  T('audio', 'driverOn', 'Driver talks', true, 'Turn the driver’s voice off completely.', 'Driver'),
  T('audio', 'clean', 'Clean language', false, 'Swaps every line with swearing for a clean one.', 'Driver'),
  P('audio', 'talk', 'How often', '1', [['0.5', 'Now and then'], ['1', 'Normal'], ['1.6', 'Chatty']], 'How much the driver has to say.', 'Driver'),
  T('audio', 'muteBlur', 'Mute in the background', true, 'Silence when you switch to another tab or app.', 'Driver'),

  T('hud', 'hudAll', 'Show the display', true, 'Off hides everything for a clean picture.'),
  R('hud', 'hudSize', 'Size', 1, 0.7, 1.5, 0.05, 'Makes everything on screen bigger or smaller.'),
  R('hud', 'hudOpacity', 'Strength', 1, 0.3, 1, 0.05, 'Lower lets more of the water show through.'),
  T('hud', 'h.score', 'Score', true, 'Your banked points.', 'Show'),
  T('hud', 'h.combo', 'Combo', true, 'Points and multiplier you have not banked yet.', 'Show'),
  T('hud', 'h.flow', 'Flow', true, 'Fills with clean riding. Full means a signature trick is ready.', 'Show'),
  T('hud', 'h.speed', 'Speed', true, 'How fast the boat is going.', 'Show'),
  T('hud', 'h.trick', 'Trick names', true, 'The name of what you just landed.', 'Show'),
  T('hud', 'h.pins', 'Pinned tricks', true, 'Up to three tricks pinned in the Trick Book.', 'Show'),
  T('hud', 'h.power', 'Power-up timer', true, 'What you picked up and how long it lasts.', 'Show'),
  T('hud', 'h.goals', 'Goal messages', true, 'Pops up when you finish a goal.', 'Show'),
  T('hud', 'h.music', 'Now playing', true, 'Names the song when it changes.', 'Show'),

  P('access', 'text', 'Text size', '1', [['1', 'Normal'], ['1.15', 'Large'], ['1.3', 'Largest']], 'Makes all menu and display text bigger.'),
  T('access', 'contrast', 'High contrast', false, 'Plain solid panels and stronger outlines, no textures behind text.'),
  P('access', 'markers', 'Hazard markers', 'shape', [['off', 'Off'], ['shape', 'Shapes'], ['high', 'Bold shapes']], 'Striped shapes above hazards that do not depend on colour.'),
  P('access', 'palette', 'Colour set', 'normal', [['normal', 'Standard'], ['rg', 'Red-green safe'], ['by', 'Blue-yellow safe']], 'Changes the display’s signal colours so they stay easy to tell apart.'),
  T('access', 'subtitles', 'Subtitles', true, 'Writes out what the driver says.'),
  T('access', 'calm', 'Reduced motion', false, 'No camera shake, swooping or slow motion, and menus fade instead of slapping in.'),
  T('access', 'noFlash', 'Reduced flashing', false, 'Softens lightning, white flashes and blinking lights.'),
  P('access', 'speed', 'Game speed', '1', [['0.6', '60%'], ['0.75', '75%'], ['0.9', '90%'], ['1', '100%']], 'Slows the whole game down. Payouts stay the same.'),
];
export type Values = Record<string, boolean | number | string>;
export const setting = (id: string) => SETTINGS.find((s) => s.id === id)!;
export const DEFAULTS: Values = Object.fromEntries(SETTINGS.map((s) => [s.id, s.def]));
/** Stored values, with anything missing or invalid replaced by the default. */
export function readSettings(raw: Record<string, unknown>): Values {
  const out = { ...DEFAULTS };
  for (const s of SETTINGS) {
    const v = raw[s.id];
    if (s.type === 'toggle' && typeof v === 'boolean') out[s.id] = v;
    if (s.type === 'range' && typeof v === 'number' && Number.isFinite(v)) out[s.id] = Math.min(s.max, Math.max(s.min, v));
    if (s.type === 'pick' && typeof v === 'string' && s.options.some((o) => o[0] === v)) out[s.id] = v;
  }
  return out;
}
const Q_KEYS = ['scale', 'water', 'ssr', 'caustics', 'clouds', 'shadows', 'ao', 'foliage', 'particles', 'viewDist', 'bloom', 'motionBlur', 'taa', 'aerial', 'lensDrops', 'godRays', 'fog', 'rim'] as const;
/** Writes a preset into the single graphics values. */
export function presetValues(name: QualityName): Values { const q = QUALITY[name] as unknown as Record<string, number | boolean>, o: Values = {}; for (const k of Q_KEYS) o['g.' + k] = setting('g.' + k).type === 'pick' ? String(q[k]) : q[k]; return o; }
export function qualityFrom(v: Values, auto: QualityName): Quality {
  if (v.preset !== 'custom') return QUALITY[v.preset === 'auto' ? auto : (v.preset as QualityName)];
  const q = { ...QUALITY.high } as unknown as Record<string, unknown>; for (const k of Q_KEYS) { const x = v['g.' + k]; q[k] = typeof x === 'string' ? Number(x) : x; }
  return q as unknown as Quality;
}
