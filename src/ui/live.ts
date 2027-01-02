// What a shared ride shows on top of the picture: the table with places and scores, the time left, the count to the start, and short news about the others.
// The table is a part of the riding display (hud.ts): it can be moved, sized and switched off like the rest.
import { h, num, Txt } from './dom.ts';
import type { App } from '../game/app.ts';
import { called, type Row } from '../game/netplay.ts';
import { Table, mmss, nth } from './online-table.ts';
import { EMOTES } from '../net/lobby.ts';
import { audio } from '../audio/audio.ts';

export class LiveBoard {
  readonly root = h('div', { class: 'netlay', style: 'display:none', 'aria-hidden': 'true' }); private readonly a: App; private readonly table: Table; private readonly spot: HTMLElement;
  private readonly big = new Txt(h('div', { class: 'count' })); private readonly under = new Txt(h('div', { class: 'under' })); private readonly look = h('div', { class: 'looks' }); private readonly lookAt = new Txt(h('b')); private readonly line = new Txt(h('div', { class: 'lostline' })); private readonly news = h('div', { class: 'news' });
  private t = 0; private off: (() => void) | null = null; private sec = -1; private note = 0; /** places of those who are out */ private readonly outs = new Map<number, number>(); private follows = -2;
  constructor(a: App) {
    this.a = a; this.table = new Table((s) => { if (a.net.watching) void a.net.watch(s); }); this.spot = a.hud.part('live'); this.spot.replaceChildren(this.table.el, this.news);
    this.look.append('Watching ', this.lookAt.el, this.others); this.root.append(this.big.el, this.under.el, this.look, this.line.el);
  }
  private name(s: number) { const x = this.a.net.room?.seats.find((q) => q.slot === s); return x ? called(x) : 'Somebody'; }
  private say(t: string, slot: number) { const e = h('div', null, h('i', { style: `background:${this.a.net.board().find((x) => x.slot === slot)?.colour ?? '#fff'}` }), h('span', null, t)); this.news.append(e); while (this.news.children.length > 3) this.news.firstChild!.remove(); setTimeout(() => e.remove(), 3500); }
  private shout(t: string, u: string, sec: number) { this.big.set(t); this.under.set(u); this.note = sec; }
  show() {
    this.root.style.display = ''; this.t = 0; this.sec = -1; this.note = 0; this.follows = -2; this.outs.clear(); this.big.set(''); this.under.set(''); this.line.set(''); this.news.replaceChildren(); this.off?.(); const n = this.a.net; this.spot.replaceChildren(this.table.el, this.news); /* the editor may have put its sample here */ this.spot.classList.add('on'); this.table.el.style.display = n.mode === 'free' ? 'none' : ''; this.a.hud.root.classList.add('online'); for (const r of this.table.rows) { r.at = -1; r.el.style.display = 'none'; } this.tick(0);
    this.off = n.listen({ trick: (s, t, p) => { if (s !== n.slot) this.say(`${this.name(s)} +${num(p)} ${t}`, s); }, emote: (s, k) => this.say(`${this.name(s)}: ${EMOTES[k] ?? ''}`, s), out: (s, left) => { this.outs.set(s, left + 1); if (s === n.slot) this.shout(`${nth(left + 1)} place`, left > 1 ? 'You are out. Now you watch the others.' : 'You are out.', 3.4); else this.say(`${this.name(s)} is out, ${left} still riding`, s); } });
  }
  hide() { this.root.style.display = 'none'; this.off?.(); this.off = null; this.spot.classList.remove('on', 'pick'); this.a.hud.root.classList.remove('online', 'watching'); }
  /** The start: a word first, then 3, 2, 1, Go, each with its sound. */
  private count(c: number, dt: number) {
    const s = c > 0 ? Math.ceil(c) : 0; if (s !== this.sec) { const was = this.sec; this.sec = s; if (s > 3) { this.big.set('Get ready'); this.under.set(this.a.net.mode === 'trick' ? 'Most points win' : this.a.net.mode === 'last' ? 'Do not fall' : ''); } else if (s > 0) { this.big.set(String(s)); this.under.set(''); audio.cue('countdown'); } else if (was > 0 && was < 3) /* not for somebody who comes to watch a ride under way */ { this.shout('Go', '', 0.9); audio.cue('go'); } else { this.big.set(''); this.under.set(''); } /* the page stood still over the count: its words must not stay */ }
    if (s === 0 && this.note > 0 && (this.note -= dt) <= 0) { this.big.set(''); this.under.set(''); }
  }
  private readonly others = h('span', null, h('span', { class: 'key' }, '←'), h('span', { class: 'key' }, '→'), h('small', null, 'somebody else'));
  tick(dt: number) {
    const n = this.a.net; this.count(n.countdown, dt); if ((this.t -= dt) > 0) return; this.t = 0.2;
    const cut = n.broken; this.line.set(cut > 700 ? `Connection lost. Your place is kept for ${Math.max(0, Math.ceil(30 - cut / 1000))} seconds.` : '');
    const w = n.watching, f = n.followed; if (w) this.others.style.display = n.board().length > 1 ? '' : 'none'; if (f !== this.follows) { this.follows = f; this.lookAt.set(f >= 0 ? this.name(f) : ''); this.look.classList.toggle('on', w && f >= 0); this.spot.classList.toggle('pick', w); this.a.hud.root.classList.toggle('watching', w); }
    if (n.mode === 'free') return; const l = n.board(), last = n.mode === 'last', left = n.left, sec = left === null ? 0 : Math.ceil(left);
    if (last) { l.sort((a, b) => Number(a.out) - Number(b.out) || (this.outs.get(a.slot) ?? 9) - (this.outs.get(b.slot) ?? 9) || a.slot - b.slot); /* who still rides keeps the same line */ const up = l.filter((x) => !x.out).length; this.table.set(up === 1 ? 'One still riding' : `${up} still riding`, l.map((x) => this.row(x, x.out ? '' : '', x.out ? (this.outs.has(x.slot) ? nth(this.outs.get(x.slot)!) : l.filter((y) => y.out && !this.outs.has(y.slot)).length === 1 ? nth(l.length) : 'Out') : 'Riding', this.withMe(x, l))), ''); return; }
    const me = l.find((x) => x.me), teams = !!n.room?.course?.teams, close = sec > 0 && sec <= 30 && me; let gap = '';
    if (teams) { const s = [0, 0]; for (const x of l) s[x.team] += x.score; const own = me?.team ?? 0; gap = close || !me ? (s[own] === s[1 - own] ? 'Both sides level' : me ? `Your side is ${num(Math.abs(s[own] - s[1 - own]))} ${s[own] > s[1 - own] ? 'ahead' : 'behind'}` : `${num(s[0])} against ${num(s[1])}`) : `${num(s[own])} against ${num(s[1 - own])}`; }
    else if (close && l.length > 1) { const other = l[0] === me ? l[1] : l[0], d = me.score - other.score; gap = d === 0 ? 'Level' : `${num(Math.abs(d))} ${d > 0 ? 'ahead' : 'behind'}`; }
    this.table.set(mmss(sec), l.map((x) => this.row(x, String(x.place), num(x.score), this.withMe(x, l))), gap); this.spot.classList.toggle('late', !!close);
  }
  private withMe(x: Row, l: Row[]): boolean { const me = l.find((y) => y.me); return !!this.a.net.room?.course?.teams && !!me && !x.me && x.team === me.team; }
  private row(x: Row, place: string, score: string, mate = false) { return { slot: x.slot, place, name: x.me ? 'You' : x.name, mark: x.me ? '' : !x.bot && !x.here ? 'gone' : mate ? (x.plus && !x.out ? '' : 'with you') /* room for the name */ : x.bot ? 'bot' : '', colour: x.colour, score, plus: x.plus && !x.out ? `+${num(x.plus)}` : '', me: x.me, out: x.out, on: this.follows === x.slot }; }
}
