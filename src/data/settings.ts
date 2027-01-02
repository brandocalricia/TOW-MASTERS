// Every setting in the game: what it is called, what it does, its limits and its default. The menu is built from this list.
import { QUALITY, type Quality, type QualityName } from '../render/types.ts';

export type SectionId = 'graphics' | 'camera' | 'gameplay' | 'controls' | 'audio' | 'hud' | 'access' | 'data';
export const SECTIONS: { id: SectionId; name: string }[] = [
  { id: 'graphics', name: 'Graphics' }, { id: 'camera', name: 'Camera' }, { id: 'gameplay', name: 'Gameplay' }, { id: 'controls', name: 'Controls' }, { id: 'audio', name: 'Sound' }, { id: 'hud', name: 'Screen' }, { id: 'access', name: 'Accessibility' }, { id: 'data', name: 'Save data' },
];
type Base = { id: string; section: SectionId; name: string; help: string; group?: string; /** other words a player may search for */ find?: string };
export type Setting = Base & (
  | { type: 'toggle'; def: boolean }
  | { type: 'range'; def: number; min: number; max: number; step: number; show: (v: number) => string; /** what the player reads and types is the value times this */ scale: number }
  | { type: 'pick'; def: string; options: [string, string][] }
);
const pct = (v: number) => `${Math.round(v * 100)}%`, off = (v: number) => (v < 0.005 ? 'Off' : pct(v)), vol = (v: number) => (v < 0.005 ? 'Off' : String(Math.round(v * 100)));
const T = (section: SectionId, id: string, name: string, def: boolean, help: string, group?: string): Setting => ({ id, section, name, help, type: 'toggle', def, group });
const R = (section: SectionId, id: string, name: string, def: number, min: number, max: number, step: number, help: string, show: (v: number) => string = pct, group?: string): Setting => ({ id, section, name, help, type: 'range', def, min, max, step, show, group, scale: step === 1 ? 1 : 100 });
const P = (section: SectionId, id: string, name: string, def: string, options: [string, string][], help: string, group?: string): Setting => ({ id, section, name, help, type: 'pick', def, options, group });
const lvl = (...n: string[]): [string, string][] => n.map((x, i) => [String(i), x]);

/** The top end of the frame rate limit means none. */
export const NO_LIMIT = 501;
/** What a play mode sets when it is picked. The limit can be changed afterwards. */
export const MODES: Record<string, { limit: number; full?: boolean }> = { game: { limit: NO_LIMIT, full: true }, normal: { limit: 60 }, share: { limit: 60, full: false } };
/** Side by side, while another window is in front. */
export const AWAY_LIMIT = 30;

