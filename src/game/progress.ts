// Progress rules: payout, goals, unlocks, shopping. Pure functions on the save, shared by the game, the tests and the economy script.
import type { EventId } from '../data/events.ts';
import type { Mode, Place } from '../net/match.ts';
import { BOATS, RIDES, type BoatDef, type BoatId, type RideDef, type RideId } from '../data/gear.ts';
import { MAPS, MAP_ORDER, type MapId } from '../data/maps.ts';
import { GOALS, COLLECT, ITEMS_PER_MAP, goalsOf, type Goal } from '../data/goals.ts';
import { TRICK_BOOK } from '../data/tricks.ts';
import type { BoatStat, BoatStats } from '../data/stats.ts';
import { MAX_LEVEL, PAY, SPONSORS, upgradePrice, type Sponsor } from '../data/economy.ts';
import { LOOK_PRIZES, PLACE_PRIZE, SHOP, forSale, shopItem } from '../data/cosmetics-shop.ts';
import { comesWith, outfit } from '../data/outfits.ts';
import { newLevels, type DriverId, type Levels, type Save } from './save.ts';
import type { RunFacts } from './facts.ts';

// ---------- maps
export const goalsDone = (s: Save, m: MapId) => goalsOf(m).filter((g) => s.goals.includes(g.id)).length;
export function mapOpen(s: Save, m: MapId): boolean { const i = MAP_ORDER.indexOf(m); return i === 0 || (mapOpen(s, MAP_ORDER[i - 1]) && goalsDone(s, MAP_ORDER[i - 1]) >= MAPS[m].needGoals); }
/** Why a map is closed, in words. */
export function mapNeeds(m: MapId): string { const i = MAP_ORDER.indexOf(m); return i === 0 ? '' : `Finish ${MAPS[m].needGoals} goals in ${MAPS[MAP_ORDER[i - 1]].name}`; }

// ---------- gear
/** Everything about the gear that a run is played with. Rides and boats only: clothes, ropes and colours are looks and never get here. */
export const rideSetup = (s: Save) => { const r = RIDES.find((x) => x.id === s.pick.ride) ?? RIDES[0], b = BOATS.find((x) => x.id === s.pick.boat) ?? BOATS[0]; return { ride: r.stats, cls: r.cls, rideBonus: r.bonus, boat: boatStats(b, levelsOf(s, b.id)) }; };
export const boatStats = (b: BoatDef, l: Levels): BoatStats => { const o = {} as BoatStats; for (const k of Object.keys(b.base) as BoatStat[]) o[k] = Math.min(10, b.base[k] + l[k] * b.perLevel); return o; };
export const levelsOf = (s: Save, b: BoatId): Levels => s.boats[b] ?? newLevels();
/** One star for every goal, ride, boat, boat upgrade and hidden place. */
export function starsOf(s: Save): number { let up = 0; for (const b of Object.values(s.boats)) for (const v of Object.values(b!)) up += v; return s.goals.length + s.rides.length - 1 + Object.keys(s.boats).length - 1 + up + s.areas.length; }
/** The sponsor who pays now, the next one, and the stars so far. */
export function sponsorOf(s: Save): { now: Sponsor; next: Sponsor | null; stars: number } { const stars = starsOf(s); let i = 0; while (i + 1 < SPONSORS.length && stars >= SPONSORS[i + 1].stars) i++; return { now: SPONSORS[i], next: SPONSORS[i + 1] ?? null, stars }; }
/** A better sponsor since the last time it was said, once each. */
export function claimSponsor(s: Save): Unlock | null { const n = sponsorOf(s).now, i = SPONSORS.indexOf(n); if (i <= s.sponsor) return null; s.sponsor = i; return { kind: 'sponsor', id: 'sponsor', name: n.name, why: `Every run now pays ${times(n.pay)}.` }; }
/** A multiplier in words: x1, x1.35. */
export const times = (n: number) => 'x' + String(Math.round(n * 100) / 100);

