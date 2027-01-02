// "Ride online": looking for others, making or joining a party, the party itself, and the boards.
import { h, fill, num, type Kid } from './dom.ts';
import { btn, foot, icon, stepRow, tabs } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { poster } from './posters.ts';
import { MAPS, MAP_ORDER, type MapId } from '../data/maps.ts';
import type { Mode } from '../net/match.ts';
import type { BoardRow, RoomState, Rules, Seat } from '../net/lobby.ts';
import { css } from '../game/netplay.ts';
import { ADULT, FACT, MODES, copyBtn, face, field, gate, gearLine, minutes, modeName, painter, person, who } from './online-kit.ts';
import { Talk, account, friends, friendsBtn, join } from './online-friends.ts';
import { garage } from './garage.ts';
import { character } from './character.ts';

/** Kept while the game is open, so asking again is one press. */
const last: { mode: Mode; teams: boolean } = { mode: 'trick', teams: false };
const SIDE = ['Blue side', 'Orange side'], sideCss = ['#7db4ff', '#ff9a3d'];

export function online(a: App): Screen {
  const n = a.net, on = n.on, body = h('div', { class: 'body' }), title = h('h1', null), tools = h('div', { class: 'tools' }), feet = foot(['↑ ↓ ← →', 'Move'], ['Enter', 'Choose'], ['Esc', 'Back']), talk = new Talk(a), pal = friendsBtn(a, 'friendsbtn');
  const code = field('Party code', 'ABCDE', 200, () => join(a, code.value), { class: 'code', 'data-go': 'code' }); code.addEventListener('input', () => { const link = /[?&]party=([a-z]{5})/i.exec(code.value); code.value = (link ? link[1] : code.value).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); /* a pasted link works too */ });
  const make = () => gate(a, () => { void on.newParty(); }), play = () => gate(a, () => { void n.playNow(last.mode, last.teams); });
  const pickMode = (cur: Mode, set: (m: Mode) => void) => h('div', { class: 'modes', role: 'group', 'aria-label': 'What to ride' }, MODES.map(([id, t, say]) => h('button', { class: 'mode', 'data-go': 'mode-' + id, 'aria-pressed': String(id === cur), onclick: () => { set(id); a.sound('toggle'); } }, h('b', null, t), h('span', null, say))));

  const start = (): Kid[] => [
    h('div', { class: 'tm-panel now' }, h('h2', null, 'Play now'), h('p', null, 'Rides you with people of about your level. Free places go to clearly marked bots.'), pickMode(last.mode, (m) => { last.mode = m; draw(true); }), last.mode !== 'free' && h('div', { class: 'two' }, [['Solo', false], ['2 against 2', true]].map(([t, v]) => btn(t as string, () => { last.teams = v as boolean; a.sound('toggle'); draw(true); }, 'pick', { 'aria-pressed': String(last.teams === v), 'data-go': 'teams' + v }))), h('div', { class: 'grow' }), btn('Find riders', play, 'main go', { 'data-go': 'find' })),
    h('div', { class: 'stackcol' }, h('div', { class: 'tm-panel yellow with' }, h('h2', null, 'Ride with friends'), h('p', null, 'Up to four of you. You choose the map and what counts.'), btn('Make a party', make, 'main', { 'data-go': 'make' }), h('div', { class: 'write' }, code, btn('Join with a code', () => join(a, code.value), '', { 'data-go': 'join' }))),
      h('div', { class: 'tm-panel more' }, h('button', { class: 'row', 'data-go': 'boards', onclick: () => gate(a, () => a.go('boards', boards)) }, h('span', { class: 'grow' }, h('b', null, 'Best scores'), h('small', null, 'Friends, this week and all time, for every map'))), n.known && h('button', { class: 'row', 'data-go': 'account', onclick: () => gate(a, () => a.over(account)) }, h('span', { class: 'grow' }, h('b', null, 'Your account'), h('small', null, on.account ? `${on.account.name}#${on.account.tag}` : ''))), h('p', { class: 'small adult' }, ADULT), h('p', { class: 'dim small fact' }, FACT))),
  ];
  const clock = h('b', { class: 'big' }, '0:00'), search = (): Kid[] => [h('div', { class: 'tm-panel seek' }, h('h2', null, !n.ownSearch ? 'Your leader is looking for riders' : n.sought.teams ? 'Looking for riders, 2 against 2' : 'Looking for riders'), h('div', { class: 'wake', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), n.ownSearch && clock, h('p', { class: 'big' }, modeName(n.ownSearch ? n.sought.mode : on.party?.rules.mode ?? n.sought.mode)), h('p', null, 'We look for people with gear and points like yours. The longer it takes, the wider we look, and after half a minute bots fill the free places.'), h('div', { class: 'btns' }, n.ownSearch ? btn('Stop looking', () => n.stopSearch(), 'main', { 'data-go': 'stop' }) : btn('Leave the party', () => { n.leave(); }, 'danger', { 'data-go': 'leave' })))];

  const seat = (r: RoomState, i: number): Kid => {
    const s = r.seats.find((x) => x.slot === i && !x.bot), lead = n.host, mine = !!s && s.slot === on.partySlot, bot = !s && empties(r).indexOf(i) < botCount(r);
    if (!s) return bot ? h('div', { class: 'seat bot' }, h('span', { class: 'face none' }, 'B'), h('span', { class: 'txt' }, h('b', null, 'A bot'), h('small', null, 'About as good as you are'))) : h('button', { class: 'seat free', 'data-go': 'seat' + i, onclick: () => friends(a) }, h('span', { class: 'face none plus' }, '+'), h('span', { class: 'txt' }, h('b', null, 'Free place'), h('small', null, 'Invite a friend')));
    const state = !s.here ? 'Lost the connection' : r.host === s.id ? 'Leader' : s.ready ? 'Ready' : 'Not ready yet', inner = [face(s.kit.look, s.slot), h('span', { class: 'txt' }, who(s), h('small', null, gearLine(s.kit)), h('span', { class: 'state' + (s.ready || r.host === s.id ? ' ok' : '') }, state), r.rules.teams && h('span', { class: 'team', style: `background:${sideCss[s.team]}` }, SIDE[s.team]))];
    return h('button', { class: 'seat' + (mine ? ' me' : '') + (s.here ? '' : ' away'), 'data-go': 'seat' + i, onclick: () => (mine ? a.go('seat' + i, garage, true) : a.over(person(s, { slot: s.slot, lead }))), title: mine ? 'Change your gear' : '' }, inner);
  };
  const empties = (r: RoomState) => [0, 1, 2, 3].filter((i) => !r.seats.some((s) => s.slot === i && !s.bot)); // the bots of the last ride are not guests: the rules say how many come along
  /** In two against two one more bot comes when a side would be short. */
  const botCount = (r: RoomState) => { const people = r.seats.filter((s) => !s.bot).length, n = Math.min(r.rules.bots, 4 - people); return n + (r.rules.teams && n > 0 ? (people + n) % 2 : 0); };
  const botWords = (r: RoomState) => { const q = r.rules, people = r.seats.filter((s) => !s.bot).length, n = Math.min(q.bots, 4 - people); return !q.bots ? 'None' : q.teams && n > 0 && (people + n) % 2 ? `${n + 1}, for full sides` : `Up to ${q.bots}`; };
  /** What was pressed in the last moment: an answer to an earlier press must not undo a later one. */ let want: Partial<Rules> = {}, wantAt = -1e9, wantT = 0;
  const rules = (r: RoomState): Kid[] => {
    const q: Rules = { ...r.rules, ...(performance.now() - wantAt < 700 ? want : {}) }, set = (x: Partial<Rules>) => { if (performance.now() - wantAt > 700) want = {}; Object.assign(want, x); wantAt = performance.now(); clearTimeout(wantT); wantT = window.setTimeout(() => { if (on.party && Object.entries(want).some(([k, v]) => (on.party!.rules as unknown as Record<string, unknown>)[k] !== v)) draw(true); }, 760); Object.assign(q, x); /* quick presses count on from here, not from the server's last word */ on.act({ t: 'rules', rules: x }, 'party'); }, cyc = <T,>(l: T[], c: T, by: number) => l[(Math.max(0, l.indexOf(c)) + by + l.length) % l.length], mapName = (m: Rules['map']) => (m === 'vote' ? 'Everyone votes' : m === 'any' ? 'Surprise us' : MAPS[m].name), LEN = [60, 120, 180, 300, 600], BOTS = [0, 1, 2, 3] as const, MAPSET: Rules['map'][] = ['vote', 'any', ...MAP_ORDER];
    const list: [string, string, string, ((by: number) => void) | null][] = [['mode', 'Ride', modeName(q.mode), (by) => set({ mode: cyc(MODES.map((m) => m[0]), q.mode, by) })], ['map', 'Map', mapName(q.map), (by) => set({ map: cyc(MAPSET, q.map, by) })], ...(q.mode === 'trick' ? [['len', 'Length', `${q.seconds / 60} ${q.seconds === 60 ? 'minute' : 'minutes'}`, (by: number) => set({ seconds: cyc(LEN, q.seconds, by) })] as [string, string, string, (by: number) => void]] : []), ...(q.mode !== 'free' ? [['teams', 'Sides', q.teams ? '2 against 2' : 'Everyone alone', () => set({ teams: !q.teams })] as [string, string, string, () => void]] : []), ['bots', 'Bots', botWords({ ...r, rules: q }), (by) => set({ bots: cyc([...BOTS], q.bots, by) })], ['watch', 'Watching', q.watch ? 'With the code' : 'Nobody', () => set({ watch: !q.watch })]];
    return list.map(([id, t, v, f]) => (n.host && f ? stepRow(t, () => v, f, { 'data-go': 'rule-' + id }) : h('div', { class: 'row still' }, h('span', { class: 'lab' }, t), h('b', null, v))));
  };
  const party = (r: RoomState): Kid[] => {
    const me = r.seats.find((s) => s.slot === on.partySlot), others = r.seats.filter((s) => !s.bot && s !== me && s.here), wait = others.filter((s) => !s.ready).length, lead = r.seats.find((s) => s.id === r.host), go: HTMLElement = !me ? btn('Take a place', () => { on.join(r.code); }, 'main go', { 'data-go': 'start', disabled: r.seats.filter((s) => !s.bot).length > 3 || r.phase !== 'wait' && r.phase !== 'end' }) : n.host ? btn('Start', () => { on.act({ t: 'start' }, 'party'); }, 'main go', { 'data-go': 'start' }) : btn(me.ready ? 'Ready!' : 'I am ready', () => { on.act({ t: 'ready', on: !me.ready }, 'party'); }, 'main go' + (me.ready ? ' done' : ''), { 'data-go': 'start', 'aria-pressed': String(me.ready) });
    const note = !me ? 'You are watching this party.' : n.host ? (others.length ? (wait ? `${wait} not ready yet. You can start anyway.` : 'Everybody is ready.') : r.rules.bots ? 'Just you and the bots so far.' : 'Just you so far. Invite somebody, or add bots.') : me.ready ? `${lead?.name ?? 'The leader'} starts the ride.` : 'Say when you are ready.';
    return [h('div', { class: 'tm-panel seats' }, h('div', { class: 'grid' }, [0, 1, 2, 3].map((i) => seat(r, i))), h('div', { class: 'btns' }, me && btn('Garage', () => a.go('garage', garage, true), 'small', { 'data-go': 'garage' }), me && btn('Character', () => a.go('character', character()), 'small', { 'data-go': 'character' }), me && r.rules.teams && btn('Change sides', () => { on.act({ t: 'team', team: me.team ? 0 : 1 }, 'party'); }, 'small', { 'data-go': 'side' }), h('span', { class: 'grow' }), btn('Leave the party', () => { n.leave(); }, 'small danger', { 'data-go': 'leave' }))),
      h('div', { class: 'tm-panel opts' }, go, h('p', { class: 'note' }, note), h('div', { class: 'scroll', 'data-keep': 'rules' }, rules(r)), n.host && btn('Find other riders together', () => { void n.playNow(r.rules.mode, r.rules.teams); }, '', { 'data-go': 'together' }))];
  };
  const chat = h('div', { class: 'tm-panel chat' }, h('h3', null, 'Party chat'), talk.el);
  const mode = () => (n.searching ? 'search' : on.party && !(n.alone && on.party.seats.length < 2) ? 'party' : n.alone && !on.match ? 'search' : 'start'); /* during a public match there is nothing left to search */
  const draw = painter(body, () => [mode(), last, on.account?.name, on.party && { ...on.party, watchers: 0 }, on.partySlot, n.known, on.lines.party.link], () => {
    const held = (document.activeElement as HTMLElement | null)?.dataset.go; /* the same row keeps the highlight */ const m = mode(), r = on.party; title.textContent = m === 'party' ? 'Your party' : 'Ride online'; body.className = 'body ' + m;
    fill(tools, m === 'party' && r && [h('span', { class: 'codetag', title: 'The party code' }, r.code), copyBtn('Copy link', () => n.link(r.code), 'small', { 'data-go': 'copylink' }), on.lines.party.link !== 'open' && h('span', { class: 'stamp' }, 'Connecting...')]);
    const was = talk.place(); fill(body, m === 'search' ? search() : m === 'party' && r ? party(r) : start()); if (m === 'party') { body.append(chat); talk.show('party', ''); talk.to(was); }
    if (a.top?.el === el && !el.contains(document.activeElement)) ((held && body.querySelector(`[data-go="${CSS.escape(held)}"]:not([disabled])`) || body.querySelector('.go:not([disabled])') || body.querySelector('button:not([disabled])')) as HTMLElement | null)?.focus({ preventScroll: true });
  });
  const tick = () => { if (n.searching) clock.textContent = minutes((Date.now() - n.since) / 1000); }, t = window.setInterval(tick, 500); tick();
  const el = h('div', { class: 'page online scrim' }, h('header', null, title, tools), pal.el, body, feet); draw(true); n.open(); n.geared(); requestAnimationFrame(() => talk.to(1e9)); /* only once it stands on the page can it be scrolled to the newest line */
  const off = n.listen({ change: () => { draw(); }, chat: () => { if (mode() === 'party') talk.show('party', ''); } });
  return { el, name: 'online', first: (body.querySelector('.go') ?? body.querySelector('button')) as HTMLElement, back: () => a.back(), closed: () => { off(); pal.off(); clearInterval(t); clearTimeout(wantT); } };
}

