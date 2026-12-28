// Sound front door. Owner: audio helper. Everyone else only calls these.
import type { View } from '../render/types.ts';
import type { Sim, SimEvent } from '../sim/rider.ts';
import { World } from '../sim/world.ts';
import type { LineTag } from '../data/lines.ts';
import { DRIVERS } from '../data/lines.ts';
import { Core, type Pack } from './core.ts';
import { Loops, FOILS } from './loops.ts';
import { Music } from './music.ts';
import { Director, RULES } from './director.ts';
import { makeShots, pianoNote, PIANO_ROOTS } from './synth.ts';
export type Bus = 'master' | 'music' | 'effects' | 'ambience' | 'driver' | 'rider' | 'menu';
export type UiSound = 'move' | 'ok' | 'back' | 'buy' | 'deny' | 'unlock' | 'tick' | 'stamp' | 'toggle' | 'slider' | 'tab' | 'open' | 'close' | 'equip' | 'type' | 'paint' | 'pin' | 'error';
export type DriverId = 'earl' | 'roxy' | 'nigel';
export type RiderVoice = 'chill' | 'gruff' | 'bright' | 'bold';
export const RIDER_VOICE_NAMES: Record<RiderVoice, string> = { chill: 'Laid-back', gruff: 'Gruff', bright: 'Bright', bold: 'Bold' };
export interface Track { id: string; genre: string; file: string; artist: string; title: string; licence: string; source: string; on?: boolean }
/** sim is optional; with it the driver can warn about hazards ahead and the engine knows the boat's real top speed. */
export interface RunSound { map: string; boat: string; ride: string; driver: DriverId; riderVoice: string; best: number; sim?: Sim }

const vol: Record<Bus, number> = { master: 0.9, music: 0.78, effects: 0.85, ambience: 0.75, driver: 0.95, rider: 0.8, menu: 0.8 };
const ECHO: Record<string, [number, number, number]> = { pine: [1.1, 0.22, 0.31], coral: [0.6, 0.08, 0], redrock: [2.2, 0.62, 0.24], neon: [1.2, 0.26, 0.19], glacier: [2.4, 0.42, 0.52], sunken: [1.5, 0.36, 0.13], storm: [0.7, 0.06, 0] };
const METAL = new Set(['redrock', 'neon', 'sunken']), WEATHER: Record<string, LineTag> = { rain: 'rain', sunshower: 'rain', downpour: 'rain', snow: 'snow', whiteout: 'snow', mist: 'fog', fog: 'fog', haze: 'fog', dust: 'wind', squall: 'squall', storm: 'squall' };
const FAR: Record<string, [string, number, number][]> = { pine: [['loon', 0.3, 17], ['eagle', 0.1, 8]], redrock: [['eagle', 0.3, 7]], glacier: [['ice', 0.55, 0], ['eagle', 0.14, 9]], neon: [['horn1', 0.35, 0], ['horn2', 0.22, 0]], storm: [['horn1', 0.2, 0]], sunken: [], coral: [['horn2', 0.1, 9]] };
const CHORDS = [[48, 55, 64, 67, 71], [45, 52, 60, 64, 67], [41, 53, 57, 60, 64], [43, 50, 59, 62, 65]], SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];

