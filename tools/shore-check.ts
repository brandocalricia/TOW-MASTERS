// node tools/shore-check.ts [port] [map,map]   Walks the first 5 km of every map in the real game and checks what stands on the shore:
// nothing solid within 14.2 m of the boat's line, no scene, cabin or ruin inside a showpiece or hidden area. Also counts the land's triangles.
import { chromium } from 'playwright'; import { MAP_ORDER } from '../src/data/maps.ts'; import { AREA_AHEAD, AREA_OUT, areaAt, areaVariant, showAt } from '../src/data/places.ts'; import type { MapId } from '../src/data/maps.ts';
const [port = '5205', only = ''] = process.argv.slice(2), LANE = 14.2, SOFT = /^(halo|smoke|fly|flame|beam|shaft|ivy|arch|bridge|aque|bunting|strings|sign|tower|quay|quayfar|crane)/; let bad = 0;
const HALF: Partial<Record<MapId, [number, number]>> = { pine: [46, 40], redrock: [72, 40], glacier: [95, 80], sunken: [46, 24], neon: [7, 94] };
for (const map of (only ? only.split(',') : MAP_ORDER) as MapId[]) {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } });
  try {
    await p.goto(`http://localhost:${port}/?map=${map}&hour=15&bot=strong&seed=5`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 90000 });
    const r = await p.evaluate(async () => {
      const t = (window as any).__tm, g = t.game, S = g.sim; t.hold(true); S.invuln = 999; const land = g.modules.find((m: any) => m.name === 'land').m, out: [string, string, number, number, number][] = [], seen = new Set<string>(), tris: number[] = [];
      const walk = () => { for (const [who, s] of [['structures', land.structures], ['dressing', land.dressing]] as const) for (const c of s.cells.values()) for (const [name, l] of c.items) for (let i = 0; i < l.length; i += 8) { const d = -l[i + 2], k = `${name}|${l[i].toFixed(1)}|${d.toFixed(1)}`; if (seen.has(k)) continue; seen.add(k); const m = s.models.get(name); if (!m || l[i + 1] > 5) continue; /* people on a rope bridge */ const bb = m.mesh.geometry.boundingBox ?? (m.mesh.geometry.computeBoundingBox(), m.mesh.geometry.boundingBox), a = l[i + 3], body = name === 'stand' || name === 'sit' /* people are stored in whole numbers, thousands per metre: their box says nothing */, w = body ? 0.6 : Math.max(-bb.min.x, bb.max.x) * l[i + 4], z = body ? 0.6 : Math.max(-bb.min.z, bb.max.z) * l[i + 6]; out.push([who, name, d, l[i] - S.path.centre(d), Math.abs(w * Math.cos(a)) + Math.abs(z * Math.sin(a))]); } };
      for (let n = 0; n < 10; n++) { let i = 0; while (S.d < 150 + n * 520 && i++ < 60000) { S.step(g.bot.step(S)); S.events.length = 0; if (S.mode === 'fall') S.respawn(); } for (let k = 0; k < 60; k++) { g.frame(1 / 60); if (k % 6 === 0) await new Promise((q) => setTimeout(q, 25)); } t.draw(); walk(); tris.push(land.bakeList().reduce((a: number, q: any) => a + q.tris, 0)); }
      return { out, tris };
    });
    for (const [, n, , , w] of r.out) if (!(w < 400)) { console.log(`FAIL  ${map}: ${n} is ${w.toFixed(0)} m wide: the check cannot read this piece`); bad++; break; }
    const lane = r.out.filter(([, n, , u, w]) => !SOFT.test(n) && Math.abs(u) - w < LANE), inside = r.out.filter(([, n, d, u, w]) => { if (/^(halo|smoke|fly|quay|quayfar)/.test(n)) return false; const s = HALF[map], q = Math.min(w, 6) * 0.5, D = areaAt(map, d); if (s && !(map === 'glacier' && u < 0) && Math.abs(d - showAt(map, d)) < s[0] + q && Math.abs(u) < s[1] + q) return true; return Math.hypot(d - D - AREA_AHEAD, u - (areaVariant(D) ? AREA_OUT : -AREA_OUT)) < 9 + q; });
    bad += lane.length + inside.length; const show = (l: typeof r.out) => [...new Set(l.map(([, n, d, u, w]) => `${n}@${d.toFixed(0)}/${u.toFixed(0)} r${w.toFixed(1)}`))].slice(0, 6).join(', ');
    console.log(`${lane.length + inside.length ? 'FAIL' : 'ok  '} ${map.padEnd(8)} ${r.out.length} things, ${lane.length} in the lane${lane.length ? ` (${show(lane)})` : ''}, ${inside.length} inside a place${inside.length ? ` (${show(inside)})` : ''}; land ${Math.round(r.tris.reduce((a, q) => a + q, 0) / r.tris.length / 1000)}k triangles on average, ${Math.round(Math.max(...r.tris) / 1000)}k at most`);
  } catch (e) { console.log('FAILED', map, (e as Error).message.slice(0, 200)); bad++; }
  await b.close();
}
process.exitCode = bad ? 1 : 0;
