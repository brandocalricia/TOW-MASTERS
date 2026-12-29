// The sounds that never stop: engine, wind, water under the board, carving, rails, ride hums and the ambience of each map.
import { Core, Knob, base } from './core.ts';
import { ENGINES, type EngineSpec } from './synth.ts';
import { NEAR, RAILS, mapRail } from './soundmap.ts';
import type { MapId } from '../data/maps.ts';
import type { View } from '../render/types.ts';
import { BREEZE, GUSTY, gust, weatherRise, weatherWave } from '../data/weather.ts';

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const FOILS = new Set(['hydrofoil', 'racefoil', 'jetfoil', 'hoverboard', 'saucer']);
/** How loud each recorded ambience is, for a map, an hour, the weather and its strength right now (0..1, data/weather.ts). Pure, so it can be tested. */
export function ambience(map: string, hour: number, weather: string, power = 1): Record<string, number> {
  const day = clamp(hour < 12 ? (hour - 5) / 1.5 : (20.2 - hour) / 1.6), night = 1 - day, dusk = clamp(1 - Math.abs(hour - 19.3) / 2.2), dawn = clamp(1 - Math.abs(hour - 6.3) / 2);
  const wet = weather === 'rain' || weather === 'downpour' || weather === 'squall' || weather === 'storm', dry = wet ? 1 - 0.65 * clamp(power * 1.5) : 1, fall = 0.35 + 0.65 * power, a: Record<string, number> = {};
  const add = (k: string, v: number) => { if (v > 0.02) a[k] = (a[k] ?? 0) + v; };
  if (map === 'pine') { add('birds', (day * 0.55 + dawn * 0.35) * dry); add('meadow', dusk * 0.5 * dry); add('crickets', (night * 0.5 + dusk * 0.25) * dry); add('frogs', night * 0.55 * dry); add('creek', 0.16); }
  if (map === 'coral') { add('lapping', 0.6); add('gulls', day * 0.42 * dry); add('jungle', 0.2 * dry); add('crickets', night * 0.3 * dry); }
  if (map === 'redrock') { add('desert', 0.75); add('creek', 0.4); add('crickets', night * 0.55 * dry); add('birds', dawn * 0.25); }
  if (map === 'neon') { add('city', 0.8); add('harbor', 0.5); add('gulls', day * 0.25 * dry); }
  if (map === 'glacier') { add('arctic', weather === 'whiteout' ? 0.6 + 0.5 * power : 0.6); add('lapping', 0.25); }
  if (map === 'sunken') { add('jungle', day * 0.6 * dry); add('frogs', night * 0.6 * dry); add('cave', 0.4); add('creek', 0.25); }
  if (map === 'storm') { add('sea', weather === 'eye' ? 0.55 : 0.8 + 0.35 * power); add('gulls', weather === 'eye' ? 0.3 * day : 0); add('arctic', weather === 'eye' ? 0.1 : 0.25 + 0.35 * power); }
  if (weather === 'rain' || weather === 'sunshower') add('rain', (weather === 'rain' ? 0.9 : 0.5) * fall);
  if (weather === 'downpour' || weather === 'squall' || weather === 'storm') add('rainHeavy', (weather === 'storm' ? 0.6 : 0.95) * fall);
  if (weather === 'dust' || weather === 'snow') add('arctic', 0.45 * fall);
  return a;
}
interface Amb { src: AudioBufferSourceNode | null; g: GainNode; k: Knob; want: number; loading: boolean; quiet: number }

export class Loops {
  private k: Core; private out: GainNode; private outK: Knob; private outE: GainNode; private outEK: Knob; private engine: { src: AudioBufferSourceNode[]; g: Knob; rate: Knob[]; cut: Knob; pan: Knob; all: GainNode; spec: EngineSpec } | null = null;
  private knobs: Record<string, Knob> = {}; private amb = new Map<string, Amb>(); private bufs = new Map<string, Promise<AudioBuffer | null>>(); private lens: Record<string, number> = {};
  private grind: { g: Knob; f: Knob; r: Knob; src: AudioBufferSourceNode; rate: number } | null = null; private cart: Knob | null = null; private near = new Map<string, { g: GainNode; k: Knob; p: Knob; src: AudioBufferSourceNode | null; at: number; want: number }>(); private hum: { g: Knob; r: Knob[] } | null = null; private grindFor = '';
  private map = 'pine'; private ride = ''; private boat = ''; private last = -1; private ambT = 0; private rev = 0.5; private slow = 1; on = false; private built = false;
  constructor(k: Core) { this.k = k; this.out = k.c.createGain(); this.out.gain.value = 0; this.out.connect(k.bus.effects); this.outK = new Knob(k.c, this.out.gain, 0.25); this.outE = k.c.createGain(); this.outE.gain.value = 0; this.outE.connect(k.bus.engine); this.outEK = new Knob(k.c, this.outE.gain, 0.25); }
  /** Seed of the course: where its gusts are. */ seed = 0;
  setLengths(l: Record<string, number>) { this.lens = l; }

