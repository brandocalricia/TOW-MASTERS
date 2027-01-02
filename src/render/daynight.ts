// The clock's effect on the world: where sun and moon stand, how bright and how warm, weather and each map's own look.
import * as THREE from 'three/webgpu';
import type { MapDef, MapId } from '../data/maps.ts';
import { smoothstep } from '../core/rng.ts';
import { G } from './shared.ts';
import { sunThrough } from './atmos.ts';
import { SUN_PATH } from '../data/daylight.ts';
import { BREEZE, GUSTY, gust, weatherRise, weatherWave } from '../data/weather.ts';

/** lat, decl: degrees. noon: clock time of the highest sun. face: where the sun stands at the map's signature hour, degrees right of straight ahead. */
export interface SkyDef {
  lat: number; decl: number; noon: number; face: number; faceHour?: number; haze: number; fog: number; fogH: number; ground: [number, number, number];
  /** drifting fog banks: density per metre at the water, height in metres; their colour; light from lamps inside them at night */ bank: [number, number]; bankTint: [number, number, number]; lamp: [number, number, number];
  rays: number; city: number; aurora: number; moonLag: number;
  /** grade: gain per channel, shadow tint, saturation, contrast */
  gain: [number, number, number]; lift: [number, number, number]; sat: number; con: number;
}
export const SKY: Record<MapId, SkyDef> = {
  pine: { ...SUN_PATH.pine, face: 24, haze: 1.5, fog: 0.00016, fogH: 150, ground: [0.05, 0.075, 0.07], rays: 1.35, city: 0, aurora: 0, moonLag: 2.2, gain: [1.03, 1, 0.965], lift: [-0.002, 0.001, 0.005], sat: 1.12, con: 1.06, bank: [0.0018, 6.5], bankTint: [0.94, 1, 1.07], lamp: [0.05, 0.025, 0.008] },
  coral: { ...SUN_PATH.coral, face: 38, haze: 0.9, fog: 0.00007, fogH: 220, ground: [0.03, 0.13, 0.15], rays: 0.9, city: 0, aurora: 0, moonLag: 1.6, gain: [1.01, 1.01, 0.99], lift: [-0.002, 0.002, 0.004], sat: 1.18, con: 1.04, bank: [0.00012, 20], bankTint: [1, 1, 1], lamp: [0.02, 0.01, 0.004] },
  redrock: { ...SUN_PATH.redrock, face: 32, haze: 1.9, fog: 0.00012, fogH: 260, ground: [0.2, 0.1, 0.055], rays: 2.2, city: 0, aurora: 0, moonLag: 2.6, gain: [1.05, 1, 0.94], lift: [0.003, 0, 0.002], sat: 1.12, con: 1.08, bank: [0.0009, 45], bankTint: [1.12, 0.86, 0.62], lamp: [0.03, 0.015, 0.005] },
  neon: { ...SUN_PATH.neon, face: -20, faceHour: 18, haze: 2.3, fog: 0.00026, fogH: 160, ground: [0.045, 0.05, 0.06], rays: 1, city: 1, aurora: 0, moonLag: 2.8, gain: [1, 0.99, 1.03], lift: [0.001, -0.001, 0.007], sat: 1.14, con: 1.08, bank: [0.00075, 14], bankTint: [0.95, 0.97, 1.05], lamp: [0.1, 0.045, 0.09] },
  glacier: { ...SUN_PATH.glacier, face: 26, haze: 0.8, fog: 0.00011, fogH: 200, ground: [0.2, 0.27, 0.31], rays: 1, city: 0, aurora: 1, moonLag: 1.4, gain: [0.98, 1, 1.03], lift: [-0.002, 0.001, 0.007], sat: 1.06, con: 1.06, bank: [0.0011, 26], bankTint: [0.98, 1, 1.04], lamp: [0, 0, 0] },
  sunken: { ...SUN_PATH.sunken, face: 40, haze: 3, fog: 0.00042, fogH: 110, ground: [0.055, 0.085, 0.06], rays: 1.9, city: 0, aurora: 0, moonLag: 2, gain: [1.02, 1.01, 0.95], lift: [-0.001, 0.003, 0.002], sat: 1.1, con: 1.04, bank: [0.0014, 22], bankTint: [1.03, 1, 0.9], lamp: [0.02, 0.02, 0.01] },
  storm: { ...SUN_PATH.storm, face: 22, haze: 1.7, fog: 0.00028, fogH: 300, ground: [0.035, 0.055, 0.065], rays: 1.2, city: 0, aurora: 0, moonLag: 2, gain: [0.98, 1, 1.02], lift: [-0.002, 0.001, 0.005], sat: 0.98, con: 1.1, bank: [0.0014, 11], bankTint: [0.97, 1, 1.02], lamp: [0.03, 0.022, 0.012] },
};

