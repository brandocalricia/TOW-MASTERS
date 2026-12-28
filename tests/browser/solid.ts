// Nothing solid may be invisible: in every picture of a ride, each obstacle, ramp and rail of the simulation within 150 m must really be drawn.
import type { Page } from 'playwright';

/** slow: every shader takes that many milliseconds more, to see that a run waits for its obstacles however slow the computer is. */
export async function solid(p: Page, url: string, maps: string[], slow = 0): Promise<string[]> {
  if (slow) await p.addInitScript((ms) => { const D = (window as any).GPUDevice?.prototype; if (!D) return; const f = D.createRenderPipelineAsync; D.createRenderPipelineAsync = function (x: any) { return f.call(this, x).then((q: any) => new Promise((ok) => setTimeout(() => ok(q), ms))); }; }, slow);
  await p.addInitScript(() => { // a shader cache that knows nothing, as on a new computer
    const D = (window as any).GPUDevice?.prototype; if (!D) return; const f = D.createShaderModule, nonce = Math.floor(Math.random() * 90000 + 10000); D.createShaderModule = function (x: any) { let k = 0; return f.call(this, { ...x, code: x.code.replace(/\b(\d+\.\d+)\b/g, (s: string) => (k++ < 3 && s.length < 6 ? s + '000' + nonce : s)) }); };
  });
  await p.goto(url); await p.waitForFunction(() => (window as any).__tm?.ready, null, { timeout: 120000 });
  return p.evaluate(async (maps) => {
    const w = window as any, a = w.__tm.app, s = a.save, B = a.game.ctx.renderer.backend, raf = () => new Promise((ok) => requestAnimationFrame(ok)), bad: string[] = [], drawn = new Set<any>(), draw = B.draw, render = a.frame.render; let where = '', pictures = 0, coils = 0; const seen = new Map<string, number>();
    B.draw = function (o: any, i: any) { drawn.add(o.object); return draw.call(this, o, i); };
    a.frame.render = function (...x: any[]) { drawn.clear(); render.apply(this, x); if (a.state !== 'run') return; pictures++; const P = a.game.modules.find((m: any) => m.name === 'props').m, S = a.game.sim, items = P.items.slice(0, P.n);
      const M = a.game.modules.find((m: any) => m.m?.pool && m.m?.gate)?.m; if (M) for (const c of M.pool) if (c.f && c.mesh.visible) { coils++; if (!drawn.has(c.mesh)) { const k = `${where}: ${c.f.kind} of the monster not drawn`; seen.set(k, (seen.get(k) ?? 0) + 1); } }
      for (const f of S.world.features) { if (f.kind !== 'solid' && f.kind !== 'ramp' && f.kind !== 'rail' || f.skin === 'monster' || f.hidden || f.done || f.d < S.d || f.d > S.d + 150) continue; const own = items.filter((i: any) => i.f === f), ok = own.length > 0 && own.every((i: any) => drawn.has(i.b.near) || drawn.has(i.b.far)); if (!ok) { const k = `${where}: ${f.kind} ${f.skin} ${own.length ? 'not drawn' : 'has no model'}`; seen.set(k, (seen.get(k) ?? 0) + 1); } } };
    s.flags.tutorial = s.flags.intro = true; s.goals.includes = () => true; s.look = JSON.parse(JSON.stringify(a.look()));
    const run = async (name: string, go: () => void) => { where = name; const o = a.game.sim, t = performance.now(); go(); while (!(a.state === 'run' && a.game.sim !== o)) { if (performance.now() - t > 90000) { bad.push(name + ': did not start'); return; } await raf(); } a.game.autopilot(true, 'strong'); const u = performance.now(); while (performance.now() - u < 2500) await raf(); };
    /** Down the course in strides, a picture after each: new kinds come into view all the time. */
    const course = async (name: string) => { where = name; a.game.sim.invuln = 1e9; for (let i = 0; i < 110; i++) { a.game.ahead(90); a.game.sim.invuln = 1e9; await raf(); if (a.state !== 'run') { a.restart(true); while (a.state !== 'run') await raf(); a.game.autopilot(true, 'strong'); } } };
    for (const [i, m] of maps.entries()) { s.pick.map = m; await run(i ? `${m} from ${maps[i - 1]}` : `${m} right after the title`, () => a.play({})); await run(`${m} again`, () => a.restart()); await course(`${m} along the course`); }
    where = 'preset change in a pause'; a.pause(); await raf(); a.set('preset', 'medium'); for (let i = 0; i < 30; i++) await raf(); await run('after a preset change', () => a.restart()); await course('medium along the course');
    if (pictures < 200) bad.push(`only ${pictures} pictures were looked at`); console.info(`solid: ${pictures} pictures, ${coils} parts of the monster`); return [...bad, ...[...seen].map(([k, n]) => `${k} in ${n} pictures`)];
  }, maps);
}
