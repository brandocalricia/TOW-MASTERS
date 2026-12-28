// Checks the volume sliders in real Chrome. Exit code 1 when something is off.
//   node tools/audio/volumes.ts [port]
// 1. A quiet tone of its own pitch goes into every channel; the final output is measured with one slider at 0, 1, 25, 50, 75, 100:
//    it must follow the loudness curve and no other tone may move.
// 2. A real run with every channel sounding: each channel in turn goes to 0; exactly that one must fall silent and start no sound.
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5208', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 480, height: 300 } }), errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await p.goto(`http://localhost:${port}/?grey=1&q=low&bot=strong&map=pine&gear=end&hour=14`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); await p.mouse.click(50, 50);
const r = await p.evaluate(async () => {
  const { audio } = await import('/src/audio/audio.ts' as string), g = (window as any).__tm.game, CH = ['music', 'engine', 'effects', 'reward', 'ambience', 'driver', 'rider', 'menu'], wait = (s: number) => new Promise((f) => setTimeout(f, s * 1000)), now: Record<string, number> = {};
  await audio.unlock(); await audio.music.load(); await wait(0.2); audio.music.pause(); await wait(2); /* a new save plays a song at once, and a song hides the test tones */ let count: Record<string, number> = {}; const tap = audio.tap((_n: string, _t: number, _g: number, bus: string) => { count[bus] = (count[bus] ?? 0) + 1; }), c: AudioContext = tap.ctx, set = (k: string, v: number) => { now[k] = v; audio.setVolume(k, v); };
  for (const k of ['master', ...CH]) set(k, 1); while (c.state !== 'running') await wait(0.1);
  // part 1
  const an = c.createAnalyser(); an.fftSize = 32768; an.smoothingTimeConstant = 0; tap.node.connect(an); const F = CH.map((_, i) => Math.round((300 + i * 173) / (c.sampleRate / 32768)) * (c.sampleRate / 32768)), osc = CH.map((k, i) => { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = F[i]; q.gain.value = 0.02; o.connect(q).connect(tap.bus[k]); o.start(); return o; }), d = new Float32Array(16384);
  const read = async () => { await wait(1.25); an.getFloatFrequencyData(d); return F.map((f) => { const i = Math.round(f / (c.sampleRate / 32768)); return Math.max(d[i - 1], d[i], d[i + 1]); }); };
  const steps = [0, 0.01, 0.25, 0.5, 0.75, 1], base = await read(), curve: Record<string, number[]> = {}, drift: Record<string, number> = {};
  for (const k of ['master', ...CH]) { curve[k] = []; drift[k] = 0; for (const s of steps) { set(k, s); const x = await read(); if (k === 'master') curve[k].push(s === 0 ? ((c.state as string) === 'suspended' ? -Infinity : 0) : x[0] - base[0]); else { curve[k].push(x[CH.indexOf(k)] - base[CH.indexOf(k)]); x.forEach((v, i) => { if (CH[i] !== k) drift[k] = Math.max(drift[k], Math.abs(v - base[i])); }); } } }
  // dragging: the biggest jump between two neighbouring samples of a tone while its slider sweeps 100 to 0 and back in 1 step per 8 ms
  const t2 = c.createAnalyser(); t2.fftSize = 32768; tap.node.connect(t2); osc.forEach((o, i) => { if (i !== 2) o.stop(); }); const w = new Float32Array(32768), jump = () => { t2.getFloatTimeDomainData(w); let m = 0; for (let i = 2; i < w.length; i++) m = Math.max(m, Math.abs(w[i] - 2 * w[i - 1] + w[i - 2])); return m; };
  await wait(0.9); const calm = jump(); for (let i = 100; i >= 0; i -= 3) { set('effects', i / 100); await wait(0.008); } for (let i = 1; i <= 100; i += 3) { set('effects', i / 100); await wait(0.008); } const drag = jump(); set('effects', 1); osc[2].stop();
  // part 2
  const go = () => audio.startRun({ map: 'pine', boat: 'skiff', ride: 'wakeboard', driver: 'earl', riderVoice: 'chill', best: 0, sim: g.sim }); go(); audio.music.play(); g.onEvent = (e: any) => { audio.event(e, g.view); if (e.t === 'fall') setTimeout(() => { g.opts.seed++; g.restart(g.opts); go(); }, 900); }; const fr = g.frame.bind(g); g.frame = (dt: number) => { fr(dt); audio.update(g.view, { score: g.score.s.score, combo: g.score.combo, mult: g.score.mult }); };
  const zero = c.createGain(); zero.gain.value = 0; zero.connect(c.destination); const rms: Record<string, () => number> = {};
  for (const k of CH) { const a = c.createAnalyser(); a.fftSize = 32768; a.connect(zero); const buf = new Float32Array(32768); rms[k] = () => { try { tap.bus[k].connect(a); tap.trial[k].connect(a); } catch { /* connected */ } a.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return 10 * Math.log10(s / buf.length + 1e-20); }; rms[k](); }
  await wait(5); const run: Record<string, Record<string, number>> = {}, started: Record<string, number> = {};
  for (const off of ['nothing', ...CH]) { if (off !== 'nothing') set(off, 0); await wait(1.6); for (const k of CH) rms[k](); count = {}; const top: Record<string, number> = {}; for (let i = 0; i < 9; i++) { for (const k of CH) audio.tryOut(k); if (i % 3 === 0) audio.cue('bank', 0.7); await wait(0.6); for (const k of CH) top[k] = Math.max(top[k] ?? -200, rms[k]()); } run[off] = top; started[off] = count[off] ?? 0; if (off !== 'nothing') set(off, 1); await wait(0.5); }
  return { curve, drift, run, started, calm, drag };
});
await b.close(); const bad: string[] = [], S = [0, 1, 25, 50, 75, 100], f = (x: number | null) => (x === null || x < -150 ? 'silent' : x.toFixed(1)).padStart(8);
console.log('LOUDNESS AGAINST 100 (dB)   ' + S.map((s) => String(s).padStart(8)).join('') + '   others move by');
for (const [k, v] of Object.entries(r.curve) as [string, number[]][]) {
  console.log(k.padEnd(28) + v.map(f).join('') + (k === 'master' ? '' : `   ${r.drift[k].toFixed(3)} dB`)); if (v[0] !== null && v[0] > -95) bad.push(`${k} is not silent at 0`);
  for (let i = 1; i < 6; i++) { const want = (10 * Math.log2(S[i] / 100)), got = v[i]; if (i > 1 && got <= v[i - 1]) bad.push(`${k} does not rise at ${S[i]}`); if (Math.abs(got - want) > (S[i] === 1 ? 8 : 0.6)) bad.push(`${k} at ${S[i]}: ${got.toFixed(1)} dB instead of ${want.toFixed(1)}`); } if (r.drift[k] > 0.15) bad.push(`moving ${k} changes others by ${r.drift[k].toFixed(2)} dB`);
}
console.log(`\nclicks while dragging: sharpest corner ${r.drag.toExponential(1)}, steady tone ${r.calm.toExponential(1)}`); if (r.drag > r.calm * 1.6) bad.push('dragging clicks');
const K = Object.keys(r.run.nothing); console.log('\nA RUN WITH ONE CHANNEL AT 0 (loudest level, dB)\n' + 'at 0'.padEnd(12) + K.map((k) => k.padStart(9)).join('') + '   sounds started');
for (const [off, v] of Object.entries(r.run)) { console.log(off.padEnd(12) + K.map((k) => (v[k] < -150 ? 'silent' : v[k].toFixed(1)).padStart(9)).join('') + `   ${off === 'nothing' ? '' : r.started[off]}`); for (const k of K) if ((v[k] < -150) !== (k === off)) bad.push(k === off ? `${k} still sounds at 0` : `${k} fell silent when ${off} went to 0`); if (off !== 'nothing' && r.started[off]) bad.push(`${off} still starts sounds at 0`); }
if (errs.length) bad.push(...new Set(errs)); console.log(bad.length ? '\nPROBLEMS\n' + bad.join('\n') : '\nno problems'); process.exitCode = bad.length ? 1 : 0;
