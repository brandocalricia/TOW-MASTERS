// Pieces every online page shares: faces, names, the first questions, the menu behind a name, and drawing again without losing the place.
// Whatever other players typed goes into the page as plain text only.
import { h, fill, num, type Kid } from './dom.ts';
import { btn } from './controls.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';
import type { Mode } from '../net/match.ts';
import { WHY, type Friend, type Kit, type Person } from '../net/lobby.ts';
import { MAPS, MAP_ORDER } from '../data/maps.ts';
import { boat, ride, type BoatId, type RideId } from '../data/gear.ts';
import { cleanLook, NEUTRAL } from '../data/look.ts';
import { visibleOutfit } from '../data/outfits.ts';
import { css } from '../game/netplay.ts';
import { join, watchRide } from './online-friends.ts';
import { ask } from './screens.ts';

export const MODES: [Mode, string, string][] = [['trick', 'Trick battle', 'Most points when the time is up wins. A fall costs your combo and three seconds.'], ['last', 'Last one riding', 'One fall and you are out. The last one on the water wins.'], ['free', 'Free ride together', 'No clock and no winner. Just ride side by side.']];
export const modeName = (m: Mode) => MODES.find((x) => x[0] === m)![1];
export const nth = (n: number) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
export const minutes = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const FACT = 'Riding online stores your name and tag, your friends, your messages for 30 days, and your scores. A report keeps the last messages for up to 180 days. No email, no password.';
/** Said wherever riding online begins. */
export const ADULT = WHY.adult;
/** The sign for "Do not disturb". */
export const moon = (): HTMLElement => h('span', { class: 'moon', title: 'Do not disturb is on', 'aria-label': 'Do not disturb is on', html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3a9.500 9.500 0 1 0 6 13A8 8 0 0 1 15 3z" fill="currentColor"/></svg>' });
/** "Ana#4821", the tag quieter than the name. */
export const who = (p: { name: string; tag: string }): Kid => h('span', { class: 'who' }, h('b', null, p.name), h('span', { class: 'tag' }, p.tag === 'BOT' ? ' (bot)' : '#' + p.tag));
export const dot = (color: string) => h('i', { class: 'pdot', style: `background:${color}` });
export const seen = (f: Friend) => (f.state === 'riding' ? 'Riding' : f.state === 'on' ? 'Online' : 'Away');
export const gearLine = (k: Kit) => { const n = Object.values(k.levels ?? {}).reduce((x, y) => x + (Number(y) || 0), 0); return `${ride(k.ride as RideId)?.name ?? 'Own ride'}, ${boat(k.boat as BoatId)?.name ?? 'own boat'}${n ? ` with ${n} ${n === 1 ? 'upgrade' : 'upgrades'}` : ''}`; };

/** A small printed portrait in the rider's own colors. Everything is checked first: a look from another player can hold anything. */
export function face(look: unknown, slot = 0): HTMLElement {
  const l = cleanLook(look ?? NEUTRAL), v = visibleOutfit(l), ink = '#15193d', id = l.hair.id, top = v.suit ?? v.top ?? v.vest, shirt = top?.c[0] ?? l.skin, trim = (v.vest ?? top)?.c[1] ?? shirt, hat = v.head, cap = hat?.c[0] ?? '', S = `stroke="${ink}" stroke-width="3" stroke-linejoin="round"`;
  const long = /long|bob|loc|braid|mullet|pony|plait|wave/.test(id), big = /afro|curl|shag|twist/.test(id), tall = /mohawk|top|bun|quiff/.test(id), none = id === 'shaved' || id === 'none';
  const back = none || hat && !long ? '' : big ? `<circle cx="40" cy="30" r="23" fill="${l.hair.color}" ${S}/>` : long ? `<path d="M18 34C16 8 64 8 62 34L65 62H15Z" fill="${l.hair.color}" ${S}/>` : '';
  const front = none || hat ? '' : `<path d="M22 32C20 12 60 10 58 32C52 24 44 24 38 26C32 27 26 27 22 32Z" fill="${l.hair.color}" ${S}/>${tall ? `<path d="M31 15C30 2 50 2 49 15Z" fill="${l.hair.color}" ${S}/>` : ''}`;
  const lid = hat ? `<path d="M20 29C20 8 60 8 60 29Z" fill="${cap}" ${S}/><path d="M18 29H66" stroke="${hat.c[1] ?? cap}" stroke-width="5" stroke-linecap="round"/>` : '', eyes = v.eyes ? `<path d="M25 34H55V39C55 45 43 45 41 38H39C37 45 25 45 25 39Z" fill="${v.eyes.c[0] ?? ink}" ${S}/>` : `<circle cx="33" cy="38" r="2.4" fill="${ink}"/><circle cx="47" cy="38" r="2.4" fill="${ink}"/>`;
  return h('span', { class: 'face', html: `<svg viewBox="0 0 80 80" aria-hidden="true"><rect width="80" height="80" fill="${css(slot)}"/>${back}<path d="M8 84C8 62 26 60 40 60S72 62 72 84Z" fill="${shirt}" ${S}/><path d="M32 60C34 68 46 68 48 60" fill="${trim}" ${S}/><path d="M34 50H46V62H34Z" fill="${l.skin}"/><path d="M23 32C23 18 57 18 57 32C57 48 50 56 40 56S23 48 23 32Z" fill="${l.skin}" ${S}/>${eyes}<path d="M35 47Q40 51 46 46" fill="none" ${S}/>${front}${lid}</svg>` });
}

/** Draws again after a change, but only when something on this page really is different, and puts the highlight and the scrolling back. */
export function painter(el: HTMLElement, about: () => unknown, draw: () => void): (force?: boolean) => void {
  let was: string | null = null;
  return (force = false) => {
    const now = JSON.stringify(about()) ?? ''; if (!force && now === was) return; was = now; const f = document.activeElement as HTMLElement | null, had = f && el.contains(f) ? f.dataset.go ?? '' : null, at = [...el.querySelectorAll<HTMLElement>('[data-keep]')].map((x) => [x.dataset.keep!, x.scrollTop] as const);
    draw(); for (const [k, y] of at) { const x = el.querySelector<HTMLElement>(`[data-keep="${k}"]`); if (x) x.scrollTop = y; }
    if (f instanceof HTMLInputElement && f.isConnected && el.contains(f)) { if (document.activeElement !== f) f.focus({ preventScroll: true }); return; } // whoever is typing goes on typing: the next Space must never press a button
    if ((had !== null || document.activeElement === document.body) && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>(`[data-go="${CSS.escape(had ?? '')}"]:not([disabled])`) ?? el.querySelector<HTMLElement>('button:not([disabled])'))?.focus({ preventScroll: true });
  };
}
export const copy = (text: string, done: () => void, failed: () => void) => { const p = navigator.clipboard?.writeText(text); if (p) p.then(done, failed); else failed(); };
/** A button that copies and says so on itself. */
export function copyBtn(label: string, text: () => string, cls = '', extra: Record<string, unknown> = {}, now = () => label): HTMLElement { let t = 0; const b = btn(label, () => copy(text(), () => { b.style.minWidth = `${b.offsetWidth}px`; /* the buttons beside it stay where they are */ b.textContent = 'Copied'; clearTimeout(t); t = window.setTimeout(() => { b.textContent = now(); b.style.minWidth = ''; }, 1800); }, () => { b.textContent = 'Copying is blocked'; }), cls, extra); return b; }
export const field = (label: string, ph: string, max: number, go: () => void, extra: Record<string, unknown> = {}): HTMLInputElement => { const i = h('input', { type: 'text', 'aria-label': label, placeholder: ph, maxlength: max, autocomplete: 'off', spellcheck: 'false', ...extra }) as HTMLInputElement; i.addEventListener('commit', go); return i; };
export const box = (name: string, el: HTMLElement, first: HTMLElement | null, back: () => void, closed?: () => void): Screen => ({ name, first, back, closed, el: h('div', { class: 'dialog' }, el) });
export const sheet = (...k: Kid[]) => h('div', { class: 'tm-panel slap' }, ...k);

// ---------- the first time
/** Everything online goes through here once: 18 or older, a name, the recovery code. Riding alone never does. */
export function gate(a: App, then: () => void): void { if (a.net.known) { a.net.open(); then(); } else a.over(signUp(then)); }
let grown = false; /* said once, it holds until the page closes */
export const signUp = (then: () => void) => (a: App): Screen => {
  const el = sheet(), step = (first: HTMLElement, ...k: Kid[]) => { el.replaceChildren(); el.append(h('div', { class: 'signup' }, ...k)); if (a.nav.screen === me) a.nav.focus(first); }, msg = h('p', { class: 'msg bad', role: 'alert' }), finish = () => { a.back(); then(); };
  const busy = async <T,>(b: HTMLElement, f: () => Promise<{ ok: T | null; text?: string }>, good: (x: T) => void, wrong?: () => void) => { if ((b as HTMLButtonElement).disabled) return; (b as HTMLButtonElement).disabled = true; msg.textContent = 'One moment...'; const r = await f(); (b as HTMLButtonElement).disabled = false; if (!el.isConnected) return; if (r.ok) { msg.textContent = ''; good(r.ok); } else { msg.textContent = r.text ?? 'That did not work. Try again.'; a.sound('error'); if (wrong) wrong(); else el.querySelector('input')?.focus(); } };
  const age = () => { const yes = btn('Yes, I am', () => { grown = true; name(); }, 'main', { 'data-go': 'yes' }); return [yes, h('h2', null, 'Are you 18 or older?'), h('p', null, ADULT, ' You ride and write with other people there.'), h('div', { class: 'btns' }, btn('No', young, '', { 'data-go': 'no' }), yes)] as const; };
  const young = () => { const ok = btn('Back', () => a.back(), 'main'); step(ok, h('h2', null, 'Not yet, then'), h('p', null, 'Riding online opens at 18. Everything else in the game is yours.'), h('div', { class: 'btns' }, ok)); };
  const name = () => {
    msg.textContent = ''; const make = btn('Create my account', () => { const t = i.value.trim(), n = (t.match(/[\p{L}\p{N}]/gu) ?? []).length, why = n < 3 ? 'A name needs at least 3 letters or numbers.' : !/\p{L}/u.test(t) ? 'A name needs at least one letter.' : ''; if (why) { msg.textContent = why; a.sound('error'); i.focus(); return; } void busy(make, () => a.net.signUp(t), code); }, 'main', { 'data-go': 'make' }), i = field('Your name online', 'Your name', 16, () => make.click(), { 'data-go': 'name' });
    step(i, h('h2', null, 'Pick a name'), h('p', null, 'Others see it. It does not have to be your real one. 3 to 16 letters or numbers.'), i, msg, h('div', { class: 'btns' }, btn('I already have an account', again, '', { 'data-go': 'have' }), make), h('p', { class: 'dim small' }, ADULT, ' ', FACT));
  };
  const again = () => {
    msg.textContent = ''; const go = btn('Bring it back', () => { void busy(go, () => a.net.signBack(w.value.trim(), c.value.trim()), code, () => { if (msg.textContent === WHY.key) msg.textContent = 'This name and this code do not belong together. Check the number after the name and every letter of the code.'; c.focus(); c.select(); }); }, 'main', { 'data-go': 'bring' }), w = field('Name and tag', 'Name#1234', 24, () => c.focus(), { 'data-go': 'who' }), c = field('Recovery code', 'ABCD-EFGH-JKLM-NPQR', 24, () => go.click(), { 'data-go': 'code' });
    const old = a.net.on.account; if (a.net.locked && old) w.value = `${old.name}#${old.tag}`; step(a.net.locked && old ? c : w, h('h2', null, 'Welcome back'), h('p', null, a.net.locked ? 'Your account was opened on another computer. Your recovery code brings it back here; the other computer is signed out.' : 'Type your name with its number, and the recovery code you kept. The other computer is signed out.'), w, c, msg, h('div', { class: 'btns' }, btn('Back', name, '', { 'data-go': 'back' }), go));
  };
  let kept = false; const code = () => { kept = true; const go = btn('I kept it', finish, 'main', { 'data-go': 'kept' }), cp = copyBtn('Copy the code', () => `${a.net.on.account!.name}#${a.net.on.account!.tag} ${groups(a.net.on.account!.recover)}`, '', { 'data-go': 'copy' }); step(cp, h('h2', null, 'Keep this code'), h('p', null, 'You are ', who(a.net.on.account!), '. This code is the only way back to your name and your friends, on another computer or if this browser forgets you. Nobody can send it to you. An older code no longer works.'), h('div', { class: 'codebox' }, groups(a.net.on.account!.recover)), h('div', { class: 'btns' }, cp, go)); };
  const [first, ...start] = age(); el.append(h('div', { class: 'signup' }, ...start)); const me: Screen = box('signup', el, first, () => (kept ? finish() : a.back())); /* the account is there by then: closing the box counts as having read the code */ if (a.net.locked) { again(); me.first = el.querySelector('[data-go=code]') ?? el.querySelector('input')!; } else if (grown) { name(); me.first = el.querySelector('input')!; } return me;
};
export const groups = (c: string) => c.replace(/[^A-Za-z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-');

// ---------- behind a name
export const isBlocked = (a: App, id: string) => !!a.net.on.me?.blocked.some((f) => f.id === id);
/** Portrait, favourite ride, wins and best scores. Every line has its place from the start, so nothing jumps when the answer comes. */
function playerCard(a: App, p: Person, slot: number): { el: HTMLElement; draw: () => void; off: () => void } {
  const el = h('div', { class: 'pcard' }), n = a.net; n.askCard(p.id);
  const draw = painter(el, () => [n.card(p.id)], () => {
    const { card: c, late } = n.card(p.id), wait = c === undefined && !late, w = wait ? '...' : '', best = new Map((Array.isArray(c?.best) ? c.best : []).map((b) => [b.map, Number(b.score) || 0]));
    const fact = (t: string, v: string) => h('div', null, h('small', null, t), h('b', null, v)); el.className = 'pcard' + (c ? '' : wait ? ' wait' : ' none');
    fill(el, h('div', { class: 'head' }, c ? face(c.look, slot) : h('span', { class: 'face blank' }), h('div', { class: 'facts' }, fact('Favourite ride', c ? (c.ride && ride(c.ride as RideId)?.name) || 'None yet' : w), fact('Wins online', c ? !Number(c.played) ? 'None yet' : `${num(Number(c.wins) || 0)} in ${num(Number(c.played) || 0)} ${c.played === 1 ? 'ride' : 'rides'}` : w))),
      h('h3', null, 'Best scores online'), h('p', { class: 'dim small' }, 'From three-minute trick battles.'), h('div', { class: 'best' }, MAP_ORDER.map((m) => h('div', { class: best.get(m) ? '' : 'no' }, h('span', null, MAPS[m].name), h('b', null, c ? (best.get(m) ? num(best.get(m)!) : 'None yet') : w)))),
      !c && !wait && h('p', { class: 'nocard' }, late ? 'The card did not arrive. Try again in a moment.' : 'There is no card to see. This player keeps it to themselves, or is gone.'));
  }); draw(true); const t = window.setTimeout(draw, 6100), t0 = n.card(p.id).late; if (t0) clearTimeout(t); return { el, draw: () => draw(), off: () => clearTimeout(t) };
}
/** What can be done with a person: the same everywhere a name stands. Their card is beside it. */
export const person = (p: Person, seat?: { slot: number; lead: boolean }) => (a: App): Screen => {
  const on = a.net.on, home = (m: Parameters<typeof on.tell>[0]) => { if (!on.tell(m)) a.notices.say('Not connected right now. Try again in a moment.', true); }, list = h('div', { class: 'btns stack' }), pal = () => on.me?.friends.find((f) => f.id === p.id);
  const draw = painter(list, () => { const f = pal(); return [f && [rideOf(a, f), partyOf(a, f)], isBlocked(a, p.id)]; }, () => {
    const b: HTMLElement[] = [], act = (id: string, t: string, f: () => void, cls = '') => { b.push(btn(t, () => { a.back(); f(); }, cls, { 'data-go': 'p-' + id })); }, f = pal(), blocked = isBlocked(a, p.id), code = f && rideOf(a, f), party = f && partyOf(a, f);
    if (code && !blocked) act('watch', 'Watch', () => watchRide(a, p, code), 'main'); if (party && !blocked) act('join', code ? 'Join their party' : 'Join', () => join(a, party));
    if (seat?.lead) { act('lead', 'Make leader', () => on.act({ t: 'host', slot: seat.slot }, 'party')); act('kick', 'Remove from the party', () => on.act({ t: 'kick', slot: seat.slot }, 'party')); }
    if (blocked) act('unblock', 'Unblock', () => home({ t: 'block', id: p.id, on: false })); else {
      if (!f) act('add', 'Add as a friend', () => home({ t: 'add', who: p.id }), 'main'); else { act('forget', 'Delete our messages', () => a.over(ask('Delete these messages?', `Everything you and ${p.name} wrote goes from your side for good. Your friend keeps their copy.`, 'Delete', () => { a.back(); home({ t: 'forget', with: p.id }); a.net.notes.set(p.id, []); a.net.older.set(p.id, false); a.notices.say('Deleted for you. Your friend keeps their copy.', false); a.net.nudge(); }))); act('remove', 'Remove friend', () => a.over(ask(`Remove ${p.name}?`, 'You are no longer friends then. You can send a new request at any time.', 'Remove', () => { a.back(); home({ t: 'remove', id: p.id }); }))); }
      b.push(btn('Report', () => { a.dropBox(); a.over(report(p)); }, '', { 'data-go': 'p-report' })); act('block', 'Block', () => a.over(ask(`Block ${p.name}?`, 'They cannot write to you, invite you or see when you are online. You are no longer friends.', 'Block', () => { a.back(); home({ t: 'block', id: p.id, on: true }); a.notices.say(`${p.name} is blocked. You can undo it under Your account.`, false); })), 'danger');
    }
    fill(list, b, btn('Close', () => a.back(), '', { 'data-go': 'p-close' }));
  }); draw(true);
  const card = isBlocked(a, p.id) || p.tag === 'BOT' ? null : playerCard(a, p, seat?.slot ?? a.net.room?.seats.find((s) => s.id === p.id)?.slot ?? 0), off = a.net.listen({ change: () => { draw(); card?.draw(); } });
  return box('person', h('div', { class: 'tm-panel slap person' + (card ? '' : ' plain') }, h('h2', null, who(p)), card?.el, h('div', { class: 'can' }, list, h('p', { class: 'dim small' }, 'Whoever you block cannot write to you, invite you or see when you are online.'))), list.querySelector('.main') ?? list.querySelector('[data-go=p-close]'), () => a.back(), () => { off(); card?.off(); });
};
/** The ride a friend may be watched in, unless this player is in there too. */
export const rideOf = (a: App, f: Friend) => (f.ride && f.ride !== a.net.on.match?.code && f.ride !== a.net.on.party?.code ? f.ride : '');
/** The party a friend can be joined in. */
export const partyOf = (a: App, f: Friend) => (f.party && f.party !== a.net.on.party?.code ? f.party : '');
const REASONS = ['Insults or threats', 'Hate', 'Sexual messages', 'Rude name', 'Cheating', 'Something else'];
export const report = (p: Person) => (a: App): Screen => {
  let why = REASONS[0]; const text = h('textarea', { rows: 3, maxlength: 300, 'aria-label': 'What happened', placeholder: 'What happened? (optional)', spellcheck: 'false' }) as HTMLTextAreaElement;
  const list = REASONS.map((r) => btn(r, () => { why = r; for (const x of list) x.setAttribute('aria-pressed', String(x.textContent === why)); }, 'small pick', { 'aria-pressed': String(r === why) }));
  const send = btn('Send the report', () => { const ok = a.net.on.tell({ t: 'report', id: p.id, why, text: text.value.trim() }); a.back(); if (!ok) a.notices.say('Not connected right now. Try again in a moment.', true); }, 'main');
  return box('report', sheet(h('h2', null, 'Report ', who(p)), h('p', null, 'The owner of the game reads every report. Their last messages to you are sent along.'), h('div', { class: 'btns' }, ...list), text, h('div', { class: 'btns' }, btn('Cancel', () => a.back()), send)), list[0], () => a.back());
};