/** cover 0..1 share of the sky, base and thick in km, dense: how solid, cirrus 0..1, gloom 0..1 grey closed sky, sun: share of direct light left on average. */
export interface Weather { cover: number; base: number; thick: number; dense: number; cirrus: number; gloom: number; sun: number; fog: number; haze: number; rain: number; snow: number; wet: number; wind: number; tint: [number, number, number]; sat: number; bolts: number; bow: number; rays: number }
const W = (o: Partial<Weather>): Weather => ({ cover: 0.3, base: 1.55, thick: 1.5, dense: 1, cirrus: 0.5, gloom: 0, sun: 1, fog: 1, haze: 1, rain: 0, snow: 0, wet: 0, wind: 1, tint: [1, 1, 1], sat: 1, bolts: 0, bow: 0, rays: 1, ...o });
/** Every weather at its strongest. The numbers are held down by tools/hazard-contrast.ts <port> <map> off - <weather>: what one can hit must stand out 2.5 seconds ahead. */
export const WEATHER: Record<string, Weather> = {
  clear: W({}),
  mist: W({ rays: 1.5, cover: 0.52, base: 0.9, thick: 0.7, dense: 0.7, cirrus: 0.3, gloom: 0.25, sun: 0.75, fog: 8, haze: 2, wet: 0.35, wind: 0.4, tint: [1.02, 1.01, 1], sat: 0.94 }),
  rain: W({ rays: 1.2, cover: 0.93, base: 0.85, thick: 1.8, dense: 1.2, cirrus: 0, gloom: 0.8, sun: 0.14, fog: 2.8, haze: 1.6, rain: 0.6, wet: 1, wind: 1.6, tint: [0.96, 0.99, 1.02], sat: 0.92 }),
  sunshower: W({ rays: 1.5, cover: 0.56, base: 0.9, thick: 2.2, dense: 1.1, cirrus: 0.2, gloom: 0.12, sun: 0.85, fog: 2.2, rain: 0.4, wet: 0.8, wind: 1.4, bow: 1 }),
  swell: W({ cover: 0.34, base: 0.9, thick: 1.4, cirrus: 0.8, wind: 1.8 }),
  dust: W({ rays: 1.2, cover: 0.25, cirrus: 0.6, gloom: 0.3, sun: 0.6, fog: 11, haze: 6, wind: 2.4, tint: [1.12, 0.92, 0.7], sat: 0.95 }),
  drylightning: W({ rays: 1.6, cover: 0.72, base: 1.9, thick: 3, dense: 1.3, cirrus: 0.4, gloom: 0.45, sun: 0.45, fog: 1.6, haze: 1.4, wind: 1.9, tint: [1.02, 0.98, 0.98], bolts: 0.5 }),
  fog: W({ rays: 1.3, cover: 0.8, base: 0.35, thick: 0.5, dense: 0.7, cirrus: 0, gloom: 0.6, sun: 0.35, fog: 13, haze: 2.5, wet: 0.7, wind: 0.3, sat: 0.92 }),
  snow: W({ rays: 0.9, cover: 0.9, base: 0.7, thick: 1.2, dense: 0.8, cirrus: 0, gloom: 0.7, sun: 0.22, fog: 14, haze: 1.5, snow: 0.55, wind: 1, tint: [1, 1, 1.02], sat: 0.9 }),
  whiteout: W({ rays: 0.5, cover: 1, base: 0.4, thick: 1.5, dense: 0.9, cirrus: 0, gloom: 0.78, sun: 0.18, fog: 95, haze: 2, snow: 1, wind: 3, tint: [1.05, 1.06, 1.08], sat: 0.87 }),
  haze: W({ rays: 1.4, cover: 0.3, base: 1.1, thick: 1.2, cirrus: 0.4, gloom: 0.12, sun: 0.85, fog: 5, haze: 4, wind: 0.4, tint: [1.04, 1.01, 0.94] }),
  downpour: W({ rays: 0.8, cover: 0.97, base: 0.6, thick: 2.4, dense: 1.4, cirrus: 0, gloom: 0.86, sun: 0.1, fog: 3.4, haze: 1.5, rain: 1, wet: 1, wind: 1.8, tint: [0.95, 0.99, 0.99], sat: 0.9 }),
  storm: W({ rays: 1.6, cover: 0.92, base: 0.65, thick: 3.6, dense: 1.6, cirrus: 0, gloom: 0.74, sun: 0.18, fog: 2.2, haze: 1.3, rain: 0.9, wet: 1, wind: 3.4, tint: [0.94, 1, 1.02], sat: 0.93, bolts: 1 }),
  squall: W({ rays: 0.8, cover: 0.98, base: 0.5, thick: 3, dense: 1.6, cirrus: 0, gloom: 0.76, sun: 0.17, fog: 2.6, haze: 1.3, rain: 1, wet: 1, wind: 4, tint: [0.94, 0.99, 1.02], sat: 0.94, bolts: 0.6 }),
  eye: W({ rays: 1.5, cover: 0.42, base: 0.9, thick: 3.8, dense: 1.4, cirrus: 0.7, gloom: 0.1, sun: 0.95, fog: 2, wet: 0.4, wind: 1.2, bolts: 0.15 }),
};
const KEYS = (Object.keys(WEATHER.clear) as (keyof Weather)[]).filter((k) => k !== 'tint'), mix = (a: number, b: number, k: number) => a + (b - a) * k;
/**
 * The weather `f` as it is at one moment of a ride. wave, rise, blow: 0..1 from data/weather.ts. At wave = rise = 1 it is the weather of the table above, and nothing that
 * hides hazards ever goes beyond it; only wind and lightning do. At 0 it can still be told what is coming: light rain, thin fog, a cloud cover that is not closed yet.
 */
