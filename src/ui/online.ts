// The online pages around a shared ride: an invite by link, the vote for the map, the menu while everybody rides on, and the results.
import { h, fill, num, type Kid } from './dom.ts';
import { btn, foot, icon, purse } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { poster } from './posters.ts';
import { MAPS } from '../data/maps.ts';
import { EMOTES, type Challenge } from '../net/lobby.ts';
import type { Place } from '../net/match.ts';
import { called } from '../game/netplay.ts';
import { audio } from '../audio/audio.ts';
import { isBlocked, ADULT, box, copyBtn, face, gate, minutes, modeName, nth, painter, person, sheet, who } from './online-kit.ts';
import { friends, friendsBtn, join, openOnline } from './online-friends.ts';
import { online, seatSide } from './online-play.ts';
import { music } from './music.ts';
import { settings } from './settings.ts';
import { ask, voiceRows } from './screens.ts';
import { garage } from './garage.ts';
export { online };

export const invited = (code: string) => (a: App): Screen => { const yes = btn('Join', () => { a.dropBox(); a.net.wanted = ''; join(a, code); }, 'main', { 'data-go': 'join' }); return box('invited', sheet(h('h2', null, 'You are invited'), h('p', null, 'Somebody sent you the link to their party ', h('b', null, code), '. Up to four of you ride the same water together.'), h('p', { class: 'small' }, ADULT), h('div', { class: 'btns' }, btn('Not now', () => { a.net.wanted = ''; a.back(); }, '', { 'data-go': 'no' }), yes)), yes, () => a.back()); };

/** A friend link was opened: first a name of one's own if there is none, then the question. */
export function friendAsked(a: App) {
  const who = a.net.wantedFriend, done = () => { a.net.wantedFriend = ''; const u = new URL(location.href); u.searchParams.delete('friend'); history.replaceState(null, '', u); /* a reload does not ask again */ };
  const no = () => { done(); a.back(); }, add = (b: App): Screen => { const yes = btn('Add', () => { done(); b.back(); void b.net.addFriend(who); }, 'main', { 'data-go': 'addfriend' }); return box('befriend', sheet(h('h2', null, `Add ${who} as a friend?`), h('p', null, 'They get your request and can accept it. Friends see when you are online, write to each other and ride together.'), h('div', { class: 'btns' }, btn('Not now', no, '', { 'data-go': 'no' }), yes)), yes, no); };
  if (a.net.known) { a.over(add); return; } a.over(() => { const yes = btn('Go on', () => { a.dropBox(); gate(a, () => a.over(add)); }, 'main', { 'data-go': 'go' }); return box('befriend', sheet(h('h2', null, `${who} sent you a friend link`), h('p', null, 'Pick a name online first. It takes a moment and needs no email.'), h('p', { class: 'small' }, ADULT), h('div', { class: 'btns' }, btn('Not now', no, '', { 'data-go': 'no' }), yes)), yes, no); });
}

/** Seconds until a moment the server named. */
export const until = (a: App, at: number) => Math.max(0, Math.ceil((at - (a.net.on.clock.ready ? a.net.on.clock.now(performance.now()) : Date.now())) / 1000));

export function vote(a: App): Screen {
  let mine = -1; const row = h('div', { class: 'choices' }), left = h('b', { class: 'secs' }), sum = () => a.net.room?.vote, cards: { el: HTMLElement; n: HTMLElement }[] = [], maps = sum()?.maps ?? [];
  maps.forEach((m, i) => { const n = h('span', { class: 'votes' }), el = h('button', { class: 'choice tm-panel', 'data-go': 'vote' + i, 'aria-pressed': 'false', onclick: () => { if (a.net.slot < 0) { a.sound('deny'); return; } mine = i; a.net.on.act({ t: 'vote', map: i }); a.sound('stamp'); draw(); } }, poster(m, 560, 350), h('h2', null, MAPS[m].name), h('p', null, MAPS[m].tagline), n); cards.push({ el, n }); row.append(el); });
  const draw = () => { const v = sum(); if (v) cards.forEach((c, i) => { c.el.setAttribute('aria-pressed', String(i === mine)); const k = v.count[i] ?? 0; c.n.textContent = k ? `${k} ${k === 1 ? 'vote' : 'votes'}` : ''; }); }, tick = () => { const r = a.net.room; if (r?.until) left.textContent = `${until(a, r.until)} s`; }, t = window.setInterval(tick, 250), off = a.net.listen({ change: draw }); draw(); tick();
  return { el: h('div', { class: 'page vote scrim' }, h('header', null, h('h1', null, a.net.slot < 0 ? 'They pick the map' : 'Pick the map'), left), row, h('p', { class: 'under' }, a.net.slot < 0 ? 'You watch this one.' : 'Most votes win. You can change your mind until the time is up.'), foot(['← →', 'Look'], ...(a.net.slot < 0 ? [] : [['Enter', 'Vote'] as [string, string]]), ['Esc', 'Leave'])), name: 'vote', first: cards[0]?.el, back: () => a.over(ask('Leave this ride?', 'The others ride without you.', 'Leave', () => a.net.leave())), closed: () => { off(); clearInterval(t); } };
}

