// The character page, making a rider on the first start, and the fitting-room rules around the creator (which owns src/ui/creator.ts).
import { h, num } from './dom.ts';
import { btn, foot, stepRow } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { NEUTRAL, cleanLook, type RiderLook } from '../data/look.ts';
import { isBasic, outfit } from '../data/outfits.ts';
import { buy } from '../game/progress.ts';
import { garageAt } from './garage.ts';
import { menu, title } from './screens.ts';

/** Worn pieces that still belong to the shop. */
const unpaid = (a: App, l: RiderLook) => Object.values(l.outfit).map((w) => outfit(w!.id)!).filter((o) => o && !isBasic(o) && !a.save.cosmetics.includes(o.id));

/** Unsaved changes on the way to the shop and back: the look being made, and the one it began with. */
let waiting: { look: RiderLook; start: string; worn: RiderLook['outfit'] } | null = null;

/** Opens the creator inside a page. `day1`: the first start, from the plain body straight into the first ride. */
export const character = (day1 = false) => (a: App): Screen => {
  const el = h('div', { class: 'creator' }), wait = h('p', { class: 'creator-wait' }, 'Opening the mirror...'); el.append(wait); let ctl: { close(): void; look(): RiderLook } | null = null, gone = false, start = '', was: string | null = null;
  const keep = (l: RiderLook) => { a.save.look = l; a.equip(); a.persist(true); };
  const leave = () => { a.covered = false; if (day1) a.wipe(() => a.show(title)); else a.back(); };
  const start1 = (tutorial: boolean) => { a.covered = false; a.save.flags.intro = true; if (!tutorial) a.save.flags.tutorial = true; a.persist(true); if (tutorial) a.play({ tutorial: true }); else a.wipe(() => a.show(menu)); };
  const done = (l: RiderLook | null) => {
    ctl = null; if (!l) { leave(); return; } if (day1) { keep(l); start1(true); return; } const due = unpaid(a, l), sum = due.reduce((n, o) => n + o.price, 0); if (!due.length) { keep(l); leave(); return; }
    const without = () => { const q = cleanLook(l); for (const [k, w] of Object.entries(q.outfit)) if (due.some((o) => o.id === w!.id)) delete q.outfit[k as keyof typeof q.outfit]; keep(q); a.dropBox(); leave(); };
    a.over(() => ({ name: 'unpaid', back: () => { a.dropBox(); open(l); }, el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'Not yours yet'), h('p', null, `${due.map((o) => o.name).join(', ')} ${due.length > 1 ? 'are' : 'is'} still in the shop: ${num(sum)} Tow Bucks. You have ${num(a.save.bucks)}.`), h('div', { class: 'btns' }, sum <= a.save.bucks && btn(`Buy for ${num(sum)}`, () => { for (const o of due) buy(a.save, { kind: 'cosmetic', id: o.id }); a.sound('buy'); keep(l); a.dropBox(); leave(); }, 'main'), btn('Ride without', without), btn('Back to the mirror', () => { a.dropBox(); open(l); })))) }));
  };
  const levels: [string, string][] = [['clean', 'Clean'], ['medium', 'Medium'], ['wild', 'Unhinged 18+']], pressed = () => { for (const b of language.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.lang === a.v.lang)); }, language = h('div', { class: 'langpick', role: 'group', 'aria-label': 'How the driver talks' }, h('span', null, 'Driver’s language'), levels.map(([id, n]) => btn(n, () => { a.set('lang', id); pressed(); a.sound('toggle'); }, 'small', { 'data-lang': id }))), _ = window.addEventListener('tm-lang', () => pressed(), { once: true }), skip = btn('Skip the tutorial', () => { const l = ctl?.look(); ctl?.close(); ctl = null; if (l) keep(l); start1(false); }, 'small');
  pressed();
  const open = (l: RiderLook, tab?: string) => {
    a.covered = true; void import('./creator.ts').then((m) => m.openCreator(el, l, done, { tab, ask: () => back(), sound: (s) => a.sound(s), owned: (id) => a.save.cosmetics.includes(id), slots: a.save.slots, saveSlots: (s) => { a.save.slots = s; a.persist(true); }, ...(day1 ? { title: 'Make your rider', done: 'Start riding', cancel: false, extra: [language, skip] } : {}), buy: day1 ? undefined : (id) => { if (!ctl) return; const now = ctl.look(); ctl.close(); ctl = null; a.covered = false; for (const o of unpaid(a, now)) delete now.outfit[o.slot]; const mine = { look: now, start, worn: structuredClone(a.look().outfit) }; a.swap('garage', garageAt(id, () => { waiting = mine; a.swap('character', character()); }), true); } }))
      .then((c) => { wait.remove(); if (gone) { c.close(); return; } ctl = c; start = was ?? JSON.stringify(c.look()); was = null; a.nav.refocus(); }, (e) => { console.error(e); a.covered = false; wait.textContent = 'The mirror did not open. Press Esc to go back and try again.'; });
  };
  const back = () => {
    if (!ctl) { leave(); return; } if (day1) { const l = ctl.look(); ctl.close(); ctl = null; keep(l); leave(); return; } if (JSON.stringify(ctl.look()) === start) { ctl.close(); done(null); return; }
    a.over(() => { const yes = btn('Keep changes', () => { const l = ctl!.look(); ctl!.close(); a.dropBox(); done(l); }, 'main'); return { name: 'keep', first: yes, back: () => a.back(), el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'Keep this look?'), h('div', { class: 'btns' }, yes, btn('Throw away', () => { ctl!.close(); a.dropBox(); done(null); }), btn('Keep editing', () => a.back())))) }; });
  };
  const w = day1 ? null : waiting; waiting = null;
  if (w) { was = w.start; const l = structuredClone(w.look); if (JSON.stringify(a.look().outfit) !== JSON.stringify(w.worn)) l.outfit = structuredClone(a.look().outfit); /* bought or changed in the shop */ open(l, 'Clothes'); } else open(day1 && !a.save.look ? cleanLook(NEUTRAL) : a.look());
  // Sliders, lists, colour fields, the turning view and the tab row use the arrow keys themselves.
  return { el, name: day1 ? 'first' : 'character', back, closed: () => { gone = true; a.covered = false; ctl?.close(); ctl = null; }, key: (e) => { const f = document.activeElement as HTMLElement | null, side = e.code === 'ArrowLeft' || e.code === 'ArrowRight'; if (!f || !el.contains(f)) return false; if (f.tagName === 'CANVAS' || f.tagName === 'SELECT') return e.code === 'Escape' || e.code === 'Tab' ? false : 'pass'; if (f.getAttribute('type') === 'range' && side) return 'pass'; if (f.getAttribute('type') === 'color' && (e.code === 'Enter' || e.code === 'Space')) return 'pass'; if (f.getAttribute('role') === 'tab' && side) return 'pass'; return false; } };
};

/** Very first start: the player makes their own rider, or just presses Start riding. */
export const first = character(true);
