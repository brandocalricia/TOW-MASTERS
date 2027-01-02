// The studio behind the garage, the Trick Book and the character pick: one item, good light, a painted wall. Uses the game's own renderer.
import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Game, type ModuleSet } from '../game/game.ts';
import { DemoBot, demoOptions, findDemo, type DemoClip } from '../game/demo.ts';
import { boat as boatDef, ride as rideDef, type BoatId, type RideId } from '../data/gear.ts';
import type { Levels } from '../game/save.ts';
import { loadout, type Loadout } from '../game/loadout.ts';
import { Spray } from '../render/spray.ts';
import { G } from '../render/shared.ts';
import { damp } from '../core/rng.ts';
import type { Ctx, RenderModule, View } from '../render/types.ts';
import type { SimEvent } from '../sim/rider.ts';
import type { RiderLook } from '../data/look.ts';

// Finished models are picked up as soon as their files exist; until then plain shapes stand in.
const RIDE_FILES = import.meta.glob('../render/rides.ts') as Record<string, () => Promise<any>>;
const BOAT_FILES = import.meta.glob('../render/boat.ts') as Record<string, () => Promise<any>>;
const BODY = import.meta.glob(['../render/rider/create.ts', '../render/rider/rig.ts', '../render/rider/idle.ts']) as Record<string, () => Promise<any>>;
const mod = async (f: Record<string, () => Promise<any>>) => { const k = Object.keys(f)[0]; return k ? f[k]() : null; };

const std = (color: number, roughness = 0.45, metalness = 0) => new THREE.MeshPhysicalNodeMaterial({ color, roughness, metalness, clearcoat: 0.6, clearcoatRoughness: 0.2 });
function wall(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 700; const g = c.getContext('2d')!; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#1b7f8c'; g.fillRect(0, 0, 2048, 700); g.fillStyle = '#15193d'; for (let i = 0; i < 90; i++) { const x = r() * 2048; g.globalAlpha = 0.05; g.fillRect(x, 0, 6 + r() * 60, 700); } g.globalAlpha = 1;
  for (const [y, col, h] of [[470, '#ff3d68', 150], [560, '#ffdb1f', 80], [630, '#15193d', 120]] as [number, string, number][]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 700); for (let x = 0; x <= 2048; x += 8) g.lineTo(x, y + Math.sin((x / 2048) * Math.PI * 4 + y) * h * 0.4); g.lineTo(2048, 700); g.fill(); for (let i = 0; i < 26; i++) { const x = r() * 2048, y0 = y + Math.sin((x / 2048) * Math.PI * 4 + y) * h * 0.4; g.fillRect(x, y0, 4 + r() * 4, 20 + r() * 90); } for (let i = 0; i < 2600; i++) { const x = r() * 2048, y0 = y + Math.sin((x / 2048) * Math.PI * 4 + y) * h * 0.4; g.globalAlpha = 0.5; g.fillRect(x, y0 - r() * r() * 60, 2, 2); } g.globalAlpha = 1; }
  g.fillStyle = '#f6f7f2'; for (let y = 0; y < 330; y += 22) for (let x = 0; x < 2048; x += 22) { const q = Math.max(0, 1 - y / 330) * (0.5 + 0.5 * Math.sin((x / 2048) * Math.PI * 6)); g.globalAlpha = 0.4; g.beginPath(); g.arc(x + (y % 44 ? 11 : 0), y, q * 8, 0, 7); g.fill(); } g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function planks(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!; let s = 31; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 8; i++) { const v = 118 + r() * 34; g.fillStyle = `rgb(${v},${v * 0.82},${v * 0.64})`; g.fillRect(0, i * 128, 1024, 128); for (let k = 0; k < 150; k++) { g.fillStyle = r() < 0.6 ? 'rgba(50,30,20,.13)' : 'rgba(255,240,220,.08)'; g.fillRect(r() * 1024, i * 128 + r() * 126, 60 + r() * 400, 1 + r() * 2.4); } g.fillStyle = '#1c1614'; g.fillRect(0, i * 128, 1024, 6); const j = r() * 900; g.fillRect(j, i * 128, 5, 128); for (const x of [j + 26, j - 24]) for (const y of [34, 98]) { g.beginPath(); g.arc(x, i * 128 + y, 5, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 8; return t;
}
function boardShape(w: number, l: number): THREE.BufferGeometry { const s = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); s.lineTo((Math.sign(c) * Math.abs(c) ** 0.7 * w) / 2, (Math.sign(q) * Math.abs(q) ** 0.55 * l) / 2); } const g = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 32 }); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.11 * (Math.abs(p.getZ(i)) / (l / 2)) ** 3); g.computeVertexNormals(); return g; }
function greyRide(id: RideId): THREE.Group {
  const d = rideDef(id), g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
  if (d.cls === 'ski') for (const x of id === 'slalom' ? [0] : [-0.15, 0.15]) add(boardShape(0.17, id === 'trickskis' ? 1.15 : 1.7), std(0xb9793f), x); else if (d.cls === 'heavy' || d.cls === 'shark') add(new THREE.BoxGeometry(0.9, 0.6, 1.6), std(0x8c4a3c), 0, 0.35); else add(boardShape(0.44, 1.4), std(0xff5a1f));
  if (d.cls === 'foil') { add(new THREE.BoxGeometry(0.03, 0.8, 0.14), std(0x222222, 0.3, 0.6), 0, -0.4); add(boardShape(0.9, 0.2), std(0x222222), 0, -0.82); }
  return g;
}
function greyBoat(id: BoatId): THREE.Group { const d = boatDef(id), g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-d.beam / 2, d.len / 2); s.lineTo(d.beam / 2, d.len / 2); s.lineTo(d.beam / 2, -d.len * 0.1); s.quadraticCurveTo(d.beam * 0.42, -d.len * 0.42, 0, -d.len / 2); s.quadraticCurveTo(-d.beam * 0.42, -d.len * 0.42, -d.beam / 2, -d.len * 0.1); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4 }).rotateX(Math.PI / 2).translate(0, 0.9, 0), std(0xeef2ee, 0.25)); m.castShadow = true; g.add(m); return g; }

