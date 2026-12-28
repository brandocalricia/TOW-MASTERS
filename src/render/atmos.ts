// Atmosphere maths, once in plain TypeScript (light colours, tables) and once in TSL (sky picture). Distances in km.
import * as THREE from 'three/webgpu';
import { Fn, Loop, If, abs, acos, cos, exp, float, normalize, sin, smoothstep, sqrt, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
type N = any;

const RG = 6360, RT = 6460, HR = 8, HM = 1.2, HH = Math.sqrt(RT * RT - RG * RG);
const BR = [5.802e-3, 13.558e-3, 33.1e-3] as const, BMS = 3.996e-3, BME = 4.44e-3, BO = [0.65e-3, 1.881e-3, 0.085e-3] as const;
const TW = 256, TH = 32, MW = 64, MH = 8, MU0 = -0.35; // multiple scattering table runs from sun 20 degrees under the horizon to straight up
const ozone = (h: number) => Math.max(0, 1 - Math.abs(h - 25) / 15);

let tab: Float32Array | null = null, ms: Float32Array | null = null;
/** Optical depth (Rayleigh, haze, ozone) from height h along a ray with vertical cosine mu to the top of the air. */
function bakeDepth(): Float32Array {
  const out = new Float32Array(TW * TH * 4);
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
    const rho = (j / (TH - 1)) * HH, r = Math.sqrt(rho * rho + RG * RG), dmin = RT - r, dmax = rho + HH, d = dmin + (i / (TW - 1)) * (dmax - dmin);
    const mu = d < 1e-6 ? 1 : Math.max(-1, Math.min(1, (HH * HH - rho * rho - d * d) / (2 * r * d))), n = 80;
    let a = 0, b = 0, c = 0;
    for (let k = 0; k < n; k++) { const f0 = (k / n) ** 2, f1 = ((k + 1) / n) ** 2, t = d * (f0 + f1) * 0.5, dt = d * (f1 - f0), h = Math.max(0, Math.sqrt(r * r + 2 * r * mu * t + t * t) - RG); a += Math.exp(-h / HR) * dt; b += Math.exp(-h / HM) * dt; c += ozone(h) * dt; }
    const o = (j * TW + i) * 4; out[o] = a; out[o + 1] = b; out[o + 2] = c; out[o + 3] = 1;
  }
  return out;
}
const od = [0, 0, 0];
function depthAt(h: number, mu: number) {
  tab ??= bakeDepth();
  const rho = Math.sqrt(Math.max(0, h * (h + 2 * RG))), r = RG + h, d = Math.max(0, -r * mu + Math.sqrt(Math.max(0, r * r * mu * mu + (RT - r) * (RT + r)))), dmin = RT - r, dmax = rho + HH;
  const x = Math.min(1, Math.max(0, (d - dmin) / (dmax - dmin))) * (TW - 1), y = Math.min(1, rho / HH) * (TH - 1), xi = Math.min(TW - 2, x | 0), yi = Math.min(TH - 2, y | 0), fx = x - xi, fy = y - yi;
  for (let c = 0; c < 3; c++) { const a = (yi * TW + xi) * 4 + c, b = a + TW * 4; od[c] = (tab[a] * (1 - fx) + tab[a + 4] * fx) * (1 - fy) + (tab[b] * (1 - fx) + tab[b + 4] * fx) * fy; }
}
/** Share of sunlight that arrives at height h (km) when the sun's height above the horizon has sine mu. */
export function sunThrough(out: THREE.Color, h: number, mu: number, haze: number): THREE.Color {
  const horizon = -Math.sqrt(1 - (RG / (RG + h)) ** 2), s = Math.min(1, Math.max(0, (mu - horizon + 0.012) / 0.02)), vis = s * s * (3 - 2 * s);
  depthAt(h, Math.max(mu, horizon + 0.0005));
  return out.setRGB(vis * Math.exp(-od[0] * BR[0] - od[1] * BME * haze - od[2] * BO[0]), vis * Math.exp(-od[0] * BR[1] - od[1] * BME * haze - od[2] * BO[1]), vis * Math.exp(-od[0] * BR[2] - od[1] * BME * haze - od[2] * BO[2]));
}
/** Light that has bounced more than once (Hillaire 2020), per unit of sunlight. */
function bakeMulti(): Float32Array {
  const out = new Float32Array(MW * MH * 4), T = new THREE.Color(), dirs = 48, steps = 14;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const h = 0.1 + (j / (MH - 1)) ** 2 * 60, mu = MU0 + (i / (MW - 1)) * (1 - MU0), sx = Math.sqrt(1 - mu * mu), r0 = RG + h, L = [0, 0, 0], F = [0, 0, 0];
    for (let k = 0; k < dirs; k++) {
      const y = 1 - (2 * (k + 0.5)) / dirs, q = Math.sqrt(1 - y * y), ph = k * 2.39996, dx = q * Math.cos(ph), cs = dx * sx + y * mu;
      const disc = r0 * r0 * y * y - (r0 * r0 - RG * RG), ground = y < 0 && disc > 0, tm = ground ? -r0 * y - Math.sqrt(disc) : -r0 * y + Math.sqrt(r0 * r0 * y * y + RT * RT - r0 * r0);
      const tr = [1, 1, 1];
      for (let s = 0; s < steps; s++) {
        const f0 = (s / steps) ** 2, f1 = ((s + 1) / steps) ** 2, t = tm * (f0 + f1) * 0.5, dt = tm * (f1 - f0), r = Math.sqrt(r0 * r0 + 2 * r0 * y * t + t * t), hh = Math.max(0, r - RG), smu = (r0 * mu + t * cs) / r;
        const dr = Math.exp(-hh / HR), dm = Math.exp(-hh / HM), dz = ozone(hh); sunThrough(T, hh, smu, 1); const tt = [T.r, T.g, T.b];
        for (let c = 0; c < 3; c++) { const sc = BR[c] * dr + BMS * dm, ex = BR[c] * dr + BME * dm + BO[c] * dz, st = Math.exp(-ex * dt), I = (sc * (1 - st)) / Math.max(ex, 1e-7); L[c] += (tr[c] * I * tt[c]) / (4 * Math.PI); F[c] += tr[c] * I; tr[c] *= st; }
      }
      if (ground) { const smu = (r0 * mu + tm * cs) / RG; sunThrough(T, 0, smu, 1); const tt = [T.r, T.g, T.b]; for (let c = 0; c < 3; c++) L[c] += (tr[c] * tt[c] * Math.max(0, smu) * 0.18) / Math.PI; }
    }
    const o = (j * MW + i) * 4; for (let c = 0; c < 3; c++) out[o + c] = L[c] / dirs / (1 - F[c] / dirs); out[o + 3] = 1;
  }
  return out;
}
function table(a: Float32Array, w: number, h: number) {
  const u = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) u[i] = THREE.DataUtils.toHalfFloat(a[i]);
  const t = new THREE.DataTexture(u, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const texUv = (x: N, n: number) => x.clamp(0, 1).mul((n - 1) / n).add(0.5 / n);
/** The sky without clouds, kept in a small table: upper half for the sun, lower half for the moon. Redrawn every frame. */
export class Atmosphere {
  readonly W = 192; readonly H = 96;
  target = new THREE.RenderTarget(192, 192, { type: THREE.HalfFloatType, depthBuffer: false });
  sun = uniform(new THREE.Vector3(0, 1, 0)); moon = uniform(new THREE.Vector3(0, 1, 0));
  /** Light at the top of the air. The sun value includes the twilight lift. */
  sunLight = uniform(new THREE.Color(5, 5, 5)); moonLight = uniform(new THREE.Color(0, 0, 0)); haze = uniform(1);
  private quad: THREE.QuadMesh; private depthTab: N; private multiTab: N; private view = texture(this.target.texture) as N;

  constructor() {
    tab ??= bakeDepth(); ms ??= bakeMulti();
    this.depthTab = texture(table(tab, TW, TH)); this.multiTab = texture(table(ms, MW, MH));
    const m = new THREE.NodeMaterial(); m.name = 'Sky table'; m.fragmentNode = this.shader(); m.depthTest = m.depthWrite = false; this.quad = new THREE.QuadMesh(m); this.quad.name = 'Sky table';
  }
  private through = Fn(([h, mu]: N[]) => {
    const r = h.add(RG), rho = sqrt(h.mul(h.add(2 * RG)).max(0)), d = r.mul(mu).negate().add(sqrt(r.mul(r).mul(mu).mul(mu).add(float(RT).sub(r).mul(r.add(RT))).max(0))), dmin = float(RT).sub(r), dmax = rho.add(HH);
    const o = this.depthTab.sample(vec2(texUv(d.sub(dmin).div(dmax.sub(dmin)), TW), texUv(rho.div(HH), TH))).level(0);
    const q = float(RG).div(r), horizon = sqrt(float(1).sub(q.mul(q)).max(0)).negate();
    return exp(vec3(...BR).mul(o.r).add(this.haze.mul(o.g).mul(BME)).add(vec3(...BO).mul(o.b)).negate()).mul(smoothstep(horizon.sub(0.012), horizon.add(0.008), mu));
  });
  private shader() {
    return Fn(() => {
      const p = uv().toVar(), moonHalf: N = p.y.greaterThanEqual(0.5), v = p.y.mul(2).fract(), col = vec3(0).toVar();
      const light: N = moonHalf.select(this.moonLight, this.sunLight), L: N = moonHalf.select(this.moon, this.sun);
      If(light.g.greaterThan(1e-5), () => {
        const y = v.sub(0.5 / this.H).div(1 - 1 / this.H).clamp(0, 1), x = p.x.sub(0.5 / this.W).div(1 - 1 / this.W).clamp(0, 1), el = y.mul(y).mul(Math.PI / 2), az = x.mul(x).mul(Math.PI);
        const mu = sin(el).toVar(), cosEl = cos(el), sy = L.y, sh = sqrt(float(1).sub(sy.mul(sy)).max(0)), c = cosEl.mul(cos(az)).mul(sh).add(mu.mul(sy)).toVar();
        const r0 = float(RG + 0.05), tm = r0.mul(mu).negate().add(sqrt(r0.mul(r0).mul(mu).mul(mu).add((RT - RG - 0.05) * (RT + RG + 0.05)))).toVar();
        const pr = c.mul(c).add(1).mul(3 / (16 * Math.PI)), g = 0.78, gg = g * g, pm = float((3 / (8 * Math.PI)) * ((1 - gg) / (2 + gg))).mul(c.mul(c).add(1)).div(float(1 + gg).sub(c.mul(2 * g)).max(1e-4).pow(1.5)).toVar();
        const tr = vec3(1).toVar(), n = 22;
        Loop(n, ({ i }: N) => {
          const f0 = float(i).div(n), f1 = float(i).add(1).div(n), a = f0.mul(f0), b = f1.mul(f1), t = tm.mul(a.add(b)).mul(0.5), dt = tm.mul(b.sub(a));
          const r = sqrt(r0.mul(r0).add(r0.mul(mu).mul(t).mul(2)).add(t.mul(t))), h = r.sub(RG).max(0).toVar(), smu = r0.mul(sy).add(t.mul(c)).div(r).toVar();
          const dr = exp(h.div(-HR)), dm = exp(h.div(-HM)).mul(this.haze), dz = float(1).sub(abs(h.sub(25)).div(15)).max(0);
          const sr = vec3(...BR).mul(dr).toVar(), sm = dm.mul(BMS).toVar(), ext = sr.add(dm.mul(BME)).add(vec3(...BO).mul(dz)).toVar(), st = exp(ext.mul(dt).negate()).toVar();
          const T = (this.through as N)(h, smu), M = this.multiTab.sample(vec2(texUv(smu.sub(MU0).div(1 - MU0), MW), texUv(sqrt(h.sub(0.1).max(0).div(60)), MH))).level(0).rgb;
          const S = T.mul(sr.mul(pr).add(sm.mul(pm))).add(M.mul(sr.add(sm)).mul(smoothstep(MU0, MU0 + 0.12, smu))).toVar();
          col.addAssign(tr.mul(S.sub(S.mul(st)).div(ext.max(1e-7)))); tr.mulAssign(st);
        });
        col.mulAssign(light);
      });
      return vec4(col.min(200), 1);
    })();
  }
  render(r: THREE.WebGPURenderer) { r.setRenderTarget(this.target); this.quad.render(r); r.setRenderTarget(null); }
  /** Colour of the clear sky in a direction above the horizon, sun and moon together. */
  sky = Fn(([dir]: N[]) => {
    const el = dir.y.clamp(0, 1).asin(), y = sqrt(el.div(Math.PI / 2)), h = normalize(vec2(dir.x, dir.z).add(1e-6));
    const at = (L: N, off: number) => { const lh = normalize(vec2(L.x, L.z).add(1e-6)), az = acos(h.dot(lh).clamp(-1, 1)); return this.view.sample(vec2(texUv(sqrt(az.div(Math.PI)), this.W), texUv(y, this.H).mul(0.5).add(off))).level(0).rgb; };
    return at(this.sun, 0).add(at(this.moon, 0.5));
  });
  dispose() { this.target.dispose(); (this.quad.material as THREE.Material).dispose(); this.depthTab.value.dispose(); this.multiTab.value.dispose(); }
}
