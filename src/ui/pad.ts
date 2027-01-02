// Controllers: Xbox, PlayStation and anything the browser knows the layout of. While riding it writes into the same keys as the keyboard (game/padride.ts).
// In menus it presses the keys the menus already know, so every page works with it without knowing. Text fields get a keyboard on the screen.
import { h, fill } from './dom.ts';
import { btn } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import type { Input } from '../sim/rider.ts';
import { B, fromPad, noRaw, PadRide, type Raw } from '../game/padride.ts';
import { brandOf, LAYOUT, pad, padLabel } from '../game/padkeys.ts';

const typingIn = (e: Element | null): e is HTMLInputElement | HTMLTextAreaElement => !!e && (e.tagName === 'TEXTAREA' || e.tagName === 'INPUT' && /^(text|search)$/.test((e as HTMLInputElement).type)) && !(e as HTMLInputElement).readOnly;
/** The menus' own keys in the words of a controller. '' hides the hint: that key has no button. */
const SAYS: Record<string, string> = { Enter: 'A', Esc: 'B', Q: 'LB', E: 'RB', Tab: 'X', Drag: 'RS', '↑': 'D-pad ↑', '↓': '↓', '←': '←', '→': '→', F: '', T: '', X: '', Z: '', '/': '', '0-9': '', Delete: '', Shift: '' };
const WORDS: [RegExp, string][] = [[/^Press any key$/, 'Press any button'], [/^Any key skips$/, 'Any button skips']];
const FIRST = 0.38, NEXT = 0.09;

export class Pads {
  readonly ride = new PadRide(); private readonly a: App; private readonly raw = noRaw(); private old: boolean[] = new Array(16).fill(false); private known = false; private riding = false; private wait = 0; private going = ''; private ask = false; private board: Board | null = null; private dragged = false; private told = false; private slot = -1; private was = 0; private look = 0;
  private readonly held = new Set<keyof Input>();
  constructor(a: App) {
    this.a = a;
    addEventListener('gamepadconnected', () => { this.known = true; });
    addEventListener('gamepaddisconnected', (e) => { if ((e as GamepadEvent).gamepad?.index !== this.slot) return; this.slot = -1; this.letGo(); if (pad.on) { if (a.state === 'run' && !a.game.net) a.pause(); a.notices.say('The controller is gone. Turn it on again, or carry on with the keyboard.', true); this.use(false); } });
    addEventListener('keydown', (e) => { if (e.isTrusted) this.use(false); }, true); addEventListener('pointerdown', (e) => { if (e.isTrusted) this.use(false); }, true); addEventListener('pointermove', (q) => { const e = q as PointerEvent; if (pad.on && e.isTrusted && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) this.use(false); }, { capture: true, passive: true });
    new MutationObserver((l) => { if (pad.on) for (const r of l) for (const n of r.addedNodes) { const e = n.nodeType === 1 ? (n as HTMLElement) : n.parentElement?.closest<HTMLElement>('.key'); if (e) this.name(e); } }).observe(a.ui, { childList: true, subtree: true });
  }