const second = new THREE.Color();
/** Spray in the player's colours. Two-colour sprays drift between them; some go round the whole rainbow or glow at night. */
export function paintSpray(c: THREE.Color, s: Loadout['spray'], time: number, night: number) { c.setHex(s.color); if (s.color2 !== s.color) c.lerp(second.setHex(s.color2), 0.5 + 0.5 * Math.sin(time * 2.2)); if (s.style === 'cycle') c.setHSL((time * 0.12) % 1, 0.95, 0.62); if (s.style) c.multiplyScalar(1 + night * (s.style === 'glow' ? 2.6 : 1.2)); }

/** A small patch of studio water: the real wave and wake heights on a coarse grid, smooth shading. */
class StudioWater implements RenderModule {
  private g = new THREE.PlaneGeometry(26, 40, 44, 60).rotateX(-Math.PI / 2); private m = new THREE.Mesh(this.g, new THREE.MeshPhysicalNodeMaterial({ color: 0x0a5468, roughness: 0.45, envMapIntensity: 0.12 })); private far = new THREE.Mesh(new THREE.RingGeometry(12, 160, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x0a5468, roughness: 0.7, envMapIntensity: 0.12 })); private back = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 44, 72, 1, true).translate(0, 14, 0), new THREE.MeshBasicNodeMaterial({ map: wall(), side: THREE.BackSide, fog: false })); private x0 = Float32Array.from(this.g.attributes.position.array);
  async init(ctx: Ctx) { this.m.frustumCulled = this.far.frustumCulled = false; this.m.receiveShadow = true; this.back.frustumCulled = false; /* after the boats invisible cockpit lid, so no water shows inside */ this.m.renderOrder = this.far.renderOrder = 5; ctx.scene.add(this.m, this.far, this.back); this.spray = new Spray(ctx, { burst() {} } as never, null as never, true); ctx.scene.add(this.spray.mesh); }
  /** The game's own spray, so its colour looks here as it does in a run. */
  spray: Spray | null = null; reset() { this.spray?.clear(); } onEvent(e: SimEvent, v: View, ctx: Ctx) { this.spray?.onEvent(e, v, ctx); }
  update(v: View, ctx: Ctx) { const p = this.g.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array, b = this.x0, sx = 26 / 44, sz = 40 / 60, ox = Math.round(v.rider.pos.x / sx) * sx, oz = Math.round((v.rider.pos.z - 9) / sz) * sz; for (let i = 0; i < a.length; i += 3) { a[i] = b[i] + ox; a[i + 2] = b[i + 2] + oz; a[i + 1] = ctx.waterY(a[i], a[i + 2]); } p.needsUpdate = true; this.g.computeVertexNormals(); this.far.position.set(ox, -0.55, oz); this.back.position.set(v.rider.pos.x, 0, v.rider.pos.z); this.spray?.update(v, ctx); }
  dispose() { this.spray?.mesh.removeFromParent(); this.spray?.mesh.geometry.dispose(); this.m.removeFromParent(); this.far.removeFromParent(); this.back.removeFromParent(); this.g.dispose(); }
}
type Made = { g: THREE.Object3D; done: () => void }; type Body = { parts: any; rig: any; idle: (...a: any[]) => void; look: RiderLook };
type Item = Extract<Showing, { kind: 'ride' | 'boat' }>;
export type Showing = { kind: 'ride'; id: RideId; graphic: string } | { kind: 'boat'; id: BoatId; levels: Levels; /** paint, see BOATSKINS */ skin?: string } | { kind: 'trick'; id: string; /** shown instead of the player's own */ rope?: Loadout['rope']; spray?: Loadout['spray'] } | { kind: 'rider'; look: RiderLook; /** seconds of celebration when they appear */ cheer?: number } | null;
export class Stage {
  active = false; private readonly r: THREE.WebGPURenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 1, 0.05, 200); private holder = new THREE.Group(); private room = new THREE.Group(); private ready = false; private ticket = 0; private key = '';
  private spin = 0.6; private vel = 0; private pitch = 0.2; private dist = 4; private want = 4; private target = 0.3; private ty = 0.3; private drag = false; private dispose: (() => void) | null = null; private tone: THREE.ToneMapping = THREE.NoToneMapping;
  private demo: Game | null = null; private clip: DemoClip | null = null; private trick = ''; private step = 0; private demoOn = false; private readonly set: ModuleSet; private demoCam = new THREE.Vector3(); private side = 1; private hold = 0;
  /** Where the item sits on screen: 0 = middle, positive = right, in shares of the width. */
  offset = 0; private sd = new THREE.Vector3(); private sc = new THREE.Color(); error = ''; private lamps: (THREE.SpotLight | THREE.PointLight)[] = []; private lampAt = [new THREE.Vector3(5, 9, 6), new THREE.Vector3(-7, 6, -6), new THREE.Vector3(-4, 3, 7)]; private lampI = [1500, 1100, 170];
  constructor(r: THREE.WebGPURenderer, set: ModuleSet) { this.r = r; this.set = set; }
  private init() {
    if (this.ready) return; this.ready = true; const s = this.scene;
    s.background = new THREE.Color(0x15193d); const p = new THREE.PMREMGenerator(this.r as any); s.environment = p.fromScene(new RoomEnvironment()).texture; s.environmentIntensity = 0.4;
    const w = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 11, 64, 1, true).translate(0, 5.5, 0), new THREE.MeshStandardNodeMaterial({ map: wall(), color: 0x9aa0b4, side: THREE.BackSide, roughness: 0.95 })); (w.material as THREE.MeshStandardNodeMaterial).map!.repeat.set(4, 1);
    const f = new THREE.Mesh(new THREE.CircleGeometry(17, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ map: planks(), color: 0xb4a89c, roughness: 0.8 })); f.receiveShadow = true;
    const key = new THREE.SpotLight(0xfff0d8, 1500, 40, 0.42, 0.85, 2); key.position.set(5, 9, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.radius = 5;
    const rim = new THREE.SpotLight(0x8feaff, 1100, 40, 0.5, 0.8, 2); rim.position.set(-7, 6, -6); const pink = new THREE.PointLight(0xffd2c4, 170, 30, 2); pink.position.set(-4, 3, 7);
    this.room.add(w, f); key.shadow.camera.near = 1; s.add(this.room, key, key.target, rim, rim.target, pink, this.holder, new THREE.HemisphereLight(0xdff2ff, 0x5a4636, 0.35)); this.lamps = [key, rim, pink];
  }
  /** Room and lamps are made while the loading picture still stands. */
  /** The shop is drawn straight to the page, without the ride's smoothing over time, so its edges are smoothed here. Call with the shop's tone mapping set. */
  private smooth() { const t = (this.r as unknown as { _getFrameBufferTarget(): THREE.RenderTarget | null })._getFrameBufferTarget(); if (t && t.samples !== 4) { t.dispose(); t.samples = 4; } }
  async warm() { this.init(); const was = this.r.toneMapping; this.r.toneMapping = THREE.AgXToneMapping; this.smooth(); try { await this.r.compileAsync(this.scene, this.cam); } catch { /* then it is built when it shows */ } this.r.toneMapping = was; }
  open() { if (this.active) return; this.active = true; this.init(); this.tone = this.r.toneMapping; this.r.toneMapping = THREE.AgXToneMapping; this.smooth(); }
  close() { if (!this.active) return; this.active = false; this.r.toneMapping = this.tone; }
  /** Things on the back are looked at from behind. */
  turn(back: boolean) { if (back === this.behind) return; this.behind = back; this.face = back ? 0.45 : Math.PI + 0.32; }
  private behind = false; private face: number | null = null;
  drags(on: boolean, dx = 0, dy = 0) { this.drag = on; if (on) { this.face = null; this.vel = 0; this.spin -= dx * 0.008; this.pitch = Math.max(-0.05, Math.min(0.9, this.pitch + dy * 0.005)); } }
  async show(w: Showing) {
    const key = JSON.stringify(w); if (key === this.key) return; this.key = key; const t = ++this.ticket; if (w && w.kind !== 'trick' && this.has(w)) { await new Promise<void>((f) => requestAnimationFrame(() => setTimeout(f, 0))); /* the page itself is drawn first */ if (t !== this.ticket) return; if (this.has(w)) { this.put(w); return; } } if (w && !this.holder.children.length && !this.demoOn) this.waits(true); if (!w) { this.demoOn = false; this.clip = null; this.clear(); return; }
    // The page and its highlight come first. While someone runs down a list, only the place where they stop is built.
    await new Promise<void>((f) => requestAnimationFrame(() => setTimeout(f, 90))); if (t !== this.ticket) return; this.demoOn = false; this.clip = null; if (w.kind !== this.kind) { this.clear(); this.waits(true); } /* no boat beside the text about a hat */ this.kind = w.kind;
    try {
      if (w.kind === 'trick') { this.clear(); this.sprayed = w.spray ?? null; this.roped = !!w.rope; await this.showTrick(w.id, t, loadout.look, w.rope); return; } if (w.kind === 'rider') { await (this.queue = this.queue.then(() => this.rider(w, t)).catch((e) => { this.error = String(e); console.error('stage', e); })); return; }
      const o = await this.make(w); if (t === this.ticket) { await new Promise((f) => requestAnimationFrame(f)); await this.build(o.g); } if (t !== this.ticket) { o.done(); return; }
      this.stand(w, o, key);
    } catch (e) { this.waits(false); this.error = String(e); console.error('stage', e); }
  }
  private make(w: Item): Promise<Made> { return w.kind === 'ride' ? this.ride(w.id, w.graphic) : this.boat(w.id, w.levels, w.skin); }
  /** The shaders of a new thing, built at the side. The camera still stands where the last one was, so nothing may be left out. */
  private async build(g: THREE.Object3D) { const seen: THREE.Object3D[] = []; g.traverse((x) => { if (x.frustumCulled) { x.frustumCulled = false; seen.push(x); } }); await this.r.compileAsync(g, this.cam, this.scene).catch(() => {}); for (const x of seen) x.frustumCulled = true; }
  /** Puts a finished ride or boat on the stage. */
  private stand(w: Item, o: Made, key: string) {
      this.waits(false); this.clear(); this.on = { key, ...o }; this.dispose = o.done; this.kind = w.kind; this.shade(o.g); this.holder.add(o.g); if (w.kind === 'ride' && ['ski', 'board', 'skate', 'knee', 'foil', 'foot'].includes(rideDef(w.id).cls)) { o.g.rotation.set(rideDef(w.id).cls === 'foil' ? 0.55 : 1.12, 0, 0, 'YXZ'); } const b = new THREE.Box3(); o.g.updateMatrixWorld(true); o.g.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && m.visible && !(m.material as THREE.Material).transparent) b.expandByObject(m); }); const size = b.getSize(new THREE.Vector3()); o.g.position.y -= b.min.y; const R = w.kind === 'boat' ? boatDef(w.id).len : Math.max(size.x, size.y * 1.3, size.z);
      const k = Math.max(0.35, R / 5.4); this.light(k); if (w.kind === 'boat') { const c = b.getCenter(new THREE.Vector3()); o.g.position.x -= c.x; o.g.position.z -= c.z; }
      // far enough that the whole boat or ride stays between the two panels, also side-on
      const gap = [...document.querySelectorAll<HTMLElement>('.tm-screen .gap')].at(-1)?.getBoundingClientRect().width ?? 0, room = Math.max(0.2, Math.min(0.6, (gap || innerWidth * 0.38) / innerWidth)) * 0.95, whole = (Math.hypot(size.x * 0.6, size.z) * 0.85) / (room * 2 * Math.tan((this.cam.fov * Math.PI) / 360) * (innerWidth / innerHeight)) + size.x / 2;
      this.want = w.kind === 'boat' ? Math.max(R * 2.95 + 1, whole) : Math.max(R * 2.5 + 0.7, whole); this.ty = w.kind === 'boat' ? 1 : size.y * 0.5; this.pitch = 0.13; this.dist = this.want * 1.25; this.spin = 0.75;
  }
  // What a page shows first is made while the menu waits or the rider falls, so it stands there together with the page.
  private spare = new Map<string, Made>(); private on: (Made & { key: string }) | null = null; private wanted = new Set<string>(); private resting: Body | null = null;
  private has(w: Item | { kind: 'rider'; look: RiderLook }): boolean { return w.kind === 'rider' ? !this.dressing && !this.body && !!this.resting && JSON.stringify(this.resting.look) === JSON.stringify(w.look) : this.spare.has(JSON.stringify(w)); }
  private put(w: Item | { kind: 'rider'; look: RiderLook; cheer?: number }) {
    this.demoOn = false; this.clip = null; if (w.kind === 'rider') { this.clear(); this.kind = 'rider'; this.appear(this.resting!, w.cheer ?? 0, true); return; }
    const key = JSON.stringify(w), o = this.spare.get(key)!; this.spare.delete(key); o.g.position.set(0, 0, 0); o.g.rotation.set(0, 0, 0); this.stand(w, o, key);
  }
  /** Makes these ahead and keeps them. Asking again for what is already there costs nothing. */
  prepare(list: (Item | { kind: 'rider'; look: RiderLook })[]) {
    if (this.active || this.preparing) return; const items = list.filter((w) => w.kind !== 'rider') as Item[], who = list.find((w) => w.kind === 'rider') as { look: RiderLook } | undefined;
    if (items.length) { this.wanted = new Set(items.map((w) => JSON.stringify(w))); for (const [k, o] of this.spare) if (!this.wanted.has(k)) { this.spare.delete(k); o.done(); } }
    const due = items.filter((w) => !this.has(w)), rider = !!who && !this.body && !this.has({ kind: 'rider', look: who.look }); if (!due.length && !rider) return;
    this.init(); this.preparing = true; void (this.queue = this.queue.then(async () => {
      if (rider) { const old = this.resting, b = await this.dress(who!.look, old); this.resting = b; if (old) setTimeout(() => old.parts.dispose(), 400); await this.ahead(b.parts.group); }
      for (const w of due) { if (this.active) break; const key = JSON.stringify(w), o = await this.make(w); await this.ahead(o.g); if (this.wanted.has(key) && !this.spare.has(key)) this.spare.set(key, o); else o.done(); }
    }).catch((e) => { this.error = String(e); console.warn('stage', e); })).finally(() => { this.preparing = false; });
  }
  private preparing = false;
  /** Like build(), but the game goes on being drawn meanwhile with its own way of mixing light, so each mesh is handed over alone and the switch goes back before anything else is drawn. */
  private async ahead(g: THREE.Object3D) {
    const l: THREE.Mesh[] = []; g.updateMatrixWorld(true); g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) l.push(o as THREE.Mesh); }); const done = new Set<unknown>();
    for (const m of l) { const id = [m.material].flat().map((x) => x.uuid).join() + Object.keys(m.geometry.attributes).join() + m.receiveShadow; if (done.has(id)) continue; done.add(id); if (this.active) return; const cull = m.frustumCulled, tone = this.r.toneMapping; m.frustumCulled = false; this.r.toneMapping = THREE.AgXToneMapping; let p: Promise<unknown>; try { p = this.r.compileAsync(m, this.cam, this.scene); } finally { this.r.toneMapping = tone; m.frustumCulled = cull; } await p.catch(() => {}); await new Promise((f) => requestAnimationFrame(f)); }
  }
  /** Says in the empty place that something is on its way (see style.css). */
  private waits(on: boolean) { document.documentElement.toggleAttribute('data-stage-wait', on); }
  /** The old item leaves the picture now and the graphics card a moment later, so the next one can use what is already built. */
  private clear() { const d = this.dispose, on = this.on; this.waits(false); this.holder.clear(); if (on && this.wanted.has(on.key) && !this.spare.has(on.key)) this.spare.set(on.key, on); else if (d) setTimeout(d, 400); this.dispose = null; this.on = null; if (this.body) this.resting = this.body; this.body = null; }
  private body: Body | null = null; private act = 0; private clockT = 0;
  /** The player's rider standing on the dock, breathing and looking about. Changing one thing reuses the rest. */
  private async rider(w: { look: RiderLook; cheer?: number }, t: number) {
    if (t !== this.ticket) return; if (this.has({ kind: 'rider', look: w.look })) { this.put({ kind: 'rider', ...w }); return; } const here = this.body, old = here ?? this.resting, b = await this.dress(w.look, old); if (!here) await this.build(b.parts.group);
    if (old) setTimeout(() => old.parts.dispose(), 400); this.resting = b; if (t !== this.ticket) { if (this.body) this.show1(b); return; } this.appear(b, w.cheer ?? 0, !here);
  }
  private dressing = false;
  private async dress(look: RiderLook, old: Body | null): Promise<Body> { this.dressing = true; try { const [c, r, i] = await Promise.all(['create', 'rig', 'idle'].map((n) => BODY[`../render/rider/${n}.ts`]())), parts = await c.buildRider(look, { reuse: old?.parts ?? null }); return { parts, rig: new r.Rig(parts), idle: i.idlePose, look }; } finally { this.dressing = false; } }
  /** The old body gives its skin and cloth to the new one, so once that exists it has to stand in its place. */
  private show1(b: Body) { this.holder.clear(); this.body = b; this.holder.add(b.parts.group); }
  private appear(b: Body, cheer: number, first: boolean) {
    this.waits(false); if (!this.body) this.clear(); this.show1(b); if (first) this.shade(b.parts.group); this.act = cheer; this.light(0.36, -1);
    this.want = 4.7; this.ty = 0.93; if (first) { this.dist = 5.6; this.target = 0.93; this.spin = this.behind ? 0.45 : Math.PI + 0.32; this.face = null; this.pitch = 0.05; this.vel = 0; }
  }
  /** Shadows of a new item come in one material per frame, so its first pictures do not hold up the page. */
  private kind = ''; private casters: THREE.Object3D[][] = [];
  private shade(g: THREE.Object3D) { for (const l of this.casters) for (const o of l) o.castShadow = true; const by = new Map<unknown, THREE.Object3D[]>(); g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return; m.castShadow = false; const l = by.get(m.material); if (l) l.push(m); else by.set(m.material, [m]); }); this.casters = [...by.values()]; }
  /** Scales room and lamps to the item, so a ski and a speedboat are lit the same way. */
  private light(k: number, side = 1) { this.room.scale.setScalar(k); this.lamps.forEach((l, i) => { l.position.copy(this.lampAt[i]).multiplyScalar(k); l.position.z *= side; l.position.x *= side; l.intensity = this.lampI[i] * k * k; }); }
  private async ride(id: RideId, graphic: string) { const m = await mod(RIDE_FILES); if (m?.loadRide) try { const list = m.BOARD_GRAPHICS as { id: string }[] | undefined, n = Math.max(0, Number(graphic) || 0), g: THREE.Group = await m.loadRide(id, n && list ? { graphic: list[n % list.length].id } : {}); return { g, done: () => g.userData.dispose?.() }; } catch (e) { console.warn('ride model missing', id, String(e).slice(0, 120)); } return { g: greyRide(id), done() {} }; }
  private async boat(id: BoatId, levels: Levels, skin?: string) { const m = await mod(BOAT_FILES); if (m?.makeBoat) try { const b = await m.makeBoat({ id, levels, skin }); return { g: b.group as THREE.Group, done: () => b.dispose() }; } catch (e) { console.warn('boat model missing', id, String(e).slice(0, 120)); } return { g: greyBoat(id), done() {} }; }
  private demoKey = ''; private queue: Promise<void> = Promise.resolve();
  /** The little world for demos: made once, its rider and boat swapped when the player's choice changes. */
  private async demoGame(seed: number, look: RiderLook | null, rope = loadout.rope): Promise<Game> {
    const key = JSON.stringify([look, rope, loadout.graphic, loadout.boat, loadout.levels, loadout.ride]), keep = { look: loadout.look, ride: loadout.ride, rope: loadout.rope }; let g = this.demo;
    if (g && key === this.demoKey) return g; loadout.look = look; loadout.rope = rope;
    try {
      if (!g) { g = this.demo = new Game(this.r, [{ name: 'water', make: () => new StudioWater() }, ...this.set.filter((x) => x.name === 'boat' || x.name === 'rider')]); await g.load(demoOptions(seed, loadout.ride)); g.freeCam = true; const s = g.ctx.scene; s.background = new THREE.Color(0x2aa7b0); s.environment = this.scene.environment; s.environmentIntensity = 0.55; s.fog = new THREE.Fog(0x15193d, 16, 70); const sun = new THREE.DirectionalLight(0xfff0d0, 3.4); sun.position.set(20, 30, 10); s.add(sun, new THREE.HemisphereLight(0xe2f6ff, 0x2a6f86, 1.4)); }
      else for (const x of g.set) if (x.name !== 'water') { const n = g.modules.findIndex((m) => m.name === x.name), m = x.make(); await m.init(g.ctx); g.modules[n].m.dispose(); g.modules[n] = { name: x.name, m }; }
      this.demoKey = key;
    } finally { Object.assign(loadout, keep); } return g;
  }
  private sprayed: Loadout['spray'] | null = null; /** a rope is looked at: closer, and along it */ private roped = false;
  private showTrick(id: string, t: number, look: RiderLook | null = loadout.look, rope = loadout.rope): Promise<void> {
    return (this.queue = this.queue.then(async () => { if (t !== this.ticket) return; const c = findDemo(id, demoOptions(1, loadout.ride)); if (!c) return; await this.demoGame(c.seed, look, rope); if (t !== this.ticket) return; this.trick = id; this.clip = c; this.rewind(); this.demoOn = true; }).catch((e) => { this.error = String(e); console.error('stage', e); }));
  }
  /** Plays silently up to the start of the clip, then lets it run in view. */
  private rewind() { const g = this.demo!, c = this.clip!; g.restart(demoOptions(c.seed, loadout.ride)); const b = new DemoBot(this.trick); g.bot = b as any; for (let n = 0; n < c.from; n++) { g.sim.step(b.step(g.sim)); g.sim.events.length = 0; g.sim.fresh.length = 0; } g.frame(1 / 60); g.frame(1 / 60); this.step = c.from + 4; this.side = g.sim.u > 0 ? -1 : 1; this.demoCam.set(0, 0, 0); this.hold = 0; }
  render(dt: number) {
    const l = this.casters.pop(); if (l) for (const o of l) o.castShadow = true;
    const w = innerWidth, h = innerHeight; dt = Math.min(dt, 0.05);
    const view = (c: THREE.PerspectiveCamera) => { c.aspect = w / h; if (this.offset) c.setViewOffset(w, h, -this.offset * w, 0, w, h); else c.clearViewOffset(); c.updateProjectionMatrix(); };
    if (this.demoOn && this.demo && this.clip) {
      const g = this.demo, air = g.sim.mode === 'air'; g.timeScale = air ? 0.62 : 1; const wet = (g.modules.find((m) => m.name === 'water')?.m as StudioWater | undefined)?.spray; if (wet) paintSpray(wet.tint.value as THREE.Color, this.sprayed ?? loadout.spray, performance.now() / 1000, 0); g.frame(dt); this.step += dt * g.timeScale * 120; if (this.step > this.clip.to) this.rewind();
      const c = g.ctx.camera, r = g.view.rider, back = this.roped ? 2.9 : 6.4, x = r.pos.x + this.side * 0.7, y = Math.max(r.waterY + 1.2, r.pos.y * (this.roped ? 0.95 : 0.7) + (this.roped ? 1.75 : 2.1)); if (this.demoCam.lengthSq() === 0) this.demoCam.set(x, y, 0);
      this.demoCam.set(damp(this.demoCam.x, x, 5, dt), damp(this.demoCam.y, y, 4, dt), r.pos.z + back); c.position.copy(this.demoCam); c.fov = 46; view(c); c.up.set(0, 1, 0); c.lookAt(r.pos.x, r.pos.y + (this.roped ? 1.15 : 0.75), r.pos.z - (this.roped ? 3 : 0)); c.updateMatrixWorld(); this.r.render(g.ctx.scene, c); return;
    }
    if (!this.drag && !this.body) { this.vel = damp(this.vel, loadout.calm ? 0 : 0.35, 2, dt); this.spin += this.vel * dt; } if (this.body && this.face !== null) { this.spin = damp(this.spin, this.face, 5, dt); if (Math.abs(this.spin - this.face) < 0.01) this.face = null; } if (this.body) { this.clockT += dt; this.act = Math.max(0, this.act - dt); this.body.idle(this.body.rig, this.body.parts, this.body.look, this.clockT, this.act); } this.dist = damp(this.dist, this.want, 6, dt); this.target = damp(this.target, this.ty, 8, dt);
    const c = this.cam, cp = Math.cos(this.pitch); c.position.set(Math.sin(this.spin) * cp * this.dist, this.target + Math.sin(this.pitch) * this.dist + 0.15, Math.cos(this.spin) * cp * this.dist); c.position.y = Math.max(0.12, c.position.y); c.lookAt(0, this.target, 0); view(c); const sd = this.sd.copy(G.sunDir.value), sc = this.sc.copy(G.sunColor.value); G.sunDir.value.set(-0.45, 0.6, -0.66); G.sunColor.value.setRGB(4.2, 3.8, 3.3); this.r.render(this.scene, c); G.sunDir.value.copy(sd); G.sunColor.value.copy(sc); // skin reads the shared sun, so lend it the lamp
  }
}
