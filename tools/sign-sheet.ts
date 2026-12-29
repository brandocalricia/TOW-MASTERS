// node tools/sign-sheet.ts [port] [storm|coins|both|monster]
// Contact sheets in .scratch/signs, taken in full motion: Storm Front in a real ride at top speed with a hazard, ramp or rail 2.5 s and 4 s ahead, by day, at dusk, at night and in a squall;
// and the coin with the four power-ups on all seven maps. monster: the pieces of the sea monster 2.5 s ahead, by day and in a squall.
import { chromium } from 'playwright'; import { spawnSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { MAP_ORDER } from '../src/data/maps.ts';
const [port = '5313', what = 'both', marks = 'shape'] = process.argv.slice(2), DIR = '.scratch/signs'; mkdirSync(DIR, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
const open = async (q: string, w: number, h: number) => { const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); p.on('console', (m) => { if (m.type() === 'error') console.log('page:', m.text().slice(0, 400)); }); p.on('pageerror', (e) => console.log('page:', e.message)); await p.goto(`http://localhost:${port}/?${q}`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 }); return p; };
const tile = (files: string[], out: string, cols: number, w: number) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=${w}:-2[a${i}]`).join(';') + ';' + files.map((_, i) => `[a${i}]`).join('') + `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${i % cols ? Array.from({ length: i % cols }, () => 'w0').join('+') : 0}_${i >= cols ? Array.from({ length: Math.floor(i / cols) }, () => 'h0').join('+') : 0}`).join('|')}`, '-q:v', '3', out]); if (r.status) console.log(String(r.stderr)); };
try {
  if (what === 'storm' || what === 'both') {
    const files: string[] = [];
    for (const [name, weather, hour] of [['day', 'storm', 13], ['dusk', 'storm', 18.6], ['night', 'storm', 23.5], ['squall', 'squall', 14]] as const) {
      const p = await open(`map=storm&weather=${weather}&hour=${hour}&bot=strong&seed=11`, 1440, 900);
      await p.evaluate(async (mk) => { const t = (window as any).__tm, g = t.game, S = g.sim; t.hold(true); S.invuln = 9999; S.tun.vTop = 23; g.modules.find((m: any) => m.name === 'props').m.setHazardMarkers(mk); let i = 0; while (S.d < 3300 && i++ < 60000) { S.step(g.bot.step(S)); S.events.length = 0; if (S.mode === 'fall') S.respawn(); } g.timePaused = true; }, marks);
      let k = 0; for (const want of ['mine', 'ramp', 'wreck', 'rail']) for (const sec of [4, 2.5]) {
        const note = await p.evaluate(async ([want, sec]) => { const t = (window as any).__tm, g = t.game, S = g.sim, near = (f: any) => f.d - (f.kind === 'rail' ? f.len / 2 : 0) - S.d, w = window as any;
          if (sec === 4) w.__f = null; let i = 0; for (; i < 4000; i++) { const live = i % 30 === 0 || (w.__f && near(w.__f) < Number(sec) * S.speed + 9); if (live) { t.draw(); await new Promise((r) => requestAnimationFrame(r)); } else g.frame(1 / 60); /* draw() steps the ride too: one step for one picture, or everything smears */ if (S.mode === 'fall') S.respawn(); S.invuln = 9999; if (!w.__f) w.__f = S.world.features.find((f: any) => (f.skin === want || f.kind === want) && !f.done && near(f) > 4 * S.speed && near(f) < 4 * S.speed + 6) ?? null; if (w.__f && near(w.__f) <= Number(sec) * S.speed) break; }
          const f = w.__f; return f ? `${want} ${near(f).toFixed(0)} m, ${S.speed.toFixed(1)} m/s, u ${f.u.toFixed(1)}` : 'none'; }, [want, sec] as const);
        const f = `${DIR}/${name}_${k++}_${want}_${sec}.png`; await p.screenshot({ path: f }); console.log(f, note); files.push(f);
      }
      await p.close(); tile(files.slice(-8), `${DIR}/${name}.jpg`, 2, 960);
    }
    tile(files.filter((f) => /mine|ramp/.test(f)), `${DIR}/storm-sheet.jpg`, 4, 720);
  }
  if (what === 'coins' || what === 'both') {
    const files: string[] = [];
    for (const map of MAP_ORDER) {
      const p = await open(`map=${map}&bot=strong&seed=5`, 1200, 420);
      await p.evaluate(async () => { const t = (window as any).__tm, g = t.game, S = g.sim; t.hold(true); let i = 0; while (S.d < 300 && i++ < 40000) { S.step(g.bot.step(S)); S.events.length = 0; if (S.mode === 'fall') S.respawn(); } S.invuln = 99; for (let k = 0; k < 60; k++) g.frame(1 / 60);
        g.timePaused = true; g.freeCam = true; S.step = () => {}; S.world.features = []; const P = g.modules.find((m: any) => m.name === 'props').m; P.reset(); const d = S.d + 40, mk = (id: number, kind: string, skin: string, u: number, y = 1.3) => ({ id, kind, skin, d, u, y, len: 0, w: 0, h: 0, r: 0.9, rate: 0, variant: 0, spot: '', done: false });
        P.onFeatures([mk(1, 'coin', 'coin', -3.4), mk(2, 'coin', 'coin', -2), ...['magnet', 'boost', 'slowmo', 'shield'].map((s, i) => mk(3 + i, 'power', s, -0.2 + i * 1.7))], g.ctx); for (const it of P.items.slice(0, 6)) if (it) it.yaw = -(P.uTime ?? 0);
        const c = g.ctx.camera, x = S.path.centre(d) + 0.6, y = 0.6 + g.waterY(x, -d) * 0.5; for (let k = 0; k < 70; k++) { c.position.set(x, y + 1.1, -d + 6.2); c.fov = 24; c.lookAt(x, y + 0.75, -d); c.updateProjectionMatrix(); c.updateMatrixWorld(); g.frame(k < 40 ? 1 / 60 : 0); t.draw(); await new Promise((r) => requestAnimationFrame(r)); } });
      const f = `${DIR}/coin_${map}.png`; await p.screenshot({ path: f }); files.push(f); await p.close();
    }
    tile(files, `${DIR}/coin-sheet.jpg`, 2, 900);
  }
  if (what === 'monster') {
    const files: string[] = [];
    for (const weather of ['storm', 'squall']) {
      const p = await open(`map=storm&weather=${weather}&hour=13&bot=strong&seed=11`, 1440, 900);
      await p.evaluate(async (mk) => { const t = (window as any).__tm, g = t.game, S = g.sim; t.hold(true); S.invuln = 9999; S.tun.vTop = 23; g.modules.find((m: any) => m.name === 'props').m.setHazardMarkers(mk); let i = 0; while (S.d < 2600 && i++ < 60000) { S.step(g.bot.step(S)); S.events.length = 0; if (S.mode === 'fall') S.respawn(); } S.summon(7, 0, 0.5); g.timePaused = true; }, marks);
      let k = 0; for (const want of ['ramp', 'rail', 'solid']) {
        const note = await p.evaluate(async (want) => { const t = (window as any).__tm, g = t.game, S = g.sim; let f: any = null, far = 0; for (let i = 0; i < 6000; i++) { t.draw(); await new Promise((r) => requestAnimationFrame(r)); if (S.mode === 'fall') S.respawn(); S.invuln = 9999; if (!f) f = S.monster?.parts.find((q: any) => q.kind === want && q.d - q.len / 2 - S.d > 75) ?? null; if (f && (far = f.d - (want === 'rail' ? f.len / 2 : 0) - S.d) <= 2.5 * S.speed) break; } return f ? `${want} ${far.toFixed(0)} m, ${S.speed.toFixed(1)} m/s` : 'none'; }, want);
        const f = `${DIR}/monster_${weather}_${k++}_${want}.png`; await p.screenshot({ path: f }); console.log(f, note); files.push(f);
      }
      await p.close();
    }
    tile(files, `${DIR}/monster.jpg`, 3, 720);
  }
} finally { await b.close(); }