export interface Unlock { kind: 'map' | 'ride' | 'boat' | 'driver' | 'outfit' | 'look' | 'sponsor'; id: string; name: string; why: string }

export interface Feat { kind: 'ride' | 'boat' | 'driver' | 'outfit' | 'look'; id: string; name: string; hint: string; done: (s: Save) => boolean; progress: (s: Save) => [number, number]; /** the prize of this hidden place */ place?: string }
const feat = (kind: Feat['kind'], id: string, name: string, hint: string, n: (s: Save) => number, need: number): Feat => ({ kind, id, name, hint, done: (s) => n(s) >= need, progress: (s) => [Math.min(need, n(s)), need] });
/** Clothes for finishing a whole map. */
export const MAP_PRIZE: Record<MapId, string> = { pine: 'checkshorts', coral: 'captain', redrock: 'heartshades', neon: 'discosuit', glacier: 'viking', sunken: 'knight', storm: 'carbonsuit' };
/** Clothes for winning online, and how many wins each takes. */
export const WIN_PRIZE: [string, number][] = [['winfirst', 1], ['winfive', 5], ['winfifteen', 15], ['winforty', 40]];
/** Things that are earned, never bought. */
export const FEATS: Feat[] = [
  feat('driver', 'randy', 'Randy', 'He only drives for people who finish what they start.', (s) => s.goals.length, 4),
  feat('driver', 'nigel', 'Captain Nigel', 'The Admiral is waiting for a proper track record.', (s) => s.goals.length, 12),
  feat('ride', 'trolley', 'Runaway Trolley', 'It respects people who nearly fall and don’t.', (s) => s.totals.saves, 330),
  feat('ride', 'bathtub', 'Royal Bathtub', 'Nearly every corner of every map hides a place to soak.', (s) => s.areas.length, 12),
  feat('ride', 'saucer', 'Borrowed Saucer', 'Look up at night. Something is looking down.', (s) => (s.seen.includes('saucer') ? 1 : 0), 1),
  feat('boat', 'duckboat', 'Sir Quacksalot', 'Outlast the biggest thing in the water.', (s) => (s.seen.includes('leviathan') ? 1 : 0), 1),
  feat('outfit', 'secret_yeti', 'Yeti Suit', 'Footprints on the fjord. Big ones.', (s) => goalsDone(s, 'glacier'), 7),
  feat('outfit', 'secret_diver', 'Old Diving Suit', 'Somebody is still looking for what was lost below the city.', (s) => (s.items.sunken?.length ?? 0) + (s.items.storm?.length ?? 0), 10),
  feat('outfit', 'secret_skeleton', 'Skeleton Suit', 'It only comes out after dark, and it stays out late.', (s) => Math.floor(s.totals.night / 60), 260),
  feat('outfit', 'astronaut', outfit('astronaut')!.name, outfit('astronaut')!.earn!, (s) => Math.floor(s.totals.night / 60), 320),
  ...(Object.entries(MAP_PRIZE) as [MapId, string][]).map(([m, id]) => feat('outfit', id, outfit(id)!.name, outfit(id)!.earn!, (s) => goalsDone(s, m), 8)),
  ...LOOK_PRIZES.map((p) => { const i = shopItem(p.id)!, per = p.count === 'night' || p.count === 'time' ? 60 : p.count === 'distance' ? 1000 : 1; return feat(i.slot === 'outfit' ? 'outfit' : 'look', p.id, i.name, i.earn!, (s) => (p.count === 'goals' ? s.goals.length : Math.floor(s.totals[p.count] / per)), p.need / per); }),
  ...WIN_PRIZE.map(([id, n]) => feat('outfit', id, outfit(id)!.name, outfit(id)!.earn!, (s) => s.wins, n)),
  ...[...PLACE_PRIZE].map(([a, i]): Feat => ({ ...feat(i.slot === 'outfit' ? 'outfit' : 'look', i.id, i.name, `Found in ${a}.`, (s) => (s.areas.includes(a) ? 1 : 0), 1), place: a })),
  feat('outfit', 'crown', outfit('crown')!.name, outfit('crown')!.earn!, (s) => s.goals.length, GOALS.length),
];
export function owns(s: Save, kind: Feat['kind'], id: string): boolean { return kind === 'ride' ? s.rides.includes(id as RideId) : kind === 'boat' ? !!s.boats[id as BoatId] : kind === 'driver' ? s.drivers.includes(id as DriverId) : s.cosmetics.includes(id); }
function give(s: Save, kind: Feat['kind'], id: string) { if (kind === 'ride') s.rides.push(id as RideId); else if (kind === 'boat') s.boats[id as BoatId] = newLevels(); else if (kind === 'driver') s.drivers.push(id as DriverId); else own(s, id); }
/** A costume brings its pieces. */
function own(s: Save, id: string, bought = false) { for (const x of [id, ...comesWith(id)]) if (!s.cosmetics.includes(x)) { s.cosmetics.push(x); if (x !== id || !bought) s.fresh.push(x); } }
export function claimFeats(s: Save): Unlock[] {
  const out: Unlock[] = [];
  for (const f of FEATS) if (!owns(s, f.kind, f.id) && f.done(s)) { give(s, f.kind, f.id); out.push({ kind: f.kind, id: f.id, name: f.name, why: f.hint }); }
  return out;
}

