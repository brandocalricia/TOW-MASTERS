// The visible sky, the reflection map made from it, the one light with its shadows, and the haze between here and the hills.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, cameraPosition, cos, exp, float, int, max, mix, modelViewProjection, normalize, output, positionGeometry, positionWorld, pow, sin, smoothstep, sqrt, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { Ctx, Quality, View } from './types.ts';
import { G, aerial, cloudShadow, fixedTarget, skyIrradiance, skyRadiance } from './shared.ts';
import { Atmosphere } from './atmos.ts';
import { DayNight } from './daynight.ts';
import { RingShadowNode } from './shadows.ts';
import { Clouds } from './clouds.ts';
import { NightSky } from './stars.ts';
type N = any;

const EW = 512, EH = 256;
export function fsq(name: string, frag: N): THREE.QuadMesh { const m = new THREE.NodeMaterial(); m.name = name; m.fragmentNode = frag; m.depthTest = m.depthWrite = false; const q = new THREE.QuadMesh(m); q.name = name; return q; }

/** Reflections and soft sky light for every lit material, read straight from the live sky picture. */
class LiveEnvNode extends (THREE as any).Node {
  constructor() { super('vec3'); }
  setup(b: N) {
    const dir = b.context.getUV(this, b), rough = b.context.getTextureLevel(this);
    return rough.isConstNode ? (skyIrradiance as N)(dir) : (skyRadiance as N)(dir, rough); // the irradiance lookup passes a constant 1
  }
}

export class Sky {
  dn = new DayNight(); atm = new Atmosphere(); clouds = new Clouds(); nights = new NightSky(); private made = false; private raw = false; private turn = 3; private lastHour = 0; private lit = false;
  env = new THREE.RenderTarget(EW, EH, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  irr = [0, 1].map(() => new THREE.RenderTarget(32, 16, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping })); private flip = 0;
  light = new THREE.DirectionalLight(0xffffff, 1); shadow!: RingShadowNode; dome!: THREE.Mesh; private envQuad!: THREE.QuadMesh; private irrQuad!: THREE.QuadMesh; private envIn: N;
  private ground: N = uniform(new THREE.Color()); private night: N = uniform(new THREE.Color()); private city: N = uniform(0); private gloom: N = uniform(0); private discSun: N = uniform(new THREE.Color());