/** Six short things to say with one press, during a ride also with the keys 1 to 6. */
const emotes = (a: App, done: () => void) => h('div', { class: 'emotes', role: 'group', 'aria-label': 'Say something' }, EMOTES.map((t, i) => btn([h('span', { class: 'key' }, String(i + 1)), t], () => { a.net.on.act({ t: 'emote', n: i }); done(); }, 'small', { 'data-go': 'emote' + i })));
export function rideMenu(a: App): Screen {
  const n = a.net, row = (id: string, t: string, f: () => void) => h('button', { class: 'row', 'data-go': id, onclick: f }, h('b', null, t)), pal = friendsBtn(a, 'row'), free = n.mode === 'free', go = row('resume', n.watching ? 'Keep watching' : 'Keep riding', () => a.resume());
  return { name: 'ridemenu', key: (e) => { const i = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]; if (!i || n.slot < 0 || !EMOTES[+i - 1]) return false; n.on.act({ t: 'emote', n: +i - 1 }); a.resume(); return true; }, first: go, back: () => a.resume(), closed: pal.off, el: h('div', { class: 'pause net dialogless' }, h('div', { class: 'card tm-panel slap' }, h('h1', { style: 'margin:0 .8rem .3rem' }, 'Menu'), h('p', { class: 'goeson' }, 'The ride goes on behind this.'), go, pal.el, row('music', 'Music', () => a.go('music', music)), voiceRows(a), row('settings', 'Settings', () => a.go('settings', settings)),
    free && n.host && n.slot >= 0 && !n.on.match && row('stop', 'End the ride for everyone', () => { n.on.act({ t: 'stop' }); a.resume(); }), row('quit', n.slot < 0 ? 'Stop watching' : n.on.match ? 'Leave the ride' : 'Leave the ride and the party', () => n.leave()), n.slot >= 0 && emotes(a, () => a.resume())), foot(['↑ ↓', 'Move'], ['Enter', 'Choose'], ['Esc', n.watching ? 'Keep watching' : 'Keep riding'])) };
}

