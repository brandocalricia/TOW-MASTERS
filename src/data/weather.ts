// How the weather of a ride grows. It starts calm, thickens over the first kilometres and comes in waves with short breathers, on the same
// curve of tension that sends the hazards. Everything here depends on the distance alone (and on the course's seed for the gusts), never on the
// clock, so riders of one course meet the same weather at the same place. Only picture and sound read it: the sea the simulation rides on stays.
import { clamp, smoothstep } from '../core/rng.ts'; import { intensity } from '../sim/world.ts';

/** Half a wave of tension in metres. Two places this far apart are at opposite ends of a wave, so their mean is the slow rise without the waves. */
const HALF_WAVE = 88 * Math.PI, LOW = 0.12, SPAN = 1.03;
const pressure = (d: number) => clamp((intensity(d) - LOW) / SPAN, 0, 1);
/** 0..1: how hard the weather blows at this distance. In waves; the breathers get shorter than the waves. */
export const weatherWave = (d: number) => pressure(d) ** 0.7;
/** 0..1: how far the weather has built up. Rises slowly and stays, for things that cannot come and go within seconds: clouds, wet ground. */
export const weatherRise = (d: number) => clamp((pressure(d) + pressure(d + HALF_WAVE)) / 1.5, 0, 1) ** 0.7;
/** 0..1: gusts, some 90 to 160 m apart, at places of their own on every course. */
export function gust(d: number, seed: number): number {
  const s = (seed % 997) * 0.71, a = 0.5 + 0.5 * Math.sin(d / 21 + s + 1.4 * Math.sin(d / 53 + s * 1.7)), b = 0.5 + 0.5 * Math.sin(d / 34 + s * 2.3); return smoothstep(0.12, 0.9, a * 0.7 + b * 0.3);
}
/** How gusty each weather is: share of the wind and of the fog that comes and goes. Missing: a light breeze. */
export const GUSTY: Record<string, { wind: number; fog: number }> = {
  whiteout: { wind: 0.85, fog: 0.52 }, storm: { wind: 0.7, fog: 0.5 }, squall: { wind: 0.85, fog: 0.5 }, dust: { wind: 0.6, fog: 0.4 }, drylightning: { wind: 0.5, fog: 0 }, snow: { wind: 0.4, fog: 0.25 }, downpour: { wind: 0.4, fog: 0.15 }, rain: { wind: 0.35, fog: 0.1 }, swell: { wind: 0.4, fog: 0 }, eye: { wind: 0.3, fog: 0 },
};
export const BREEZE = { wind: 0.2, fog: 0 };