  constructor() {
    for (const t of [this.env, ...this.irr]) fixedTarget(t); G.envTex.value = this.env.texture; G.envMips.value = 7; G.irrTex.value = this.irr[0].texture;
    this.envIn = texture(this.env.texture);
  }
  private build() {
    this.envQuad = fsq('Sky reflection map', Fn(() => {
      const p = uv(), az = p.x.sub(0.5).mul(Math.PI * 2), el = p.y.sub(0.5).mul(Math.PI), dir = vec3(cos(az).mul(cos(el)), sin(el), sin(az).mul(cos(el)));
      return vec4((this.whole as N)(dir, float(0)).rgb, 1);
    })());
    this.irrQuad = fsq('Sky soft light', Fn(() => {
      const p = uv(), az = p.x.sub(0.5).mul(Math.PI * 2), el = p.y.sub(0.5).mul(Math.PI), n = vec3(cos(az).mul(cos(el)), sin(el), sin(az).mul(cos(el))).toVar(), sum = vec4(0).toVar();
      Loop({ start: int(0), end: int(12), name: 'j' } as N, { start: int(0), end: int(24), name: 'i' } as N, (({ i, j }: N) => {
        const u = float(i).add(0.5).div(24), v = float(j).add(0.5).div(12), a = u.sub(0.5).mul(Math.PI * 2), e = v.sub(0.5).mul(Math.PI), ce = cos(e), d = vec3(cos(a).mul(ce), sin(e), sin(a).mul(ce)), w = max(d.dot(n), 0).mul(ce);
        sum.addAssign(vec4(this.envIn.sample(vec2(u, v)).level(5).rgb.mul(w), w));
      }) as N);
      return vec4(sum.rgb.div(sum.a), 1);
    })());
  }
  /** Sky above the horizon without discs. */
  private open = Fn(([dir]: N[]) => {
    const col = (this.atm.sky as N)(dir).toVar(), low = exp(dir.y.max(0).mul(-7));
    const grey = col.dot(vec3(0.25, 0.6, 0.15)); col.assign(mix(col, vec3(0.93, 0.98, 1.05).mul(grey).mul(0.62), this.gloom)); // closed cloud: the air below it only sees grey light
    col.addAssign(vec3(this.night).mul(low.mul(1.4).add(0.6)));
    col.addAssign(vec3(1, 0.52, 0.42).mul(this.city).mul(exp(dir.y.max(0).mul(-9))).mul(0.055));
    return col;
  });
  /** Everything a mirror would see: sky above, a water-like ground below. Alpha: how much cloud is in the way. */
  private whole = Fn(([dir, crisp]: N[]) => {
    const up = normalize(vec3(dir.x, dir.y.abs().max(0.004), dir.z)).toVar(), clear = (this.open as N)(up).add((this.nights.glow as N)(up, crisp)).toVar();
    If(crisp.greaterThan(0.5).and(dir.y.greaterThan(-0.01)), () => { const m = (this.nights.moon as N)(up).toVar(); clear.addAssign(m.rgb); });
    const flat = normalize(vec3(dir.x, 0.05, dir.z)), haze = (this.open as N)(flat), amb = (this.open as N)(vec3(0.42, 0.85, 0.3)).mul(1.15);
    const o = (this.clouds.over as N)(clear, up, haze, amb, crisp).toVar(), veil = float(1).sub(exp(G.fogDensity.mul(G.fogHeight).mul(-1.1).div(up.y.add(0.03)))).toVar(), sky = mix(o.rgb, haze.mul(G.fogTint), veil).add((this.nights.rainbow as N)(up));
    const graze = pow(float(1).sub(dir.y.abs()), 6).mul(0.9).add(0.03), below = mix(vec3(this.ground), mix(clear, amb, 0.5), graze);
    return vec4(mix(below, sky, smoothstep(-0.012, 0.002, dir.y)), float(1).sub(o.a.oneMinus().mul(veil.oneMinus())));
  });
  private view = Fn(() => {
    const dir = normalize(positionWorld.sub(cameraPosition)).toVar(), all = (this.whole as N)(dir, float(1)).toVar(), col = all.rgb.toVar(), gap = all.a.oneMinus();
    const cs = dir.dot(G.trueSunDir), r = sqrt(float(1).sub(cs).max(0).mul(2)).toVar(), R = 0.0068;
    If(r.lessThan(0.03).and(dir.y.greaterThan(-0.01)), () => { const mu = sqrt(float(1).sub(r.div(R).pow(2)).max(0)); col.addAssign(vec3(this.discSun).mul(smoothstep(R * 1.12, R * 0.9, r)).mul(mu.mul(0.6).add(0.4)).mul(gap.mul(gap))); });
    return col;
  });

