// Title, menu, choosing a run, pausing, results, goals and the small pages.
import { h, num, clock, TIMES, speed, type Kid } from './dom.ts';
import { ICON, LOGO, poster } from './art.ts';
import { btn, buck, clockRow, foot, FOOT, icon, page, purse, stepRow, tabs } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { MAPS, MAP_ORDER, type MapId } from '../data/maps.ts';
import { BOATS, RIDES } from '../data/gear.ts';
import { COLLECT, GOALS, goalsOf } from '../data/goals.ts';
import { FEATS, bestNextBuy, boatStats, completion, goalProgress, goalsDone, levelsOf, mapNeeds, mapOpen, owns } from '../game/progress.ts';
import { PRESETS, type RiderLook } from '../data/look.ts';
import { SECRET_RIDERS } from '../data/outfits.ts';
import { shopItem } from '../data/cosmetics-shop.ts';
import { audio } from '../audio/audio.ts';
import { keyLabel } from '../game/input.ts';
import { garage } from './garage.ts';
import { trickBook } from './book.ts';
import { settings } from './settings.ts';
import CREDITS from '../../CREDITS.md?raw';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const sub = (...k: Kid[]) => h('span', { class: 'dim' }, ...k);
const logo = () => h('div', { class: 'logo', html: LOGO });

export function title(a: App): Screen {
  const go = () => a.wipe(() => a.show(a.save.flags.intro ? menu : first)); const el = h('div', { class: 'title' }, logo(), h('div', { class: 'press' }, 'Press any key')); el.addEventListener('click', go);
  return { el, name: 'title', key: (e) => { if (!e.repeat && !['ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'Tab'].includes(e.code)) go(); return true; } };
}
export const notice = (kind: string) => (a: App): Screen => {
  const t = kind === 'newer' ? ['This save is from a newer version', 'Reload the page to get the newest game. Playing on now starts fresh and replaces that save.'] : kind === 'backup' ? ['Your save was damaged', 'The last good copy was loaded, so you may be missing the newest run.'] : ['Your save could not be read', 'The game starts fresh. If you have a save code, load it in Settings under Save data.'];
  return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, t[0]), h('p', null, t[1]), h('div', { class: 'btns' }, btn('Continue', () => a.back(), 'main')))), name: 'notice', back: () => a.back() };
};
export const ask = (head: string, text: string, yes: string, act: () => void) => (a: App): Screen => { const no = btn('Cancel', () => a.back()); return { el: h('div', { class: 'dialog' }, h('div', { class: 'tm-panel slap' }, h('h2', null, head), h('p', null, text), h('div', { class: 'btns' }, no, btn(yes, act, 'danger')))), first: no, name: 'ask', back: () => a.back() }; };

export function menu(a: App): Screen {
  const s = a.save, items: [string, string, () => void, string?][] = [
    ['play', 'Play', () => a.go('play', play(false))], ['free', 'Free Ride', () => a.go('free', play(true))], ['garage', 'Garage', () => a.go('garage', garage, true), affordable(a)], ['character', 'Character', () => a.go('character', character)],
    ['book', 'Trick Book', () => a.go('book', trickBook, true)], ['goals', 'Goals', () => a.go('goals', goals)], ['music', 'Music', () => a.go('music', music)], ['settings', 'Settings', () => a.go('settings', settings)], ['credits', 'Credits', () => a.go('credits', credits)],
  ];
  const map = MAPS[s.pick.map], done = goalsDone(s, map.id), nx = goalsOf(map.id).find((g) => !s.goals.includes(g.id));
  return { name: 'menu', el: h('div', { class: 'menu scrim' }, logo(), h('nav', null, items.map(([id, n, f, tag], i) => h('button', { class: i ? '' : 'first', 'data-go': id, onclick: f }, n, tag && h('span', { class: 'new stamp' }, tag)))), purse(s.bucks),
    h('div', { class: 'next tm-panel' }, h('img', { src: poster(map.id), alt: '' }), h('h2', null, map.name), h('div', null, `${done} of 8 goals`), h('div', { class: 'bar' }, h('i', { style: `transform:scaleX(${done / 8})` })), nx && h('p', { style: 'margin-top:.6rem' }, h('b', null, 'Next: '), nx.text)), foot(['↑ ↓', 'Move'], ['Enter', 'Choose'])) };
}
function affordable(a: App) { const o = a.v.nextBuy ? bestNextBuy(a.save) : null; return o && o.price <= a.save.bucks && o.kind !== 'cosmetic' ? 'New gear' : undefined; }

