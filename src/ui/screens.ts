// Title, menu, choosing a run, pausing, results, goals and the small pages.
import { PAY, SPONSORS } from '../data/economy.ts';
import { h, num, clock, speed, type Kid } from './dom.ts';
import { timesOf } from '../data/daylight.ts';
import { ICON, LOGO } from './art.ts';
import { poster } from './posters.ts';
import { btn, buck, clockRow, foot, FOOT, icon, page, purse, stepRow, tabs } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { MAPS, MAP_ORDER, type MapId } from '../data/maps.ts';
import { BOATS, RIDES } from '../data/gear.ts';
import { PLACE_PRIZE } from '../data/cosmetics-shop.ts';
import { COLLECT, GOALS, goalsOf, hintLevel, secretHints, type Goal } from '../data/goals.ts';
import { countText, goalText, spotImg } from './goal.ts';
import { FEATS, MAP_PRIZE, advice, offerName, boatStats, completion, goalProgress, goalsDone, levelsOf, mapNeeds, mapOpen, owns, sponsorOf, times } from '../game/progress.ts';
import { audio } from '../audio/audio.ts';
import { fallText } from '../data/falls.ts';
import { exportCode, type DriverId } from '../game/save.ts';
import { keyLabel } from '../game/input.ts';
import { pad } from '../game/padkeys.ts';
import { padMap } from './pad.ts';
import { garage, garageOn } from './garage.ts';
import { outfit } from '../data/outfits.ts';
import { character, first } from './character.ts';
import { bookAt, trickBook } from './book.ts';
import { settings } from './settings.ts';
import { music, quickMusic } from './music.ts';
export { music, quickMusic };
import { credits } from './credits.ts';
import { friendsBtn } from './online-friends.ts';
import { dareBtn, dareLine, online } from './online.ts';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const sub = (...k: Kid[]) => h('span', { class: 'dim' }, ...k);
const logo = () => h('div', { class: 'logo', html: LOGO });

export function title(a: App): Screen {
  const go = () => a.wipe(() => (a.save.flags.intro ? a.show(menu) : a.show(first, true))); const el = h('div', { class: 'title' }, logo(), h('div', { class: 'press' }, 'Press any key')); el.addEventListener('click', go);
  return { el, name: 'title', key: (e) => { if (!e.repeat && !['ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'Tab'].includes(e.code)) go(); return true; } };
}
export const notice = (kind: string) => (a: App): Screen => {
  a.sound('error');
  const t = kind === 'newer' ? ['This save is from a newer version', 'Reload the page to get the newest game. Playing on now starts fresh and replaces that save.'] : kind === 'backup' ? ['Your save was damaged', 'The last good copy was loaded, so you may be missing the newest run.'] : ['Your save could not be read', 'The game starts fresh. If you have a save code, load it in Settings under Save data.'];
  return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, t[0]), h('p', null, t[1]), h('div', { class: 'btns' }, btn('Continue', () => a.back(), 'main')))), name: 'notice', back: () => a.back() };
};
/** The map did not load. */
export const failed = (again: () => void, home: () => void) => (a: App): Screen => { a.sound('error'); const retry = btn('Try again', again, 'main'); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'The map did not load'), h('p', null, 'Some of the files did not arrive. Check your connection and try again. Your progress is safe.'), h('div', { class: 'btns' }, retry, btn('Back to the menu', home)))), first: retry, name: 'failed', key: (e) => e.code === 'Escape' }; };
/** The browser keeps nothing. Said once. */
export const notKept = (a: App): Screen => {
  a.sound('error'); const copy = btn('Copy save code', () => { const code = exportCode(a.save), box = h('textarea', { rows: 4, readonly: '', 'aria-label': 'Save code' }) as HTMLTextAreaElement, said = (t: string) => { note.textContent = t; }; box.value = code; note.before(box); box.select(); copy.remove(); on.focus(); said('Select the code above and copy it.'); void navigator.clipboard?.writeText(code).then(() => said('Copied. Paste it somewhere safe. Settings, Save data loads it again.'), () => {}); }), on = btn('Play on', () => a.back(), 'main'), note = h('p', { class: 'msg', role: 'status' });
  return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'Your progress cannot be kept'), h('p', null, 'This browser will not store anything for the game: its storage is full or blocked, as in some private windows. You can play on, but closing this page loses what you earn. A save code keeps a copy.'), note, h('div', { class: 'btns' }, copy, on))), first: copy, name: 'notkept', back: () => a.back() };
};
/** This tab was left for another one. */
export const otherTab = (_a: App): Screen => { const use = btn('Use this one', () => location.reload(), 'main'); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'Tow Masters is open in another tab'), h('p', null, 'Only one tab can keep your progress, so this one has stopped. Go on in the other tab, or bring the game over here.'), h('div', { class: 'btns' }, use))), first: use, name: 'othertab', key: (e) => e.code === 'Escape' }; };
/** The graphics stopped for good. */
export const lost = (_a: App): Screen => { const use = btn('Load the game again', () => location.reload(), 'main'); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'The graphics stopped'), h('p', null, 'Your browser lost the connection to the graphics chip. Your progress is saved, and loading the game again brings everything back.'), h('div', { class: 'btns' }, use))), first: use, name: 'lost', key: (e) => e.code === 'Escape' }; };
export const ask = (head: string, text: string, yes: string, act: () => void) => (a: App): Screen => { const no = btn('Cancel', () => a.back()); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, head), h('p', null, text), h('div', { class: 'btns' }, no, btn(yes, act, 'danger')))), first: no, name: 'ask', back: () => a.back() }; };