const heard = new WeakSet<object>();
export function results(a: App): Screen {
  const n = a.net, l = n.places ?? [], pay = n.pay, sides = n.sides, mode = n.mode, seats = new Map((n.room?.seats ?? []).map((s) => [s.slot, s])), slot = n.slot, mine = l.find((p) => p.slot === slot), pub = !!n.on.match, title = mode === 'free' ? 'Good ride' : !mine ? `${l[0] ? called(seats.get(l[0].slot) ?? l[0]) : 'Nobody'} won` : sides ? (mine.place === 1 ? (l.every((p) => p.place === 1) ? 'A draw' : 'Your side won') : 'Your side lost') : mine.place === 1 && l.length > 1 && l.some((p) => p !== mine && p.place === 1) ? 'A draw' : mine.place === 1 ? (l.length > 1 ? 'You won' : 'Well ridden') : `You came ${nth(mine.place)}`;
  a.stage.offset = 0; if (mine && pay && !heard.has(pay)) { heard.add(pay); setTimeout(() => audio.cue('payout'), 250); if (mine.place === 1 && l.length > 1) setTimeout(() => audio.cue('stamp'), 700); }
  const bar = h('div', { class: 'btns' }), wait = h('p', { class: 'note' }), asked = new Set<string>();
  const line = (p: Place) => { const s = seats.get(p.slot), other = s && !s.bot && p.slot !== slot, known = !!other && (n.on.me?.friends.some((f) => f.id === s.id) || asked.has(s.id) || isBlocked(a, s.id)); return h('tr', { class: (p.slot === slot ? 'you' : '') + (p.out ? ' out' : '') }, h('td', { class: 'place' }, mode === 'free' ? '' : String(p.place)), h('td', { class: 'nm' }, h('div', null, face(s?.kit.look, p.slot), other ? h('button', { class: 'name', 'data-go': 'n' + p.slot, onclick: () => a.over(person(s)) }, who(s)) : s ? who(s) : h('b', null, p.name), sides && h('small', { class: 'team', style: `background:${seatSide(p).color}` }, seatSide(p).name))), h('td', { class: 'pts' }, num(p.score)), h('td', null, p.bestTrick ? [p.bestTrick, h('small', null, ` ${num(p.bestTrickPts)}`)] : 'None'), h('td', null, num(p.bestCombo)), h('td', null, minutes(p.seconds), mode === 'last' && !p.out && h('small', null, ' still riding')), h('td', { class: 'act' }, other && !known && btn('Add friend', () => { if (!n.on.tell({ t: 'add', who: s.id })) { a.notices.say('Not connected right now. Try again in a moment.', true); return; } asked.add(s.id); table(true); }, 'small', { 'data-go': 'add' + p.slot }))); };
  const tb = h('div', { class: 'scroll', style: 'flex:1', 'data-keep': 'rows' }), table = painter(tb, () => [n.on.me?.friends.map((f) => f.id), n.on.me?.blocked.map((f) => f.id), [...asked]], () => fill(tb, h('table', null, h('thead', null, h('tr', null, ['', 'Rider', 'Points', 'Best trick', 'Longest combo', 'Time', ''].map((t) => h('th', null, t)))), h('tbody', null, l.map(line)))));
  const leave = () => { n.leave(); a.toMenu(); }, onlineAgain = () => { const m = mode, t = !!sides; a.toMenu(online); void n.playNow(m, t); };
  const act = painter(bar, () => { const r = n.room; return [r?.phase, r?.host, r?.open, r?.seats.map((s) => [s.id, s.ready, s.here]), !!n.on.match]; }, () => {
    const r = n.room, me = r?.seats.find((s) => s.slot === n.slot), b: Kid[] = [];
    if (pub && n.on.match && me) b.push(btn(me.ready ? 'Waiting for the others' : 'Ride again', () => { if (!me.ready) n.on.act({ t: 'again' }); }, 'main' + (me.ready ? ' done' : ''), { 'data-go': 'again' })); else if (pub && r && !r.open) b.push(btn('Join this party', () => { const c = r.code; n.leave(); join(a, c); }, 'main', { 'data-go': 'again' })); /* watched the party of a friend */ else if (pub) b.push(btn('Find new riders', onlineAgain, 'main', { 'data-go': 'again' }));
    else if (r && n.host) b.push(btn('Ride again', () => { n.on.act({ t: 'start' }); }, 'main', { 'data-go': 'again' }), btn('Change map or rules', () => a.go('party', online), '', { 'data-go': 'party' })); else if (r && me) b.push(btn(me.ready ? 'Ready!' : 'Ready for more', () => { n.on.act({ t: 'ready', on: !me.ready }); }, 'main' + (me.ready ? ' done' : ''), { 'data-go': 'again' }), btn('The party', () => a.go('party', online), '', { 'data-go': 'party' })); else if (r) b.push(btn('The party', () => a.go('party', online), 'main', { 'data-go': 'party' })); else b.push(btn('Ride online', () => a.go('party', online), 'main', { 'data-go': 'party' }));
    b.push(btn('Garage', () => a.go('garage', garage, true), '', { 'data-go': 'garage' }), btn('Friends', () => friends(a), '', { 'data-go': 'friends' }), btn(pub || !r ? 'Leave' : 'Leave the party', leave, '', { 'data-go': 'leave' })); fill(bar, b); tick();
  });
  const tick = () => { const r = n.room, m = r?.seats.filter((s) => !s.bot && s.here) ?? []; wait.textContent = pub && n.on.match && r?.until ? `${m.filter((s) => s.ready).length} of ${m.length} want to ride again. ${until(a, r.until)} s left.` : !pub && r && n.searching ? 'Looking for other riders.' : !pub && r && !n.host ? `${r.seats.find((s) => s.id === r.host)?.name ?? 'The leader'} starts the next ride.` : ''; }, t = window.setInterval(tick, 500);
  table(true); act(true); const off = n.listen({ change: () => { table(); act(); tick(); } }), win = sides && mode === 'trick' ? h('p', { class: 'big' }, `${seatSide({ team: 0 }).name} ${num(sides[0])}, ${seatSide({ team: 1 }).name.toLowerCase()} ${num(sides[1])}.`) : null;
  return { el: h('div', { class: 'page netres' }, h('header', null, h('h1', null, title), h('span', { class: 'stamp big' }, `${modeName(mode)}, ${MAPS[a.game.opts.map].name}`)), purse(a.save.bucks), h('div', { class: 'body' }, h('div', { class: 'tm-panel places' }, win, tb, wait, bar),
    h('div', { class: 'tm-panel yellow pay' }, h('h2', null, 'Payslip'), h('div', { class: 'scroll', style: 'flex:1;margin-top:.5rem' }, pay && pay.lines.length ? pay.lines.map((x) => h('div', { class: 'line ' + x.kind }, h('b', null, x.label), h('span', { class: 'note' }, x.note), h('b', null, x.amount < 0 ? `−${num(-x.amount)}` : num(x.amount)))) : h('p', null, mode === 'free' ? 'Free rides are for fun and pay nothing.' : mine ? 'Nothing earned this time.' : 'You watched this one.')), pay && pay.lines.length > 0 && h('div', { class: 'total' }, h('h2', null, 'Total'), h('span', { class: 'bucks' }, icon('buck'), num(pay.total))))), foot(['← →', 'Move'], ['Enter', 'Choose'], ['Esc', 'Menu'])),
    name: 'netresults', first: bar.querySelector('button') as HTMLElement, back: () => { if (pub) n.leave(); a.toMenu(); }, closed: () => { off(); clearInterval(t); } };
}

