// Moving looks for boards, rides and boats. Each takes a place on the surface and gives colour, light and gloss.
// All of them read the noise picture every machine already uses, so a moving skin costs a few texture reads on its own small area and no extra pass.
import * as THREE from 'three/webgpu';
import { abs, dot, exp, float, floor, fract, max, mix, normalView, positionViewDirection, pow, reflectVector, sin, smoothstep, texture, vec2, vec3 } from 'three/tsl';
import { G, skyIrradiance } from './shared.ts';
type N = any;
export interface FxOut { col: N; glow?: N; rough?: N; metal?: N; /** slope of the surface, for liquid looks */ bump?: N }
const T = 6.2832, wheel = (h: N) => vec3(h, h.add(0.33), h.add(0.67)).mul(T).cos().mul(0.5).add(0.5) as N;
const hash = (p: N) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)) as N;
/** Visible by day, bright by night. */
const lamp = () => mix(float(0.8), float(1.9), G.night) as N;
/** q: place in deck widths (x along, y across). u: 0 tail .. 1 nose. art: reads the resting picture, moved by an offset in deck widths. */
export function skinFx(id: string, q: N, u: N, noise: THREE.Texture, art: (off?: N) => N): FxOut {
  const t = G.time as N, n = (p: N) => texture(noise, p) as N, soft = (p: N) => (texture(noise, p) as N).level(4) as N; // soft: only the big slow shapes
  switch (id) {
    case 'lava': {
      const a = n(q.mul(0.3).add(vec2(t.mul(0.006), t.mul(-0.004)))).r as N, b = n(q.mul(0.62).add(vec2(a.mul(0.35), t.mul(0.009)))).r as N, seam = smoothstep(0.06, 0, abs(b.sub(0.5))) as N, pool = smoothstep(0.62, 0.8, a) as N, heat = max(seam, pool.mul(0.85)).mul(sin(t.mul(1.7).add(a.mul(20))).mul(0.18).add(0.82)).toVar() as N;
      const fire = mix(vec3(0.8, 0.02, 0), mix(vec3(1, 0.15, 0.005), vec3(1, 0.5, 0.06), smoothstep(0.65, 1, heat)), smoothstep(0.1, 0.6, heat)); return { col: mix(vec3(0.028, 0.02, 0.02).mul(n(q.mul(1.3)).g.add(0.4)), vec3(0.3, 0.05, 0.01), heat), glow: fire.mul(heat).mul(lamp()).mul(0.9), rough: mix(float(0.8), float(0.4), heat) };
    }
    case 'holo': { const f = abs((normalView as N).dot(positionViewDirection)), c = art(), h = q.x.mul(0.35).add(q.y.mul(0.5)).add(f.mul(1.9)).add(c.r.mul(0.7)).add(t.mul(0.03)); return { col: wheel(h).mul(0.62).add(0.3).mul(c.mul(0.45).add(0.5)), rough: float(0.2), metal: float(0.55), glow: wheel(h.add(0.1)).mul(0.05) }; }
    case 'galaxy': {
      const stars = (s: number, k: number) => { const p = q.mul(s), i = floor(p), f = fract(p), h = hash(i.add(k)) as N, d = f.sub(vec2(h, fract(h.mul(17.3))).mul(0.6).add(0.2)).length(); return smoothstep(0.13, 0, d).mul(smoothstep(0.55, 0.9, h)).mul(sin(t.mul(h.mul(3).add(1)).add(h.mul(60))).mul(0.45).add(0.55)) as N; };
      const far = (positionViewDirection as N).xy.mul(0.09), c = art(far.add(vec2(sin(t.mul(0.12)).mul(0.03), 0))), s = stars(9, 0).add(stars(17, 7).mul(0.7)); return { col: c, glow: c.mul(0.35).add(vec3(0.85, 0.9, 1).mul(s)).mul(lamp()).mul(0.7), rough: float(0.3) };
    }
    case 'mercury': {
      const f = (p: N) => soft(p.mul(0.3).add(vec2(t.mul(0.014), t.mul(0.009)))).r.add(soft(p.mul(0.47).add(vec2(t.mul(-0.018), 0.4))).r.mul(0.6)) as N, e = 0.07, a = f(q), dx = f(q.add(vec2(e, 0))).sub(a), dy = f(q.add(vec2(0, e))).sub(a); return { col: vec3(0.78, 0.8, 0.84), rough: float(0.07), metal: float(1), bump: vec2(dx, dy).mul(8) };
    }
    case 'grid': {
      const g = q.mul(5), w = 0.055, l = (abs(fract(g).sub(0.5)) as N).toVar(), line = max(smoothstep(w, 0, float(0.5).sub(l.x)), smoothstep(w, 0, float(0.5).sub(l.y))) as N, halo = max(exp(float(0.5).sub(l.x).mul(-9)), exp(float(0.5).sub(l.y).mul(-9))).mul(0.16) as N, run = exp(fract(u.sub(t.mul(0.42))).oneMinus().mul(-5)).add(exp(fract(u.add(t.mul(0.27)).add(0.5)).mul(-7)).mul(0.7)) as N;
      const k = mix(vec3(1, 0.07, 0.62), vec3(0.04, 0.75, 1), smoothstep(0.2, 0.8, u.add(sin(t.mul(0.5)).mul(0.2)))); return { col: art(), glow: k.mul(line.add(halo)).mul(run.mul(2.2).add(0.3)).mul(lamp()).mul(0.75), rough: float(0.3) };
    }
    case 'ripple': {
      const w = vec2(soft(q.mul(0.4).add(vec2(t.mul(0.02), t.mul(0.013)))).r, soft(q.mul(0.4).add(vec2(0.5, t.mul(-0.017)))).r).sub(0.5) as N, r = (p: N) => smoothstep(0.09, 0, abs(soft(p).r.sub(0.5))) as N, c = r(q.mul(0.62).add(w.mul(0.3)).add(vec2(t.mul(0.02), 0))).mul(0.7).add(r(q.mul(0.81).sub(w.mul(0.3)).add(vec2(0.3, t.mul(0.024)))).mul(0.6)).clamp(0, 1); return { col: art(w.mul(0.16)).mul(0.82).add(vec3(0.75, 1, 1).mul(c).mul(0.6)), glow: vec3(0.3, 0.9, 1).mul(c).mul(G.night).mul(0.8), rough: float(0.18) };
    }
    case 'aurora': {
      const x = q.x.mul(0.22), s = n(vec2(x.add(t.mul(0.008)), 0.2)).r as N, fold = n(vec2(x.mul(2.1).sub(t.mul(0.011)).add(s.mul(0.3)), 0.7)).r as N, y0 = s.mul(0.55).add(0.38), d = y0.sub(q.y), ray = n(vec2(q.x.mul(0.9).add(s).add(t.mul(0.01)), 0.33)).b.mul(1.1).add(0.35) as N, env = smoothstep(-0.03, 0.03, d).mul(exp(d.max(0).mul(-4.2))) as N;
      const k = mix(vec3(0.08, 1, 0.42), mix(vec3(0.1, 0.7, 0.9), vec3(0.72, 0.16, 0.95), smoothstep(0.2, 0.5, d)), smoothstep(0.02, 0.22, d)); return { col: art(), glow: k.mul(env).mul(ray).mul(fold.mul(1.5).add(0.2)).mul(lamp()).mul(0.8), rough: float(0.35) };
    }
    case 'jelly': { const sway = vec2((sin(t.mul(1.1).add(q.y.mul(7)).add(q.x.mul(2))) as N).mul(0.022).mul(q.y), (sin(t.mul(0.9).add(q.x)) as N).mul(0.02)), c = art(sway), beat = sin(t.mul(1.6).sub(q.x.mul(2.2))).mul(0.3).add(0.7); return { col: c, glow: c.mul(c).mul(beat).mul(lamp()).mul(0.75), rough: float(0.3) }; }
    /** Polished metal: a drawn sky, shoreline and lake in the reflection, lit like the real ones. The game's own reflections are too soft for a mirror. The shoreline runs along the middle of the side, as sign painters do it, so flat hulls get one too; round ones (mirrorball) need no help. */
    case 'mirror': case 'mirrorball': {
      const flat = id === 'mirror';
      const w = soft(q.mul(vec2(0.13, 0.4))).rg.sub(0.5) as N, r = (reflectVector as N).normalize(), y = (flat ? r.y.mul(0.5).add(float(0.52).sub(q.y).mul(0.95)).add(w.x.mul(0.9)) : r.y.add(w.x.mul(0.5))).add(sin(q.x.mul(2.6).add(q.y.mul(5)).add(w.y.mul(16))).mul(0.11)).toVar() as N, sky = (skyIrradiance as N)(vec3(0, 1, 0)).mul(0.32) as N, sun = (G.sunColor as N).mul(0.09) as N;
      const up = mix(sky.mul(1.8).add(sun.mul(1.4)), sky.mul(vec3(0.42, 0.62, 0.9)).add(sun.mul(0.08)), smoothstep(0.06, 0.55, y)) as N, down = mix(sky.mul(0.75).add(sun.mul(0.35)), sky.mul(vec3(0.1, 0.13, 0.16)), smoothstep(-0.08, -0.45, y)) as N, shore = smoothstep(-0.1, -0.05, y).mul(smoothstep(0.1, 0.05, y)) as N;
      return { col: art().mul(0.3), glow: mix(mix(down, up, smoothstep(-0.02, 0.02, y)), sky.mul(0.07), shore.mul(0.85)).mul(art()), rough: float(0.16), metal: float(1) };
    }
    /** glitter lacquer for boats */
    case 'candy': { const c = art(), p = q.mul(46), i = floor(p), h = hash(i) as N, tilt = vec3(h.sub(0.5), hash(i.add(9)).sub(0.5), 1).normalize(), spark = pow(abs(tilt.dot(positionViewDirection)), 90).mul(smoothstep(0.35, 0.05, fract(p).sub(0.5).length())) as N; return { col: c.mul(h.mul(0.35).add(0.8)).add(c.mul(spark)), glow: c.add(0.25).mul(spark).mul(0.5), rough: float(0.24), metal: float(0.5) }; }
  }
  return { col: art() };
}