  /** Once for every picture, before the ride takes its steps. */
  poll() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.was) / 1000); this.was = now; if (!this.known) { if (now < this.look) return; this.look = now + 500; for (const q of navigator.getGamepads?.() ?? []) if (q) this.known = true; /* one that was there before the game was ready told nobody */ if (!this.known) return; } const g = this.find(); if (!g) return; const r = this.raw, a = this.a; fromPad(g, r);
    const press = (i: number) => r.b[i] && !this.old[i]; let any = Math.hypot(r.lx, r.ly) > 0.6 || Math.hypot(r.rx, r.ry) > 0.6; for (let i = 0; i < 16; i++) if (press(i)) any = true;
    if (any && (!pad.on || pad.brand !== brandOf(g.id))) { pad.brand = brandOf(g.id); this.use(true); }
    if (pad.on) {
      const riding = a.state === 'run' && a.keys.enabled && !a.game.bot; if (riding !== this.riding) { this.riding = riding; this.letGo(); if (riding) this.ride.enter(); }
      if (this.board) this.type(press, r, dt); else if (riding) this.drive(press, r, dt); else this.menu(press, r, dt);
    }
    for (let i = 0; i < 16; i++) this.old[i] = r.b[i];
  }
  private find(): Gamepad | null { let best: Gamepad | null = null; for (const g of navigator.getGamepads()) { if (!g?.connected || g.axes.length < 4 || (g.mapping !== 'standard' && brandOf(g.id) !== 'ps')) continue; /* wheels and the like rest with an axis at its end */ if (g.buttons.some((b) => b.pressed)) { this.slot = g.index; return g; } if (g.index === this.slot || !best) best = g; } if (best) this.slot = best.index; return best; }

  // ---------- riding
  private drive(press: (i: number) => boolean | undefined, r: Raw, dt: number) {
    const a = this.a, s = a.game.sim, me = this.ride; me.read(r, s.mode, s.wobble > 0, dt); const i = a.game.input;
    for (const k in me.now) { const q = k as keyof Input; if (me.now[q]) { i[q] = true; this.held.add(q); } else if (this.held.delete(q)) i[q] = false; }
    const key = (code: string) => this.key(code);
    if (press(B.Start)) a.action('pause'); else if (press(B.Back)) { if (a.taught) key('Enter'); else a.action('camera'); }
    else if (r.b[B.LB]) { if (press(B.Up)) a.action('restart'); else if (press(B.Down)) a.action('music'); else if (press(B.Left)) a.action('pauseSong'); else if (press(B.Right)) a.action('nextSong'); }
    else if (a.game.net) { if (a.net.watching) { if (press(B.Left)) key('ArrowLeft'); if (press(B.Right)) key('ArrowRight'); } else for (let n = 0; n < 4; n++) if (press([B.Up, B.Right, B.Down, B.Left][n])) key('Digit' + (n + 1)); }
    else if (press(B.Y) && s.mode === 'fall') a.action('restart');
  }
  /** Before every step of the ride: half a stick holds the steering key for a part of the steps only. Online the keys travel, so there it is all or nothing. */
  step() { if (!pad.on || !this.riding || this.a.game.net) return; const n = this.ride.now; if (!n.left && !n.right) return; const on = this.ride.pulse(), i = this.a.game.input; if (n.left) i.left = on; else i.right = on; }
  private letGo() { for (const k of this.held) this.a.game.input[k] = false; this.held.clear(); }
  rumble(ms: number, strong: number, weak: number) { if (!pad.on || !this.a.v.rumble || this.slot < 0) return; const m = navigator.getGamepads()[this.slot]?.vibrationActuator; try { void m?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {}); } catch { /* this one cannot shake */ } }

  // ---------- menus
  private key(code: string, o: KeyboardEventInit = {}) { const t = document.activeElement ?? document.body, k: Record<string, string> = { Escape: 'Escape', KeyQ: 'q', KeyE: 'e' }; t.dispatchEvent(new KeyboardEvent('keydown', { code, key: k[code] ?? code, bubbles: true, cancelable: true, ...o })); t.dispatchEvent(new KeyboardEvent('keyup', { code, key: k[code] ?? code, bubbles: true, cancelable: true })); }
  private menu(press: (i: number) => boolean | undefined, r: Raw, dt: number) {
    const a = this.a, n = a.nav;
    if (this.ask) { this.ask = false; const f = document.activeElement; if (typingIn(f)) { this.open(f); return; } }
    if (n.trap) { if (press(B.B)) this.key('Escape'); return; } // the settings wait for a key of the keyboard
    if (a.state === 'wipeout') { if (press(B.Y)) this.key(a.binds.restart); else if (press(B.A) || press(B.B) || press(B.Start)) this.key('Enter'); return; }
    if (a.state === 'replay') { if (press(B.Y)) this.key(a.binds.restart); else for (let i = 0; i < 12; i++) if (press(i)) { this.key('Enter'); return; } return; }
    if (press(B.A)) { const f = document.activeElement; if (typingIn(f)) this.open(f); else { this.key('Enter'); this.ask = true; } return; }
    if (press(B.B)) { this.key('Escape'); return; } if (press(B.Start)) { this.key(n.screen?.name === 'title' ? 'Enter' : 'Escape'); return; }
    if (press(B.LB)) this.key('KeyQ'); if (press(B.RB)) this.key('KeyE'); if (press(B.X)) this.key('Tab'); if (press(B.Y) && (n.screen?.name === 'results')) this.key(a.binds.restart);
    const way = this.way(r), fire = this.repeat(way, dt); if (fire && way) { const f = document.activeElement, big = way.length > 5; if (typingIn(f)) n.move((big ? way.slice(3) : way) as 'up'); else this.key('Arrow' + (big ? way.slice(3) : way).replace(/^./, (c) => c.toUpperCase()), { shiftKey: big, repeat: fire > 1 }); }
    // the right stick: turns what stands in the picture, scrolls what is long
    const x = Math.abs(r.rx) > 0.2 ? r.rx : 0, y = Math.abs(r.ry) > 0.2 ? r.ry : 0;
    if (a.stage.active) { if (x || y) { a.stage.drags(true, x * 700 * dt, 0); this.dragged = true; } else if (this.dragged) { a.stage.drags(false); this.dragged = false; } }
    const c = x ? n.screen?.el.querySelector<HTMLCanvasElement>('canvas[tabindex]') : null; if (c?.offsetParent) c.onkeydown?.(new KeyboardEvent('keydown', { key: x < 0 ? 'ArrowLeft' : 'ArrowRight' }));
    if (y) { let e: HTMLElement | null = document.activeElement as HTMLElement; while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; e ??= [...(n.screen?.el.querySelectorAll<HTMLElement>('.scroll') ?? [])].find((q) => q.offsetParent && q.scrollHeight > q.clientHeight + 4) ?? null; e?.scrollBy(0, y * 1100 * dt); }
  }
  private way(r: Raw): string { const b = r.b; if (b[B.Up]) return 'up'; if (b[B.Down]) return 'down'; if (b[B.Left]) return 'left'; if (b[B.Right]) return 'right'; if (b[B.LT]) return 'bigleft'; if (b[B.RT]) return 'bigright'; const x = Math.abs(r.lx), y = Math.abs(r.ly); return Math.max(x, y) < 0.55 ? '' : y >= x ? (r.ly < 0 ? 'up' : 'down') : r.lx < 0 ? 'left' : 'right'; }
  /** 0: nothing, 1: a new press, 2: held long enough to go on. */
  private repeat(way: string, dt: number): number { if (way !== this.going) { this.going = way; this.wait = FIRST; return way ? 1 : 0; } if (!way || (this.wait -= dt) > 0) return 0; this.wait = NEXT; return 2; }

  // ---------- the keyboard on the screen
  private open(f: HTMLInputElement | HTMLTextAreaElement) { this.board = new Board(f); this.a.ui.append(this.board.el); this.a.sound('open'); }
  private shut(ok: boolean) { const b = this.board; if (!b) return; b.el.remove(); this.board = null; if (b.to.isConnected) { b.to.focus({ preventScroll: true }); if (ok) this.key('Enter'); } this.a.sound(ok ? 'ok' : 'back'); }
  private type(press: (i: number) => boolean | undefined, r: Raw, dt: number) {
    const b = this.board!; if (!b.to.isConnected || !b.to.offsetParent) { b.el.remove(); this.board = null; return; }
    const way = this.way(r); if (this.repeat(way, dt) && way.length < 6) { b.move(way); this.a.sound('move'); }
    if (press(B.A)) { if (b.hit()) this.shut(true); else this.a.sound('type'); } else if (press(B.X)) { b.put('back'); this.a.sound('type'); } else if (press(B.Y)) b.put(' '); else if (press(B.LT) || press(B.LS)) b.shift(); else if (press(B.Start)) this.shut(true); else if (press(B.B)) this.shut(false);
  }

  // ---------- which device is in hand
  private use(on: boolean) {
    if (!on) { if (!pad.on) return; this.letGo(); if (this.board) { this.board.el.remove(); this.board = null; } this.riding = false; }
    pad.on = on; document.body.classList.toggle('padded', on); this.a.applySettings(); if (on) this.name(this.a.ui); else for (const e of this.a.ui.querySelectorAll<HTMLElement>('[data-k]')) { if (e.textContent === e.dataset.shown) e.textContent = e.dataset.k!; delete e.dataset.k; e.style.display = ''; e.parentElement?.style.removeProperty('display'); }
    if (on && !this.told) { this.told = true; setTimeout(() => { if (!navigator.userActivation?.hasBeenActive && !this.a.hears) this.a.notices.say('Controller ready. Press any key or click once, then the browser lets the sound on.', false); }, 1200); }
  }
  /** Puts the names of the buttons where a page names keys. Pages that teach keys of the keyboard keep them. */
  private name(root: HTMLElement) {
    const l: HTMLElement[] = root.matches('.key') ? [root] : [...root.querySelectorAll<HTMLElement>('.key')];
    for (const e of l) {
      if (e.closest('[data-set^="key."],.board,.padmap,.osk')) continue; const t = e.textContent ?? ''; if (e.dataset.k !== undefined && t === e.dataset.shown) { if (e.dataset.brand === pad.brand) continue; } const raw = e.dataset.k !== undefined && t === e.dataset.shown ? e.dataset.k : t; if (!(raw in SAYS)) { if (e.closest('.mp-hint')) { e.dataset.k = e.dataset.shown = raw; e.parentElement!.style.display = 'none'; } continue; }
      const first = raw !== '↑' && /^[←→↓]$/.test(raw) && !e.previousElementSibling?.matches('.key'), to = SAYS[raw] && padLabel(first ? 'D-pad ' + SAYS[raw] : SAYS[raw]); e.dataset.k = raw; e.dataset.brand = pad.brand; e.dataset.shown = to || raw;
      if (to) e.textContent = to; else { const p = e.parentElement!; if (p.matches('.foot > span, .mp-hint > span')) p.style.display = 'none'; else e.style.display = 'none'; }
    }
    for (const e of root.querySelectorAll<HTMLElement>('.press, .foot span')) if (!e.children.length) for (const [w, by] of WORDS) if (w.test(e.textContent ?? '')) { e.dataset.k = e.textContent!; e.dataset.shown = by; e.textContent = by; }
  }
}

