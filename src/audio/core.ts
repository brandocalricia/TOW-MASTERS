// The mixing desk: one AudioContext, nine volume channels, an underwater filter, an echo per map, and a pool of one-shot channels.
import type { Bus } from './audio.ts';
import { mulberry32 } from '../core/rng.ts';

export const base = (p: string) => new URL(p, typeof document === 'undefined' ? 'http://x/' : document.baseURI).href;
export type Pack = { bytes: ArrayBuffer; idx: Record<string, [number, number, number, string?]> };
/** A parameter that is only touched when it really changed. */
export class Knob {
  private v = NaN; private p: AudioParam; private c: BaseAudioContext; private tau: number;
  constructor(c: BaseAudioContext, p: AudioParam, tau = 0.06) { this.c = c; this.p = p; this.tau = tau; }
  set(v: number, tau = this.tau) { if (!Number.isFinite(v)) return; if (Math.abs(v - this.v) <= Math.abs(this.v) * 0.004 + 1e-5) return; this.v = v; this.p.setTargetAtTime(v, this.c.currentTime, tau); }
  now(v: number) { this.v = v; this.p.cancelScheduledValues(0); this.p.setValueAtTime(v, this.c.currentTime); }
}
interface Strip { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode; e: GainNode; src: AudioBufferSourceNode | null; end: number; bus: AudioNode | null; on: Bus; send: number }
/** Slider 0..1 to gain. Loudness doubles every 10 dB, so half the slider sounds half as loud and every step is the same change to the ear. */
export const curve = (v: number) => (v <= 0 ? 0 : Math.min(1, v) ** (10 / (20 * Math.log10(2))));
/** Loudness of a channel at 100, set so that everything at 100 stays clean. */
const TRIM: Partial<Record<Bus, number>> = { music: 0.8, master: 0.78 };
const WORLD: Bus[] = ['engine', 'effects', 'ambience', 'rider'];
export interface ShotOpts { gain?: number; rate?: number; pan?: number; low?: number; echo?: number; delay?: number; bus?: Exclude<Bus, 'master'>; offset?: number; dur?: number; /** heard in the pause menu too, for trying out a volume */ trial?: boolean }

