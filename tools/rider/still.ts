// Lists the moments a joint stands still in the air: node tools/rider/still.ts "gear=end&seconds=60" [limit s]
import { run, Speeds } from './lab.ts';
const q = new URLSearchParams(process.argv[2] ?? ''), lim = Number(process.argv[3] ?? 0.25); let sp: Speeds | null = null, r: number[] = [];
for await (const f of run({ bot: q.get('bot') ?? 'strong', ride: q.get('ride') ?? undefined, gear: q.get('gear') ?? undefined, seed: Number(q.get('seed') ?? 5) })) {
  if (f.t > Number(q.get('seconds') ?? 60)) break; sp ??= new Speeds(f.rig); if (f.sim.mode === 'fall') { sp.fresh = true; r = []; continue; } const v = sp.step(f.rig, 1 / 60);
  v.forEach((x, k) => { if (f.sim.mode === 'air' && x < 3) r[k] = (r[k] ?? 0) + 1; else { if ((r[k] ?? 0) / 60 > lim) console.log(sp!.j[k][0].padEnd(11), `${(r[k] / 60).toFixed(2)} s until ${f.t.toFixed(2)}`, `air ${f.sim.airT.toFixed(2)} ttl ${f.sim.timeToLand().toFixed(2)}`, f.sim.grab ?? '', f.sim.sig?.id ?? '', 'h', f.anim.pose.h.toFixed(3), f.anim.goal.h.toFixed(3)); r[k] = 0; } });
}
