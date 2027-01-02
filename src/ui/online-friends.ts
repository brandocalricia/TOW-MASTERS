// The Friends panel at the side: news and party on top, friends below, messages beside them. It opens over any page and over a ride.
import { h, fill, type Kid } from './dom.ts';
import { btn } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import type { Friend, Notice, Person } from '../net/lobby.ts';
import { LIMIT } from '../net/lobby.ts';
import { MAPS } from '../data/maps.ts';
import { mapOpen } from '../game/progress.ts';
import { num } from './dom.ts';
import { copyBtn, dot, face, field, gate, groups, isBlocked, moon, painter, partyOf, person, rideOf, seen, who } from './online-kit.ts';
import { called, css } from '../game/netplay.ts';
import { ask, menu } from './screens.ts';
import { online } from './online-play.ts';

/** Requests, invites and unread messages, for the number on the button. */
export const waiting = (a: App) => { const m = a.net.on.me; return m ? m.notices.length + m.friends.reduce((n, f) => n + f.unread, 0) + (a.net.on.party ? a.net.unreadChat : 0) : 0; };
/** The button that opens the panel, with its number. It keeps itself up to date while it is on the page. */
export function friendsBtn(a: App, cls: string): { el: HTMLElement; off: () => void } {
  const n = h('span', { class: 'count' }), about = h('span', { class: 'about' }), still = moon(), el = h('button', { class: cls, 'data-go': 'friends', onclick: () => friends(a) }, h('b', null, 'Friends'), still, about, n);
  const draw = () => { still.style.display = a.v.quiet ? '' : 'none'; const w = waiting(a), up = a.net.on.me?.friends.filter((f) => f.state !== 'off').length ?? 0; n.textContent = w ? String(Math.min(99, w)) : ''; n.style.display = w ? '' : 'none'; const seek = a.net.searching; about.textContent = seek ? 'Looking for riders' : up ? `${up} online` : ''; about.style.display = seek || up ? '' : 'none'; }; draw(); return { el, off: a.net.listen({ change: draw, chat: draw }) };
}
export const friends = (a: App) => gate(a, () => a.over(panel));

