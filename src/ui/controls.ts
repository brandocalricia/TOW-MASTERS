// Rows, sliders and switches shared by every page.
import { h, num, clock, type Kid } from './dom.ts';
import { ICON } from './art.ts';

export const buck = (n: number, poor = false) => h('span', { class: 'price' + (poor ? ' poor' : '') }, h('span', { html: ICON.buck }), num(n));
export const purse = (n: number) => h('div', { class: 'purse' }, h('div', { class: 'tm-panel yellow' }, h('span', { class: 'bucks' }, h('span', { html: ICON.buck }), num(n))));
export const btn = (text: Kid, on: () => void, cls = '', extra: Record<string, unknown> = {}) => h('button', { class: 'tm-btn ' + cls, onclick: on, ...extra }, text);
export const icon = (k: keyof typeof ICON) => h('span', { html: ICON[k] });
export const foot = (...k: [string, string][]) => h('div', { class: 'foot' }, k.map(([a, b]) => h('span', null, a.split(' ').map((x) => h('span', { class: 'key' }, x)), ' ', b)));
export const FOOT: [string, string][] = [['↑ ↓ ← →', 'Move'], ['Enter', 'Choose'], ['Esc', 'Back']];

/** A line with a label and something you change with left and right. Clicking the arrows works too. */
export function stepRow(label: Kid, get: () => Kid, change: (by: number) => void, extra: Record<string, unknown> = {}): HTMLButtonElement & { refresh(): void } {
  const v = h('span', { class: 'v' }), draw = () => v.replaceChildren(...([get()].flat() as (Node | string)[]));
  const b = h('button', { class: 'row', 'data-adjust': 1, ...extra }, h('span', { class: 'lab' }, label), h('span', { class: 'stepper' }, h('i', { 'data-d': -1, html: ICON.arrow }), v, h('i', { 'data-d': 1, html: ICON.arrow }))) as unknown as HTMLButtonElement & { refresh(): void };
  const go = (by: number) => { change(by); draw(); };
  b.addEventListener('adjust', (e) => go(Math.sign((e as CustomEvent).detail))); b.addEventListener('click', (e) => { const d = (e.target as HTMLElement).closest('[data-d]') as HTMLElement | null; go(d ? Number(d.dataset.d) : 1); }); b.refresh = draw; draw(); return b;
}
export function slider(get: () => number, set: (v: number) => void, min: number, max: number, step: number): { el: HTMLElement; draw(): void; by(n: number): void } {
  const u = h('u'), s = h('s'), el = h('span', { class: 'tm-slider' }, u, s), snap = (v: number) => Math.min(max, Math.max(min, Math.round((v - min) / step) * step + min));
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