export function grow(f: Weather, o: Weather, wave: number, rise: number, blow: number, gusty: { wind: number; fog: number }) {
  const both = rise * 0.7 + wave * 0.3, thick = rise * 0.3 + wave * 0.7, cover = 0.3 + (f.cover - 0.3) * 0.6;
  o.cover = mix(cover, f.cover, rise); o.base = f.base; o.thick = mix(1.5 + (f.thick - 1.5) * 0.4, f.thick, rise); o.dense = mix(1 + (f.dense - 1) * 0.4, f.dense, both); o.cirrus = f.cirrus;
  o.gloom = f.gloom * mix(0.45, 1, both); o.sun = 1 + (f.sun - 1) * mix(0.55, 1, both); o.haze = f.haze ** mix(0.55, 1, rise);
  o.fog = f.fog ** mix(0.5, 1, thick) * (1 - gusty.fog * (1 - blow) * mix(0.4, 1, thick));
  o.rain = f.rain * mix(0.28, 1, thick); o.snow = f.snow * mix(0.28, 1, thick); o.wet = f.wet * mix(0.5, 1, rise); o.wind = f.wind * mix(0.55, 1.1, wave * 0.6 + rise * 0.4) * (1 + gusty.wind * (blow - 0.45));
  for (let i = 0; i < 3; i++) o.tint[i] = mix(1, f.tint[i], mix(0.5, 1, rise)); o.sat = mix(1, f.sat, mix(0.5, 1, both)); o.bolts = f.bolts * mix(0.25, 1.25, wave); o.bow = f.bow * mix(0.65, 1, wave); o.rays = mix(1, f.rays, mix(0.5, 1, rise));
}

