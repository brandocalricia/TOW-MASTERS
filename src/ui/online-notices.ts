// Small news at the edge: a friend asks, somebody writes, an invite. During a ride only a line without buttons, away from the water.
import { h, type Kid } from './dom.ts';
import type { App } from '../game/app.ts';
import type { Notice } from '../net/lobby.ts';
import { noticeButtons, noticeText } from './online-friends.ts';

/** Do not disturb: friends, invites and chat neither show nor sound. Answers to what the player does (say) still come. */
export class Notices {
  readonly root = h('div', { class: 'newsbox', role: 'status' }); private readonly a: App; private readonly made = new Map<number, HTMLElement>();
  constructor(a: App) {
    this.a = a; a.net.listen({ say: (t, bad) => this.say(t, bad), notice: (n) => this.notice(n), change: () => this.clean(),
      note: (from, n) => { const f = a.net.on.me?.friends.find((x) => x.id === from); if (n.mine || !f || this.open || this.quietly) return; this.put([h('b', null, f.name), ' ', n.text.length > 60 ? n.text.slice(0, 57) + '...' : n.text], 5); a.sound('tab'); },
      chat: (l) => { if (l.mine || this.open || this.quietly || a.top?.name === 'online') return; this.put([h('b', null, l.from), ' ', l.text.length > 60 ? l.text.slice(0, 57) + '...' : l.text], 5); a.sound('tab'); } });
  }
  /** The panel shows all of this itself. */ private get open() { return this.a.top?.name === 'friends'; } private get quietly() { return !!this.a.v.quiet; } private get riding() { return this.a.state === 'run' && !this.a.depth; }
  private put(k: Kid[], sec: number, bad = false): HTMLElement { this.place(); const e = h('div', { class: 'item' + (bad ? ' bad' : '') + (this.riding ? ' slim' : '') }, k); this.root.append(e); while (this.root.children.length > 3) this.root.firstChild!.remove(); setTimeout(() => e.remove(), sec * 1000); return e; }
  /** Where they stand: under the Friends button in the menu, over the menu while the panel is open on the right. */
  private place() { const n = this.a.top?.name; this.root.className = 'newsbox' + (n === 'friends' ? ' left' : n === 'menu' ? ' high' : ''); }
  /** The panel opens and shows everything itself. */
  quiet() { this.root.replaceChildren(); this.made.clear(); }
  /** A short line for the player. */
  say(text: string, bad: boolean) { for (const x of [...this.root.children]) if (x.textContent === text) x.remove(); this.put([text], bad ? 6 : 4, bad); if (bad) this.a.sound('deny'); }
  private notice(n: Notice) {
    if (this.quietly) return; if (this.open) { this.a.sound('unlock'); return; } if (n.kind === 'invite' && n.code === this.a.net.on.party?.code) return; const slim = this.riding, e = this.put([h('p', null, noticeText(n)), slim ? h('small', null, 'It waits under Friends.') : h('div', { class: 'btns' }, noticeButtons(this.a, n, () => e.remove()))], slim ? 5 : 12); this.made.set(n.n, e); this.a.sound('unlock');
  }
  /** Answered somewhere else: the news goes too. */
  private clean() { this.place(); const l = this.a.net.on.me?.notices; if (l) for (const [n, e] of this.made) if (!l.some((x) => x.n === n)) { e.remove(); this.made.delete(n); } }
}