// ---------- picking a run
export const play = (free: boolean) => (a: App): Screen => {
  const p = a.save.pick, s = a.save, rides = RIDES.filter((r) => s.rides.includes(r.id)), boats = BOATS.filter((b) => s.boats[b.id]); let map: MapId = p.map;
  const card = h('div', { class: 'poster tm-panel' }), start = btn(free ? 'Free Ride' : 'Ride', () => { if (mapOpen(s, map)) a.play({ free }); }, 'main go');
  const cyc = <T,>(l: T[], c: T, by: number) => l[(l.indexOf(c) + by + l.length) % l.length];
  const draw = () => { const m = MAPS[map], ok = mapOpen(s, map), r = s.records[map]; card.classList.toggle('shut', !ok); card.replaceChildren(h('img', { src: poster(map, 900, 560), alt: '' }), h('h2', null, m.name), h('div', { class: 'big' }, ok ? m.tagline : mapNeeds(map)), h('div', null, sub(ok ? `${goalsDone(s, map)} of 8 goals` + (r ? `, best score ${num(r.score)}` : '') : 'Closed for now')), h('div', { class: 'dots' }, MAP_ORDER.map((q) => h('i', { class: q === map ? 'on' : mapOpen(s, q) ? '' : 'shut' }))), ok ? '' : h('div', { class: 'locknote stamp big' }, icon('lock'), ' ', mapNeeds(map))); start.disabled = !ok; };
  let kept = p.hour === null; const now = () => p.hour ?? s.clock, clockR = clockRow(now, (v) => { p.hour = v; kept = false; timeR.refresh(); });
  const slots: [string, number | null][] = [['Carry on', null], ...TIMES]; let ti = 0;
  const timeR = stepRow('Time', () => (kept ? `Carry on, ${clock(s.clock)}` : (slots.find((x) => x[1] === p.hour)?.[0] ?? clock(now()))), (by) => { ti = (ti + by + slots.length) % slots.length; const v = slots[ti][1]; p.hour = v; kept = v === null; clockR.refresh(); }, { 'data-id': 'time' });
  const mapR = stepRow('Map', () => MAPS[map].name, (by) => { map = cyc(MAP_ORDER, map, by); if (mapOpen(s, map)) p.map = map; draw(); weather?.refresh(); }, { 'data-id': 'map' });
  const wx = () => { const w = MAPS[map].weather; return w.includes(p.freeWeather) ? p.freeWeather : w[0]; }, WX: Record<string, string> = { drylightning: 'Dry lightning', sunshower: 'Sun shower' };
  const weather = free ? stepRow('Weather', () => WX[wx()] ?? cap(wx()), (by) => { p.freeWeather = cyc(MAPS[map].weather, wx(), by); }) : null;
  draw();
  const row = <T extends { id: string; name: string }>(label: string, l: T[], get: () => string, set: (id: string) => void) => stepRow(label, () => l.find((x) => x.id === get())!.name, (by) => set(cyc(l.map((x) => x.id), get(), by)), { 'data-id': label.toLowerCase() });
  const drivers = [{ id: 'earl', name: 'Earl' }, { id: 'roxy', name: 'Roxy' }, { id: 'nigel', name: 'Captain Nigel' }].filter((d) => s.drivers.includes(d.id as 'earl'));
  return { name: free ? 'free' : 'play', first: start, back: () => a.back(), closed: () => { a.equip(); a.persist(); }, el: h('div', { class: 'page play scrim' }, h('header', null, h('h1', null, free ? 'Free Ride' : 'Pick your run')), purse(s.bucks), h('div', { class: 'body' }, card, h('div', { class: 'opts tm-panel' }, start, h('div', { class: 'scroll' }, mapR, s.riders.length > 0 && row('Rider', [{ id: '', name: a.look().name }, ...SECRET_RIDERS.filter((r) => s.riders.includes(r.id))], () => p.rider, (id) => { p.rider = id; }), row('Ride', rides, () => p.ride, (id) => { p.ride = id as typeof p.ride; }), row('Boat', boats, () => p.boat, (id) => { p.boat = id as typeof p.boat; }), row('Driver', drivers, () => p.driver, (id) => { p.driver = id as typeof p.driver; }), timeR, clockR, weather,
    free && stepRow('Hazards', () => (p.freeHazards ? 'On' : 'Off'), () => { p.freeHazards = !p.freeHazards; }), free && h('button', { class: 'row', onclick: () => a.play({ tutorial: true }) }, h('span', { class: 'lab' }, 'Learn'), h('b', null, 'Play the tutorial'))), h('p', { style: 'margin-top:auto', class: 'dim' }, free ? 'You pop back up after a fall. No payout, no pressure.' : 'One fall ends the run. Time of day never changes your score.'))), foot(['Enter', 'Start'], ['← →', 'Change'], ['↑ ↓', 'Move'], ['Esc', 'Back'])) };
};

