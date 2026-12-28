// Plays the game with sound in real Chrome (bot riding, grey shapes) and records the final mix, so it can be measured and transcribed.
//   node tools/audio/record.ts out.webm "map=pine&hour=18" <seconds> <port> '{"boat":"skiff","ride":"woodskis","driver":"earl","music":true,"weather":"clear"}' ['js run after start']
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [out = '.scratch/rec.webm', query = 'map=pine', sec = '30', port = '5208', opt = '{}', js = ''] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 640, height: 400 } }), errs: string[] = [];
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push('PAGE ' + e.message + (e.stack ?? '').slice(0, 300)));
await p.goto(`http://localhost:${port}/?grey=1&q=low&bot=strong&${query}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 60000 }); await p.mouse.click(50, 50);
const r = await p.evaluate(async ({ sec, o, js }) => {
  const { audio } = await import('/src/audio/audio.ts' as string), g = (window as any).__tm.game, P = new URLSearchParams(location.search), log: string[] = [], shots: string[] = [], subs: string[] = [], tracks: string[] = [];
  let t0 = performance.now(); const T = () => ((performance.now() - t0) / 1000).toFixed(2);
  await audio.unlock(); audio.onSubtitle = (x: string, w: string, s: number) => subs.push(`${T()} ${w}: ${x} (${s.toFixed(1)}s)`); audio.music.onTrack = (t: any) => tracks.push(t.title);
  audio.setDriver({ on: true, lang: o.lang ?? "medium", frequency: o.frequency ?? 0.6, subtitles: true }); await audio.music.load(); if (o.genre) audio.music.setEnabled(audio.music.tracks.filter((t: any) => t.genre === o.genre).map((t: any) => t.id)); for (const k in o.vol ?? {}) audio.setVolume(k, o.vol[k]);
  const start = () => audio.startRun({ map: P.get('map') ?? 'pine', boat: o.boat ?? 'skiff', ride: o.ride ?? 'woodskis', driver: o.driver ?? 'earl', riderVoice: o.voice ?? 'chill', best: o.best ?? 0, sim: g.sim });
  start(); if (o.music) audio.music.play(); await new Promise((r) => setTimeout(r, 400));
  let c0 = 0; const tap = audio.tap((n: string, at: number, g: number) => { if (c0) shots.push(`${(at - c0).toFixed(2)} ${n} ${g.toFixed(2)}`); }), dst = tap.ctx.createMediaStreamDestination(), an = tap.ctx.createAnalyser(); tap.node.connect(dst); tap.node.connect(an);
  const lv: Record<string, number[]> = {}, zero = tap.ctx.createGain(); zero.gain.value = 0; zero.connect(tap.ctx.destination); const meters = Object.keys(tap.bus).filter((k) => k !== 'master').map((k) => { const a = tap.ctx.createAnalyser(); a.fftSize = 4096; a.connect(zero); tap.bus[k].connect(a); lv[k] = []; const f = new Float32Array(4096); return () => { a.getFloatTimeDomainData(f); let s = 0; for (const v of f) s += v * v; lv[k].push(Math.round(100 * Math.log10(s / 4096 + 1e-10)) / 10); }; }); setInterval(() => { if (c0) for (const m of meters) m(); }, 100);
  const cost: number[] = []; let falls = 0, evs: Record<string, number> = {}; const fr = g.frame.bind(g);
  g.onEvent = (e: any) => { evs[e.t] = (evs[e.t] ?? 0) + 1; log.push(`${T()} ${e.t}${e.why ? ':' + e.why : ''}${e.trick ? ` air ${e.trick.air.toFixed(2)} h ${e.trick.height.toFixed(1)} ${e.trick.grade}` : ''}`); audio.event(e, g.view); if (e.t === 'fall') { falls++; setTimeout(() => { g.opts.seed++; g.restart(g.opts); start(); }, 2600); } };
  g.frame = (dt: number) => { fr(dt); const a = performance.now(); audio.update(g.view, { score: g.score.s.score, combo: g.score.combo, mult: g.score.mult }); cost.push(performance.now() - a); };
  if (js) (0, eval)(js); t0 = performance.now(); c0 = tap.ctx.currentTime; const rec = new MediaRecorder(dst.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }), ch: Blob[] = []; rec.ondataavailable = (e) => ch.push(e.data); rec.start(500); await new Promise((r) => setTimeout(r, sec * 1000)); await new Promise((r) => { rec.onstop = r; rec.stop(); });
  const u = new Uint8Array(await new Blob(ch).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); cost.sort((a, b) => a - b);
  return { b64: btoa(s), subs, tracks, evs, falls, log, shots, lv, state: tap.ctx.state, frames: cost.length, avg: cost.reduce((a, b) => a + b, 0) / cost.length, p99: cost[Math.floor(cost.length * 0.99)], max: cost.at(-1) };
}, { sec: Number(sec), o: JSON.parse(opt), js });
await b.close(); writeFileSync(out, Buffer.from(r.b64, 'base64')); writeFileSync(out + '.log', r.log.join('\n')); writeFileSync(out + '.levels', JSON.stringify(r.lv)); writeFileSync(out + '.shots', r.shots.join('\n'));
console.log(JSON.stringify({ ...r, b64: undefined, log: undefined, shots: undefined, lv: undefined }, null, 1)); console.log([...new Set(errs)].slice(0, 8).join('\n') || 'no console errors');
