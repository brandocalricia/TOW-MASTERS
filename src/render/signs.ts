// Signs of a rough sea (Storm Front). Waves there hide a mine or a ramp for seconds, so every hazard, ramp and rail carries a sign that stands
// over the crests while it is far away and comes down onto the thing as the rider gets near. A thin line ties the two together.
// Shape carries the meaning, colour only helps: triangle = hazard, disc with arrows = ramp, disc with a double line = rail.
// Where a wave still comes between, a second drawing shows the sign faintly through it: through water only, never over the rider, the boat or a container.
// Which sign lies on top of which: signlist.ts.
import * as THREE from 'three/webgpu';
import { attribute, float, fwidth, length, max, mix, abs, cameraFar, cameraNear, cameraPosition, mrt, perspectiveDepthToViewZ, positionView, positionWorld, screenUV, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { G } from './shared.ts';
import { MOTION, behindDepth } from './wakeNode.ts';
import type { SignKind } from './signplace.ts';
import { MAX_SIGNS, SignList, type SignWas } from './signlist.ts';

type N = any;
const CAP = MAX_SIGNS * 2 /* a sign and its line */, m4 = new THREE.Matrix4();

export class Signs {
  mesh = new THREE.Group(); private front: THREE.InstancedMesh; private behind: THREE.InstancedMesh; private info: THREE.InstancedBufferAttribute; private n = 0; private mode = 'shape'; private swell: number; private readonly list = new SignList();
  constructor(swell: number) {
    this.swell = swell; const g = new THREE.PlaneGeometry(1, 1); this.info = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.info.setUsage(THREE.DynamicDrawUsage); g.setAttribute('info', this.info);
    const mk = (through: boolean) => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); if (through) m.depthFunc = THREE.GreaterDepth;
      const info = varying(attribute('info', 'vec4') as N) as N, kind = info.x, u = (uv() as N).sub(0.5).mul(2);
      const fill = (d: N) => { const w = (fwidth(d) as N).mul(0.7).max(0.004); return float(1).sub((d.add(w).div(w.mul(2)) as N).clamp(0, 1)); }; // sharp at any size
      const is = (k: number) => abs(kind.sub(k)).lessThan(0.5).select(1, 0) as N;
      // hazard: warning triangle with round corners, dark edge and a dark exclamation mark
      const t = vec2(abs(u.x), u.y.add(0.22)), tri = max(t.x.mul(0.866).add(t.y.mul(0.5)), t.y.negate()).sub(0.42), round = length(vec2(max(t.x.sub(0.6), 0), max(abs(t.y.sub(0.1)).sub(0.5), 0)));
      const hzA = fill(max(tri.sub(0.12), round.sub(0.32))), hzI = fill(tri), bang = max(fill(length(u.sub(vec2(0, -0.4))).sub(0.105)), fill(max(abs(u.x).sub(mix(float(0.06), float(0.115), u.y.add(0.2).div(0.55).clamp(0, 1))), abs(u.y.sub(0.09)).sub(0.29))));
      const hz = mix(vec3(0.016, 0.012, 0.01), vec3(1, 0.36, 0.008), hzI.mul(float(1).sub(bang)));
      // friends: a disc with a light edge
      const r = length(u), disc = fill(r.sub(0.94)), chev = (o: number) => fill(max(abs(u.y.sub(o).add(abs(u.x).mul(0.8))).sub(0.125), abs(u.x).sub(0.5))), ramp = max(chev(0.42), chev(-0.02)), rail = fill(max(abs(abs(u.y).sub(0.21)).sub(0.1), abs(u.x).sub(0.58)));
      const glyph = mix(ramp, rail, is(3)), fr = mix(vec3(0.001, 0.055, 0.11), vec3(0.62, 0.92, 1), max(glyph, fill(abs(r.sub(0.8)).sub(0.055))));
      const line = is(4).add(is(5)), body = is(1), fd = float(1).sub(line).sub(body);
      m.colorNode = hz.mul(body).add(fr.mul(fd)).add(mix(vec3(1, 0.55, 0.08), vec3(0.6, 0.9, 1), is(5)).mul(line)).mul(float(0.5).sub((G.night as N).mul(0.12))) as N;
      const a = hzA.mul(body).add(disc.mul(fd)).add(line.mul(float(1).sub(u.x.mul(u.x)))).mul(info.y); let alpha: N = a;
      if (through) { // The depth from before the water went on holds only solid things (water.ts looks through itself with the same copy): where one of those is nearer than the sign, it hides the sign as usual.
        const solid = (perspectiveDepthToViewZ as N)(behindDepth.sample(screenUV).r, cameraNear, cameraFar).negate(); alpha = a.mul(0.34).mul(float(1).sub(line)).mul(solid.greaterThan((positionView as N).z.negate().sub(0.5)).select(1, 0)); }
      m.opacityNode = alpha as N;
      // How far a sign moved since the last picture is said outright (info.zw), because its place in the list changes and that must not pass for motion. The 1 keeps the haze of the sky behind off them (post.ts).
      const rel = (positionWorld as N).sub(cameraPosition), now: N = MOTION.now.mul(vec4(rel, 1)), old: N = MOTION.old.mul(vec4(rel.add(MOTION.cam).sub(vec3(info.z, info.w, 0)), 1)); (m as N).mrtNode = mrt({ velocity: through ? vec4(0, 0, 0, 0) /* the wave in front keeps its own motion */ : vec4(now.xy.div(now.w).sub(old.xy.div(old.w)), 1, alpha as N) }); return m;
    };
    this.front = new THREE.InstancedMesh(g, mk(false), CAP); this.behind = new THREE.InstancedMesh(g, mk(true), CAP); this.behind.instanceMatrix = this.front.instanceMatrix; this.front.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const x of [this.behind, this.front]) { x.frustumCulled = false; x.count = 1; x.userData.noMirror = x.userData.solid = true; /* solid: never left out of a picture, see warm.ts */ this.mesh.add(x); } this.behind.renderOrder = 20; this.front.renderOrder = 21;
  }
  /** amount: how strong the swell is today (Sim.swellAmt). */
  begin(mode: string, amount: number) { this.mode = mode; this.list.begin(this.swell, amount, mode === 'high' ? 1.3 : 1); }
  private add(x: number, y: number, z: number, w: number, h: number, kind: number, a: number, dx = 0, dy = 0) { const i = this.n * 16, e = this.front.instanceMatrix.array; m4.makeScale(w, h, 1).setPosition(x, y, z).toArray(e, i); this.info.setXYZW(this.n++, kind, a, dx, dy); }
  /** x, z: the thing; top: its highest point; dd: metres ahead of the rider; was: where the sign stood in the last picture; strength: 0 to 1, for things that are still rising or already sinking. */
  put(x: number, top: number, z: number, kind: number, _w: number, dd: number, was: SignWas, strength = 1) { if (this.mode !== 'off') this.list.put(x, top, z, kind as SignKind, dd, was, strength); }
  /** warm: the first pictures behind the loading screen draw one sign of no size, so the first real one never waits for its shader. */
  end(warm: boolean, eye: THREE.Vector3) {
    const l = this.list; l.arrange(eye.x, eye.y, eye.z); this.n = 0;
    for (let i = 0; i < l.n; i++) {
      const k = l.order[i], len = l.foot[k] - l.top[k]; if (len > 0.5) this.add(l.x[k], l.top[k] + len / 2, l.z[k], 0.05 + l.ahead[k] * 0.0022, len, l.kind[k] === 1 ? 4 : 5, l.a[k] * 0.55 * Math.min(1, (len - 0.5) / 0.8), l.dx[k], l.dy[k] * 0.5);
      this.add(l.x[k], l.mid[k], l.z[k], l.s[k], l.s[k], l.kind[k], l.a[k], l.dx[k], l.dy[k]);
    }
    if (warm && !this.n) this.add(0, 0, 0, 0, 0, 1, 0); const on = this.n > 0; this.front.visible = this.behind.visible = on; this.front.count = this.behind.count = Math.max(1, this.n); if (on) { this.front.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true; }
  }
  dispose() { this.front.geometry.dispose(); for (const m of [this.front, this.behind]) { (m.material as THREE.Material).dispose(); m.dispose(); } }
}
