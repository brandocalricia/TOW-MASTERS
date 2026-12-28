// The sounds that never stop: engine, wind, water under the board, carving, rails, ride hums and the ambience of each map.
import { Core, Knob, base } from './core.ts';
import { ENGINES, engineLoop, type EngineSpec } from './synth.ts';
import type { View } from '../render/types.ts';

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const RAIL: Record<string, [string, number, number]> = { pine: ['grindWood', 0.8, 1700], coral: ['grindWood', 1.15, 2600], redrock: ['grindMetal', 0.62, 1500], neon: ['grindMetal', 1, 7000], glacier: ['grindWood', 1.5, 6000], sunken: ['grindMetal', 0.75, 2400], storm: ['grindWood', 0.7, 1900] };
export const FOILS = new Set(['hydrofoil', 'racefoil', 'jetfoil', 'hoverboard', 'saucer']);
/** How loud each recorded ambience is, for a map, an hour and the weather. Pure, so it can be tested. */
export function ambience(map: string, hour: number, weather: string): Record<string, number> {
  const day = clamp(hour < 12 ? (hour - 5) / 1.5 : (20.2 - hour) / 1.6), night = 1 - day, dusk = clamp(1 - Math.abs(hour - 19.3) / 2.2), dawn = clamp(1 - Math.abs(hour - 6.3) / 2);
  const wet = weather === 'rain' || weather === 'downpour' || weather === 'squall' || weather === 'storm', dry = wet ? 0.35 : 1, a: Record<string, number> = {};
  const add = (k: string, v: number) => { if (v > 0.02) a[k] = (a[k] ?? 0) + v; };
  if (map === 'pine') { add('birds', (day * 0.55 + dawn * 0.35) * dry); add('meadow', dusk * 0.5 * dry); add('crickets', (night * 0.5 + dusk * 0.25) * dry); add('frogs', night * 0.55 * dry); add('creek', 0.16); }
  if (map === 'coral') { add('lapping', 0.6); add('gulls', day * 0.42 * dry); add('jungle', 0.2 * dry); add('crickets', night * 0.3 * dry); }
  if (map === 'redrock') { add('desert', 0.75); add('creek', 0.4); add('crickets', night * 0.55 * dry); add('birds', dawn * 0.25); }
  if (map === 'neon') { add('city', 0.8); add('harbor', 0.5); add('gulls', day * 0.25 * dry); }
  if (map === 'glacier') { add('arctic', weather === 'whiteout' ? 1.1 : 0.6); add('lapping', 0.25); }
  if (map === 'sunken') { add('jungle', day * 0.6 * dry); add('frogs', night * 0.6 * dry); add('cave', 0.4); add('creek', 0.25); }
  if (map === 'storm') { add('sea', weather === 'eye' ? 0.55 : 1.15); add('gulls', weather === 'eye' ? 0.3 * day : 0); add('arctic', weather === 'eye' ? 0.1 : 0.6); }
  if (weather === 'rain' || weather === 'sunshower') add('rain', weather === 'rain' ? 0.9 : 0.5);
  if (weather === 'downpour' || weather === 'squall' || weather === 'storm') add('rainHeavy', weather === 'storm' ? 0.6 : 0.95);
  if (weather === 'dust' || weather === 'snow') add('arctic', 0.45);
  return a;
}
interface Amb { src: AudioBufferSourceNode | null; g: GainNode; k: Knob; want: number; loading: boolean; quiet: number }

