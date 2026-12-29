// The table of a shared ride: four lines that slide to their places. Used by the riding display, its editor and the settings.
import { h, num, Txt } from './dom.ts';

export const nth = (n: number) => n + (['th', 'st', 'nd', 'rd'][n] ?? 'th') , mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, H = 1.9;
interface RowEl { el: HTMLElement; place: Txt; name: Txt; mark: Txt; score: Txt; plus: Txt; dot: HTMLElement; at: number }
/** Four lines that slide to their places. */
export class Table {
  readonly el: HTMLElement; readonly rows: RowEl[] = []; private readonly head = new Txt(h('div', { class: 'time' })); private readonly gap = new Txt(h('div', { class: 'gapline' })); private readonly list = h('div', { class: 'rows' }); private n = -1;
  constructor(pick: (slot: number) => void = () => {}) {
    for (let i = 0; i < 4; i++) { const s = (c: string) => new Txt(h('span', { class: c })), r = { place: s('pl'), name: s('nm'), mark: s('mk'), score: s('sc'), plus: s('pp'), dot: h('i'), at: -1 }, el = h('div', { class: 'r', onclick: () => pick(i) }, r.place.el, r.dot, r.name.el, r.mark.el, r.plus.el, r.score.el); el.style.display = 'none'; this.rows.push({ el, ...r }); this.list.append(el); }
    this.el = h('div', { class: 'livetable' }, this.head.el, this.list, this.gap.el);
  }
  set(head: string, l: { slot: number; place: string; name: string; /** never cut off, unlike a long name */ mark?: string; colour: string; score: string; plus: string; me: boolean; out: boolean; on: boolean }[], gap: string) {
    this.head.set(head); this.gap.set(gap); if (l.length !== this.n) { this.n = l.length; this.list.style.height = `${l.length * H}rem`; }
    for (let s = 0; s < 4; s++) { const r = this.rows[s], i = l.findIndex((x) => x.slot === s), x = l[i]; if (!x) { if (r.at >= 0) { r.el.style.display = 'none'; r.at = -1; } continue; } if (r.at !== i) { if (r.at < 0) r.el.style.display = ''; r.at = i; r.el.style.transform = `translateY(${i * H}rem)`; } r.el.className = 'r' + (x.me ? ' me' : '') + (x.out ? ' out' : '') + (x.on ? ' on' : ''); r.place.set(x.place); r.name.set(x.name); r.mark.set(x.mark ?? ''); r.score.set(x.score); r.plus.set(x.plus); if (r.dot.style.background !== x.colour) r.dot.style.background = x.colour; }
  }
  /** For the editor and the settings. */
  sample() { this.set('1:24', [['Ana', 48250, '#3d7dff', 1240], ['You', 41900, '#ffe14a', 0], ['Bo Splash', 30110, '#ff6a3d', 0]].map(([n, p, c, q], i) => ({ slot: i, place: String(i + 1), name: n as string, colour: c as string, score: num(p as number), plus: q ? `+${num(q as number)}` : '', me: i === 1, out: false, on: false })), ''); }
}