  async setup(ctx: Ctx, weather: string, hour: number) {
    const s = ctx.scene; if (!this.made) { await this.clouds.init(ctx.quality.clouds); await this.nights.init(ctx.renderer, this.clouds.noise, (dir) => (this.clouds.dome as N)(dir).a.pow(0.6)); this.build(); this.made = true; } s.background = null; this.clouds.setSeed(ctx.seed + ctx.map.id.length * 7 + ctx.map.id.charCodeAt(0)); this.dn.setMap(ctx.map); this.dn.setWeather(weather, true); this.dn.setHour(hour, true);
    const l = this.light; l.castShadow = true; (l as N).colorNode = vec3(G.sunColor as N).mul((cloudShadow as N)(positionWorld.xz)); s.add(l, l.target);
    this.setShadows(ctx.quality, s, ctx.renderer);
    (s as N).environmentNode = new LiveEnvNode(); (s as N).fogNode = vec4((aerial as N)(output.rgb, positionWorld), output.a);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }); m.name = 'Sky'; m.fog = false; m.lights = false; m.colorNode = (this.view as N)(); m.vertexNode = Fn(() => { const p = (modelViewProjection as N).toVar(); return vec4(p.xy, p.w, p.w); })();
    void positionGeometry; this.dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m); this.dome.name = 'Sky'; this.dome.frustumCulled = false; this.dome.renderOrder = 1000; this.dome.castShadow = this.dome.receiveShadow = false; s.add(this.dome, this.nights.mesh);
  }
  setShadows(q: Quality, scene: THREE.Scene, r?: THREE.WebGPURenderer) { if (r) this.raw = !!(r.backend as N).isWebGPUBackend; if (this.shadow && this.shadow.level === q.shadows && this.shadow.raw === this.raw) { this.shadow.moveTo(scene); return; } this.shadow?.dispose(); this.shadow = new RingShadowNode(this.light, scene, q.shadows, this.raw); (this.light.shadow as N).shadowNode = this.shadow; }

  update(v: View, ctx: Ctx) {
    const d = this.dn, w = d.w; d.setWeather(v.weather); d.ride(v.boat?.d ?? 0, ctx.seed); d.update(v.dt, v.hour);
    if (ctx.quality.aerial) G.airScatter.value.set(9e-6, 20e-6, 46e-6); else { G.airScatter.value.set(0, 0, 0); G.fogDensity.value -= 0.8 * Math.min(G.fogDensity.value, 0.00022); } // distance haze: the air and most of the mist of a clear day; fog that belongs to the weather stays
    this.atm.sun.value.copy(d.sun); this.atm.moon.value.copy(d.moon); this.atm.sunLight.value.copy(d.sunTop); this.atm.moonLight.value.copy(d.moonTop); this.atm.haze.value = d.haze;
    this.light.target.position.copy(G.focus.value); this.light.position.copy(G.focus.value).addScaledVector(G.sunDir.value, 100); this.light.updateMatrixWorld(); this.light.target.updateMatrixWorld();
    this.dome.position.copy(ctx.camera.position); this.dome.updateMatrixWorld(); this.shadow.slow = this.slow; this.shadow.place(ctx.camera);
    const C = G.sunColor.value, g = d.def.ground, e = (Math.max(0.05, G.sunDir.value.y) / Math.PI) * 1, amb = 0.22 * (1 - d.night) + 0.012; this.ground.value.setRGB(g[0] * (C.r * e + amb), g[1] * (C.g * e + amb), g[2] * (C.b * e + amb));
    this.gloom.value = w.gloom; const low = Math.max(0, 1 - Math.abs(d.sun.y + 0.06) / 0.14); this.night.value.setRGB(0.0036, 0.0066, 0.0145).multiplyScalar(d.night + low * 1.6); this.city.value = d.def.city * d.night;
    this.discSun.value.copy(C).multiplyScalar(d.sun.y > -0.07 ? 26 / Math.max(0.05, w.sun) : 0);
    this.clouds.update(d, ctx.camera.position, v.dt); this.nights.update(d, v.dt, ctx.camera.position);
  }
  /** Everything that takes turns, half as often. */ slow = false; private odd = false;
  /** Sky table, reflection map and soft light. */
  render(r: THREE.WebGPURenderer, dt: number) {
    // Four beats take turns: reflection map, cloud strip, soft light, cloud strip. The sky changes over minutes, so nobody sees it; only lightning and a clock that jumps or is being dragged need everything at once.
    const fast = Math.abs(this.dn.hour - this.lastHour) > 0.0015; this.lastHour = this.dn.hour; const all = dt < 0 || fast || this.dn.fading > 0 || G.flash.value > 0.004 || this.lit, skip = !all && this.slow && (this.odd = !this.odd), beat = skip ? -1 : (this.turn = (this.turn + 1) & 3); this.lit = G.flash.value > 0.004; // one more round after the flash
    if (all || beat === 0) this.atm.render(r);
    if (dt < 0) this.clouds.fill(r, this.dn); else this.clouds.render(r, this.dn, dt, all || beat === 1 || beat === 3); this.nights.render(r);
    if (all || beat === 0) { r.setRenderTarget(this.env); this.envQuad.render(r); r.setRenderTarget(null); }
    if (all || beat === 2) { this.flip ^= 1; r.setRenderTarget(this.irr[this.flip]); this.irrQuad.render(r); G.irrTex.value = this.irr[this.flip].texture; r.setRenderTarget(null); this.clouds.renderShade(r); G.cloudShadowAt.value.copy(this.clouds.shadeAt); }
  }
  /** Leaves a map. Light and shadow rings are kept for the next one. */
  dispose() { this.nights.dispose(); this.dome?.removeFromParent(); this.light.removeFromParent(); }
}
