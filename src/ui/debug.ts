// ?debug=1: frame rate, cost of every part, seed, and jumps to any map or time.
import { h, clock } from './dom.ts';
import { MAP_ORDER } from '../data/maps.ts';
export function debugBox(o: { game: any; frame: any; map: (m: string) => void; time: (hour: number) => void }): (raw: number) => void {
  const t = h('div'), el = h('div', { class: 'debugbox' }, t, h('div', null, MAP_ORDER.map((m) => h('button', { onclick: () => o.map(m), tabindex: '-1' }, m))), h('div', null, [0, 5.6, 8.5, 12.5, 18.2, 19.8, 22].map((x) => h('button', { onclick: () => o.time(x), tabindex: '-1' }, clock(x))))); document.getElementById('ui')!.append(el);
  let n = 0, s = 0, worst = 0;
  return (raw) => { n++; s += raw; worst = Math.max(worst, raw); if (s < 0.5) return; const g = o.game, i = g.renderer.info.render, gpu = o.frame.gpuTimes?.(), cost = Object.entries(g.cost as Record<string, number>); t.textContent = `${(n / s).toFixed(0)} fps, worst ${(worst * 1000).toFixed(1)} ms\n${g.renderer.backend.constructor.name}\nseed ${g.opts?.seed}  ${g.opts?.map}  ${clock(g.hour)}\n${i.drawCalls} draws, ${(i.triangles / 1000).toFixed(0)}k triangles\n${cost.map(([k, v]) => `${k.padEnd(9)} ${v.toFixed(2)} ms`).join('\n')}${gpu ? '\nGPU ' + JSON.stringify(gpu, (_k, v) => (typeof v === 'number' ? Number(v.toFixed(2)) : v), 1) : ''}`; n = 0; s = 0; worst = 0; };
}
