// Sun and moon shadows: three maps of growing size around the rider. Fixed size and snapped to their own texels, so nothing crawls.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, float, fract, interleavedGradientNoise, ivec2, mix, positionWorld, renderGroup, screenCoordinate, shadow, smoothstep, texture, uniform, vec2, vogelDiskSample } from 'three/tsl';
import { G } from './shared.ts';
type N = any;

/** Edges that are crisp where a thing touches the ground and get softer the farther away it is: first look what blocks the light and how far off it stands, then blur by that much.
 *  metres = size of one map pixel, deep = metres of the whole depth range, most = widest blur in map pixels. */
// In the nearest map 2.5 cm of slack: the simple rider casts the shadow onto the full one, and their skins are not quite the same (DECISIONS.md 22).
const softening = (metres: number, deep: number, most: number, look: number, taps: number): N => Fn(({ depthTexture, shadowCoord, shadow: sh }: N) => {
  const size = sh.mapSize.x as number, at = shadowCoord.xy as N, z = (shadowCoord.z as N).sub((most > 8 ? 0.025 : 0) / deep).toVar(), phi = fract(interleavedGradientNoise(screenCoordinate.xy.add(G.time.mul(60).floor().mod(32).mul(5.588)))).mul(6.2832).toVar(), T: N = texture(depthTexture), found = float(0).toVar(), gap = float(0).toVar();
  // Real loops, not one line per read: written out, this was half of every material and doubled the time to build it.
  Loop(look, ({ i }: N) => { const q = at.add((vogelDiskSample as N)(i, look, phi).mul(most / size)), d = T.load(ivec2(q.clamp(0, 0.9999).mul(size))).r.toVar(); If(d.lessThan(z), () => { found.addAssign(1); gap.addAssign(z.sub(d)); }); });
  const out = float(1).toVar(); // nothing in the way: no more reads
  If(found.greaterThan(0), () => {
    const wide = gap.div(found).mul(deep).mul(0.045 / metres).clamp(1.3, most).div(size).toVar(), sum = float(0).toVar(); // light source as wide as 2.6 degrees: a little more than the real sun, as through thin haze
    Loop(taps, ({ i }: N) => { sum.addAssign(T.sample(at.add((vogelDiskSample as N)(i, taps, phi).mul(wide))).level(0).compare(z)); }); out.assign(sum.div(taps));
  });
  return out;
});
void vec2;

class Caster extends THREE.Object3D { target = new THREE.Object3D(); shadow!: THREE.DirectionalLightShadow; }
interface Ring { light: Caster; node: N; centre: N; r: number; ahead: number; every: number; anchor: THREE.Vector3; back: number }
const SIZES = [{ r: 9, ahead: 0, every: 1, back: 90 }, { r: 42, ahead: 30, every: 2, back: 180 }, { r: 200, ahead: 165, every: 3, back: 420 }];
const right = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3(), rel = new THREE.Vector3(), fwd = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

/** Groups marked userData.farShadow draw nothing into the nearest map, but each of their meshes was still prepared for it in every frame: they are left out of that pass. */
function skipScenery(node: N) {
  const draw = node.renderShadow, off: THREE.Object3D[] = [];
  node.renderShadow = function (this: N, frame: N) {
    off.length = 0; for (const o of frame.scene.children as THREE.Object3D[]) if (o.visible && o.userData.farShadow) { o.visible = false; off.push(o); }
    draw.call(this, frame); for (const o of off) o.visible = true;
  };
}