// ---------- shop
export interface Offer { kind: 'ride' | 'boat' | 'upgrade' | 'cosmetic'; id: string; name: string; price: number; stat?: BoatStat; boat?: BoatId }
export type BuyResult = 'ok' | 'poor' | 'owned' | 'locked';
function pay(s: Save, n: number): boolean { if (s.bucks < n) return false; s.bucks -= n; s.spent += n; return true; }
export const earn = (s: Save, n: number) => { s.bucks += n; s.earned += n; };
export function buy(s: Save, o: Pick<Offer, 'kind' | 'id' | 'stat' | 'boat'>): BuyResult {
  if (o.kind === 'ride') { const r = RIDES.find((x) => x.id === o.id); if (!r || r.secret) return 'locked'; if (s.rides.includes(r.id)) return 'owned'; if (!pay(s, r.price)) return 'poor'; s.rides.push(r.id); return 'ok'; }
  if (o.kind === 'boat') { const b = BOATS.find((x) => x.id === o.id); if (!b || b.secret) return 'locked'; if (s.boats[b.id]) return 'owned'; if (!pay(s, b.price)) return 'poor'; s.boats[b.id] = newLevels(); return 'ok'; }
  if (o.kind === 'upgrade') { const b = BOATS.find((x) => x.id === o.boat), l = b && s.boats[b.id]; if (!b || !l || !o.stat) return 'locked'; if (l[o.stat] >= MAX_LEVEL) return 'owned'; if (!pay(s, upgradePrice(b.upCost, l[o.stat] + 1))) return 'poor'; l[o.stat]++; return 'ok'; }
  const i = shopItem(o.id); if (!i || !forSale(i)) return 'locked'; if (s.cosmetics.includes(i.id)) return 'owned'; if (!pay(s, i.price)) return 'poor'; own(s, i.id, true); return 'ok';
}
export function offers(s: Save): Offer[] {
  const out: Offer[] = [];
  for (const r of RIDES) if (!r.secret && !s.rides.includes(r.id)) out.push({ kind: 'ride', id: r.id, name: r.name, price: r.price });
  for (const b of BOATS) {
    const l = s.boats[b.id];
    if (!l) { if (!b.secret) out.push({ kind: 'boat', id: b.id, name: b.name, price: b.price }); continue; }
    for (const k of Object.keys(l) as BoatStat[]) if (l[k] < MAX_LEVEL) out.push({ kind: 'upgrade', id: `${b.id}.${k}`, boat: b.id, stat: k, name: `${b.name} ${k} ${l[k] + 1}`, price: upgradePrice(b.upCost, l[k] + 1) });
  }
  for (const c of SHOP) if (forSale(c) && !s.cosmetics.includes(c.id)) out.push({ kind: 'cosmetic', id: c.id, name: c.name, price: c.price });
  return out;
}
export const ridePower = (r: RideDef) => { const t = r.stats; return t.edge + t.pop * 1.5 + t.spin * 1.2 + t.stability + t.glide * 0.7 + r.bonus * 12; };
/** The purchase that changes play the most for its price: better gear first, then the cheapest upgrade of the best boat. */
export const bestNextBuy = (s: Save): Offer | null => bestOf(s, (o) => o.price <= Math.max(s.bucks, 600) * 1.6);
/** What to tell the player: the best thing the money is there for right now, and the next ride or boat worth saving for. */
export function advice(s: Save): { now: Offer | null; save: Offer | null } {
  const dear = (o: Offer) => o.price > s.bucks; return { now: bestOf(s, (o) => !dear(o), s.bucks / 4000) /* the more money there is, the less a small price counts */, save: bestOf(s, (o) => dear(o) && o.kind !== 'upgrade') ?? bestOf(s, dear) };
}
/** "Skiff, ballast level 2" instead of the short shop name. */
export const offerName = (o: Offer) => o.name.replace(/ (engine|ballast|tower|hull) (\d)/, (_m, k, n) => `, ${k} level ${n}`);
function bestOf(s: Save, want: (o: Offer) => boolean, ease = 0): Offer | null {
  const best = Math.max(...s.rides.map((id) => ridePower(RIDES.find((r) => r.id === id)!)));
  const top = BOATS.filter((b) => s.boats[b.id]).reduce((a, b) => (b.tier > a.tier ? b : a));
  let pick: Offer | null = null, val = 0;
  for (const o of offers(s)) {
    if (!want(o)) continue;
    let gain = 0;
    if (o.kind === 'ride') gain = 3 + Math.max(0, ridePower(RIDES.find((r) => r.id === o.id)!) - best);
    else if (o.kind === 'boat') gain = (BOATS.find((b) => b.id === o.id)!.tier - top.tier) * 6;
    else if (o.kind === 'upgrade') gain = o.boat !== top.id ? 0.5 /* only its star */ : o.stat === 'ballast' || o.stat === 'tower' ? 2.2 : 1.6;
    const v = (gain / (0.25 + ease + o.price / 1000)) * (o.price <= s.bucks ? 1.5 : 1);
    if (gain > 0 && v > val) { val = v; pick = o; }
  }
  return pick;
}