/** Asks first: the button sits under the others and is easy to hit. */
export const quitGame = (a: App) => () => a.over(ask('Quit the game?', 'Your progress is saved.', 'Quit Game', () => a.exit()));
/** Only seen where the browser does not let a page close itself. */
export const bye = (_a: App): Screen => { const again = btn('Play again', () => location.reload(), 'main'); return { name: 'bye', first: again, el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, 'See you on the water'), h('p', null, 'Everything is saved. You can close this tab now.'), h('div', { class: 'btns' }, again))) }; };

export function menu(a: App): Screen {
  const s = a.save, items: [string, string, () => void, string?][] = [
    ['play', 'Play', () => a.go('play', play(false))], ['online', 'Ride Online', () => a.go('online', online)], ['free', 'Free Ride', () => a.go('free', play(true))], ['garage', 'Garage', () => a.go('garage', garage, true), affordable(a)], ['character', 'Character', () => a.go('character', character())],
    ['book', 'Trick Book', () => a.go('book', trickBook)], ['goals', 'Goals', () => a.go('goals', goals)], ['music', 'Music', () => a.go('music', music)], ['settings', 'Settings', () => a.go('settings', settings)], ['credits', 'Credits', () => a.go('credits', credits)], ['exit', 'Quit Game', quitGame(a)],
  ];
  const pal = friendsBtn(a, 'friendsbtn'), map = MAPS[s.pick.map], done = goalsDone(s, map.id), nx = goalsOf(map.id).find((g) => !s.goals.includes(g.id));
  return { name: 'menu', closed: pal.off, el: h('div', { class: 'menu scrim' }, logo(), h('nav', null, items.map(([id, n, f, tag], i) => h('button', { class: i ? '' : 'first', 'data-go': id, onclick: f }, n, tag && h('span', { class: 'new stamp' }, tag)))), purse(s.bucks), pal.el,
    h('div', { class: 'next tm-panel' }, poster(map.id), h('h2', null, map.name), h('div', null, `${done} of 8 goals`), h('div', { class: 'bar' }, h('i', { style: `transform:scaleX(${done / 8})` })), nx && h('p', { style: 'margin-top:.6rem' }, h('b', null, 'Next: '), goalText(nx, a.told))), foot(['↑ ↓', 'Move'], ['Enter', 'Choose'])) };
}
function affordable(a: App) { return a.v.nextBuy && advice(a.save).now ? 'New gear' : undefined; }