// ---------- during and after a run
export function pause(a: App): Screen {
  const row = (id: string, t: string, f: () => void) => h('button', { class: 'row', 'data-go': id, onclick: f }, h('b', null, t)), free = !!a.run.free, m = a.game.opts.map, f = a.tracker.f;
  const time = clockRow(() => a.game.hour, (v) => a.setTime(v)); let i = -1; const jump = stepRow('Time', () => (i < 0 ? 'Jump to' : TIMES[i][0]), (by) => { i = (i + by + TIMES.length) % TIMES.length; a.setTime(TIMES[i][1]); time.refresh(); });
  const list = goalsOf(m).filter((g) => !a.save.goals.includes(g.id)).slice(0, 4);
  return { name: 'pause', back: () => a.resume(), el: h('div', { class: 'pause scrim' }, h('div', { class: 'card tm-panel slap' }, h('h1', { style: 'margin:0 .8rem .8rem' }, 'Paused'), row('resume', 'Keep riding', () => a.resume()), row('restart', a.run.tutorial ? 'Start again' : 'Restart', () => a.restart()), jump, time, row('settings', 'Settings', () => a.go('settings', settings)), row('book', 'Trick Book', () => a.go('book', trickBook, true)), row('quit', a.run.tutorial ? 'Skip the tutorial' : free ? 'Leave' : 'End run and get paid', () => { if (a.run.tutorial) { a.save.flags.tutorial = true; a.toMenu(); } else a.quit(a.run.trick ? menu : menu); })),
    !free && h('div', { class: 'side tm-panel ink' }, h('h2', null, `Goals in ${MAPS[m].name}`), list.map((g) => { const q = goalProgress(g, a.save, f); return h('div', { class: 'goal' }, h('div', { class: 'txt' }, h('h3', null, g.name), sub(g.text + (q ? ` ${num(q[0])} of ${num(q[1])}` : '')))); }), !list.length && h('p', null, 'All 8 done. Show-off.')), foot(['↑ ↓', 'Move'], ['← →', 'Change'], ['Esc', 'Keep riding'])) };
}
export const replay = (name: string, pts: number) => (_a: App): Screen => ({ name: 'replay', el: h('div', { class: 'hud' }, h('div', { style: 'left:3rem;bottom:2.4rem' }, h('div', { style: 'font:400 3rem/1.1 var(--brush)', class: 'o' }, name), h('div', { class: 'o', style: 'font:400 1.5rem/1.3 var(--head)' }, `Best trick, ${num(pts)} points`)), h('div', { class: 'foot', style: 'left:auto' }, h('span', null, 'Any key skips'))) });
export function results(a: App): Screen {
  const p = a.payout!, st = a.tracker.f.stats, s = a.save, again = btn('Ride again', () => a.restart(), 'main'), o = a.v.nextBuy ? bestNextBuy(s) : null, unit = String(a.v.units);
  const fact = (l: string, v: string, best = false) => h('div', null, sub(l), h('b', null, v, best && [' ', h('span', { class: 'stamp' }, 'New best')])), tot = h('span', { class: 'bucks', style: 'font-size:2.6rem' }), T = p.total;
  let t0 = 0; const count = (t: number) => { t0 ||= t; const k = a.v.calm ? 1 : Math.min(1, (t - t0) / 650); tot.replaceChildren(icon('buck'), num(T * k)); if (k < 1 && tot.isConnected || !t0) requestAnimationFrame(count); }; tot.append(icon('buck'), '0'); requestAnimationFrame(count);
  if (p.unlocks.length || p.goals.length) audio.ui('unlock');
  const go = (id: string, t: string, f: () => void) => btn(t, f, '', { 'data-go': id });
  return { name: 'results', first: again, key: (e) => { if (e.code === a.binds.restart && !e.repeat) { a.restart(); return true; } return false; }, back: () => a.toMenu(), el: h('div', { class: 'page results scrim' }, h('header', null, h('h1', null, MAPS[a.game.opts.map].name)), purse(s.bucks), h('div', { class: 'body' },
    h('div', { class: 'sum tm-panel' }, h('div', { class: 'scroll', style: 'flex:1' }, h('h2', null, 'Score ', p.record.score && h('span', { class: 'stamp' }, 'New best')), h('div', { class: 'score' }, num(st.score)), h('div', { class: 'facts' }, fact('Best combo', num(st.bestCombo), p.record.combo), fact('Longest air', `${st.longestAir.toFixed(1)} s`, p.record.air), fact('Best trick', st.bestTrick ? st.bestTrick : 'None yet'), fact('Coins', num(st.coins)), fact('Time on the water', `${Math.floor(st.time / 60)}:${String(Math.floor(st.time % 60)).padStart(2, '0')}`), fact('Top speed', speed(st.topSpeed, unit).join(' '))), p.items && h('p', { style: 'margin-top:.9rem' }, h('b', null, 'Collected: '), p.items),
      p.unlocks.map((u) => h('div', { class: 'unlock tm-panel pink' }, u.kind === 'map' ? 'New map' : u.kind === 'driver' ? 'New driver' : 'Secret found', h('b', null, u.name), u.kind === 'map' ? u.why : ''))),
      h('div', { class: 'btns', style: 'margin-top:1rem' }, again, go('play', 'Change map or ride', () => a.go('play', play(false))), go('garage', 'Garage', () => a.go('garage', garage, true)), go('menu', 'Menu', () => a.toMenu()))),
    h('div', { class: 'pay tm-panel yellow' }, h('h2', null, 'Payslip'), h('div', { class: 'scroll', style: 'flex:1;margin-top:.5rem' }, p.lines.map((l) => h('div', { class: 'line ' + l.kind }, h('b', null, l.label), h('span', { class: 'note' }, l.note), h('b', null, l.amount < 0 ? `−${num(-l.amount)}` : num(l.amount))))), h('div', { class: 'total' }, h('h2', null, 'Total'), tot), o && h('p', { style: 'margin-top:.6rem' }, h('b', null, o.price <= s.bucks ? 'You can buy: ' : `${num(o.price - s.bucks)} short of: `), o.name.replace(/ (engine|ballast|tower|hull) (\d)/, (_m, k, n) => `, ${k} level ${n}`)))), foot(['Enter', 'Ride again'], ['← →', 'Move'], ['Esc', 'Menu'])) };
}
export function loading(_a: App, map: MapId): { el: HTMLElement; set: (k: number) => void } {
  const tips = ['Cut far out before you cut back in. The rope does the rest.', 'Let go of the jump at the very top of the wake.', 'Arrow keys on the water keep a combo alive.', 'Change maps now and then. It pays better.', 'Finish turns late for a perfect landing.', 'A full Flow meter means a signature trick is ready.'];
  const bar = h('i'), m = MAPS[map]; return { el: h('div', { class: 'load' }, h('div', { class: 'in' }, h('img', { src: poster(map), alt: '' }), h('h2', null, m.name), h('div', { class: 'big' }, tips[Math.floor(Math.random() * tips.length)]), h('div', { class: 'bar' }, bar))), set: (k) => { bar.style.transform = `scaleX(${k})`; } };
}

