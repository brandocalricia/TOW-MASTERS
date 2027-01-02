// Volumetric clouds. A dome picture is marched one strip per frame; two finished domes cross-fade while the third is drawn, so
// the cost is small and even, and nothing pops. A dome stores light amounts, not colours, so dusk colours stay live.
import * as THREE from 'three/webgpu';
import { Break, Fn, If, Loop, atan, cos, exp, float, fract, max, mix, normalize, screenCoordinate, sin, smoothstep, sqrt, texture, texture3D, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { G, fixedTarget } from './shared.ts';
import type { DayNight } from './daynight.ts';
import { fsq } from './sky.ts';
type N = any;

const LEVEL = [{ w: 1024, h: 256, steps: 30, strips: 64 }, { w: 1536, h: 384, steps: 44, strips: 64 }, { w: 2560, h: 640, steps: 52, strips: 320 }], RG = 6360, SM = 128, SPAN = 10; // shadow map: 10 km wide
let shared: Promise<THREE.Data3DTexture> | null = null;
/** 128 cubed, two channels: r = billows with an even spread of values (so "cover" really is the share of sky), g = fine cells. */
export function cloudNoise(): Promise<THREE.Data3DTexture> {
  return shared ??= (async () => {
    const n = 128, parts = 4, all = new Float32Array(n * n * n * 2);
    await Promise.all(Array.from({ length: parts }, (_, k) => new Promise<void>((ok, no) => {
      const w = new Worker(new URL('./cloudnoise.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { all.set(e.data.out, e.data.from * n * n * 2); w.terminate(); ok(); }; w.onerror = (e) => { w.terminate(); no(new Error('cloud noise: ' + e.message)); };
      w.postMessage({ n, from: (k * n) / parts, to: ((k + 1) * n) / parts });
    })));
    const bins = 4096, hist = new Uint32Array(bins), px = new Uint8Array(n * n * n * 2); let lo = 9, hi = -9, glo = 9, ghi = -9;
    for (let i = 0; i < all.length; i += 2) { const a = all[i], b = all[i + 1]; if (a < lo) lo = a; if (a > hi) hi = a; if (b < glo) glo = b; if (b > ghi) ghi = b; }
    const at = (v: number) => Math.min(bins - 1, ((v - lo) / (hi - lo)) * bins) | 0; for (let i = 0; i < all.length; i += 2) hist[at(all[i])]++;
    const rank = new Float32Array(bins); let sum = 0; for (let i = 0; i < bins; i++) { sum += hist[i]; rank[i] = sum / (n * n * n); }
    for (let i = 0; i < all.length; i += 2) { px[i] = rank[at(all[i])] * 255; px[i + 1] = ((all[i + 1] - glo) / (ghi - glo)) * 255; }
    const t = new THREE.Data3DTexture(px, n, n, n); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  })();
}

interface Dome { rt: THREE.RenderTarget; at: THREE.Vector3 }
export class Clouds {
  noise!: THREE.Data3DTexture; private domes: Dome[] = []; private quad!: THREE.QuadMesh; private shade!: THREE.QuadMesh; private shadeRt = new THREE.RenderTarget(SM, SM, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); private L = LEVEL[2]; private strip = 0; private look = [0, 1, 2]; // old, new, being drawn
  private cover = uniform(0.4); private base = uniform(1.3); private thick = uniform(1.5); private dense = uniform(1); private cirrus = uniform(0.5);
  private at = uniform(new THREE.Vector3()); private dir = uniform(new THREE.Vector3(0, 1, 0)); private seed = uniform(0); private now = new THREE.Vector3(); private drift = new THREE.Vector2();
  private texA!: N; private texB!: N; private moveA = uniform(new THREE.Vector3()); private moveB = uniform(new THREE.Vector3()); private k = uniform(0); private live = uniform(new THREE.Vector3()); private shadeC = uniform(new THREE.Vector2()); shadeAt = new THREE.Vector4(); private shadeDir = uniform(new THREE.Vector3(0, 1, 0));
  light = uniform(new THREE.Color()); cirrusLight = uniform(new THREE.Color()); cirrusDir = uniform(new THREE.Vector3(0, 1, 0)); private lightDir = uniform(new THREE.Vector3(0, 1, 0));

  /** Another sky for every map and run. */
  setSeed(n: number) { this.drift.set((n * 137.31) % 900, (n * 71.77) % 900); }
  async init(level: 0 | 1 | 2) { this.noise = await cloudNoise(); this.setLevel(level); this.shade = fsq('Cloud shadows', this.shadeShader()); G.cloudShadowTex.value = fixedTarget(this.shadeRt).texture; }
  setLevel(level: 0 | 1 | 2) {
    for (const d of this.domes) d.rt.dispose(); this.L = LEVEL[level]; this.strip = 0;
    this.domes = [0, 1, 2].map(() => ({ rt: new THREE.RenderTarget(this.L.w, this.L.h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }), at: new THREE.Vector3() }));
    if (!this.texA) { this.texA = texture(this.domes[0].rt.texture); this.texB = texture(this.domes[1].rt.texture); }
    (this.quad?.material as THREE.Material | undefined)?.dispose(); this.quad = fsq('Clouds', this.march(this.L.steps));
  }
  private n3 = (p: N) => (texture3D as N)(this.noise, p, 0).rg;
  /** Cloud matter per km at a point: xz in km over ground (drift included), y height in km. */
  private matter = Fn(([p, fine]: N[]) => {
    const h = p.y.sub(this.base).div(this.thick).toVar(), out = float(0).toVar();
    If(h.greaterThan(0).and(h.lessThan(1)), () => {
      const big = this.n3(vec3(p.x.div(31), 0.37, p.z.div(31))).r.toVar(), mid = this.n3(vec3(p.x.div(11.3).add(big.mul(0.12)), 0.71, p.z.div(11.3))).r;
      const local = this.cover.add(big.mul(0.62).add(mid.mul(0.38)).sub(0.5).mul(float(1).sub(this.cover).min(this.cover.add(0.1)).mul(2.1))).clamp(0, 1).toVar(); // some parts of the sky are busier than others
      const top = mix(float(0.35), float(1), mid.mul(local.add(0.35)).clamp(0, 1)), prof = smoothstep(0, 0.1, h).mul(smoothstep(top, top.mul(0.45), h));
      const s = this.n3(vec3(p.x.div(4.3).add(mid.mul(0.12)).add(p.y.mul(0.17)), p.y.div(3.7), p.z.div(4.3).add(big.mul(0.15)).sub(p.y.mul(0.12)))).r.mul(0.8).add(this.n3(vec3(p.x.div(1.9).add(0.3).sub(p.y.mul(0.28)), p.y.div(1.7), p.z.div(1.9).add(p.y.mul(0.2)) /* leaning: upright cells made clouds with a wall as straight as a box */)).r.mul(0.2));
      const body = s.sub(float(1).sub(local.mul(prof))).toVar();
      If(body.greaterThan(0), () => {
        const d = body.div(local.mul(0.6).add(0.14)).clamp(0, 1).toVar();
        If(fine.greaterThan(0.5), () => { const e = this.n3(vec3(p.x.div(1.07), p.y.div(0.93), p.z.div(1.07))).g.toVar(), e2 = this.n3(vec3(p.x.div(0.37), p.y.div(0.33), p.z.div(0.37))).g; const er = mix(e.oneMinus(), e, h.mul(4).clamp(0, 1).oneMinus().mul(0.6)).mul(0.7).add(e2.oneMinus().mul(0.3)); d.assign(d.sub(er.mul(0.95).mul(float(1).sub(d.mul(0.7)))).max(0)); });
        out.assign(d.mul(this.dense).mul(mix(float(16), float(60), h)));
      });
    });
    return out;
  });
  private reach = (dy: N, a: N) => { const s = dy.mul(RG); return sqrt(s.mul(s).add(a.mul(2 * RG)).add(a.mul(a))).sub(s); }; // distance along a ray to height a
  private march(steps: number): N {
    return Fn(() => {
      const p = uv(), az = p.x.sub(0.5).mul(Math.PI * 2), el = p.y.mul(p.y).mul(Math.PI / 2), dir = vec3(cos(az).mul(cos(el)), sin(el), sin(az).mul(cos(el))).toVar();
      const t0 = this.reach(dir.y, this.base).toVar(), t1 = this.reach(dir.y, this.base.add(this.thick)).min(t0.add(26)), dt = t1.sub(t0).div(steps * 0.75).toVar();
      const T = float(1).toVar(), sun = float(0).toVar(), amb = float(0).toVar(), far = float(0).toVar(), wsum = float(0).toVar(), px: N = (screenCoordinate as N).xy.floor(), ninth = px.x.add(px.y).mod(3).mul(3).add(px.x.add(px.y.mul(2)).mod(3)).add(0.5).div(9), t = t0.add(dt.mul(fract(ninth.add(this.seed)))).toVar(); // every three by three points hold each ninth of a step once, so the average in seen() leaves no grain
      const c = dir.dot(this.dir), hg = (g: number) => float((1 - g * g) / (4 * Math.PI)).div(float(1 + g * g).sub(c.mul(2 * g)).pow(1.5));
      const ph0 = hg(0.82).mul(0.55).add(hg(-0.2).mul(0.45)).toVar(), ph1 = hg(0.45).mul(0.6).add(hg(-0.1).mul(0.4)).toVar(), ph2 = float(1 / (4 * Math.PI));
      const near = float(0).toVar(), small = dt.mul(0.28).min(0.09).max(dt.mul(0.12)).toVar(); // long strides through clear air, short ones inside a cloud
      Loop(Math.round(steps * 1.6), () => {
        const h = t.mul(dir.y).add(t.mul(t).mul(float(1).sub(dir.y.mul(dir.y))).div(2 * RG)), q = vec3(this.at.x.add(dir.x.mul(t)), h, this.at.z.add(dir.z.mul(t))).toVar(), m = (this.matter as N)(q, near.greaterThan(0.5).select(float(1), float(0))).toVar(); // strides test the plain shape, which never slips between two pixels
        If(m.greaterThan(0.01).and(near.lessThan(0.5)), () => { t.subAssign(dt.sub(small)); near.assign(5); }).ElseIf(m.greaterThan(0.01), () => {
          const od = float(0).toVar(), s = float(0.05).toVar(), along = float(0.03).toVar(), len = small.toVar(); near.assign(5);
          Loop(5, () => { along.addAssign(s); od.addAssign((this.matter as N)(q.add(vec3(this.dir).mul(along)), float(0)).mul(s)); s.mulAssign(1.75); });
          const lit = exp(od.negate()).mul(ph0).add(exp(od.mul(-0.28)).mul(ph1).mul(0.62)).add(exp(od.mul(-0.07)).mul(ph2).mul(0.42)), powder = float(1).sub(exp(m.mul(-0.09))).mul(0.65).add(0.35);
          const st = exp(m.mul(len).negate()), got = T.mul(st.oneMinus()).toVar(), rel = h.sub(this.base).div(this.thick).clamp(0, 1);
          sun.addAssign(got.mul(lit).mul(powder).mul(3.5)); amb.addAssign(got.mul(rel.mul(0.9).add(0.1))); far.addAssign(got.mul(t)); wsum.addAssign(got); T.mulAssign(st); t.addAssign(small);
        }).Else(() => { near.assign(near.sub(1).max(0)); t.addAssign(near.greaterThan(0.5).select(small, dt)); });
        If(T.lessThan(0.015), () => { T.assign(0); Break(); }); If(t.greaterThan(t1), () => { Break(); });
      });
      const w = wsum.max(1e-4), km = far.div(w); // light per covered part, so soft edges keep their colour when blended
      return vec4(sun.div(w), amb.div(w), km, T.oneMinus());
    })();
  }
  private shadeShader(): N {
    return Fn(() => {
      const p = uv().sub(0.5).mul(SPAN), L = this.shadeDir, od = float(0).toVar(), n = 7;
      Loop(n, ({ i }: N) => { const h = this.base.add(this.thick.mul(float(i).add(0.5).div(n))), t = h.div(L.y); od.addAssign((this.matter as N)(vec3(p.x.add(this.shadeC.x).add(L.x.mul(t)), h, p.y.add(this.shadeC.y).add(L.z.mul(t))), float(0)).mul(this.thick.div(n))); });
      const v = exp(od.mul(-0.42)).mul(0.86).add(0.14); return vec4(v, v, v, 1);
    })();
  }
  /** The finished dome picture in a direction: sunlit, soft light, distance km, cover. One read, for the sun rays and the mirror light. */
  dome = Fn(([dir]: N[]) => this.seen(dir, false));
  private seen(dir: N, fine: boolean): N {
    const y = dir.y.max(0.0), look = (tex: N, move: N): N => {
      const v: N = (normalize as N)(dir.mul(this.base.add(0.3).div(y.max(0.05))).add(move)), el = v.y.clamp(0, 1).asin(), at = vec2((atan as N)(v.z, v.x).div(Math.PI * 2).add(0.5), sqrt(el.div(Math.PI / 2))).toVar(); if (!fine) return tex.sample(at).level(0);
      // what the eye sees takes four soft reads: one point of this picture covers several screen points, and its grain showed as a grid and as a comb
      // The grain of the march evens out over every three by three points, so exactly that square is averaged, smoothly between points: two reads each way, placed so that each covers two points in the right shares.
      const size = vec2(tex.size()).toVar(), g = at.mul(size).sub(0.5).toVar(), c = g.floor().toVar(), f = g.sub(c).toVar(), w0 = float(2).sub(f).div(3).toVar(), w1 = f.add(1).div(3).toVar(), a = c.sub(0.5).add(float(1).div(float(2).sub(f))).div(size).toVar(), b = c.add(1.5).add(f.div(f.add(1))).div(size).toVar(), one = (x: N, z: N): N => tex.sample(vec2(x, z)).level(0);
      return one(a.x, a.y).mul(w0.x).add(one(b.x, a.y).mul(w1.x)).mul(w0.y).add(one(a.x, b.y).mul(w0.x).add(one(b.x, b.y).mul(w1.x)).mul(w1.y));
    };
    return (mix as N)(look(this.texA, this.moveA), look(this.texB, this.moveB), this.k);
  }
  /** The wide bend of the ice clouds. Nine kilometres of shift hang on it, and the graphics chip blends between noise points in 256 steps only, which showed as a grid: so the blending is worked out here. */
  private bend(q: N): N {
    const n = (this.noise.image as { width: number }).width, g = q.mul(n).sub(0.5).toVar(), c = g.floor().toVar(), f = g.sub(c).toVar(), k = f.mul(f).mul(f.mul(-2).add(3)).toVar(), at = (x: number, y: number): N => { const p = c.add(vec2(x, y)).add(0.5).div(n); return this.n3(vec3(p.x, (Math.floor(0.13 * n) + 0.5) / n, p.y)); };
    return mix(mix(at(0, 0), at(1, 0), k.x), mix(at(0, 1), at(1, 1), k.x), k.y);
  }
  /** Puts clouds over a sky colour. haze: sky colour far away, amb: soft light from the sky. */
  over = Fn(([sky, dir, haze, amb, crisp]: N[]) => {
    const col = vec3(sky).toVar(), y = dir.y.max(0.0);
    // high ice clouds: thin, combed by the wind
    const tc = this.reach(y, float(9)), cp: N = vec2(this.live.x, this.live.z).add(vec2(dir.x, dir.z).mul(tc)).toVar();
    If(this.cirrus.greaterThan(0.01), () => {
      const wv: N = this.bend(vec2(cp.x.div(90), cp.y.div(90))).toVar(), a = cp.x.mul(0.86).add(cp.y.mul(0.5)), b = cp.y.mul(0.86).sub(cp.x.mul(0.5)).add(wv.r.mul(4));
      const f1 = this.n3(vec3(a.div(75), 0.55, b.div(17))).r, f2 = this.n3(vec3(a.div(21), 0.25, b.div(3.6))).g, f3 = this.n3(vec3(a.div(7), 0.85, b.div(1.3))).g;
      const den = smoothstep(0.42, 1.05, wv.r.mul(0.5).add(f1.mul(0.5)).add(this.cirrus.sub(0.5).mul(0.5))).mul(f2.mul(0.75).add(f3.mul(0.35)).add(0.12)).mul(smoothstep(0.02, 0.2, y)).mul(this.cirrus.mul(1.1)).clamp(0, 0.75);
      const c = dir.dot(this.cirrusDir), ph = float(0.07).add(float(0.11).div(float(1.6).sub(c.mul(1.5)).max(0.06)).mul(0.22));
      col.assign(mix(col, vec3(this.cirrusLight as N).mul(ph).add(vec3(amb).mul(0.55)), den));
    });
    const d: N = this.seen(dir, true).toVar(), al = d.a.toVar();
    // finer edges than the dome picture holds
    If(crisp.greaterThan(0.5).and(al.greaterThan(0.01)).and(al.lessThan(0.99)), () => { const q = vec3(this.live).add(dir.mul(d.b)).toVar(), e = this.n3(q.mul(vec3(3.1, 3.6, 3.1))).g.mul(0.6).add(this.n3(q.mul(vec3(8.3, 9.1, 8.3))).g.mul(0.4)); al.assign(al.sub(e.oneMinus().sub(0.35).mul(al.mul(al.oneMinus())).mul(1.9).mul(smoothstep(16, 5, d.b))).clamp(0, 1)); }); // far off this detail is finer than a dot of the screen and wove the clouds like cloth
    const c = vec3(this.light as N).mul(d.r).add(vec3(amb).mul(d.g.mul(0.8).add(0.08))), fade = exp(d.b.mul(-0.045));
    col.assign(mix(col, mix(vec3(haze), c, fade), al.mul(smoothstep(0, 0.02, y))));
    return vec4(col, al);
  });

  update(d: DayNight, cam: THREE.Vector3, dt: number) {
    const w = d.w; this.cover.value = w.cover; this.base.value = w.base; this.thick.value = w.thick; this.dense.value = w.dense; this.cirrus.value = w.cirrus;
    this.light.value.copy(d.cloudLight); this.cirrusLight.value.copy(d.cirrusLight); this.cirrusDir.value.copy(d.cirrusDir); this.lightDir.value.copy(d.cloudDir);
    this.drift.x = (this.drift.x + dt * 0.009 * w.wind) % 5000; this.drift.y = (this.drift.y + dt * 0.0045 * w.wind) % 5000;
    this.now.set(cam.x / 1000 + this.drift.x, 0, cam.z / 1000 + this.drift.y); this.live.value.copy(this.now);
    const s = G.sunDir.value, m = this.shadeDir.value.copy(s); if (m.y < 0.16) { m.y = 0.16; m.normalize(); }
    const step = SPAN / SM, cx = Math.round(cam.x / 1000 / step) * step, cz = Math.round(cam.z / 1000 / step) * step; this.shadeC.value.set(cx + this.drift.x, cz + this.drift.y); this.shadeAt.set(cx * 1000, cz * 1000, 1 / (SPAN * 1000), 0.9 * (1 - w.gloom));
  }
  private begin(d: DayNight) { this.at.value.copy(this.now); this.domes[this.look[2]].at.copy(this.now); this.dir.value.copy(d.cloudDir); if (this.dir.value.y < 0.01) { this.dir.value.y = 0.01; this.dir.value.normalize(); } this.seed.value = (this.seed.value + 0.618) % 1; }
  private draw(r: THREE.WebGPURenderer, x0: number, x1: number) {
    const t = this.domes[this.look[2]].rt; t.scissorTest = true; t.scissor.set(x0, 0, x1 - x0, this.L.h); const auto = r.autoClear; r.autoClear = false; r.setRenderTarget(t); this.quad.render(r); r.setRenderTarget(null); r.autoClear = auto;
  }
  private swap() { const l = this.look, o = l[0]; l[0] = l[1]; l[1] = l[2]; l[2] = o; this.strip = 0; }
  /** Draws whole domes at once. For loading and instant jumps. */
  fill(r: THREE.WebGPURenderer, d: DayNight) { for (let i = 0; i < 2; i++) { this.begin(d); this.draw(r, 0, this.L.w); this.swap(); } this.render(r, d, 0); }
  /** draw = false: only move the finished pictures along, add no new strip. */
  render(r: THREE.WebGPURenderer, d: DayNight, dt: number, draw = true) {
    const n = this.L.strips, count = dt <= 0 || !draw ? 0 : d.fading > 0 ? n >> 4 : 1; // redraws faster while the clock is gliding
    if (count) { if (this.strip === 0) this.begin(d); const a = this.strip, b = Math.min(n, a + count), w = this.L.w / n; this.draw(r, Math.round(a * w), Math.round(b * w)); this.strip = b; }
    this.k.value = this.strip / n; const A = this.domes[this.look[0]], B = this.domes[this.look[1]]; this.texA.value = A.rt.texture; this.texB.value = B.rt.texture; this.moveA.value.subVectors(this.now, A.at); this.moveB.value.subVectors(this.now, B.at);
    if (this.strip >= n) { this.swap(); this.k.value = 0; const a = this.domes[this.look[0]], b = this.domes[this.look[1]]; this.texA.value = a.rt.texture; this.texB.value = b.rt.texture; this.moveA.value.subVectors(this.now, a.at); this.moveB.value.subVectors(this.now, b.at); }
  }
  renderShade(r: THREE.WebGPURenderer) { r.setRenderTarget(this.shadeRt); this.shade.render(r); r.setRenderTarget(null); }
  dispose() { for (const d of this.domes) d.rt.dispose(); this.shadeRt.dispose(); }
}
void max; void mix;