// ---------- "Beat my run"
/** Sends the ride that just ended to a friend: same map, same water, same weather. */
export const dare = (run: Challenge) => (a: App): Screen => {
  const done = new Set<string>(), list = h('div', { class: 'scroll' }), draw = painter(list, () => [a.net.on.me?.friends.map((f) => f.id), [...done]], () => { const l = a.net.on.me?.friends ?? []; fill(list, l.length ? l.map((f) => h('div', { class: 'frow' }, h('span', { class: 'one' }, who(f)), done.has(f.id) ? h('span', { class: 'stamp' }, 'Sent') : btn('Dare', () => { if (a.net.on.tell({ t: 'dare', to: f.id, run })) { done.add(f.id); draw(); ok.focus(); } else a.notices.say('Not connected right now. Try again in a moment.', true); }, 'small', { 'data-go': 'd' + f.id }))) : h('p', null, 'You have no friends here yet. Send them your name: ', a.net.on.account && copyBtn(`${a.net.on.account.name}#${a.net.on.account.tag}`, () => `${a.net.on.account!.name}#${a.net.on.account!.tag}`, 'small', { 'data-go': 'tag' }))); }); draw(true);
  const ok = btn('Done', () => a.back(), 'main', { 'data-go': 'done' }), off = a.net.listen({ change: () => draw() }); return box('dare', sheet(h('h2', null, 'Beat my run'), h('p', null, `${num(run.score)} points on ${MAPS[run.map].name}. Your friend rides exactly the same water, whenever they like.`), list, h('div', { class: 'btns' }, ok)), list.querySelector('button') ?? ok, () => a.back(), off);
};
/** The button for it on the page after a ride alone, only for players who already ride online. */
export function dareBtn(a: App, score: number): Kid { const o = a.game.opts; return a.net.known && score > 0 && btn('Beat my run', () => gate(a, () => a.over(dare({ map: o.map, seed: o.seed, score: Math.round(score), weather: String(o.weather) }))), '', { 'data-go': 'dare' }); }
/** How a dare went, in one line. */
export function dareLine(a: App, score: number): Kid { const d = a.run.dare; return d && h('p', { class: 'why dare' }, score > d.score ? `You beat ${d.from.name} by ${num(score - d.score)} points.` : score === d.score ? `Exactly as many as ${d.from.name}.` : `${num(d.score - score)} points short of ${d.from.name}.`); }
void openOnline;