/** The best rides on every map, only rides the server saw itself. */
export function boards(a: App): Screen {
  let map: MapId = a.save.pick.map, span: 'friends' | 'week' | 'all' = 'week', turn = 0; const list = h('div', { class: 'tm-panel table' }), side = h('div', { class: 'maps tm-panel' }), top = h('div'), SPAN: [string, string][] = [['friends', 'Friends'], ['week', 'This week'], ['all', 'All time']];
  const load = async () => {
    const mine = ++turn; fill(list, h('p', { class: 'dim' }, 'Getting the scores...')); const r = await a.net.on.board(map, span === 'week' ? 'week' : 'all', span === 'friends'); if (mine !== turn || !list.isConnected) return; const row = (x: BoardRow) => h('div', { class: 'line' + (x.you ? ' you' : '') }, h('b', { class: 'rank' }, x.rank > 300 ? '300+' : String(x.rank)), who(x), h('span', { class: 'dim' }, new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })), h('b', null, num(x.score)));
    fill(list, h('div', { class: 'banner' }, poster(map, 560, 350), h('div', null, h('h2', null, MAPS[map].name), h('p', null, 'Best score in a trick battle of three minutes. Weeks start on Monday.'))), h('div', { class: 'scroll', tabindex: '0', 'data-hover': 'no', 'data-page': 1 }, !r.ok ? h('p', null, r.text) : r.ok.length ? r.ok.map(row) : h('p', { class: 'big' }, span === 'friends' ? 'No friend has a score here yet. Neither have you.' : 'Nobody has a score here yet. That could be you.')));
  };
  const draw = (focus = '') => { fill(top, tabs(SPAN, span, (id) => { span = id as typeof span; draw(); void load(); (top.querySelector(`[data-tab="${id}"]`) as HTMLElement).focus(); })); fill(side, h('div', { class: 'scroll' }, MAP_ORDER.map((m) => h('button', { class: 'row' + (m === map ? ' on' : ''), 'data-map': m, 'data-go': 'm-' + m, 'data-hover': 'no', onclick: () => {}, onfocus: () => { if (map !== m) { map = m; draw(m); void load(); } } }, h('b', { class: 'grow' }, MAPS[m].name))))); if (focus) (side.querySelector(`[data-map="${focus}"]`) as HTMLElement)?.focus(); };
  draw(); queueMicrotask(() => void load()); const key = (e: KeyboardEvent) => { const pg = list.querySelector('[data-page]') as HTMLElement | null, f = document.activeElement; if (!pg || f !== pg) return false; if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { pg.scrollTop += e.code === 'ArrowDown' ? 90 : -90; return true; } if (e.code === 'ArrowLeft') { (side.querySelector('.on') as HTMLElement).focus(); return true; } return false; };
  return { el: h('div', { class: 'page goals boards scrim' }, h('header', null, h('h1', null, 'Best scores'), top), h('div', { class: 'body' }, side, list), foot(['↑ ↓', 'Pick a map'], ['Q E', 'Friends, week, all time'], ['→', 'Read on'], ['Esc', 'Back'])), name: 'boards', first: side.querySelector('.on') as HTMLElement, back: () => a.back(), key };
}
export const seatSide = (s: Pick<Seat, 'team'>) => ({ name: SIDE[s.team], color: sideCss[s.team] }); void css;
