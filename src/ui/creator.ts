// The character creator: live 3D rider, tabs of presets, sliders and swatches, undo, save slots. Works with the keyboard alone.
//   openCreator(host, look, (look | null) => ..., { owned, slots, saveSlots, riders, buy })
// The ui part styles tm-panel, tm-btn, tm-tabs, tm-slider, tm-swatch and tm-grid; the CSS here is structure only.
import * as THREE from 'three/webgpu';
import { BEARDS, BODY_BASE, BODY_SHAPE, BROWS, CELEBRATIONS, EYE_COLORS, FACE, FACE_GROUPS, HAIR, HAIR_COLORS, PAINTS, PAINT_COLORS, PRESETS, SCARS, SKIN_FANTASY, SKIN_NATURAL, TATTOOS, TATTOO_SPOTS, VOICES, WIPEOUTS, cleanLook, randomLook, type Named, type RiderLook, type SliderDef, type SlotId } from '../data/look.ts';
import { OUTFITS, SECRET_RIDERS, outfit, randomOutfit, visibleOutfit, wear } from '../data/outfits.ts';
import type { RiderParts } from '../render/rider/create.ts';
import type { Rig } from '../render/rider/rig.ts';

export interface CreatorOptions { owned?: (id: string) => boolean; slots?: unknown[]; saveSlots?: (s: unknown[]) => void; /** secret riders found so far */ riders?: string[]; /** leads to the shop */ buy?: (id: string) => void }
const CSS = `.tmc{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(360px,480px);grid-template-rows:minmax(0,1fr);overflow:hidden}.tmc-view{position:relative;min-width:0}.tmc-view canvas{position:absolute;inset:0;width:100%;height:100%;outline-offset:-4px;touch-action:none;cursor:grab}
.tmc-side{display:flex;flex-direction:column;min-height:0;gap:8px;padding:12px}.tmc-body{flex:1;overflow-y:auto;min-height:0;padding:4px 6px}.tmc .tm-tabs{display:flex;flex-wrap:wrap;gap:4px}.tmc .tm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:6px;margin:4px 0 14px}.tmc .tm-grid.sw{grid-template-columns:repeat(auto-fill,minmax(34px,1fr))}
.tmc .tm-swatch{height:34px;min-width:34px;border-radius:6px;cursor:pointer;border:2px solid rgba(0,0,0,.35);padding:0}.tmc .tm-swatch[aria-pressed=true]{outline:3px solid currentColor;outline-offset:2px}.tmc input[type=color]{width:100%;height:34px;padding:0;border:0;background:none;cursor:pointer}.tmc .tm-slider{display:grid;grid-template-columns:7.5em 1fr;align-items:center;column-gap:10px;margin:5px 0}.tmc .tm-slider small{grid-column:2;display:flex;justify-content:space-between;opacity:.7}.tmc .tm-slider input{width:100%}
.tmc-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.tmc-tools{position:absolute;left:12px;bottom:12px;right:12px;display:flex;gap:6px;flex-wrap:wrap;pointer-events:none}.tmc-tools>*{pointer-events:auto}.tmc-busy{position:absolute;top:12px;left:12px;padding:6px 10px;opacity:0;transition:opacity .2s}.tmc-busy.on{opacity:1}.tmc h4{margin:12px 0 4px}.tmc .tm-btn small{display:block;opacity:.75}.tmc-slots{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.tmc-slots>div{display:flex;flex-direction:column;gap:4px}.tmc-slots img{width:100%;aspect-ratio:3/4;object-fit:cover;display:block}`;
const SLOT_NAMES: [SlotId, string][] = [['full', 'Full costumes'], ['suit', 'Wetsuits'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['vest', 'Vests over'], ['head', 'Headgear'], ['eyes', 'Eyewear'], ['neck', 'Neck'], ['gloves', 'Gloves'], ['feet', 'Footwear']];
const TABS = ['Presets', 'Body', 'Face', 'Skin', 'Hair', 'Paint', 'Outfit', 'Attitude'] as const; type Tab = (typeof TABS)[number];
/** aim height (share of body height) and distance per tab */
const VIEW: Record<Tab, [number, number]> = { Presets: [0.54, 4.6], Body: [0.52, 4.7], Face: [0.925, 1.35], Skin: [0.915, 1.6], Hair: [0.92, 1.8], Paint: [0.8, 2.6], Outfit: [0.53, 4.5], Attitude: [0.56, 4.8] };
const el = <K extends keyof HTMLElementTagNameMap>(t: K, a: Record<string, any> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (k.startsWith('on')) (e as any)[k] = v; else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : String(v)); e.append(...kids); return e; };

