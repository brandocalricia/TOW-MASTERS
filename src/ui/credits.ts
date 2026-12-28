// The credits: who made what, under which licence, and where it comes from. Opened from the main menu and from the music page.
import CREDITS from '../../CREDITS.md?raw';
import { readCredits, type CreditPart } from '../data/credits.ts';
import { h } from './dom.ts';
import { foot } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';

const out = (url: string, text: string) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', tabindex: '-1' }, text), host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const INTRO: Record<CreditPart['id'], string[]> = { game: ['Tow Masters is free. It has no ads, no accounts and nothing to buy with real money.', 'Built with three.js. Every boat, brand, place and person in it is invented.'], music: [], sounds: [], voices: [] };
export const creditsAt = (id: CreditPart['id']) => (a: App): Screen => {
  const parts = readCredits(CREDITS), tabs = h('div', { class: 'tm-tabs', role: 'tablist' }), scroll = h('div', { class: 'scroll', tabindex: '0', style: 'flex:1' }); let cur = id;
  const draw = () => {
    const p = parts.find((x) => x.id === cur)!; tabs.replaceChildren(...parts.map((x) => h('button', { role: 'tab', 'aria-selected': String(x.id === cur), 'data-tab': x.id, 'data-hover': 'no', tabindex: '-1', onclick: () => pick(x.id) }, x.name)));
    scroll.replaceChildren(...INTRO[cur].map((t, i) => h('p', { class: i ? '' : 'big' }, t)), ...(cur === 'game' ? [] : p.notes.slice(0, cur === 'music' ? 9 : 1).map((t) => h('p', { class: 'dim' }, t))), ...p.rows.map((r) => h('div', { class: 'credit' }, h('b', null, r.name), h('span', null, r.by), h('span', { class: 'dim' }, r.licence && (r.terms ? out(r.terms, r.licence) : r.licence), r.licence && /^http/.test(r.source) && ', ', /^http/.test(r.source) && out(r.source, host(r.source)))))); scroll.scrollTop = 0;
  };
  const pick = (x: CreditPart['id']) => { cur = x; draw(); scroll.focus({ preventScroll: true }); a.sound('tab'); }; draw();
  return { name: 'credits', first: scroll, back: () => a.back(), el: h('div', { class: 'page settings scrim credits' }, h('header', null, h('h1', null, 'Credits'), tabs), h('div', { class: 'body' }, h('div', { class: 'tm-panel vals' }, scroll)), foot(['↑ ↓', 'Scroll'], ['← →', 'Next part'], ['Esc', 'Back'])),
    key: (e) => { const c = ({ KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' } as Record<string, string>)[e.code] ?? e.code, d = c === 'ArrowDown' ? 90 : c === 'ArrowUp' ? -90 : c === 'PageDown' ? scroll.clientHeight * 0.9 : c === 'PageUp' ? -scroll.clientHeight * 0.9 : 0, s = c === 'ArrowRight' ? 1 : c === 'ArrowLeft' ? -1 : 0; if (d) scroll.scrollTop += d; if (s) pick(parts[(parts.findIndex((x) => x.id === cur) + s + parts.length) % parts.length].id); return !!d || !!s; } };
};
export const credits = creditsAt('game');
