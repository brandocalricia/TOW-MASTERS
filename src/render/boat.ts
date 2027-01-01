// The tow boat: loads models/boats/<id>.glb, shows the parts that match its upgrade levels, follows the View.
// Model space: origin at the waterline centre, bow = -z, stern at z = +3.2, tow eye above (0, 2.15..2.75, 0.4).
import * as THREE from 'three/webgpu';
import { float, positionViewDirection, normalView, uniform, uv, vec3 } from 'three/tsl';
import { boat as boatDef, type BoatId } from '../data/gear.ts';
import type { BoatStat } from '../data/stats.ts';
import { G, adds } from './shared.ts';
import { assemble, loadKit, materialSet, type Assembly } from './hard.ts';
import { BOAT_SKINS, boatSkinTexture } from './boatskins.ts';
import type { Ctx, RenderModule, View } from './types.ts';

export type Levels = Record<BoatStat, number>;
export interface BoatLamps { lamp: THREE.PointLight; spot: THREE.SpotLight }
const boatLamps = (): BoatLamps => ({ lamp: new THREE.PointLight(0x35d8ff, 0, 7, 1.8), spot: new THREE.SpotLight(0xffeed2, 0, 60, 0.17, 0.75, 2) });
/** The lamps of the boat being ridden stay the same two for as long as the map does: every shader of the world contains the list of lights, and a boat with new ones had all of them built again. */
// A new map is a new scene and takes over the lamps of the scene before it, oldest first, so the game always gets its own back and not those of the menu stage.
interface Ridden { lamps: BoatLamps; boats: number }
const RIDDEN = new WeakMap<THREE.Scene, Ridden>(), SPARE: BoatLamps[] = [];
const riddenLamps = (s: THREE.Scene): BoatLamps => { let l = RIDDEN.get(s); if (!l) { SPARE.sort((a, b) => a.lamp.id - b.lamp.id); RIDDEN.set(s, (l = { lamps: SPARE.shift() ?? boatLamps(), boats: 0 })); } l.boats++; return l.lamps; };
const giveBack = (s: THREE.Scene) => { const l = RIDDEN.get(s); if (l && --l.boats < 1) { RIDDEN.delete(s); l.lamps.lamp.removeFromParent(); l.lamps.spot.removeFromParent(); SPARE.push(l.lamps); } };
export interface BoatOptions { /** lamps to take over instead of new ones */ lamps?: BoatLamps; id: BoatId; /** upgrades bought per stat, 0..5 */ levels?: Partial<Levels>; color?: THREE.ColorRepresentation; /** id from BOAT_SKINS; none = as delivered */ skin?: string; /** exact tow eye height; default follows the tower level */ towY?: number }
const WEAR: Record<BoatId, number> = { skiff: 0.85, bowrider: 0.14, eighties: 0.12, wakeboat: 0.04, offshore: 0.05, hydroplane: 0.08, duckboat: 0.05 };
const TINT: Record<BoatId, number> = { skiff: 0xd89a2a, bowrider: 0x1f5f8f, eighties: 0xb4481a, wakeboat: 0x12c2b0, offshore: 0xc80f1a, hydroplane: 0xffb21a, duckboat: 0xffb808 };
/** Tow eye height for a tower stat of 1..10. Same line as Game.fillView. */
export const towHeight = (id: BoatId, level: number) => { const b = boatDef(id); return 2.15 + (0.6 * (Math.min(10, b.base.tower + b.perLevel * level) - 1)) / 9; };
/** How far the stern settles per ballast level, degrees. The hydroplane and the low skiff have less side to spare. */
const TRIM: Record<BoatId, number> = { skiff: 0.6, bowrider: 0.8, eighties: 0.72, wakeboat: 0.85, offshore: 0.62, hydroplane: 0.4, duckboat: 0.8 };
const wants = (lv: Levels) => (n: string) => { const m = /^up_(\w+?)_(\d)(?:_(\d))?(?:_top|_mast)?$/.exec(n); if (!m) return true; const l = lv[m[1] as BoatStat] ?? 0; return l >= +m[2] && (m[3] === undefined || l <= +m[3]); };