export class Core {
  c: AudioContext; bus: Record<Bus, GainNode>; /** same volume as the channel, past the pause and the water filter */ trial: Record<Bus, GainNode>; readonly out: AudioNode; private vol: Record<Bus, number>; private knobs: Record<Bus, [Knob, Knob]>; private w: GainNode; private off = new Set<Bus>(); private ts: Partial<Record<Bus, ReturnType<typeof setTimeout>>> = {};
  /** everything outdoors goes through here so that water over the ears muffles it */
  world: GainNode; private worldF: BiquadFilterNode; private worldFq: Knob; private worldG: Knob; private echo: ConvolverNode; private echoG: Knob;
  shots: Record<string, AudioBuffer> = {}; private strips: Strip[] = [];
  readonly rnd = mulberry32(77);
  /** False until the player pressed something: a browser complains about anything that wants to be heard before that. */
  awake = false;
  constructor(vol: Record<Bus, number>) {
    const c = (this.c = new AudioContext({ latencyHint: 'interactive' }));
    const G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 14; lim.knee.value = 5; lim.attack.value = 0.003; lim.release.value = 0.16;
    const all = () => ({ master: G(), music: G(), engine: G(), effects: G(), reward: G(), ambience: G(), driver: G(), rider: G(), menu: G() }); this.bus = all(); this.trial = all(); this.vol = { ...vol }; this.out = lim; this.knobs = {} as Record<Bus, [Knob, Knob]>;
    for (const k of Object.keys(this.bus) as Bus[]) { this.bus[k].gain.value = this.trial[k].gain.value = curve(vol[k]) * (TRIM[k] ?? 1); this.knobs[k] = [new Knob(c, this.bus[k].gain, 0.03), new Knob(c, this.trial[k].gain, 0.03)]; }
    this.world = G(); this.worldF = c.createBiquadFilter(); this.worldF.type = 'lowpass'; this.worldF.frequency.value = 20000; this.worldF.Q.value = 0.5;
    this.worldFq = new Knob(c, this.worldF.frequency, 0.05); this.worldG = new Knob(c, this.world.gain, 0.06);
    this.w = G(); this.w.connect(this.worldF).connect(this.world).connect(this.bus.master); this.bus.master.connect(lim).connect(c.destination);
    for (const k of Object.keys(this.bus) as Bus[]) if (k !== 'master') { if (vol[k] > 0) this.plug(k); else this.off.add(k); }
    // the echo is fed after each channel's volume, so that no channel is heard through another one's slider
    this.echo = c.createConvolver(); const eg = G(0.5); this.echo.connect(eg).connect(this.w); this.echoG = new Knob(c, eg.gain, 0.2);
  }
  /** The channels for short sounds, 40 in all; made in parts, so that the page never stands still for it. */
  addStrips(n: number) {
    const c = this.c, G = (v: number) => { const g = c.createGain(); g.gain.value = v; return g; };
    for (let i = 0; i < n; i++) { const s: Strip = { g: G(0), f: c.createBiquadFilter(), p: c.createStereoPanner(), e: G(0), src: null, end: 0, bus: null, on: 'effects', send: 0 }; s.f.type = 'lowpass'; s.f.frequency.value = 20000; s.f.connect(s.g).connect(s.p); s.p.connect(s.e).connect(this.echo); this.strips.push(s); }
  }
  private plug(b: Bus) { this.bus[b].connect(WORLD.includes(b) ? this.w : this.bus.master); this.trial[b].connect(this.bus.master); }
  /** Is this channel audible at all? When not, nothing is started, computed or fetched for it. */
  live(b: Bus): boolean { return this.vol[b] > 0 && this.vol.master > 0; }
  /** Volume of a channel, 0..1 = the slider's 0..100. At 0 the channel is taken out of the graph once it has faded; the master then stops the audio clock. */
  setVol(b: Bus, v: number) {
    if (v === this.vol[b]) return; this.vol[b] = v; const c = this.c, g = curve(v) * (TRIM[b] ?? 1); clearTimeout(this.ts[b]);
    if (v > 0 && b === 'master' && this.awake && c.state === 'suspended') void c.resume(); if (v > 0 && this.off.delete(b)) { for (const k of this.knobs[b]) k.now(0); this.plug(b); }
    for (const k of this.knobs[b]) k.set(g); for (const s of this.strips) if (s.on === b && s.end > c.currentTime) s.e.gain.setTargetAtTime(s.send * g, c.currentTime, 0.03);
    if (v <= 0) this.ts[b] = setTimeout(() => { if (b === 'master') { void c.suspend(); return; } this.off.add(b); this.bus[b].disconnect(); this.trial[b].disconnect(); for (const s of this.strips) if (s.on === b && s.src) { s.src.onended = null; try { s.src.stop(); } catch { /* over */ } s.src.disconnect(); s.src = null; s.end = 0; } }, 220);
  }
  /** After a key press or click, the only thing left to do then. */
  wake() { this.awake = true; if (this.vol.master > 0 && this.c.state !== 'running') void this.c.resume(); }
  /** Echo of the place: size seconds, how wet, and one hard slap back from a wall (seconds). */
  place(size: number, wet: number, slap: number) {
    const sr = this.c.sampleRate, n = Math.floor(sr * size), b = this.c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) { const o = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 - 0.4 * t; lp += ((this.rnd() * 2 - 1) - lp) * k; o[i] = i < sr * 0.018 ? 0 : lp * (1 - t) ** 3.2 * 0.5; }
      if (slap) for (let r = 1; r < 5; r++) { const at = Math.floor(sr * slap * r * (1 + ch * 0.06)); for (let i = 0; i < 260 && at + i < n; i++) o[at + i] += (this.rnd() * 2 - 1) * Math.exp(-i / 70) * 2.4 * 0.5 ** r; } }
    this.echo.buffer = b; this.echoG.set(wet);
  }
  /** k: 0 open air .. 1 under water. talk: the world steps back a little so that the driver is understood. */
  muffle(k: number, talk = false) { this.worldFq.set(20000 * (420 / 20000) ** k); this.worldG.set((1 - 0.35 * k) * (talk ? 0.5 : 1), talk ? 0.08 : 0.2); }
  hush(off: boolean) { this.worldG.set(off ? 0 : 1, 0.05); }
  loop(buf: AudioBuffer, out: AudioNode, at = 0, len = 0): AudioBufferSourceNode {
    const s = this.c.createBufferSource(); s.buffer = buf; s.loop = true; if (len) { s.loopStart = 0.2; s.loopEnd = 0.2 + len; } s.connect(out); s.start(0, at || this.rnd() * buf.duration * 0.8); return s;
  }
  /** For checks: told about every one-shot, with its start on the audio clock. */
  watch: ((name: string, at: number, gain: number, bus: Bus) => void) | null = null;
  shot(name: string | AudioBuffer, o: ShotOpts = {}): number {
    const buf = typeof name === 'string' ? this.shots[name] : name; if (!buf || this.c.state !== 'running') return 0; const on = o.bus ?? 'effects'; if (!this.live(on)) return 0;
    const t = this.c.currentTime + (o.delay ?? 0), rate = o.rate ?? 1; let s = this.strips[0];
    for (const x of this.strips) { if (x.end <= this.c.currentTime) { s = x; break; } if (x.end < s.end) s = x; }
    if (s.src) { s.src.onended = null; if (s.end > this.c.currentTime) try { s.src.stop(); } catch { /* already over */ } s.src.disconnect(); }
    const bus = (o.trial ? this.trial : this.bus)[on]; s.on = on; s.send = o.echo ?? 0.3; if (s.bus !== bus) { if (s.bus) s.p.disconnect(s.bus); s.p.connect(bus); s.bus = bus; }
    s.g.gain.cancelScheduledValues(0); s.g.gain.setValueAtTime(o.gain ?? 1, this.c.currentTime); s.p.pan.setValueAtTime(Math.max(-1, Math.min(1, o.pan ?? 0)), this.c.currentTime);
    s.f.frequency.setValueAtTime(o.low ?? 20000, this.c.currentTime); s.e.gain.cancelScheduledValues(0); s.e.gain.setValueAtTime(s.send * curve(this.vol[on]), this.c.currentTime);
    const n = (s.src = this.c.createBufferSource()); n.buffer = buf; n.playbackRate.value = rate; n.connect(s.f); const d = Math.min(o.dur ?? 99, buf.duration - (o.offset ?? 0)) / rate; n.start(t, o.offset ?? 0, (o.dur ?? buf.duration)); s.end = t + d + 0.02; if (this.watch) this.watch(typeof name === 'string' ? name : 'voice', t, o.gain ?? 1, on);
    return d;
  }
  async pack(path: string): Promise<Pack> {
    const [i, b] = await Promise.all([fetch(base(path + '.json')).then((r) => { if (!r.ok) throw new Error(path); return r.json(); }), fetch(base(path + '.pack')).then((r) => { if (!r.ok) throw new Error(path); return r.arrayBuffer(); })]);
    return { bytes: b, idx: i };
  }
  clip(p: Pack, id: string): Promise<AudioBuffer> | null { const e = p.idx[id]; return e ? this.c.decodeAudioData(p.bytes.slice(e[0], e[0] + e[1])) : null; }
}