export class Loops {
  private k: Core; private out: GainNode; private outK: Knob; private engine: { src: AudioBufferSourceNode[]; lo: Knob; hi: Knob; rate: Knob[]; cut: Knob; pan: Knob; all: GainNode; spec: EngineSpec } | null = null;
  private engines = new Map<string, [AudioBuffer, AudioBuffer]>(); private knobs: Record<string, Knob> = {}; private amb = new Map<string, Amb>(); private bufs = new Map<string, Promise<AudioBuffer | null>>(); private lens: Record<string, number> = {};
  private grind: { g: Knob; f: Knob; r: Knob; src: AudioBufferSourceNode } | null = null; private hum: { g: Knob; r: Knob[] } | null = null; private grindFor = '';
  private map = 'pine'; private ride = ''; private boat = ''; private last = -1; private ambT = 0; private rev = 0.5; private slow = 1; on = false; private built = false;
  constructor(k: Core) { this.k = k; this.out = k.c.createGain(); this.out.gain.value = 0; this.out.connect(k.bus.effects); this.outK = new Knob(k.c, this.out.gain, 0.25); }
  setLengths(l: Record<string, number>) { this.lens = l; }

  private noise(name: string, buf: AudioBuffer, type: BiquadFilterType, f: number, q: number, second?: [BiquadFilterType, number]) {
    const c = this.k.c, a = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); a.type = type; a.frequency.value = f; a.Q.value = q; g.gain.value = 0;
    this.k.loop(buf, a); if (second) { const b = c.createBiquadFilter(); b.type = second[0]; b.frequency.value = second[1]; a.connect(b).connect(g); } else a.connect(g); g.connect(p).connect(this.out);
    this.knobs[name] = new Knob(c, g.gain, 0.05); this.knobs[name + 'F'] = new Knob(c, a.frequency, 0.08); this.knobs[name + 'P'] = new Knob(c, p.pan, 0.08);
  }
  private build() {
    this.built = true; const { white, pink } = this.k;
    this.noise('wind', pink, 'bandpass', 500, 0.55); this.noise('gust', white, 'bandpass', 1500, 1.4); this.noise('rush', pink, 'bandpass', 900, 0.7, ['highpass', 260]); this.noise('hiss', white, 'highpass', 2600, 0.4, ['lowpass', 9500]);
    this.noise('wash', pink, 'lowpass', 520, 0.6, ['highpass', 90]); this.noise('press', pink, 'bandpass', 330, 0.9); this.noise('jet', white, 'bandpass', 1100, 1.1);
  }
  private file(name: string): Promise<AudioBuffer | null> {
    let p = this.bufs.get(name);
    if (!p) { p = fetch(base(`sfx/loops/${name}.m4a`)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name)))).then((b) => this.k.c.decodeAudioData(b)).catch(() => { this.bufs.delete(name); return null; }); this.bufs.set(name, p); }
    return p;
  }
  start(map: string, boat: string, ride: string) {
    if (!this.built) this.build(); this.map = map; this.ride = ride; this.on = true; this.last = -1; this.ambT = 0; this.rev = 0.4;
    if (boat !== this.boat || !this.engine) this.setBoat(boat);
    const [f, r, cut] = RAIL[map] ?? RAIL.pine; if (this.grindFor !== map) { this.grindFor = map; void this.file(f).then((b) => { if (!b || this.grindFor !== map) return; const c = this.k.c; this.grind?.src.stop(); const g = c.createGain(), l = c.createBiquadFilter(); g.gain.value = 0; l.type = 'lowpass'; l.frequency.value = cut; const src = this.k.loop(b, l, 0, this.lens[f]); src.playbackRate.value = r; l.connect(g).connect(this.out); this.grind = { g: new Knob(c, g.gain, 0.02), f: new Knob(c, l.frequency), r: new Knob(c, src.playbackRate, 0.1), src }; }); }
    this.setHum(ride);
  }
  private setBoat(boat: string) {
    const c = this.k.c, spec = ENGINES[boat] ?? ENGINES.skiff; this.boat = boat;
    let b = this.engines.get(boat); if (!b) { b = [engineLoop(this.k, spec, 0.25), engineLoop(this.k, spec, 1)]; this.engines.set(boat, b); }
    if (this.engine) { const old = this.engine; old.all.gain.setTargetAtTime(0, c.currentTime, 0.05); for (const s of old.src) s.stop(c.currentTime + 0.4); }
    const all = c.createGain(), cut = c.createBiquadFilter(), pan = c.createStereoPanner(), lo = c.createGain(), hi = c.createGain(); cut.type = 'lowpass'; cut.frequency.value = 800; cut.Q.value = 0.4; lo.gain.value = 0; hi.gain.value = 0;
    lo.connect(cut); hi.connect(cut); cut.connect(pan).connect(all).connect(this.out); const src = [this.k.loop(b[0], lo, 0.001), this.k.loop(b[1], hi, 0.001)]; if (spec.twin) src.push(this.k.loop(b[1], hi));
    this.engine = { src, lo: new Knob(c, lo.gain), hi: new Knob(c, hi.gain), rate: src.map((s) => new Knob(c, s.playbackRate, 0.05)), cut: new Knob(c, cut.frequency), pan: new Knob(c, pan.pan), all, spec };
  }
  private humNodes: { o: OscillatorNode[]; g: GainNode } | null = null;
  private setHum(ride: string) {
    const c = this.k.c; if (this.humNodes) { this.humNodes.g.gain.setTargetAtTime(0, c.currentTime, 0.05); for (const o of this.humNodes.o) o.stop(c.currentTime + 0.4); this.humNodes = null; this.hum = null; }
    const notes = ride === 'hoverboard' ? [82, 123.4, 165] : ride === 'saucer' ? [220, 331, 441.5] : ride === 'jetfoil' ? [146, 292.7] : ride === 'shark' ? [58, 87.3] : null; if (!notes) return;
    const g = c.createGain(), l = c.createBiquadFilter(); g.gain.value = 0; l.type = 'lowpass'; l.frequency.value = ride === 'saucer' ? 1600 : 520; l.connect(g).connect(this.out);
    const o = notes.map((f, i) => { const x = c.createOscillator(); x.type = ride === 'saucer' ? 'triangle' : 'sawtooth'; x.frequency.value = f; const v = c.createGain(); v.gain.value = 0.3 / (i + 1); x.connect(v).connect(l); x.start(); return x; });
    this.humNodes = { o, g }; this.hum = { g: new Knob(c, g.gain, 0.08), r: o.map((x) => new Knob(c, x.detune, 0.08)) };
  }
  stop() { this.on = false; this.outK.set(0); for (const a of this.amb.values()) { a.want = 0; a.k.set(0, 0.4); } }

  /** Called every frame, works at most 40 times a second. ear: 0 above water, 1 under. */
  update(v: View, vTop: number, slowmo: boolean) {
    if (!this.on) return; const now = this.k.c.currentTime, dt = this.last < 0 ? 0.03 : now - this.last; if (dt < 0.025) return; this.last = now; this.outK.set(1);
    const r = v.rider, K = this.knobs, s = v.speed, q = clamp((s - 8) / 14), foil = FOILS.has(this.ride), wet = r.mode === 'water' ? 1 : 0, air = r.mode === 'air' ? 1 : 0, down = r.mode === 'fall';
    this.slow += ((slowmo ? 0.62 : 1) - this.slow) * Math.min(1, dt * 6); const T = this.slow;
    // engine: speed sets the pitch, the pull of the rope sets the effort
    const e = this.engine; if (e) {
      const load = clamp(0.3 + r.tension * 0.45 + Math.abs(r.edge) * 0.25 + (s < 7 ? 0.2 : 0)), goal = clamp(s / Math.max(12, vTop)) + load * 0.05 - (air ? 0.02 : 0); this.rev += (goal - this.rev) * Math.min(1, dt * 3.2);
      const wob = Math.sin(now * 1.7) * 0.006 + Math.sin(now * 4.9 + 1) * 0.004, rate = (e.spec.lo + (e.spec.hi - e.spec.lo) * clamp((this.rev - 0.42) / 0.6, -0.5, 1.15) + wob) * T;
      e.rate[0].set(rate); e.rate[1].set(rate); if (e.rate[2]) e.rate[2].set(rate * (e.spec.twin ?? 1)); const g = e.spec.gain * (0.5 + 0.3 * q);
      e.lo.set(g * Math.sqrt(1 - load)); e.hi.set(g * Math.sqrt(load) * (e.spec.twin ? 0.7 : 1)); e.cut.set((e.spec.cut[0] + (e.spec.cut[1] - e.spec.cut[0]) * (q * 0.6 + load * 0.4)) * T); e.pan.set(clamp(-r.u * 0.018, -0.3, 0.3)); K.wash.set(0.32 * e.spec.wash * (0.35 + q * 0.65)); K.washF.set((360 + 420 * q) * T);
    }
    const w = s / 20; K.wind.set(down ? 0.02 : 0.05 + 0.3 * w * w * (1 + air * 0.55 + Math.abs(r.vu) * 0.02)); K.windF.set((300 + 420 * w + air * 260 + Math.abs(r.vy) * 22) * T); K.windP.set(clamp(r.vu * 0.04, -0.5, 0.5));
    K.gust.set(down ? 0 : 0.035 * w * w * (0.6 + 0.4 * Math.sin(now * 0.9) * Math.sin(now * 0.37 + 2)) * (1 + air)); K.gustF.set((1300 + 500 * Math.sin(now * 0.6)) * T);
    const touch = foil ? wet * 0.16 : wet, edge = Math.abs(r.edge);
    K.rush.set(touch * (0.1 + 0.34 * w) * (1 + 0.5 * r.crouch)); K.rushF.set((620 + 620 * w + 500 * edge) * T); K.rushP.set(clamp(r.u * 0.02, -0.3, 0.3));
    K.hiss.set((foil ? 0.1 : 1) * wet * edge * edge * (0.05 + 0.2 * w) * (0.6 + 0.6 * r.load)); K.hissF.set((2100 + 1500 * edge) * T); K.hissP.set(clamp(r.edge * 0.35, -0.6, 0.6));
    K.press.set(wet && r.surface ? 0.3 : 0); K.jet.set(this.ride === 'jetfoil' && !down ? 0.08 + 0.05 * edge : 0); K.jetF.set((900 + 500 * w + 300 * edge) * T);
    if (this.hum) { this.hum.g.set(down ? 0 : 0.1 + 0.05 * edge); for (const h of this.hum.r) h.set(edge * 260 + air * 160 + (T - 1) * 1400); }
    if (this.grind) { this.grind.g.set(r.mode === 'rail' ? 0.55 : 0, r.mode === 'rail' ? 0.015 : 0.05); this.grind.r.set((RAIL[this.map]?.[1] ?? 1) * (0.8 + 0.25 * w) * T); }
    if ((this.ambT -= dt) <= 0) { this.ambT = 0.7; this.mixAmbience(v.hour, v.weather); }
  }
  private mixAmbience(hour: number, weather: string) {
    const m = ambience(this.map, hour, weather), c = this.k.c;
    for (const n in m) { let a = this.amb.get(n); if (!a) { const g = c.createGain(); g.gain.value = 0; g.connect(this.k.bus.ambience); a = { src: null, g, k: new Knob(c, g.gain, 1.2), want: 0, loading: false, quiet: 0 }; this.amb.set(n, a); }
      if (!a.src && !a.loading) { a.loading = true; const x = a; void this.file(n).then((b) => { x.loading = false; if (b && !x.src) x.src = this.k.loop(b, x.g, 0, this.lens[n]); }); } }
    for (const [n, a] of this.amb) { a.want = m[n] ?? 0; a.k.set(a.want); if (a.want === 0 && a.src) { if (++a.quiet > 12) { a.src.stop(); a.src.disconnect(); a.src = null; a.quiet = 0; this.bufs.delete(n); } } else a.quiet = 0; }
  }
}
