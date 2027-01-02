// The garage: rides and their looks, boats with upgrades and paint, clothes with a fitting room and saved mixes, rope and spray.
// One tab, one kind of thing, one list: left and right change the kind, F what is shown. The highlighted thing stands in the studio.
import { h, type Kid } from './dom.ts';
import { buck, foot, icon, purse } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import { BOATS, RIDES, boat as boatDef, ride as rideDef, type BoatDef, type RideDef } from '../data/gear.ts';
import { BOAT_STAT_INFO, RIDE_STAT_INFO, type BoatStat, type RideStat } from '../data/stats.ts';
import { BOATSKINS, CLOTHES, forSale, GRAPHICS, ROPES, shopItem, SPRAYS, type ShopItem } from '../data/cosmetics-shop.ts';
import { graphicChip } from '../render/rides.ts';
import { comesWith, isBasic, outfit, randomOutfit } from '../data/outfits.ts';
import type { RiderLook, SlotId } from '../data/look.ts';
import { MIX_MAX } from '../game/save.ts';
import { advice, boatStats, buy, claimSponsor, FEATS, levelsOf, type Offer } from '../game/progress.ts';
import { MAX_LEVEL, upgradePrice } from '../data/economy.ts';

type Tab = 'rides' | 'boats' | 'clothes' | 'colours';
const css = (c?: number) => '#' + (c ?? 0).toString(16).padStart(6, '0');
/** Ten cells, filled to `v`. With `from` it shows what would change. */
export function statBar(name: string, what: string, v: number, from = v): HTMLElement {
  const lo = Math.min(v, from), hi = Math.max(v, from), f = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1)), cells = h('div', { class: 'cells' });
  for (let i = 0; i < 10; i++) { const a = Math.max(0, Math.min(1, lo - i)), b = Math.max(0, Math.min(1, hi - i)); cells.append(h('i', null, b > a && h('u', { class: v > from ? 'up' : 'down', style: `transform:scaleX(${b})` }), a > 0 && h('u', { style: `transform:scaleX(${a})` }))); }
  return h('div', { class: 'stat', 'aria-label': `${name} ${f(v)} of 10` }, h('h3', null, name), cells, h('b', { class: v > from + 0.01 ? 'up' : v < from - 0.01 ? 'down' : '' }, f(v)), h('p', { class: 'dim' }, what));
}
type Kind = 'rides' | 'graphic' | 'boats' | 'boatskin' | 'mixes' | SlotId | 'rope' | 'spray'; type Show = 'all' | 'mine' | 'buy' | 'new';
const KINDS: Record<Tab, [Kind, string][]> = {
  rides: [['rides', 'Rides'], ['graphic', 'Ride looks']], boats: [['boats', 'Boats'], ['boatskin', 'Boat paint']],
  clothes: [['mixes', 'My mixes'], ['full', 'Costumes'], ['head', 'Head'], ['eyes', 'Eyes'], ['neck', 'Neck'], ['top', 'Tops'], ['vest', 'Vests'], ['suit', 'Wetsuits'], ['back', 'Back'], ['bottom', 'Bottoms'], ['gloves', 'Gloves'], ['feet', 'Feet']],
  colours: [['rope', 'Ropes'], ['spray', 'Spray']],
};
const TABS: [Tab, string][] = [['rides', 'Rides'], ['boats', 'Boats'], ['clothes', 'Clothes'], ['colours', 'Rope and spray']], SHOW: [Show, string][] = [['all', 'All'], ['mine', 'Mine'], ['buy', 'Can buy'], ['new', 'New']];
/** Everything of one kind. Parts of a secret costume stay out until they are found. */
const stock = (k: Kind, own: (id: string) => boolean): ShopItem[] => (k === 'graphic' ? GRAPHICS : k === 'boatskin' ? BOATSKINS : k === 'rope' ? ROPES : k === 'spray' ? SPRAYS : CLOTHES.filter((c) => c.wear === k && (!c.of || !c.secret || own(c.id))));
const place = (i: ShopItem) => (i.secret ? 9e9 : i.earn ? 8e9 : i.price);
let tab: Tab = 'rides', goTo = ''; const at: Record<Tab, Kind> = { rides: 'rides', boats: 'boats', clothes: 'full', colours: 'rope' };
/** Clothes kept on in the fitting room, not paid for yet. */
let trial: string[] = [];
/** The clothes shop on one item. `home`: where Esc leads, for whoever came from the mirror. */
export const garageAt = (id: string, home?: () => void) => (a: App): Screen => { tab = 'clothes'; at.clothes = outfit(id)?.slot ?? 'full'; goTo = id; const s = garage(a); return home ? { ...s, back: home } : s; };
export function garage(a: App): Screen {
  const s = a.save, el = h('div', { class: 'page garage' }), list = h('div', { class: 'scroll', style: 'flex:1' }), kinds = h('div', { class: 'kinds' }), filter = h('div', { class: 'show' }), info = h('div', { class: 'info tm-panel' }), top = h('div'); let show: Show = 'all', armed = '', cur = '', rt = 0, before: RiderLook['outfit'] | null = null, armedAt = 0;
  a.stage.offset = 0.012; const has = (id: string) => s.cosmetics.includes(id);
  const purseEl = () => el.querySelector('.purse')!.replaceWith(purse(s.bucks)), best = () => (a.v.nextBuy ? advice(s) : null);
  const news = () => { const up = claimSponsor(s); if (up) { a.sound('unlock'); note(`${up.name} sponsors you now. ${up.why}`); } };
  const tryBuy = (o: Offer, then: () => void) => {
    if (o.price > s.bucks) { a.sound('deny'); return note(`You need ${(o.price - s.bucks).toLocaleString('en-US')} more Tow Bucks.`); }
    if (armed !== o.id) { armed = o.id; armedAt = performance.now(); draw(cur); return; } if (performance.now() - armedAt < 350) return; /* a double press is one press, not a yes */
    armed = ''; if (buy(s, o) === 'ok') { trial = trial.filter((x) => !has(x)); a.sound('buy'); then(); a.equip(); a.persist(); purseEl(); draw(cur); news(); } else a.sound('deny');
  };
  const msg = h('p', { class: 'warn', style: 'display:none', role: 'status' }); let mt = 0; const note = (t: string) => { msg.textContent = t; msg.style.display = ''; clearTimeout(mt); mt = window.setTimeout(() => { msg.style.display = 'none'; }, 2600); };
  const tail = (id: string, price: number, owned: boolean, on: boolean, feat = ''): Kid => (owned ? (on ? h('span', { class: 'stamp' }, 'In use') : h('span', { class: 'tick' }, icon('check'))) : feat ? icon('lock') : armed === id ? h('span', { class: 'stamp' }, 'Enter to buy') : buck(price, price > s.bucks));
  const row = (id: string, name: Kid, end: Kid, see: () => void, act: () => void, lead?: Kid) => h('button', { class: 'row', 'data-row': id, onfocus: () => { if (cur !== id) { clearTimeout(mt); msg.style.display = 'none'; /* what it said was about the row before */ const old = armed; cur = id; if (old && old !== id) { armed = ''; if (list.querySelector(`[data-row="${CSS.escape(old)}"] .stamp`)) { draw(id); return; } } } if (s.fresh.includes(id)) { s.fresh = s.fresh.filter((x) => x !== id); marks(); } see(); }, onclick: act }, lead, h('b', { class: 'grow' }, name), end);
  const hint = (id: string) => { const b = best(), t = b?.now?.id === id ? 'Best next buy' : b?.save?.id === id ? 'Worth saving for' : ''; return t ? h('span', { class: 'stamp', style: 'align-self:flex-start' }, t) : null; };
  /** Small button in the info card. The keyboard has a key for each, so the arrows skip them. */
  const act = (label: string, key: string, f: () => void) => h('button', { class: 'act', tabindex: '-1', 'data-hover': 'no', 'data-act': key, onclick: () => { f(); } }, label, h('span', { class: 'key' }, key));

  const prize = (i: ShopItem) => { const f = FEATS.find((x) => x.id === (i.of ?? i.id)), q = f?.progress(s); return h('p', null, h('b', null, i.earn), q && q[0] > 0 ? ` ${q[0].toLocaleString('en-US')} of ${q[1].toLocaleString('en-US')} so far.` : ''); };
  const cap = (t: string) => t[0].toUpperCase() + t.slice(1), badges = (i: ShopItem) => h('div', { class: 'badges' }, h('span', { class: 'gem ' + (i.rarity ?? 'common') }, cap(i.rarity ?? 'common')), i.moves && h('span', { class: 'gem moves' }, 'It moves'), (i.earn || i.place) && h('span', { class: 'gem' }, i.place ? 'Found' : 'Prize'));
  const graphic = () => String(s.pick.graphic === 'graphic-stock' ? 0 : shopItem(s.pick.graphic)?.index ?? 0);
  function rideInfo(r: RideDef) {
    const now = rideDef(s.pick.ride), own = s.rides.includes(r.id), sec = !!r.secret && !own; clearTimeout(rt); /* a rider or a rope still on its way must not take this one's place */ void a.stage.show(sec ? null : { kind: 'ride', id: r.id, graphic: graphic() });
    info.replaceChildren(...kids(h('h2', null, sec ? 'Secret ride' : r.name), h('p', null, sec ? FEATS.find((f) => f.id === r.id)?.hint : r.blurb), hint(r.id), !sec && (Object.keys(r.stats) as RideStat[]).map((k) => statBar(RIDE_STAT_INFO[k].name, RIDE_STAT_INFO[k].what, r.stats[k], now.stats[k])), !sec && h('p', null, h('b', null, `Score x${r.bonus} `), h('span', { class: 'dim' }, r.bonus >= 1.5 ? 'Nobody does tricks on this, so every one counts for much more.' : 'Every trick is multiplied by this.')), !sec && r.id !== now.id && h('p', { class: 'dim' }, `Compared with your ${now.name}.`), msg));
  }
  function boatInfo(b: BoatDef, stat?: BoatStat) {
    const own = !!s.boats[b.id], lv = levelsOf(s, b.id), sec = !!b.secret && !own, now = own ? boatStats(b, lv) : boatStats(boatDef(s.pick.boat), levelsOf(s, s.pick.boat)), next = stat ? { ...lv, [stat]: Math.min(MAX_LEVEL, lv[stat] + 1) } : lv, will = boatStats(b, next);
    clearTimeout(rt); void a.stage.show(sec ? null : { kind: 'boat', id: b.id, levels: next, skin: s.pick.boatskin.slice(9) });
    info.replaceChildren(...kids(h('h2', null, sec ? 'Secret boat' : b.name), h('p', null, sec ? FEATS.find((f) => f.id === b.id)?.hint : b.blurb), hint(b.id), !sec && (Object.keys(will) as BoatStat[]).map((k) => statBar(BOAT_STAT_INFO[k].name, BOAT_STAT_INFO[k].what, will[k], now[k])), !sec && h('p', { class: 'dim' }, own ? (stat ? 'Green shows what this level adds. Every level is a star for your sponsors.' : b.id !== s.pick.boat ? 'Enter tows with it. Its parts are listed once it is in use.' : (Object.keys(will) as BoatStat[]).every((k) => lv[k] >= MAX_LEVEL) ? 'Every part is at its best.' : 'Pick a part below the boat to upgrade it.') : `Compared with your ${boatDef(s.pick.boat).name}.`), msg));
  }
  /** What the rider wears in here: the look, what is being tried on, and the piece under the cursor. */
  const fitted = (...ids: string[]): RiderLook => { let l = a.look(); for (const id of [...trial, ...ids]) l = a.dressed(id, l); return l; };
  const stage = (look: RiderLook, cheer = 0) => { a.stage.turn(tab === 'clothes' && at.clothes === 'back');  clearTimeout(rt); rt = window.setTimeout(() => void a.stage.show({ kind: 'rider', look, cheer }), 40); };
  const sum = () => trial.reduce((n, id) => n + (shopItem(id)?.price ?? 0), 0);
  const keepOn = (id: string) => { const i = shopItem(id); if (!i || i.slot !== 'outfit' || has(id)) return; if (!forSale(i)) { a.sound('deny'); note(i.earn ? 'Not for sale. It has to be earned.' : 'Find it first.'); return; } if (trial.includes(id)) trial = trial.filter((x) => x !== id); else { const o = outfit(id)!; trial = [...trial.filter((x) => { const q = outfit(x)!; return q.slot !== o.slot && !(o.slot === 'full' || q.slot === 'full') && !(q.slot === 'suit' && (o.slot === 'top' || o.slot === 'bottom')) && !(o.slot === 'suit' && (q.slot === 'top' || q.slot === 'bottom')); }), id]; } a.sound('equip'); draw(id); };
  function lookInfo(i: ShopItem) {
    const own = has(i.id), hidden = !!i.secret && !own; if (hidden) { const suit = i.wear === 'full'; clearTimeout(rt); void a.stage.show(null); info.replaceChildren(...kids(h('h2', null, '???'), h('p', null, i.secret), h('p', { class: 'dim' }, suit ? 'A suit nobody sells. Find it and it is yours.' : 'Nobody sells it. Find the place and it is yours.'), msg)); return; }
    if (i.slot === 'graphic' || i.slot === 'boatskin') clearTimeout(rt); if (i.slot === 'graphic') void a.stage.show({ kind: 'ride', id: s.pick.ride === 'barefoot' ? 'proboard' : s.pick.ride, graphic: String(i.index) }); else if (i.slot === 'boatskin') void a.stage.show({ kind: 'boat', id: s.pick.boat, levels: levelsOf(s, s.pick.boat), skin: i.id.slice(9) }); else if (i.slot === 'outfit') stage(Object.values(a.look().outfit).some((w) => w?.id === i.id) ? fitted() : fitted(i.id)); /* what is worn keeps the colours the player gave it */ else { clearTimeout(rt); const c = { color: i.color!, color2: i.color2!, style: i.style }; rt = window.setTimeout(() => void a.stage.show(i.slot === 'rope' ? { kind: 'trick', id: 'tailpress', rope: c } : { kind: 'trick', id: 'fs360', spray: c }), 90); }
    const parts = i.slot === 'outfit' ? comesWith(i.id) : [], of = i.of && outfit(i.of);
    info.replaceChildren(...kids(h('h2', null, i.name), badges(i), h('p', null, i.blurb), i.earn && !own && prize(i), i.place && h('p', null, 'Your prize from ', h('b', null, i.place), '. Nobody sells it.'), i.color !== undefined && i.slot !== 'boatskin' && h('div', { class: 'swatch', style: `background:repeating-linear-gradient(115deg,${css(i.color)} 0 2.4rem,${css(i.color2)} 2.4rem 3rem)` }), parts.length > 0 && h('p', null, h('b', null, `${parts.length} pieces: `), parts.map((x) => outfit(x)?.name).join(', '), '. Wear them one by one with anything.'), of && !own && h('p', null, 'A piece of ', h('b', null, of.name), i.earn ? '.' : '. The whole costume brings all of them.'),
      h('p', { class: 'dim' }, own ? (i.slot === 'outfit' ? `Yours. Enter ${Object.values(a.look().outfit).some((w) => w?.id === i.id) ? 'takes it off' : 'puts it on'}.${outfit(i.id)?.colors.length ? ' Change its colours under Character.' : ''}` : s.pick[i.slot as 'rope'] === i.id ? 'Yours, and in use.' : 'Yours. Enter uses it.') : 'Looks only. It never changes your stats.'), i.slot === 'outfit' && !own && forSale(i) && h('div', { class: 'acts' }, act(trial.includes(i.id) ? 'Take it off again' : 'Keep it on and look on', 'T', () => keepOn(i.id))), msg));
  }

  // ---------- the player's own outfits
  const wearMix = (o: RiderLook['outfit']) => { s.look = { ...a.look(), outfit: structuredClone(o) }; a.equip(); a.persist(); a.sound('equip'); }, names = (o: RiderLook['outfit']) => Object.values(o).map((w) => outfit(w!.id)?.name).filter(Boolean).join(', '), same = (o: RiderLook['outfit']) => JSON.stringify(o) === JSON.stringify(a.look().outfit);
  const saveMix = () => { if (trial.length) { a.sound('deny'); note('A mix holds only what is yours. Buy what you are trying on, or take it off first.'); return; } if (s.mixes.length >= MIX_MAX) { a.sound('deny'); note(`${MIX_MAX} mixes is the most. Delete one first.`); return; } let n = 1; while (s.mixes.some((m) => m.name === `Mix ${n}`)) n++; s.mixes.push({ name: `Mix ${n}`, outfit: structuredClone(a.look().outfit) }); a.persist(); a.sound('stamp'); at.clothes = 'mixes'; tab = 'clothes'; draw(`mix${s.mixes.length - 1}`); };
  /** What was worn before a surprise outlives a reload of the page, not the browser. */
  const keepBefore = () => { try { if (before) sessionStorage.setItem('tm-before', JSON.stringify(before)); else sessionStorage.removeItem('tm-before'); } catch { /* private window: then only until the reload */ } }; try { const b = JSON.parse(sessionStorage.getItem('tm-before') ?? 'null') as RiderLook['outfit'] | null; if (b && typeof b === 'object' && Object.values(b).every((w) => w && outfit(w.id) && (isBasic(outfit(w.id)!) || has(w.id)))) before = b; } catch { /* nothing kept */ }
  const surprise = () => { before ??= structuredClone(a.look().outfit); keepBefore(); wearMix(randomOutfit(Math.random, (id) => isBasic(outfit(id)!) || has(id))); trial = []; draw('random'); };
  /** The little pictures of the ride looks come one by one: drawing all forty at once would hold the page up. */
  const paintChips = () => { const todo = [...list.querySelectorAll<HTMLElement>('[data-row] i.lead')].filter((e) => !e.dataset.done), one = () => { const e = todo.shift(); if (!e || !e.isConnected) return; e.dataset.done = '1'; const id = (e.parentElement as HTMLElement).dataset.row!, i = GRAPHICS.find((g) => g.id === id); if (i?.index && !(i.secret && !has(id))) { e.style.backgroundImage = graphicChip(i.index); e.style.backgroundSize = 'cover'; } setTimeout(one, 8); }; one(); };
  const dropMix = (k: number) => { if (armed !== 'drop' + k) { armed = 'drop' + k; note('Press Delete again to throw this mix away. The clothes stay yours.'); return; } armed = ''; msg.style.display = 'none'; s.mixes.splice(k, 1); a.persist(); a.sound('close'); draw(s.mixes.length ? `mix${Math.min(k, s.mixes.length - 1)}` : 'save'); };
  const rename = (k: number) => { const box = h('input', { type: 'text', maxlength: 24, value: s.mixes[k].name, 'aria-label': 'Name of the mix', spellcheck: 'false', 'data-hover': 'no' }), keepName = () => { if (box.dataset.off) return false; box.dataset.off = '1'; const n = box.value.replace(/\s+/g, ' ').trim(); if (n) s.mixes[k].name = n; a.persist(); return true; }; box.addEventListener('commit', () => { if (keepName()) draw(`mix${k}`); }); box.addEventListener('blur', () => { if (keepName()) setTimeout(() => { if (el.isConnected) draw(list.contains(document.activeElement) ? cur : ''); }); }); /* clicking elsewhere keeps the name as well */ info.querySelector('h2')?.replaceWith(box); box.focus(); box.select(); };
  function mixInfo(k: number) { const m = s.mixes[k]; stage({ ...a.look(), outfit: structuredClone(m.outfit) }); info.replaceChildren(...kids(h('h2', null, m.name), h('p', null, names(m.outfit)), h('p', { class: 'dim' }, same(m.outfit) ? 'You are wearing it.' : 'Enter puts it on.'), h('div', { class: 'acts' }, act('Rename', 'R', () => rename(k)), act('Save what I wear here', 'O', () => { m.outfit = structuredClone(a.look().outfit); a.persist(); a.sound('stamp'); draw(`mix${k}`); }), act('Delete', 'Del', () => dropMix(k))), msg)); }
  const plain = (head: string, ...text: Kid[]) => { stage(a.look()); info.replaceChildren(...kids(h('h2', null, head), text, msg)); };

  const kids = (...k: Kid[]) => { const d = h('div'); for (const x of k.flat(3)) if (x) d.append(x as Node); return [...d.childNodes]; };
  const freshIn = (k: Kind) => s.fresh.some((id) => { const i = shopItem(id); return !!i && (i.slot === 'outfit' ? i.wear === k : i.slot === k); }), freshTab = (t: Tab) => KINDS[t].some(([k]) => freshIn(k));
  const chip = (cls: string, id: string, name: Kid, on: boolean, dot: boolean, f: () => void) => h('button', { class: cls + (on ? ' on' : '') + (dot ? ' dot' : ''), tabindex: '-1', 'aria-pressed': String(on), 'data-pick': id, 'data-hover': 'no', onclick: f }, name);
  const setKind = (k: Kind) => { at[tab] = k; armed = cur = ''; a.sound('tab'); draw(); first(); }, setShow = (q: Show) => { show = q; armed = ''; a.sound('toggle'); draw(cur); if (!list.contains(document.activeElement)) first(); }, setTab = (t: Tab) => { tab = t; armed = cur = ''; draw(); first(); };
  const first = () => { const l = [...list.querySelectorAll<HTMLElement>('.row')], on = l.find((r) => r.querySelector('.stamp')?.textContent === 'In use'); (on ?? l[0] ?? top.querySelector<HTMLElement>('[aria-selected=true]'))?.focus({ preventScroll: true }); (document.activeElement as HTMLElement)?.scrollIntoView({ block: 'nearest' }); };
  /** The bars above the list, with a dot on everything that holds something new. */
  function marks() {
    const held = document.activeElement as HTMLElement | null, wasTab = held && top.contains(held) ? held.dataset.tab : '';
    top.replaceChildren(h('div', { class: 'tm-tabs', role: 'tablist' }, TABS.map(([id, n]) => h('button', { role: 'tab', class: freshTab(id) ? 'dot' : '', 'aria-selected': String(id === tab), 'data-tab': id, onclick: () => setTab(id) }, n)))); if (wasTab) (top.querySelector(`[data-tab=${wasTab}]`) as HTMLElement)?.focus({ preventScroll: true });
    kinds.replaceChildren(...KINDS[tab].map(([k, n]) => chip('kind', k, n, at[tab] === k, freshIn(k), () => setKind(k))));
    const k = at[tab], plainList = k === 'rides' || k === 'boats' || k === 'mixes'; filter.style.display = plainList ? 'none' : ''; if (!plainList) { const all = stock(k, has), n: Record<Show, number> = { all: all.length, mine: all.filter((i) => has(i.id)).length, buy: all.filter((i) => !has(i.id) && forSale(i) && i.price <= s.bucks).length, new: all.filter((i) => s.fresh.includes(i.id)).length }; filter.replaceChildren(...SHOW.map(([q, t]) => chip('opt', q, [t, ' ', h('small', null, String(n[q]))], show === q, false, () => setShow(q)))); }
  }
  function draw(focus = '') {
    marks(); const y = list.scrollTop, out: Kid[] = [], k = at[tab];
    if (k === 'rides') for (const r of [...RIDES].sort((x, y2) => (x.secret ? 9e9 : x.price) - (y2.secret ? 9e9 : y2.price))) { const own = s.rides.includes(r.id), sec = !!r.secret && !own; out.push(row(r.id, sec ? 'Secret ride' : r.name, tail(r.id, r.price, own, s.pick.ride === r.id, sec ? r.secret : ''), () => rideInfo(r), () => { if (own) { s.pick.ride = r.id; a.sound('equip'); a.equip(); a.persist(); draw(r.id); } else if (sec) a.sound('deny'); else tryBuy({ kind: 'ride', id: r.id, name: r.name, price: r.price }, () => { s.pick.ride = r.id; }); })); }
    else if (k === 'boats') for (const b of BOATS) {
      const own = !!s.boats[b.id], sec = !!b.secret && !own, on = s.pick.boat === b.id;
      out.push(row(b.id, sec ? 'Secret boat' : b.name, tail(b.id, b.price, own, on, sec ? b.secret : ''), () => boatInfo(b), () => { if (own) { s.pick.boat = b.id; a.sound('equip'); a.equip(); a.persist(); draw(b.id); } else if (sec) a.sound('deny'); else tryBuy({ kind: 'boat', id: b.id, name: b.name, price: b.price }, () => { s.pick.boat = b.id; }); }));
      if (own && on) { const lv = levelsOf(s, b.id); for (const q of Object.keys(lv) as BoatStat[]) { const id = `${b.id}.${q}`, full = lv[q] >= MAX_LEVEL, price = upgradePrice(b.upCost, lv[q] + 1); out.push(row(id, BOAT_STAT_INFO[q].name, full ? h('span', { class: 'tick' }, 'Full') : armed === id ? h('span', { class: 'stamp' }, 'Enter to buy') : buck(price, price > s.bucks), () => boatInfo(b, full ? undefined : q), () => { if (!full) tryBuy({ kind: 'upgrade', id, boat: b.id, stat: q, name: id, price }, () => {}); }, h('span', { class: 'levels', style: 'margin-left:1rem', 'aria-label': `level ${lv[q]} of 5` }, [0, 1, 2, 3, 4].map((i) => h('i', { class: i < lv[q] ? 'on' : '' }))))); } }
    }
    else if (k === 'mixes') {
      out.push(row('save', 'Save what I wear now', h('span', { class: 'cnt' }, `${s.mixes.length} of ${MIX_MAX}`), () => plain('Your mixes', h('p', null, 'Put clothes together, save them here, and change the whole outfit with one press.'), h('p', { class: 'dim' }, names(a.look().outfit))), saveMix, h('i', { class: 'lead plus' }, '+')));
      out.push(row('random', 'Surprise me', '', () => plain('Surprise me', h('p', null, 'A random mix from everything you own. Press again for another.'), h('p', { class: 'dim' }, names(a.look().outfit))), surprise, h('i', { class: 'lead plus' }, '?')));
      if (before) out.push(row('before', 'Back to what I wore before', '', () => { stage({ ...a.look(), outfit: structuredClone(before!) }); info.replaceChildren(...kids(h('h2', null, 'Before the surprise'), h('p', null, names(before!)), msg)); }, () => { wearMix(before!); before = null; keepBefore(); draw('random'); }, h('i', { class: 'lead plus' }, '‹')));
      s.mixes.forEach((m, i) => out.push(row(`mix${i}`, m.name, same(m.outfit) ? h('span', { class: 'stamp' }, 'In use') : '', () => mixInfo(i), () => { wearMix(m.outfit); trial = []; draw(`mix${i}`); }, h('i', { class: 'lead', style: `background:conic-gradient(${Object.values(m.outfit).map((w, n, l) => `${w!.c[0] ?? '#888'} ${(n / l.length) * 100}% ${((n + 1) / l.length) * 100}%`).join(',') || '#888'})` }))));
    }
    else {
      const slot = k === 'graphic' || k === 'boatskin' || k === 'rope' || k === 'spray' ? k : null, worn = Object.values(a.look().outfit).map((w) => w?.id), rich = s.bucks;
      if (trial.length && !slot) { const n = sum(); out.push(row('trial', `Fitting room: ${trial.length} ${trial.length === 1 ? 'piece' : 'pieces'}`, armed === 'trial' ? h('span', { class: 'stamp' }, 'Enter to buy') : buck(n, n > rich), () => { stage(fitted()); info.replaceChildren(...kids(h('h2', null, 'Fitting room'), h('p', null, trial.map((x) => shopItem(x)!.name).join(', ')), h('p', { class: 'dim' }, 'On you for now, not paid for. Enter buys everything together.'), h('div', { class: 'acts' }, act('Take it all off', 'C', () => { trial = []; a.sound('equip'); draw(); first(); })), msg)); }, () => { if (n > rich) { a.sound('deny'); note(`You need ${(n - rich).toLocaleString('en-US')} more Tow Bucks.`); return; } if (armed !== 'trial') { armed = 'trial'; draw('trial'); return; } armed = ''; const all = trial; trial = []; for (const id of all) if (buy(s, { kind: 'cosmetic', id }) === 'ok') a.save.look = a.dressed(id); a.sound('buy'); a.equip(); a.persist(); purseEl(); draw(all[0]); if (!list.contains(document.activeElement)) first(); }, h('i', { class: 'lead plus' }, 'T'))); }
      const l = stock(k, has).filter((i) => show === 'all' || (show === 'mine' ? has(i.id) : show === 'buy' ? !has(i.id) && forSale(i) && i.price <= rich : s.fresh.includes(i.id) || i.id === cur)).sort((x, y2) => place(x) - place(y2));
      for (const i of l) { const own = has(i.id), on = slot ? s.pick[slot] === i.id : worn.includes(i.id), use = () => { if (slot) s.pick[slot] = i.id; else a.wear(i.id); }, c = i.slot === 'outfit' ? outfit(i.id)!.colors : null, bg = i.color !== undefined ? `linear-gradient(120deg,${css(i.color)} 55%,${css(i.color2)} 55%)` : c?.length ? `linear-gradient(120deg,${c[0]} 55%,${c[1] ?? c[0]} 55%)` : '';
        const r = row(i.id, i.secret && !own ? '???' : [i.name, s.fresh.includes(i.id) && h('span', { class: 'stamp isnew' }, 'New'), trial.includes(i.id) && h('span', { class: 'stamp isnew' }, 'On you')], tail(i.id, i.price, own, on, forSale(i) ? '' : 'prize'), () => lookInfo(i), () => { if (own) { use(); a.sound('equip'); a.equip(); a.persist(); draw(i.id); } else if (!forSale(i)) { a.sound('deny'); note(i.earn ? 'Not for sale. It has to be earned.' : 'Not for sale. Go and look for it.'); } else tryBuy({ kind: 'cosmetic', id: i.id, name: i.name, price: i.price }, use); }, h('i', { class: `lead r-${i.rarity ?? 'common'}${i.moves ? ' moves' : ''}`, style: bg && !(i.secret && !own) ? `background:${bg}` : '' })); out.push(r); }
      if (!l.length) out.push(h('p', { style: 'padding:1rem .8rem' }, show === 'mine' ? 'Nothing of yours here yet.' : show === 'buy' ? 'Nothing here for the money you have. Ride a little.' : 'Nothing new here.', ' Press F to see more.'));
      if (!l.length && !out.some((x) => x instanceof HTMLButtonElement)) { cur = ''; if (slot) { clearTimeout(rt); void a.stage.show(null); } else stage(a.look()); info.replaceChildren(...kids(h('h2', null, KINDS[tab].find((x) => x[0] === k)![1]), h('p', null, show === 'mine' ? 'You own none of these yet.' : show === 'new' ? 'Nothing new since your last visit.' : 'Nothing here fits your money yet.'), h('div', { class: 'acts' }, act('Show all of them', 'F', () => { setShow('all'); first(); })), msg)); }
    }
    list.replaceChildren(...kids(...out)); list.scrollTop = y; if (k === 'graphic') paintChips(); if (focus) { const f = list.querySelector(`[data-row="${focus}"]`) as HTMLElement | null; f?.focus({ preventScroll: true }); f?.scrollIntoView({ block: 'nearest' }); }
    feet.replaceChildren(...foot(...([['↑ ↓', 'Look'], ['← →', 'Next kind'], ['Enter', k === 'mixes' ? 'Wear or save' : 'Buy or use'], ...(filter.style.display ? [] : [['F', 'Show']]), ...(tab === 'clothes' && k !== 'mixes' ? [['X', 'Save mix']] : []), ['Q E', 'Next tab'], ['Drag', 'Turn it'], ['Esc', 'Back']] as [string, string][])).childNodes);
  }
  const feet = foot();
  if (goTo) { const i = shopItem(goTo); if (i && i.slot !== 'outfit') { tab = i.slot === 'graphic' ? 'rides' : i.slot === 'boatskin' ? 'boats' : 'colours'; at[tab] = i.slot; } }
  el.append(h('header', null, h('h1', null, 'Garage'), top), purse(s.bucks), h('div', { class: 'body' }, h('div', { class: 'list tm-panel' }, kinds, filter, list), h('div', { class: 'gap' }), h('div', null, info)), feet); draw();
  const start = goTo || (at[tab] === 'rides' ? s.pick.ride : at[tab] === 'boats' ? s.pick.boat : ''); goTo = '';
  const key = (e: KeyboardEvent): boolean => {
    const f = document.activeElement as HTMLElement; if (f?.tagName === 'INPUT') { if (e.code === 'Escape') { f.dataset.off = '1'; draw(cur); return true; } return false; }
    const c = ({ KeyA: 'ArrowLeft', KeyD: 'ArrowRight' } as Record<string, string>)[e.code] ?? e.code, step = <T,>(l: T[], x: T, by: number) => l[(l.indexOf(x) + by + l.length) % l.length], mix = /^mix(\d)$/.exec(cur);
    if (e.repeat && !c.startsWith('Arrow')) return false;
    if (e.code === 'KeyQ' || e.code === 'KeyE') { const n = step(TABS.map((x) => x[0]), tab, e.code === 'KeyE' ? 1 : -1); (top.querySelector(`[data-tab="${n}"]`) as HTMLElement).click(); return true; }
    if ((c === 'ArrowLeft' || c === 'ArrowRight') && !top.contains(f)) { setKind(step(KINDS[tab].map((x) => x[0]), at[tab], c === 'ArrowRight' ? 1 : -1)); return true; }
    if (e.code === 'KeyF' && !filter.style.display) { setShow(step(SHOW.map((x) => x[0]), show, 1)); return true; }
    if (tab === 'clothes') { if (e.code === 'KeyT') { keepOn(cur); return true; } if (e.code === 'KeyX') { saveMix(); return true; } if (e.code === 'KeyC' && cur === 'trial') { trial = []; a.sound('equip'); draw(); first(); return true; } if (mix) { const k = Number(mix[1]); if (e.code === 'KeyR') { rename(k); return true; } if (e.code === 'KeyO') { s.mixes[k].outfit = structuredClone(a.look().outfit); a.persist(); a.sound('stamp'); draw(cur); return true; } if (e.code === 'Delete' || e.code === 'Backspace') { dropMix(k); return true; } } }
    return false;
  };
  return { el, name: 'garage', first: (start && (list.querySelector(`[data-row="${start}"]`) as HTMLElement)) || (list.querySelector('.row') as HTMLElement), back: () => a.back(), closed: () => { clearTimeout(rt); trial = []; a.persist(); void a.stage.show(null); }, key };
}
