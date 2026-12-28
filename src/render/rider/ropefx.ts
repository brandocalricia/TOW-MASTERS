// Special ropes: light, colour and metal that run along the line. Used by the rope and by the coloured parts of its handle.
import * as THREE from 'three/webgpu';
import { exp, float, floor, fract, mix, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { G } from '../shared.ts';
type N = any;
export type RopeStyle = 'glow' | 'rainbow' | 'chain' | 'pulse' | 'bulbs' | 'zap' | 'fuse';
export interface RopeStyled { col: N; glow?: N; rough?: number; metal?: number }
/** s: metres from the boat end. around: 0..1 round the line. c1, c2: the two colours of the shop item. */
export function ropeFx(style: string, s: N, around: N, color: number, color2: number): RopeStyled | null {
  const c1 = vec3((uniform as N)(new THREE.Color(color))) as N, c2 = vec3((uniform as N)(new THREE.Color(color2))) as N, t = G.time as N, lamp = mix(float(0.7), float(2.4), G.night) as N, wheel = (h: N) => vec3(h, h.add(0.33), h.add(0.67)).mul(6.2832).cos().mul(0.5).add(0.5) as N;
  switch (style) {
    case 'glow': return { col: c1, glow: mix(c1, c2, smoothstep(0.35, 0.65, sin(s.mul(3)).mul(0.5).add(0.5))).mul(lamp) };
    case 'rainbow': { const w = wheel(s.mul(0.22).sub(t.mul(0.35))); return { col: w, glow: w.mul(lamp).mul(0.45) }; }
    case 'chain': { const l = fract(s.mul(7).add(around.mul(0.5))), k = smoothstep(0.06, 0.2, l).mul(smoothstep(0.94, 0.8, l)) as N; return { col: mix(c2, c1, k), glow: c1.mul(k).mul(G.sunColor as N).mul(0.02).add(c1.mul(k).mul(0.03)), rough: 0.28, metal: 0.75 }; }
    case 'pulse': { const f = fract(s.mul(0.28).sub(t.mul(1.1))), k = exp(f.oneMinus().mul(-9)) as N; return { col: c2, glow: c1.mul(k.mul(2.4).add(0.04)).mul(lamp) }; }
    case 'bulbs': { const p = s.mul(1.6), i = floor(p), k = smoothstep(0.24, 0.1, fract(p).sub(0.5).abs()) as N, on = sin(t.mul(2.2).add(i.mul(2.4))).mul(0.4).add(0.75) as N; return { col: vec3(0.03, 0.035, 0.04), glow: mix(c1, c2, i.mod(2)).mul(k).mul(on).mul(lamp).mul(1.4) }; }
    case 'zap': { const k = sin(s.mul(5.1).sub(t.mul(13))).mul(sin(s.mul(2.3).add(t.mul(7)))).mul(sin(s.mul(0.9).sub(t.mul(3)))) as N; return { col: c2, glow: mix(c1, vec3(1), smoothstep(0.4, 0.8, k)).mul(smoothstep(0.05, 0.6, k).mul(2.2).add(0.18)).mul(lamp) }; }
    case 'fuse': { const f = fract(s.mul(0.13).sub(t.mul(0.22))), head = exp(f.oneMinus().mul(-60)) as N, ember = exp(f.oneMinus().mul(-4)) as N; return { col: mix(c2, vec3(0.02), ember), glow: vec3(1, 0.85, 0.5).mul(head).mul(4).add(c1.mul(ember)).mul(lamp) }; }
  }
  return null;
}
