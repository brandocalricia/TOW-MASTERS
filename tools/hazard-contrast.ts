// node tools/hazard-contrast.ts [port] [map,map] [off|shape|high]
// Can every hazard be seen in time? Puts each hazard skin of each map exactly 2.5 seconds ahead of the rider at dawn, noon, dusk and night,
// photographs it through the ride camera, cuts out its true outline, and compares its colours with the ring of picture around it (CIELAB).
// stands = how far the hazard's pixels are from the ring's average colour at the same height; noise = how far the ring's own pixels are from it (glitter, foam).
// Pass: stands is 14 or more and at least 1.2 times the noise. Pictures go to .scratch/hz.
import { chromium } from 'playwright'; import { spawnSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
import { MAPS, MAP_ORDER, type MapId } from '../src/data/maps.ts'; import { SOLID_SHAPE } from '../src/sim/world.ts';
const [port = '5205', only = '', marks = 'off'] = process.argv.slice(2), maps = only ? (only.split(',') as MapId[]) : MAP_ORDER, HOURS: [string, number][] = [['dawn', 6.4], ['noon', 12.5], ['dusk', 18.3], ['night', 23.2]], SECONDS = 2.5;
const MIN_DE = 14, MIN_RATIO = 1.2; mkdirSync('.scratch/hz', { recursive: true });
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), LUT = Float64Array.from({ length: 256 }, (_, i) => lin(i / 255)), f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const lab = (b: Buffer, i: number) => { const r = LUT[b[i]], g = LUT[b[i + 1]], u = LUT[b[i + 2]], x = f((0.4124 * r + 0.3576 * g + 0.1805 * u) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * u), z = f((0.0193 * r + 0.1192 * g + 0.9505 * u) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const raw = (png: Buffer) => spawnSync('ffmpeg', ['-v', 'error', '-i', '-', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { input: png, maxBuffer: 1 << 26 }).stdout;
let bad = 0, n = 0;
for (const map of maps) {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  try {
    await p.goto(`http://localhost:${port}/?map=${map}&hour=12&bot=strong&seed=5`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 });
    await p.evaluate(async (mk) => {
      const t = (window as any).__tm, g = t.game, S = g.sim; t.hold(true); S.invuln = 999; let i = 0; while (S.d < 640 && i++ < 40000) { S.step(g.bot.step(S)); S.events.length = 0; if (S.mode === 'fall') S.respawn(); }
      g.bot = null; for (let k = 0; k < 90; k++) { g.frame(1 / 60); if (S.mode === 'fall') S.respawn(); } g.timePaused = true; S.step = () => {}; S.world.features = []; const P = g.modules.find((m: any) => m.name === 'props').m; P.setHazardMarkers(mk);
      const w = window as any; w.__one = async (skin: string, r: number, h: number, v: number, frames: number) => { P.reset(); const d = S.d + 2.5 * S.speed, u = (S.u < 0 ? -1 : 1) * Math.max(6.5, Math.abs(S.u)); /* the rider's own side, where the boat does not hide it */ if (skin) P.onFeatures([{ id: 1, kind: 'solid', skin, d, u, y: 0, len: 0, w: 0, h, r, rate: 0, variant: v, spot: '', done: false }], g.ctx); for (let k = 0; k < frames; k++) { g.frame(k < 3 || frames > 30 ? 1 / 60 : 0); t.draw(); await new Promise((q) => requestAnimationFrame(q)); } const c = g.ctx.camera, V = c.position.clone(), x = S.path.centre(d) + u, y = g.waterY(x, -d), at = (a: number, e: number) => { V.set(x + a, y + e, -d).project(c); return [(V.x * 0.5 + 0.5) * innerWidth, (0.5 - V.y * 0.5) * innerHeight]; }; const x0 = Math.floor(Math.min(at(-r, h)[0], at(-r, 0)[0]) - 34), y0 = Math.floor(at(0, h)[1] - 34), W = Math.ceil(at(r, 0)[0] - x0 + 34), H = Math.ceil(at(0, 0)[1] - y0 + 30), cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d')!; cx.fillStyle = '#fff';
        if (skin) for (const bt of P.bat.values()) for (const im of [bt.near, bt.far]) if (im.visible && im.count && (im === bt.near ? bt.n : bt.f)) { const ps = im.geometry.attributes.position, ix = im.geometry.index, M = im.matrixWorld.clone(); M.fromArray(im.instanceMatrix.array, 0); const q = new Float32Array(ps.count * 3); for (let i = 0; i < ps.count; i++) { V.fromBufferAttribute(ps, i).applyMatrix4(M); q[i * 3 + 2] = V.y - y; V.project(c); q[i * 3] = (V.x * 0.5 + 0.5) * innerWidth - x0; q[i * 3 + 1] = (0.5 - V.y * 0.5) * innerHeight - y0; } cx.beginPath(); for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); let b = ix.getX(i + 1), d2 = ix.getX(i + 2); if (Math.min(q[a * 3 + 2], q[b * 3 + 2], q[d2 * 3 + 2]) < 0.05) continue; if ((q[b * 3] - q[a * 3]) * (q[d2 * 3 + 1] - q[a * 3 + 1]) < (q[d2 * 3] - q[a * 3]) * (q[b * 3 + 1] - q[a * 3 + 1])) { const t = b; b = d2; d2 = t; } /* one winding, or front and back cancel out */ cx.moveTo(q[a * 3], q[a * 3 + 1]); cx.lineTo(q[b * 3], q[b * 3 + 1]); cx.lineTo(q[d2 * 3], q[d2 * 3 + 1]); cx.closePath(); } cx.fill(); }
        const im = cx.getImageData(0, 0, W, H).data; let mask = ''; for (let i = 3; i < im.length; i += 4) mask += im[i] > 127 ? '1' : '0'; return { x0, y0, W, H, mask, speed: S.speed }; };
    }, marks);
    for (const [hn, hour] of HOURS) {
      await p.evaluate(async (h) => { const w = window as any; w.__tm.game.hour = h; await w.__one('', 1, 1, 0, 100); }, hour);
      for (const skin of new Set([...MAPS[map].solids.map((s) => s[0]), ...MAPS[map].movers])) {
        const sh = SOLID_SHAPE[skin], h = Math.min(sh.h, 9), o = await p.evaluate(([s, r, e]) => (window as any).__one(s, r, e, 1, 22), [skin, sh.r, h] as const), { W, H, mask } = o, A = await p.screenshot({ clip: { x: o.x0, y: o.y0, width: W, height: H } }), a = raw(A);
        const near = (i: number) => { const X = i % W, Y = (i / W) | 0; for (let e = 0; e < 32; e++) { const R = 3 + (e & 3) * 4, t = (e * Math.PI) / 16, X2 = Math.round(X + Math.cos(t) * R), Y2 = Math.round(Y + Math.sin(t) * R); if (X2 >= 0 && Y2 >= 0 && X2 < W && Y2 < H && mask[Y2 * W + X2] === '1') return true; } return false; };
        const px = [...mask].map((c, i) => (c === '1' ? 1 : near(i) ? 2 : 0)), L = px.map((k, i) => (k ? lab(a, i * 3) : null)), band = Math.max(5, Math.round(H / 12)), rows = Array.from({ length: H }, () => [0, 0, 0, 0]); px.forEach((k, i) => { if (k === 2) { const q = rows[(i / W) | 0]; for (let j = 0; j < 3; j++) q[j] += L[i]![j]; q[3]++; } });
        const ring = rows.map((_, y) => { const q = [0, 0, 0, 0]; for (let w = band; w <= H && q[3] < 12; w += band) { q.fill(0); for (let e = Math.max(0, y - w); e <= Math.min(H - 1, y + w); e++) for (let j = 0; j < 4; j++) q[j] += rows[e][j]; } return q.map((v) => v / (q[3] || 1)); }); // average of the surroundings at about the same height, so sky is compared with sky and sea with sea
        let st = 0, m = 0, no = 0, rn = 0; px.forEach((k, i) => { if (!k) return; const v = L[i]!, r = ring[(i / W) | 0], e = Math.hypot(v[0] - r[0], v[1] - r[1], v[2] - r[2]); if (k === 1) { st += e; m++; } else { no += e; rn++; } }); st /= m || 1; no /= rn || 1;
        const ok = m > 20 && st >= MIN_DE && st >= MIN_RATIO * no; n++; if (!ok) bad++; writeFileSync(`.scratch/hz/${map}_${hn}_${skin}.png`, A); const last = `${ok ? 'ok  ' : 'FAIL'} ${map.padEnd(8)} ${hn.padEnd(5)} ${skin.padEnd(12)} stands ${st.toFixed(0).padStart(3)}  noise ${no.toFixed(0).padStart(3)}  ${m} px at ${(SECONDS * o.speed).toFixed(0)} m`; console.log(last);
      }
    }
  } catch (e) { console.log('FAILED', map, (e as Error).message.slice(0, 200)); bad++; }
  await b.close();
}
console.log(`${n - bad} of ${n} pass`);