/** Goes to the page for riding together, from wherever this was asked. During a ride alone only the party is joined; the page waits. */
export function openOnline(a: App) { if (a.state === 'run' || a.state === 'loading') return; while (a.top?.el.classList.contains('dialog') && a.depth > 1) a.dropBox(); if (a.top?.name === 'online') { a.net.nudge(); return; } if (a.depth) a.go('online', online); else a.toMenu(online); }
/** Joins a party by its code. If they are riding right now, this player watches until they are done. */
export function join(a: App, code: string) {
  gate(a, () => { void (async () => {
    const c = code.trim().toUpperCase(); if (!/^[A-Z]{5}$/.test(c)) { a.notices.say('A party code has five letters.', true); return; } if (a.net.on.party?.code === c) { openOnline(a); return; } if (a.net.on.match && a.net.on.match.phase !== 'end') { a.notices.say('You are in a ride with others. Leave it first, then you can join.', true); return; }
    const r = await a.net.on.look(c); if (!r.ok) { a.notices.say(r.text!, true); return; } const busy = r.ok.phase === 'ride' || r.ok.phase === 'load' || r.ok.phase === 'vote'; if (busy && !r.ok.watch) { a.notices.say('They are riding, and this ride cannot be watched. Try again when it is over.', true); return; }
    if (a.net.on.match) { if (a.net.on.match.code === c) { a.notices.say('You are both in this ride already.', false); return; } a.net.alone = false; a.net.on.leave('match'); } /* from the results of a public ride straight to the friend */
    a.net.on.join(c, busy); if (busy) a.notices.say('They are riding right now. You watch until it is over.', false); openOnline(a);
  })(); });
}
/** Watches a friend's ride, always from the bank and never as a rider. A ride of one's own ends first. */
export function watchRide(a: App, f: { id: string; name: string }, code: string) {
  const n = a.net, go = async () => { const r = await n.on.look(code), ph = r.ok?.phase; if (!r.ok) { a.notices.say(r.text!, true); return; } if (!r.ok.watch) { a.notices.say('This ride cannot be watched.', true); return; } if (ph !== 'ride' && ph !== 'load' && ph !== 'vote') { a.notices.say(`${f.name} is between two rides. Try again in a moment.`, false); return; } n.watchRide(code, f.id); };
  gate(a, () => { if (n.slot >= 0 && (a.game.net || ['loading', 'ready', 'riding'].includes(n.stage))) { a.notices.say('Leave the shared ride first. Then you can watch.', true); return; } if (!a.game.net && (a.state === 'run' || a.state === 'paused')) a.over(ask('End this run?', 'Your points so far are banked and paid.', 'End it and watch', () => { a.dropBox(); void go(); })); else void go(); });
}
/** Asks a friend into the party, and makes one first if there is none. */
export async function invite(a: App, id: string) { const p = a.net.on.party, code = p ? p.code : await a.net.on.newParty(); if (code && !a.net.on.tell({ t: 'invite', to: id, code })) a.notices.say('Not connected right now. Try again in a moment.', true); }
/** A dare is ridden alone, so not out of a shared ride. Says so. */
const shared = (a: App) => { const on = !!a.game.net || ['loading', 'ready', 'riding'].includes(a.net.stage); if (on) a.notices.say('Leave the shared ride first. The dare waits under Friends.', true); return on; };
/** Rides alone on the same water a friend had. */
export function rideDare(a: App, n: Notice) { const r = n.run!; if (shared(a)) return; if (!mapOpen(a.save, r.map)) { a.notices.say(`Open ${MAPS[r.map].name} first. Goals shows how.`, true); return; } a.net.on.tell({ t: 'dismiss', n: n.n }); while (a.top?.el.classList.contains('dialog') && a.depth > 1) a.dropBox(); const run = { dare: { ...r, from: n.from } }; if (a.state === 'paused' || a.state === 'run') a.quitTo(run); else a.play(run); }
export const noticeText = (n: Notice): Kid[] => [h('b', null, n.from.name), n.kind === 'request' ? ' wants to be friends.' : n.kind === 'invite' ? ' invites you to ride along.' : ` dares you to beat ${num(n.run!.score)} on ${MAPS[n.run!.map]?.name ?? 'the water'}.`];
export function noticeButtons(a: App, n: Notice, done: () => void = () => {}): HTMLElement[] {
  const no = (t: string, m: () => void) => btn(t, () => { done(); m(); }, 'small', { 'data-go': `no${n.n}` }), yes = (t: string, m: () => void) => btn(t, () => { done(); m(); }, 'small yes', { 'data-go': `yes${n.n}` }), tell = (m: Parameters<typeof a.net.on.tell>[0]) => { a.net.on.tell(m); };
  if (n.kind === 'request') return [yes('Accept', () => tell({ t: 'answer', n: n.n, yes: true })), no('Not now', () => tell({ t: 'answer', n: n.n, yes: false }))];
  if (n.kind === 'invite') return [yes('Join', () => { tell({ t: 'dismiss', n: n.n }); join(a, n.code ?? ''); }), no('Not now', () => tell({ t: 'dismiss', n: n.n }))];
  return [yes('Ride it', () => { if (shared(a)) return; if (a.state === 'run' || a.state === 'paused') a.over(ask('End this run?', 'Your points so far are banked and paid.', 'End it and ride', () => { a.dropBox(); rideDare(a, n); })); else rideDare(a, n); }), no('Not now', () => tell({ t: 'dismiss', n: n.n }))];
}

