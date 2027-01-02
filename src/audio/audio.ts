// Sound front door. Owner: audio helper. Everyone else only calls these.
import type { View } from '../render/types.ts';
import type { Sim, SimEvent } from '../sim/rider.ts';
import { World } from '../sim/world.ts';
import type { LineTag } from '../data/lines.ts';
import { DRIVERS, type Line } from '../data/lines.ts';
import { Core, type Pack } from './core.ts';
import { Loops, FOILS } from './loops.ts';
import { Music } from './music.ts';
import { Director, RULES, type Lang } from './director.ts';
import { ENGINES, PIANO_ROOTS } from './synth.ts';
import { weatherWave } from '../data/weather.ts';
import { ALL, channelOf, EVENTS, FALLS, GAME, GRADES, NEAR, POWERS, RAILS, RAMPS, RIDES, RIDE_EXTRA, SHOWS, SOLIDS, UI, WEATHER, mapRail, type Layer, type Moment } from './soundmap.ts';
import { ride as rideDef, type RideId } from '../data/gear.ts';
import type { MapId } from '../data/maps.ts';
import type { PowerId } from '../sim/world.ts';
export type Bus = 'master' | 'music' | 'engine' | 'effects' | 'reward' | 'ambience' | 'driver' | 'rider' | 'menu';
export type UiSound = 'move' | 'ok' | 'back' | 'buy' | 'deny' | 'unlock' | 'tick' | 'stamp' | 'toggle' | 'slider' | 'tab' | 'open' | 'close' | 'equip' | 'type' | 'paint' | 'pin' | 'error';
export type DriverId = 'earl' | 'randy' | 'nigel';
/** How the driver talks: 'clean' no swearing, 'medium' some, 'wild' the Unhinged set (adults only). */
export type { Lang } from './director.ts';
export type RiderVoice = 'chill' | 'gruff' | 'bright' | 'bold' | 'squeaky' | 'posh';
export const RIDER_VOICE_NAMES: Record<RiderVoice, string> = { chill: 'Laid-back', gruff: 'Gruff', bright: 'Bright', bold: 'Bold', squeaky: 'Squeaky', posh: 'Posh' };
export type { Track } from './playlist.ts';
/** sim is optional; with it the driver can warn about hazards ahead and the engine knows the boat's real top speed. */
export interface RunSound { map: string; boat: string; ride: string; driver: DriverId; riderVoice: string; best: number; sim?: Sim }

const vol: Record<Bus, number> = { master: 0.9, music: 0.78, engine: 0.85, effects: 0.85, reward: 0.85, ambience: 0.75, driver: 0.95, rider: 0.8, menu: 0.8 };
const ECHO: Record<string, [number, number, number]> = { pine: [1.1, 0.22, 0.31], coral: [0.6, 0.08, 0], redrock: [2.2, 0.62, 0.24], neon: [1.2, 0.26, 0.19], glacier: [2.4, 0.42, 0.52], sunken: [1.5, 0.36, 0.13], storm: [0.7, 0.06, 0] };
const REMARK: Record<string, LineTag> = { rain: 'rain', sunshower: 'rain', downpour: 'rain', snow: 'snow', whiteout: 'snow', mist: 'fog', fog: 'fog', haze: 'fog', dust: 'wind', squall: 'squall', storm: 'squall' };
/** Living things too far away to be drawn: [moment, middle of its hours, how many hours either side]. */
const FAR: Record<string, [string, number, number][]> = { pine: [['owl', 0, 4.5], ['duck', 12, 6], ['eagle', 13, 5]], redrock: [['eagle', 13, 6]], glacier: [['seal', 13, 7], ['wolf', 0, 4], ['whale', 13, 9]], neon: [['horn', 0, 12], ['gull', 10, 5]], storm: [['horn', 0, 12]], sunken: [['duck', 11, 5], ['owl', 0, 4]], coral: [['gull', 12, 6.5], ['whale', 17, 4]] };
const CHORDS = [[48, 55, 64, 67, 71], [45, 52, 60, 64, 67], [41, 53, 57, 60, 64], [43, 50, 59, 62, 65]], SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];