  /** A recorded bed, shaped by one or two filters, whose level and tone follow the ride. */
  private bed(name: string, file: string, type: BiquadFilterType, f: number, q: number, second?: [BiquadFilterType, number], rate = 1, out = this.out) {
    const c = this.k.c, a = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); a.type = type; a.frequency.value = f; a.Q.value = q; g.gain.value = 0;
    void this.file(file).then((b) => { if (b) this.k.loop(b, a, 0, this.lens[file]).playbackRate.value = rate; }); if (second) { const b = c.createBiquadFilter(); b.type = second[0]; b.frequency.value = second[1]; a.connect(b).connect(g); } else a.connect(g); g.connect(p).connect(out);
    this.knobs[name] = new Knob(c, g.gain, 0.05); this.knobs[name + 'F'] = new Knob(c, a.frequency, 0.08); this.knobs[name + 'P'] = new Knob(c, p.pan, 0.08);
  }
  private build() {
    this.built = true;
    this.bed('wind', 'bedGale', 'lowpass', 900, 0.4, ['highpass', 120]); this.bed('gust', 'bedWind', 'bandpass', 1500, 0.8); this.bed('rush', 'bedRush', 'lowpass', 2400, 0.4, ['highpass', 220]); this.bed('hiss', 'bedFall', 'highpass', 1800, 0.4, ['lowpass', 9000]);
    this.bed('wash', 'bedFall', 'lowpass', 520, 0.6, ['highpass', 80], 0.6, this.outE); this.bed('press', 'bedFall', 'bandpass', 420, 0.8, undefined, 0.8); this.bed('jet', 'engJet', 'highpass', 900, 0.5, undefined, 1.5);
  }
  private file(name: string): Promise<AudioBuffer | null> {
    let p = this.bufs.get(name);
    if (!p) { p = fetch(base(`sfx/loops/${name}.m4a`)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name)))).then((b) => this.k.c.decodeAudioData(b)).catch(() => { this.bufs.delete(name); return null; }); this.bufs.set(name, p); }
    return p;
  }
  start(map: string, boat: string, ride: string) {
    if (!this.built) this.build(); this.map = map; this.ride = ride; this.on = true; this.last = -1; this.ambT = 0; this.rev = 0.4;
    if (boat !== this.boat || !this.engine) this.setBoat(boat);
    this.setRail(mapRail[map as MapId] ?? 'lograil'); if (ride === 'trolley' && !this.cart) { const g = this.k.c.createGain(); g.gain.value = 0; g.connect(this.out); this.cart = new Knob(this.k.c, g.gain, 0.06); void this.file('cartRun').then((b) => { if (b) this.k.loop(b, g, 0, this.lens.cartRun); }); }
    this.setHum(ride);
  }
  /** Loads the slide sound of a rail material; the monster's back differs from the rails of its map. */
  setRail(skin: string) {
    const rl = RAILS[skin as keyof typeof RAILS]; if (!rl || this.grindFor === skin) return; this.grindFor = skin;
    void this.file(rl.loop).then((b) => { if (!b || this.grindFor !== skin) return; const c = this.k.c, old = this.grind; if (old) { old.g.set(0, 0.03); old.src.stop(c.currentTime + 0.2); } const g = c.createGain(), l = c.createBiquadFilter(); g.gain.value = 0; l.type = 'lowpass'; l.frequency.value = rl.cut; const src = this.k.loop(b, l, 0, this.lens[rl.loop]); src.playbackRate.value = rl.rate; l.connect(g).connect(this.out); this.grind = { g: new Knob(c, g.gain, 0.02), f: new Knob(c, l.frequency), r: new Knob(c, src.playbackRate, 0.1), src, rate: rl.rate }; });
  }
  /** Something beside the river that keeps sounding. Call every frame while it is close; it fades out by itself. */
  place(kind: string, metres: number, pan: number) {
    const m = NEAR[kind]; if (!m?.loop || !this.k.live('ambience')) return; const c = this.k.c; let n = this.near.get(kind);
    if (!n) { const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = 0; g.connect(p).connect(this.k.bus.ambience); n = { g, k: new Knob(c, g.gain, 0.25), p: new Knob(c, p.pan, 0.1), src: null, at: 0, want: 0 }; this.near.set(kind, n); const x = n, f = m.loop; void this.file(f).then((b) => { if (b) x.src = this.k.loop(b, g, 0, this.lens[f]); }); }
    const v = clamp(1 - metres / m.reach); n.want = v * v * 1.6; n.at = c.currentTime; n.p.set(pan);
  }
  private setBoat(boat: string) {
    const c = this.k.c, spec = ENGINES[boat] ?? ENGINES.skiff; this.boat = boat;
    if (this.engine) { const old = this.engine; old.all.gain.setTargetAtTime(0, c.currentTime, 0.05); for (const s of old.src) s.stop(c.currentTime + 0.4); this.engine = null; }
    void this.file(spec.loop).then((b) => { if (!b || this.boat !== boat || this.engine) return;
      const all = c.createGain(), cut = c.createBiquadFilter(), pan = c.createStereoPanner(), g = c.createGain(); cut.type = 'lowpass'; cut.frequency.value = 800; cut.Q.value = 0.4; g.gain.value = 0;
      cut.connect(g).connect(pan).connect(all).connect(this.outE); const src = [this.k.loop(b, cut, 0, this.lens[spec.loop])]; if (spec.twin) src.push(this.k.loop(b, cut, 0, this.lens[spec.loop]));
      this.engine = { src, g: new Knob(c, g.gain), rate: src.map((s) => new Knob(c, s.playbackRate, 0.05)), cut: new Knob(c, cut.frequency), pan: new Knob(c, pan.pan), all, spec }; });
  }
  private humNodes: { o: OscillatorNode[]; g: GainNode } | null = null;
  private setHum(ride: string) {
    const c = this.k.c; if (this.humNodes) { this.humNodes.g.gain.setTargetAtTime(0, c.currentTime, 0.05); for (const o of this.humNodes.o) o.stop(c.currentTime + 0.4); this.humNodes = null; this.hum = null; }
    const notes = ride === 'hoverboard' ? [82, 123.4, 165] : ride === 'saucer' ? [220, 331, 441.5] : ride === 'jetfoil' ? [146, 292.7] : ride === 'shark' ? [58, 87.3] : null; if (!notes) return;
    const g = c.createGain(), l = c.createBiquadFilter(); g.gain.value = 0; l.type = 'lowpass'; l.frequency.value = ride === 'saucer' ? 1600 : 520; l.connect(g).connect(this.out);
    const o = notes.map((f, i) => { const x = c.createOscillator(); x.type = ride === 'saucer' ? 'triangle' : 'sawtooth'; x.frequency.value = f; const v = c.createGain(); v.gain.value = 0.3 / (i + 1); x.connect(v).connect(l); x.start(); return x; });
    this.humNodes = { o, g }; this.hum = { g: new Knob(c, g.gain, 0.08), r: o.map((x) => new Knob(c, x.detune, 0.08)) };
  }
  stop() { this.on = false; this.outK.set(0); this.outEK.set(0); for (const a of this.amb.values()) { a.want = 0; a.k.set(0, 0.4); } }

  /** A short piece of a loop, for trying out a volume. */
  sample(name: string, bus: 'engine' | 'ambience', sec: number, rate = 1) { void this.file(name).then((b) => { if (b) this.k.shot(b, { bus, trial: true, offset: 0.2, dur: sec, rate, echo: 0, gain: bus === 'engine' ? 0.6 : 0.8 }); }); }

  /** Called every frame, works at most 40 times a second. ear: 0 above water, 1 under. */
  update(v: View, vTop: number, slow: number) {
    if (!this.on) return; const now = this.k.c.currentTime, dt = this.last < 0 ? 0.03 : now - this.last; if (dt < 0.025) return; this.last = now; this.outK.set(1); this.outEK.set(1);
    const r = v.rider, K = this.knobs, s = v.speed, q = clamp((s - 8) / 14), foil = FOILS.has(this.ride), wet = r.mode === 'water' ? 1 : 0, air = r.mode === 'air' ? 1 : 0, down = r.mode === 'fall';
    this.slow += (slow - this.slow) * Math.min(1, dt * 6); const T = this.slow;
    // engine: speed sets the pitch, the pull of the rope sets the effort
    const e = this.engine; if (e && this.k.live('engine')) {
      const load = clamp(0.3 + r.tension * 0.45 + Math.abs(r.edge) * 0.25 + (s < 7 ? 0.2 : 0)), goal = clamp(s / Math.max(12, vTop)) + load * 0.05 - (air ? 0.02 : 0); this.rev += (goal - this.rev) * Math.min(1, dt * 3.2);
      const wob = Math.sin(now * 1.7) * 0.006 + Math.sin(now * 4.9 + 1) * 0.004, rate = (e.spec.lo + (e.spec.hi - e.spec.lo) * clamp((this.rev - 0.42) / 0.6, -0.5, 1.15) + wob) * T;
      e.rate[0].set(rate); if (e.rate[1]) e.rate[1].set(rate * (e.spec.twin ?? 1)); const g = e.spec.gain * (0.42 + 0.26 * q) * (0.72 + 0.42 * load) * (e.spec.twin ? 0.72 : 1);
      e.g.set(g); e.cut.set((e.spec.cut[0] + (e.spec.cut[1] - e.spec.cut[0]) * (q * 0.6 + load * 0.4)) * T); e.pan.set(clamp(-r.u * 0.018, -0.3, 0.3)); K.wash.set(0.55 * e.spec.wash * (0.35 + q * 0.65)); K.washF.set((360 + 420 * q) * T);
    }
    if ((this.ambT -= dt) <= 0) { this.ambT = 0.7; if (this.k.live('ambience')) this.mixAmbience(v.hour, v.weather, weatherWave(v.boat.d) * 0.7 + weatherRise(v.boat.d) * 0.3); }
    for (const n of this.near.values()) n.k.set(now - n.at > 0.6 ? 0 : n.want);
    if (!this.k.live('effects')) return;
    const w = s / 20; K.wind.set(down ? 0.03 : 0.06 + 0.5 * w * w * (1 + air * 0.55 + Math.abs(r.vu) * 0.02)); K.windF.set((500 + 900 * w + air * 700 + Math.abs(r.vy) * 50) * T); K.windP.set(clamp(r.vu * 0.04, -0.5, 0.5));
    const howl = (GUSTY[v.weather] ?? BREEZE).wind * gust(v.boat.d, this.seed) * (0.35 + 0.65 * weatherWave(v.boat.d)); // the same gusts that drive snow, fog and trees
    K.gust.set(down ? 0.1 * howl : 0.2 * w * w * (0.6 + 0.4 * Math.sin(now * 0.9) * Math.sin(now * 0.37 + 2)) * (1 + air) + 0.26 * howl); K.gustF.set((1300 + 500 * Math.sin(now * 0.6) - 350 * howl) * T);
    const touch = foil ? wet * 0.16 : wet, edge = Math.abs(r.edge);
    K.rush.set(touch * (0.12 + 0.42 * w) * (1 + 0.5 * r.crouch)); K.rushF.set((1300 + 1700 * w + 1500 * edge) * T); K.rushP.set(clamp(r.u * 0.02, -0.3, 0.3));
    K.hiss.set((foil ? 0.1 : 1) * wet * edge * edge * (0.1 + 0.42 * w) * (0.6 + 0.6 * r.load)); K.hissF.set((2100 + 1500 * edge) * T); K.hissP.set(clamp(r.edge * 0.35, -0.6, 0.6));
    K.press.set(wet && r.surface ? 0.6 : 0); K.jet.set(this.ride === 'jetfoil' && !down ? 0.16 + 0.1 * edge : 0); K.jetF.set((900 + 500 * w + 300 * edge) * T);
    if (this.hum) { this.hum.g.set(down ? 0 : 0.1 + 0.05 * edge); for (const h of this.hum.r) h.set(edge * 260 + air * 160 + (T - 1) * 1400); }
    if (this.grind) { this.grind.g.set(r.mode === 'rail' ? 0.8 : 0, r.mode === 'rail' ? 0.015 : 0.05); this.grind.r.set(this.grind.rate * (0.8 + 0.25 * w) * T); }
    this.cart?.set(this.ride === 'trolley' && !down ? wet * (0.16 + 0.2 * w) + (r.mode === 'rail' ? 0.3 : 0) : 0);
  }
  private mixAmbience(hour: number, weather: string, power: number) {
    const m = ambience(this.map, hour, weather, power), c = this.k.c;
    for (const n in m) { let a = this.amb.get(n); if (!a) { const g = c.createGain(); g.gain.value = 0; g.connect(this.k.bus.ambience); a = { src: null, g, k: new Knob(c, g.gain, 1.2), want: 0, loading: false, quiet: 0 }; this.amb.set(n, a); }
      if (!a.src && !a.loading) { a.loading = true; const x = a; void this.file(n).then((b) => { x.loading = false; if (b && !x.src) x.src = this.k.loop(b, x.g, 0, this.lens[n]); }); } }
    for (const [n, a] of this.amb) { a.want = m[n] ?? 0; a.k.set(a.want); if (a.want === 0 && a.src) { if (++a.quiet > 12) { a.src.stop(); a.src.disconnect(); a.src = null; a.quiet = 0; this.bufs.delete(n); } } else a.quiet = 0; }
  }
}