const time = (at: number) => { const d = new Date(at), t = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; return Date.now() - at < 72e6 && d.getDate() === new Date().getDate() ? t : `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]} ${d.getDate()}, ${t}`; };
/** One conversation: a friend's by id, or the party's. */
export class Talk {
  readonly log = h('div', { class: 'log scroll', tabindex: '-1', role: 'log' }); readonly input: HTMLInputElement; readonly el: HTMLElement; private key = ''; private readonly a: App;
  constructor(a: App) { this.a = a; const send = btn('Send', () => this.send(), 'small', { 'data-go': 'send' }); this.input = field('Message', 'Write a message', LIMIT.text, () => this.send(), { 'data-go': 'write' }); this.el = h('div', { class: 'talk' }, this.log, h('div', { class: 'write' }, this.input, send)); }
  show(key: string, name: string) {
    const n = this.a.net; if (key !== this.key) { this.key = key; this.input.value = ''; this.input.maxLength = key === 'party' ? LIMIT.chat : LIMIT.text; this.input.placeholder = key === 'party' ? 'Write to the party' : `Write to ${name}`; if (key !== 'party' && !n.older.has(key)) { n.older.set(key, false); n.on.tell({ t: 'history', with: key }); } }
    this.draw(); if (key === 'party') n.chatSeen(); else n.on.read(key);
  }
  draw() {
    const n = this.a.net, box = this.log, low = box.scrollHeight - box.scrollTop - box.clientHeight < 60, k = this.key; if (!k) return; let day = 0;
    if (k === 'party') fill(box, n.chat.length ? n.chat.map((l) => h('div', { class: 'msg' + (l.mine ? ' mine' : '') }, !l.mine && h('small', null, l.from), h('p', null, l.text))) : h('p', { class: 'none' }, 'Nothing said yet. Only the party reads this.'));
    else { const l = n.thread(k), last = l.at(-1); fill(box, n.older.get(k) && l.length > 0 && btn('Older messages', () => { n.on.tell({ t: 'history', with: k, before: l[0].n }); }, 'small', { 'data-go': 'older' }), l.length ? l.map((m) => { const gap = m.at - day > 36e5; day = m.at; return [gap && h('small', { class: 'when' }, time(m.at)), h('div', { class: 'msg' + (m.mine ? ' mine' : '') }, h('p', null, m.text), m === last && m.mine && h('small', null, m.seen ? 'Seen' : 'Sent'))]; }) : h('p', { class: 'none' }, 'Nothing said yet. Messages are kept for 30 days.')); }
    if (low) box.scrollTop = box.scrollHeight;
  }
  /** Where the reader was: the page around it is rebuilt now and then, and that would throw it back to the oldest line. */
  place(): number { const b = this.log; return b.scrollHeight - b.scrollTop - b.clientHeight < 60 ? 1e9 : b.scrollTop; }
  to(at: number) { this.log.scrollTop = at; }
  private said: number[] = [];
  private send() { const t = this.input.value.trim(), n = this.a.net; if (!t) return; const now = Date.now(); this.said = this.said.filter((x) => now - x < 10_500); if (this.said.length >= LIMIT.rate) { this.a.notices.say('Slow down a little. Your message is still here.', true); return; } if (!(this.key === 'party' ? n.on.act({ t: 'chat', text: t }) : n.on.tell({ t: 'say', to: this.key, text: t }))) { this.a.notices.say('Not connected right now. Your message is still here.', true); return; } this.said.push(now); this.input.value = ''; this.log.scrollTop = this.log.scrollHeight; }
}