export const SETTINGS: Setting[] = [
  P('graphics', 'play', 'Play mode', 'normal', [['game', 'Full gaming'], ['normal', 'Normal'], ['share', 'Side by side']], 'What this computer is for right now. Sets the frame rate limit and the window, and how much Automatic may use.', 'Picture'),
  P('graphics', 'preset', 'Preset', 'auto', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra'], ['extreme', 'Extreme'], ['custom', 'Custom']], 'Sets everything below in one go. Automatic picks what suits this computer.', 'Picture'),
  R('graphics', 'g.scale', 'Render resolution', 0.62, 0.4, 1, 0.01, 'How many pixels are drawn before the picture is sharpened up. Lower is faster.', pct, 'Picture'),
  T('graphics', 'fullscreen', 'Fullscreen', false, 'Fills the whole screen with the game.', 'Picture'),
  R('graphics', 'fpsLimit', 'FPS limit', 60, 20, NO_LIMIT, 1, 'The most pictures drawn per second. Type any number from 20 to 500; the far right end is no limit. Your screen cannot show more than its own rate. A lower limit keeps the computer cool and quiet.', (v) => (v >= NO_LIMIT ? 'None' : String(Math.round(v))), 'Picture'),
  R('graphics', 'brightness', 'Brightness', 1, 0.6, 1.5, 0.01, 'Turn it until the third buoy in the picture is only just visible.', pct, 'Picture'),
  T('graphics', 'fps', 'Show frame rate', false, 'Puts a small frames-per-second counter in the corner.', 'Picture'),
  P('graphics', 'g.water', 'Water detail', '2', lvl('Simple', 'Good', 'Full'), 'How finely the waves and ripples are drawn.', 'Water'),
  T('graphics', 'g.ssr', 'Water reflections', true, 'Mirrors the boat, rider and shore in the water.', 'Water'),
  T('graphics', 'g.caustics', 'Light through water', true, 'Dancing light patterns on shallow ground and hulls.', 'Water'),
  R('graphics', 'g.particles', 'Spray and splashes', 1, 0.2, 1.5, 0.01, 'How many drops you and the boat throw up.', pct, 'Water'),
  T('graphics', 'g.lensDrops', 'Drops on the lens', true, 'Water splashes onto the camera and runs off.', 'Water'),
  P('graphics', 'g.shadows', 'Shadows', '2', lvl('Off', 'Soft', 'Full'), 'How sharp shadows are and how far away they are drawn.', 'Light and sky'),
  T('graphics', 'g.ao', 'Contact shading', true, 'Darkens creases and corners so things sit together.', 'Light and sky'),
  P('graphics', 'g.clouds', 'Clouds', '2', lvl('Painted', 'Light', 'Full'), 'Full clouds have real depth and catch the sunset.', 'Light and sky'),
  T('graphics', 'g.godRays', 'God rays', true, 'Shafts of sun and moonlight between clouds, trees and walls.', 'Light and sky'),
  T('graphics', 'g.fog', 'Drifting fog', true, 'Mist, dust and spray with real depth, lit by sun, moon and lamps.', 'Light and sky'),
  T('graphics', 'g.rim', 'Light edges', true, 'Sun and moonlight catch the edges of rider, boat and hazards.', 'Light and sky'),
  T('graphics', 'g.bloom', 'Glow', true, 'Soft glow around the sun, lamps and neon.', 'Light and sky'),
  T('graphics', 'g.aerial', 'Distance haze', true, 'Far hills fade into the colour of the sky.', 'Light and sky'),
  R('graphics', 'g.foliage', 'Plants and trees', 1, 0.2, 1.5, 0.01, 'How densely the shores are planted.', pct, 'Shore and edges'),
  R('graphics', 'g.viewDist', 'View distance', 1, 0.5, 1.4, 0.01, 'How far away trees, ground and camps show their detail. Ramps, rails and hazards always show at full distance.', pct, 'Shore and edges'),
  T('graphics', 'g.taa', 'Edge smoothing', true, 'Removes jagged edges and shimmering.', 'Shore and edges'),
  T('graphics', 'g.motionBlur', 'Motion blur', false, 'Smears fast water and scenery like a film camera. Off is the sharpest. Never blurs the rider or the hazards.', 'Shore and edges'),
  R('camera', 'camDist', 'Camera distance', 1, 0.7, 1.5, 0.01, 'How far the camera stays behind you.', pct, 'Position'),
  R('camera', 'camHeight', 'Camera height', 1, 0.7, 1.6, 0.01, 'Higher shows more of the water ahead.', pct, 'Position'),
  R('camera', 'fov', 'Field of view', 62, 50, 85, 1, 'Wider shows more to the sides and feels faster.', (v) => `${v}°`, 'Position'),
  R('camera', 'motion', 'Camera drama', 1, 0, 1, 0.01, 'How much the camera swoops, leans and stretches with your speed.', off, 'Movement'),
  R('camera', 'shake', 'Camera shake', 1, 0, 1.5, 0.01, 'How much big landings rattle the camera.', off, 'Movement'),
  T('camera', 'ramp', 'Slow motion on big tricks', true, 'Time slows for a moment at the top of a huge jump.', 'Movement'),
  P('gameplay', 'landHelp', 'Landing help', '1', [['0', 'Off'], ['1', 'Normal'], ['1.5', 'Strong']], 'Gently finishes your turn when you are nearly straight. Strong also forgives rough landings.', 'Help'),
  T('gameplay', 'hints', 'Key hints', true, 'Shows which keys work right now, at the bottom of the screen.', 'Help'),
  T('gameplay', 'nextBuy', 'Best next buy', true, 'Marks the item in the garage that helps you most for its price.', 'Help'),
  T('gameplay', 'replay', 'Best trick replay', true, 'Shows your best trick in slow motion after a run. Any key skips it.', 'Runs'),
  T('gameplay', 'autoPause', 'Pause when I look away', true, 'Stops the run when you switch to another tab or app.', 'Runs'),
  P('gameplay', 'countIn', 'Count in after a pause', '0', [['0', 'Off'], ['3', '3, 2, 1']], 'Gives you a moment to get your fingers back on the keys.', 'Runs'),
  P('gameplay', 'day', 'Length of a day', '60', [['20', '20 minutes'], ['60', '60 minutes'], ['120', '2 hours'], ['0', 'Paused']], 'How long a full day and night takes. It never changes your score.', 'World'),
  P('gameplay', 'units', 'Speed units', 'kmh', [['kmh', 'km/h'], ['mph', 'mph'], ['kn', 'Knots']], 'How speed and distance are shown.', 'World'),
  P('gameplay', 'others', 'Other riders', 'ghost', [['ghost', 'Ghost'], ['outline', 'Outline'], ['solid', 'Solid'], ['hidden', 'Hidden']], 'How the others look when you ride online. Ghosts fade when they come close, so they never hide the water.', 'Online'),
  T('gameplay', 'quiet', 'Do not disturb', false, 'Messages, invites and party chat no longer pop up or make a sound. The number on the Friends button still counts them.', 'Online'),
  T('controls', 'toggleGrabs', 'Press once to grab', false, 'On: tap an arrow key to grab and tap again to let go. Off: hold it.', 'Style'),
  T('controls', 'rumble', 'Controller vibration', true, 'Shakes the controller when you land, slide a rail or fall.', 'Style'),
  T('controls', 'invertFlips', 'Swap front and back flips', false, 'In the air, Forward flips backwards and Back flips forwards. On the water nothing changes.', 'Style'),
  T('controls', 'mouse', 'Mouse in menus', true, 'Off hides the mouse pointer and ignores it.', 'Style'),
  R('audio', 'v.master', 'All sound', 0.9, 0, 1, 0.01, 'Turns the whole game up or down. Every line below follows it.', vol, 'Volume'),
  R('audio', 'v.music', 'Music', 0.78, 0, 1, 0.01, 'The songs, in menus and on the water.', vol, 'Volume'),
  R('audio', 'v.engine', 'Boat engine', 0.85, 0, 1, 0.01, 'The motor and the wash behind the boat.', vol, 'Volume'),
  R('audio', 'v.effects', 'Riding and splashes', 0.85, 0, 1, 0.01, 'Carving, spray, landings, rails and crashes.', vol, 'Volume'),
  R('audio', 'v.reward', 'Points and coins', 0.85, 0, 1, 0.01, 'Coins, combos, goals and unlocks.', vol, 'Volume'),
  R('audio', 'v.ambience', 'Surroundings', 0.75, 0, 1, 0.01, 'Wind, birds, rain, thunder and the city.', vol, 'Volume'),
  R('audio', 'v.driver', 'Driver voice', 0.95, 0, 1, 0.01, 'The person shouting at you from the boat. Off keeps them quiet.', vol, 'Volume'),
  R('audio', 'v.rider', 'Rider voice', 0.8, 0, 1, 0.01, 'Your own grunts and cheers.', vol, 'Volume'),
  R('audio', 'v.menu', 'Menu sounds', 0.8, 0, 1, 0.01, 'Clicks and stamps in the menus.', vol, 'Volume'),
  P('audio', 'lang', 'Language', 'medium', [['clean', 'Clean'], ['medium', 'Medium'], ['wild', 'Unhinged 18+']], 'Clean: no swearing, and songs with swearing are skipped. Medium: the driver swears now and then. Unhinged, for adults only: he says things nobody should say out loud.', 'Driver'),
  P('audio', 'talk', 'How often', '1', [['0.5', 'Now and then'], ['1', 'Normal'], ['1.6', 'Chatty']], 'How much the driver has to say.', 'Driver'),
  T('audio', 'muteBlur', 'Mute in the background', true, 'Silence when you switch to another tab or app.', 'Other'),
  T('hud', 'hudAll', 'Show the display', true, 'Off hides everything for a clean picture.', 'Display'),
  R('hud', 'hudSize', 'Size', 1, 0.7, 1.5, 0.01, 'Makes everything on screen bigger or smaller. It stops growing before parts would cover each other.', pct, 'Display'),
  R('hud', 'hudOpacity', 'Strength', 1, 0.3, 1, 0.01, 'Lower lets more of the water show through.', pct, 'Display'),
  T('hud', 'h.score', 'Score', true, 'Your banked points.', 'Show'),
  T('hud', 'h.combo', 'Combo', true, 'Points and multiplier you have not banked yet.', 'Show'),
  T('hud', 'h.flow', 'Flow', true, 'Fills with clean riding. Full means a signature trick is ready.', 'Show'),
  T('hud', 'h.balance', 'Balance meter', true, 'Shows when you wobble or tip on a rail, and which key saves you.', 'Show'),
  T('hud', 'h.speed', 'Speed', true, 'How fast the boat is going.', 'Show'),
  T('hud', 'h.trick', 'Trick names', true, 'The name of what you just landed.', 'Show'),
  T('hud', 'h.pins', 'Pinned tricks', true, 'Up to three tricks pinned in the Trick Book.', 'Show'),
  T('hud', 'h.power', 'Power-up timer', true, 'What you picked up and how long it lasts.', 'Show'),
  T('hud', 'h.goals', 'Goal messages', true, 'Pops up when you finish a goal.', 'Show'),
  T('hud', 'h.ahead', 'Goal signs', true, 'Shows a sign when a ramp, rail or item you need is coming up, and counts along with you.', 'Show'),
  T('hud', 'h.live', 'Live board', true, 'Places and scores while you ride online.', 'Show'),
  T('hud', 'h.music', 'Now playing', true, 'Names the song when it changes.', 'Show'),
  P('access', 'text', 'Text size', '1', [['1', 'Normal'], ['1.15', 'Large'], ['1.3', 'Largest']], 'Makes all menu and display text bigger.', 'Reading'),
  T('access', 'contrast', 'High contrast', false, 'Plain solid panels and stronger outlines, no textures behind text.', 'Reading'),
  T('access', 'subtitles', 'Subtitles', true, 'Writes out what the driver says.', 'Reading'),
  P('access', 'subSize', 'Subtitle size', '1', [['1', 'Normal'], ['1.3', 'Large'], ['1.7', 'Largest']], 'How big the driver’s words are written.', 'Reading'),
  P('access', 'markers', 'Hazard markers', 'shape', [['off', 'Off'], ['shape', 'Shapes'], ['high', 'Bold shapes']], 'Warning shapes above hazards that do not depend on colour. On Storm Front they stand over the waves, for ramps and rails too.', 'Hazards and colours'),
  P('access', 'palette', 'Colour set', 'normal', [['normal', 'Standard'], ['rg', 'Red-green safe'], ['by', 'Blue-yellow safe']], 'Changes the display’s signal colours so they stay easy to tell apart.', 'Hazards and colours'),
  T('access', 'calm', 'Reduced motion', false, 'No camera shake, swooping or slow motion, and menus fade instead of slapping in.', 'Motion and light'),
  T('access', 'still', 'Still menus', false, 'Pages change at once, without the paint stroke, tilt or slap.', 'Motion and light'),
  T('access', 'noFlash', 'Reduced flashing', false, 'Softens lightning, white flashes and blinking lights.', 'Motion and light'),
  R('access', 'speed', 'Game speed', 1, 0.5, 1, 0.01, 'Slows the whole game down. Payouts stay the same.', pct, 'Pace'),
];
// A new switch in Quality (src/render/types.ts) shows up here by itself. Give it a proper line above when its look is final.
const NEW: Record<string, [string, string]> = { fog: ['Fog in the air', 'Real depth in mist and haze, with light falling through it.'], planar: ['Mirror reflections', 'Exact mirror images on calm water.'] };
for (const [k, high] of Object.entries(QUALITY.high)) if (k !== 'name' && !SETTINGS.some((s) => s.id === 'g.' + k)) {
  const all = Object.values(QUALITY).map((q) => (q as unknown as Record<string, unknown>)[k]), [name, help] = NEW[k] ?? [k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/ ./g, (c) => c.toLowerCase()), 'One more picture effect. Turn it down if the game stutters.'], at = SETTINGS.findLastIndex((s) => s.section === 'graphics') + 1;
  SETTINGS.splice(at, 0, typeof high === 'boolean' ? T('graphics', 'g.' + k, name, high, help, 'Shore and edges') : all.every((x) => Number.isInteger(x)) ? P('graphics', 'g.' + k, name, String(high), lvl('Off', 'Good', 'Full'), help, 'Shore and edges') : R('graphics', 'g.' + k, name, Number(high), 0.2, 1.5, 0.01, help, pct, 'Shore and edges'));
}
/** One plain sentence for each preset. */
export const PRESET_SAYS: Record<string, string> = { auto: 'Picks what your computer can hold, and eases off if a run gets too heavy.', low: 'Simple water and no shadows. For old or small computers.', medium: 'Shadows, sun rays and glow, with simpler water. For everyday laptops.', high: 'Full water, clouds and reflections. For most newer computers.', ultra: 'Everything on, and sharper. For strong graphics chips.', extreme: 'Every pixel drawn in full, the thickest shores and the longest view. For gaming computers such as an RTX 5060.', custom: 'Your own mix of the switches below.' };
/** One plain sentence for each play mode. */
export const MODE_SAYS: Record<string, string> = { game: 'The whole screen and as many pictures as this computer can draw. Close other heavy programs for the best result.', normal: '60 pictures a second, in the window as it is.', share: 'For a video or a call next to the game. 60 pictures a second, 30 while you use another window, and Automatic picks a lighter level. To keep riding while another window is in front, turn off the pause under Gameplay.' };
/** What else people call these. */
const WORDS: Record<string, string> = { preset: 'quality low medium high ultra extreme max rtx nvidia gaming performance faster', 'g.scale': 'resolution sharp blurry pixels upscaling performance', fullscreen: 'window full screen', play: 'gaming performance multitask multitasking background browser tv video stream fullscreen battery', fpsLimit: 'fps cap vsync framerate frames battery fan unlimited hz', brightness: 'dark gamma light calibration', fps: 'fps framerate counter performance', 'g.taa': 'anti-aliasing antialiasing jagged', 'g.ao': 'ambient occlusion', 'g.bloom': 'bloom', 'g.godRays': 'sun shafts', 'g.aerial': 'fog mist', 'g.foliage': 'grass vegetation', 'g.viewDist': 'draw distance', fov: 'fov zoom wide', shake: 'screen shake', motion: 'camera swing tilt motion sickness nausea', ramp: 'slowmo slow-mo', landHelp: 'assist easy difficulty', units: 'mph kmh knots speed', hints: 'button prompts help keys tutorial', replay: 'skip', autoPause: 'focus alt-tab background', countIn: 'countdown resume', day: 'time night', toggleGrabs: 'hold toggle', invertFlips: 'invert inverted y axis', mouse: 'cursor pointer', quiet: 'dnd silent busy friends messages invites chat notifications quiet', 'v.master': 'master volume mute sound audio loud quiet everything', 'v.music': 'songs soundtrack volume mute', 'v.engine': 'motor boat volume', 'v.effects': 'sound effects sfx splash volume', 'v.reward': 'points coins ding volume sfx', 'v.ambience': 'ambience nature wind birds rain volume', 'v.driver': 'earl randy nigel talk voice volume mute', 'v.rider': 'voice shouts volume', 'v.menu': 'clicks interface ui volume', lang: 'clean unhinged inappropriate wild swearing swear language profanity bad words kids', talk: 'chatter frequency', muteBlur: 'mute tab alt-tab background', hudAll: 'hud hide interface screenshot', hudSize: 'hud scale bigger', hudOpacity: 'hud transparency transparent', text: 'font bigger size letters read', contrast: 'readable', subtitles: 'captions text deaf', subSize: 'captions text bigger', markers: 'colour blind colorblind obstacles', palette: 'colour blind colorblind color deuteranopia protanopia', calm: 'motion sickness dizzy animation', still: 'animation transitions', noFlash: 'epilepsy photosensitive lightning strobe', speed: 'slower easier slow' };
for (const s of SETTINGS) s.find = `${WORDS[s.id] ?? ''} ${s.type === 'pick' ? s.options.map((o) => o[1]).join(' ') : ''}`;
export type Values = Record<string, boolean | number | string>;
export const setting = (id: string) => SETTINGS.find((s) => s.id === id)!;
export const DEFAULTS: Values = Object.fromEntries(SETTINGS.map((s) => [s.id, s.def]));
/** Stored values, with anything missing or invalid replaced by the default. */
export function readSettings(raw: Record<string, unknown>): Values {
  const out = { ...DEFAULTS };
  // Older saves: a driver who was switched off is a driver at volume 0, and the engine and the coins used to be part of the effects.
  raw = { ...raw }; if (typeof raw.speed === 'string') raw.speed = Number(raw.speed); if (typeof raw.fpsLimit === 'string') { const n = Number(raw.fpsLimit); if (Number.isFinite(n)) raw.fpsLimit = n || NO_LIMIT; else delete raw.fpsLimit; } /* it was a choice of four, with 0 for none */ if (raw.driverOn === false) raw['v.driver'] = 0; if (typeof raw['v.effects'] === 'number') { raw['v.engine'] ??= raw['v.effects']; raw['v.reward'] ??= raw['v.effects']; }
  for (const s of SETTINGS) {
    const v = raw[s.id];
    if (s.type === 'toggle' && typeof v === 'boolean') out[s.id] = v;
    if (s.type === 'range' && typeof v === 'number' && Number.isFinite(v)) out[s.id] = Math.min(s.max, Math.max(s.min, v));
    if (s.type === 'pick' && typeof v === 'string' && s.options.some((o) => o[0] === v)) out[s.id] = v;
  }
  return out;
}
const Q_KEYS = Object.keys(QUALITY.high).filter((k) => k !== 'name');
/** Writes a preset into the single graphics values. */
export function presetValues(from: QualityName | Quality): Values { const q = (typeof from === 'string' ? QUALITY[from] : from) as unknown as Record<string, number | boolean>, o: Values = {}; for (const k of Q_KEYS) o['g.' + k] = setting('g.' + k).type === 'pick' ? String(q[k]) : q[k]; return o; }
export function qualityFrom(v: Values, auto: QualityName | Quality): Quality {
  if (v.preset !== 'custom') { const p = v.preset === 'auto' ? auto : (v.preset as QualityName); return typeof p === 'string' ? QUALITY[p] : p; }
  const q = { ...QUALITY.high } as unknown as Record<string, unknown>; for (const k of Q_KEYS) { const x = v['g.' + k]; q[k] = typeof x === 'string' ? Number(x) : x; }
  return q as unknown as Quality;
}