// ---------- goals and secrets
export function goals(a: App): Screen {
  const s = a.save; let cur: string = s.pick.map; const el = h('div', { class: 'page goals scrim' });
  const draw = (focus = '') => {
    const secret = cur === 'secrets', m = cur as MapId, open = secret || mapOpen(s, m);
    const list = h('div', { class: 'maps tm-panel' }, h('div', { class: 'scroll' }, MAP_ORDER.map((q) => h('button', { class: 'row' + (q === cur ? ' on' : ''), 'data-tab': q, 'data-hover': 'no', onfocus: () => { if (cur !== q) { cur = q; draw(q); } } }, h('b', { class: 'grow' }, MAPS[q].name), mapOpen(s, q) ? h('span', null, `${goalsDone(s, q)}/8`) : icon('lock'))), h('button', { class: 'row' + (secret ? ' on' : ''), 'data-tab': 'secrets', 'data-hover': 'no', onfocus: () => { if (cur !== 'secrets') { cur = 'secrets'; draw('secrets'); } } }, h('b', { class: 'grow' }, 'Secrets'))));
    const body = secret ? h('div', { class: 'tm-panel gapless scroll-host', style: 'flex:1;display:flex' }, h('div', { class: 'scroll', tabindex: '0', 'data-page': 1, 'data-hover': 'no', style: 'flex:1' }, h('div', { class: 'sil' }, secrets(a)))) : h('div', { class: 'tm-panel', style: 'flex:1;display:flex;flex-direction:column' }, h('div', { class: 'banner' }, h('img', { src: poster(m), alt: '', style: open ? '' : 'filter:grayscale(1)' }), h('div', null, h('h2', null, MAPS[m].name), h('p', { class: 'big' }, open ? nextMap(a, m) : mapNeeds(m) + ' to open this map.'))), h('div', { class: 'cards scroll', tabindex: '0', 'data-page': 1, 'data-hover': 'no' }, goalsOf(m).map((g) => { const d = s.goals.includes(g.id), q = goalProgress(g, s); return h('div', { class: 'goal' + (d ? ' done' : '') }, h('div', { class: 'box' }, d && icon('check')), h('div', { class: 'txt grow', style: 'flex:1' }, h('h3', null, g.hidden && !d ? 'A secret' : g.name), g.text, q && !d && h('div', { class: 'bar' }, h('i', { style: `transform:scaleX(${q[0] / q[1]});display:block;height:100%;background:var(--pool);transform-origin:0 50%` }))), buck(g.pay)); })));
    el.replaceChildren(h('header', null, h('h1', null, 'Goals'), h('span', { class: 'stamp big' }, `${s.goals.length} of ${GOALS.length} done, ${Math.floor(completion(s) * 100)}% of everything`)), purse(s.bucks), h('div', { class: 'body' }, list, body), foot(['↑ ↓', 'Pick a map'], ['→', 'Read on'], ['Esc', 'Back'])); if (focus) (el.querySelector(`[data-tab="${focus}"]`) as HTMLElement)?.focus();
  };
  draw(); const key = (e: KeyboardEvent) => {
    const f = document.activeElement as HTMLElement, pg = el.querySelector('[data-page]') as HTMLElement, c = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }[e.code] ?? e.code;
    if (f !== pg) { if (c === 'ArrowRight') { pg.focus(); return true; } return false; }
    if (c === 'ArrowLeft') { (el.querySelector(`[data-tab="${cur}"]`) as HTMLElement).focus(); return true; } if (c === 'ArrowDown' || c === 'ArrowUp') { pg.scrollTop += (c === 'ArrowDown' ? 1 : -1) * 110; return true; } return false;
  };
  return { el, name: 'goals', key, first: el.querySelector(`[data-tab="${cur}"]`) as HTMLElement, back: () => a.back() };
}
function nextMap(a: App, m: MapId): string { const n = MAP_ORDER[MAP_ORDER.indexOf(m) + 1]; if (!n) return 'The last map. Nothing left to open but bragging rights.'; const left = MAPS[n].needGoals - goalsDone(a.save, m); return left > 0 ? `${left} more ${left === 1 ? 'opens' : 'open'} ${MAPS[n].name}. Pick the ones you like.` : `${MAPS[n].name} is open.`; }
const SIL: Record<string, string> = {
  bathtub: 'M8 34h104v8h-6c0 20-10 30-24 32l4 8h-10l-3-7H47l-3 7H34l4-8C24 72 14 62 14 42H8zM20 34V16c0-14 20-14 20 0h-7c0-6-6-6-6 0v18z', trolley: 'M4 14h16l6 10h84l-12 34H36l3 7h58v7H32L16 21H4zM44 74a6 6 0 1 1-.1 0zM88 74a6 6 0 1 1-.1 0z', saucer: 'M38 34c0-30 44-30 44 0 20 2 34 7 34 13 0 8-24 14-56 14S4 55 4 47c0-6 14-11 34-13zM44 66l-8 16h48l-8-16z',
  area: 'M8 78V46C8 20 30 6 60 6s52 14 52 40v32H84V52c0-14-10-22-24-22s-24 8-24 22v26z', ride: 'M10 58c20 14 80 14 100 0-2-8-8-8-12-4-20 8-56 8-76 0-4-4-10-4-12 4zM52 14a9 9 0 1 1 .1 0zM40 24h26l10 14-6 4-8-8v12l10 6-4 10H40z', boat: 'M6 50h20l8-22h34l6 22h40c-4 16-12 24-24 24H24C14 74 8 64 6 50z', rider: 'M60 6a15 15 0 1 1-.1 0zM34 78c0-26 8-40 26-40s26 14 26 40z', driver: 'M60 10a15 15 0 1 1-.1 0zM38 14h44v6H38zM34 78c0-24 8-36 26-36s26 12 26 36z', event: 'M60 4l12 26 28 4-20 20 5 28-25-14-25 14 5-28-20-20 28-4z', monster: 'M4 70c6-26 20-26 26 0h8c4-40 26-40 30 0h8c2-30-6-44 8-56 10-8 28-2 30 12l-14 2-2 8 10 4c-4 6-12 6-16 4 0 12 2 20 2 26z',
};
const EVENTS = ((Object.values(import.meta.glob('../data/events.ts', { eager: true }))[0] as any)?.RARE_EVENTS as { id: string; name: string; hint: string }[] | undefined)?.filter((e) => e.id !== 'leviathan') ?? [];
function secrets(a: App): Kid[] {
  const s = a.save, card = (k: string, ok: boolean, name: string, hint: string) => h('div', { class: ok ? 'yes' : 'no' }, h('div', { html: `<svg viewBox="0 0 120 84"><path d="${SIL[k]}"/></svg>` }), h('h3', null, ok ? name : '?'), h('div', { class: 'dim', style: 'font-size:1rem' }, ok ? '' : hint));
  const HINT: Record<string, string> = { 'Mill Pond': 'Where the old wheel used to turn.', 'Lantern Cove': 'Lights where nobody docks.', 'Blue Hole': 'The wrong kind of blue.', 'Shipwreck Lagoon': 'It ran aground, politely.', 'Painted Cave': 'Older than boats.', 'Echo Basin': 'Shout. Then wait.', 'Drydock Nine': 'There is no Drydock Eight.', 'Rooftop Canal': 'Up with the pigeons.', 'Crystal Cavern': 'One wall hums.', 'Aurora Bay': 'Look for green water.', 'Market Atrium': 'Still open, technically.', 'Clocktower Gardens': 'Stopped at half past.', 'Eye of the Storm': 'A patch of sun.', 'Graveyard Shoal': 'Too many masts.' };
  return [FEATS.map((f) => card(SIL[f.id] ? f.id : f.kind, owns(s, f.kind, f.id), f.name, f.hint)), card('monster', s.seen.includes('leviathan'), 'The big one', 'Ripples. Then a shadow. Then more ripples.'), MAP_ORDER.flatMap((m) => MAPS[m].areas.map((x) => card('area', s.areas.includes(x), x, HINT[x] ?? ''))), EVENTS.map((e) => card('event', s.seen.includes(e.id), e.name, e.hint))];
}