export class RingShadowNode extends (THREE as any).ShadowBaseNode {
  rings: Ring[] = []; private frame = 0; readonly level: 0 | 1 | 2; readonly raw: boolean;
  constructor(light: THREE.DirectionalLight, scene: THREE.Object3D, level: 0 | 1 | 2, raw = true) {
    super(light); this.level = level; this.raw = raw;
    const px = level === 2 ? 2048 : 1024, sizes = level === 0 ? [{ r: 28, ahead: 12, every: 1, back: 120 }] : SIZES;
    sizes.forEach((s, i) => {
      const l = new Caster(); l.castShadow = true; l.name = 'Shadow ring ' + i;
      const sh = light.shadow.clone(); sh.mapSize.set(px, px); const cam = sh.camera; cam.left = cam.bottom = -s.r; cam.right = cam.top = s.r; cam.near = 0; cam.far = s.back + s.r * 1.5; cam.updateProjectionMatrix(); cam.layers.enable(3); // the simple rider and driver cast the shadows, see rider/far.ts
      const texel = (2 * s.r) / px; sh.normalBias = texel * 1.6; sh.bias = -(texel * 0.6) / cam.far; sh.radius = i === 0 ? 2.2 : 1.4; if (raw && level === 2 && i < 2) (sh as N).filterNode = softening(texel, cam.far, i === 0 ? 11 : 6, i === 0 ? 9 : 6, i === 0 ? 18 : 9); sh.autoUpdate = s.every === 1; sh.needsUpdate = true;
      l.shadow = sh as any; scene.add(l, l.target);
      this.rings.push({ light: l, node: (shadow as N)(l, sh), centre: uniform(new THREE.Vector3()).setGroup(renderGroup), r: s.r, ahead: s.ahead, every: s.every, back: s.back, anchor: new THREE.Vector3() });
      if (s.r < 12) skipScenery(this.rings[i].node);
    });
  }
  /** Takes the rings along to a new map. New ones would have new numbers in every lit shader, and the browser would build the boat, the rider and everything else again. */
  moveTo(scene: THREE.Object3D) { for (const g of this.rings) scene.add(g.light, g.light.target); this.frame = 0; }
  /** The far ring half as often. */ slow = false;
  /** Moves the rings. Call once per frame before rendering. */
  place(camera: THREE.Camera) {
    const L = G.sunDir.value; this.frame++;
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); right.crossVectors(Y, L).normalize(); up.crossVectors(L, right);
    for (let i = 0; i < this.rings.length; i++) {
      const g = this.rings[i], sh = g.light.shadow; if (this.frame > 3 && (this.frame + i) % (this.slow && i === 2 ? 6 : g.every) !== 0) continue;
      sh.needsUpdate = true;
      const texel = (2 * g.r) / sh.mapSize.x; c.copy(g.ahead > 0 ? camera.position : G.rider.value).addScaledVector(fwd, g.ahead); if (g.ahead > 0) c.y = Math.min(c.y, 3);
      rel.subVectors(c, g.anchor); const a = rel.dot(right), b = rel.dot(up); c.addScaledVector(right, Math.round(a / texel) * texel - a).addScaledVector(up, Math.round(b / texel) * texel - b);
      if (rel.lengthSq() > 160000) g.anchor.copy(c); // stays on the same grid, so moving the anchor is invisible
      g.centre.value.copy(c); g.light.target.position.copy(c); g.light.position.copy(c).addScaledVector(L, g.back); g.light.updateMatrixWorld(); g.light.target.updateMatrixWorld(); (sh as N).updateMatrices(g.light); // at once: the sun shafts copy this matrix before the map is drawn, and with the old one they trembled
    }
  }
  setup(builder: N) {
    return Fn(() => {
      (this as N).setupShadowPosition(builder);
      const out = float(1).toVar(), last = this.rings.length - 1;
      const edge = (g: Ring) => { const d = positionWorld.distance(g.centre).div(g.r); return smoothstep(0.82, 0.98, d) as N; };
      const pick = (i: number) => {
        const g = this.rings[i], e = edge(g).toVar();
        if (i === last) { If(e.lessThan(1), () => { out.assign(mix(g.node, float(1), e)); }); return; }
        If(e.greaterThan(0), () => pick(i + 1)); If(e.lessThan(1), () => { out.assign(mix(g.node, out, e)); });
      };
      pick(0); return out;
    })();
  }
  dispose() { for (const g of this.rings) { g.light.removeFromParent(); g.light.target.removeFromParent(); g.node.dispose(); } super.dispose(); }
}