let core: Core | null = null, loops: Loops | null = null, run: RunSound | null = null, paused = false, voicePack: Record<string, Promise<Pack | null>> = {}, riderBufs: Record<string, Record<string, AudioBuffer>> = {};
const music = new Music(), dir = new Director(); let subtitles = true;
let map = ''; let speech: { src: AudioBufferSourceNode; g: GainNode; at: number; end: number } | null = null, token = 0, talkEnd = 0;
// per-run memory
let lastSpin = 0, lastU = 0, lastBoatY = 0, lastBoatV = 0, creakT = 0, farT = 9, thunderT = 8, thunderOutside = -999, lastTrick = 0, fillerT = 12, fillers: LineTag[] = [], coinN = 0, coinT = -9, lastMult = 0, lastFlow = 0, saidRecord = false, under = 0, fallAt = -1, fallFly = 1, splashed = false, chord = 0, note = 0, cheerT = -9, wasWobble = 0, scanT = 0, lastHour = 12, airCheer = false, wasMode = 'water';
let railSkin = 'lograil', rampId = -1, lastPower: PowerId | null = null, vt = 0, pace = 1, slowCam = false, lostNow = false, cheerAt = -9, chasing = false, roarT = 5, kickT = -9, crowd: { kind: string; m: number; pan: number; at: number } | null = null; const nearT = new Map<string, number>();
const warned = new Set<number>(); let ferryHorn = -1;
const now = () => core?.c.currentTime ?? 0, rnd = Math.random, pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)], clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const getPack = (who: string) => (voicePack[who] ??= core!.pack('voice/' + who).catch(() => { delete voicePack[who]; return null; }));
/** Which recording pack holds a line: what everybody hears, the swearing versions, their clean twins, or one of four Unhinged parts. */
const packOf = (l: Line, id: string) => l.driver + (l.part ? '-wild-' + l.part : l.clean === null ? '' : id === l.id ? '-medium' : '-clean');
let wildLines: Promise<void> | null = null, ahead = 0;
/** The Unhinged words are only fetched by players who chose them. */
const loadWild = () => (wildLines ??= import('../data/lines-wild.ts').then((m) => dir.addWild(m.WILD_LINES), () => { wildLines = null; }));
/** Fetches this driver's recordings at this level one after the other, crashes first; stops when driver or level changes. */
async function fetchAhead() {
  if (!core?.live('driver') || !dir.on || !run) return; const mine = ++ahead, d = dir.driver; if (dir.lang === 'wild') await loadWild();
  for (const n of dir.lang === 'wild' ? [1, 2, 3, 4].map((i) => `${d}-wild-${i}`) : [`${d}-${dir.lang}`, d]) { if (mine !== ahead) return; if (!(await getPack(n)) && n.includes('-wild-')) dir.dropWild(d as DriverId, +n.slice(-1)); }
}
/** The short sounds, a few at a time, so that no picture is late while the menu is open. */
async function loadShots(k: Core) {
  try { const j = (await (await fetch(new URL('sfx/sfx.json', document.baseURI))).json()) as { shots: Record<string, [number, number, number]>; loops: Record<string, number> }; loops!.setLengths(j.loops);
    const b = await (await fetch(new URL('sfx/shots.pack', document.baseURI))).arrayBuffer(), l = Object.entries(j.shots);
    for (let i = 0; i < l.length; i += 12) await Promise.all(l.slice(i, i + 12).map(async ([n, [o, len]]) => { k.shots[n] = await k.c.decodeAudioData(b.slice(o, o + len)); }));
  } catch (e) { console.warn('sound effects missing', e); shots = null; }
}
let shots: Promise<void> | null = null, preparing: Promise<void> | null = null, asked = false; const todo: (() => void)[] = [];
/** Everything that is needed before the first sound, in pieces of a few milliseconds. The desk (core) only appears when all of it stands. */
{ let k: Core, l: Loops; todo.push(() => { k = new Core(vol); }); for (let i = 0; i < 4; i++) todo.push(() => k.addStrips(10)); todo.push(() => { l = new Loops(k); }, () => music.attach(k), () => { core = k; loops = l; for (const b of Object.keys(vol) as Bus[]) k.setVol(b, vol[b]); }); }
/** Builds what is still missing at once, for a run that cannot wait. */
function ready(): Core { while (todo.length) todo.shift()!(); return core!; }
const breath = () => new Promise<void>((ok) => { const w = globalThis as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }; if (w.requestIdleCallback && !asked) w.requestIdleCallback(() => ok(), { timeout: 300 }); else setTimeout(ok, 0); });
async function loadRider(voice: string) {
  if (riderBufs[voice] || !core) return; riderBufs[voice] = {}; const p = await getPack('rider'); if (!p) { delete riderBufs[voice]; return; }
  for (const id of Object.keys(p.idx)) if (id.startsWith(`rider_${voice}-`)) riderBufs[voice][id.slice(7 + voice.length)] = await core.clip(p, id)!;
}
/** The rider's own voice: pop, cheer, big, panic, scream, hit, up. */
function shout(kind: string, chance = 1, gain = 1, delay = 0) {
  if (!core?.live('rider') || !run || rnd() > chance || now() - cheerT < 1.1) return; const set = riderBufs[run.riderVoice]; if (!set) { void loadRider(run.riderVoice); return; }
  const n = Object.keys(set).filter((x) => x.startsWith(kind + '-')); if (!n.length) return; cheerT = now() + delay; core.shot(set[pick(n)], { bus: 'rider', gain, delay, echo: 0.45, rate: 0.98 + rnd() * 0.04 });
}
let meeting: { s: AudioBufferSourceNode; g: GainNode } | null = null, lastMeet = '';
const stopMeet = () => { if (meeting && core) { meeting.g.gain.setTargetAtTime(0, now(), 0.03); meeting.s.stop(now() + 0.15); meeting = null; } };
let heard: { s: AudioBufferSourceNode; g: GainNode } | null = null, heardVoice = '', heardId = '', heardAt = -9, heardN = 0;
const stopHeard = () => { if (heard && core) { heard.g.gain.setTargetAtTime(0, now(), 0.015); heard.s.stop(now() + 0.08); heard = null; } };
const hush = () => { if (speech && core) { speech.g.gain.setTargetAtTime(0, now(), 0.03); try { speech.src.stop(now() + 0.15); } catch { /* over */ } speech = null; } };
/** Ask the driver for a line on this subject. delay: seconds to wait, for timing the joke after the splash. */
function talk(tag: LineTag, delay = 0, sure = false) {
  if (!core || !map) return; const t = now(), p = dir.ask(tag, t, sure); if (!p) return;
  const c = core, mine = ++token; if (p.interrupt) hush(); dir.playing(t, delay + 3); // the real length follows
  // driver turned down to nothing: only the subtitle, no download, no decoding
  if (!c.live('driver')) { const sec = Math.min(4.5, 1 + p.text.length / 15); dir.playing(t + delay, sec); if (subtitles) setTimeout(() => { if (mine === token) audio.onSubtitle(p.text, DRIVERS[dir.driver].name, sec); }, delay * 1000); return; }
  void getPack(packOf(p.line, p.id)).then(async (pack) => {
    if (!pack && p.line.part) dir.dropWild(p.line.driver, p.line.part); const b = pack && (await c.clip(pack, p.id)); if (mine !== token) return; if (c.c.currentTime > t + delay + 2.5) { dir.playing(c.c.currentTime, 0); return; /* a slow download: the moment is gone */ } if (!b) { if (subtitles) audio.onSubtitle(p.text, DRIVERS[dir.driver].name, 2.5); return; } const at = Math.max(c.c.currentTime, t + delay);
    const s = c.c.createBufferSource(), g = c.c.createGain(); s.buffer = b; s.connect(g).connect(c.bus.driver); s.start(at); speech = { src: s, g, at, end: at + b.duration }; dir.playing(at, b.duration); talkEnd = at + b.duration; s.onended = () => { if (speech?.src === s) speech = null; g.disconnect(); };
    if (subtitles) setTimeout(() => { if (mine === token) audio.onSubtitle(p.text, DRIVERS[dir.driver].name, b.duration + 0.4); }, Math.max(0, (at - c.c.currentTime) * 1000));
  });
}
function key(midi: number, gain = 0.5, delay = 0) { if (!core) return; let r = 0; for (let i = 1; i < PIANO_ROOTS.length; i++) if (Math.abs(PIANO_ROOTS[i] - midi) < Math.abs(PIANO_ROOTS[r] - midi)) r = i; core.shot('piano' + PIANO_ROOTS[r], { gain, rate: 2 ** ((midi - PIANO_ROOTS[r]) / 12), delay, pan: (midi - 64) / 60, echo: 0.5 }); }
const strum = (g: number, step = 0.022) => CHORDS[chord].forEach((m, i) => key(m, g * (i ? 0.8 : 1), i * step));
const COIN = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21], cls = () => { try { return rideDef(run!.ride as RideId).cls; } catch { return 'board' as const; } };
const tryT: Partial<Record<Bus, number>> = {};
const lastTake = new Map<Layer, number>(), HALF = 2 ** (1 / 12), STEP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
type Bus1 = Exclude<Bus, 'master'>; const CH = new Map<Moment, Bus1>([...ALL].map(([n, m]) => [m, channelOf(n)]));
/** Plays a moment of the sound map. k: strength 0..1. */
function play(m: Moment | undefined, k = 0.5, pan = 0, rate = 1, gain = 1, delay = 0) { if (m?.play) layers(m.play, k, pan, rate, CH.get(m), gain, delay); }
function layers(list: readonly Layer[], k = 0.5, pan = 0, rate = 1, bus: Bus1 = 'effects', gain = 1, delay = 0) {
  if (!core?.live(bus)) return;
  for (const l of list) {
    if (l.min !== undefined && k < l.min) continue; let i = 0; if (l.s.length > 1) { const p = lastTake.get(l) ?? -1; i = Math.floor(rnd() * (l.s.length - (p >= 0 ? 1 : 0))); if (p >= 0 && i >= p) i++; lastTake.set(l, i); }
    core.shot(l.s[i], { bus, gain: gain * (l.g + (l.k ?? 0) * k), rate: rate * (l.r ?? 1) * (1 - (l.rk ?? 0) * k) * (1 + (l.j ?? 0) * (rnd() * 2 - 1)), pan, delay: delay + (l.d ?? 0), low: l.low, echo: l.echo ?? (bus === 'menu' ? 0 : 0.3), dur: l.dur });
  }
}