const R = Math.PI / 180, SUN = 5.6, Y = new THREE.Vector3(0, 1, 0);
/** Height and compass direction of the sun, then turned so the map's signature hour has the light where the picture wants it. */
function solar(out: THREE.Vector3, lat: number, decl: number, hourAngle: number, turn: number) {
  const sl = Math.sin(lat * R), cl = Math.cos(lat * R), sd = Math.sin(decl * R), cd = Math.cos(decl * R), H = hourAngle * R, sy = sl * sd + cl * cd * Math.cos(H);
  const az = Math.atan2(Math.sin(H) * cd, Math.cos(H) * sl * cd - sd * cl) + turn, ch = Math.sqrt(Math.max(0, 1 - sy * sy));
  return out.set(Math.sin(az) * ch, sy, -Math.cos(az) * ch);
}

/** Everything the sky, clouds and post passes read. All values move continuously with the clock. */
export class DayNight {
  /** clock shown on screen; follows the game clock, or glides to it in 1.5 s after a jump */
  hour = 12; sun = new THREE.Vector3(); moon = new THREE.Vector3(); stars = new THREE.Quaternion(); /** the weather of this moment */ w: Weather = W({ tint: [1, 1, 1] }); /** the same at its full strength */ private full = W({ tint: [1, 1, 1] }); private to: Weather = WEATHER.clear; private from = W({ tint: [1, 1, 1] }); private gusty = BREEZE; private wave = 1; private rise = 1; private blow = 0.45; private mix = 1;
  sunTop = new THREE.Color(); moonTop = new THREE.Color(); cloudDir = new THREE.Vector3(0, 1, 0); cloudLight = new THREE.Color(); cirrusLight = new THREE.Color(); cirrusDir = new THREE.Vector3(0, 1, 0); private lit = [this.cloudLight, this.cirrusLight];
  night = 0; starsOn = 0; key = 0.18; evMin = 0.3; evMax = 6; haze = 1; def: SkyDef = SKY.pine; fading = 0;
  /** fog banks right now: density per metre, height */ bank = 0; bankH = 10;
  gain = new THREE.Vector3(1, 1, 1); lift = new THREE.Vector3(); sat = 1; con = 1;
  private a = 12; private turn = 0; private c = new THREE.Color(); private q = new THREE.Quaternion(); private pole = new THREE.Vector3(); private boltIn = 6; private boltT = 9; private ready = false;

  setMap(m: MapDef) {
    const s = this.def = SKY[m.id], v = this.pole, at = s.faceHour ?? m.startHour; solar(v, s.lat, s.decl, (at - s.noon) * 15, 0); this.turn = s.face * R - Math.atan2(v.x, -v.z); this.ready = false;
  }
  setWeather(id: string, instant = false) {
    const t = WEATHER[id] ?? WEATHER.clear; if (t === this.to && !instant) return;
    const w = this.full as any, f = this.from as any; for (const k of KEYS) f[k] = w[k]; for (let i = 0; i < 3; i++) this.from.tint[i] = this.full.tint[i];
    this.to = t; this.gusty = GUSTY[id] ?? BREEZE; this.mix = instant ? 1 : 0; this.blend();
  }
  /** Tests and pictures: holds wave, rise and gust at this strength. */ pin: number | null = null;
  /** Where the boat is on its course decides how strong the weather is. Call before update(). */
  ride(d: number, seed: number) { const p = this.pin; this.wave = p ?? weatherWave(d); this.rise = p ?? weatherRise(d); this.blow = p ?? gust(d, seed); }
  private blend() {
    const k = this.mix * this.mix * (3 - 2 * this.mix), o = this.full as any, f = this.from as any, t = this.to as any;
    for (const n of KEYS) o[n] = f[n] + (t[n] - f[n]) * k; for (let i = 0; i < 3; i++) o.tint[i] = f.tint[i] + (t.tint[i] - f.tint[i]) * k;
  }
  setHour(h: number, instant = false) { if (instant) { this.hour = this.a = h; this.fading = 0; } else { this.a = this.hour; this.fading = 1; } }
  /** Lightning flash now. */
  strike(near = Math.random()) { this.boltT = 0; this.struck++; this.boltNear = near; }
  /** Counts the strikes, and how close the last one was (0 horizon, 1 overhead), for the thunder. */
  struck = 0; boltNear = 0;