export async function openCreator(host: HTMLElement, start: RiderLook | null, onDone: (l: RiderLook | null) => void, opt: CreatorOptions = {}): Promise<{ close(): void; set(l: RiderLook): void; look(): RiderLook }> {
  let look = cleanLook(start ?? PRESETS[0]), tab: Tab = 'Presets', closed = false;
  const first = cleanLook(look), undo: string[] = [], redo: string[] = [], owned = opt.owned ?? (() => true), slots: any[] = Array.from({ length: 6 }, (_, i) => opt.slots?.[i] ?? null);
  const canvas = el('canvas', { tabindex: 0, 'aria-label': 'Your rider. Arrow keys turn, plus and minus zoom.' }), busy = el('div', { class: 'tmc-busy tm-panel', role: 'status' }, 'Fitting...'), tabs = el('div', { class: 'tm-tabs', role: 'tablist' }), body = el('div', { class: 'tmc-body', role: 'tabpanel' }), tools = el('div', { class: 'tmc-tools' }), foot = el('div', { class: 'tmc-row' });
  const root = el('div', { class: 'tmc' }, el('style', {}, CSS), el('div', { class: 'tmc-view' }, canvas, busy, tools), el('div', { class: 'tmc-side tm-panel' }, tabs, body, foot)); host.append(root); if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; if (!host.clientHeight) host.style.minHeight = '640px';

  // ---------- live view
  const [{ buildRider }, { Rig: RigC }, { idlePose }, { G }, { RoomEnvironment }] = await Promise.all([import('../render/rider/create.ts'), import('../render/rider/rig.ts'), import('../render/rider/idle.ts'), import('../render/shared.ts'), import('three/examples/jsm/environments/RoomEnvironment.js')]);
  const r = new THREE.WebGPURenderer({ canvas, antialias: true, alpha: true }); await r.init(); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 40), sun = new THREE.DirectionalLight(0xffe9cf, 4.2), rim = new THREE.DirectionalLight(0x9fdcff, 2.4), floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x2b3440, roughness: 0.6 }));
  sun.position.set(-2.2, 3.4, -3); sun.target.position.y = 0.9; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, far: 12 }); sun.shadow.normalBias = 0.01; sun.shadow.bias = -0.0005; rim.position.set(3, 2.4, 3); floor.receiveShadow = true; scene.add(sun, sun.target, rim, floor);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment()).texture; scene.environmentIntensity = 0.55;
  let parts: RiderParts | null = null, rig: Rig | null = null, dirty: 'shape' | 'all' | null = 'all', working = false, yaw = 0.45, vy = 0, pitch = 0.04, zoom = 1, aim = VIEW[tab][0], dist = VIEW[tab][1], act = 0; const dayDir = G.sunDir.value.clone(), dayCol = G.sunColor.value.clone();
  const rebuild = async () => {
    if (working || !dirty || closed) return; working = true; const mode = dirty, slow = setTimeout(() => busy.classList.add('on'), 140); dirty = null; if (mode === 'all') await new Promise((f) => setTimeout(f, 0));
    try { const n = await buildRider(look, { reuse: parts, keepAtlas: mode === 'shape' && !!parts }); if (closed) { n.dispose(); return; } parts?.dispose(); parts = n; rig = new RigC(n); scene.add(n.group); busy.classList.remove('on'); }
    catch (e) { console.error(e); busy.textContent = 'That did not load. Check the connection and try again.'; busy.classList.add('on'); }
    clearTimeout(slow); working = false; if (dirty) void rebuild();
  };
  let last = performance.now();
  const frame = () => {
    if (closed) return; const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000), w = canvas.clientWidth, h = canvas.clientHeight; last = now; if (!w || !h) return;
    const s = Math.min(devicePixelRatio, 2); if (canvas.width !== Math.floor(w * s) || canvas.height !== Math.floor(h * s)) { r.setPixelRatio(s); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    yaw += vy * dt; vy *= Math.exp(-dt * 5); act = Math.max(0, act - dt); const [ta, td] = VIEW[tab], k = Math.min(1, dt * 7); aim += (ta - aim) * k; dist += (td * zoom - dist) * k;
    if (parts && rig) { idlePose(rig, parts, look, now / 1000, act); const y = parts.shaped.height * aim, d = dist * Math.max(1, 0.75 / cam.aspect); cam.position.set(Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, -Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(0, y, 0); }
    dayDir.copy(G.sunDir.value); dayCol.copy(G.sunColor.value); G.sunDir.value.set(-2.2, 2.5, -3).normalize(); G.sunColor.value.setRGB(4.2, 3.8, 3.3); r.render(scene, cam); G.sunDir.value.copy(dayDir); G.sunColor.value.copy(dayCol); // the game's own sun comes back right away
  };
  r.setAnimationLoop(frame);

  // ---------- changes, undo
  const snap = () => { undo.push(JSON.stringify(look)); if (undo.length > 80) undo.shift(); redo.length = 0; sync(); };
  const change = (f: () => void, what: 'shape' | 'all' = 'all', record = true) => { if (record) snap(); f(); if (dirty !== 'all') dirty = what; void rebuild(); };
  const load = (l: RiderLook, record = true) => { if (record) snap(); look = cleanLook(l); dirty = 'all'; void rebuild(); draw(); };
  const step = (a: string[], b: string[]) => { const s = a.pop(); if (!s) return; b.push(JSON.stringify(look)); look = cleanLook(JSON.parse(s)); dirty = 'all'; void rebuild(); draw(); sync(); };
  const btn = (t: string, f: () => void, a: Record<string, any> = {}) => el('button', { class: 'tm-btn', type: 'button', onclick: f, ...a }, t);
  const bUndo = btn('Undo', () => step(undo, redo), { title: 'Ctrl or Cmd + Z' }), bRedo = btn('Redo', () => step(redo, undo)), sync = () => { bUndo.disabled = !undo.length; bRedo.disabled = !redo.length; };
  const dice = () => Math.random(); // the one place where a real dice roll is wanted
  tools.append(btn('Turn left', () => (vy = -3)), btn('Turn right', () => (vy = 3)), btn('Closer', () => (zoom = Math.max(0.55, zoom * 0.8))), btn('Further', () => (zoom = Math.min(1.7, zoom * 1.25))), btn('Randomise', () => load(randomLook(dice, (q) => randomOutfit(q, owned)))), bUndo, bRedo, btn('Reset', () => load(first)));
  foot.append(btn('Done', () => { close(); onDone(cleanLook(look)); }, { class: 'tm-btn primary' }), btn('Cancel', () => { close(); onDone(null); }));

  // ---------- controls
  const slider = (d: SliderDef, get: () => number, set: (v: number) => void, lo = -1, what: 'shape' | 'all' = 'shape') => { let open = false; const i = el('input', { type: 'range', min: lo, max: 1, step: 0.01, 'aria-label': d.name, title: 'Double-click for the middle' }); i.value = String(get()); i.oninput = () => { change(() => set(Number(i.value)), what, !open); open = true; }; i.onblur = i.onpointerup = () => { open = false; }; i.ondblclick = () => { i.value = String(lo < 0 ? 0 : 0.5); change(() => set(Number(i.value)), what); }; return el('label', { class: 'tm-slider' }, el('span', {}, d.name), i, el('small', {}, el('span', {}, d.lo), el('span', {}, d.hi))); };
  const pick = (list: Named[], cur: () => string, set: (id: string) => void) => { const g = el('div', { class: 'tm-grid', role: 'group' }), kids = list.map((x) => btn(x.name, () => { change(() => set(x.id)); mark(); }, { 'data-id': x.id })), mark = () => kids.forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.id === cur()))); g.append(...kids); mark(); return g; };
  const colors = (list: string[], cur: () => string, set: (c: string) => void, name: string) => {
    let open = false; const g = el('div', { class: 'tm-grid sw', role: 'group', 'aria-label': name }), any = el('input', { type: 'color', 'aria-label': `${name}: any colour`, title: 'Any colour' }), kids = list.map((c) => el('button', { class: 'tm-swatch', type: 'button', style: `background:${c}`, 'aria-label': `${name} ${c}`, 'data-c': c, onclick: () => { change(() => set(c)); mark(); } })), mark = () => { kids.forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.c!.toLowerCase() === cur().toLowerCase()))); any.value = cur(); };
    any.oninput = () => { change(() => set(any.value), 'all', !open); open = true; mark(); }; any.onchange = () => { open = false; }; g.append(...kids, any); mark(); return g;
  };
  const h = (t: string) => el('h4', {}, t), amount = (name: string, k: 'freckles' | 'wrinkles' | 'blush') => slider({ id: k, name, lo: 'None', hi: 'Lots' }, () => look[k], (v) => (look[k] = v), 0, 'all');
  const thumb = () => { frame(); const c = document.createElement('canvas'), k = Math.min(canvas.width / 120, canvas.height / 160); c.width = 120; c.height = 160; c.getContext('2d')!.drawImage(canvas, (canvas.width - 120 * k) / 2, (canvas.height - 160 * k) / 2, 120 * k, 160 * k, 0, 0, 120, 160); return c.toDataURL('image/webp', 0.7); };
  const outfitPage = () => {
    const seen = visibleOutfit(look), out: Node[] = [];
    for (const [slot, name] of SLOT_NAMES) {
      const g = el('div', { class: 'tm-grid', role: 'group', 'aria-label': name }), cur = look.outfit[slot], def = cur && outfit(cur.id);
      g.append(btn('Nothing', () => { change(() => delete look.outfit[slot]); draw(); }, { 'aria-pressed': String(!cur) }));
      for (const x of OUTFITS.filter((q) => q.slot === slot)) { const ok = x.price === 0 || owned(x.id), b = btn(x.name, () => { if (!ok) { opt.buy?.(x.id); return; } change(() => { look.outfit[slot] = wear(x.id); if (slot === 'suit' || slot === 'top' || slot === 'bottom') delete look.outfit.full; if (slot === 'top' || slot === 'bottom') delete look.outfit.suit; }); draw(); }, { 'aria-pressed': String(cur?.id === x.id), title: x.blurb }); if (!ok) b.append(el('small', {}, `In the shop, ${x.price}`)); g.append(b); }
      out.push(h(name), g); if (cur && !seen[slot]) out.push(el('p', {}, 'Hidden under what you are wearing now.'));
      def?.colors.forEach((c, i) => out.push(colors([...new Set([c, '#16191e', '#f4f1e8', '#e23b2e', '#ffb01f', '#25b7d3', '#3bbf57', '#7a35d6', '#ff4fa3'])], () => cur!.c[i] ?? c, (v) => (cur!.c[i] = v), `${def.name} colour ${i + 1}`)));
    } return out;
  };
  const tattooRows = () => look.tattoos.flatMap((t, i) => {
    const sel = (list: Named[], k: 'design' | 'spot') => { const s = el('select', { 'aria-label': k === 'design' ? 'Design' : 'Place' }, ...list.map((x) => el('option', { value: x.id }, x.name))); s.value = t[k]; s.onchange = () => change(() => (t[k] = s.value)); return s; };
    return [el('div', { class: 'tmc-row' }, sel(TATTOOS, 'design'), sel(TATTOO_SPOTS, 'spot'), btn('Remove', () => { change(() => look.tattoos.splice(i, 1)); draw(); })), slider({ id: 's', name: 'Size', lo: 'Small', hi: 'Big' }, () => (t.size - 0.5) / 1.1, (v) => (t.size = 0.5 + v * 1.1), 0, 'all')];
  });
  const saveGrid = () => { const g = el('div', { class: 'tmc-slots' }); slots.forEach((s, i) => { const L = s?.look; g.append(el('div', {}, ...(s?.img ? [el('img', { src: s.img, alt: '' })] : []), btn(L ? `Load ${L.name}` : `Slot ${i + 1} is empty`, () => { if (L) load(L); }, { disabled: !L }), btn('Save here', () => { slots[i] = { look: cleanLook(look), img: thumb() }; opt.saveSlots?.(slots); draw(); }, { 'aria-label': `Save to slot ${i + 1}` }))); }); return g; };
  const PAGE: Record<Tab, () => (Node | string)[]> = {
    Presets: () => { const g = el('div', { class: 'tm-grid' }, ...PRESETS.map((p) => btn(p.name, () => load(p)))), i = el('input', { type: 'text', maxlength: 24, 'aria-label': 'Rider name' }); i.value = look.name; i.onchange = () => { snap(); look.name = i.value || 'Rider'; }; const found = SECRET_RIDERS.filter((x) => opt.riders?.includes(x.id)); return [h('Starting riders'), g, h('Name'), i, h('Your save slots'), saveGrid(), ...(found.length ? [h('Found riders'), ...found.map((x) => el('p', {}, `${x.name}: ${x.blurb}`))] : [])]; },
    Body: () => [...BODY_BASE.map((d) => slider(d, () => (look.body as any)[d.id], (v) => ((look.body as any)[d.id] = v), 0, d.id === 'age' || d.id === 'gender' ? 'all' : 'shape')), h('Build'), ...BODY_SHAPE.map((d) => slider(d, () => look.shape[d.id] ?? 0, (v) => (look.shape[d.id] = v)))],
    Face: () => [h('Base faces to blend'), ...[0, 1, 2].map((i) => slider({ id: `b${i}`, name: `Face ${'ABC'[i]}`, lo: 'None', hi: 'Strong' }, () => look.base[i] / Math.max(...look.base, 1), (v) => { look.base[i] = v; if (look.base[0] + look.base[1] + look.base[2] < 0.05) look.base[i] = 0.05; }, 0)), ...FACE_GROUPS.flatMap((g) => [h(g), ...FACE[g].map((d) => slider(d, () => look.face[d.id] ?? 0, (v) => (look.face[d.id] = v)))])],
    Skin: () => [h('Skin tone'), colors(SKIN_NATURAL, () => look.skin, (c) => (look.skin = c), 'Skin'), h('From another planet'), colors(SKIN_FANTASY, () => look.skin, (c) => (look.skin = c), 'Fantasy skin'), h('Eyes'), colors(EYE_COLORS, () => look.eyes, (c) => (look.eyes = c), 'Eyes'), amount('Freckles', 'freckles'), amount('Wrinkles', 'wrinkles'), amount('Sun flush', 'blush'), h('Scar'), pick(SCARS, () => look.scar, (id) => (look.scar = id))],
    Hair: () => [h('Style'), pick(HAIR, () => look.hair.id, (id) => (look.hair.id = id)), h('Colour'), colors(HAIR_COLORS, () => look.hair.color, (c) => { if (look.hair.tip === look.hair.color) look.hair.tip = c; look.hair.color = c; }, 'Hair'), h('Tips'), colors(HAIR_COLORS, () => look.hair.tip, (c) => (look.hair.tip = c), 'Hair tips'), h('Beard'), pick(BEARDS, () => look.beard.id, (id) => (look.beard.id = id)), colors(HAIR_COLORS.slice(0, 12), () => look.beard.color, (c) => (look.beard.color = c), 'Beard'), h('Eyebrows'), pick(BROWS, () => look.brows.id, (id) => (look.brows.id = id)), colors(HAIR_COLORS.slice(0, 12), () => look.brows.color, (c) => (look.brows.color = c), 'Eyebrows')],
    Paint: () => [h('Face paint'), pick(PAINTS, () => look.paint.id, (id) => (look.paint.id = id)), colors(PAINT_COLORS, () => look.paint.color, (c) => (look.paint.color = c), 'Paint'), colors(PAINT_COLORS, () => look.paint.color2, (c) => (look.paint.color2 = c), 'Second paint'), h(`Tattoos (${look.tattoos.length} of 6)`), ...tattooRows(), ...(look.tattoos.length < 6 ? [btn('Add a tattoo', () => { const used = look.tattoos.map((t) => t.spot), spot = TATTOO_SPOTS.find((x) => !used.includes(x.id)) ?? TATTOO_SPOTS[0]; change(() => look.tattoos.push({ design: TATTOOS[look.tattoos.length % TATTOOS.length].id, spot: spot.id, color: '#1b2430', size: 1 })); draw(); })] : [])],
    Outfit: outfitPage,
    Attitude: () => [h('Stance'), pick([{ id: 'r', name: 'Regular (left foot first)' }, { id: 'g', name: 'Goofy (right foot first)' }], () => (look.goofy ? 'g' : 'r'), (id) => (look.goofy = id === 'g')), h('Celebration'), pick(CELEBRATIONS, () => look.celebration, (id) => { look.celebration = id; act = 2.6; }), h('Wipeout'), pick(WIPEOUTS, () => look.wipeout, (id) => (look.wipeout = id)), h('Voice'), pick(VOICES, () => look.voice, (id) => { look.voice = id; dispatchEvent(new CustomEvent('tm-voice', { detail: id })); })],
  };
  const tabBtns = TABS.map((t) => el('button', { class: 'tm-btn', type: 'button', role: 'tab', id: `tmc-${t}`, onclick: () => go(t) }, t)); tabs.append(...tabBtns);
  const go = (t: Tab, focus = false) => { tab = t; zoom = 1; draw(); body.scrollTop = 0; if (focus) tabBtns[TABS.indexOf(t)].focus(); };
  const ctl = 'button,input,select';
  function draw() {
    const top = body.scrollTop, on = document.activeElement as HTMLElement | null, key = on && body.contains(on) ? [...body.querySelectorAll(ctl)].indexOf(on) : -1;
    tabBtns.forEach((b, i) => { b.setAttribute('aria-selected', String(TABS[i] === tab)); b.tabIndex = TABS[i] === tab ? 0 : -1; }); body.setAttribute('aria-labelledby', `tmc-${tab}`); body.replaceChildren(...PAGE[tab]()); body.scrollTop = top; if (key >= 0) (body.querySelectorAll(ctl)[key] as HTMLElement | undefined)?.focus({ preventScroll: true }); sync();
  }
  tabs.onkeydown = (e) => { const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); go(TABS[(TABS.indexOf(tab) + d + TABS.length) % TABS.length], true); } };
  canvas.onkeydown = (e) => { const k = e.key; if (k === 'ArrowLeft') vy = -2.5; else if (k === 'ArrowRight') vy = 2.5; else if (k === 'ArrowUp') pitch = Math.min(0.6, pitch + 0.08); else if (k === 'ArrowDown') pitch = Math.max(-0.25, pitch - 0.08); else if (k === '+' || k === '=') zoom = Math.max(0.55, zoom * 0.88); else if (k === '-') zoom = Math.min(1.7, zoom * 1.14); else return; e.preventDefault(); e.stopPropagation(); };
  let px = 0, py = 0, down = false; canvas.onpointerdown = (e) => { down = true; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId); }; canvas.onpointerup = () => (down = false);
  canvas.onpointermove = (e) => { if (!down) return; yaw -= (e.clientX - px) * 0.009; vy = -(e.clientX - px) * 0.25; pitch = Math.max(-0.25, Math.min(0.6, pitch + (e.clientY - py) * 0.005)); px = e.clientX; py = e.clientY; }; canvas.onwheel = (e) => { e.preventDefault(); zoom = Math.max(0.55, Math.min(1.7, zoom * Math.exp(e.deltaY * 0.001))); };
  const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) step(redo, undo); else step(undo, redo); } if (e.key === 'Escape' && root.contains(document.activeElement)) { e.preventDefault(); e.stopPropagation(); close(); onDone(null); } }; addEventListener('keydown', keys, true);
  function close() { if (closed) return; closed = true; removeEventListener('keydown', keys, true); r.setAnimationLoop(null); parts?.dispose(); parts?.atlas.dispose(); r.dispose(); root.remove(); }
  draw(); void rebuild(); tabBtns[0].focus(); return { close, set: (l) => load(l), look: () => cleanLook(look) };
}