// ---------- goals
export function goalMet(g: Goal, s: Save, f: RunFacts): boolean {
  if (f.free || g.map !== f.map) return false;
  const q = g.req;
  switch (q.k) {
    case 'stat': return (f.stats[q.stat] as number) >= q.n;
    case 'spot': return !!f.spots[q.spot]?.includes(q.tag);
    case 'count': return (f.tags[q.tag] ?? 0) >= q.n;
    case 'items': return new Set([...(s.items[g.map] ?? []), ...f.items]).size >= q.n;
    case 'secret': return f.stats.secrets.includes(q.area) || s.areas.includes(q.area);
  }
}
export function goalProgress(g: Goal, s: Save, f?: RunFacts): [number, number] | null {
  const q = g.req, done = s.goals.includes(g.id);
  if (q.k === 'items') return [done ? q.n : new Set([...(s.items[g.map] ?? []), ...(f?.map === g.map ? f.items : [])]).size, q.n];
  if (q.k === 'stat' && f?.map === g.map && !done) return [Math.min(q.n, Math.floor(f.stats[q.stat] as number)), q.n];
  if (q.k === 'stat' && q.stat === 'score') return [done ? q.n : Math.min(q.n, s.records[g.map]?.score ?? 0), q.n];
  if (q.k === 'count') return [done ? q.n : f?.map === g.map ? Math.min(q.n, f.tags[q.tag] ?? 0) : 0, q.n];
  return null;
}
/** Marks finished goals and pays them on the spot, so closing the tab never loses one. */
export function claimGoals(s: Save, f: RunFacts): Goal[] {
  const out: Goal[] = [];
  if (f.free) return out;
  for (const g of GOALS) if (g.map === f.map && !s.goals.includes(g.id) && goalMet(g, s, f)) { s.goals.push(g.id); earn(s, g.pay); out.push(g); }
  return out;
}