  update(dt: number, clock: number) {
    if (!this.ready) { this.setHour(clock, true); this.ready = true; }
    let gap = clock - this.hour; gap -= Math.round(gap / 24) * 24;
    if (this.fading <= 0 && Math.abs(gap) > 0.12) this.setHour(clock);
    if (this.fading > 0) { this.fading = Math.max(0, this.fading - dt / 1.5); let d = clock - this.a; d -= Math.round(d / 24) * 24; const k = 1 - this.fading; this.hour = (this.a + d * k * k * (3 - 2 * k) + 24) % 24; } else this.hour = clock;
    if (this.mix < 1) { this.mix = Math.min(1, this.mix + dt / 5); this.blend(); }
    grow(this.full, this.w, this.wave, this.rise, this.blow, this.gusty);
    const w = this.w, s = this.def, H = (this.hour - s.noon) * 15, sun = solar(this.sun, s.lat, s.decl, H, this.turn), moon = solar(this.moon, s.lat, Math.max(6, -s.decl + 8), H + 180 - s.moonLag * 15, this.turn), y = sun.y, c = this.c;
    this.pole.set(-Math.sin(this.turn) * Math.cos(s.lat * R), Math.sin(s.lat * R), Math.cos(this.turn) * Math.cos(s.lat * R));
    this.stars.setFromAxisAngle(this.pole, -H * R).multiply(this.q.setFromUnitVectors(Y, this.pole));
    
    const night = this.night = smoothstep(0.02, -0.16, y); this.starsOn = smoothstep(-0.07, -0.2, y); this.haze = s.haze * w.haze * (1 - 0.35 * night);
    // sun: physical until it sets, then the twilight glow is lifted so dusk stays a show before night takes over
    const dip = Math.max(0, -y), lift = Math.min(14, 1 + 540 * dip * dip) * smoothstep(-0.33, -0.2, y); this.sunTop.setRGB(SUN, SUN * 0.985, SUN * 0.95).multiplyScalar(lift * (1 - 0.35 * w.gloom));
    const moonUp = smoothstep(-0.02, 0.1, moon.y), moonIn = smoothstep(-0.09, -0.17, y); this.moonTop.setRGB(0.6, 0.78, 1).multiplyScalar(0.17 * moonUp * smoothstep(0, -0.17, y));
    // the one light: the sun fades out under the horizon before the moon fades in
    const L = G.sunDir.value, C = G.sunColor.value;
    if (y > -0.07) { L.copy(sun); sunThrough(C, 0.02, y, this.haze).multiplyScalar(SUN); } else { L.copy(moon); C.setRGB(0.6, 0.76, 1).multiplyScalar(0.36 * moonUp * moonIn); }
    C.multiplyScalar(w.sun); if (L.y < 0.035) { L.y = 0.035; L.normalize(); } // shadows never run to infinity
    // clouds stand higher, so they are lit longer
    if (y > -0.1) {
      const k = SUN * (1 + 12 * dip) * smoothstep(-0.1, -0.05, y), kl = k * smoothstep(-0.075, 0, y);
      this.cloudDir.copy(sun); sunThrough(this.cloudLight, 2, y, this.haze * 0.7).multiplyScalar(kl); this.cirrusDir.copy(sun); sunThrough(this.cirrusLight, 9, y, 1).multiplyScalar(k);
    } else { this.cloudDir.copy(moon); this.cloudLight.setRGB(0.6, 0.76, 1).multiplyScalar(0.19 * moonUp * smoothstep(-0.1, -0.17, y)); this.cirrusDir.copy(moon); this.cirrusLight.copy(this.cloudLight); }
    this.cloudLight.multiplyScalar(1 - 0.4 * w.gloom); /* heavy weather: the clouds themselves turn dark */ for (const l of this.lit) { const g = l.r * 0.3 + l.g * 0.55 + l.b * 0.15; l.r += (g - l.r) * 0.22; l.g += (g - l.g) * 0.22; l.b += (g * 1.1 - l.b) * 0.22; } // light bounces inside a cloud and loses some colour
    // lightning: a double flash
    this.boltIn -= dt * w.bolts; if (this.boltIn < 0) { this.boltIn = 5 + Math.random() * 9; this.strike(); }
    this.boltT += dt; const bt = this.boltT; G.flash.value = (G.flashAmt.value as number) * (bt < 0.9 ? Math.max(Math.exp(-bt * 16), bt > 0.13 ? 0.75 * Math.exp(-(bt - 0.13) * 9) : 0) : 0);
    c.setRGB(0.75, 0.85, 1).multiplyScalar(G.flash.value * (1.15 - 0.75 * night)); this.cloudLight.add(c);
    G.trueSunDir.value.copy(sun); G.moonDir.value.copy(moon); G.night.value = night; G.wet.value = w.wet; G.rain.value = w.rain; G.snow.value = w.snow; G.wind.value.set(0.8, 0.4).multiplyScalar(w.wind); G.drift.value.addScaledVector(G.wind.value, dt); G.cloudCover.value = w.cover;
    G.fogDensity.value = s.fog * w.fog; G.fogHeight.value = s.fogH; G.veil.value = 0.5 + 0.5 * Math.min(1, Math.max(w.gloom / 0.7, Math.log(Math.max(1, w.fog)) / 2.5)); G.fogTint.value.setRGB(w.tint[0], w.tint[1], w.tint[2]);
    G.rays.value = s.rays * w.rays * (y > -0.07 ? 0.4 + 0.75 * smoothstep(0.75, 0.2, y) : 0.42);
    // fog banks: pine and sunken steam in the morning, harbour and storm mist is thickest at night
    const h = this.hour, dawn = smoothstep(3.5, 5.5, h) * smoothstep(11, 8, h), id = s === SKY.pine || s === SKY.sunken ? 0.16 + 1.04 * dawn + 0.35 * night : s === SKY.neon || s === SKY.storm ? 0.6 + 0.4 * night : 0.75;
    this.bank = s.bank[0] * id * Math.min(2.2, 0.6 + 0.4 * Math.sqrt(w.fog)); this.bankH = s.bank[1] * (1 + 0.15 * Math.min(6, w.fog - 1));
    // camera and grade
    const dusk = smoothstep(0.3, 0.02, y) * smoothstep(-0.2, -0.02, y); this.key = 0.235 - 0.15 * smoothstep(-0.07, -0.22, y) - 0.035 * w.gloom * (1 - night); this.evMin = 0.28 + 1.2 * night; this.evMax = (1 + 0.9 * w.gloom) * (1.9 + 3.6 * night + 1.6 * dusk + 7 * smoothstep(-0.05, -0.13, y) * smoothstep(-0.24, -0.15, y)); // under a closed sky the eye opens further and sees harder edges, so nothing drowns in grey; the eye opens furthest between the last of the sun and the moon
    const red = s === SKY.redrock ? smoothstep(0.1, 0.03, y) * smoothstep(-0.26, -0.16, y) : 0; this.key += 0.035 * red; this.evMax *= 1 + 0.9 * red; /* red light on red rock leaves no other colour: less of it, and the eye opens a little */
    this.gain.set(s.gain[0] + 0.03 * dusk - 0.03 * night - 0.03 * red, s.gain[1] + 0.02 * red, s.gain[2] - 0.02 * dusk + 0.05 * night + 0.025 * red); this.lift.set(s.lift[0], s.lift[1], s.lift[2] + 0.004 * night); this.sat = 1.1 * s.sat * w.sat * (1 + 0.06 * dusk - 0.1 * night - 0.24 * red); this.con = (1.17 - 0.1 * Math.max(dusk, night)) * s.con * (1 + 0.23 * w.gloom);
  }
}
