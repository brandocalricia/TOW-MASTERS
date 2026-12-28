// Plain shapes standing in for finished art. ?grey=1 keeps them on; each finished module replaces its part.
import * as THREE from 'three/webgpu';
import type { Ctx, RenderModule, View } from './types.ts';
import { World, type Feature } from '../sim/world.ts';

const mat = (c: number, r = 0.6) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: r });
export class GreyWater implements RenderModule {
  mesh!: THREE.Mesh; private g!: THREE.PlaneGeometry;
  async init(ctx: Ctx) { this.g = new THREE.PlaneGeometry(90, 160, 110, 200); this.g.rotateX(-Math.PI / 2); this.mesh = new THREE.Mesh(this.g, mat(0x2a6f86, 0.35)); this.mesh.frustumCulled = false; ctx.scene.add(this.mesh); }
  update(v: View, ctx: Ctx) {
    const p = this.g.attributes.position as THREE.BufferAttribute, b = (this.g as any).base ??= p.array.slice();
    const oz = -Math.round(v.rider.d + 45), ox = Math.round(v.rider.pos.x);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, b[i * 3] + ox, ctx.waterY(b[i * 3] + ox, b[i * 3 + 2] + oz), b[i * 3 + 2] + oz);
    p.needsUpdate = true; this.g.computeVertexNormals();
  }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); }
}
export class GreyProps implements RenderModule {
  group = new THREE.Group(); private items: { f: Feature; o: THREE.Object3D }[] = [];
  async init(ctx: Ctx) { ctx.scene.add(this.group); }
  reset() { this.items.length = 0; this.group.clear(); }
  onFeatures(fs: readonly Feature[], ctx: Ctx) {
    for (const f of fs) {
      let g: THREE.BufferGeometry, c = 0xffffff;
      if (f.kind === 'ramp') { const s = new THREE.Shape([new THREE.Vector2(-f.len / 2, 0), new THREE.Vector2(f.len / 2, 0), new THREE.Vector2(f.len / 2, f.h), new THREE.Vector2(0, f.h * 0.34)]); g = new THREE.ExtrudeGeometry(s, { depth: f.w, bevelEnabled: false }).translate(0, 0, -f.w / 2).rotateY(Math.PI / 2); c = 0xd9a05b; }
      else if (f.kind === 'rail') { g = new THREE.BoxGeometry(0.5, 0.16, f.len).translate(0, f.h, 0); c = 0x8fd14f; }
      else if (f.kind === 'solid') { g = new THREE.CylinderGeometry(f.r, f.r, f.h, 12).translate(0, f.h / 2, 0); c = 0xe0452f; }
      else if (f.kind === 'show') continue;
      else { g = new THREE.TorusGeometry(f.kind === 'coin' ? 0.35 : 0.7, 0.1, 8, 16); c = f.kind === 'coin' ? 0xffd23e : f.kind === 'secret' ? 0xb04bff : 0x36d6ff; }
      const o = new THREE.Mesh(g, mat(c)); o.position.set(ctx.sim.path.centre(f.d) + f.u, f.y, -f.d); o.rotation.y = -ctx.sim.heading(f.d); this.group.add(o); this.items.push({ f, o });
    }
  }
  update(v: View, ctx: Ctx) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const { f, o } = this.items[i];
      if (f.d < v.rider.d - 40) { o.removeFromParent(); this.items.splice(i, 1); continue; }
      if (f.rate) o.position.x = ctx.sim.path.centre(f.d) + World.offsetAt(f, ctx.sim.bd);
      if (f.done && f.kind !== 'solid') o.visible = false;
      if (f.kind === 'coin') o.rotation.y += v.dt * 3;
    }
  }
  dispose() { this.group.removeFromParent(); }
}
export class GreyBoat implements RenderModule {
  g = new THREE.Group();
  async init(ctx: Ctx) { this.g.add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 1, 6).translate(0, 0.4, 0), mat(0xffffff, 0.3)), new THREE.Mesh(new THREE.BoxGeometry(0.1, 2, 0.1).translate(0, 1.4, 1), mat(0x333333))); ctx.scene.add(this.g); }
  update(v: View) { this.g.position.copy(v.boat.pos); this.g.quaternion.copy(v.boat.quat); }
  dispose() { this.g.removeFromParent(); }
}
export class GreyRider implements RenderModule {
  g = new THREE.Group(); body!: THREE.Mesh; rope!: THREE.Line; private hand = new THREE.Vector3();
  async init(ctx: Ctx) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 1.35), mat(0xff5a1f)); this.body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.1, 6, 12).translate(0, 0.85, 0), mat(0x2b3a55));
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(0.2, 1.5, 0), mat(0xffcc99)); this.body.add(nose); this.g.add(board, this.body);
    this.rope = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicNodeMaterial({ color: 0xffe14a })); this.rope.frustumCulled = false; ctx.scene.add(this.g, this.rope);
  }
  update(v: View) {
    const r = v.rider; this.g.position.copy(r.pos); this.g.quaternion.copy(r.quat); this.body.scale.y = 1 - 0.28 * r.crouch - 0.2 * r.landImpact; this.g.updateMatrixWorld();
    this.hand.set(0, 1.1, 0).applyMatrix4(this.g.matrixWorld); const a = this.rope.geometry.attributes.position as THREE.BufferAttribute; a.setXYZ(0, this.hand.x, this.hand.y, this.hand.z); a.setXYZ(1, v.boat.tow.x, v.boat.tow.y, v.boat.tow.z); a.needsUpdate = true; this.rope.visible = r.mode !== 'fall';
  }
  dispose() { this.g.removeFromParent(); this.rope.removeFromParent(); }
}
