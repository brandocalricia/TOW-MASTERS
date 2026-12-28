// The mixing desk: one AudioContext, seven volume buses, an underwater filter, an echo per map, and a pool of one-shot channels.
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
interface Strip { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode; e: GainNode; src: AudioBufferSourceNode | null; end: number; bus: AudioNode | null }
export interface ShotOpts { gain?: number; rate?: number; pan?: number; low?: number; echo?: number; delay?: number; bus?: 'effects' | 'ambience' | 'rider' | 'menu'; offset?: number; dur?: number }

export class Core {
  c: AudioContext; bus: Record<Bus, GainNode>; knob: Record<Bus, Knob>;
  /** everything outdoors goes through here so that water over the ears muffles it */
  world: GainNode; private worldF: BiquadFilterNode; private worldFq: Knob; private worldG: Knob; private echo: ConvolverNode; private echoG: Knob;
  white: AudioBuffer; pink: AudioBuffer; shots: Record<string, AudioBuffer> = {}; private strips: Strip[] = [];
  readonly rnd = mulberry32(77);
  constructor(vol: Record<Bus, number>) {
    const c = (this.c = new AudioContext({ latencyHint: 'interactive' }));
    const G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 14; lim.knee.value = 5; lim.attack.value = 0.003; lim.release.value = 0.16;
    this.bus = { master: G(), music: G(), effects: G(), ambience: G(), driver: G(), rider: G(), menu: G() };
    this.knob = {} as Record<Bus, Knob>;
    for (const k of Object.keys(this.bus) as Bus[]) { this.bus[k].gain.value = vol[k] ** 2; this.knob[k] = new Knob(c, this.bus[k].gain, 0.03); }
    this.world = G(); this.worldF = c.createBiquadFilter(); this.worldF.type = 'lowpass'; this.worldF.frequency.value = 20000; this.worldF.Q.value = 0.5;
    this.worldFq = new Knob(c, this.worldF.frequency, 0.05); this.worldG = new Knob(c, this.world.gain, 0.06);
    const w = G(); this.bus.effects.connect(w); this.bus.ambience.connect(w); this.bus.rider.connect(w); w.connect(this.worldF).connect(this.world).connect(this.bus.master);
    this.bus.driver.connect(this.bus.master); this.bus.music.connect(this.bus.master); this.bus.menu.connect(this.bus.master); this.bus.master.connect(lim).connect(c.destination);
    this.echo = c.createConvolver(); const eg = G(0.5); this.echo.connect(eg).connect(this.bus.effects); this.echoG = new Knob(c, eg.gain, 0.2);
    this.white = this.noise(4, false); this.pink = this.noise(5, true);
    for (let i = 0; i < 26; i++) { const s: Strip = { g: G(0), f: c.createBiquadFilter(), p: c.createStereoPanner(), e: G(0), src: null, end: 0, bus: null }; s.f.type = 'lowpass'; s.f.frequency.value = 20000; s.f.connect(s.g).connect(s.p); s.p.connect(s.e).connect(this.echo); this.strips.push(s); }
  }
  /** Looping noise whose end runs into its beginning without a click. */
  private noise(sec: number, pink: boolean) {
    const c = this.c, n = Math.floor(sec * c.sampleRate), X = 4000, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const o = b.getChannelData(ch), t = new Float32Array(n + X); let a = 0, d = 0, e = 0;
      for (let i = 0; i < n + X; i++) { const w = this.rnd() * 2 - 1; if (pink) { a = 0.99765 * a + w * 0.099; d = 0.963 * d + w * 0.2965; e = 0.57 * e + w * 1.0527; t[i] = (a + d + e + w * 0.1848) * 0.2; } else t[i] = w * 0.5; }
      for (let i = 0; i < n; i++) { const k = i < X ? i / X : 1; o[i] = t[i] * Math.sqrt(k) + (i < X ? t[n + i] * Math.sqrt(1 - k) : 0); }
    }
    return b;
  }
  /** Echo of the place: size seconds, how wet, and one hard slap back from a wall (seconds). */
  place(size: number, wet: number, slap: number) {
    const sr = this.c.sampleRate, n = Math.floor(sr * size), b = this.c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) { const o = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 - 0.4 * t; lp += ((this.rnd() * 2 - 1) - lp) * k; o[i] = i < sr * 0.018 ? 0 : lp * (1 - t) ** 3.2 * 0.5; }
      if (slap) for (let r = 1; r < 5; r++) { const at = Math.floor(sr * slap * r * (1 + ch * 0.06)); for (let i = 0; i < 260 && at + i < n; i++) o[at + i] += (this.rnd() * 2 - 1) * Math.exp(-i / 70) * 2.4 * 0.5 ** r; } }
    this.echo.buffer = b; this.echoG.set(wet);
  }
  muffle(k: number) { this.worldFq.set(20000 * (420 / 20000) ** k); this.worldG.set(1 - 0.35 * k); }
  hush(off: boolean) { this.worldG.set(off ? 0 : 1, 0.05); }
  loop(buf: AudioBuffer, out: AudioNode, at = 0, len = 0): AudioBufferSourceNode {
    const s = this.c.createBufferSource(); s.buffer = buf; s.loop = true; if (len) { s.loopStart = 0.2; s.loopEnd = 0.2 + len; } s.connect(out); s.start(0, at || this.rnd() * buf.duration * 0.8); return s;
  }
  shot(name: string | AudioBuffer, o: ShotOpts = {}): number {
    const buf = typeof name === 'string' ? this.shots[name] : name; if (!buf || this.c.state !== 'running') return 0;
    const t = this.c.currentTime + (o.delay ?? 0), rate = o.rate ?? 1; let s = this.strips[0];
    for (const x of this.strips) { if (x.end <= this.c.currentTime) { s = x; break; } if (x.end < s.end) s = x; }
    if (s.src) { s.src.onended = null; if (s.end > this.c.currentTime) try { s.src.stop(); } catch { /* already over */ } s.src.disconnect(); }
    const bus = this.bus[o.bus ?? 'effects']; if (s.bus !== bus) { if (s.bus) s.p.disconnect(s.bus); s.p.connect(bus); s.bus = bus; }
    s.g.gain.cancelScheduledValues(0); s.g.gain.setValueAtTime(o.gain ?? 1, this.c.currentTime); s.p.pan.setValueAtTime(Math.max(-1, Math.min(1, o.pan ?? 0)), this.c.currentTime);
    s.f.frequency.setValueAtTime(o.low ?? 20000, this.c.currentTime); s.e.gain.setValueAtTime(o.echo ?? 0.3, this.c.currentTime);
    const n = (s.src = this.c.createBufferSource()); n.buffer = buf; n.playbackRate.value = rate; n.connect(s.f); const d = Math.min(o.dur ?? 99, buf.duration - (o.offset ?? 0)) / rate; n.start(t, o.offset ?? 0, (o.dur ?? buf.duration)); s.end = t + d + 0.02;
    return d;
  }
  async pack(path: string): Promise<Pack> {
    const [i, b] = await Promise.all([fetch(base(path + '.json')).then((r) => { if (!r.ok) throw new Error(path); return r.json(); }), fetch(base(path + '.pack')).then((r) => { if (!r.ok) throw new Error(path); return r.arrayBuffer(); })]);
    return { bytes: b, idx: i };
  }
  clip(p: Pack, id: string): Promise<AudioBuffer> | null { const e = p.idx[id]; return e ? this.c.decodeAudioData(p.bytes.slice(e[0], e[0] + e[1])) : null; }
}
