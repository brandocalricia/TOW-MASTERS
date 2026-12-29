// What a shared ride shows on top of the picture: the count to the start, the table, the time left, and short news about the others.
import { h, num, Txt } from './dom.ts';
import type { App } from '../game/app.ts';

interface RowEl { el: HTMLElement; place: Txt; name: Txt; score: Txt; plus: Txt; dot: HTMLElement }
export class LiveBoard {
  readonly root = h('div', { class: 'live', style: 'display:none', 'aria-hidden': 'true' }); private readonly a: App; private readonly rows: RowEl[] = []; private readonly time = new Txt(h('div', { class: 'time' })); private readonly gap = new Txt(h('div', { class: 'gap' })); private readonly big = new Txt(h('div', { class: 'count' })); private readonly news = h('div', { class: 'news' }); private t = 0; private off: (() => void) | null = null;
  constructor(a: App) {
    this.a = a; const t = h('div', { class: 'table' }, this.time.el); for (let i = 0; i < 4; i++) { const s = () => new Txt(h('span')), r = { place: s(), name: s(), score: s(), plus: s(), dot: h('i') }, el = h('div', { class: 'r' }, r.place.el, r.dot, r.name.el, r.plus.el, r.score.el); this.rows.push({ el, ...r }); t.append(el); } t.append(this.gap.el); this.root.append(t, this.big.el, this.news);
  }
  show() { this.root.style.display = ''; this.t = 0; this.news.replaceChildren(); this.off?.(); const name = (s: number) => this.a.net.room?.seats.find((x) => x.slot === s)?.name ?? '', say = (t: string) => { const e = h('div', null, t); this.news.append(e); while (this.news.children.length > 3) this.news.firstChild!.remove(); setTimeout(() => e.remove(), 3500); };
    this.off = this.a.net.listen({ trick: (s, n, p) => { if (s !== this.a.net.slot) say(`${name(s)}: ${n} +${num(p)}`); }, out: (s, left) => say(`${name(s)} is out, ${left} left`), emote: (s, n) => say(`${name(s)}: ${['Nice!', 'Wow!', 'Oops', 'Again?', 'Good ride', 'Catch me'][n] ?? ''}`) }); }
  hide() { this.root.style.display = 'none'; this.off?.(); this.off = null; }
  tick(dt: number) {
    const n = this.a.net, c = n.countdown; this.big.set(c > 0 ? String(Math.ceil(c)) : ''); if ((this.t -= dt) > 0) return; this.t = 0.2;
    const l = n.mode === 'free' ? [] : n.board(), left = n.left; this.time.set(left === null ? '' : `${Math.floor(Math.ceil(left) / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}`);
    this.rows.forEach((r, i) => { const x = l[i]; r.el.style.display = x ? '' : 'none'; if (!x) return; r.el.classList.toggle('me', x.me); r.el.classList.toggle('out', x.out); r.place.set(String(x.place)); r.name.set(x.name); r.dot.style.background = x.colour; r.score.set(num(x.score)); r.plus.set(x.plus ? `+${num(x.plus)}` : ''); });
    const me = l.find((x) => x.me), first = l[0], second = l[1]; this.gap.set(left !== null && left < 30 && me && first && second ? (me === first ? `${num(me.score - second.score)} ahead` : `${num(first.score - me.score)} behind`) : '');
  }
}
