// The garage: rides, boats with upgrades, clothes and colours. One list, one item in the studio, one info card.
import { h, type Kid } from './dom.ts';
import { btn, buck, foot, icon, purse, tabs } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { BOATS, RIDES, boat as boatDef, ride as rideDef, type BoatDef, type RideDef } from '../data/gear.ts';
import { BOAT_STAT_INFO, RIDE_STAT_INFO, type BoatStat, type RideStat } from '../data/stats.ts';
import { CLOTHES, forSale, GRAPHICS, ROPES, SPRAYS, type ShopItem } from '../data/cosmetics-shop.ts';
import { outfit } from '../data/outfits.ts';
import { bestNextBuy, boatStats, buy, claimSponsor, FEATS, levelsOf, type Offer } from '../game/progress.ts';
import { MAX_LEVEL, upgradePrice } from '../data/economy.ts';

type Tab = 'rides' | 'boats' | 'clothes' | 'colours';
const css = (c?: number) => '#' + (c ?? 0).toString(16).padStart(6, '0');
/** Ten cells, filled to `v`. With `from` it shows what would change. */
export function statBar(name: string, what: string, v: number, from = v): HTMLElement {
  const lo = Math.min(v, from), hi = Math.max(v, from), f = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1)), cells = h('div', { class: 'cells' });
  for (let i = 0; i < 10; i++) { const a = Math.max(0, Math.min(1, lo - i)), b = Math.max(0, Math.min(1, hi - i)); cells.append(h('i', null, b > a && h('u', { class: v > from ? 'up' : 'down', style: `transform:scaleX(${b})` }), a > 0 && h('u', { style: `transform:scaleX(${a})` }))); }
  return h('div', { class: 'stat', 'aria-label': `${name} ${f(v)} of 10` }, h('h3', null, name), cells, h('b', { class: v > from + 0.01 ? 'up' : v < from - 0.01 ? 'down' : '' }, f(v)), h('p', { class: 'dim' }, what));
}
/** How special a piece is, from the first day's basics to what nobody can buy. */
const rank = (i: ShopItem) => (i.secret ? 'One of a kind' : i.earn ? 'Prize' : i.price === 0 ? 'Basic' : i.price < 1000 ? 'Everyday' : i.price < 3000 ? 'Fancy' : 'Showpiece');
let tab: Tab = 'rides', goTo = '';
/** Opens the garage on one item of clothing. */
/** The clothes shop on one item. `home`: where Esc leads, for whoever came from the mirror. */
export const garageAt = (id: string, home?: () => void) => (a: App): Screen => { tab = 'clothes'; goTo = id; const s = garage(a); return home ? { ...s, back: home } : s; };
export function garage(a: App): Screen {
  const s = a.save, el = h('div', { class: 'page garage' }), list = h('div', { class: 'scroll', style: 'flex:1' }), info = h('div', { class: 'info tm-panel' }), top = h('div'); let armed = '', cur = '', rt = 0;
  a.stage.offset = -0.015;
  const purseEl = () => el.querySelector('.purse')!.replaceWith(purse(s.bucks)), best = () => (a.v.nextBuy ? bestNextBuy(s) : null);
  const tryBuy = (o: Offer, then: () => void) => {
    if (o.price > s.bucks) { a.sound('deny'); return note(`You need ${(o.price - s.bucks).toLocaleString('en-US')} more Tow Bucks.`); }
    if (armed !== o.id) { armed = o.id; draw(cur); return; }
    armed = ''; if (buy(s, o) === 'ok') { a.sound('buy'); then(); a.equip(); a.persist(); purseEl(); draw(cur); const up = claimSponsor(s); if (up) { a.sound('unlock'); note(`${up.name} sponsors you now. ${up.why}`); } } else a.sound('deny');
  };
  const msg = h('p', { class: 'warn', style: 'display:none', role: 'status' }); let mt = 0; const note = (t: string) => { msg.textContent = t; msg.style.display = ''; clearTimeout(mt); mt = window.setTimeout(() => { msg.style.display = 'none'; }, 2600); };
  const tail = (id: string, price: number, owned: boolean, on: boolean, feat = ''): Kid => (owned ? (on ? h('span', { class: 'stamp' }, 'In use') : h('span', { class: 'tick' }, icon('check'))) : feat ? icon('lock') : armed === id ? h('span', { class: 'stamp' }, 'Enter to buy') : buck(price, price > s.bucks));
  const row = (id: string, name: Kid, end: Kid, show: () => void, act: () => void, lead?: Kid) => h('button', { class: 'row', 'data-row': id, onfocus: () => { if (cur !== id) { if (armed && armed !== id) { armed = ''; } cur = id; } show(); }, onclick: act }, lead, h('b', { class: 'grow' }, name), end);
  const hint = (id: string) => (best()?.id === id ? h('span', { class: 'stamp', style: 'align-self:flex-start' }, 'Best next buy') : null);

  const prize = (i: ShopItem) => { const f = FEATS.find((x) => x.id === i.id), q = f?.progress(s); return h('p', null, h('b', null, i.earn), q && q[0] > 0 ? ` ${q[0]} of ${q[1]} so far.` : ''); };
  function rideInfo(r: RideDef) {
    const now = rideDef(s.pick.ride), own = s.rides.includes(r.id), sec = !!r.secret && !own; void a.stage.show(sec ? null : { kind: 'ride', id: r.id, graphic: String(a.save.pick.graphic === 'graphic-stock' ? 0 : GRAPHICS.findIndex((g) => g.id === s.pick.graphic)) });
    info.replaceChildren(...kids(h('h2', null, sec ? 'Secret ride' : r.name), h('p', null, sec ? FEATS.find((f) => f.id === r.id)?.hint : r.blurb), hint(r.id), !sec && (Object.keys(r.stats) as RideStat[]).map((k) => statBar(RIDE_STAT_INFO[k].name, RIDE_STAT_INFO[k].what, r.stats[k], now.stats[k])), !sec && h('p', null, h('b', null, `Score x${r.bonus} `), h('span', { class: 'dim' }, r.bonus >= 1.5 ? 'Hard to trick on, so every trick counts for more.' : 'Every trick is multiplied by this.')), !sec && r.id !== now.id && h('p', { class: 'dim' }, `Compared with your ${now.name}.`), msg));
  }
  function boatInfo(b: BoatDef, stat?: BoatStat) {
    const own = !!s.boats[b.id], lv = levelsOf(s, b.id), sec = !!b.secret && !own, now = own ? boatStats(b, lv) : boatStats(boatDef(s.pick.boat), levelsOf(s, s.pick.boat)), next = stat ? { ...lv, [stat]: Math.min(MAX_LEVEL, lv[stat] + 1) } : lv, show = boatStats(b, next);
    void a.stage.show(sec ? null : { kind: 'boat', id: b.id, levels: next });
    info.replaceChildren(...kids(h('h2', null, sec ? 'Secret boat' : b.name), h('p', null, sec ? FEATS.find((f) => f.id === b.id)?.hint : b.blurb), hint(b.id), !sec && (Object.keys(show) as BoatStat[]).map((k) => statBar(BOAT_STAT_INFO[k].name, BOAT_STAT_INFO[k].what, show[k], now[k])), !sec && h('p', { class: 'dim' }, own ? (stat ? 'Green shows what this level adds.' : 'Pick a part below the boat to upgrade it.') : `Compared with your ${boatDef(s.pick.boat).name}.`), msg));
  }
  function lookInfo(i: ShopItem) {
    const own = s.cosmetics.includes(i.id), hidden = !!i.secret && !own; if (hidden) { clearTimeout(rt); void a.stage.show(null); info.replaceChildren(...kids(h('h2', null, '???'), h('p', null, i.secret), h('p', { class: 'dim' }, 'A suit nobody sells. Find it and it is yours.'), msg)); return; }
    if (i.slot === 'graphic') void a.stage.show({ kind: 'ride', id: ['board', 'skate', 'foil', 'knee'].includes(rideDef(s.pick.ride).cls) ? s.pick.ride : 'proboard', graphic: String(i.index) }); else if (i.slot === 'outfit') { clearTimeout(rt); rt = window.setTimeout(() => void a.stage.show({ kind: 'rider', look: a.dressed(i.id) }), 160); } else void a.stage.show({ kind: 'trick', id: 'fs360' });
    info.replaceChildren(...kids(h('h2', null, i.name), i.slot === 'outfit' && h('span', { class: 'stamp', style: 'align-self:flex-start' }, rank(i)), h('p', null, i.blurb), i.earn && !own && prize(i), (i.color !== undefined) && h('div', { style: `height:3.4rem;border-radius:.3rem;box-shadow:inset 0 0 0 .16rem var(--ink);background:repeating-linear-gradient(115deg,${css(i.color)} 0 2.4rem,${css(i.color2)} 2.4rem 3rem)` }), h('p', { class: 'dim' }, own ? (i.slot === 'outfit' ? `Yours. Enter puts it on or takes it off.${outfit(i.id)?.colors.length ? ' Change its colours under Character.' : ''}` : 'Yours. Enter uses it.') : 'Looks only. It never changes your stats.'), msg));
  }
  const kids = (...k: Kid[]) => { const d = h('div'); for (const x of k.flat(3)) if (x) d.append(x as Node); return [...d.childNodes]; };

  function draw(focus = '') {
    top.replaceChildren(tabs([['rides', 'Rides'], ['boats', 'Boats'], ['clothes', 'Clothes'], ['colours', 'Colours']], tab, (id) => { tab = id as Tab; armed = ''; cur = ''; draw(); (list.querySelector('.row') as HTMLElement)?.focus(); }));
    const y = list.scrollTop, out: Kid[] = [];
    if (tab === 'rides') for (const r of RIDES) { const own = s.rides.includes(r.id), sec = !!r.secret && !own; out.push(row(r.id, sec ? 'Secret ride' : r.name, tail(r.id, r.price, own, s.pick.ride === r.id, sec ? r.secret : ''), () => rideInfo(r), () => { if (own) { s.pick.ride = r.id; a.sound('equip'); a.equip(); a.persist(); draw(r.id); } else if (sec) a.sound('deny'); else tryBuy({ kind: 'ride', id: r.id, name: r.name, price: r.price }, () => { s.pick.ride = r.id; }); })); }
    if (tab === 'boats') for (const b of BOATS) {
      const own = !!s.boats[b.id], sec = !!b.secret && !own, on = s.pick.boat === b.id;
      out.push(row(b.id, sec ? 'Secret boat' : b.name, tail(b.id, b.price, own, on, sec ? b.secret : ''), () => boatInfo(b), () => { if (own) { s.pick.boat = b.id; a.sound('equip'); a.equip(); a.persist(); draw(b.id); } else if (sec) a.sound('deny'); else tryBuy({ kind: 'boat', id: b.id, name: b.name, price: b.price }, () => { s.pick.boat = b.id; }); }));
      if (own && on) { const lv = levelsOf(s, b.id); for (const k of Object.keys(lv) as BoatStat[]) { const id = `${b.id}.${k}`, full = lv[k] >= MAX_LEVEL, price = upgradePrice(b.upCost, lv[k] + 1); out.push(row(id, BOAT_STAT_INFO[k].name, full ? h('span', { class: 'tick' }, 'Full') : armed === id ? h('span', { class: 'stamp' }, 'Enter to buy') : buck(price, price > s.bucks), () => boatInfo(b, full ? undefined : k), () => { if (!full) tryBuy({ kind: 'upgrade', id, boat: b.id, stat: k, name: id, price }, () => {}); }, h('span', { class: 'levels', style: 'margin-left:1rem', 'aria-label': `level ${lv[k]} of 5` }, [0, 1, 2, 3, 4].map((i) => h('i', { class: i < lv[k] ? 'on' : '' }))))); } }
    }
    const item = (i: ShopItem, on: boolean, use: () => void) => row(i.id, i.secret && !s.cosmetics.includes(i.id) ? '???' : i.name, tail(i.id, i.price, s.cosmetics.includes(i.id), on, forSale(i) ? '' : 'prize'), () => lookInfo(i), () => { if (s.cosmetics.includes(i.id)) { use(); a.sound('equip'); a.equip(); a.persist(); draw(i.id); } else if (!forSale(i)) { a.sound('deny'); note(i.earn ?? 'Not for sale. Go and look for it.'); } else tryBuy({ kind: 'cosmetic', id: i.id, name: i.name, price: i.price }, use); }, i.color !== undefined && h('span', { class: 'chip', style: `background:linear-gradient(120deg,${css(i.color)} 55%,${css(i.color2)} 55%)` }));
    if (tab === 'clothes') { const worn = Object.values(a.look().outfit).map((w) => w?.id), names: [string, string][] = [['full', 'Full outfits'], ['suit', 'Wetsuits'], ['top', 'Tops'], ['bottom', 'Bottoms'], ['vest', 'Vests'], ['head', 'Headgear'], ['eyes', 'Eyewear'], ['gloves', 'Gloves'], ['feet', 'Footwear'], ['neck', 'Neck'], ['back', 'Back']]; for (const [slot, n] of names) { const l = CLOTHES.filter((c) => c.wear === slot).sort((x, y2) => (forSale(x) ? x.price : x.secret ? 9e9 : 8e9) - (forSale(y2) ? y2.price : y2.secret ? 9e9 : 8e9)); if (l.length) out.push(h('h3', { class: 'group' }, n), ...l.map((i) => item(i, worn.includes(i.id), () => a.wear(i.id)))); } }
    if (tab === 'colours') for (const [n, l, k] of [['Board graphics', GRAPHICS, 'graphic'], ['Ropes', ROPES, 'rope'], ['Spray', SPRAYS, 'spray']] as [string, ShopItem[], 'graphic' | 'rope' | 'spray'][]) out.push(h('h3', { class: 'group' }, n), ...l.map((i) => item(i, s.pick[k] === i.id, () => { s.pick[k] = i.id; })));
    list.replaceChildren(...kids(...out)); list.scrollTop = y; if (focus) { const f = list.querySelector(`[data-row="${focus}"]`) as HTMLElement | null; f?.focus({ preventScroll: true }); }
  }
  el.append(h('header', null, h('h1', null, 'Garage'), top), purse(s.bucks), h('div', { class: 'body' }, h('div', { class: 'list tm-panel' }, list), h('div', { class: 'gap' }), h('div', null, info)), foot(['↑ ↓', 'Look'], ['Enter', 'Buy or use'], ['Q E', 'Next tab'], ['Esc', 'Back'])); draw();
  const start = tab === 'rides' ? s.pick.ride : tab === 'boats' ? s.pick.boat : goTo; goTo = ''; void btn;
  return { el, name: 'garage', first: (start && (list.querySelector(`[data-row="${start}"]`) as HTMLElement)) || (list.querySelector('.row') as HTMLElement), back: () => a.back(), closed: () => { clearTimeout(rt); void a.stage.show(null); }, key: (e) => { if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.repeat) { const o: Tab[] = ['rides', 'boats', 'clothes', 'colours'], n = o[(o.indexOf(tab) + (e.code === 'KeyE' ? 1 : 3)) % 4]; (top.querySelector(`[data-tab="${n}"]`) as HTMLElement).click(); return true; } return false; } };
}
