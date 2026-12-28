// Looks at any model in the real engine. turntable.html?model=boats/skiff
//   views=az,el[,zoom[,x,y,z]];az,el...  one picture per view, laid out in a grid (default four)
//   model=a;b;c several models, one tile each, first view only     lv=0..5 upgrade level     color=ff5a1f  graphic=id
//   night=1  water=0|1  spin=1  raw=1 (plain kit file, no boat/ride wrapper)
// From the command line: node tools/look.ts out.png "model=boats/skiff" [more pairs]
import * as THREE from 'three/webgpu';
import { G } from '../src/render/shared.ts';
import { loadKit, materialSet, assemble } from '../src/render/hard.ts';

const P = new URLSearchParams(location.search), night = P.get('night') === '1';
const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: P.get('gl') === '1' }); await r.init(); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.autoClear = false; document.body.append(r.domElement);
const scene = new THREE.Scene();
{ // outdoor light: gradient sky, sun glow, a few soft clouds, water below
  const w = 512, h = 256, px = new Float32Array(w * h * 4), sun = new THREE.Vector3(0.45, 0.62, -0.64).normalize(), d = new THREE.Vector3(), k = night ? 0.03 : 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const el = (y / (h - 1) - 0.5) * Math.PI, a = (x / w - 0.5) * Math.PI * 2; d.set(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)); const up = d.y, i = (y * w + x) * 4;
    let R, V, B; if (up > 0) { const t = Math.pow(1 - up, 3); R = 0.22 + 0.75 * t; V = 0.42 + 0.62 * t; B = 0.85 + 0.35 * t; const c = Math.max(0, Math.sin(a * 5 + Math.sin(el * 9) * 1.3) * Math.sin(el * 14 + a * 2) - 0.25) * (1 - t) * 1.6; R += c; V += c; B += c; } else { const t = Math.exp(up * 5); R = 0.05 + 0.3 * t; V = 0.11 + 0.36 * t; B = 0.14 + 0.38 * t; }
    const s = Math.max(0, d.dot(sun)), gl = Math.pow(s, 60) * 3 + Math.pow(s, 900) * 60; px[i] = (R + gl) * k; px[i + 1] = (V + gl * 0.92) * k; px[i + 2] = (B + gl * 0.8) * k; px[i + 3] = 1;
  }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; scene.environment = t; scene.background = t; scene.backgroundBlurriness = 0.35; scene.environmentIntensity = 0.62;
  const l = new THREE.DirectionalLight(night ? 0x9db8ff : 0xfff0d8, night ? 0.25 : 3.4); l.position.copy(sun).multiplyScalar(20); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.normalBias = 0.02; const c = l.shadow.camera; c.left = c.bottom = -7; c.right = c.top = 7; c.far = 45; scene.add(l); G.night.value = night ? 1 : 0;
}
const color = P.has('color') ? new THREE.Color('#' + P.get('color')) : undefined, items: { o: THREE.Object3D; wl: boolean }[] = [];
for (const m of (P.get('model') ?? 'boats/skiff').split(';')) {
  const [kind, id] = m.split('/'); let bt: any; if (kind === 'boats' && P.get('raw') !== '1') { const l = Number(P.get('lv') ?? 0); bt = await (await import('../src/render/boat.ts')).makeBoat({ skin: id.split(':')[1] ?? P.get('skin') ?? undefined, id: id.split(':')[0] as any, levels: { engine: l, ballast: l, tower: l, hull: l }, color }); bt.animate(0.016, 12); }
  const o: THREE.Object3D = bt ? bt.group : kind === 'rides' && P.get('raw') !== '1' ? await (await import('../src/render/rides.ts')).loadRide(id.split(':')[0] as any, { graphic: id.split(':')[1] ?? P.get('graphic') ?? undefined, color }) : assemble(await loadKit(m), materialSet({ tint: color, waterline: kind === 'boats' })).group; scene.add(o); items.push({ o, wl: kind === 'boats' });
}
const wet = P.has('water') ? P.get('water') === '1' : items[0].wl, floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: wet ? 0x0c2f38 : 0x2c3036, roughness: wet ? 0.12 : 0.85, metalness: 0 })); floor.receiveShadow = true; scene.add(floor);
const views = (P.get('views') ?? '35,16;215,20;90,6;200,60').split(';').map((v) => v.split(',').map(Number)), many = items.length > 1, n = many ? items.length : views.length, cols = Number(P.get('cols') ?? Math.ceil(Math.sqrt(n * (many ? 1.2 : 1)))), rows = Math.ceil(n / cols);
const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200), box = new THREE.Box3(), ctr = new THREE.Vector3(), size = new THREE.Vector3(); let t0 = performance.now(), ang = 0;
function draw() {
  const tw = innerWidth / cols, th = innerHeight / rows, t = performance.now(), dt = Math.min(0.1, (t - t0) / 1000); t0 = t; if (P.get('spin') === '1') ang += dt * 30;
  r.setScissorTest(true);
  for (let i = 0; i < n; i++) {
    const it = many ? items[i] : items[0], v = views[many ? 0 : i]; for (const x of items) x.o.visible = x === it;
    box.makeEmpty(); it.o.updateMatrixWorld(true); it.o.traverse((c) => { if ((c as THREE.Mesh).isMesh && c.visible && !c.userData.fx) box.expandByObject(c); }); box.getCenter(ctr); box.getSize(size);
    const az = (v[0] + ang) * Math.PI / 180, el = v[1] * Math.PI / 180; cam.aspect = tw / th; cam.updateProjectionMatrix(); floor.visible = el >= -0.02; floor.position.y = wet ? 0 : box.min.y - 0.002;
    const lx = Math.abs(Math.cos(az)) * size.x + Math.abs(Math.sin(az)) * size.z, d = Math.max(lx / cam.aspect, size.y * Math.cos(el) + (size.x + size.z) * 0.5 * Math.abs(Math.sin(el)), size.y) / 2 / Math.tan(14 * Math.PI / 180) + Math.min(size.x, size.z) * 0.5; if (v.length > 3) ctr.set(v[3], v[4], v[5]);
    cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(d * 1.06 / (v[2] || 1)).add(ctr); cam.lookAt(ctr); // az 0 = looking at the bow
    const x = (i % cols) * tw, y = Math.floor(i / cols) * th; r.setViewport(x, y, tw, th); r.setScissor(x, y, tw, th); r.clear(); (r as any)._nodes.nodeFrame.frameId++; /* fresh shadow per tile */ r.render(scene, cam);
  }
}
r.setAnimationLoop(draw);
let tris = 0, draws = 0; items[0].o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && m.visible) { draws++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } });
(window as any).__tt = { ready: true, stats: { tris, draws }, items, THREE, scene, r };