/** Candela. Falls off with the square of the distance, so a white board at 18 m lands near half of full white at night exposure. */
const SPOT = 170;
export interface BoatModel {
  group: THREE.Group; driverSeat: THREE.Object3D; /** turns about its own y; hands grip at radius driverSeat.userData.wheelR in its xz plane */ wheel: THREE.Object3D | undefined;
  /** Spins props and turns the wheel. steer -1..1 */
  animate(dt: number, speed: number, steer?: number): void;
  /** 0 close up, 1 from the chase camera, 2 far away. */
  setLod(level: 0 | 1 | 2): void;
  /** Points the spotlight at a world position. */
  aim(x: number, y: number, z: number): void; dispose(): void;
}
/** Test switch: ?skin=shark */
const SKIN_TEST = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('skin');
/** Size of the painted outer skin without upgrades, from the waterline (y = 0) up. */
function hullBox(src: THREE.Group, id: BoatId): THREE.Box3 { const b = new THREE.Box3(), v = new THREE.Vector3(); src.updateMatrixWorld(true); src.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !/^hull/.test((m.material as THREE.Material).name) || /up_|__/.test(m.name + (m.parent?.name ?? ''))) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) b.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld)); }); b.min.y = Math.max(b.min.y, -0.08); if (id === 'hydroplane') b.max.y = Math.min(b.max.y, 0.8); return b; }
/** A finished boat, for the game and for menus. Lights follow G.night on their own once animate runs. */
export async function makeBoat(o: BoatOptions): Promise<BoatModel> {
  const src = await loadKit(`boats/${o.id}`), lv: Levels = { engine: 0, ballast: 0, tower: 0, hull: 0, ...o.levels }, skin = BOAT_SKINS.find((k) => k.id === o.skin), art = skin && boatSkinTexture(skin, o.id), box = art && hullBox(src, o.id), mats = materialSet({ tint: new THREE.Color(o.color ?? skin?.tint ?? TINT[o.id]), wear: skin ? Math.min(0.12, WEAR[o.id]) : WEAR[o.id], waterline: true, ...(art && { graphic: art, aspect: 5, fx: skin.fx === 'mirror' && o.id === 'duckboat' ? 'mirrorball' : skin.fx, wrap: { lo: box!.min, hi: box!.max, on: ['gel', 'flake', 'rust'], split: true, ink: new THREE.Color(skin.ink), rough: skin.rough, metal: skin.metal, coat: skin.coat } }) });
  const y0 = src.getObjectByName('tower')?.position.y ?? 0.6, rise = (o.towY ?? towHeight(o.id, lv.tower)) - 2.15, stretch = (2.15 + rise - y0) / (2.15 - y0), S = new THREE.Matrix4();
  // Ballast sinks the stern: everything turns about the tow eye, so the rope still starts there.
  const ty = 2.15 + rise, trim = new THREE.Matrix4().makeTranslation(0, ty, 0.4).multiply(S.makeRotationX((TRIM[o.id] * lv.ballast * Math.PI) / 180)).multiply(S.makeTranslation(0, -ty, -0.4)), keep = new THREE.Matrix4();
  const a: Assembly = assemble(src, mats, wants(lv), (n, m) => { if (n === 'tower' || n.endsWith('_mast')) m.multiply(S.makeScale(1, stretch, 1)); else if (n === 'towerTop' || n.endsWith('_top') || (n === 'spot' && m.elements[14] < 1.5)) m.premultiply(S.makeTranslation(0, rise, 0)); if (n !== 'stern') m.premultiply(keep.copy(trim)); }, (s) => (s === 'fabric' ? 'vinyl' : undefined), true);
  // `_mast` nodes are modelled around the same pivot height as the tower
  const g = a.group, props: THREE.Object3D[] = [], wheel = a.node('wheel'), seat = a.node('driverSeat') ?? new THREE.Object3D(), stern = a.node('stern')?.position ?? new THREE.Vector3(0, 0, 3.2); 
  for (const c of g.children) if (/^prop/.test(c.name)) props.push(c); g.name = `boat-${o.id}`;
  const { lamp, spot } = o.lamps ?? boatLamps(), from = a.node('spot')?.position ?? new THREE.Vector3(0, 2.1, 0.5); // underwater wake lights, and one lamp on the tower
  lamp.color.set(o.id === 'duckboat' ? 0xffb765 /* blue light on a yellow tail turned it lime green */ : 0x35d8ff); lamp.position.copy(stern).add(new THREE.Vector3(0, 0.3, 1.9)); spot.position.copy(from); spot.castShadow = false; spot.target.position.set(from.x, 0, 14); g.add(lamp, spot, spot.target);
  const on = uniform(0), cone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.9, 1, 72, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })));
  { const m = cone.material as THREE.MeshBasicNodeMaterial, edge = (normalView as any).dot(positionViewDirection).abs(); m.colorNode = vec3(1, 0.93, 0.8); m.opacityNode = (edge.pow(2.2) as any).mul((uv() as any).y.pow(2.4)).mul(on).mul(float(0.06)); cone.position.copy(from); cone.scale.z = 13; cone.userData.fx = true; cone.renderOrder = 6; g.add(cone); }
  const glowMat = adds(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), gm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowMat); // light spilling up through the churn behind the transom
  { const q = (uv() as any).sub(0.5).mul(2).length().oneMinus().clamp(0, 1); glowMat.colorNode = vec3(0.12, 0.75, 1); glowMat.opacityNode = q.pow(2).mul(on).mul(0.2); gm.scale.set(3.6, 1, 3.4); gm.position.copy(stern).add(new THREE.Vector3(0, 0.1, 1.2)); gm.userData.fx = true; gm.renderOrder = 4; g.add(gm); }
  let w = 0; const q0 = wheel?.quaternion.clone(), qt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), inv = new THREE.Vector3();
  return {
    group: g, driverSeat: seat, wheel,
    animate(dt, speed, steer = 0) {
      const n = G.night.value as number; for (let i = 0; i < props.length; i++) props[i].rotation.z += dt * (6 + speed * 3.1) * (i & 1 ? -1 : 1); if (wheel) { w += (steer * 1.6 - w) * Math.min(1, dt * 5); wheel.quaternion.copy(q0!).multiply(qt.setFromAxisAngle(UP, -w)); }
      lamp.intensity = n * (o.id === 'duckboat' ? 1.3 : 2.6); spot.intensity = n * SPOT; on.value = n; cone.visible = gm.visible = n > 0.01;
    },
    setLod: a.setLod,
    aim(x, y, z) { g.worldToLocal(inv.set(x, y, z)); spot.target.position.copy(inv); cone.lookAt(x, y, z); cone.scale.z = Math.min(18, inv.distanceTo(from)); },
    dispose() { a.dispose(); mats.dispose(); art?.dispose(); if (!o.lamps) { lamp.dispose(); spot.dispose(); } cone.geometry.dispose(); (cone.material as THREE.Material).dispose(); gm.geometry.dispose(); glowMat.dispose(); },
  };
}

