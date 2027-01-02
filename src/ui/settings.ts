// Settings, built from src/data/settings.ts. Everything applies at once and saves itself.
import { h, type Kid } from './dom.ts';
import { btn, exact, foot } from './controls.ts';
import { Hud, HUD_PARTS } from './hud.ts';
import { ask, music } from './screens.ts';
import type { App } from '../game/app.ts';
import { padMap } from './pad.ts';
import type { Screen } from './nav.ts';
import { SECTIONS, SETTINGS, MODE_SAYS, PRESET_SAYS, presetValues, setting, type SectionId, type Setting } from '../data/settings.ts';
import { LADDER } from '../data/ladder.ts';
import type { BenchResult } from '../game/benchmark.ts';
import { audio, type Bus } from '../audio/audio.ts';
import { DEFAULT_KEYS, keyLabel } from '../game/input.ts';
import { exportCode, importCode } from '../game/save.ts';
import type { Action } from '../data/tricks.ts';

const KEYS: [string, [Action, string, string][]][] = [
  ['Riding', [['left', 'Left', 'Cut left on the water, spin left in the air.'], ['right', 'Right', 'Cut right on the water, spin right in the air.'], ['fwd', 'Forward', 'Lean in on the water, front flip in the air.'], ['back', 'Back', 'Brake on the water, back flip in the air.'], ['jump', 'Jump', 'Hold to load up, let go to pop.']]],
  ['Tricks', [['gUp', 'Nose', 'Nose press on the water, nosegrab in the air.'], ['gDown', 'Tail', 'Tail press on the water, tailgrab in the air.'], ['gLeft', 'Left hand', 'Left butter on the water, melon in the air.'], ['gRight', 'Right hand', 'Right butter on the water, indy in the air.'], ['alt', 'Switch and pass', 'Switch stance on the water, handle pass during a spin.'], ['sig', 'Signature', 'Signature trick in the air when Flow is full.']]],
  ['Other', [['restart', 'Restart', 'Starts the run again at once.'], ['pause', 'Pause', 'Stops the game. Esc always works in menus.'], ['music', 'Music', 'Stops the run and opens your songs, queue and playlists.'], ['nextSong', 'Next song', 'Skips to the next song, also while riding.'], ['pauseSong', 'Pause music', 'Stops or starts the music, also while riding.'], ['mute', 'Mute', 'Silences everything, and brings it back. Your volumes stay as they are.'], ['camera', 'Camera', 'Closer, normal or further away.']]],
];
const ABOUT: Record<SectionId, string> = { graphics: 'How the game looks and how hard your computer works.', camera: 'Where the camera rides and how wild it gets.', gameplay: 'Help while you ride, and how runs start and stop.', controls: 'Change any key. Clashes are pointed out.', audio: 'Set every kind of sound to exactly the volume you want.', hud: 'What you see on screen while riding.', access: 'Make the game easier to read, see or keep up with.', data: 'Back up, move or erase your progress.' };
/** One picture per kind of sound. */
const S = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="tm-ico"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const BUS: Record<string, string> = {
  'v.master': S('M3 9.500v5h4l5 4.500V5L7 9.500zM16 8.500a5 5 0 0 1 0 7M19 5.500a9 9 0 0 1 0 13'), 'v.music': S('M9 18V5l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'),
  'v.engine': S('M2 13h20l-3 6H6zM7 13V8h6l3 5M9 8V5'), 'v.effects': S('M2 18c3-3 5-3 7 0s5 3 7 0 4-2 6-1M12 3c3 4 4 5.500 4 7.500a4 4 0 0 1-8 0C8 8.500 9 7 12 3z'),
  'v.reward': S('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 8.500h8M12 8.500V16'), 'v.ambience': S('M3 9h11a3 3 0 1 0-3-3M3 13h16a3 3 0 1 1-3 3M3 17h7'),
  'v.driver': S('M4 10h16M6 10c0-4 2-6 6-6s6 2 6 6M7 10v3a5 5 0 0 0 10 0v-3M9 21h6'), 'v.rider': S('M4 5h16v11h-9l-5 4v-4H4zM8 9.500h8M8 12.500h5'), 'v.menu': S('M5 3l14 9-6 1.500L10 20z'),
};
const BOARD: [string, number][][] = [
  ['Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].map((k) => [k, 1]), [['Tab', 1.4], ...['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'].map((k): [string, number] => ['Key' + k, 1])],
  [['', 1.7], ...['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'].map((k): [string, number] => ['Key' + k, 1])], [['ShiftLeft', 2], ...['Z', 'X', 'C', 'V', 'B', 'N', 'M'].map((k): [string, number] => ['Key' + k, 1]), ['ArrowUp', 1]], [['', 2.6], ['Space', 4.4], ['ArrowLeft', 1], ['ArrowDown', 1], ['ArrowRight', 1]],
];
/** Names that fit on a key cap. */
const SHORT: Record<string, string> = { fwd: 'Fwd', restart: 'Again', alt: 'Swap', music: 'Music', nextSong: 'Next', pauseSong: 'Hush', mute: 'Mute', camera: 'View', pause: 'Stop', gLeft: 'Left', gRight: 'Right', sig: 'Special' };
/** What the window on the right shows: the running game, the whole screen in small, the keyboard, or nothing. */
type Peek = 'live' | 'mini' | 'keys' | 'none';
const PEEK: Record<SectionId, Peek> = { graphics: 'live', camera: 'live', gameplay: 'live', controls: 'keys', audio: 'live', hud: 'mini', access: 'mini', data: 'none' }, PEEK_AT: Record<string, Peek> = { hints: 'mini', units: 'mini', fps: 'mini', markers: 'live', calm: 'live', still: 'live', noFlash: 'live', speed: 'live', toggleGrabs: 'keys', subtitles: 'mini' };
let sec: SectionId = 'graphics', find = ''; const undo: { id: string; name: string; was: boolean | number | string; keys?: string; at: number }[] = [];
interface Row { id: string; name: string; el: HTMLElement; draw(): void; type?(first?: string): void }

export function settings(a: App): Screen {
  const el = h('div', { class: 'page sets scrim' }), list = h('div', { class: 'scroll', style: 'flex:1' }), head = h('div', { class: 'top' }), secs = h('div', { class: 'secs tm-panel' }), nav = h('div', { class: 'names' }), win = h('div', { class: 'window' }), card = h('div', { class: 'tm-panel ink card', role: 'status' });
  const search = h('input', { type: 'text', class: 'find', placeholder: 'Find a setting', 'aria-label': 'Find a setting', maxlength: 30, spellcheck: 'false' }) as HTMLInputElement, back1 = btn('', () => takeBack(), 'undo'), nameOf = (id: SectionId) => SECTIONS.find((x) => x.id === id)!.name; search.value = find;
  let waiting: () => void = () => {}, benchText: () => string = () => ''; let rows: Row[] = [], kind: Peek | '' = '', hud: Hud | null = null, tryT = 0;

  // ---------- changing things
  const valueOf = (id: string) => (id.startsWith('key.') ? a.binds[id.slice(4) as Action] : a.v[id]);
  const remember = (id: string, name: string) => { const l = undo.at(-1), t = performance.now(); if (l && l.id === id && t - l.at < 900) { l.at = t; return; } undo.push({ id, name, was: wide(id) ? pictures() : valueOf(id), at: t }); if (undo.length > 60) undo.shift(); };
  const wide = (id: string) => id === 'preset' || id === 'play' || id.startsWith('g.'), pictures = () => JSON.stringify(Object.fromEntries(SETTINGS.filter((s) => s.section === 'graphics').map((s) => [s.id, a.v[s.id]]))); // one of these changes others with it, so all are remembered
  let clicked = 0, asked: (typeof undo)[number] | undefined;
  const put = (s: { id: string; name: string }, v: boolean | number | string) => { if (a.v[s.id] === v) return; remember(s.id, s.name); a.set(s.id, v); if (a.v[s.id] !== v && undo.at(-1)?.id === s.id && undo.at(-1)!.was === a.v[s.id]) asked = undo.pop(); /* a question came up first: nothing to undo yet */ const now = performance.now(), range = setting(s.id).type === 'range'; if (!range || now - clicked > 45) { clicked = now; a.sound(range ? 'slider' : 'toggle'); } refresh(); };
  const one = (id: string, name: string) => { if (!a.changed(id)) return; remember(id, name); a.reset(id); a.sound('ok'); refresh(); show(id); };
  function takeBack() { const u = undo.pop(); if (!u) { a.sound('deny'); return; } if (u.id === 'many') { for (const [k, w] of Object.entries(JSON.parse(u.was as string) as Record<string, string | number | boolean>)) if (k.startsWith('key.')) a.bind(k.slice(4) as Action, w as string); else if (k === '@hud') { a.save.hud = JSON.parse(w as string); a.applySettings(); a.persist(); } else a.set(k, w); } else if (u.id === 'moved') { a.save.hud = JSON.parse(u.was as string); a.applySettings(); a.persist(); a.sound('back'); if (!find) go('hud'); refresh(); return; } else if (u.id.startsWith('key.')) a.bind(u.id.slice(4) as Action, u.was as string); else if (wide(u.id)) { const o = JSON.parse(u.was as string) as Record<string, string | number | boolean>, full = o.fullscreen; delete o.fullscreen; Object.assign(a.v, o); if (full !== undefined && full !== a.v.fullscreen) a.set('fullscreen', full); a.applySettings(); a.persist(); } else a.set(u.id, u.was); a.sound('back'); const first = u.id === 'many' ? Object.keys(JSON.parse(u.was as string) as object).find((k) => k !== '@hud') ?? '@hud' : u.id, s = setting(first), at = rows.find((r) => r.id === first); if (!at && !find) go(s ? s.section : first === '@hud' ? 'hud' : 'controls'); refresh(); const r = rows.find((x) => x.id === first) ?? rows[0]; if (r) a.nav.focus(r.el); }
  const refresh = () => { if (cur === 'preset' || cur === 'play') show(cur); for (const r of rows) { r.draw(); r.el.classList.toggle('changed', a.changed(r.id)); } heads(); display(); const found = list.querySelector('.bench .found'); if (found) found.textContent = benchText(); requestAnimationFrame(place); back1.replaceChildren(undo.length ? `Undo ${undo.at(-1)!.name}` : 'Undo'); (back1 as HTMLButtonElement).disabled = !undo.length; };
  window.addEventListener('tm-lang', () => { if (asked && valueOf(asked.id) !== asked.was) undo.push(asked); asked = undefined; refresh(); }, { once: true });

  // ---------- one line
  const line = (id: string, name: string, ctl: Kid[], main: () => void, adjust: ((n: number) => void) | null, draw: () => void, lead?: Kid): Row => {
    const e = h('div', { class: 'row', tabindex: 0, role: 'button', 'aria-label': name, 'data-set': id, 'data-adjust': adjust ? 1 : undefined, onfocus: () => show(id), onclick: main }, lead, h('b', { class: 'nm' }, name), h('span', { class: 'ctl' }, ctl), h('span', { class: 'undo1', title: 'Back to the usual value', html: S('M4 5v5h5M4.500 10A8 8 0 1 1 5 16'), onclick: (ev: Event) => { ev.stopPropagation(); one(id, name); } }));
    if (adjust) e.addEventListener('adjust', (ev) => adjust((ev as CustomEvent).detail)); return { id, name, el: e, draw };
  };
  const make = (s: Setting): Row => {
    if (s.type === 'toggle') { const sw = h('span', { class: 'switch' }), n = h('span', { class: 'n' }), flip = () => put(s, !a.v[s.id]); return line(s.id, s.name, [n, sw], flip, flip, () => { sw.classList.toggle('on', !!a.v[s.id]); n.textContent = a.v[s.id] ? 'On' : 'Off'; }); }
    if (s.type === 'range') {
      const x = exact({ get: () => Number(a.v[s.id]), set: (v) => put(s, v), min: s.min, max: s.max, step: s.step, scale: s.scale, get def() { return s.id.startsWith('g.') ? Number(presetValues(a.auto)[s.id]) : (s.def as number); }, show: s.show }), bus = s.id.startsWith('v.') ? (s.id.slice(2) as Bus) : null;
      const hear = () => { audio.tryOut(bus!); a.quiet(); }, t = bus && h('span', { class: 'try', onclick: (e: Event) => { e.stopPropagation(); hear(); } }, 'Try it');
      const r = line(s.id, s.name, [x.bar, x.num, t], bus ? () => {} : () => {}, (n) => x.by(n), x.draw, bus && h('span', { class: 'bus', html: BUS[s.id] })); r.type = x.type; r.el.dataset.enter = bus ? 'try' : 'type'; r.el.addEventListener('enter', () => (bus ? hear() : x.type())); if (bus) r.el.classList.add('mix'); if (bus === 'master') r.el.classList.add('master'); return r;
    }
    const step = (d: number) => { const i = s.options.findIndex((o) => o[0] === a.v[s.id]), n = Math.max(0, Math.min(s.options.length - 1, i + Math.sign(d))); if (n === i) a.sound('deny'); else put(s, s.options[n][0]); };
    const seg = s.options.map(([v, n]) => h('span', { class: 'opt', onclick: (e: Event) => { e.stopPropagation(); put(s, v); } }, n)); return line(s.id, s.name, [h('span', { class: 'seg' }, seg)], () => step(1), step, () => seg.forEach((q, i) => q.classList.toggle('on', s.options[i][0] === a.v[s.id])));
  };
  const clash = (k: Action) => (Object.keys(a.binds) as Action[]).find((x) => x !== k && a.binds[x] === a.binds[k]), keyName = (k: Action) => KEYS.flatMap((x) => x[1]).find((x) => x[0] === k)![1];
  const keyRow = ([k, n]: [Action, string, string]): Row => {
    const key = h('span', { class: 'key' }), w = h('span', { class: 'warn' }, 'Used twice'), draw = () => { key.textContent = keyLabel(a.binds[k]); w.style.display = clash(k) ? '' : 'none'; };
    return line('key.' + k, n, [w, key], () => { key.textContent = 'Press a key'; tell(n, 'Press the new key, or Esc to keep the old one.'); const off = (e: PointerEvent) => { if (e.target instanceof Node && key.closest('.row')?.contains(e.target)) return; stop(); refresh(); }, stop = () => { a.nav.trap = null; removeEventListener('pointerdown', off, true); }; /* a click elsewhere ends the waiting */ waiting(); waiting = () => { stop(); refresh(); }; addEventListener('pointerdown', off, true); a.nav.trap = (e) => { if (e.repeat) return true; waiting = () => {}; stop(); a.nav.trap = null; if (e.code !== 'Escape' && !/^(Meta|F\d|Control)/.test(e.code)) { remember('key.' + k, n); a.bind(k, e.code === 'ShiftRight' ? 'ShiftLeft' : e.code); a.sound('type'); } refresh(); show('key.' + k); if (clash(k)) a.sound('deny'); return true; }; }, null, draw);
  };

  // ---------- the window and the card on the right
  const tell = (name: string, text: string, ...more: Kid[]) => card.replaceChildren(h('h2', null, name), h('p', null, text), ...(more.flat(3).filter(Boolean) as Node[]));
  function show(id: string) {
    const s = setting(id), k = id.startsWith('key.') ? KEYS.flatMap((x) => x[1]).find((x) => 'key.' + x[0] === id) : null; if (!s && !k) return; const c = k && clash(k[0]);
    const says: Record<string, string> | null = id === 'preset' ? PRESET_SAYS : id === 'play' ? MODE_SAYS : null, now = s?.type === 'pick' ? s.options.find((o) => o[0] === a.v[id])?.[1] : '';
    tell(s ? s.name : k![1], c ? `${keyLabel(a.binds[k![0]])} is also used for ${keyName(c)}. Only one of them will work. Pick another key.` : s ? s.help : k![2], id === 'brightness' && h('div', { class: 'calib', 'aria-hidden': 'true' }, [70, 26, 7, 2].map((v) => h('div', { style: `width:3rem;height:3.8rem;background:rgb(${v},${v},${v});clip-path:polygon(50% 0,72% 60%,100% 66%,88% 100%,12% 100%,0 66%,28% 60%)` }))), says && h('p', null, h('b', null, `${now}: `), says[String(a.v[id])]), h('p', { class: 'norm' }, `Usual value: ${normal(id)}`));
    cur = id; view(s ? PEEK_AT[id] ?? PEEK[s.section] : 'keys');
  }
  let cur = ''; const normal = (id: string) => { if (id.startsWith('key.')) return keyLabel(DEFAULT_KEYS[id.slice(4) as Action]); const s = setting(id), v = id.startsWith('g.') ? presetValues(a.auto)[id] : s.def; return s.type === 'toggle' ? (v ? 'On' : 'Off') : s.type === 'range' ? s.show(Number(v)) : s.options.find((o) => o[0] === v)![1]; };
  function view(k: Peek) { if (k !== kind) { kind = k; hud = null; win.className = 'window ' + k; win.style.setProperty('--ar', String(innerWidth / innerHeight)); win.replaceChildren(); el.classList.toggle('flat', k === 'mini'); if (k === 'mini') { hud = new Hud(); win.append(h('div', { class: 'small' }, hud.root)); } } place(); display(); }
  /** Lays the running picture into the window. */
  const place = () => { if (!win.isConnected) return; const r = win.getBoundingClientRect(); if (kind === 'live') a.peek(r); else if (kind === 'mini') { a.peek(r, true); const q = win.firstElementChild as HTMLElement; q.style.cssText = `width:${innerWidth}px;height:${innerHeight}px;transform:scale(${r.width / innerWidth})`; } else a.peek(null); };
  function display() {
    if (kind === 'mini' && hud) { const v = { ...a.v }; hud.apply(v, a.shown, a.save.hud, a.save.pins.length ? a.save.pins : ['fs360', 'indy']); hud.sample(String(v.units)); if (!v.subtitles) hud.part('subs').style.display = 'none'; }
    if (kind === 'keys') { const at = cur.startsWith('key.') ? a.binds[cur.slice(4) as Action] : '', by = new Map<string, string>(); for (const [k, c] of Object.entries(a.binds)) by.set(c, by.has(c) ? 'Twice' : (SHORT[k] ?? keyName(k as Action))); win.replaceChildren(h('div', { class: 'board' }, BOARD.map((r) => h('div', null, r.map(([c, w]) => h('span', { class: !c ? 'gap' : 'cap' + (by.has(c) ? ' used' : '') + (c === at ? ' at' : '') + (by.get(c) === 'Twice' ? ' bad' : ''), style: `flex:${w}` }, c && h('b', null, keyLabel(c)), c && by.has(c) && h('small', null, by.get(c)!))))))); }
  }

  // ---------- pages
  const group = (t: string) => h('h3', { class: 'group' }, t), others = (id: SectionId) => SETTINGS.filter((s) => s.section === id && a.changed(s.id)).length + (id === 'controls' ? Object.keys(DEFAULT_KEYS).filter((k) => a.changed('key.' + k)).length : 0) + (id === 'hud' ? Object.keys(a.save.hud).length : 0);
  function heads() { for (const b of nav.children) { const id = (b as HTMLElement).dataset.sec as SectionId, n = others(id), c = b.querySelector('.count') as HTMLElement; c.textContent = n ? String(n) : ''; c.title = n ? `${n} changed` : ''; } const rs = head.querySelector('.resetall') as HTMLButtonElement | null; if (rs) rs.disabled = !others(sec); const off = list.querySelector('.silent') as HTMLElement | null; if (off) { const m = a.muted, z = Number(a.v['v.master']) < 0.005; off.style.display = m || z ? '' : 'none'; off.firstChild!.textContent = m ? `All sound is off: you pressed ${keyLabel(a.binds.mute)}.` : 'All sound is off. The lines below stay silent until you turn it up.'; } }
  function draw() {
    rows = []; const out: Kid[] = [], add = (r: Row) => { rows.push(r); out.push(r.el); }; let g = '';
    const mover = () => h('div', { class: 'more' }, btn('Move things around', () => a.go('move', hudEditor), '', { onfocus: () => tell('Move things around', 'Put each part of the display where you want it.'), 'data-go': 'move' }));
    if (find) {
      const q = find.toLowerCase().split(/\s+/).filter(Boolean), hit = (t: string) => { const x = ` ${t.toLowerCase().replace(/[^a-z0-9]+/g, ' ')}`; return q.every((w) => x.includes(' ' + w)); }; /* words from their start: "loud" is not "cloud" */ head.replaceChildren(h('h2', null, `Results for “${find}”`), h('div', { class: 'btns' }, back1));
      for (const x of SECTIONS) { const l = SETTINGS.filter((s) => s.section === x.id && hit(`${s.name} ${s.find} ${s.help} ${s.group} ${x.name}`)), k = x.id === 'controls' ? KEYS.flatMap((y) => y[1]).filter((y) => hit(`${y[1]} ${y[2]} key button`)) : []; if (l.length + k.length) out.push(group(x.name)); l.sort((m, n) => Number(!hit(m.name)) - Number(!hit(n.name))).forEach((s) => add(make(s))); k.forEach((y) => add(keyRow(y))); }
      const moves = hit('move things around position place display screen'); if (moves) out.push(group('Screen'), mover()); const saves = hit('save data delete erase reset export import backup copy progress'); if (saves) out.push(group('Save data'), h('div', { class: 'more' }, btn('Open Save data', () => { search.value = find = ''; go('data'); }, '', { 'data-go': 'savedata' }))); if (!rows.length && !moves && !saves) out.push(h('p', { class: 'none' }, 'No setting has that name. Try another word, like “music”, “bigger” or “camera”.'));
    } else {
      el.classList.toggle('plain', sec === 'data'); head.replaceChildren(h('h2', null, nameOf(sec)), sec !== 'data' ? h('div', { class: 'btns' }, back1, btn(`Reset ${nameOf(sec).toLowerCase()}`, () => { if (sec === 'graphics') undo.push({ id: 'preset', name: 'reset', was: pictures(), at: 0 }); else { const was = rows.filter((r) => a.changed(r.id)).map((r) => [r.id, valueOf(r.id)]); if (sec === 'hud' && Object.keys(a.save.hud).length) was.push(['@hud', JSON.stringify(a.save.hud)]); if (was.length) undo.push({ id: 'many', name: 'reset', was: JSON.stringify(Object.fromEntries(was)), at: 0 }); } a.resetSection(sec); a.sound('ok'); refresh(); a.nav.focus(rows[0]?.el); }, 'resetall')) : '', h('p', null, ABOUT[sec]));
      if (sec === 'data') out.push(data());
      if (sec === 'audio') out.push(h('div', { class: 'silent', role: 'alert' }, h('b', null, ''), btn('Turn it on', () => { a.mute(false); if (Number(a.v['v.master']) < 0.005) put(setting('v.master'), 0.9); refresh(); a.nav.focus(rows[0].el); })));
      if (sec === 'graphics') out.push(benchBox());
      for (const s of SETTINGS) if (s.section === sec) { if (s.group && s.group !== g) { g = s.group; if (g === 'Other') { add(make(setting('subtitles'))); } out.push(group(g)); } add(make(s)); }
      if (sec === 'audio') out.push(h('div', { class: 'more' }, btn('Open the music player', () => a.go('music', music), '', { 'data-go': 'music', onfocus: () => tell('Music player', 'Pick songs, playlists and what plays next.') })));
      if (sec === 'controls') out.push(group('Controller'), h('div', { class: 'more' }, btn('See the controller layout', () => a.over(padMap), '', { onfocus: () => tell('Controller', 'Xbox and PlayStation controllers work as soon as you press a button. They are laid out like Skate 3.'), 'data-go': 'padmap' })));
      if (sec === 'controls') for (const [t, l] of KEYS) { out.push(group(t)); l.forEach((k) => add(keyRow(k))); }
      if (sec === 'hud') out.push(mover());
    }
    list.replaceChildren(...(out.flat(4).filter(Boolean) as Node[])); list.scrollTop = 0; for (const b of nav.children) b.classList.toggle('on', !find && (b as HTMLElement).dataset.sec === sec); refresh();
  }
  /** The graphics test: what it found, and the way to run it. */
  function benchBox(): Kid {
    const b = a.save.bench, riding = a.state !== 'menu', day = b && new Date(b.when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    const text = benchText = () => riding ? 'You can test this computer from the main menu, not in the middle of a run.' : !b ? `Not tested yet. Automatic is using a guess: ${LADDER[a.autoRung].name}.` : a.benchOld ? `Tested on ${day}: ${b.name}. Your screen has changed since then, so test again.` : `Tested on ${day}: ${b.name}${b.use ? '' : ', but you kept your own settings'}.`;
    return h('div', { class: 'bench' }, h('div', null, h('p', { class: 'found' }, text()), a.eased > 0 && a.v.preset === 'auto' && !!b && h('p', { class: 'eased' }, `An earlier ride was too heavy, so Automatic now uses ${LADDER[Math.min(LADDER.length - 1, a.autoRung + a.eased)].name}.`)), h('button', { class: 'tm-btn' + (b && !a.benchOld ? '' : ' main'), 'data-go': 'bench', disabled: riding, onclick: () => { if (performance.now() - benchEnd < 700) return; /* the second press of a double one on the result */ a.go('bench', benchPage); }, onfocus: () => tell('Find the best settings', 'Rides the same short track on several quality levels and measures how fast your computer draws them. It takes about half a minute.') }, b ? 'Test again' : 'Find the best settings for this computer'));
  }
  const go = (id: SectionId) => { find = search.value = ''; sec = id; draw(); tell(nameOf(id), ABOUT[id]); cur = ''; view(PEEK[id]); };
  function data(): Kid[] {
    const code = h('textarea', { rows: 4, 'aria-label': 'Save code', spellcheck: 'false' }) as HTMLTextAreaElement, msg = h('p', { class: 'msg', role: 'status' });
    return [group('Keep a copy'), h('div', { class: 'block' }, h('p', null, 'Your progress lives in this browser. A save code lets you keep a copy or move it to another computer.'), code, msg, h('div', { class: 'btns' }, btn('Make a save code', () => { code.value = exportCode(a.save); code.select(); void navigator.clipboard?.writeText(code.value).then(() => { msg.textContent = 'Copied. Paste it somewhere safe.'; }, () => { msg.textContent = 'Select the code above and copy it.'; }); msg.textContent = 'Here is your code.'; }, '', { onfocus: () => tell('Make a save code', 'Turns your whole save into text and copies it.') }), btn('Load this code', () => { try { const s = importCode(code.value); a.over(ask('Replace your save?', `The code has ${s.bucks.toLocaleString('en-US')} Tow Bucks and ${s.goals.length} ${s.goals.length === 1 ? 'goal' : 'goals'}. Your current progress will be replaced.`, 'Replace it', () => { if (a.replaceSave(s)) return; a.back(); msg.textContent = 'This browser could not store that save: its storage is full or blocked. Nothing was changed.'; a.sound('error'); })); } catch (e) { msg.textContent = (e as Error).message; a.sound('error'); } }, '', { onfocus: () => tell('Load a save code', 'Paste a code first. You are asked before anything is replaced.') }))),
      group('Start fresh'), h('div', { class: 'block' }, h('div', { class: 'btns' }, btn('Reset all settings', () => a.over(ask('Reset all settings?', 'Every setting and key goes back to normal. This cannot be undone. Your progress stays.', 'Reset settings', () => { for (const s of SECTIONS) a.resetSection(s.id); undo.length = 0; a.back(); refresh(); })), '', { onfocus: () => tell('Reset all settings', 'Puts every setting and key back to normal. Progress stays.') }), btn('Delete my save', () => a.over(ask('Delete everything?', 'All Tow Bucks, gear, goals and riders in this browser will be gone. This cannot be undone. Make a save code first if you are not sure.', 'Delete my save', () => a.wipeAll())), 'danger', { onfocus: () => tell('Delete my save', 'Erases all progress in this browser. You are asked first.') })))];
  }

  nav.append(...SECTIONS.map((x) => h('button', { class: 'row', 'data-sec': x.id, 'data-hover': 'no', onclick: () => { if (sec !== x.id || find) go(x.id); a.nav.focus((rows[0]?.el ?? list.querySelector('textarea,button')) as HTMLElement); }, onfocus: () => { if (sec !== x.id || find) go(x.id); } }, h('b', { class: 'grow' }, x.name), h('span', { class: 'count' }))));
  search.addEventListener('input', () => { find = search.value.trim(); draw(); if (!find) go(sec); });
  secs.append(search, nav); el.append(h('header', null, h('h1', null, 'Settings')), h('div', { class: 'body' }, secs, h('div', { class: 'vals tm-panel' }, head, list), h('div', { class: 'side' }, win, card)), foot(['↑ ↓', 'Move'], ['← →', 'Change'], ['Q E', 'Next part'], ['0-9', 'Type a number'], ['Z', 'Undo'], ['X', 'Reset line'], ['/', 'Find'], ['Esc', 'Back']));
  draw(); const onSize = () => place(); addEventListener('resize', onSize); requestAnimationFrame(() => { tell(nameOf(sec), ABOUT[sec]); if (!cur) view(PEEK[sec]); }); void tryT;
  return {
    el, name: 'settings', first: nav.querySelector(`[data-sec="${sec}"]`) as HTMLElement, back: () => { if (find) { go(sec); (nav.querySelector('.on') as HTMLElement).focus(); return; } a.back(); }, closed: () => { waiting(); a.nav.trap = null; removeEventListener('resize', onSize); a.peek(null); },
    key: (e) => {
      const f = document.activeElement as HTMLElement, r = rows.find((x) => x.el === f);
      if (f.classList.contains('numin')) { if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape' || e.code === 'Tab') { f.dispatchEvent(new CustomEvent('done', { detail: e.code !== 'Escape' })); return true; } if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { f.dispatchEvent(new CustomEvent('done', { detail: true })); return false; } return 'pass'; }
      if (f === search) { if (e.code === 'Enter' && rows[0]) { a.nav.focus(rows[0].el); return true; } return e.metaKey || e.ctrlKey ? 'pass' : false; } if (f.tagName === 'TEXTAREA') return false;
      if (e.code === 'KeyZ') { takeBack(); return true; } if (e.metaKey || e.ctrlKey) return false; if (e.code === 'Slash') { search.focus(); search.select(); return true; }
      if (r && e.code === 'KeyX') { one(r.id, r.name); return true; } if (r?.type && /^[0-9]$/.test(e.key)) { r.type(e.key); return true; } if (r && r.el.dataset.enter && (e.code === 'Enter' || e.code === 'Space')) { if (!e.repeat) r.el.dispatchEvent(new CustomEvent('enter')); return true; }
      const right = e.code === 'ArrowRight' || e.code === 'KeyD', left = e.code === 'ArrowLeft' || e.code === 'KeyA'; if (right && secs.contains(f)) { a.nav.focus((rows[0]?.el ?? list.querySelector('textarea,button')) as HTMLElement); return true; } if (left && list.contains(f) && !f.dataset.adjust) { (nav.querySelector('.on') as HTMLElement ?? search).focus(); return true; } return false;
    },
  };
}
let benchEnd = -1e9;
/** The graphics test: the ride is visible while it runs, then the answer in plain words. */
function benchPage(a: App): Screen {
  const el = h('div', { class: 'page benchpage' }); let stop = new AbortController(), gone = false, busy = false; const leave = () => { benchEnd = performance.now(); if (!gone) a.back(); };
  const start = async () => {
    stop = new AbortController(); busy = true; el.classList.remove('scrim', 'done'); el.classList.add('benchpage'); const bar = h('i'), what = h('h2', null, 'Getting the test track ready'), sub = h('p', null, 'The picture may jump around. That is the test at work.'), quit = btn('Stop the test', () => end());
    el.replaceChildren(h('div', { class: 'tm-panel testing', role: 'status' }, h('div', null, what, sub, h('div', { class: 'bar' }, bar)), quit), foot(['Esc', 'Stop the test'])); quit.focus();
    const end = () => { if (stop.signal.aborted) return; stop.abort(); what.textContent = 'Putting everything back'; sub.textContent = 'Your settings stay as they were.'; quit.remove(); }; ender = end;
    const r = await a.benchmark({ signal: stop.signal, ready: () => { if (!stop.signal.aborted) what.textContent = 'Testing'; }, progress: (k, name) => { if (stop.signal.aborted) return; bar.style.transform = `scaleX(${Math.max(0.04, k)})`; what.textContent = `Testing: ${name}`; } }); busy = false; if (gone) return; if (!r) { leave(); return; } result(r);
  };
  let ender = () => {};
  const result = (r: BenchResult) => {
    const best = Math.max(75, ...r.steps.map((s) => 1000 / s.ms)), l = LADDER[r.rung], use = btn('Use these settings', () => { undo.push({ id: 'preset', name: 'graphics test', was: JSON.stringify(Object.fromEntries(SETTINGS.filter((s) => s.section === 'graphics' && s.id !== 'fullscreen').map((s) => [s.id, a.v[s.id]]))), at: 0 }); a.keepBench(r, true); a.sound('ok'); leave(); }, 'main'); el.classList.add('scrim', 'done');
    const rows = [...r.steps].sort((x, y) => x.rung - y.rung).map((s) => { const fps = 1000 / s.ms; return h('div', { class: 'lvl' + (s.rung === r.rung ? ' best' : '') }, h('b', null, s.name), h('span', { class: 'track' }, h('i', { style: `width:${(fps / best) * 100}%` })), h('span', { class: 'fps' }, String(Math.round(fps))), s.rung === r.rung ? h('span', { class: 'stamp' }, 'Best for you') : h('span')); });
    el.replaceChildren(h('header', null, h('h1', null, r.ok || 1000 / r.ms >= 60 ? l.name : 'Below what the game needs')), h('div', { class: 'body' }, h('div', { class: 'tm-panel verdict' }, h('p', { class: 'big' }, r.text), h('h3', null, 'Frames per second on each level tested'), h('div', { class: 'fpsbars' }, rows, h('div', { class: 'sixty', style: `--at:${60 / best}` }, h('span', null, '60, what the game aims for'))), h('p', null, h('b', null, 'What this level gives up: '), giveUp(r.rung)), h('div', { class: 'btns' }, use, btn('Keep mine', () => { a.keepBench(r, false); leave(); }), btn('Test again', () => void start())))), foot(['Enter', 'Choose'], ['← →', 'Move'], ['Esc', 'Keep mine'])); a.nav.focus(use); ender = () => { a.keepBench(r, false); leave(); };
  };
  setTimeout(() => void start(), 350);
  return { el, name: 'bench', back: () => ender(), closed: () => { gone = true; if (busy) stop.abort(); }, key: () => false };
}
/** Everything lost between the best picture and this rung, in the words of the ladder. */
const giveUp = (rung: number): string => (rung === 0 ? 'Nothing. Everything is at its best.' : rung === 1 ? LADDER[1].less : [...new Set(LADDER.slice(1, rung + 1).slice(-3).map((r) => r.less.replace(/\.$/, '')))].map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join('; ') + '.');
/** Every part of the display as a movable frame: arrows nudge it, the mouse drags it. */
function hudEditor(a: App): Screen {
  const hud = new Hud(), pos = a.save.hud, before = JSON.stringify(pos), el = h('div', { class: 'hudedit' }, hud.root), pins = a.save.pins.length ? a.save.pins : ['fs360', 'indy']; hud.apply({ ...a.v, hudAll: true }, a.shown, pos, pins); hud.sample(); let held = '';
  const spots = new Map<string, HTMLElement>(), place = () => { for (const [id, b] of spots) { const r = hud.part(id).getBoundingClientRect(); b.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; } }, move = (id: string, x: number, y: number) => { const q = pos[id] ?? [0, 0]; pos[id] = [Math.max(-95, Math.min(95, q[0] + x)), Math.max(-95, Math.min(95, q[1] + y))]; hud.part(id).style.translate = `${pos[id][0]}vw ${pos[id][1]}vh`; const r = hud.part(id).getBoundingClientRect(), dx = r.left < 0 ? -r.left : r.right > innerWidth ? Math.max(-r.left, innerWidth - r.right) : 0, dy = r.top < 0 ? -r.top : r.bottom > innerHeight ? Math.max(-r.top, innerHeight - r.bottom) : 0; if (dx || dy) { pos[id] = [pos[id][0] + (dx / innerWidth) * 100, pos[id][1] + (dy / innerHeight) * 100]; hud.part(id).style.translate = `${pos[id][0]}vw ${pos[id][1]}vh`; } /* nothing leaves the page */ place(); };
  const tip = h('div', { class: 'stamp big', style: 'position:absolute;left:50%;top:46%;transform:translateX(-50%)' }, 'Pick a part');
  for (const [id, name] of HUD_PARTS) { if (hud.part(id).style.display === 'none') continue; const b = h('button', { class: 'spot', 'aria-label': name, onfocus: () => { tip.textContent = held ? `${name}: arrows move it, Enter puts it down` : `${name}: Enter picks it up`; }, onclick: () => { held = held === id ? '' : id; b.focus(); b.onfocus!(null as any); } }); let x = 0, y = 0, far = 0; b.addEventListener('click', (e) => { if (far > 4) { far = 0; e.stopImmediatePropagation(); } }, true); /* a drag is not also a pick up */ b.addEventListener('pointerdown', (e) => { far = 0; x = e.clientX; y = e.clientY; b.setPointerCapture(e.pointerId); }); b.addEventListener('pointermove', (e) => { if (!b.hasPointerCapture(e.pointerId)) return; far += Math.abs(e.clientX - x) + Math.abs(e.clientY - y); move(id, ((e.clientX - x) / innerWidth) * 100, ((e.clientY - y) / innerHeight) * 100); x = e.clientX; y = e.clientY; }); spots.set(id, b); el.append(b); }
  el.append(tip, foot(['Enter', 'Pick up or put down'], ['↑ ↓ ← →', 'Move'], ['Delete', 'Back to normal'], ['Esc', 'Done'])); requestAnimationFrame(() => { a.peek(null); place(); });
  return { el, name: 'move', back: () => { if (held) { held = ''; (document.activeElement as HTMLElement | null)?.dispatchEvent(new FocusEvent('focus')); return; } if (JSON.stringify(pos) !== before) undo.push({ id: 'moved', name: 'moved parts', was: before, at: 0 }); a.applySettings(); a.persist(); a.back(); }, key: (e) => { const id = [...spots].find(([, b]) => b === document.activeElement)?.[0]; if (e.code === 'Delete' && id) { delete pos[id]; hud.part(id).style.translate = ''; place(); return true; } if (held && e.code.startsWith('Arrow')) { const k = e.shiftKey ? 5 : 1; move(held, e.code === 'ArrowLeft' ? -k : e.code === 'ArrowRight' ? k : 0, e.code === 'ArrowUp' ? -k : e.code === 'ArrowDown' ? k : 0); return true; } return false; } };
}
