// The online pages: joining by link, the party, the vote, the menu during a shared ride and the results.
import { h, num } from './dom.ts';
import { btn } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { MAPS } from '../data/maps.ts';
import { css } from '../game/netplay.ts';

export const invited = (code: string) => (a: App): Screen => { const yes = btn('Join', () => { a.net.on.join(code); a.back(); }, 'main'); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'You are invited to a party'), h('p', null, `Party ${code}`), h('div', { class: 'btns' }, btn('Not now', () => a.back()), yes))), first: yes, name: 'invited', back: () => a.back() }; };
export function vote(a: App): Screen {
  const list = h('div', { class: 'btns' }), draw = () => { const v = a.net.room?.vote; if (v) list.replaceChildren(...v.maps.map((m, i) => btn(`${MAPS[m].name} (${v.count[i]})`, () => a.net.on.act({ t: 'vote', map: i }), '', { 'data-go': 'vote' + i }))); }, off = a.net.listen({ change: draw }); draw();
  return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel' }, h('h2', null, 'Pick the next map'), list)), name: 'vote', closed: off };
}
export function rideMenu(a: App): Screen { const go = btn('Keep riding', () => a.resume(), 'main'); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel' }, h('h2', null, 'The ride goes on'), h('div', { class: 'btns' }, go, btn('Leave', () => a.net.leave(), 'danger')))), first: go, name: 'ridemenu', back: () => a.resume() }; }
export function results(a: App): Screen {
  const l = a.net.places ?? [], again = btn('Again', () => a.net.on.act({ t: 'again' }), 'main'), room = a.net.room; const again2 = room && !room.open && a.net.host ? btn('Start again', () => a.net.on.act({ t: 'start' }), 'main') : again;
  return { el: h('div', { class: 'page results' }, h('header', null, h('h1', null, 'Results')), h('div', { class: 'body' }, h('div', { class: 'tm-panel' }, l.map((p) => h('div', { class: 'line' }, h('i', { style: `display:inline-block;width:.7rem;height:.7rem;background:${css(p.slot)}` }), h('b', null, ` ${p.place}. ${p.name} `), num(p.score))), a.net.pay && h('p', null, `+${num(a.net.pay.total)} Tow Bucks`), h('div', { class: 'btns' }, again2, btn('Leave', () => { a.net.leave(); a.toMenu(); }))))), first: again2, name: 'netresults', back: () => a.toMenu() };
}
