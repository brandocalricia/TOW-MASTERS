// Rows, sliders and switches shared by every page.
import { h, num, clock, type Kid } from './dom.ts';
import { ICON } from './art.ts';

export const buck = (n: number, poor = false) => h('span', { class: 'price' + (poor ? ' poor' : '') }, h('span', { html: ICON.buck }), num(n));
export const purse = (n: number) => h('div', { class: 'purse' }, h('div', { class: 'tm-panel yellow' }, h('span', { class: 'bucks' }, h('span', { html: ICON.buck }), num(n))));
export const btn = (text: Kid, on: () => void, cls = '', extra: Record<string, unknown> = {}) => h('button', { class: 'tm-btn ' + cls, onclick: on, ...extra }, text);
export const icon = (k: keyof typeof ICON) => h('span', { html: ICON[k] });
/** Keys in the footer that do one thing: a click on their words does the same. */
const CLICKS: Record<string, string> = { Esc: 'Escape', F: 'KeyF', T: 'KeyT', X: 'KeyX' };
export const foot = (...k: [string, string][]) => h('div', { class: 'foot' }, k.map(([a, b]) => h('span', CLICKS[a] ? { class: 'hit', onclick: () => window.dispatchEvent(new KeyboardEvent('keydown', { code: CLICKS[a], key: a, cancelable: true })) } : null, a.split(' ').map((x) => h('span', { class: 'key' }, x)), ' ', b)));
export const FOOT: [string, string][] = [['↑ ↓ ← →', 'Move'], ['Enter', 'Choose'], ['Esc', 'Back']];

/** A line with a label and something you change with left and right. Clicking the arrows works too. */
export function stepRow(label: Kid, get: () => Kid, change: (by: number) => void, extra: Record<string, unknown> = {}): HTMLButtonElement & { refresh(): void } {
  const v = h('span', { class: 'v' }), draw = () => v.replaceChildren(...([get()].flat() as (Node | string)[]));
  const b = h('button', { class: 'row', 'data-adjust': 1, ...extra }, h('span', { class: 'lab' }, label), h('span', { class: 'stepper' }, h('i', { 'data-d': -1, html: ICON.arrow }), v, h('i', { 'data-d': 1, html: ICON.arrow }))) as unknown as HTMLButtonElement & { refresh(): void };
  const go = (by: number) => { change(by); draw(); };
  b.addEventListener('adjust', (e) => go(Math.sign((e as CustomEvent).detail))); b.addEventListener('click', (e) => { const d = (e.target as HTMLElement).closest('[data-d]') as HTMLElement | null; go(d ? Number(d.dataset.d) : 1); }); b.refresh = draw; draw(); return b;
}
export function slider(get: () => number, set: (v: number) => void, min: number, max: number, step: number): { el: HTMLElement; draw(): void; by(n: number): void } {
  const u = h('u'), s = h('s'), el = h('span', { class: 'slide' }, u, s), snap = (v: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));
  const draw = () => { const k = (get() - min) / (max - min); u.style.transform = `scaleX(${k})`; s.style.left = `${k * 100}%`; }, put = (v: number) => { set(Number(snap(v).toFixed(4))); draw(); };
  const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); put(min + ((e.clientX - r.left) / r.width) * (max - min)); };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); at(e); el.onpointermove = at; }); el.addEventListener('pointerup', () => { el.onpointermove = null; }); draw(); return { el, draw, by: (n) => put(get() + n * step) };
}
export function clockRow(get: () => number, set: (h: number) => void): HTMLButtonElement & { refresh(): void } {
  const t = h('b', null, clock(get())), s = slider(get, (v) => { set(v % 24); t.textContent = clock(v); }, 0, 23.75, 0.25), b = h('button', { class: 'row', 'data-adjust': 1, 'data-id': 'clock' }, h('span', { class: 'lab' }, 'Clock'), h('span', { class: 'grow' }, s.el), t) as unknown as HTMLButtonElement & { refresh(): void };
  s.el.style.width = '100%'; b.addEventListener('adjust', (e) => s.by((e as CustomEvent).detail)); b.refresh = () => { t.textContent = clock(get()); s.draw(); }; return b;
}
export const tabs = (items: [string, string][], cur: string, pick: (id: string) => void) => h('div', { class: 'tm-tabs', role: 'tablist' }, items.map(([id, n]) => h('button', { role: 'tab', 'aria-selected': String(id === cur), 'data-tab': id, onclick: () => pick(id) }, n)));
export const page = (cls: string, title: string, head: Kid, body: Kid, ...rest: Kid[]) => h('div', { class: 'page ' + cls }, h('header', null, h('h1', null, title), head), h('div', { class: 'body' }, body), rest);

/** A slider for an exact value: drag, click anywhere, arrow keys for one step, or type the number. Double click puts the normal value back. */
export function exact(o: { get(): number; set(v: number): void; min: number; max: number; step: number; scale: number; def: number; show(v: number): string }): { bar: HTMLElement; num: HTMLElement; draw(): void; by(n: number): void; type(first?: string): void } {
  const u = h('u'), s = h('s'), at0 = (v: number) => (v - o.min) / (o.max - o.min), usual = h('em'), bar = h('span', { class: 'slide exact' }, usual, u, s), num = h('span', { class: 'num', title: 'Click to type a number' }); let field: HTMLInputElement | null = null;
  const draw = () => { const k = at0(o.get()); usual.style.left = `${at0(o.def) * 100}%`; u.style.transform = `scaleX(${k})`; s.style.left = `${k * 100}%`; if (!field) num.textContent = o.show(o.get()); }, put = (v: number) => { o.set(Number(Math.min(o.max, Math.max(o.min, Math.round(v / o.step) * o.step)).toFixed(4))); draw(); };
  /* the ends reach a little inwards, so Off and full are easy to hit */ const at = (e: PointerEvent) => { const r = bar.getBoundingClientRect(), end = Math.min(8, r.width * 0.04); put(o.min + Math.min(1, Math.max(0, (e.clientX - r.left - end) / (r.width - 2 * end))) * (o.max - o.min)); };
  bar.addEventListener('pointerdown', (e) => { if (e.button) return; bar.setPointerCapture(e.pointerId); at(e); bar.onpointermove = at; }); for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => { bar.onpointermove = null; }); bar.addEventListener('dblclick', () => put(o.def));
  const type = (first = '') => {
    if (field) return; const row = num.closest<HTMLElement>('.row'), f = (field = h('input', { class: 'numin', type: 'text', inputmode: 'numeric', maxlength: 4, 'aria-label': 'Exact value' }) as HTMLInputElement); f.value = first || String(Math.round(o.get() * o.scale)); num.replaceChildren(f); f.focus(); if (!first) f.select();
    const end = (keep: boolean) => { if (!field) return; field = null; const v = Number(f.value.replace(',', '.').replace(/[^0-9.]/g, '')); if (keep && /\d/.test(f.value) && !/\d\s*[a-z]+\s*\d/i.test(f.value) && Number.isFinite(v)) put(v / o.scale); else if (keep && /^(no|max)/i.test(f.value.trim()) && /^no(ne$| )/i.test(o.show(o.max))) put(o.max); /* "none" for a limit that can be off */ draw(); }; f.addEventListener('blur', () => end(true)); f.addEventListener('done', (e) => { end((e as CustomEvent).detail); row?.focus({ preventScroll: true }); });
  };
  num.addEventListener('click', (e) => { if (!field) { e.stopPropagation(); type(); } }); draw(); return { bar, num, draw, by: (n) => put(o.get() + n * o.step), type };
}