// ---------- payout
export interface PayLine { label: string; note: string; amount: number; kind: 'base' | 'bonus' | 'boost' | 'goal' | 'cut' }
export interface Payout { lines: PayLine[]; total: number; goals: Goal[]; unlocks: Unlock[]; firstTricks: string[]; record: { score: boolean; combo: boolean; air: boolean }; items: string }
export const repeatsOf = (s: Save, map: MapId, ride: RideId) => { let n = 0; for (const r of s.recent) { if (r.map === map && r.ride === ride) n++; else break; } return n; };
export const isNight = (h: number) => h < 5.5 || h > 20.5;

/** Ends a run: pays it, updates records, book, collectibles and unlocks. `paidGoals` were already claimed live. */
export function finishRun(s: Save, f: RunFacts, paidGoals: Goal[] = [], openAtStart: MapId[] = MAP_ORDER.filter((m) => mapOpen(s, m)), /** already paid during the run: rare sights, the monster */ extras: { note: string; amount: number }[] = [], /** already unlocked during the run */ found: Unlock[] = []): Payout {
  const st = f.stats, lines: PayLine[] = [], first: string[] = [], trick = (id: string) => TRICK_BOOK.find((b) => b.id === id);
  const out: Payout = { lines, total: 0, goals: paidGoals.slice(), unlocks: found.slice(), firstTricks: first, record: { score: false, combo: false, air: false }, items: '' };
  const t = s.totals; t.time += st.time; t.distance += st.distance; t.tricks += st.tricks; t.sigs += st.sigs; t.saves += st.saves;
  if (isNight(f.hour)) t.night += st.time;
  for (const id in f.book) {
    const b = f.book[id], old = s.book[id];
    if (!f.free && !old?.paid) first.push(id);
    s.book[id] = { n: (old?.n ?? 0) + b.n, best: Math.max(old?.best ?? 0, b.best), paid: !!old?.paid || !f.free };
  }
  for (const id of st.shows) if (!s.shows.includes(id)) s.shows.push(id);
  if (f.free) { // what is found stays found; only the pay is for real runs
    for (const a of st.secrets) if (!s.areas.includes(a)) { s.areas.push(a); s.owed.push(a); } if (f.items.length) s.items[f.map] = [...new Set([...(s.items[f.map] ?? []), ...f.items])];
    out.unlocks.push(...claimFeats(s)); return out;
  }
  // A quick restart is not a run yet: it uses up no bonus and leaves no trace in what was ridden last.
  const counts = st.time >= 10 && st.tricks > 0;

  t.runs++; t.coins += st.coins; t.nears += st.nears; t.perfects += st.perfects; t.rails += st.rails; t.falls++;
  const add = (label: string, note: string, amount: number, kind: PayLine['kind'] = 'bonus') => { amount = Math.round(amount); if (amount) lines.push({ label, note, amount, kind }); };
  const base = PAY.scale * Math.pow(Math.max(0, st.score) / PAY.par[f.map], PAY.power);
  add('Score', `${st.score.toLocaleString('en-US')} points`, base, 'base');
  add('Coins', `${st.coins} picked up`, st.coins * PAY.coin, 'base');
  add('Mixed it up', `${st.kinds} different ${st.kinds === 1 ? "trick" : "tricks"}`, Math.min(PAY.kindMax, st.kinds) * PAY.kind);
  if (first.length) add(first.length > 1 ? 'First-time tricks' : 'First-time trick', first.slice(0, 3).map((id) => trick(id)?.name ?? '').join(', ') + (first.length > 3 ? ` and ${first.length - 3} more` : ''), first.reduce((a, id) => a + PAY.firstTrick * (trick(id)?.difficulty ?? 1), 0));
  const rec = s.records[f.map];
  if (!rec && counts) add('New map', MAPS[f.map].name, PAY.newMap);
  if (counts && s.recent.length && !s.recent.some((r) => r.ride === f.ride)) add('Different ride', RIDES.find((r) => r.id === f.ride)!.name, PAY.newRide);
  const lastTwo = s.recent.slice(0, 2);
  if (counts && lastTwo.length && !lastTwo.some((r) => r.map === f.map)) add('Change of scenery', 'You switched maps', base * PAY.fresh);
  const choice = s.rides.length > 1 || MAP_ORDER.filter((m) => mapOpen(s, m)).length > 1, k = !choice || !counts ? 1 : PAY.repeat[Math.min(repeatsOf(s, f.map, f.ride), PAY.repeat.length - 1)];
  if (k < 1) add('Same run again', 'Switch map or ride for full pay', -base * (1 - k), 'cut');
  let secret = 0;
  for (const a of st.secrets) { const first1 = !s.areas.includes(a), isNew = first1 || s.owed.includes(a); secret += isNew ? PAY.secretFirst : PAY.secretAgain; if (first1) s.areas.push(a); s.owed = s.owed.filter((x) => x !== a); }
  add('Hidden places', st.secrets.join(', '), secret);
  if (st.shows.length) add('Sightseeing', MAPS[f.map].showpiece.name, PAY.show);
  if (rec && st.score > rec.score) { out.record.score = true; add('New best score', `Old best ${rec.score.toLocaleString('en-US')}`, PAY.record); }
  out.record.combo = !!rec && st.bestCombo > rec.combo; out.record.air = !!rec && st.longestAir > rec.air;
  if (rec || counts) s.records[f.map] = { score: Math.max(rec?.score ?? 0, st.score), combo: Math.max(rec?.combo ?? 0, st.bestCombo), air: Math.max(rec?.air ?? 0, st.longestAir), runs: (rec?.runs ?? 0) + (counts ? 1 : 0) };

  out.goals.push(...claimGoals(s, f));
  const had = s.items[f.map]?.length ?? 0, all = [...new Set([...(s.items[f.map] ?? []), ...f.items])]; s.items[f.map] = all;
  if (all.length > had) out.items = `${all.length} of ${ITEMS_PER_MAP} ${COLLECT[f.map].many}`;
  // The two multipliers, on everything above.
  const run = Math.max(0, lines.reduce((a, l) => a + l.amount, 0)), mapX = PAY.map[f.map], sp = sponsorOf(s).now, withMap = Math.round(run * mapX);
  add(`Map pays ${times(mapX)}`, MAPS[f.map].name, withMap - run, 'boost'); add(`Sponsor pays ${times(sp.pay)}`, sp.name, Math.round(withMap * sp.pay) - withMap, 'boost');
  const runPay = Math.max(0, lines.reduce((a, l) => a + l.amount, 0)); earn(s, runPay);
  for (const g of out.goals) lines.push({ label: 'Goal', note: g.name, amount: g.pay, kind: 'goal' });
  for (const x of extras) lines.push({ label: 'Rare sight', note: x.note, amount: x.amount, kind: 'goal' });
  out.total = runPay + out.goals.reduce((a, g) => a + g.pay, 0) + extras.reduce((a, x) => a + x.amount, 0);
  if (counts) { s.recent.unshift({ map: f.map, ride: f.ride }); s.recent.length = Math.min(s.recent.length, 6); }
  for (const m of MAP_ORDER) if (mapOpen(s, m) && !openAtStart.includes(m)) out.unlocks.push({ kind: 'map', id: m, name: MAPS[m].name, why: MAPS[m].tagline });
  out.unlocks.push(...claimFeats(s));
  const news = claimSponsor(s); if (news) out.unlocks.push(news); return out;
}
/** An online match, paid like a ride alone, from the points the server counted. The Trick Book and hidden places count too; records stay those of rides alone, because online a fall does not end the ride. */
export function payOnline(s: Save, f: RunFacts, mine: Place, riders: number, mode: Mode, teams = false): Payout {
  const out = finishRun(s, { ...f, free: true }); if (mode === 'free') return out; const add = (label: string, note: string, amount: number, kind: PayLine['kind'] = 'bonus') => { amount = Math.round(amount); if (amount) out.lines.push({ label, note, amount, kind }); };
  const base = PAY.scale * Math.pow(Math.max(0, mine.score) / PAY.par[f.map], PAY.power); add('Score', `${mine.score.toLocaleString('en-US')} points`, base, 'base'); add('Coins', `${f.stats.coins} picked up`, f.stats.coins * PAY.coin, 'base');
  add('Mixed it up', `${f.stats.kinds} different ${f.stats.kinds === 1 ? 'trick' : 'tricks'}`, Math.min(PAY.kindMax, f.stats.kinds) * PAY.kind); if (riders > 1 && mine.score > 0 && mine.place < 3) add(teams ? (mine.place === 1 ? 'Your side won' : 'Your side came second') : mine.place === 1 ? 'Winner' : 'Second place', teams ? 'two against two' : `${riders} riders`, base * (mine.place === 1 ? 0.25 : 0.1));
  const sum = () => out.lines.reduce((a, l) => a + l.amount, 0), run = sum(), mapX = PAY.map[f.map], sp = sponsorOf(s).now, withMap = Math.round(run * mapX); add(`Map pays ${times(mapX)}`, MAPS[f.map].name, withMap - run, 'boost'); add(`Sponsor pays ${times(sp.pay)}`, sp.name, Math.round(withMap * sp.pay) - withMap, 'boost');
  out.total = Math.max(0, sum()); earn(s, out.total); return out;
}
/** One ride and one boat need a rare meeting, and a meeting is luck. Whoever has not had it after eight hours gets better odds with every hour, so nobody waits for one last thing for ever. */
export const luckOf = (s: Save): Partial<Record<EventId, number>> => { const k = 1 + Math.min(9, Math.max(0, s.totals.time / 3600 - 8) / 1.5), l: Partial<Record<EventId, number>> = {}; for (const id of ['saucer', 'leviathan'] as const) if (!s.seen.includes(id)) l[id] = k; return l; };
/** Something rare was seen, or the monster was survived ('leviathan'). The first time pays well and may unlock a secret; surviving the monster again still pays a little. */
export function discover(s: Save, id: string): { first: boolean; pay: number; unlocks: Unlock[] } {
  const first = !s.seen.includes(id), n = Math.round((id === 'leviathan' ? (first ? PAY.monster : PAY.monsterAgain) : first ? PAY.event : 0) * sponsorOf(s).now.pay);
  if (first) s.seen.push(id); if (n) earn(s, n); return { first, pay: n, unlocks: first ? claimFeats(s) : [] };
}
/** A hidden place is reached during a ride: it is kept and its prize given at once, so closing the page loses nothing. The money is paid with the next real run (`owed`). */
export function findPlace(s: Save, area: string): { first: boolean; unlocks: Unlock[] } {
  if (s.areas.includes(area)) return { first: false, unlocks: [] };
  s.areas.push(area); s.owed.push(area); return { first: true, unlocks: claimFeats(s) };
}
/** Share of everything there is to own or finish. */
export function completion(s: Save): number {
  const total = RIDES.length + BOATS.length * 21 + SHOP.length + GOALS.length + 14 + 3;
  let up = 0; for (const b of Object.values(s.boats)) for (const v of Object.values(b!)) up += v;
  return Math.min(1, (s.rides.length + Object.keys(s.boats).length + s.cosmetics.length + s.goals.length + s.areas.length + s.drivers.length + up) / total);
}