let core: Core | null = null, loops: Loops | null = null, starting: Promise<void> | null = null, run: RunSound | null = null, paused = false, voicePack: Record<string, Promise<Pack | null>> = {}, riderBufs: Record<string, Record<string, AudioBuffer>> = {};
const music = new Music(), dir = new Director(); let subtitles = true;
let map = ''; let speech: { src: AudioBufferSourceNode; g: GainNode; end: number } | null = null, token = 0, talkEnd = 0;
// per-run memory
let lastSpin = 0, lastU = 0, lastBoatY = 0, lastBoatV = 0, creakT = 0, farT = 9, thunderT = 8, thunderOutside = -999, lastTrick = 0, fillerT = 12, fillers: LineTag[] = [], coinN = 0, coinT = -9, lastMult = 0, lastFlow = 0, saidRecord = false, under = 0, fallAt = -1, fallFly = 1, splashed = false, chord = 0, note = 0, cheerT = -9, wasWobble = 0, scanT = 0, lastHour = 12, airCheer = false, wasMode = 'water';
const warned = new Set<number>(); const pianoBufs: AudioBuffer[] = [];
const now = () => core?.c.currentTime ?? 0, rnd = Math.random, pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)], clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const getPack = (who: string) => (voicePack[who] ??= core!.pack('voice/' + who).catch(() => { delete voicePack[who]; return null; }));
async function loadShots(k: Core) {
  Object.assign(k.shots, makeShots(k));
  try { const j = (await (await fetch(new URL('sfx/sfx.json', document.baseURI))).json()) as { shots: Record<string, [number, number, number]>; loops: Record<string, number> }; loops!.setLengths(j.loops);
    const b = await (await fetch(new URL('sfx/shots.pack', document.baseURI))).arrayBuffer(); await Promise.all(Object.entries(j.shots).map(async ([n, [o, l]]) => { k.shots[n] = await k.c.decodeAudioData(b.slice(o, o + l)); }));
  } catch (e) { console.warn('sound effects missing', e); }
}
async function loadRider(voice: string) {
  if (riderBufs[voice] || !core) return; riderBufs[voice] = {}; const p = await getPack('rider'); if (!p) { delete riderBufs[voice]; return; }
  for (const id of Object.keys(p.idx)) if (id.startsWith(`rider_${voice}-`)) riderBufs[voice][id.slice(7 + voice.length)] = await core.clip(p, id)!;
}
/** The rider's own voice: pop, cheer, big, panic, scream, hit, up. */
function shout(kind: string, chance = 1, gain = 1, delay = 0) {
  if (!core || !run || rnd() > chance || now() - cheerT < 1.1) return; const set = riderBufs[run.riderVoice] ?? riderBufs.chill; if (!set) return;
  const n = Object.keys(set).filter((x) => x.startsWith(kind + '-')); if (!n.length) return; cheerT = now() + delay; core.shot(set[pick(n)], { bus: 'rider', gain, delay, echo: 0.45, rate: 0.98 + rnd() * 0.04 });
}
const hush = () => { if (speech && core) { speech.g.gain.setTargetAtTime(0, now(), 0.03); try { speech.src.stop(now() + 0.15); } catch { /* over */ } speech = null; } };
/** Ask the driver for a line on this subject. delay: seconds to wait, for timing the joke after the splash. */
function talk(tag: LineTag, delay = 0, sure = false) {
  if (!core || !map) return; const t = now(), p = dir.ask(tag, t, sure); if (!p) return;
  const c = core, mine = ++token; if (p.interrupt) hush(); dir.playing(t, delay + 3); // the real length follows
  void getPack(dir.driver).then(async (pack) => {
    const b = pack && (await c.clip(pack, p.id)); if (mine !== token) return; if (!b) { if (subtitles) audio.onSubtitle(p.text, DRIVERS[dir.driver].name, 2.5); return; } const at = Math.max(c.c.currentTime, t + delay);
    const s = c.c.createBufferSource(), g = c.c.createGain(); s.buffer = b; s.connect(g).connect(c.bus.driver); s.start(at); speech = { src: s, g, end: at + b.duration }; dir.playing(at, b.duration); talkEnd = at + b.duration; s.onended = () => { if (speech?.src === s) speech = null; g.disconnect(); };
    if (subtitles) setTimeout(() => { if (mine === token) audio.onSubtitle(p.text, DRIVERS[dir.driver].name, b.duration + 0.4); }, Math.max(0, (at - c.c.currentTime) * 1000));
  });
}
function key(midi: number, gain = 0.5, delay = 0) { if (!core || !pianoBufs.length) return; let r = 0; for (let i = 1; i < PIANO_ROOTS.length; i++) if (Math.abs(PIANO_ROOTS[i] - midi) < Math.abs(PIANO_ROOTS[r] - midi)) r = i; const b = pianoBufs[r]; if (b) core.shot(b, { gain, rate: 2 ** ((midi - PIANO_ROOTS[r]) / 12), delay, pan: (midi - 64) / 60, echo: 0.5 }); }
const strum = (g: number, step = 0.022) => CHORDS[chord].forEach((m, i) => key(m, g * (i ? 0.8 : 1), i * step));
function splash(size: number, pan = 0) { const k = core!; if (size > 0.7) { k.shot(pick(['splashBig1', 'splashBig2', 'splashBig3']), { gain: 0.75 + size * 0.35, rate: 0.85 + rnd() * 0.2, pan }); k.shot('hull', { gain: 0.6 * size }); } else if (size > 0.3) k.shot(pick(['splashMid1', 'splashMid2', 'splashMid3']), { gain: 0.35 + size * 0.7, rate: 0.9 + rnd() * 0.25, pan }); else k.shot(pick(['splashSmall1', 'splashSmall2']), { gain: 0.3 + size, rate: 0.95 + rnd() * 0.3, pan }); }