// ---------- music, credits, character
export function music(a: App): Screen {
  const M = audio.music, m = a.save.music, NAMES: Record<string, string> = { house: 'House and electronic', surf: 'Surf rock', punk: 'Skate punk' }, el = h('div', { class: 'page settings scrim' }); let playing = '';
  const push = () => { M.setEnabled(M.tracks.filter((t) => !m.off.includes(t.id)).map((t) => t.id)); a.persist(); };
  const draw = (keep = '') => {
    const by: Record<string, typeof M.tracks> = {}; for (const t of M.tracks) (by[t.genre] ??= []).push(t); const on = (id: string) => !m.off.includes(id), sw = (v: boolean) => h('span', { class: 'switch' + (v ? ' on' : '') });
    const flip = (ids: string[], v: boolean) => { m.off = m.off.filter((x) => !ids.includes(x)); if (!v) m.off.push(...ids); push(); };
    el.replaceChildren(h('header', null, h('h1', null, 'Music')), h('div', { class: 'body' }, h('div', { class: 'tm-panel vals' }, h('div', { class: 'btns', style: 'margin-bottom:.7rem' }, btn('Next song', () => M.next(), '', { 'data-k': 'next' }), btn(m.shuffle ? 'Shuffle is on' : 'Shuffle is off', () => { m.shuffle = !m.shuffle; M.setShuffle(m.shuffle); a.persist(); draw('shuffle'); }, '', { 'data-k': 'shuffle' })), h('div', { class: 'scroll', style: 'flex:1' },
      Object.entries(by).map(([g, l]) => [h('button', { class: 'row', 'data-k': g, onclick: () => { flip(l.map((t) => t.id), !l.some((t) => on(t.id))); draw(g); } }, h('h2', { class: 'grow' }, NAMES[g] ?? cap(g)), sw(l.some((t) => on(t.id)))), l.map((t) => h('button', { class: 'row', 'data-k': t.id, 'data-adjust': 1, onadjust: null, onclick: () => { flip([t.id], !on(t.id)); draw(t.id); }, onfocus: () => { playing = t.id; } }, h('span', { class: 'grow' }, h('b', null, t.title), ' ', sub(t.artist)), sw(on(t.id))))]),
      !M.tracks.length && h('p', { style: 'padding:1rem' }, 'No songs found. Put music files into public/music/house, surf or punk and build again.')))), foot(['Enter', 'On or off'], ['P', 'Listen'], ['Esc', 'Back'])); if (keep) (el.querySelector(`[data-k="${keep}"]`) as HTMLElement)?.focus();
  };
  draw(); if (!M.tracks.length) void M.load().then((t) => { if (t.length) { M.tracks = t; push(); draw('next'); } }); let live = '';
  return { el, name: 'music', back: () => a.back(), closed: () => M.preview(null), key: (e) => { if (e.code === 'KeyP' && !e.repeat && playing) { live = live === playing ? '' : playing; M.preview(live || null); return true; } return false; } };
}
export function credits(a: App): Screen {
  const rows = CREDITS.split('\n').filter((l) => l.startsWith('|') && !/^\|\s*(-|:?-|name|item|asset)/i.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim().replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, ''))), scroll = h('div', { class: 'scroll', tabindex: '0', style: 'flex:1' }, h('p', { class: 'big' }, 'Tow Masters is free. It has no ads, no accounts and nothing to buy with real money.'), h('p', { style: 'margin:.6rem 0 1rem' }, 'Built with three.js. Every boat, brand, place and person in it is invented.'), rows.map((r) => h('div', { class: 'line' }, h('b', null, r[0]), h('span', { class: 'note' }, r[1]), h('span', null, r[2]))));
  return { name: 'credits', first: scroll, back: () => a.back(), key: (e) => { const d = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0; if (d) scroll.scrollTop += d * 90; return !!d; }, el: page('settings scrim', 'Credits', null, h('div', { class: 'tm-panel vals' }, scroll), foot(['↑ ↓', 'Scroll'], ['Esc', 'Back'])) };
}
/** A small drawn portrait in the colours of a look. */
export function face(l: RiderLook): string {
  const b = 34 + l.body.weight * 5, big = /afro|curly|big|wavy|surfer|long|locs|braids|bob|mullet/.test(l.hair.id), none = /shaved|bald/.test(l.hair.id), up = /bun|pony|mohawk|hitop|quiff/.test(l.hair.id), H = l.hair.color;
  return `<svg viewBox="0 0 100 100"><path d="M14 100c2-20 16-26 36-26s34 6 36 26z" fill="#14b8c4"/><path d="M41 66h18v14c-6 6-12 6-18 0z" fill="${l.skin}"/>${big && !none ? `<ellipse cx="50" cy="44" rx="${b - 2}" ry="33" fill="${H}"/>` : ''}<path d="M${50 - b * 0.7} 40c0-20 10-28 ${b * 0.7}-28s${b * 0.7} 8 ${b * 0.7} 28c0 20-10 34-${b * 0.7} 34S${50 - b * 0.7} 60 ${50 - b * 0.7} 40z" fill="${l.skin}"/>${none ? '' : `<path d="M${50 - b * 0.74} 40C${50 - b * 0.78} ${up ? 2 : 12} 38 ${up ? 0 : 6} 50 ${up ? 0 : 6}s${b * 0.74} 6 ${b * 0.74} 34c-6-14-14-18-${b * 0.74}-18s-${b * 0.6} 6-${b * 0.74} 18z" fill="${H}"/>`}<circle cx="41" cy="45" r="3" fill="#15193d"/><circle cx="59" cy="45" r="3" fill="#15193d"/><path d="M35 38l11-1M54 37l11 1" stroke="${l.brows.color}" stroke-width="3" stroke-linecap="round"/><path d="M41 58q9 7 18 0" stroke="#15193d" stroke-width="2.600" fill="none" stroke-linecap="round"/>${l.beard.id !== 'none' ? `<path d="M30 50c2 20 10 26 20 26s18-6 20-26c-4 8-10 4-20 4s-16 4-20-4z" fill="${l.beard.color}"/><path d="M43 60q7 4 14 0" stroke="${l.skin}" stroke-width="3" fill="none"/>` : ''}</svg>`;
}
const CREATOR = import.meta.glob('./creator.ts') as Record<string, () => Promise<any>>;
function looks(a: App, done?: () => void): HTMLElement { const g = h('div', { class: 'looks tm-grid' }); const keep = a.look().outfit, draw = () => g.replaceChildren(...PRESETS.slice(0, 12).map((l) => h('button', { 'aria-selected': String(a.look().name === l.name), 'data-p': l.name, onclick: () => { a.save.look = structuredClone(l); if (done) a.starterKit(l); else (a.save.look as RiderLook).outfit = keep; a.equip(); a.persist(); draw(); (g.querySelector(`[data-p="${l.name}"]`) as HTMLElement).focus(); done?.(); } }, h('div', { html: face(l) }), h('b', null, l.name)))); draw(); return g; }
export function character(a: App): Screen {
  const load = Object.values(CREATOR)[0];
  if (load) { const el = h('div', { class: 'creator' }); void load().then((m) => { a.nav.close(); m.openCreator(el, a.look(), (l: RiderLook | null) => { if (l) { a.save.look = l; a.equip(); a.persist(true); } a.nav.open(scr); a.back(); }, { owned: (id: string) => !shopItem(id) || a.save.cosmetics.includes(id), slots: a.save.slots, saveSlots: (x: unknown[]) => { a.save.slots = x; a.persist(); }, riders: a.save.riders, buy: () => a.back() }); }); const scr: Screen = { el, name: 'character', back: () => a.back() }; return scr; }
  return { name: 'character', back: () => a.back(), el: page('first scrim', 'Character', null, h('div', { class: 'tm-panel', style: 'flex:1;display:flex;flex-direction:column;gap:1rem' }, h('p', { class: 'big' }, 'Pick your rider. Looks never change your stats.'), looks(a)), foot(...FOOT)) };
}
/** Very first start: who is riding, and how the driver may talk. */
export function first(a: App): Screen {
  const go = btn('Start riding', () => done({ tutorial: true }), 'main'), done = (k: object) => { a.save.flags.intro = true; a.persist(true); a.play(k); };
  const lang = stepRow('Driver', () => (a.v.clean ? 'Keeps it clean' : 'Swears a little'), () => a.set('clean', !a.v.clean));
  return { name: 'first', first: go, back: () => a.wipe(() => a.show(title)), el: page('first scrim', 'Who is riding?', null, h('div', { class: 'tm-panel', style: 'flex:1;display:flex;flex-direction:column;gap:1rem' }, looks(a, () => go.focus()), h('p', null, 'You can change everything about your rider later, under Character.'), lang, h('div', { class: 'btns', style: 'margin-top:auto' }, go, btn('Skip the tutorial', () => { a.save.flags.tutorial = true; a.save.flags.intro = true; a.persist(true); a.wipe(() => a.show(menu)); }))), foot(['↑ ↓ ← →', 'Move'], ['Enter', 'Choose'])) };
}
export const phone = () => h('div', { class: 'phone' }, h('div', { html: LOGO }), h('h1', null, 'Best on a computer'), h('p', null, 'Tow Masters needs a keyboard and a proper graphics chip. Open this page on a laptop or desktop in Chrome, Edge or Safari.'), h('p', null, 'It is free, and there is nothing to install.'));
void boatStats; void levelsOf; void COLLECT; void ICON; void keyLabel; void tabs;
