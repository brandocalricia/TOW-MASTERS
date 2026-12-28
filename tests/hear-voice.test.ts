// The voice samples of the creator, with a stand-in for the browser's sound engine: which clip starts, and when the one before it stops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let clock = 10; const playing: { name: string; end: number }[] = [];
/** Answers every question of the sound engine with something harmless; only sources are watched. */
const any = (extra: Record<string, unknown> = {}): any => new Proxy(function () { /* node */ } as any, {
  get: (_t, k) => (k in extra ? extra[k as string] : k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), set: (_t, k, v) => { extra[k as string] = v; return true; }, apply: () => any(),
});
class FakeContext {
  constructor() {
    return any({
      get currentTime() { return clock; }, sampleRate: 100, state: 'running', resume: async () => {}, decodeAudioData: async (b: ArrayBuffer) => ({ duration: 1, name: String(new Uint32Array(b.slice(0, 4))[0]) + ':' + b.byteLength }),
      createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n), copyToChannel() {}, duration: n / 100 }),
      createBufferSource: () => { const me = { name: '', end: Infinity }; let buf: any; const s: any = { connect: (x: any) => x, start: () => { me.name = buf?.name ?? ''; playing.push(me); }, stop: (t: number) => { me.end = t; }, playbackRate: any(), set buffer(b: any) { buf = b; }, get buffer() { return buf; }, onended: null }; return s; },
    }) as any;
  }
}
Object.assign(globalThis, { AudioContext: FakeContext, Audio: class { constructor() { return any(); } }, document: { baseURI: 'http://x/' }, window: globalThis, addEventListener() {} });
globalThis.fetch = (async (u: URL | string) => { const p = 'public' + new URL(String(u)).pathname, b = readFileSync(p); return { ok: true, json: async () => JSON.parse(b.toString()), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; }) as any;
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setTimeout(r, 2)); }, running = () => playing.filter((p) => p.end > clock + 0.1);

test('creator voices: heard at once, one at a time, silent when the rider is turned off', async () => {
  const { audio } = await import('../src/audio/audio.ts'); await audio.unlock(); await settle(); playing.length = 0;
  const idx = JSON.parse(readFileSync('public/voice/rider.json', 'utf8')) as Record<string, [number, number]>, sizes = (v: string) => Object.keys(idx).filter((k) => k.startsWith(`rider_${v}-cheer-`)).map((k) => idx[k][1]);
  for (const v of ['gruff', 'bright', 'chill', 'bold', 'squeaky', 'posh']) { clock += 0.2; audio.hearVoice(v); await settle(); assert.equal(running().length, 1, `${v}: one voice only`); assert.ok(sizes(v).includes(Number(running()[0].name.split(':')[1])), `${v} plays its own recording`); }
  let n = playing.length; clock += 0.1; audio.hearVoice('posh'); await settle(); assert.equal(playing.length, n, 'the click right after the highlight does not start it again');
  clock += 1; audio.hearVoice('posh'); await settle(); assert.equal(playing.length, n + 1, 'a later click does');
  n = playing.length; clock += 1; audio.hearVoice('gruff'); audio.hearVoice('bright'); audio.hearVoice('squeaky'); await settle(); assert.equal(playing.length, n + 1, 'sweeping over three voices plays the last'); assert.equal(running().length, 1);
  audio.setVolume('rider', 0); n = playing.length; clock += 1; audio.hearVoice('chill'); await settle(); assert.equal(playing.length, n);
});