export const audio = {
  /** Call from the first key press or click. */
  async unlock(): Promise<void> {
    if (starting) { if (core && core.c.state !== 'running') void core.c.resume(); return starting; }
    core = new Core(vol); loops = new Loops(core); music.attach(core); void core.c.resume();
    return (starting = loadShots(core));
  },
  /** Call at the start of every run, restarts included. */
  startRun(r: RunSound): void {
    run = r = { ...r, riderVoice: r.riderVoice in RIDER_VOICE_NAMES ? r.riderVoice : 'chill' }; if (!core) { void this.unlock(); } const k = core!; if (dir.driver !== r.driver) { token++; hush(); } dir.driver = r.driver; map = r.map; warned.clear(); // a joke about the last fall may finish over the new start
    k.place(...(ECHO[r.map] ?? ECHO.pine)); loops!.start(r.map, r.boat, r.ride); void getPack(r.driver); if (!riderBufs[r.riderVoice]) void loadRider(r.riderVoice);
    if (r.ride === 'piano' && !pianoBufs.length) PIANO_ROOTS.forEach((m, i) => setTimeout(() => { pianoBufs[i] = pianoNote(k, m); }, 30 * i));
    lastSpin = 0; creakT = 1; farT = 6 + rnd() * 10; thunderT = 4 + rnd() * 6; lastTrick = now(); fillerT = 11 + rnd() * 8; lastMult = 0; saidRecord = false; under = 0; fallAt = -1; chord = 0; note = 0; lastHour = -1; airCheer = false; wasMode = 'water';
    fillers = []; const later = () => { if (run === r) talk('start', 0, true); }; setTimeout(later, 900);
  },
  /** Call when leaving a run for a menu, not at the fall itself: the splash and the driver's joke come after it. A line being spoken finishes. */
  stopRun(): void { run = null; loops?.stop(); under = 0; if (core) { if (!paused) core.muffle(0); music.mix(0, false, 0, false, paused); } },
  update(v: View, score: { score: number; combo: number; mult: number }): void {
    if (!core || !run || core.c.state !== 'running' || paused) { if (core) music.mix(0, false, 0, now() < talkEnd, paused); return; }
    const k = core, t = now(), r = v.rider, dt = Math.min(0.1, v.dt), slowmo = r.power === 'slowmo', sim = run.sim;
    // head under water: from the splash until the rider comes back up
    if (r.mode === 'fall') { const f = r.fallT; if (fallAt < 0) { fallAt = t; splashed = false; fallFly = sim ? Math.max(0.3, (2 * sim.fallV.y) / 10.6) : 0.75; }
      if (!splashed && f >= fallFly) { splashed = true; splash(1, 0); k.shot('slap1', { gain: 0.8, rate: 0.8 }); k.shot('splashMid2', { gain: 0.5, delay: 0.35, rate: 0.8 }); k.shot('splashSmall2', { gain: 0.4, delay: 0.9 }); }
      const d = f - fallFly; under = d > 0.06 && d < 1.25 ? Math.min(1, under + dt * 9) : Math.max(0, under - dt * 2.6);
    } else { fallAt = -1; under = Math.max(0, under - dt * 4); }
    k.muffle(Math.max(under, slowmo ? 0.4 : 0)); music.mix(under, slowmo, r.flow, t < talkEnd && !!speech, false); loops!.update(v, sim?.tun.vTop ?? 20, slowmo);
    // turning in the air: one swish per half turn
    const turn = Math.floor(Math.abs(r.yaw) / Math.PI + 0.25) + Math.floor((Math.abs(r.flip) / Math.PI) * 0.5 + 0.35);
    if (r.mode === 'air') { if (turn > lastSpin) { k.shot(pick(['whoosh1', 'whoosh2', 'whoosh3']), { gain: 0.32 + turn * 0.05, rate: 0.82 + Math.min(0.5, turn * 0.07), pan: rnd() * 0.6 - 0.3 }); if (run.ride === 'piano') key(SCALE[note++ % SCALE.length], 0.5); }
      if (!airCheer && r.airT > 1.0) { airCheer = true; shout('big', 0.4, 0.9); } } else airCheer = false;
    lastSpin = r.mode === 'air' ? turn : 0;
    // rope: creaks when the pull changes under load
    if (r.mode !== 'fall' && (creakT -= dt * (0.25 + r.tension * r.tension * 1.6)) <= 0) { creakT = 0.7 + rnd() * 1.5; if (r.tension > 0.35) k.shot('creak' + (1 + Math.floor(rnd() * 4)), { gain: 0.12 + 0.3 * clamp(r.tension), rate: 0.8 + rnd() * 0.5, low: 5200, pan: clamp(-r.u * 0.03, -0.4, 0.4) }); }
    // the boat's hull meeting a wave
    if (dt > 0) { const y = v.boat.pos.y, vy = (y - lastBoatY) / dt; if (lastBoatV < -0.55 && vy - lastBoatV > 0.16 && vy > lastBoatV) { const h = clamp(-lastBoatV / 4); if (rnd() < 0.25 + h) k.shot('hull', { gain: 0.25 + h * 0.9, rate: 0.75 + rnd() * 0.4, low: 2600, pan: clamp(-r.u * 0.02, -0.3, 0.3) }); lastBoatV = 0; } else lastBoatV = vy; lastBoatY = y; }
    if (Math.sign(r.u) !== Math.sign(lastU) && r.mode === 'water' && Math.abs(r.vu) > 5) k.shot('splashSmall1', { gain: 0.35, rate: 0.8 + rnd() * 0.3 }); lastU = r.u; // through the wake
    if (r.wobble > 0.4 && wasWobble <= 0.4) { shout('panic', 0.5); k.shot('splashSmall2', { gain: 0.5, rate: 0.8 }); } wasWobble = r.wobble;
    if (r.mode !== wasMode) wasMode = r.mode;
    // far away: birds of prey, ice, ships, thunder
    if ((farT -= dt) <= 0) { farT = 16 + rnd() * 26; const f = FAR[run.map]; if (f?.length) { const [n, g, hour] = pick(f); if (!hour || Math.abs(v.hour - hour) < 6) k.shot(n, { bus: 'ambience', gain: g, pan: rnd() * 1.6 - 0.8, low: 4200, echo: 0.9, rate: 0.94 + rnd() * 0.1 }); } }
    if (/storm|squall|drylightning|downpour/.test(v.weather) && t - thunderOutside > 60 && (thunderT -= dt) <= 0) { thunderT = 9 + rnd() * 18; this.thunder(0.3 + rnd() * 0.7, false); }
    // combo paid out
    if (score.mult === 0 && lastMult > 1 && r.mode !== 'fall') k.shot('bank', { bus: 'effects', gain: 0.35 + Math.min(0.5, lastMult * 0.05), rate: Math.min(1.5, 0.9 + lastMult * 0.04), echo: 0.1 }); lastMult = score.mult;
    if (r.flow >= 0.999 && lastFlow < 0.999) k.shot('flowfull', { gain: 0.7, echo: 0.2 }); lastFlow = r.flow;
    if (!saidRecord && run.best > 0 && score.score > run.best) { saidRecord = true; talk('record', 0.3); }
    // the driver fills silences and looks ahead
    if (r.mode === 'water' && (scanT -= dt) <= 0) { scanT = 0.12; if (sim) this.lookAhead(sim); }
    if ((fillerT -= dt) <= 0) { fillerT = 9 + rnd() * 9; if (!fillers.length) fillers = this.remarks(v); const idle = t - lastTrick > 13 && r.mode === 'water'; talk(idle && rnd() < 0.7 ? 'idle' : (fillers.splice(Math.floor(rnd() * fillers.length), 1)[0] ?? 'idle')); }
    if (lastHour >= 0 && lastHour < 20.6 && v.hour >= 20.6) talk('night'); lastHour = v.hour;
  },
  /** Things worth a remark on this map right now. */
  remarks(v: View): LineTag[] { const o: LineTag[] = [('map:' + run!.map) as LineTag], w = WEATHER[v.weather], h = v.hour; if (w) o.push(w); if (h > 20.6 || h < 5) o.push('night'); else if ((h > 17.2 && h < 20) || (h > 5.4 && h < 7.2)) o.push('golden'); return o.filter((x) => RULES[x]); },
  lookAhead(sim: Sim): void {
    if (sim.mode !== 'water' || sim.invuln > 0) return;
    for (const f of sim.world.features) { if (f.d > sim.d + sim.speed * 3) break; if (f.kind !== 'solid' || f.done || warned.has(f.id)) continue; const s = (f.d - sim.d) / Math.max(5, sim.speed); if (s < 1.5) continue;
      const at = World.offsetAt(f, f.d + sim.bd - sim.d), du = at - (sim.u + sim.vu * Math.min(0.5, s * 0.3)); if (Math.abs(du) > f.r + 1.5) continue; warned.add(f.id); talk(Math.abs(du) < 0.6 ? 'hazard' : du < 0 ? 'hazardL' : 'hazardR'); return; }
  },
  event(e: SimEvent, v: View): void {
    if (!core || !run) return; const k = core, r = v.rider, piano = run.ride === 'piano', foil = FOILS.has(run.ride), t = now(), pan = clamp(r.u * 0.02, -0.3, 0.3);
    switch (e.t) {
      case 'pop': { const p = clamp(e.v / 9); k.shot('pop', { gain: 0.45 + p * 0.5, rate: 1.1 - p * 0.25, pan }); if (!foil) splash(0.2 + p * 0.3, pan); k.shot('whoosh3', { gain: 0.2 + p * 0.3, rate: 0.75 + p * 0.2 }); if (e.perfect) { k.shot('perfect', { gain: 0.22, rate: 1.5 }); } shout('pop', 0.3 + p * 0.3, 0.8); if (piano) { chord = (chord + 1) % 4; note = Math.floor(rnd() * 3); strum(0.35 + p * 0.25); } break; }
      case 'takeoff': k.shot('whoosh2', { gain: 0.25, rate: 0.8 }); break;
      case 'land': { const a = e.trick, h = clamp(a.height / 6), bad = a.grade === 'sketchy', named = !!(a.spin || a.flip || a.grabs.length || a.sig); splash(foil ? h * 0.4 : 0.22 + h * 0.75, pan); k.shot('slap1', { gain: 0.3 + h * 0.55, rate: 1.15 - h * 0.3, pan }); k.shot('hull', { gain: 0.25 + h * 0.6, rate: 1.1 - h * 0.2 }); if (a.sig && !bad) k.shot('boom', { gain: 0.8 });
        if (a.grade === 'perfect') k.shot('perfect', { gain: 0.5, echo: 0.2 }); if (bad) k.shot('splashMid3', { gain: 0.5, rate: 0.8 }); if (piano) { if (bad) { key(48, 0.6); key(49, 0.6); key(54, 0.6); key(55, 0.5); } else { strum(0.55, 0.035); key(CHORDS[chord][2] + 24, 0.45, 0.2); } }
        if (named) lastTrick = t; if (bad) { talk('sketchy', 0.25); break; }
        if (a.sig) { talk('signature', 0.2); shout('big', 0.8, 1, 0.1); } else { const m = v.rider.flow; if (lastMult >= 5) talk('combo', 0.2); else if (a.air > 1.75 || a.height > 4.2) talk('bigair', 0.2); else if (a.grade === 'perfect' && named) talk('perfect', 0.2); if (named && (a.grade === 'perfect' || a.air > 1.3)) shout('cheer', 0.45 + m * 0.2, 0.95, 0.12); } break; }
      case 'surface': lastTrick = t; k.shot('splashSmall2', { gain: 0.35 }); if (piano) key(SCALE[note++ % SCALE.length], 0.4); break;
      case 'railon': lastTrick = t; if (METAL.has(run.map)) k.shot(pick(['metal1', 'metal2']), { gain: 0.6, rate: 0.9 + rnd() * 0.2 }); else k.shot(pick(['wood1', 'wood2', 'wood3']), { gain: 0.85, rate: 0.85 + rnd() * 0.2 }); if (piano) for (let i = 0; i < 8; i++) key(SCALE[i], 0.3, i * 0.05); break;
      case 'railoff': k.shot(METAL.has(run.map) ? 'metal2' : 'wood2', { gain: 0.4, rate: 1.2 }); if (!e.fell && e.time > 0.7) talk('rail', 0.15); break;
      case 'grab': k.shot('thwap', { gain: 0.5, rate: 0.9 + rnd() * 0.3 }); if (piano) { const c = CHORDS[chord]; key(c[2] + 12, 0.45); key(c[3] + 12, 0.45, 0.04); } break;
      case 'pass': k.shot('whoosh1', { gain: 0.35, rate: 1.4 }); k.shot('thwap', { gain: 0.6, delay: 0.09 }); if (piano) CHORDS[chord].forEach((m, i) => key(m + 12, 0.35, i * 0.06)); break;
      case 'sig': k.shot('sigrise', { gain: 0.7 }); if (piano) for (let i = 0; i < 13; i++) key(SCALE[i], 0.4, i * 0.045); break;
      case 'switch': k.shot('thwap', { gain: 0.35, rate: 0.7 }); break;
      case 'coin': coinN = t - coinT < 1.1 ? Math.min(12, coinN + 1) : 0; coinT = t; k.shot('coin', { gain: 0.55, rate: 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][coinN] / 12) * 0.8, echo: 0.1 }); break;
      case 'power': k.shot('power', { gain: 0.8 }); talk('power', 0.3); break;
      case 'item': k.shot('shake', { gain: 0.6 }); k.shot('spray', { gain: 0.7, delay: 0.25 }); break;
      case 'secret': k.shot('secret', { gain: 0.9, echo: 0.6 }); talk('secret', 1); break;
      case 'show': talk('show', 0.4); break;
      case 'near': k.shot('whoosh2', { gain: 0.5 + 0.3 * (1.35 - e.gap), rate: 0.62, pan: r.vu > 0 ? -0.6 : 0.6 }); shout('panic', 0.3, 0.8, 0.08); talk('nearmiss', 0.35); break;
      case 'shield': k.shot('shieldpop', { gain: 1 }); k.shot('wood3', { gain: 0.5 }); talk('shield', 0.4); break;
      case 'smash': k.shot(pick(['wood1', 'wood3']), { gain: 1, rate: 0.7 }); k.shot('splashMid1', { gain: 0.6 }); k.shot('boom', { gain: 0.4, rate: 1.4 }); talk('smash', 0.4); break;
      case 'saved': talk('saved', 0.2); shout('cheer', 0.3, 0.8, 0.1); break;
      case 'fall': { const fly = run.sim ? Math.max(0.3, (2 * run.sim.fallV.y) / 10.6) : 0.75; if (e.why === 'solid') { if (/buoy|container|channelmark|jetski|wreck|mine|reefpole/.test(e.skin)) k.shot('metal1', { gain: 1, rate: 0.7 }); else if (/ice/.test(e.skin)) k.shot('ice', { gain: 0.8, dur: 1.4 }); k.shot('wood3', { gain: 1, rate: 0.7 }); k.shot('boom', { gain: 0.7, rate: 1.3 }); cheerT = -9; shout('hit', 1, 1); } else { cheerT = -9; shout('scream', 0.85, 0.95); } if (piano) { for (const m of [36, 37, 42, 43, 48]) key(m, 0.6); for (let i = 0; i < 9; i++) key(84 - i * 5, 0.3, 0.1 + i * 0.05); }
        talk(('fall:' + e.why) as LineTag, fly + 0.35); break; }
      case 'respawn': lastTrick = t; k.shot('splashSmall1', { gain: 0.6 }); shout('up', 0.5, 0.9, 0.2); talk('respawn', 0.9); break;
    }
  },
  /** A lightning strike you drew: near 0 (horizon) to 1 (overhead). Stops the built-in random thunder. */
  thunder(near: number, outside = true): void { if (!core) return; if (outside) thunderOutside = now(); const d = outside ? (1 - near) * 2.6 : 0; if (near > 0.55) core.shot(pick(['thunder1', 'thunder2', 'thunder3']), { bus: 'ambience', gain: 0.5 + near * 0.8, rate: 0.85 + rnd() * 0.25, delay: d, pan: rnd() - 0.5, echo: 0.6, low: 2500 + near * 14000 }); else core.shot('thunderFar', { bus: 'ambience', gain: 0.7 + near, rate: 0.8 + rnd() * 0.3, delay: d, pan: rnd() * 1.4 - 0.7, low: 1800 }); },
  /** Things the simulation does not know: 'record', 'goal', 'monster', 'monsterfight', 'rareevent', 'mapname', 'night'... Any tag from data/lines.ts works. */
  say(tag: string): void { const k = tag === 'mapname' ? 'map:' + map : tag; if (k in RULES) talk(k as LineTag); },
  ui(s: UiSound): void { if (!core) return; const o = { bus: 'menu' as const, echo: 0 }; if (s === 'buy') { core.shot('cash', { ...o, gain: 0.9 }); core.shot('ui-stamp', { ...o, gain: 0.5 }); } else if (s === 'unlock') { core.shot('ui-unlock', o); core.shot('spray', { ...o, gain: 0.7 }); } else core.shot('ui-' + s, { ...o, rate: 0.96 + rnd() * 0.08 }); },
  setVolume(b: Bus, v: number): void { vol[b] = clamp(v); core?.knob[b].set(vol[b] ** 2); },
  setPaused(p: boolean): void { paused = p; if (core) { core.hush(p); music.mix(0, false, 0, false, p); } },
  /** frequency 0 (big moments only) to 1 (chatterbox); 0.5 is normal. */
  setDriver(o: { on: boolean; clean: boolean; frequency: number; subtitles: boolean }): void { dir.on = o.on; dir.clean = o.clean; dir.frequency = clamp(o.frequency); subtitles = o.subtitles; if (!o.on) { token++; hush(); } },
  onSubtitle: (_text: string, _who: string, _seconds: number): void => {},
  /** For checks: a tap on the final mix. */
  tap(): { ctx: AudioContext; node: AudioNode } | null { return core ? { ctx: core.c, node: core.bus.master } : null; },
  music: {
    get tracks(): Track[] { return music.tracks; }, get current(): Track | null { return music.current; },
    load: (): Promise<Track[]> => music.load(), setEnabled: (ids: string[]): void => music.setEnabled(ids), next: (): void => music.next(), preview: (id: string | null): void => music.preview(id), setShuffle: (v: boolean): void => music.setShuffle(v), play: (): void => music.play(), stop: (): void => music.stop(),
    set onTrack(f: (t: Track) => void) { music.onTrack = f; }, get onTrack() { return music.onTrack; },
  },
};
