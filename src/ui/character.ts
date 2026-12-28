// The character page, the first-start pick, and the fitting-room rules around the creator (which owns src/ui/creator.ts).
import { h, num } from './dom.ts';
import { btn, foot, stepRow } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { PRESETS, cleanLook, type RiderLook } from '../data/look.ts';
import { outfit } from '../data/outfits.ts';
import { buy } from '../game/progress.ts';
import { garageAt } from './garage.ts';
import { menu, title } from './screens.ts';

const PRESET_CLOTHES = new Set(PRESETS.flatMap((p) => Object.values(p.outfit).map((w) => w!.id)));
/** Worn pieces that still belong to the shop. */
const unpaid = (a: App, l: RiderLook) => Object.values(l.outfit).map((w) => outfit(w!.id)!).filter((o) => o && o.price > 0 && !a.save.cosmetics.includes(o.id));
export const portrait = (name: string) => `ui/portraits/${name.toLowerCase().replace(/\W+/g, '-')}.jpg`;

/** Opens the real creator inside a page. `day1`: the first start, when the starting riders' clothes are free to use. */
export const character = (day1 = false) => (a: App): Screen => {
  const el = h('div', { class: 'creator' }), wait = h('p', { class: 'creator-wait' }, 'Opening the mirror...'); el.append(wait); let ctl: { close(): void; look(): RiderLook } | null = null, gone = false, start = '';
  const keep = (l: RiderLook) => { a.save.look = l; a.save.pick.rider = ''; if (day1) a.starterKit(l); a.equip(); a.persist(true); };
  const leave = () => { a.covered = false; a.back(); };
  const done = (l: RiderLook | null) => {
    ctl = null; if (!l) { leave(); return; } const due = day1 ? [] : unpaid(a, l), sum = due.reduce((n, o) => n + o.price, 0); if (!due.length) { keep(l); leave(); return; }
    const without = () => { const q = cleanLook(l); for (const [k, w] of Object.entries(q.outfit)) if (due.some((o) => o.id === w!.id)) delete q.outfit[k as keyof typeof q.outfit]; keep(q); a.dropBox(); leave(); };
    a.over(() => ({ name: 'unpaid', back: () => { a.dropBox(); open(l); }, el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'Not yours yet'), h('p', null, `${due.map((o) => o.name).join(', ')} ${due.length > 1 ? 'are' : 'is'} still in the shop: ${num(sum)} Tow Bucks. You have ${num(a.save.bucks)}.`), h('div', { class: 'btns' }, sum <= a.save.bucks && btn(`Buy for ${num(sum)}`, () => { for (const o of due) buy(a.save, { kind: 'cosmetic', id: o.id }); a.sound('buy'); keep(l); a.dropBox(); leave(); }, 'main'), btn('Ride without', without), btn('Back to the mirror', () => { a.dropBox(); open(l); })))) }));
  };
  const open = (l: RiderLook) => {
    a.covered = true; void import('./creator.ts').then((m) => m.openCreator(el, l, done, { owned: (id) => a.save.cosmetics.includes(id) || (day1 && PRESET_CLOTHES.has(id)), slots: a.save.slots, saveSlots: (s) => { a.save.slots = s; a.persist(true); }, riders: a.save.riders, buy: day1 ? undefined : (id) => { if (!ctl) return; const now = ctl.look(); ctl.close(); ctl = null; a.covered = false; for (const o of unpaid(a, now)) delete now.outfit[o.slot]; keep(now); a.swap('garage', garageAt(id), true); } }))
      .then((c) => { wait.remove(); if (gone) { c.close(); return; } ctl = c; start = JSON.stringify(c.look()); a.nav.refocus(); }, (e) => { console.error(e); a.covered = false; wait.textContent = 'The mirror did not open. Press Esc to go back and try again.'; });
  };
  const back = () => {
    if (!ctl) { leave(); return; } if (JSON.stringify(ctl.look()) === start) { ctl.close(); done(null); return; }
    a.over(() => { const yes = btn('Keep changes', () => { const l = ctl!.look(); ctl!.close(); a.dropBox(); done(l); }, 'main'); return { name: 'keep', first: yes, back: () => a.back(), el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'Keep this look?'), h('div', { class: 'btns' }, yes, btn('Throw away', () => { ctl!.close(); a.dropBox(); done(null); }), btn('Keep editing', () => a.back())))) }; });
  };
  open(a.look());
  // Sliders, lists, colour fields, the turning view and the tab row use the arrow keys themselves.
  return { el, name: 'character', back, closed: () => { gone = true; a.covered = false; ctl?.close(); ctl = null; }, key: (e) => { const f = document.activeElement as HTMLElement | null, side = e.code === 'ArrowLeft' || e.code === 'ArrowRight'; if (!f || !el.contains(f)) return false; if (f.tagName === 'CANVAS' || f.tagName === 'SELECT') return e.code === 'Escape' || e.code === 'Tab' ? false : 'pass'; if (f.getAttribute('type') === 'range' && side) return 'pass'; if (f.getAttribute('type') === 'color' && (e.code === 'Enter' || e.code === 'Space')) return 'pass'; if (f.getAttribute('role') === 'tab' && side) return 'pass'; return false; } };
};

/** Very first start: who is riding, and how the driver may talk. */
export function first(a: App): Screen {
  a.stage.offset = 0.27; const show = (cheer = 0) => void a.stage.show({ kind: 'rider', look: a.look(), cheer }); show();
  const done = (k: object) => { a.starterKit(a.look()); a.save.flags.intro = true; a.persist(true); a.play(k); }, go = btn('Start riding', () => done({ tutorial: true }), 'main');
  const grid = h('div', { class: 'looks' }), draw = () => grid.replaceChildren(...PRESETS.slice(0, 12).map((l) => h('button', { 'aria-selected': String(a.look().name === l.name), 'data-p': l.name, onclick: () => { a.save.look = structuredClone(l); a.equip(); a.persist(); draw(); show(2.4); go.focus(); } }, h('img', { src: portrait(l.name), alt: '', width: 200, height: 220 }), h('b', null, l.name)))); draw();
  return { name: 'first', first: go, back: () => a.wipe(() => a.show(title)), closed: () => { void a.stage.show(null); }, el: h('div', { class: 'page first' }, h('header', null, h('h1', null, 'Who is riding?')), h('div', { class: 'body' }, h('div', { class: 'tm-panel pick' }, grid, stepRow('Driver', () => (a.v.clean ? 'Keeps it clean' : 'Swears a little'), () => a.set('clean', !a.v.clean)), h('div', { class: 'btns' }, go, btn('Make my own', () => a.go('make', character(true)), '', { 'data-go': 'make' }), btn('Skip the tutorial', () => { a.starterKit(a.look()); a.save.flags.tutorial = a.save.flags.intro = true; a.persist(true); a.wipe(() => a.show(menu)); })))), foot(['↑ ↓ ← →', 'Move'], ['Enter', 'Choose'])) };
}

