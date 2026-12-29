// Compares, for every piece the game placed on a map, the height it was given with the ground mesh that is really drawn under it.
// node tools/checks/ground-gap.ts <port of a dev server> [maps]   Largest gap per map; fails above 12 cm. Reads the vertices on the graphics card's side of the game, not the formula.
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5173', maps = process.argv.slice(3).length ? process.argv.slice(3) : ['pine', 'coral', 'redrock', 'glacier', 'sunken'], LIMIT = 0.12;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }); let bad = 0;
for (const map of maps) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); await p.goto(`http://localhost:${port}/?map=${map}&hour=14&seed=7`); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
  const r = await p.evaluate(async () => {
    const t = (window as any).__tm, g = t.game, C = g.ctx.camera, out: any[] = [], count = { pieces: 0, plants: 0 }, seen = new Set<string>(); t.hold(true); g.freeCam = true;
    // not on the ground: they float, hang, stand in the water on piles or are ruins sunk into it on purpose
    const OFF = new Set(['halo', 'smoke', 'bridge', 'sign', 'board', 'beam', 'fly', 'shaft', 'ivy', 'dock', 'jetty', 'rowboat', 'raft', 'rod', 'flame', 'boathouse', 'canoe', 'crabpots', 'quay', 'arch0', 'arch1', 'aque0', 'aque1', 'keep0', 'keep1', 'keep2', 'wall0', 'wall1', 'wall2', 'dome', 'col0', 'col1', 'slab', 'statue', 'strings', 'mine', 'rig', 'ship']);
    for (let d = 100; d <= 1700; d += 100) {
      C.position.set(g.sim.path.centre(d), 4, -d); C.lookAt(g.sim.path.centre(d + 60), 2, -d - 60); C.updateMatrixWorld(); for (let i = 0; i < 70; i++) { t.draw(); await new Promise((r) => requestAnimationFrame(r)); }
      const land: any[] = []; g.ctx.scene.traverse((o: any) => { if (o.name === 'land0' && o.visible) land.push(o.geometry); });
      const tris: Float32Array[] = []; for (const q of land) { const P = q.attributes.position.array as Float32Array, ix = q.index.array, a = new Float32Array(ix.length * 3); for (let i = 0; i < ix.length; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = P[ix[i] * 3 + k]; tris.push(a); }
      const under = (x: number, z: number, y: number): number | null => { let best: number | null = null; for (const a of tris) for (let i = 0; i < a.length; i += 9) {
        const x0 = a[i], z0 = a[i + 2]; if (Math.abs(z0 - z) > 3 || Math.abs(x0 - x) > 12) continue; const x1 = a[i + 3] - x0, z1 = a[i + 5] - z0, x2 = a[i + 6] - x0, z2 = a[i + 8] - z0, D = x1 * z2 - x2 * z1; if (Math.abs(D) < 1e-6) continue; const u = ((x - x0) * z2 - x2 * (z - z0)) / D, v = (x1 * (z - z0) - (x - x0) * z1) / D; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue; const h = a[i + 1] + (a[i + 4] - a[i + 1]) * u + (a[i + 7] - a[i + 1]) * v; if (best === null || Math.abs(h - y) < Math.abs(best - y)) best = h; } return best; };
      const near = (l: number[] | undefined, x: number, z: number) => { if (l) for (let i = 0; i < l.length; i += 8) if (Math.hypot(l[i] - x, l[i + 2] - z) < 1.6) return true; return false; };
      const look = (name: string, x: number, y: number, z: number, sunk: number, kind: 'pieces' | 'plants') => { if (Math.abs(z + d) > 60) return; const id = name + x.toFixed(2) + z.toFixed(2); if (seen.has(id)) return; seen.add(id); const h = under(x, z, y); if (h === null || (kind === 'pieces' && (h < -0.05 || (name === 'stand' && y - h > 5)))) return; /* afloat or on a jetty; on the rope bridge or a roof */ count[kind]++; out.push([name, +(y + sunk - h).toFixed(3), Math.round(-z), +(x - g.sim.path.centre(-z)).toFixed(1), +y.toFixed(2)]); };
      g.ctx.scene.traverse((o: any) => { const G = o.geometry; if (o.name === 'boulders') { const a = G.attributes.iA.array; for (let i = 0; i < G.instanceCount; i++) look('boulder', a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3] * 0.22, 'plants'); } });
      for (const m of g.modules) for (const s of [m.m, ...Object.values(m.m ?? {})] as any[]) if (s?.cells instanceof Map) for (const c of s.cells.values()) if (c?.items instanceof Map) for (const [n, l] of c.items) if (!OFF.has(n) && !n.endsWith('~')) for (let i = 0; i < l.length; i += 8) if (n !== 'sit' || !near(c.items.get('table'), l[i], l[i + 2])) /* on a picnic bench */ look(n, l[i], l[i + 1], l[i + 2], n === 'cabin' ? 0.25 : 0.06, 'pieces');
    }
    out.sort((p, q) => q[1] - p[1]); return { count, kinds: [...new Set(out.map((o) => o[0]))], top: out.filter((o) => o[0] !== 'boulder').slice(0, 6), stones: out.filter((o) => o[0] === 'boulder').slice(0, 3) };
  });
  const most = Math.max(0, r.top[0]?.[1] ?? 0); if (most > LIMIT) bad++; console.log(`${map}: ${r.count.pieces} pieces, ${r.count.plants} stones; largest gap in the air ${(most * 100).toFixed(1)} cm, stones ${(Math.abs(r.stones[0]?.[1] ?? 0) * 100).toFixed(1)} cm`); console.log('  ', JSON.stringify(r.top), r.kinds.join(' ')); await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