export class Boat implements RenderModule {
  model!: BoatModel; readonly opts: BoatOptions; private steer = 0; private lastYaw = 0; private lod: 0 | 1 | 2 = 0;
  constructor(o: Partial<BoatOptions> = {}) { this.opts = { id: 'skiff', ...o }; }
  get driverSeat() { return this.model.driverSeat; }
  get wheel() { return this.model.wheel; }
  private scene: THREE.Scene | null = null;
  async init(ctx: Ctx) { this.scene = ctx.scene; this.model = await makeBoat({ ...this.opts, lamps: riddenLamps(ctx.scene), skin: SKIN_TEST ?? this.opts.skin, towY: 2.15 + (0.6 * (1 - ctx.sim.tun.ropeG)) / 0.24 }); // the rope starts exactly at the tow eye
    ctx.scene.add(this.model.group); }
  update(v: View, ctx: Ctx) {
    const m = this.model, g = m.group, away = ctx.camera.position.distanceTo(v.boat.pos), k = this.lod;
    if (away < (k === 0 ? 9 : 8)) this.lod = 0; else if (away > (k === 2 ? 38 : 42)) this.lod = 2; else this.lod = 1; if (this.lod !== k) m.setLod(this.lod);
    g.position.copy(v.boat.pos); g.quaternion.copy(v.boat.quat); g.updateMatrixWorld();
    if (v.dt > 0) this.steer += (Math.max(-1, Math.min(1, ((v.boat.yaw - this.lastYaw) / v.dt) * 8)) - this.steer) * Math.min(1, v.dt * 4); this.lastYaw = v.boat.yaw;
    m.animate(v.dt, v.speed, this.steer); const r = v.rider.pos; m.aim(r.x + (v.boat.pos.x - r.x) * 0.3, 0.1, r.z + (v.boat.pos.z - r.z) * 0.3); // lights the water the rider is about to cross
  }
  dispose() { this.model.dispose(); if (this.scene) giveBack(this.scene); this.scene = null; }
}
