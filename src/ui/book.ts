// The Trick Book: built from the same list the game scores with, keys always follow the player's own bindings.
import { h, num } from './dom.ts';
import { btn, foot, icon, purse } from './controls.ts';
import { keysFor } from './hud.ts';
import { keyText } from './goal.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { FLOW_HELP, TRICK_BOOK, type BookTrick } from '../data/tricks.ts';

let filter = 'all', query = '', cur = TRICK_BOOK[0].id;
const FILTERS: [string, string][] = [['all', 'All'], ['new', 'Not landed'], ['done', 'Landed'], ['easy', 'Easy'], ['hard', 'Hard']];
/** Opens the book on one trick. */
export const bookAt = (id: string) => (a: App): Screen => { cur = id; filter = 'all'; query = ''; return trickBook(a); };
export function trickBook(a: App): Screen {
  const s = a.save, list = h('div', { class: 'scroll', style: 'flex:1' }), info = h('div', { class: 'info tm-panel' }), count = h('span', { class: 'stamp big' }); let t0 = 0;
  const keep = (t: BookTrick) => { const n = !!s.book[t.id], q = query.trim().toLowerCase(); return (filter === 'all' || (filter === 'new' && !n) || (filter === 'done' && n) || (filter === 'easy' && t.difficulty <= 2) || (filter === 'hard' && t.difficulty >= 4)) && (!q || `${t.name} ${t.group}`.toLowerCase().includes(q)); };
  const mine = (t: BookTrick) => { const b = s.book[t.id]; return b ? `Landed ${num(b.n)} ${b.n === 1 ? 'time' : 'times'}, best ${num(b.best)}` : 'Not landed yet'; };
  const show = (t: BookTrick) => {
    cur = t.id; clearTimeout(t0); t0 = window.setTimeout(() => void a.demo.show(t.id), 90); const pinned = s.pins.includes(t.id);
    const pin = btn([icon('pin'), pinned ? 'Unpin' : 'Pin to the screen'], () => { if (pinned) s.pins = s.pins.filter((x) => x !== t.id); else if (s.pins.length < 3) s.pins.push(t.id); else { a.sound('deny'); pin.lastChild!.textContent = 'Unpin one of your three first'; return; } a.sound('pin'); a.applySettings(); a.persist(); draw(); show(t); (info.querySelector('[data-pin]') as HTMLElement).focus(); }, '', { 'data-pin': 1 });
    info.replaceChildren(h('h2', null, t.name), h('div', { class: 'keys' }, keysFor(t, a.told)), h('div', { class: 'tip scroll' }, h('p', null, ...keyText(t.tip, a.told)), h('p', { class: 'needs' }, h('b', null, 'Needs: '), t.needs), t.group === 'Signature' ? h('p', null, FLOW_HELP) : ''), h('div', { class: 'facts' }, h('div', { class: 'line' }, h('span', { class: 'note' }, 'Worth'), h('b', null, `${num(t.pts)} points`)), h('div', { class: 'line' }, h('span', { class: 'note' }, 'Difficulty'), h('b', { 'aria-label': `${t.difficulty} of 5` }, [1, 2, 3, 4, 5].map((i) => h('span', { style: `color:${i <= t.difficulty ? 'var(--pink)' : 'rgba(21,25,61,.2)'}` }, icon('star'))))), h('div', { class: 'line' }, h('span', { class: 'note' }, 'You'), h('b', null, mine(t)))), h('div', { class: 'btns' }, btn('Try it', () => { if (a.depth > 1 && a.top?.name === 'book' && a.game.paused) a.quitTo({ trick: t.id }); else a.play({ trick: t.id }); }, 'main'), pin));
  };
  const draw = () => {
    const kids: Node[] = []; let g = ''; for (const t of TRICK_BOOK) { if (!keep(t)) continue; if (t.group !== g) { g = t.group; kids.push(h('h3', { class: 'group' }, g)); } kids.push(h('button', { class: 'row' + (t.id === cur ? ' on' : ''), 'data-row': t.id, onfocus: () => { list.querySelector('.on')?.classList.remove('on'); (list.querySelector(`[data-row="${t.id}"]`) as HTMLElement).classList.add('on'); show(t); }, onclick: () => (info.querySelector('.main') as HTMLElement).focus() }, h('span', { class: 'tick', style: 'width:1.3rem' }, s.book[t.id] && icon('check')), h('b', { class: 'grow' }, t.name), s.pins.includes(t.id) && icon('pin'), h('span', null, num(t.pts)))); }
    if (!kids.length) kids.push(h('p', { style: 'padding:1rem' }, 'Nothing matches. Clear the search or pick All.')); const y = list.scrollTop; list.replaceChildren(...kids); list.scrollTop = y; const n = TRICK_BOOK.filter((t) => s.book[t.id]).length; count.textContent = `${n} of ${TRICK_BOOK.length} landed`;
  };
  const find = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search tricks', value: query, oninput: () => { query = find.value; const on = TRICK_BOOK.find((t) => t.id === cur), first = TRICK_BOOK.find(keep); if (first && !(on && keep(on))) show(first); draw(); } }) as HTMLInputElement;
  const chips = h('div', { class: 'tm-tabs' }), chip = () => chips.replaceChildren(...FILTERS.map(([id, n]) => h('button', { 'aria-selected': String(filter === id), 'data-f': id, onclick: () => { filter = id; chip(); draw(); (chips.querySelector(`[data-f="${id}"]`) as HTMLElement).focus(); } }, n))); chip(); draw(); show(TRICK_BOOK.find((t) => t.id === cur)!);
  const el = h('div', { class: 'page book' }, h('header', null, h('h1', null, 'Trick Book'), count), purse(s.bucks), h('div', { class: 'body' }, h('div', { class: 'list tm-panel' }, h('div', { class: 'find' }, find), chips, list), h('div', { class: 'gap', style: 'flex:1' }), h('div', { class: 'side' }, info, a.depth < 2 && !a.game.paused && h('div', { style: 'margin-top:.4rem;text-align:right' }, btn('Play the tutorial', () => a.play({ tutorial: true }))))), foot(['↑ ↓', 'Browse'], ['Q E', 'Next group'], ['→', 'Keys and buttons'], ['/', 'Search'], ['Esc', 'Back']));
  return { el, name: 'book', first: (list.querySelector(`[data-row="${cur}"]`) as HTMLElement) ?? find, back: () => a.back(), closed: () => { clearTimeout(t0); void a.demo.close(); }, key: (e) => { if (e.code === 'Slash' && document.activeElement !== find) { find.focus(); return true; } if (e.code === 'ArrowRight' && list.contains(document.activeElement)) { (info.querySelector('.main') as HTMLElement).focus(); return true; } if (e.code === 'ArrowLeft' && info.contains(document.activeElement) && document.activeElement === info.querySelector('.main')) { ((list.querySelector(`[data-row="${cur}"]`) as HTMLElement) ?? find).focus(); return true; } return false; } };
}