/** The push of air under a big jump, once per jump. */
function kick(p: number) { if (now() - kickT < 0.5) return; kickT = now(); play(GAME.kick, p); }

export const audio = {
  /** Call while the game loads: builds the mixing desk in small pieces, without a sound. Opening the sound device takes a browser 0.2 to 6 s in which the page stands still; asking for the list of devices first makes it do that in the background. */
  prepare(): Promise<void> {
    return (preparing ??= (async () => {
      try { await Promise.race([navigator.mediaDevices?.enumerateDevices(), new Promise((ok) => setTimeout(ok, 4000))]); } catch { /* this browser does not tell; the desk is built all the same */ }
      while (todo.length) { await breath(); todo.shift()?.(); }
    })());
  },
  /** Call when the title is on screen: fetches the short sounds. */
  warm(): Promise<void> { return this.prepare().then(() => (shots ??= loadShots(ready()))); },
  /** Call from the first key press or click. Only wakes what prepare() built; when that is not done yet, the sound follows as soon as it is. */
  /** The browser lets sound out. */ get running(): boolean { return core?.c.state === 'running'; },
  unlock(): Promise<void> {
    if (!asked) { asked = true; const again = () => { if (core?.c.state === 'running') for (const e of ['keydown', 'pointerdown']) removeEventListener(e, again, true); else core?.wake(); }; for (const e of ['keydown', 'pointerdown']) addEventListener(e, again, true); /* Safari only listens to a press itself */ }
    const wake = () => { core!.wake(); setTimeout(() => music.wake(), 0); }; if (core) { wake(); return this.warm(); } return this.prepare().then(() => { wake(); return this.warm(); });
  },
  /** Call at the start of every run, restarts included. */
  startRun(r: RunSound): void {
    stopMeet(); run = r = { ...r, riderVoice: r.riderVoice in RIDER_VOICE_NAMES ? r.riderVoice : 'chill' }; const k = ready(); if (!k.awake) void this.unlock(); if (dir.driver !== r.driver) { token++; hush(); } dir.driver = r.driver; map = r.map; warned.clear(); ferryHorn = -1; // a joke about the last fall may finish over the new start
    k.place(...(ECHO[r.map] ?? ECHO.pine)); loops!.start(r.map, r.boat, r.ride); void fetchAhead(); if (k.live('rider') && !riderBufs[r.riderVoice]) void loadRider(r.riderVoice);
    lastSpin = 0; creakT = 1; farT = 6 + rnd() * 10; thunderT = 4 + rnd() * 6; lastTrick = now(); fillerT = 11 + rnd() * 8; lastMult = 0; saidRecord = false; under = 0; fallAt = -1; chord = 0; note = 0; lastHour = -1; airCheer = false; wasMode = 'water';
    fillers = []; const later = () => { if (run === r) talk('start', 0, true); }; setTimeout(later, 900); play(GAME.runstart); lastPower = null; slowCam = false; pace = 1; rampId = -1; crowd = null; chasing = false; lostNow = false;
  },
  /** Call when leaving a run for a menu, not at the fall itself: the splash and the driver's joke come after it. A line being spoken finishes. */
  stopRun(): void { run = null; loops?.stop(); under = 0; if (core) { if (!paused) core.muffle(0); music.mix(0, false, 0, false, paused); } },
  update(v: View, score: { score: number; combo: number; mult: number }): void {
    if (!core || !run || core.c.state !== 'running' || paused) { if (core) music.mix(0, false, 0, now() < talkEnd, paused); return; }
    const k = core, t = now(), r = v.rider, dt = Math.min(0.1, v.dt), sim = run.sim, pick2 = r.power === 'slowmo';
    // slow motion: the pick-up, or the camera easing time at the top of a big trick
    const ts = v.time > vt ? v.dt / (v.time - vt) : 1; vt = v.time; pace = ts > pace ? ts : pace + (ts - pace) * 0.004; const ramp = r.mode === 'air' && ts < pace * 0.86, slowmo = pick2 || ts < pace * 0.8;
    if (ramp && !slowCam) { slowCam = true; play(GAME.slowin); } else if (slowCam && (ts > pace * 0.9 || r.mode !== 'air')) { slowCam = false; if (r.mode === 'air') play(GAME.slowout); }
    // head under water: from the splash until the rider comes back up
    if (r.mode === 'fall') { const f = r.fallT; if (fallAt < 0) { fallAt = t; splashed = false; fallFly = sim ? Math.max(0.3, (2 * sim.fallV.y) / 10.6) : 0.75; }
      if (!splashed && f >= fallFly) { splashed = true; play(GAME.splash, 1); if (crowd && t - crowd.at < 2) play(GAME.ooh, 0.5, crowd.pan, 1, 1 - crowd.m / 90, 0.6); }
      const d = f - fallFly; under = d > 0.06 && d < 1.25 ? Math.min(1, under + dt * 9) : Math.max(0, under - dt * 2.6);
    } else { fallAt = -1; under = Math.max(0, under - dt * 4); }
    k.muffle(Math.max(under, slowmo ? 0.4 : 0), t < talkEnd && !!speech && speech.at <= t); music.mix(under, slowmo, r.flow, t < talkEnd && !!speech, false); loops!.seed = sim?.world.seed ?? 0; loops!.update(v, sim?.tun.vTop ?? 20, Math.min(pick2 ? 0.62 : 1, Math.max(0.35, ts / pace)));
    // turning in the air: one swish per half turn
    const turn = Math.floor(Math.abs(r.yaw) / Math.PI + 0.25) + Math.floor((Math.abs(r.flip) / Math.PI) * 0.5 + 0.35);
    if (r.mode === 'air') { if (turn > lastSpin) { play(GAME.turn, Math.min(1, turn / 6), rnd() * 0.6 - 0.3, 1 + Math.min(0.5, turn * 0.07)); if (run.ride === 'piano') key(SCALE[note++ % SCALE.length], 0.5); }
      if (!airCheer && r.airT > 1.0) { airCheer = true; shout('big', 0.4, 0.9); } } else airCheer = false;
    lastSpin = r.mode === 'air' ? turn : 0;
    // rope: creaks when the pull changes under load
    if (r.mode !== 'fall' && (creakT -= dt * (0.25 + r.tension * r.tension * 1.6)) <= 0) { creakT = 0.7 + rnd() * 1.5; if (r.tension > 0.35) k.shot('creak' + (1 + Math.floor(rnd() * 4)), { gain: 0.12 + 0.3 * clamp(r.tension), rate: 0.8 + rnd() * 0.5, low: 5200, pan: clamp(-r.u * 0.03, -0.4, 0.4) }); }
    // the boat's hull meeting a wave
    if (dt > 0.001) { const y = v.boat.pos.y, vy = (y - lastBoatY) / dt; if (lastBoatV < -0.55 && vy - lastBoatV > 0.16 && vy > lastBoatV) { const h = clamp(-lastBoatV / 4); if (rnd() < 0.25 + h) k.shot(pick(['slapA', 'slapB', 'drop1', 'splashMid1', 'splashMid3']), { bus: 'engine', gain: 0.3 + h * 0.9, rate: 0.5 + rnd() * 0.2, low: 2400, pan: clamp(-r.u * 0.02, -0.3, 0.3) }); lastBoatV = 0; } else lastBoatV = vy; lastBoatY = y; }
    if (Math.sign(r.u) !== Math.sign(lastU) && r.mode === 'water' && Math.abs(r.vu) > 5) play(GAME.wake, clamp(Math.abs(r.vu) / 12)); lastU = r.u;
    if (r.wobble > 0.4 && wasWobble <= 0.4) { shout('panic', 0.5); play(GAME.wobble, r.wobble); } wasWobble = r.wobble;
    if (r.mode !== wasMode) wasMode = r.mode;
    // up a ramp
    if (sim && r.mode === 'water') { let on = -1; for (const f of sim.world.features) { if (f.d > sim.d + 9) break; if (f.kind === 'ramp' && Math.abs(sim.u - f.u) < f.w / 2 && sim.d > f.d - f.len / 2 && sim.d < f.d + f.len / 2) { on = f.id; if (on !== rampId) { play(RAMPS[f.skin as keyof typeof RAMPS] ?? RAMPS.wood, 0.5, 0, 0.8 + v.speed * 0.012, FOILS.has(run.ride) ? 0.25 : 1); } break; } } rampId = on; }
    // power-ups running out
    if (r.power !== lastPower) { if (lastPower && !r.power && r.mode !== 'fall') play(POWERS[lastPower].off); lastPower = r.power as PowerId | null; }
    // far away: birds of prey, ice, ships, thunder
    if ((farT -= dt) <= 0) { farT = 14 + rnd() * 24; const f = FAR[run.map]; if (f?.length) { const [n, h, w] = pick(f), away = Math.abs(((v.hour - h + 36) % 24) - 12); if (away <= w) play(NEAR[n], 0.5, rnd() * 1.6 - 0.8, 1, 0.7); } }
    if (/storm|squall|drylightning|downpour/.test(v.weather) && t - thunderOutside > 60 && (thunderT -= dt * (0.25 + weatherWave(v.boat.d))) <= 0) { thunderT = 9 + rnd() * 18; this.thunder(0.3 + rnd() * 0.7, false); }
    // showpieces that roar while they are near, the monster roaring on
    if (sim && loops) for (const f of sim.world.features) { if (f.d > sim.d + 150) break; if (f.kind === 'show' && f.skin === 'waterfall') this.near('waterfall', Math.abs(f.d - sim.d), 0); }
    if (chasing && (roarT -= dt) <= 0) { roarT = 5 + rnd() * 5; this.cue('monster:roar', 0.6, rnd() - 0.5); }
    // combo paid out
    if (score.mult > lastMult) { if (score.mult > 1) play(GAME.step, 0.5, 0, HALF ** STEP[Math.min(STEP.length - 1, score.mult - 2)], 1, 0.12); }
    else if (score.mult === 0 && lastMult > 0) { if (lostNow) { if (lastMult > 1) play(GAME.lost); } else if (lastMult > 1 && r.mode !== 'fall') play(GAME.bank, clamp(lastMult / 10)); } lastMult = score.mult; lostNow = false;
    if (r.flow >= 0.999 && lastFlow < 0.999) play(GAME.flowfull); lastFlow = r.flow;
    if (!saidRecord && run.best > 0 && score.score > run.best) { saidRecord = true; play(GAME.record); talk('record', 0.5); }
    // the driver fills silences and looks ahead
    if (r.mode === 'water' && (scanT -= dt) <= 0) { scanT = 0.12; if (sim) this.lookAhead(sim); }
    if ((fillerT -= dt) <= 0) { fillerT = 9 + rnd() * 9; if (!fillers.length) fillers = this.remarks(v); const idle = t - lastTrick > 13 && r.mode === 'water' && !r.surface && !(score.mult > 0); talk(idle && rnd() < 0.7 ? 'idle' : (fillers.splice(Math.floor(rnd() * fillers.length), 1)[0] ?? 'idle')); }
    if (lastHour >= 0 && lastHour < 20.6 && v.hour >= 20.6) talk('night'); lastHour = v.hour;
  },
  /** Things worth a remark on this map right now. */
  remarks(v: View): LineTag[] { const o: LineTag[] = [('map:' + run!.map) as LineTag], w = REMARK[v.weather], h = v.hour; if (w) o.push(w); if (h > 20.6 || h < 5) o.push('night'); else if ((h > 17.2 && h < 20) || (h > 5.4 && h < 7.2)) o.push('golden'); return o.filter((x) => RULES[x]); },
  lookAhead(sim: Sim): void {
    if (sim.mode !== 'water' || sim.invuln > 0) return;
    for (const f of sim.world.features) { if (f.d > sim.d + sim.speed * 4.5) break; if (f.skin === 'ferry' && !f.done && f.d > sim.d + sim.speed * 2 && ferryHorn !== f.id) { ferryHorn = f.id; play(NEAR.horn, 0.8, clamp((World.offsetAt(f, sim.bd) - sim.u) * 0.02, -0.7, 0.7), 1.25, 1.3); } } // the ferry gives one blast before it crosses
    for (const f of sim.world.features) { if (f.d > sim.d + sim.speed * 3) break; if (f.kind !== 'solid' || f.done || warned.has(f.id)) continue; const s = (f.d - sim.d) / Math.max(5, sim.speed); if (s < 1.5) continue;
      const at = World.offsetAt(f, f.d + sim.bd - sim.d), du = at - (sim.u + sim.vu * Math.min(0.5, s * 0.3)); if (Math.abs(du) > f.r + 1.5) continue; warned.add(f.id); talk(Math.abs(du) < 0.6 ? 'hazard' : du < 0 ? 'hazardL' : 'hazardR'); return; }
  },
  event(e: SimEvent, v: View): void {
    if (!core || !run) return; const r = v.rider, piano = run.ride === 'piano', foil = FOILS.has(run.ride), t = now(), pan = clamp(r.u * 0.02, -0.3, 0.3), M = EVENTS[e.t], sim = run.sim;
    switch (e.t) {
      case 'pop': { const p = clamp((e.v - 2) / 9); play(M, p, pan, 1, foil ? 0.55 : 1); if (e.v > 7) kick(p); shout('pop', 0.25 + p * 0.3, 0.8); if (piano) { chord = (chord + 1) % 4; note = Math.floor(rnd() * 3); strum(0.35 + p * 0.25); } break; }
      case 'takeoff': { const p = clamp(e.v / 9); play(M, p); if (e.v > 8) kick(p); break; }
      case 'land': { const a = e.trick, h = clamp(a.height / 6), bad = a.grade === 'sketchy', named = !!(a.spin || a.flip || a.grabs.length || a.sig), big = !!a.sig || a.air > 2 || a.height > 5; if (!foil) play(M, h, pan); play(RIDES[cls()], h, pan); play(RIDE_EXTRA[run.ride], h, pan, 1, 0.5 + h * 0.5); if (a.sig && !bad) play(GAME.siglanded);
        if (a.grade !== 'perfect' || named) play(GRADES[a.grade]); if (bad) lostNow = true; if (piano) { if (bad) { key(48, 0.6); key(49, 0.6); key(54, 0.6); key(55, 0.5); } else { strum(0.55, 0.035); key(CHORDS[chord][2] + 24, 0.45, 0.2); } }
        if (named) lastTrick = t; if (big && !bad && crowd && t - crowd.at < 2 && t - cheerAt > 6) { cheerAt = t; play(GAME.cheer, h, crowd.pan, 1, 1.1 - crowd.m / 90, 0.25); }
        if (bad) { talk('sketchy', 0.25); break; }
        if (a.sig) { talk('signature', 0.2); shout('big', 0.8, 1, 0.1); } else { if (lastMult >= 5) talk('combo', 0.2); else if (a.air > 1.75 || a.height > 4.2) talk('bigair', 0.2); else if (a.grade === 'perfect' && named) talk('perfect', 0.2); if (named && (a.grade === 'perfect' || a.air > 1.3)) shout('cheer', 0.45 + v.rider.flow * 0.2, 0.95, 0.12); } break; }
      case 'surface': lastTrick = t; play(M); if (piano) key(SCALE[note++ % SCALE.length], 0.4); break;
      case 'railon': lastTrick = t; railSkin = sim?.rail?.skin ?? mapRail[run.map as MapId]; loops!.setRail(railSkin); play(RAILS[railSkin as keyof typeof RAILS], 0.5, pan); if (piano) for (let i = 0; i < 8; i++) key(SCALE[i], 0.3, i * 0.05); break;
      case 'railoff': layers(RAILS[railSkin as keyof typeof RAILS].off, 0.5, pan); if (e.fell) lostNow = true; else if (e.time > 0.7) talk('rail', 0.15); break;
      case 'grab': play(M); if (piano) { const c = CHORDS[chord]; key(c[2] + 12, 0.45); key(c[3] + 12, 0.45, 0.04); } break;
      case 'pass': play(M); if (piano) CHORDS[chord].forEach((m, i) => key(m + 12, 0.35, i * 0.06)); break;
      case 'sig': play(M); if (piano) for (let i = 0; i < 13; i++) key(SCALE[i], 0.4, i * 0.045); break;
      case 'coin': coinN = t - coinT < 1.1 ? Math.min(COIN.length - 1, coinN + 1) : 0; coinT = t; play(M, 0.5, 0, HALF ** COIN[coinN] * 0.84); break;
      case 'power': play(POWERS[e.id].on); talk('power', 0.3); break;
      case 'secret': play(M); talk('secret', 1); break;
      case 'show': play(SHOWS[e.id], 0.5, 0, 1); talk('show', 0.4); break;
      case 'near': play(M, clamp((1.35 - e.gap) / 1.35), r.vu > 0 ? -0.6 : 0.6); shout('panic', 0.3, 0.8, 0.08); talk('nearmiss', 0.35); break;
      case 'nosig': play(M); break;
      case 'bump': play(M, clamp(e.v / 5), e.side * 0.4); break;
      case 'shield': play(M); talk('shield', 0.4); break;
      case 'smash': play(M); talk('smash', 0.4); break;
      case 'saved': play(M); talk('saved', 0.2); shout('cheer', 0.3, 0.8, 0.1); break;
      case 'fall': { const fly = sim ? Math.max(0.3, (2 * sim.fallV.y) / 10.6) : 0.75; cheerT = -9; if (e.why === 'solid') { play(SOLIDS[e.skin as keyof typeof SOLIDS] ?? SOLIDS.rock, 1, pan); shout('hit', 1, 1); } else { play(FALLS[e.why], 0.8); shout('scream', 0.85, 0.95); } if (piano) { for (const m of [36, 37, 42, 43, 48]) key(m, 0.6); for (let i = 0; i < 9; i++) key(84 - i * 5, 0.3, 0.1 + i * 0.05); }
        talk(('fall:' + e.why) as LineTag, fly + 0.35); break; }
      case 'respawn': lastTrick = t; play(M); shout('up', 0.5, 0.9, 0.2); talk('respawn', 0.9); break;
      case 'monster': this.cue('monster:' + e.phase); roarT = 5; chasing = e.phase === 'chase'; if (e.phase !== 'end') talk(e.phase === 'chase' ? 'monsterfight' : 'monster', 1.2); break;
      default: play(M);
    }
  },
  /** Any moment of src/audio/soundmap.ts by name: 'goal', 'game:replayin', 'event:breach', 'show:slot', 'monster:roar', 'near:duck' ... strength 0..1, pan -1..1. */
  cue(name: string, strength = 0.5, pan = 0): void { const id = ALL.has(name) ? name : ALL.has('game:' + name) ? 'game:' + name : 'event:' + name, m = ALL.get(id); if (!m) { console.warn('no sound called', name); return; } play(m, strength, pan); },
  /** The nearest campfire, bar, crowd, market, waterfall, moored boats, gulls, ducks, seals ... beside the river. Call every frame (or a few times a second) while it is within reach. */
  near(kind: string, metres: number, pan = 0): void {
    if (!core || !loops || !run || paused) return; const m = NEAR[kind], t = now(); if (!m || metres > m.reach) return; if (kind === 'crowd' || kind === 'bar') { if (!crowd || t - crowd.at > 1 || metres < crowd.m) crowd = { kind, m: metres, pan, at: t }; else if (crowd.kind === kind) { crowd.m = metres; crowd.pan = pan; crowd.at = t; } }
    if (m.loop) { loops.place(kind, metres, pan); return; } if (t < (nearT.get(kind) ?? 0)) return; nearT.set(kind, t + 2.5 + rnd() * 6); play(m, 0.5, pan, 1, (1 - metres / m.reach) * 1.4);
  },
  /** A lightning strike you drew: near 0 (horizon) to 1 (overhead). Stops the built-in random thunder. */
  thunder(near: number, outside = true): void { if (!core) return; if (outside) thunderOutside = now(); const d = outside ? (1 - near) * 2.6 : 0; if (near > 0.55) { core.shot(WEATHER.lightning.play![0].s[Math.floor(rnd() * 3)], { bus: 'ambience', gain: 0.5 + near * 0.8, rate: 0.85 + rnd() * 0.25, delay: d, pan: rnd() - 0.5, echo: 0.6, low: 2500 + near * 14000 }); } else core.shot(pick(['thunderFar', 'thunder3', 'thunder1']), { bus: 'ambience', gain: 0.6 + near, rate: 0.7 + rnd() * 0.25, delay: d, pan: rnd() * 1.4 - 0.7, low: 1500, echo: 0.8 }); },
  /** Things the simulation does not know: 'record', 'goal', 'monster', 'monsterfight', 'rareevent', 'mapname', 'night'... Any tag from data/lines.ts works. */
  say(tag: string): void { const k = tag === 'mapname' ? 'map:' + map : tag; if (k in RULES) talk(k as LineTag); },
  ui(s: UiSound): void { play(UI[s], 0.5, 0, 1); },
/** v: 0..1, the slider's percent / 100. Even steps to the ear (10 dB per halving); 0 is silent and stops all work for that channel. */
  setVolume(b: Bus, v: number): void { vol[b] = clamp(v); core?.setVol(b, vol[b]); if (b === 'driver' && !vol[b]) hush(); },
  /** Plays one typical sound of a channel at its present volume, for the sliders in the settings; works in menus and while paused. A sound still running is left alone: it follows the slider. */
  tryOut(b: Bus): void {
    if (!core?.live(b)) return; const k = core, t = now(), o = { trial: true, echo: 0 }; if (t < (tryT[b] ?? 0)) return; const hold = (x: number) => { tryT[b] = t + x; };
    if (b === 'engine') { hold(1.9); loops!.sample((ENGINES[run?.boat ?? 'skiff'] ?? ENGINES.skiff).loop, 'engine', 1.8, 1.2); } else if (b === 'ambience') { hold(2.6); loops!.sample('gulls', 'ambience', 2.5); }
    else if (b === 'effects') { hold(0.7); k.shot(pick(['slapA', 'slapD', 'slapE']), { ...o, bus: b, gain: 0.7 }); k.shot(pick(['splashMid1', 'splashMid2']), { ...o, bus: b, gain: 0.8 }); } else if (b === 'reward') { hold(0.6); [0, 4, 7].forEach((n, i) => k.shot('marimba', { ...o, bus: b, gain: 0.45, rate: HALF ** (n + 7), delay: i * 0.08 })); k.shot('coinBright', { ...o, bus: b, gain: 0.4 }); }
    else if (b === 'menu') { hold(0.25); play(UI.ok); } else if (b === 'rider') { hold(1); const v = run?.riderVoice ?? 'chill'; void loadRider(v).then(() => { const set = riderBufs[v]; if (set?.['cheer-1'] ?? Object.values(set ?? {})[0]) k.shot(set['cheer-1'] ?? Object.values(set)[0], { ...o, bus: b, gain: 1 }); }); }
    else if (b === 'driver') { if (speech && t < talkEnd) return; hold(4); const l = pick(dir.lines('perfect')), id = l.clean && dir.lang === 'clean' ? l.id + 'c' : l.id; void getPack(packOf(l, id)).then(async (p) => { const x = p && (await k.clip(p, id)); if (x) { hold(x.duration); k.shot(x, { ...o, bus: b, gain: 1 }); } }); }
    else if (b === 'music') { if (music.playing) return; hold(4); music.play(); setTimeout(() => music.pause(), 4000); /* already playing: the slider is heard at once */ } else { hold(1); play(UI.unlock); }
  },
  /** One cheer in a rider's voice, for the creator: call it when a voice is picked or only highlighted. The one before it stops; the click right after a highlight does not start it again. Works in menus and while paused. */
  hearVoice(v: string): void {
    const c = core, voice = v in RIDER_VOICE_NAMES ? v : 'chill'; if (!c?.live('rider') || (heardVoice === voice && now() - heardAt < 0.7)) return; heardVoice = voice; heardAt = now(); const mine = ++heardN; stopHeard();
    void getPack('rider').then(async (p) => {
      const ids = p ? Object.keys(p.idx).filter((x) => x.startsWith(`rider_${voice}-cheer-`) && x !== heardId) : []; if (!ids.length || mine !== heardN) return; heardId = pick(ids); const b = await c.clip(p!, heardId); if (!b || mine !== heardN) return;
      const s = c.c.createBufferSource(), g = c.c.createGain(); s.buffer = b; s.connect(g).connect(c.trial.rider); s.start(); heard = { s, g }; s.onended = () => { if (heard?.s === s) heard = null; };
    });
  },
  /** A driver introduces himself with one short line at the chosen language level, also one who is not unlocked or loaded yet. Stops whoever was talking. For menus; works while paused. */
  meet(who: DriverId): void {
    const mine = ++token; hush(); stopMeet(); talkEnd = 0; if (!core || !dir.on) return; const c = core;
    void (dir.lang === 'wild' ? loadWild() : Promise.resolve()).then(async () => {
      const all = dir.lines('start', who), rude = all.filter((l) => l.clean !== null), l = pick((rude.length && !lastMeet.startsWith(who) ? rude : all).filter((x) => x.id !== lastMeet)) ?? all[0], id = l.clean && dir.lang === 'clean' ? l.id + 'c' : l.id, text = id === l.id ? l.text : l.clean!; lastMeet = l.id;
      const p = c.live('driver') ? await getPack(packOf(l, id)) : null, b = p && (await c.clip(p, id)); if (mine !== token) return;
      if (!p && l.part && c.live('driver')) { dir.dropWild(who, l.part); audio.meet(who); return; }
      if (subtitles) audio.onSubtitle(text, DRIVERS[who].name, b ? b.duration + 0.4 : 2.5); if (!b) return;
      const s = c.c.createBufferSource(), g = c.c.createGain(); s.buffer = b; s.connect(g).connect(c.trial.driver); s.start(); meeting = { s, g }; s.onended = () => { if (meeting?.s === s) meeting = null; };
    });
  },
  setPaused(p: boolean): void { paused = p; if (core) { core.hush(p); music.mix(0, false, 0, false, p); } },
  /** frequency 0 (big moments only) to 1 (chatterbox); 0.5 is normal. */
  setDriver(o: { on: boolean; /** wins over clean */ lang?: Lang; clean?: boolean; frequency: number; subtitles: boolean }): void {
    const lang = o.lang ?? (o.clean === false ? 'medium' : 'clean'), other = lang !== dir.lang; dir.on = o.on; dir.lang = lang; dir.frequency = clamp(o.frequency); subtitles = o.subtitles;
    if (!o.on || other) { token++; hush(); } if (lang === 'wild') void loadWild(); if (other) void fetchAhead();
  },
  onSubtitle: (_text: string, _who: string, _seconds: number): void => {},
  /** For checks: a tap on the final mix. watch: called for every one-shot. */
  tap(watch: Core['watch'] = null): { ctx: AudioContext; node: AudioNode; bus: Record<Bus, GainNode>; trial: Record<Bus, GainNode> } | null { if (core) core.watch = watch; return core ? { ctx: core.c, node: core.out, bus: core.bus, trial: core.trial } : null; },
  /** The music player: see music.ts for what the menus may call. */
  music,
};