const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl-', "zxcvbnm_.'"], LAST: [string, string][] = [['shift', 'Shift'], [' ', 'Space'], ['back', 'Delete'], ['ok', 'Done']];
class Board {
  readonly el: HTMLElement; readonly to: HTMLInputElement | HTMLTextAreaElement; private x = 0; private y = 1; private up = false; private readonly keys: HTMLElement[][]; private readonly line = h('div', { class: 'line' });
  constructor(to: HTMLInputElement | HTMLTextAreaElement) {
    this.to = to; this.keys = ROWS.map((r) => [...r].map((c) => h('span', { class: 'cap' }, c))); this.keys.push(LAST.map(([, n]) => h('span', { class: 'cap wide' }, n)));
    this.el = h('div', { class: 'osk', role: 'dialog', 'aria-label': 'Keyboard' }, h('div', { class: 'tm-panel' }, h('h2', null, to.getAttribute('aria-label') || to.placeholder || 'Type'), this.line, this.keys.map((r) => h('div', { class: 'keys' }, r)), h('div', { class: 'tips' }, ([['A', 'Type'], ['X', 'Delete'], ['Y', 'Space'], ['LT', 'Shift'], ['Start', 'Done'], ['B', 'Cancel']] as const).map(([k, t]) => h('span', null, h('span', { class: 'key' }, padLabel(k)), ' ', t))))); this.draw();
  }
  private draw() { this.keys.forEach((r, y) => r.forEach((e, x) => { e.classList.toggle('at', x === this.x && y === this.y); if (y < 4) e.textContent = this.up ? ROWS[y][x].toUpperCase() : ROWS[y][x]; })); this.keys[4][0].classList.toggle('down', this.up); fill(this.line, this.to.value || ' ', h('i')); }
  move(w: string) { const n = (y: number) => this.keys[y].length; if (w === 'left' || w === 'right') this.x = (this.x + (w === 'left' ? -1 : 1) + n(this.y)) % n(this.y); else { const y = (this.y + (w === 'up' ? -1 : 1) + 5) % 5; if (y === 4 && this.y !== 4) this.x = Math.min(3, Math.floor(this.x / 2.5)); else if (this.y === 4 && y !== 4) this.x = Math.min(9, Math.round(this.x * 2.5 + 1)); this.y = y; } this.draw(); }
  shift() { this.up = !this.up; this.draw(); }
  put(c: string) { const t = this.to, v = t.value, n = c === 'back' ? [...v].slice(0, -1).join('') : t.maxLength >= 0 && v.length >= t.maxLength ? v : v + c; if (n !== v) { t.value = n; t.dispatchEvent(new Event('input', { bubbles: true })); } if (c !== 'back' && this.up) this.up = false; this.draw(); }
  /** The key under the cursor. True: done. */
  hit(): boolean { if (this.y < 4) this.put(this.up ? ROWS[this.y][this.x].toUpperCase() : ROWS[this.y][this.x]); else { const k = LAST[this.x][0]; if (k === 'ok') return true; if (k === 'shift') this.shift(); else this.put(k); } return false; }
}

/** The layout, from Settings and the pause menu. */
export const padMap = (a: App): Screen => ({ name: 'padmap', back: () => a.back(), el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel padmap' }, h('h2', null, pad.brand === 'ps' ? 'PlayStation controller' : 'Xbox controller'), h('p', null, 'Laid out like Skate 3.'), h('div', { class: 'cols' }, LAYOUT.map(([t, l]) => h('section', null, h('h3', null, t), l.map(([k, what]) => h('div', { class: 'ln' }, h('span', { class: 'key' }, padLabel(k)), h('span', null, what)))))), h('div', { class: 'btns' }, btn('Back', () => a.back(), 'main')))) });