/** Who was looked at last: a friend's id, or 'party'. */
let sel = ''; const sentTo = new Set<string>();
export function panel(a: App): Screen {
  const n = a.net, on = n.on, left = h('div', { class: 'names' }), head = h('div', { class: 'thead' }), talk = new Talk(a), right = h('div', { class: 'side2' }, head, talk.el), msg = h('span', { class: 'link' });
  const add = field('Add a friend', 'Add by name#number', 24, () => plus(), { 'data-go': 'addname' }), plus = () => { const w = add.value.trim(); if (!w) return; if (!/^.+#\d{4,6}$/.test(w)) { a.notices.say('Type the name with its number, like Ana#4821.', true); return; } if (on.tell({ t: 'add', who: w })) add.value = ''; else a.notices.say('Not connected right now. Try again in a moment.', true); };
  const pal = () => on.me?.friends.find((f) => f.id === sel), pick = (id: string) => { sel = id; a.sound('tab'); draw(true); talk.input.focus({ preventScroll: true }); };
  const frow = (f: Friend) => { const code = rideOf(a, f), can = partyOf(a, f); return h('div', { class: 'frow' + (sel === f.id ? ' on' : '') + (f.state === 'off' ? ' away' : '') }, h('button', { class: 'one', 'data-go': 'f' + f.id, 'data-hover': 'no', onclick: () => pick(f.id) }, h('i', { class: 'state ' + f.state }), h('span', { class: 'grow' }, h('b', null, f.name), h('small', null, f.last && f.state === 'off' ? f.last.text : seen(f))), f.unread > 0 && h('span', { class: 'count' }, String(f.unread))), code ? btn('Watch', () => watchRide(a, f, code), 'small', { 'data-go': 'w' + f.id }) : can ? btn('Join', () => join(a, can), 'small', { 'data-go': 'j' + f.id }) : f.state !== 'off' && !on.party?.seats.some((s) => s.id === f.id) && btn('Invite', () => void invite(a, f.id), 'small', { 'data-go': 'i' + f.id })); };
  const list = painter(left, () => [on.me?.friends, on.me?.notices, on.party?.seats.map((s) => [s.id, s.here, s.ready]), on.party?.code, on.match?.code, on.party?.host, sel, n.unreadChat, n.searching, a.v.quiet], () => {
    const me = on.me, p = on.party, order = { riding: 0, on: 0, off: 1 }, fr = [...(me?.friends ?? [])].sort((x, y) => order[x.state] - order[y.state] || y.unread - x.unread || x.name.localeCompare(y.name)), recent = n.recent().filter((r) => !me?.friends.some((f) => f.id === r.id) && !me?.blocked.some((f) => f.id === r.id) && r.id !== me?.id).slice(0, 6);
    fill(left, h('div', { class: 'scroll', 'data-keep': 'names' },
      !!a.v.quiet && h('div', { class: 'quietly' }, moon(), h('span', { class: 'grow' }, 'Do not disturb is on. News only waits here.'), btn('Turn off', () => { a.sound('toggle'); a.set('quiet', false); }, 'small', { 'data-go': 'loud' })),
      me && me.notices.length > 0 && h('section', { class: 'news' }, me.notices.map((x) => h('div', { class: 'item' }, h('p', null, noticeText(x)), h('div', { class: 'btns' }, noticeButtons(a, x))))),
      h('section', null, h('h3', null, 'Party'), p && !n.alone ? [h('div', { class: 'pals' }, p.seats.map((s) => h('span', { class: s.here ? '' : 'away', title: called(s) }, face(s.kit.look, s.slot), h('small', null, s.name), s.bot && h('small', { class: 'tag' }, '(bot)')))), h('div', { class: 'btns' }, btn('Open the party', () => openOnline(a), 'small yes', { 'data-go': 'party' }), h('button', { class: 'tm-btn small' + (sel === 'party' ? ' on' : ''), 'data-go': 'chat', onclick: () => pick('party') }, 'Party chat', n.unreadChat > 0 && h('span', { class: 'count' }, String(n.unreadChat))), copyBtn('Copy link', () => n.link(), 'small', { 'data-go': 'link' }))] : [h('p', { class: 'dim' }, 'Up to four of you ride the same water, each behind your own boat.'), btn('Ride together', () => { if (a.state === 'run' || a.game.net) { a.notices.say('Finish this ride first. Then you can ride together.', true); return; } openOnline(a); const at = () => { const b = a.top?.name === 'online' && a.top.el.querySelector<HTMLElement>('[data-go=make]'); if (b) a.nav.focus(b); }; at(); setTimeout(at, 700); }, 'small yes', { 'data-go': 'party' })]),
      h('section', null, h('h3', null, 'Friends'), fr.length ? fr.map(frow) : h('p', { class: 'dim' }, 'Nobody here yet. Send somebody your friend link from the top, or add them by name and number below.')),
      recent.length > 0 && h('section', null, h('h3', null, 'Rode with you'), recent.map((r) => h('div', { class: 'frow' }, h('button', { class: 'one', 'data-go': 'r' + r.id, 'data-hover': 'no', onclick: () => a.over(person(r)) }, h('span', { class: 'grow' }, h('b', null, r.name), h('small', null, '#' + r.tag))), !isBlocked(a, r.id) && (sentTo.has(r.id) ? h('small', null, 'Asked') : btn('Add', () => { if (on.tell({ t: 'add', who: r.id })) { sentTo.add(r.id); draw(true); } }, 'small', { 'data-go': 'a' + r.id })))))));
  });
  const heads = painter(head, () => [sel, pal()?.name, pal()?.state, pal()?.party, on.party?.code], () => { const f = pal(); if (sel === 'party' && on.party) fill(head, h('b', { class: 'grow' }, 'Party chat')); else if (f) fill(head, h('b', { class: 'grow' }, who(f)), h('small', null, seen(f)), btn('More', () => a.over(person(f)), 'small', { 'data-go': 'more' })); else fill(head, h('b', { class: 'grow' }, 'Messages')); });
  const draw = (force = false) => {
    if (sel === 'party' && !on.party || sel !== 'party' && !pal()) sel = ''; if (!sel) sel = [...(on.me?.friends ?? [])].sort((x, y) => y.unread - x.unread || (y.last?.at ?? 0) - (x.last?.at ?? 0))[0]?.id ?? (on.party && !n.alone ? 'party' : '');
    list(force); heads(force); right.classList.toggle('empty', !sel); if (sel) talk.show(sel, pal()?.name ?? ''); const l = on.home.link; msg.textContent = l === 'open' ? '' : l === 'off' ? 'Not connected' : 'Connecting...';
    again.style.display = l === 'off' ? '' : 'none';
  };
  const again = btn('Try again', () => on.connect(), 'small', { 'data-go': 'again' }), acc = on.account, mine = () => `${(on.account ?? acc)?.name}#${(on.account ?? acc)?.tag}`, off = n.listen({ change: () => { const b = el.querySelector('[data-go=mytag]'); if (b && b.textContent !== 'Copied') b.textContent = mine(); draw(); }, note: () => talk.draw(), history: () => talk.draw(), chat: () => draw() });
  const el = h('div', { class: 'dialog friends' }, h('div', { class: 'tm-panel sheet' }, h('header', null, h('h2', null, 'Friends'), acc && copyBtn(`${acc.name}#${acc.tag}`, () => `${(on.account ?? acc).name}#${(on.account ?? acc).tag}`, 'small me', { title: 'Copy your name for a friend', 'data-go': 'mytag' }, mine), acc && copyBtn('Copy friend link', () => n.friendLink(), 'small', { title: 'Whoever opens it can ask to be your friend', 'data-go': 'friendlink' }), h('span', { class: 'grow' }), msg, again, btn('Your account', () => a.over(account), 'small', { 'data-go': 'account' }), btn('Close', () => a.back(), 'small', { 'data-go': 'close' })), h('div', { class: 'cols' }, h('div', { class: 'col' }, left, h('div', { class: 'write' }, add, btn('Add', plus, 'small', { 'data-go': 'add' }))), right)));
  el.addEventListener('pointerdown', (e) => { if (e.target === el) a.back(); }); on.connect(); a.notices.quiet(); draw(true); requestAnimationFrame(() => { talk.log.scrollTop = talk.log.scrollHeight; });
  return { el, name: 'friends', first: (left.querySelector('.news .yes') ?? (a.net.on.party ? left.querySelector('.frow [data-go^="i"]') : null) ?? left.querySelector('.frow .one') ?? left.querySelector('[data-go=party]')) as HTMLElement, back: () => a.back(), closed: off };
}

/** Deletes the account on the server, and forgets it here only once the server has answered by ending the line. */
function erase(a: App) {
  a.dropBox(); a.net.erasing = true; if (!a.net.on.tell({ t: 'erase' })) { a.net.erasing = false; a.notices.say('Not connected right now. Nothing was deleted.', true); return; }
  const t0 = Date.now(), t = window.setInterval(() => { const gone = a.net.on.home.link === 'off'; if (!gone && Date.now() - t0 < 8000) return; clearInterval(t); if (!gone) { a.net.erasing = false; a.notices.say('The server did not answer. Look again in a moment whether your account is still there.', true); return; } a.net.signOut(); while (a.top?.el.classList.contains('dialog') && a.depth > 1) a.dropBox(); a.notices.say('Your account is deleted.', false); setTimeout(() => a.nav.refocus(), 0); }, 100);
}
/** Everything about the own account in one box. */
export function account(a: App): Screen {
  const on = a.net.on, el = h('div', { class: 'tm-panel account' }), acc = on.account!, name = field('Your name', 'Your name', 16, () => rename(), { 'data-go': 'myname' }), rename = () => { const v = name.value.trim(); if (!v || v === on.me?.name) { a.notices.say('That is your name already.', false); return; } if (!on.tell({ t: 'set', name: v })) { a.notices.say('Not connected right now. Try again in a moment.', true); return; } asked = true; }; let asked = false, was = acc.name; name.value = acc.name; let shown = false; const tag = h('span', { class: 'tag' }, '#' + acc.tag);
  const body = h('div', { class: 'scroll', 'data-keep': 'acc' }), sw = (id: 'hide' | 'private' | 'requests' | 'open', t: string, say: string) => { const m = on.me, v = id === 'requests' ? m?.requests === 'all' : !!m?.[id]; return h('button', { class: 'row', 'data-go': id, 'aria-pressed': String(v), onclick: () => { on.tell(id === 'requests' ? { t: 'set', requests: v ? 'none' : 'all' } : { t: 'set', [id]: !v }); a.sound('toggle'); } }, h('span', { class: 'grow' }, h('b', null, t), h('small', null, say)), h('span', { class: 'switch' + (v ? ' on' : '') })); };
  const quiet = () => h('button', { class: 'row', 'data-go': 'quiet', 'aria-pressed': String(!!a.v.quiet), onclick: () => { a.sound('toggle'); a.set('quiet', !a.v.quiet); } }, h('span', { class: 'grow' }, h('b', null, 'Do not disturb'), h('small', null, 'No news, invites or chat pop up or make a sound. The Friends button still counts.')), h('span', { class: 'switch' + (a.v.quiet ? ' on' : '') }));
  const draw = painter(body, () => [on.me, on.account?.name, shown, on.home.link, a.v.quiet], () => {
    const m = on.me; if (on.account && on.account.name !== was) { was = on.account.name; if (asked) a.notices.say(`You are ${was}#${on.account.tag} from now on.`, false); asked = false; name.value = was; } tag.textContent = '#' + (on.account ?? acc).tag; fill(body, quiet(), sw('requests', 'Anyone may ask to be friends', 'Off: only you can ask others.'), sw('open', 'Friends may join my party', 'Off: they need an invite or the code.'), sw('hide', 'Look away', 'Friends see you as away, even while you ride.'), sw('private', 'Nobody may watch me', 'Rides you are in cannot be watched.'),
      h('h3', null, 'Recovery code'), h('p', null, 'The only way back to this account on another computer.'), h('div', { class: 'btns' }, shown ? [h('code', null, groups(on.account?.recover ?? '')), copyBtn('Copy', () => `${(on.account ?? acc).name}#${(on.account ?? acc).tag} ${groups(on.account?.recover ?? '')}`, 'small', { 'data-go': 'copycode' })] : btn('Show the code', () => { shown = true; draw(); body.querySelector<HTMLElement>('[data-go=copycode]')?.focus({ preventScroll: true }); }, 'small', { 'data-go': 'show' })),
      m && m.played > 0 && h('p', null, `Rides online: ${num(m.played)}. Won: ${num(m.wins)}.`), h('h3', null, 'Blocked'), m?.blocked.length ? m.blocked.map((p: Person) => h('div', { class: 'frow' }, h('span', { class: 'one' }, who(p)), btn('Unblock', () => { on.tell({ t: 'block', id: p.id, on: false }); }, 'small', { 'data-go': 'u' + p.id }))) : h('p', { class: 'dim' }, 'Nobody.'),
      h('div', { class: 'btns' }, btn('Sign out here', () => a.over(ask('Sign out on this computer?', 'Your name, friends and messages stay safe, but only the recovery code brings them back here. Have you kept it?', 'Sign out', () => { a.net.signOut(); a.dropBox(); a.dropBox(); a.back(); })), 'small danger', { 'data-go': 'out' }), btn('Delete my account', () => a.over(ask('Delete your account?', 'Your name, friends, messages and online scores are deleted for good. Reports are kept for up to 180 days. What you own in the game stays.', 'Go on', () => { a.dropBox(); a.over(ask('Really delete it?', 'This cannot be undone. The recovery code will not bring it back either.', 'Delete it for good', () => erase(a))); })), 'small danger', { 'data-go': 'erase' })));
  });
  el.append(h('h2', null, 'Your account'), h('div', { class: 'write' }, name, tag, btn('Rename', rename, 'small', { 'data-go': 'rename' })), body, h('div', { class: 'btns' }, btn('Done', () => a.back(), 'main', { 'data-go': 'done' }))); draw();
  return { el: h('div', { class: 'dialog' }, el), name: 'account', first: body.querySelector('button') as HTMLElement, back: () => a.back(), closed: a.net.listen({ change: () => draw() }) };
}
void dot; void css; void menu;