// ---------- picking a run
/** The locked map somebody looked at before going to its goals: the page opens on it again. */
let lookedAt: MapId | null = null;
export const play = (free: boolean) => (a: App): Screen => {
  const p = a.save.pick, s = a.save, rides = RIDES.filter((r) => s.rides.includes(r.id)), boats = BOATS.filter((b) => s.boats[b.id]); let map: MapId = lookedAt ?? p.map; lookedAt = null; const sp = sponsorOf(s);
  const card = h('div', { class: 'poster tm-panel' }), start = btn(free ? 'Free Ride' : 'Ride', () => { if (mapOpen(s, map)) a.play({ free }); else { lookedAt = map; goalsAt = MAP_ORDER.find((m) => !mapOpen(s, m)) ?? map; goalsAt = MAP_ORDER[MAP_ORDER.indexOf(goalsAt as MapId) - 1]; a.go('lockgoals', goals); } }, 'main go', { 'data-go': 'lockgoals' });
  const cyc = <T,>(l: T[], c: T, by: number) => l[(l.indexOf(c) + by + l.length) % l.length];
  const feet = foot(['Enter', 'Choose'], ['← →', 'Change'], ['↑ ↓', 'Move'], ['Esc', 'Back']);
  const draw = () => { const m = MAPS[map], ok = mapOpen(s, map), r = s.records[map]; card.classList.toggle('shut', !ok); card.replaceChildren(poster(map, 900, 560), h('h2', null, m.name, ' ', !free && h('span', { class: 'stamp pays' }, `Pays ${times(PAY.map[map])}`)), h('div', { class: 'big' }, ok ? m.tagline : mapNeeds(map)), h('div', null, sub(ok ? `${goalsDone(s, map)} of 8 goals` + (r ? `, best score ${num(r.score)}` : '') : lockLine(a, map))), h('div', { class: 'dots' }, h('span', null, `Map ${MAP_ORDER.indexOf(map) + 1} of ${MAP_ORDER.length}`), MAP_ORDER.map((q) => h('i', { class: q === map ? 'on' : mapOpen(s, q) ? '' : 'shut' }))), ok ? '' : h('div', { class: 'locknote stamp big' }, icon('lock'), ' ', mapNeeds(map))); start.textContent = ok ? (free ? 'Free Ride' : 'Ride') : 'See the goals that open it'; start.classList.toggle('locked', !ok); feet.firstElementChild!.lastChild!.textContent = ok ? 'Start' : 'See the goals'; };
  let kept = p.hour === null; const now = () => p.hour ?? s.clock, clockR = clockRow(now, (v) => { p.hour = v; kept = false; timeR.refresh(); });
  const slotsOf = (m: MapId): [string, number | null][] => [['Carry on', null], ...timesOf(m)]; let slots = slotsOf(map), ti = 0; // "Dusk" is another clock time on every map
  const sameWord = () => { const i = slots.findIndex((x) => x[1] !== null && x[1] === p.hour); slots = slotsOf(map); if (i > 0) p.hour = slots[i][1]; timeR.refresh(); clockR.refresh(); };
  const timeR = stepRow('Time', () => (kept ? 'Carry on' : slots.find((x) => x[1] === p.hour)?.[0] ?? 'My own'), (by) => { ti = (ti + by + slots.length) % slots.length; const v = slots[ti][1]; p.hour = v; kept = v === null; clockR.refresh(); }, { 'data-id': 'time' });
  const mapR = stepRow('Map', () => MAPS[map].name, (by) => { if (!start.style.minHeight && mapOpen(s, map)) start.style.minHeight = `${start.offsetHeight / parseFloat(getComputedStyle(document.documentElement).fontSize)}rem`; /* a locked map has a lower button: the rows must not move under the pointer */ map = cyc(MAP_ORDER, map, by); if (mapOpen(s, map)) p.map = map; draw(); weather?.refresh(); sameWord(); }, { 'data-id': 'map' });
  const wx = () => { const w = MAPS[map].weather; return w.includes(p.freeWeather) ? p.freeWeather : w[0]; }, WX: Record<string, string> = { drylightning: 'Dry lightning', sunshower: 'Sun shower' };
  const weather = free ? stepRow('Weather', () => WX[wx()] ?? cap(wx()), (by) => { p.freeWeather = cyc(MAPS[map].weather, wx(), by); }) : null;
  draw();
  const row = <T extends { id: string; name: string }>(label: string, l: T[], get: () => string, set: (id: string) => void) => stepRow(label, () => l.find((x) => x.id === get())!.name, (by) => { if (l.length < 2) { a.sound('deny'); return; } set(cyc(l.map((x) => x.id), get(), by)); }, { 'data-id': label.toLowerCase(), class: l.length < 2 ? 'row only' : 'row', title: l.length < 2 ? `The garage has more: ${label.toLowerCase()}s` : undefined });
  // Drivers: all three are always there. One who is not hired yet shows how far away he is, and says something when you stop at him.
  const crew: [DriverId, string, string][] = [['earl', 'Earl', 'Has seen it all, liked half of it.'], ['randy', 'Randy', 'Ski champion, 1984 to 1989. Still talks about it.'], ['nigel', 'Captain Nigel', 'Commands a rowing boat like a warship.']]; let greet = 0;
  const crewEl = h('div', { class: 'crew', role: 'group', 'aria-label': 'Driver' }, crew.map(([id, n, say]) => {
    const own = s.drivers.includes(id), f = FEATS.find((x) => x.kind === 'driver' && x.id === id), q = f?.progress(s), b: HTMLElement = h('button', { class: 'mate' + (own ? '' : ' shut'), 'data-driver': id, 'aria-pressed': String(p.driver === id), onfocus: () => { clearTimeout(greet); greet = window.setTimeout(() => { if (b.isConnected) a.meet(id); }, 260); }, onclick: () => { if (!own) { a.sound('deny'); return; } p.driver = id; a.sound('equip'); for (const x of crewEl.children) x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.driver === id)); } },
      h('img', { src: `${import.meta.env.BASE_URL}drivers/${id}.webp`, alt: '' }), h('b', null, n), own ? h('span', { class: 'say' }, say) : h('span', { class: 'say' }, icon('lock'), ` ${q![0]} of ${q![1]} goals to hire`), !own && h('span', { class: 'bar' }, h('i', { style: `transform:scaleX(${q![0] / q![1]})` }))); return b; }));
  return { name: free ? 'free' : 'play', first: start, back: () => a.back(), closed: () => { clearTimeout(greet); a.equip(); a.persist(); }, el: h('div', { class: 'page play scrim' }, h('header', null, h('h1', null, free ? 'Free Ride' : 'Pick your run')), purse(s.bucks), h('div', { class: 'body' }, card, h('div', { class: 'opts tm-panel' }, start, h('div', { class: 'scroll' }, mapR, row('Ride', rides, () => p.ride, (id) => { p.ride = id as typeof p.ride; }), row('Boat', boats, () => p.boat, (id) => { p.boat = id as typeof p.boat; }), timeR, clockR, weather,
    free && stepRow('Hazards', () => (p.freeHazards ? 'On' : 'Off'), () => { p.freeHazards = !p.freeHazards; }), crewEl), h('p', { style: 'margin-top:auto', class: 'dim' }, free ? 'You pop back up after a fall. No payout, no pressure.' : ['One fall ends the run. ', sp.now.pay > 1 ? h('b', null, `${sp.now.name} sponsors you: ${times(sp.now.pay)} on top of the map.`) : h('b', null, 'Later maps pay more. So do sponsors: see Goals.')]), free && btn('New here? Play the tutorial', () => a.play({ tutorial: true }), 'learn'))), feet) };
};

