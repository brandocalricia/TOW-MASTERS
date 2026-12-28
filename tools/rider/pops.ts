// Lists the moments a joint moves faster than a person can: node tools/rider/pops.ts "ride=proboard&seconds=120&gear=start" [limit deg/s]
import { run, Speeds } from './lab.ts';
const q = new URLSearchParams(process.argv[2] ?? ''), lim = Number(process.argv[3] ?? 1500), n: Record<string, number> = {}; let sp: Speeds | null = null, k = 0, from = 0, shown = 0;
for await (const f of run({ bot: q.get('bot') ?? 'strong', ride: q.get('ride') ?? undefined, gear: q.get('gear') ?? undefined, preset: Number(q.get('preset') ?? 0), goofy: q.get('goofy') ? q.get('goofy') === '1' : undefined, seed: Number(q.get('seed') ?? 5) })) {
  if (f.t > Number(q.get('seconds') ?? 60)) break; sp ??= new Speeds(f.rig); if (f.sim.mode === 'fall') { sp.fresh = true; k = 0; continue; } const v = sp.step(f.rig, 1 / 60); if (++k < 20) continue;
  const bad = sp.j.map(([name], i) => [name, v[i]] as const).filter(([name, x]) => name !== 'hips' && x > lim); from++; if (bad.length) { for (const [b] of bad) n[b] = (n[b] ?? 0) + 1; const a = f.anim as any; if (shown++ < Number(q.get('show') ?? 40)) console.log(f.t.toFixed(2), f.sim.mode, f.sim.airT.toFixed(2), f.sim.timeToLand().toFixed(2), f.sim.sig?.id ?? '', f.sim.grab ?? '', `yaw ${f.sim.yaw.toFixed(2)} flip ${f.sim.flip.toFixed(2)} pull ${a.pullL.toFixed(2)} ${a.pullR.toFixed(2)} gw ${a.grabW.toFixed(2)} |`, bad.map(([b, x]) => `${b} ${x.toFixed(0)}`).join(', ')); }
}
console.log(from, 'frames', JSON.stringify(n));
