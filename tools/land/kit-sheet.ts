// node tools/land/kit-sheet.ts <port> <out folder> <map[:piece,piece]> ...   Every scenery piece of a map alone in the real engine, from the water side and from closer at the corner.
// Pictures: <folder>/<map>_<piece>_0.png and _1.png; prints triangles. Needs a dev server (npx vite --port <port>).
import { chromium } from 'playwright'; import { mkdirSync } from 'node:fs';
const [port, out, ...maps] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const SKIP = ['halo', 'smoke', 'stand', 'sit', 'fly', 'ivy', 'shaft', 'sign', 'beam', 'tower', 'flame'], b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }), errs = new Set<string>();
for (const arg of maps) {
  const [map, only] = arg.split(':'), p = await b.newPage({ viewport: { width: 620, height: 460 } }); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.add(map + ' ' + m.text().slice(0, 500)); }); p.on('pageerror', (e) => errs.add('PAGE ' + e.message.slice(0, 300)));
  try {
    await p.goto(`http://localhost:${port}/?map=${map}&hour=15`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
    const names = await p.evaluate(async ([skip, only]) => {
      const t = (window as any).__tm, g = t.game, land = g.modules.find((m: any) => m.name === 'land').m, all: any = {}; t.hold(true); t.skip(0.3); g.freeCam = true; for (const s of [land.structures, land.dressing]) { const seen = new Set(); for (let d = 0; d < 40000 && seen.size < s.models.size; d += 128) { s.refresh(d, true); let fresh = false; for (const m of s.models.values()) if (m.n && !seen.has(m)) { seen.add(m); fresh = true; } if (fresh) for (let i = 0; i < 4; i++) { t.draw(); await new Promise((r) => requestAnimationFrame(r)); } } } // each model has to be drawn once where the game puts it
      for (const s of [land.structures, land.dressing]) { for (const [n, m] of s.models) { m.mesh.visible = false; if (!(skip as string[]).includes(n) && !n.endsWith('~') && (!only || (only as string).split(',').includes(n))) all[n] = m; } s.update = () => {}; } (window as any).ALL = all;
      const keep = [land.structures.group, land.dressing.group]; for (const c of g.ctx.scene.children) { let lit = keep.includes(c); c.traverse((q: any) => { lit ||= q.isLight; }); if (!lit) c.visible = false; } let L: any; g.ctx.scene.traverse((q: any) => { L ??= q.isLight ? q : null; }); g.ctx.scene.background = new L.color.constructor(0.16, 0.2, 0.25); g.ctx.scene.backgroundNode = null; return Object.entries(all).map(([n, m]: any) => [n, (m.g.index.count / 3) | 0]);
    }, [SKIP, only ?? ''] as const);
    for (const [n, tris] of names as [string, number][]) for (const v of [0, 1]) {
      await p.evaluate(async ([n, v]) => {
        const w = window as any, t = w.__tm, g = t.game, m = w.ALL[n as string], cam = g.ctx.camera, O = [g.sim.path.centre(0), 60, 0], C = cam.position.constructor; for (const q of Object.values(w.ALL) as any[]) q.mesh.visible = q === m; const A = m.a.array, B = m.b.array; A[0] = O[0]; A[1] = O[1]; A[2] = O[2]; A[3] = 0; B[0] = B[1] = B[2] = n === 'crate' ? 3 : n === 'bridge' ? 30 : 1; B[3] = 0.31; for (const a of [m.a, m.b]) { a.clearUpdateRanges(); a.needsUpdate = true; } m.g.instanceCount = 1; m.s1 = m.s2 = 1;
        m.g.computeBoundingBox?.(); const P = m.g.attributes.position, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) { const q = P.getComponent(i, k) * B[0]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } const c = [0, 1, 2].map((k) => O[k] + (lo[k] + hi[k]) / 2), R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2, dir = v ? [-0.62, 0.3, 0.72] : [-0.86, 0.22, -0.46], d = R * (v ? 1.45 : 2.5), at = v ? [c[0] - R * 0.12, c[1] - R * 0.05, c[2] + R * 0.2] : c;
        cam.position.copy(new C(at[0] + dir[0] * d, at[1] + dir[1] * d, at[2] + dir[2] * d)); cam.lookAt(at[0], at[1], at[2]); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (let i = 0; i < (v ? 14 : 40); i++) { t.draw(); await new Promise((r) => requestAnimationFrame(r)); if (i === 5 && !v) await new Promise((r) => setTimeout(r, 150)); }
      }, [n, v] as const); await p.screenshot({ path: `${out}/${map}_${n}_${v}.png` }); if (!v) console.log(map, n, tris);
    }
  } catch (e) { errs.add('FAILED ' + map + ' ' + (e as Error).message.slice(0, 400)); } await p.close();
}
console.log([...errs].slice(0, 8).join('\n') || 'no console errors'); await b.close();