// ---------- during and after a run
/** Driver voice and Subtitles, for every menu that opens during a ride. Muting remembers how loud the driver was. */
export const voiceRows = (a: App): HTMLElement[] => [stepRow('Driver voice', () => (Number(a.v['v.driver']) > 0 ? 'On' : 'Muted'), () => { const v = Number(a.v['v.driver']); if (v > 0) a.save.voice = v; a.set('v.driver', v > 0 ? 0 : a.save.voice); }, { 'data-id': 'mute-driver', 'data-go': 'mute-driver' }), stepRow('Subtitles', () => (a.v.subtitles ? 'On' : 'Off'), () => a.set('subtitles', !a.v.subtitles), { 'data-id': 'subs', 'data-go': 'subs' })];
export function pause(a: App): Screen {
  const row = (id: string, t: string, f: () => void) => h('button', { class: 'row', 'data-go': id, onclick: f }, h('b', null, t)), free = !!a.run.free, m = a.game.opts.map, f = a.tracker.f;
  const time = clockRow(() => a.game.hour, (v) => a.setTime(v)); const words = timesOf(m); let i = -1; const jump = stepRow('Time', () => (i < 0 ? 'Jump to' : words[i][0]), (by) => { i = (i + by + words.length) % words.length; a.setTime(words[i][1]); time.refresh(); });
  const list = goalsOf(m).filter((g) => !a.save.goals.includes(g.id) && !g.hidden).sort((x, y) => x.diff - y.diff).slice(0, 4);
  const pal = friendsBtn(a, 'row'); return { name: 'pause', key: (e) => { if (e.repeat || e.code === 'Escape' || e.code !== a.binds.pause) return false; a.resume(); return true; }, closed: pal.off, back: () => a.resume(), el: h('div', { class: 'pause scrim' }, h('div', { class: 'card tm-panel slap' }, h('h1', { style: 'margin:0 .8rem .8rem' }, 'Paused'), a.run.dare && h('p', { style: 'margin:0 .8rem .6rem' }, h('b', null, `Beat ${a.run.dare.from.name}: `), `${num(a.run.dare.score)} points`), row('resume', 'Keep riding', () => a.resume()), row('restart', a.run.tutorial ? 'Start again' : 'Restart', () => a.restart()), jump, time, pal.el, row('music', 'Music', () => a.go('music', music)), voiceRows(a), row('settings', 'Settings', () => a.go('settings', settings)), row('book', 'Trick Book', () => a.go('book', trickBook)), row('quit', a.run.tutorial ? 'Skip the tutorial' : a.run.trick ? 'Back to the Trick Book' : free ? 'Leave' : a.tracker.f.stats.score > 0 || a.tracker.f.stats.coins ? 'End run and get paid' : 'End run', () => { if (a.run.tutorial) { a.save.flags.tutorial = true; a.toMenu(); } else a.quit(a.run.trick ? bookAt(a.run.trick) : menu); }), pad.on ? row('padmap', 'Controller layout', () => a.over(padMap)) : '', row('exit', 'Quit Game', quitGame(a))),
    !free && h('div', { class: 'side tm-panel ink' }, h('h2', null, `Goals in ${MAPS[m].name}`), list.map((g) => { const q = goalProgress(g, a.save, f); return h('div', { class: 'goal' }, h('div', { class: 'txt' }, h('h3', null, g.name), sub(wording(a, g), q && h('b', null, ' ' + countText(g, q))))); }), !list.length && h('p', null, 'All 8 done. Show-off.')), foot(['↑ ↓', 'Move'], ['← →', 'Change'], ['Esc', 'Keep riding'])) };
}
export const replay = (name: string, pts: number) => (_a: App): Screen => ({ name: 'replay', el: h('div', { class: 'hud' }, h('div', { style: 'left:3rem;bottom:2.4rem' }, h('div', { style: 'font:400 3rem/1.1 var(--brush)', class: 'o' }, name), h('div', { class: 'o', style: 'font:400 1.5rem/1.3 var(--head)' }, `Best trick, ${num(pts)} points`)), h('div', { class: 'foot', style: 'left:auto' }, h('span', null, 'Any key skips'))) });
/** Payslips that were already heard: coming back from the garage is quiet. */
const heard = new WeakSet<object>();
/** The open goal this run came nearest to, if it was at least a third of the way. Hidden places are not given away. */
function closest(a: App): { g: Goal; q: [number, number] } | null { let best: { g: Goal; q: [number, number] } | null = null; for (const g of goalsOf(a.game.opts.map)) { if (g.hidden || a.save.goals.includes(g.id) || g.req.k === 'spot') continue; const q = goalProgress(g, a.save, a.tracker.f); if (q && q[0] / q[1] >= 0.6 && (!best || q[0] / q[1] > best.q[0] / best.q[1])) best = { g, q }; } return best; }
export function results(a: App): Screen {
  const p = a.payout!, st = a.tracker.f.stats, s = a.save, again = btn('Ride again', () => a.restart(), 'main'), tip = a.v.nextBuy ? advice(s) : null, unit = String(a.v.units);
  const fact = (l: string, v: string, best = false) => h('div', null, sub(l), h('b', null, v, best && [' ', h('span', { class: 'stamp' }, 'New best')])), tot = h('span', { class: 'bucks', style: 'font-size:2.6rem' }), T = p.total;
  const fit = p.unlocks.filter((u) => u.kind === 'outfit').at(-1), wearing = (id: string) => Object.values(a.look().outfit).some((w) => w?.id === id);
  a.stage.offset = 0.055; if (Number(a.v.text) <= 1.1) void a.stage.show({ kind: 'rider', look: fit ? a.dressed(fit.id) : a.look(), cheer: p.record.score || p.goals.length || p.unlocks.length ? 3 : 0 });
  let t0 = 0; const count = (t: number) => { t0 ||= t; const k = a.v.calm ? 1 : Math.min(1, (t - t0) / 650); tot.replaceChildren(icon('buck'), num(T * k)); if (k < 1 && tot.isConnected || !t0) requestAnimationFrame(count); }; tot.append(icon('buck'), '0'); requestAnimationFrame(count);
  if (!heard.has(p)) { heard.add(p); const at = (ms: number, f: () => void) => setTimeout(() => { if (tot.isConnected) f(); }, ms), n = a.v.calm ? 0 : Math.min(5, p.lines.length); for (let i = 0; i < n; i++) at(60 + i * 120, () => audio.cue('tally')); at(n ? 660 : 60, () => audio.cue('payout')); if (p.record.score) setTimeout(() => tot.isConnected && audio.cue('stamp'), 750); if (p.unlocks.length) setTimeout(() => tot.isConnected && (p.unlocks.some((u) => u.kind === 'map') ? audio.cue('mapopen') : audio.ui('unlock')), 1000); }
  const near = closest(a);
  const go = (id: string, t: string, f: () => void) => btn(t, f, '', { 'data-go': id }), wearNow = (id: string) => { const b: HTMLElement = btn('Wear it now', () => { a.wear(id); a.sound('equip'); void a.stage.show({ kind: 'rider', look: a.look(), cheer: 2.4 }); b.replaceWith(h('span', { class: 'stamp' }, 'On you')); a.nav.focus(again); }, '', { 'data-go': 'wear' }); return b; };
  return { name: 'results', first: again, key: (e) => { if (e.code === a.binds.restart && !e.repeat) { a.restart(); return true; } return false; }, back: () => a.toMenu(), closed: () => { void a.stage.show(null); }, el: h('div', { class: 'page results' }, h('header', null, h('h1', null, MAPS[a.game.opts.map].name)), purse(s.bucks), h('div', { class: 'body' },
    h('div', { class: 'sum tm-panel' }, h('div', { class: 'scroll', style: 'flex:1' }, h('h2', null, 'Score ', p.record.score && h('span', { class: 'stamp' }, 'New best')), h('div', { class: 'score' }, num(st.score)), h('p', { class: 'why' }, fallText(a.fell), (a.fell?.lost ?? 0) >= 50 && ` ${num(a.fell!.lost!)} points of your last combo were not banked yet and are gone.`), dareLine(a, st.score), dareBtn(a, st.score), [...p.unlocks].sort((x, y) => Number(y.kind === 'outfit') - Number(x.kind === 'outfit')).map((u) => h('div', { class: 'unlock tm-panel pink' }, u.kind === 'map' ? 'New map' : u.kind === 'driver' ? 'New driver' : u.kind === 'outfit' ? 'New outfit' : u.kind === 'sponsor' ? 'New sponsor' : u.kind === 'look' ? 'New look for the garage' : 'Secret found', h('b', null, u.name), u.kind === 'map' || u.kind === 'sponsor' ? u.why : '', u.kind === 'outfit' && !wearing(u.id) && wearNow(u.id))), h('div', { class: 'facts' }, fact('Best combo', num(st.bestCombo), p.record.combo), fact('Longest air landed', `${st.longestAir.toFixed(1)} s`, p.record.air), fact('Best trick', st.bestTrick ? st.bestTrick : 'None yet'), fact('Coins', num(st.coins)), fact('Time on the water', `${Math.floor(st.time / 60)}:${String(Math.floor(st.time % 60)).padStart(2, '0')}`), fact('Top speed', speed(st.topSpeed, unit).join(' '))), near && h('div', { class: 'close' }, h('b', null, 'So close: '), near.g.name, h('span', { class: 'bar' }, h('i', { style: `transform:scaleX(${near.q[0] / near.q[1]})` })), h('span', null, countText(near.g, near.q))), p.items && h('p', { style: 'margin-top:.9rem' }, h('b', null, 'Collected: '), p.items)),
      h('div', { class: 'btns', style: 'margin-top:1rem' }, again, go('play', 'Change map or ride', () => a.go('play', play(false))), go('garage', 'Garage', () => a.go('garage', garageOn(tip?.now ?? tip?.save), true)), go('menu', 'Menu', () => a.toMenu()))),
    h('div', { class: 'gap' }), h('div', { class: 'pay tm-panel yellow' }, h('h2', null, 'Payslip'), h('div', { class: 'scroll', style: 'flex:1;margin-top:.5rem' }, p.lines.map((l) => h('div', { class: 'line ' + l.kind }, h('b', null, l.label), h('span', { class: 'note' }, l.note), h('b', null, l.amount < 0 ? `−${num(-l.amount)}` : num(l.amount))))), h('div', { class: 'total' }, h('h2', null, 'Total'), tot), tip?.now && h('p', { class: 'tipnow', style: 'margin-top:.6rem' }, h('b', null, 'You can buy: '), `${offerName(tip.now)}, ${num(tip.now.price)}`), tip?.save && h('p', { class: 'tipsave dim' }, 'Saving for: ', `${offerName(tip.save)}, ${num(tip.save.price - s.bucks)} to go`))), foot(['Enter', 'Choose'], ['← →', 'Move'], ['Esc', 'Menu'])) };
}
export function loading(_a: App, map: MapId): { el: HTMLElement; set: (k: number, what: string) => void } {
  const tips = ['Cut far out before you cut back in. The rope does the rest.', 'Let go of the jump at the very top of the wake.', 'Arrow keys on the water keep a combo alive.', 'Change maps now and then. It pays better.', `Later maps pay more. Pine Hollow pays x1, Storm Front ${times(PAY.map.storm)}.`, 'Goals, new gear and boat upgrades bring stars. Stars bring better sponsors.', 'Finish turns late for a perfect landing.', 'A full Flow meter means a signature trick is ready.'];
  const bar = h('i'), what = h('p', { class: 'step' }), m = MAPS[map]; let top = 0; return { el: h('div', { class: 'load' }, h('div', { class: 'in' }, poster(map), h('h2', null, m.name), h('div', { class: 'big' }, tips[Math.floor(Math.random() * tips.length)]), h('div', { class: 'bar' }, bar), what)), set: (k, t) => { top = Math.max(top, k); bar.style.transform = `scaleX(${top})`; if (what.textContent !== t) what.textContent = t; } };
}

// ---------- goals and secrets
/** A goal in words. A hidden place keeps its riddle, which gets warmer after rides without finding it. */
function wording(a: App, g: Goal): Kid[] { if (!g.hidden || g.req.k !== 'secret') return goalText(g, a.told); const m = MAPS[g.map]; return [secretHints(g.text, m.areas.indexOf(g.req.area) === 1)[a.save.goals.includes(g.id) ? 0 : hintLevel(a.save.records[g.map]?.runs ?? 0)]]; }
/** Goals without a place show their number instead of a picture. */
function tile(g: Goal): string { const q = g.req; if (q.k === 'secret') return '?'; if (q.k === 'spot') return ''; if (q.k === 'stat' && q.stat === 'maxMult') return 'x' + q.n; if (q.k === 'stat' && q.stat === 'time') return `${Math.floor(q.n / 60)}:${String(q.n % 60).padStart(2, '0')}`; if (q.k === 'stat' && q.stat === 'distance') return `${num(q.n)} m`; return num(q.n); }
let goalsAt = '';
function card(a: App, g: Goal, open: boolean): HTMLElement {
  const d = a.save.goals.includes(g.id), q = goalProgress(g, a.save), how = d ? '' : g.trick ? 'Show me how' : open ? 'Ride here' : '';
  return h('button', { class: 'goal' + (d ? ' done' : ''), 'data-go': 'goal-' + g.id, 'data-hover': 'no', onclick: () => { if (!g.trick || d) { if (!open) { a.sound('deny'); return; } goalsAt = g.map; a.save.pick.map = g.map; a.go('goal-' + g.id, play(false)); return; } { goalsAt = g.map; a.go('goal-' + g.id, bookAt(g.trick)); } } }, h('span', { class: 'box' }, d && icon('check')), g.place ? spotImg(g.place) : h('span', { class: 'noimg' + (d ? ' got' : '') + (tile(g).length > 5 ? ' long' : '') }, tile(g)),
    h('span', { class: 'txt' }, h('h3', null, g.hidden && !d ? 'A hidden place' : g.name, g.diff >= 4 && !d && h('span', { class: 'stamp' }, 'Expert')), h('span', { class: 'say' }, open || !g.hidden ? wording(a, g) : g.text), q && !d && q[0] > 0 && h('span', { class: 'cnt' }, h('span', { class: 'bar' }, h('i', { style: `transform:scaleX(${q[0] / q[1]})` })), countText(g, q)), how && h('span', { class: 'how' }, how)), buck(g.pay));
}
export function goals(a: App): Screen {
  const s = a.save; let cur: string = goalsAt || s.pick.map; goalsAt = ''; const el = h('div', { class: 'page goals scrim' });
  const draw = (focus = '') => {
    const spons = cur === 'sponsors', secret = cur === 'secrets' || spons, m = cur as MapId, open = secret || mapOpen(s, m);
    const list = h('div', { class: 'maps tm-panel' }, h('div', { class: 'scroll' }, MAP_ORDER.map((q) => h('button', { class: 'row' + (q === cur ? ' on' : ''), 'data-tab': q, 'data-hover': 'no', onclick: (e: MouseEvent) => { if (!e.detail) (el.querySelector('.goal') as HTMLElement | null)?.focus(); } /* Enter goes on to its goals */, onfocus: () => { if (cur !== q) { cur = q; draw(q); } } }, h('b', { class: 'grow' }, MAPS[q].name), mapOpen(s, q) ? h('span', null, `${goalsDone(s, q)}/8`) : icon('lock'))), [['sponsors', 'Sponsors'], ['secrets', 'Secrets']].map(([id, n]) => h('button', { class: 'row' + (cur === id ? ' on' : ''), 'data-tab': id, 'data-hover': 'no', onfocus: () => { if (cur !== id) { cur = id; draw(id); } } }, h('b', { class: 'grow' }, n)))));
    const body = secret ? h('div', { class: 'tm-panel gapless scroll-host', style: 'flex:1;display:flex' }, h('div', { class: 'scroll', tabindex: '0', 'data-page': 1, 'data-hover': 'no', style: 'flex:1' }, spons ? sponsors(a) : h('div', { class: 'sil' }, secrets(a)))) : h('div', { class: 'tm-panel', style: 'flex:1;display:flex;flex-direction:column' }, h('div', { class: 'banner' }, poster(m, 560, 350, open ? '' : 'filter:grayscale(1)'), h('div', null, h('h2', null, MAPS[m].name), h('p', { class: 'big' }, open ? nextMap(a, m) : mapNeeds(m) + ' to open this map.'), open && h('p', null, h('b', null, 'All 8: '), outfit(MAP_PRIZE[m])!.name, s.cosmetics.includes(MAP_PRIZE[m]) ? ', yours.' : ' to wear.'))), h('div', { class: 'cards scroll' }, goalsOf(m).map((g) => card(a, g, open))));
    el.replaceChildren(h('header', null, h('h1', null, 'Goals'), h('span', { class: 'stamp big' }, `${s.goals.length} of ${GOALS.length} done${s.goals.length ? `, ${Math.floor(completion(s) * 100)}% of everything` : ''}`)), purse(s.bucks), h('div', { class: 'body' }, list, body), foot(['↑ ↓', 'Pick a map'], ['Q E', 'Next page'], ['→', secret ? 'Read on' : 'To the goals'], ...(secret ? [] : [['Enter', 'Show me how, or ride'] as [string, string]]), ['Esc', 'Back'])); if (focus) (el.querySelector(`[data-tab="${focus}"]`) as HTMLElement)?.focus();
  };
  draw(); const key = (e: KeyboardEvent) => {
    const f = document.activeElement as HTMLElement, pg = el.querySelector('[data-page]') as HTMLElement, c = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }[e.code] ?? e.code;
    const cards = [...el.querySelectorAll<HTMLElement>('.goal')], at = cards.indexOf(f); if (at >= 0) { if (c === 'ArrowLeft' && f.offsetLeft === cards[0].offsetLeft) { (el.querySelector(`[data-tab="${cur}"]`) as HTMLElement).focus(); return true; } return false; }
    if (f !== pg) { if (c === 'ArrowRight') { a.nav.focus(pg ?? cards[0]); return true; } return false; }
    if (c === 'ArrowLeft') { (el.querySelector(`[data-tab="${cur}"]`) as HTMLElement).focus(); return true; } if (c === 'ArrowDown' || c === 'ArrowUp') { pg.scrollTop += (c === 'ArrowDown' ? 1 : -1) * 110; return true; } return false;
  };
  return { el, name: 'goals', key, first: el.querySelector(`[data-tab="${cur}"]`) as HTMLElement, back: () => a.back() };
}
/** How far along a closed map is: always counted on the first closed one, since they open in order. */
function lockLine(a: App, m: MapId): string { const i = MAP_ORDER.findIndex((x) => !mapOpen(a.save, x)), n = MAP_ORDER[i], prev = MAP_ORDER[i - 1]; return n === m ? `${goalsDone(a.save, prev)} of ${MAPS[m].needGoals} done` : `${MAPS[n].name} comes first`; }
function nextMap(a: App, m: MapId): string { const n = MAP_ORDER[MAP_ORDER.indexOf(m) + 1]; if (!n) return 'The last map. Nothing left to open but bragging rights.'; const left = MAPS[n].needGoals - goalsDone(a.save, m); return left > 0 ? `${left} more ${left === 1 ? 'opens' : 'open'} ${MAPS[n].name}. Pick the ones you like.` : `${MAPS[n].name} is open.`; }
const SIL: Record<string, string> = {
  bathtub: 'M8 34h104v8h-6c0 20-10 30-24 32l4 8h-10l-3-7H47l-3 7H34l4-8C24 72 14 62 14 42H8zM20 34V16c0-14 20-14 20 0h-7c0-6-6-6-6 0v18z', trolley: 'M4 14h16l6 10h84l-12 34H36l3 7h58v7H32L16 21H4zM44 74a6 6 0 1 1-.1 0zM88 74a6 6 0 1 1-.1 0z', saucer: 'M38 34c0-30 44-30 44 0 20 2 34 7 34 13 0 8-24 14-56 14S4 55 4 47c0-6 14-11 34-13zM44 66l-8 16h48l-8-16z',
  look: 'M84 6c10-6 20 4 14 14L64 54 50 40zM44 46l14 14c-2 16-22 22-44 18 8-4 8-8 10-16 2-10 10-17 20-16z',
  area: 'M8 78V46C8 20 30 6 60 6s52 14 52 40v32H84V52c0-14-10-22-24-22s-24 8-24 22v26z', ride: 'M10 58c20 14 80 14 100 0-2-8-8-8-12-4-20 8-56 8-76 0-4-4-10-4-12 4zM52 14a9 9 0 1 1 .1 0zM40 24h26l10 14-6 4-8-8v12l10 6-4 10H40z', boat: 'M6 50h20l8-22h34l6 22h40c-4 16-12 24-24 24H24C14 74 8 64 6 50z', outfit: 'M44 12l-26 12 8 18 10-4v40h48V38l10 4 8-18-26-12c-4 8-28 8-32 0z', driver: 'M60 10a15 15 0 1 1-.1 0zM38 14h44v6H38zM34 78c0-24 8-36 26-36s26 12 26 36z', event: 'M60 4l12 26 28 4-20 20 5 28-25-14-25 14 5-28-20-20 28-4z', monster: 'M4 70c6-26 20-26 26 0h8c4-40 26-40 30 0h8c2-30-6-44 8-56 10-8 28-2 30 12l-14 2-2 8 10 4c-4 6-12 6-16 4 0 12 2 20 2 26z',
};
const EVENTS = ((Object.values(import.meta.glob('../data/events.ts', { eager: true }))[0] as any)?.RARE_EVENTS as { id: string; name: string; hint: string }[] | undefined)?.filter((e) => e.id !== 'leviathan') ?? [];
/** What a run pays: the maps, and the ladder of sponsors. */
function sponsors(a: App): Kid[] {
  const s = a.save, sp = sponsorOf(s), nx = sp.next;
  return [h('h2', null, 'What a run pays'), h('p', { class: 'big' }, 'Your run, times the map, times your sponsor. Coins and tricks go in, a payslip comes out.'), h('div', { class: 'mapays' }, MAP_ORDER.map((m) => h('div', { class: mapOpen(s, m) ? '' : 'shut' }, h('span', null, MAPS[m].name), h('b', null, times(PAY.map[m]))))),
    h('h2', null, 'Sponsors'), h('p', { class: 'big' }, 'You have ', h('b', null, icon('star'), ` ${sp.stars} ${sp.stars === 1 ? 'star' : 'stars'}`), nx ? `. ${nx.stars - sp.stars} more and ${nx.name} signs you.` : '. Nobody pays better than this.'), h('p', { class: 'dim' }, 'One star for every finished goal, new ride, new boat, boat upgrade and hidden place.'),
    h('div', { class: 'ladder' }, SPONSORS.slice(1).map((x) => h('div', { class: x === sp.now ? 'now' : x.stars <= sp.stars ? 'had' : '' }, h('span', { class: 'at' }, icon('star'), ` ${x.stars}`), h('b', { class: 'grow' }, x.name), x === sp.now && h('span', { class: 'stamp' }, 'Pays you now'), h('b', null, times(x.pay)))))];
}
function secrets(a: App): Kid[] {
  const s = a.save, card = (k: string, ok: boolean, name: string, hint: string, known = false, got = '') => h('div', { class: ok ? 'yes' : 'no' }, h('div', { html: `<svg viewBox="0 0 120 84"><path d="${SIL[k]}"/></svg>` }), h('h3', null, ok || known ? name : '?'), h('div', { class: 'dim', style: 'font-size:1rem' }, ok ? got : hint));
  const HINT: Record<string, string> = { 'Mill Pond': 'Where the old wheel used to turn.', 'Lantern Cove': 'Lights where nobody docks.', 'Blue Hole': 'The wrong kind of blue.', 'Shipwreck Lagoon': 'It ran aground, politely.', 'Painted Cave': 'Older than boats.', 'Echo Basin': 'Shout. Then wait.', 'Drydock Nine': 'There is no Drydock Eight.', 'Rooftop Canal': 'Up with the pigeons.', 'Crystal Cavern': 'One wall hums.', 'Aurora Bay': 'Look for green water.', 'Market Atrium': 'Still open, technically.', 'Clocktower Gardens': 'Stopped at half past.', 'Eye of the Storm': 'A patch of sun.', 'Graveyard Shoal': 'Too many masts.' };
  return [FEATS.filter((f) => !f.place).map((f) => { const q = f.progress(s), told = /^Finish /.test(f.hint), counted = f.kind === 'look' || (f.kind === 'outfit' && !told && !!outfit(f.id)?.earn), known = f.kind === 'driver' || counted || told; return card(SIL[f.id] ? f.id : f.kind, owns(s, f.kind, f.id), f.name, known ? (f.kind === 'driver' ? `Drives for you after ${q[1]} goals.` : counted ? `${f.hint} ${num(q[0])} of ${num(q[1])} so far.` : f.hint) : f.hint, known); }), card('monster', s.seen.includes('leviathan'), 'The big one', 'Ripples. Then a shadow. Then more ripples.'), MAP_ORDER.flatMap((m) => MAPS[m].areas.map((x) => card('area', s.areas.includes(x), x, HINT[x] ?? '', false, `Your prize: ${PLACE_PRIZE.get(x)?.name}`))), EVENTS.map((e) => card('event', s.seen.includes(e.id), e.name, e.hint))];
}

export const phone = () => h('div', { class: 'phone' }, h('div', { html: LOGO }), h('h1', null, 'Best on a computer'), h('p', null, 'Tow Masters needs a keyboard and a proper graphics chip. Open this page on a laptop or desktop in Chrome, Edge or Safari.'), h('p', null, 'It is free, and there is nothing to install.'));
void boatStats; void levelsOf; void COLLECT; void ICON; void keyLabel; void tabs;
