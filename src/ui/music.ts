// The music player: playlists on the left, songs in the middle, what plays next on the right, the playing song at the bottom.
import './music.css';
import { h, fill, type Kid } from './dom.ts';
import { btn } from './controls.ts';
import { cover, listCover } from './covers.ts';
import { audio } from '../audio/audio.ts';
import { creditsAt } from './credits.ts';
import { keyLabel } from '../game/input.ts';
import { pad, padLabel } from '../game/padkeys.ts';
import type { Track } from '../audio/playlist.ts';
import type { MusicChange } from '../audio/music.ts';
import type { ListInfo, ListKind, Repeat } from '../audio/playlist.ts';
import type { App } from '../game/app.ts';
import type { Screen } from './nav.ts';

const svg = (d: string, line = false) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="tm-ico${line ? ' ln' : ''}">${d}</svg>`, P = (d: string) => `<path d="${d}"/>`;
const IC = {
  play: svg(P('M7 3.500 20.500 12 7 20.500z')), pause: svg(P('M6 4h4.500v16H6zM13.500 4H18v16h-4.500z')), next: svg(P('M4 4.500 14.500 12 4 19.500zM16 4.500h4v15h-4z')), prev: svg(P('M20 4.500 9.500 12 20 19.500zM4 4.500h4v15H4z')),
  shuffle: svg(P('M2.500 7H7l9 10h5M2.500 17H7l2.500-2.800M13 9.800 16 7h5M18.500 3.800 21.700 7l-3.200 3.200M18.500 13.800l3.200 3.200-3.200 3.200'), true), repeat: svg(P('M4 12V9.500A3.500 3.500 0 0 1 7.500 6H19M20 12v2.500a3.500 3.500 0 0 1-3.500 3.500H5M16.500 2.800 19.700 6l-3.200 3.200M7.500 14.800 4.300 18l3.200 3.200'), true),
  heart: svg(P('M12 20.500C4.800 15 3 12 3 8.700 3 6 5 4 7.500 4 9.400 4 11 5 12 6.800 13 5 14.600 4 16.500 4 19 4 21 6 21 8.700c0 3.300-1.800 6.300-9 11.800z'), true), plus: svg(P('M12 4v16M4 12h16'), true), check: svg(P('M4 13l5.500 5.500L20 6.500'), true), dots: svg('<circle cx="5" cy="12" r="2.300"/><circle cx="12" cy="12" r="2.300"/><circle cx="19" cy="12" r="2.300"/>'),
  close: svg(P('M5 5l14 14M19 5 5 19'), true), find: svg('<circle cx="10.500" cy="10.500" r="6.500"/>' + P('M15.500 15.500 21 21'), true), grip: svg('<circle cx="8.500" cy="5" r="1.900"/><circle cx="15.500" cy="5" r="1.900"/><circle cx="8.500" cy="12" r="1.900"/><circle cx="15.500" cy="12" r="1.900"/><circle cx="8.500" cy="19" r="1.900"/><circle cx="15.500" cy="19" r="1.900"/>'), loud: svg(P('M3 9v6h4l5.500 4.500v-15L7 9z') + '<path class="w" d="M15.500 8.500a5 5 0 0 1 0 7M18 5.500a9 9 0 0 1 0 13"/>'), mute: svg(P('M3 9v6h4l5.500 4.500v-15L7 9z') + '<path class="w" d="M16 9l5 6M21 9l-5 6"/>'), back: svg(P('M14.500 4.500 7 12l7.500 7.500'), true),
};
const ic = (k: keyof typeof IC) => h('i', { class: 'mi', html: IC[k] });
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const total = (sec: number) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : `${Math.max(1, Math.round(sec / 60))} min`);
const count = (n: number) => (n === 1 ? '1 song' : `${n} songs`);
/** Buttons here do not take the focus when the mouse passes over them, so typing in the search box is never interrupted. */
const b = (cls: string, label: string, on: (e: MouseEvent) => void, kids: Kid, extra: Record<string, unknown> = {}) => h('button', { class: cls, 'aria-label': label || undefined, title: label || undefined, 'data-hover': 'no', onclick: on, ...extra }, kids);
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

/** Drag rows of one height up and down. A line shows where the row will land; the list scrolls when you reach its edge. */
function dragRows(scroll: HTMLElement, box: HTMLElement, o: { height: () => number; count: () => number; row: (t: HTMLElement) => number; drop: (from: number, to: number) => void }) {
  let from = -1, y0 = 0, on = false, el: HTMLElement | null = null, y = 0, raf = 0, top0 = 0; const line = h('div', { class: 'mp-line' });
  const slot = () => Math.max(0, Math.min(o.count(), Math.round((y - box.getBoundingClientRect().top) / o.height())));
  const step = () => { const r = scroll.getBoundingClientRect(), k = y < r.top + 30 ? -1 : y > r.bottom - 30 ? 1 : 0; if (k) scroll.scrollTop += k * 9; line.style.transform = `translateY(${slot() * o.height()}px)`; el!.style.translate = `0 ${Math.max(-from * o.height(), Math.min((o.count() - 1 - from) * o.height(), y - y0 + (scroll.scrollTop - top0)))}px`; raf = requestAnimationFrame(step); };
  const end = (drop: boolean) => { if (on) { cancelAnimationFrame(raf); line.remove(); el!.classList.remove('drag'); box.classList.remove('drags'); el!.style.translate = ''; const s = slot(), to = s > from ? s - 1 : s; if (drop && to !== from) o.drop(from, to); addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true)); } on = false; from = -1; el = null; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', no); };
  const stop = (e: Event) => { e.stopImmediatePropagation(); e.preventDefault(); }, up = () => end(true), no = () => end(false);
  const move = (e: PointerEvent) => { y = e.clientY; if (!on && Math.abs(y - y0) > 5) { on = true; top0 = scroll.scrollTop; el!.classList.add('drag'); box.classList.add('drags'); box.append(line); step(); } };
  box.addEventListener('pointerdown', (e) => { if (e.button) return; const t = (e.target as HTMLElement).closest<HTMLElement>('[data-row]'); if (!t || (e.target as HTMLElement).closest('.mp-act')) return; from = o.row(t); if (from < 0) return; el = t; y = y0 = e.clientY; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', no); });
}

/** A bar you can drag, click, or move with the arrow keys. */
function dial(cls: string, label: string, o: { get: () => number; max: () => number; put: (v: number) => void; done?: (v: number) => void; step: number; text: (v: number) => string }) {
  const u = h('u'), s = h('s'), el = h('div', { class: 'mp-dial ' + cls, role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': 0, 'data-adjust': 1, 'data-hover': 'no' }, h('span', null, u), s); let hold = -1, old = '';
  const draw = (v = hold >= 0 ? hold : o.get()) => { const m = o.max(), k = m > 0 ? Math.min(1, Math.max(0, v / m)) : 0, t = k.toFixed(4) + '/' + m; if (t === old) return; old = t; u.style.transform = `scaleX(${k})`; s.style.left = `${k * 100}%`; el.setAttribute('aria-valuemax', String(Math.round(m))); el.setAttribute('aria-valuenow', String(Math.round(v))); el.setAttribute('aria-valuetext', o.text(v)); };
  const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * o.max(); }, to = (e: PointerEvent) => { hold = at(e); draw(); o.put(hold); };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); to(e); el.onpointermove = to; }); const up = () => { el.onpointermove = null; if (hold >= 0) { const v = hold; hold = -1; o.done?.(v); } }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('adjust', (e) => { const v = Math.max(0, Math.min(o.max(), o.get() + (e as CustomEvent).detail * o.step)); o.put(v); o.done?.(v); draw(v); }); return { el, draw, get held() { return hold; } };
}

/** The playing song with its buttons. The full page, and the small one during a run, both use it. */
function deck(a: App, small: boolean, open?: (artist: string) => void) {
  const M = audio.music, p = M.player, K = (k: 'nextSong' | 'pauseSong') => keyLabel(a.binds[k]);
  const art = h('img', { alt: '' }), title = h('b'), artist = h('span', open ? { onclick: () => { if (M.current && M.state !== 'ended') open(M.current.artist); } } : null), like = b('mp-ib mp-heart', 'Like', () => { if (p.s.now) { p.like(p.s.now.id); M.changed(); } }, ic('heart'));
  const shuffle = b('mp-pill', '', () => M.setShuffle(!p.s.shuffle), null), repeat = b('mp-pill', '', () => M.setRepeat(({ off: 'all', all: 'one', one: 'off' } as Record<Repeat, Repeat>)[p.s.repeat]), null), play = b('mp-go', '', () => M.toggle(), null, { 'data-k': 'play' });
  const now = h('span', { class: 'mp-t' }), all = h('span', { class: 'mp-t' }), seek = dial('seek', 'Place in the song', { get: () => M.time, max: () => M.length, put: () => { now.textContent = mmss(seek.held >= 0 ? seek.held : M.time); }, done: (v) => M.seek(v), step: 5, text: (v) => `${mmss(v)} of ${mmss(M.length)}` });
  const level = () => Math.round(Number(a.v['v.music']) * 100), setLevel = (v: number) => { a.set('v.music', Math.round(Math.max(0, Math.min(100, v))) / 100); volume(); }, quiet = h('div', { class: 'mp-quiet', role: 'status' }), speaker = h('span', { class: 'mp-spk' });
  const vol = dial('vol', 'Music volume', { get: level, max: () => 100, put: setLevel, step: 1, text: (v) => `${Math.round(v)}` }), num = h('input', { type: 'text', inputmode: 'numeric', maxlength: 3, class: 'mp-num', 'aria-label': 'Music volume, 0 to 100', title: 'Music volume, 0 to 100', 'data-hover': 'no' });
  const typed = () => { const v = parseInt(num.value, 10); if (Number.isFinite(v)) setLevel(v); num.value = String(level()); }; num.addEventListener('blur', typed); num.addEventListener('focus', () => num.select()); num.addEventListener('commit', () => { typed(); num.select(); });
  function volume() { const v = level(); vol.draw(); if (document.activeElement !== num || !vol.el.matches(':not(:active)')) num.value = String(v); speaker.innerHTML = v && Number(a.v['v.master']) ? IC.loud : IC.mute; quiet.textContent = Number(a.v['v.master']) === 0 ? 'All sound is at 0 in Settings' : v === 0 ? 'Music volume is at 0' : ''; }
  const row = (cls: string, ...k: Kid[]) => h('div', { class: cls }, ...k);
  const el = row('mp-bar' + (small ? ' small' : ''), row('mp-now', art, row('mp-names', title, artist), like), row('mp-mid', row('mp-keys', shuffle, b('mp-ib', 'Previous song', () => M.prev(), ic('prev')), play, b('mp-ib', `Next song (${K('nextSong')})`, () => M.next(), ic('next')), repeat), row('mp-seek', now, seek.el, all)), row('mp-vol', speaker, vol.el, num, quiet));
  let shown = ''; const text = (e: HTMLElement, v: string) => { if (e.textContent !== v) e.textContent = v; };
  const time = () => { if (seek.held < 0) text(now, mmss(M.time)); text(all, M.length ? mmss(M.length) : ''); seek.draw(); };
  const draw = (c: MusicChange = 'list') => {
    if (c === 'time') { time(); return; } const t = M.current, s = p.s;
    if (shown !== (t?.id ?? '-')) { shown = t?.id ?? '-'; art.src = t ? cover(t) : listCover('all', []); } text(title, t?.title ?? 'Nothing playing'); artist.classList.toggle('mp-an', !!open && !!t && M.state !== 'ended'); text(artist, M.state === 'ended' ? 'The playlist is finished' : t?.artist ?? 'Pick a playlist or a song');
    const on = !!t && p.liked(t.id); like.classList.toggle('on', on); like.setAttribute('aria-pressed', String(on)); like.title = on ? 'Remove from Liked songs' : 'Add to Liked songs'; like.setAttribute('aria-label', like.title); like.disabled = !t;
    const q = M.playing; if (play.dataset.on !== String(q)) { play.dataset.on = String(q); fill(play, ic(q ? 'pause' : 'play')); play.title = `${q ? 'Pause' : 'Play'} (${K('pauseSong')})`; play.setAttribute('aria-label', q ? 'Pause' : 'Play'); }
    fill(shuffle, ic('shuffle'), h('span', null, s.shuffle ? 'Shuffle on' : 'Shuffle off')); shuffle.classList.toggle('on', s.shuffle); shuffle.setAttribute('aria-pressed', String(s.shuffle)); shuffle.title = 'Mixes the playlist. Your queue always keeps its order.';
    fill(repeat, ic('repeat'), h('span', null, { off: 'Repeat off', all: 'Repeat all', one: 'Repeat song' }[s.repeat])); repeat.classList.toggle('on', s.repeat !== 'off'); repeat.title = { off: 'Stops at the end of the playlist', all: 'Starts the playlist again at its end', one: 'Plays this song again and again' }[s.repeat]; volume(); time();
  };
  draw(); return { el, draw, num, typed, setLevel, level, play };
}
/** What is wrong, in one line with the way out, or nothing. */
function trouble(): Kid {
  const M = audio.music, t: Partial<Record<typeof M.state, string>> = { offline: 'You are offline. The music carries on by itself when the internet is back.', broken: 'The songs will not load. Check your internet connection. Your queue is safe.', nolist: 'The song list did not load. Check your internet connection.', empty: 'There are no songs in this copy of the game. Put music files into public/music and build it again.' }, x = t[M.state];
  return x ? [h('span', null, x), M.state !== 'empty' && b('mp-act2', '', () => M.retry(), 'Try again', { 'data-k': 'retry' })] : null;
}
const bars = () => h('span', { class: 'mp-eq' }, h('i'), h('i'), h('i'));

/** Remembered while the game is open. */
let seen = '';
const ARTISTS = 'artists', who = (name: string) => 'artist:' + name;
export function music(a: App): Screen {
  const M = audio.music, p = M.player, ROW = 3.7, inf = (id: string): ListInfo | null => (id === ARTISTS ? { id, name: 'Artists', kind: 'all' } : p.info(id)), first = seen && inf(seen) ? seen : p.info(p.s.from) ? p.s.from : 'all';
  let list = first, find = '', adding = false, naming = false, ids: string[] = [], menu: HTMLElement | null = null, menuFrom: HTMLElement | null = null, undo: (() => void) | null = null, toastT = 0;
  let from: { list: string; find: string; y: number } | null = null; const bar = deck(a, false, (n) => toArtist(n)), strip = h('div', { class: 'mp-strip', role: 'alert' }), toast = h('div', { class: 'mp-toast', role: 'status' }), hint = h('div', { class: 'mp-hint' });
  const box = h('input', { type: 'text', class: 'mp-find', placeholder: 'Search songs, artists and genres', 'aria-label': 'Search songs, artists and genres', spellcheck: 'false', 'data-hover': 'no' }), wipe = b('mp-ib', 'Clear the search', () => { search(''); box.focus(); }, ic('close'));
  const lists = h('div', { class: 'scroll' }), head = h('div', { class: 'mp-head', 'data-z': 'head' }), scroll = h('div', { class: 'scroll mp-scroll', 'data-z': 'songs' }), inner = h('div', { class: 'mp-inner' }), next = h('div', { class: 'scroll', 'data-z': 'next' }); scroll.append(inner);
  const make = b('mp-new', '', () => create(), [ic('plus'), 'New playlist'], { 'data-l': 'new' });
  const names = b('mp-credits', 'Who made the songs, and their licences', () => a.go('credits', creditsAt('music')), 'Artists and licences', { 'data-l': 'credits', 'data-go': 'credits' });
  const el = h('div', { class: 'mp scrim' }, h('header', { 'data-z': 'top' }, b('mp-back', 'Back (Esc)', () => leave(), ic('back')), h('h1', null, 'Music'), h('label', { class: 'mp-search' }, ic('find'), box, wipe), hint),
    h('div', { class: 'mp-body' }, h('nav', { class: 'mp-lists tm-panel ink', 'aria-label': 'Playlists', 'data-z': 'lists' }, lists, make, names), h('main', { class: 'mp-songs tm-panel' }, head, scroll), h('aside', { class: 'mp-next tm-panel yellow', 'aria-label': 'Next up' }, h('div', { class: 'mp-tape' }), next)), strip, toast, h('div', { 'data-z': 'bar', class: 'mp-foot' }, bar.el));
  const say = (text: string, back: (() => void) | null = null, name = 'Undo') => { undo = name === 'Undo' ? back : null; fill(toast, h('span', null, text), back && b('mp-act2', '', () => { gone(); back(); }, name, { 'data-k': 'undo' })); toast.classList.add('on'); clearTimeout(toastT); toastT = window.setTimeout(hush, back ? 9000 : 3500); };
  const hush = () => { if (toast.matches(':hover') || toast.contains(document.activeElement)) { toastT = window.setTimeout(hush, 2000); return; } undo = null; toast.classList.remove('on'); }, gone = () => { undo = null; toast.classList.remove('on'); };
  const listSongs = (id: string) => p.songs(id).map((x) => p.track(x)!), playingHere = () => p.s.from === list && !!M.current && p.begun;

  // ---------- left: playlists
  const TITLES: Partial<Record<ListKind, string>> = { own: 'My playlists', genre: 'Genres', mood: 'Moods' };
  function drawLists() {
    const f = (document.activeElement as HTMLElement)?.dataset?.l, y = lists.scrollTop, out: Kid[] = [], moods: Kid[] = []; let kind = '';
    const item = (l: { id: string; name: string }, s: Track[], small: string, here: boolean, on = l.id === list) => b('mp-li' + (on && !find ? ' on' : ''), '', () => open(l.id), [h('span', { class: 'mp-art' + (here ? ' here' : '') }, h('img', { src: listCover(l.id, s), alt: '' }), bars()), h('span', { class: 'grow' }, h('b', null, l.name), h('small', null, small))], { 'data-l': l.id, 'aria-current': on ? 'page' : undefined });
    for (const l of p.lists()) { if (l.kind !== kind && TITLES[l.kind]) out.push(h('h3', null, TITLES[l.kind])); kind = l.kind; const here = p.s.from === l.id && !!M.current && p.begun;
      if (l.kind === 'mood') { moods.push(b('mp-chip' + (l.id === list && !find ? ' on' : '') + (here ? ' here' : ''), '', () => open(l.id), l.name, { 'data-l': l.id, 'aria-current': l.id === list ? 'page' : undefined })); continue; }
      const s = listSongs(l.id); out.push(item(l, s, count(s.length), here)); if (l.kind === 'liked') out.push(item({ id: ARTISTS, name: 'Artists' }, [], String(p.artists().length), p.s.from.startsWith('artist:') && !!M.current, list === ARTISTS || list.startsWith('artist:'))); }
    if (moods.length) out.push(h('div', { class: 'mp-chips' }, moods));
    fill(lists, out); lists.scrollTop = y; if (f) (el.querySelector(`[data-l="${CSS.escape(f)}"]`) as HTMLElement)?.focus({ preventScroll: true });
  }
  /** One step back: from an artist to where he was opened, otherwise out of the page. */
  function leave() { const f = from; if (!f) { a.back(); return; } open(f.list); if (f.find) search(f.find); scroll.scrollTop = f.y; view(); if (!focusTop()) focusHead(); }
  const toArtist = (name: string) => { open(who(name)); focusHead(); };
  function open(id: string) { if (!id.startsWith('artist:')) from = null; else if (!list.startsWith('artist:')) from = { list, find, y: scroll.scrollTop }; else if (from && find) from = { list: from.list, find, y: scroll.scrollTop }; list = seen = id; adding = naming = false; closeMenu(); find = box.value = ''; wipe.style.visibility = 'hidden'; fresh(); (lists.querySelector('.on') as HTMLElement)?.scrollIntoView({ block: 'nearest' }); }
  function create(song?: string) {
    const l = p.create(song ? [song] : []); if (!l) { say('That is the most playlists there can be. Delete one first.'); return; } M.changed();
    if (song) { say(`Added to ${l.name}.`, () => open(l.id), 'Open it'); return; } open(l.id); adding = naming = true; fresh(); const i = head.querySelector('input'); i?.focus(); i?.select();
  }
  function remove(id: string) { const l = p.own(id)!, back = p.remove(id); list = 'all'; adding = naming = false; M.changed(); open('all'); focusList(); say(`${l.name} is deleted.`, () => { back(); M.changed(); open(id); }); }

  // ---------- middle: songs
  function drawHead() {
    if (find) { const hits = adding ? [] : p.searchLists(find).slice(0, 6); fill(head, h('div', { class: 'mp-ht' }, h('h2', null, ids.length ? `${count(ids.length)} found` : 'Nothing found'), h('small', null, ids.length ? `for “${find}”` : `No song, artist or genre matches “${find}”. Try fewer letters.`), hits.length > 0 && h('div', { class: 'mp-hits' }, hits.map((x) => b('mp-hit', '', () => { open(x.id); focusHead(); }, [h('img', { src: listCover(x.id, listSongs(x.id)), alt: '' }), h('span', null, x.name)], { title: `Open ${x.name}` })))), adding && b('mp-big', '', done, 'Done')); return; }
    if (list === ARTISTS && !adding) { fill(head, h('img', { src: listCover(ARTISTS, []), alt: '' }), h('div', { class: 'mp-ht' }, h('h2', null, 'Artists'), h('small', null, `${p.artists().length} from A to Z. Pick one to see all of the songs.`))); return; }
    const l = p.info(list)!, s = listSongs(list), sec = s.reduce((n, t) => n + (t.seconds ?? 0), 0), own = l.kind === 'own', here = playingHere() && M.playing, key = (document.activeElement as HTMLElement)?.dataset?.h;
    const name = naming ? h('input', { type: 'text', class: 'mp-name', value: l.name, maxlength: 40, 'aria-label': 'Name of the playlist', spellcheck: 'false', 'data-hover': 'no', onblur: (e: FocusEvent) => { const v = (e.target as HTMLInputElement).value, l = list; if (!naming) return; naming = false; p.rename(l, v); setTimeout(() => M.changed(), 250); /* redrawn only after the click that ended the typing has landed */ } }) : h('h2', null, l.name);
    fill(head, h('img', { src: listCover(list, s), alt: '' }), h('div', { class: 'mp-ht' }, h('div', { class: 'mp-hn' }, name, own && !adding && !naming && [b('mp-lnk', '', () => { naming = true; drawHead(); const i = head.querySelector('input')!; i.focus(); i.select(); }, 'Rename', { 'data-h': 'name' }), b('mp-lnk', '', () => remove(list), 'Delete', { 'data-h': 'del' })]), h('small', null, naming ? 'Type a name and press Enter' : adding ? `${count(s.length)} so far. Press Add on the songs you want.` : `${count(s.length)}${sec > 0 && s.every((t) => t.seconds) ? `, ${total(sec)}` : ''}`),
      h('div', { class: 'mp-hb' }, adding ? b('mp-big', '', done, 'Done', { 'data-h': 'done' }) : [s.length > 0 && b('mp-big', '', () => { if (here) M.pause(); else if (playingHere() && M.state !== 'ended') M.play(); else playList({ shuffle: false }); }, [ic(here ? 'pause' : 'play'), here ? 'Pause' : 'Play'], { 'data-h': 'play' }), s.length > 0 && b('mp-big two', '', () => playList({ shuffle: true }), [ic('shuffle'), 'Shuffle play'], { 'data-h': 'shuffle' }), s.length > 0 && !!M.current && M.state !== 'ended' && p.s.from !== list && b('mp-lnk', '', playNext, [ic('next'), 'Play next'], { 'data-h': 'next', title: 'Starts when this song and your queue are done' }), own && b(s.length ? 'mp-lnk' : 'mp-big', '', () => { adding = true; fresh(); box.focus(); }, [ic('plus'), 'Add songs'], { 'data-h': 'add' })])));
    if (key) (head.querySelector(`[data-h="${key}"]`) as HTMLElement)?.focus({ preventScroll: true });
  }
  function playNext() { const n = p.info(list)!.name; if (!p.startNext(list)) { playList({}); return; } M.changed(); focusHead(); say(`${n} comes after this song${p.s.queue.length ? ' and your queue' : ''}.`); }
  const done = () => { adding = false; search(''); focusHead(); };
  function rename(keep: boolean) { if (!naming) return; naming = false; const i = head.querySelector('input'); if (keep && i) p.rename(list, i.value); M.changed(); }
  function playList(o: { song?: string; shuffle?: boolean }) { if (!M.playList(list, o)) say(a.v.lang === 'clean' ? 'Language is set to Clean, so songs with swearing are skipped. Change it in Settings under Sound.' : 'These songs do not load right now. Check your internet connection.'); }
  /** A song from the search carries on in the open playlist when it is in there, otherwise in its own genre. */
  function pressSong(id: string) { if (id === p.s.now?.id) { M.toggle(); return; } if (!find && !adding) { playList({ song: id }); return; } const t = p.track(id)!, from = !adding && p.songs(list).includes(id) ? list : 'genre:' + t.genre; if (!M.playList(from, { song: id })) sayClean(t.title); }
  const sayClean = (title: string) => say(`“${title}” is skipped, because clean language is on. Change it in Settings under Sound.`), barred = (id: string) => { const t = p.track(id)!; if (!p.clean || !t.explicit) return false; sayClean(t.title); return true; };
  const queue = (id: string, by: HTMLElement) => { if (barred(id)) return; const n = p.s.queue.length; p.add(id); M.changed(); if (p.s.queue.length === n) { say('The queue is full.'); return; } flash(n); by.classList.add('on'); fill(by, ic('check'), 'Queued'); clearTimeout(Number(by.dataset.t)); by.dataset.t = String(setTimeout(() => { by.classList.remove('on'); fill(by, ic('plus'), 'Queue'); }, 1100)); };
  const rows = new Map<number, HTMLElement>(); let H = 40; const pad = 6, people = () => list === ARTISTS && !find && !adding;
  function person(i: number): HTMLElement {
    const x = p.artists()[i], id = who(x.name), g = [...new Set(x.songs.map((s) => p.track(s)!.genre))].map((q) => p.info('genre:' + q)?.name ?? q).join(', ');
    return h('div', { class: 'mp-row', 'data-row': i, style: `transform:translateY(${i * H}px)` }, b('mp-main', '', () => toArtist(x.name), [h('span', { class: 'mp-art' }, h('img', { src: listCover(id, listSongs(id)), alt: '' }), bars()), h('span', { class: 'mp-names' }, h('b', null, x.name), h('span', null, `${count(x.songs.length)}, ${g}`))], { 'data-c': 'play', 'aria-label': `Open ${x.name}` }),
      b('mp-add mp-act', `Play ${x.name}`, () => { if (!M.playList(id)) say('These songs are skipped, because clean language is on. Change it in Settings under Sound.'); }, [ic('play'), 'Play'], { 'data-c': 'go' }));
  }
  function song(i: number): HTMLElement {
    const id = ids[i], t = p.track(id)!, own = !!p.own(list) && !find && !adding, name = `${t.title} by ${t.artist}`;
    return h('div', { class: 'mp-row' + (own ? ' own' : ''), 'data-row': i, style: `transform:translateY(${i * H}px)`, oncontextmenu: (e: Event) => { e.preventDefault(); openMenu(id, i, (e.currentTarget as HTMLElement).querySelector('[data-c=more]')!); } }, own && h('span', { class: 'mp-grip', title: 'Drag to change the order' }, ic('grip')),
      b('mp-main', '', (e) => { if (!adding && (e.target as HTMLElement).closest('.mp-an')) toArtist(t.artist); else pressSong(id); }, [h('span', { class: 'mp-art' }, h('img', { src: cover(t), alt: '' }), ic('play'), bars()), h('span', { class: 'mp-names' }, h('b', null, t.title, t.explicit && h('em', { title: 'Has swearing' }, 'E')), h('span', null, h('i', { class: list === who(t.artist) || adding ? undefined : 'mp-an', title: list === who(t.artist) || adding ? undefined : `All songs by ${t.artist}` }, t.artist)))], { 'data-c': 'play', 'aria-label': `Play ${name}`, title: undefined }),
      b('mp-ib mp-heart mp-act', '', () => { p.like(id); M.changed(); }, ic('heart'), { 'data-c': 'like' }), h('span', { class: 'mp-len' }, t.seconds ? mmss(t.seconds) : ''),
      adding ? b('mp-add mp-act', '', () => { const l = p.own(list)!; p.setSongs(list, l.songs.includes(id) ? l.songs.filter((x) => x !== id) : [...l.songs, id]); M.changed(); }, null, { 'data-c': 'add' }) : [b('mp-add mp-act', `Add ${name} to the queue`, (e) => queue(id, e.currentTarget as HTMLElement), [ic('plus'), 'Queue'], { 'data-c': 'queue', title: 'Add to queue' }), b('mp-ib mp-act', `More for ${name}`, (e) => openMenu(id, i, e.currentTarget as HTMLElement), ic('dots'), { 'data-c': 'more', title: 'Play next, add to a playlist' })]);
  }
  /** Brings a row that is already there up to date. */
  function mark(e: HTMLElement, i: number) {
    if (people()) { e.classList.toggle('now', p.s.from === who(ids[i]) && !!M.current); return; }
    const id = ids[i], t = p.track(id)!, now = p.s.now?.id === id, q = (c: string) => e.querySelector(`[data-c=${c}]`) as HTMLElement | null, on = p.liked(id), like = q('like')!; e.classList.toggle('now', now); e.classList.toggle('live', now && M.playing); e.classList.toggle('skip', p.clean && !!t.explicit);
    like.classList.toggle('on', on); like.setAttribute('aria-pressed', String(on)); like.title = on ? 'Remove from Liked songs' : 'Add to Liked songs'; like.setAttribute('aria-label', `${like.title}: ${t.title}`);
    const add = q('add'); if (add) { const has = !!p.own(list)?.songs.includes(id); if (add.dataset.on !== String(has)) { add.dataset.on = String(has); add.classList.toggle('on', has); fill(add, ic(has ? 'check' : 'plus'), has ? 'Added' : 'Add'); add.setAttribute('aria-label', has ? `Take ${t.title} out again` : `Add ${t.title}`); } }
  }
  function view() {
    const y = scroll.scrollTop, from = Math.max(0, Math.floor(y / H) - pad), to = Math.min(ids.length, Math.ceil((y + scroll.clientHeight) / H) + pad);
    for (const [i, e] of rows) if ((i < from || i >= to) && !e.contains(document.activeElement)) { e.remove(); rows.delete(i); }
    for (let i = from; i < to; i++) if (!rows.has(i)) { const e = people() ? person(i) : song(i); rows.set(i, e); mark(e, i); inner.append(e); }
  }
  let kind = '';
  function drawSongs(top = false) {
    const all = find ? p.search(find) : adding ? p.songs('all') : list === ARTISTS ? p.artists().map((x) => x.name) : p.songs(list), k = `${list}|${adding}|${!!find}`, same = k === kind && all.length === ids.length && all.every((x, i) => x === ids[i]); H = Math.round(ROW * rem());
    if (same && !top) { for (const [i, e] of rows) mark(e, i); return; } const at = cell(); kind = k; ids = all; for (const e of rows.values()) e.remove(); rows.clear(); inner.style.height = `${ids.length * H}px`; inner.style.setProperty('--h', `${H}px`); if (top) scroll.scrollTop = 0;
    const none = !ids.length && !find && (list === 'liked' ? 'Press the heart on any song and it shows up here.' : 'This playlist is empty. Press Add songs to fill it.'); scroll.classList.toggle('none', !!none); scroll.dataset.none = none || ''; view(); if (at && ids.length) focusSong(Math.min(at[0], ids.length - 1), at[1]);
  }
  const fresh = () => { ids = []; kind = ''; drawLists(); drawSongs(true); drawHead(); hints(); };
  function search(t: string) { const was = !!find; if (box.value !== t) box.value = t; find = t.trim(); wipe.style.visibility = t ? '' : 'hidden'; if (was !== !!find) drawLists(); drawSongs(true); drawHead(); }
  box.addEventListener('input', () => search(box.value)); wipe.style.visibility = 'hidden'; scroll.addEventListener('scroll', () => { view(); closeMenu(); }, { passive: true });
  const moveSong = (from: number, to: number) => { const l = p.own(list); if (!l) return from; const s = l.songs.slice(), n = p.move(s, from, to); p.setSongs(list, s); M.changed(); return n; };
  dragRows(scroll, inner, { height: () => H, count: () => ids.length, row: (t) => (p.own(list) && !find && !adding ? Number(t.dataset.row) : -1), drop: moveSong });
  const takeOut = (id: string) => { const l = p.own(list)!, was = l.songs.slice(), me = list; p.setSongs(list, was.filter((x) => x !== id)); M.changed(); say(`“${p.track(id)!.title}” is out of ${l.name}.`, () => { p.setSongs(me, was); M.changed(); }); };

  // ---------- the small menu of a song
  function openMenu(id: string, i: number, by: HTMLElement) {
    if (menu) { const same = menuFrom === by; closeMenu(); if (same) return; } const own = p.own(list) && !find ? p.own(list)! : null, it = (t: Kid, f: () => void) => b('', '', () => { closeMenu(true); f(); }, t);
    menu = h('div', { class: 'mp-menu', role: 'menu' }, it('Play next', () => { if (barred(id)) return; p.addNext(id); M.changed(); flash(0); say(`“${p.track(id)!.title}” plays next.`); }), list !== who(p.track(id)!.artist) && it(`All songs by ${p.track(id)!.artist}`, () => toArtist(p.track(id)!.artist)), own && [it('Move up', () => focusSong(moveSong(i, i - 1), 'more')), it('Move down', () => focusSong(moveSong(i, i + 1), 'more')), it(`Remove from ${own.name}`, () => takeOut(id))], h('h3', null, 'Add to playlist'), h('div', { class: 'mp-ml' }, p.s.lists.filter((l) => l !== own).map((l) => it([l.name, l.songs.includes(id) && h('small', null, 'Already in it')], () => { if (l.songs.includes(id)) { say(`It is already in ${l.name}.`); return; } const was = l.songs.slice(); p.setSongs(l.id, [...was, id]); M.changed(); say(`Added to ${l.name}.`, () => { p.setSongs(l.id, was); M.changed(); }); })), it([ic('plus'), 'New playlist'], () => create(id))));
    menuFrom = by; by.classList.add('open'); el.append(menu); const r = by.getBoundingClientRect(), m = menu.getBoundingClientRect(); menu.style.left = `${Math.max(8, r.right - m.width)}px`; menu.style.top = `${r.bottom + m.height + 8 > innerHeight ? Math.max(8, r.top - m.height - 4) : r.bottom + 4}px`; (menu.querySelector('button') as HTMLElement).focus({ preventScroll: true });
  }
  function closeMenu(back = false) { if (!menu) return; menu.remove(); menu = null; menuFrom?.classList.remove('open'); if (back && menuFrom?.isConnected) menuFrom.focus({ preventScroll: true }); menuFrom = null; }
  const outside = (e: PointerEvent) => { if (menu && !menu.contains(e.target as Node) && !menuFrom?.contains(e.target as Node)) closeMenu(); }; el.addEventListener('pointerdown', outside);

  // ---------- right: next up
  const qbox = h('div', { class: 'mp-q' }), QH = () => (qbox.firstElementChild as HTMLElement)?.offsetHeight || 40; let qkey = '';
  const line = (id: string, n: number | null, on: () => void, extra: Record<string, unknown>) => { const t = p.track(id)!; return b('mp-main', '', on, [n !== null && h('span', { class: 'mp-no' }, String(n)), h('img', { src: cover(t), alt: '' }), h('span', { class: 'mp-names' }, h('b', null, t.title), h('span', null, t.artist))], { title: 'Play it now', 'aria-label': `Play ${t.title} by ${t.artist} now`, ...extra }); };
  const dropQ = (i: number) => { const was = p.s.queue.slice(), t = p.track(was[i])!; p.s.queue.splice(i, 1); M.changed(); say(`“${t.title}” is out of the queue.`, () => { p.s.queue = was; M.changed(); }); focusNext(Math.min(i, p.s.queue.length - 1)); };
  function drawNext() {
    const s = p.s, soon = p.coming(30), k = [s.queue, soon.map((x) => x.id), s.fromName, s.repeat, s.now?.id].join('|'); if (k === qkey) return; qkey = k; const f = document.activeElement as HTMLElement, at = next.contains(f) ? [f.dataset.n, f.dataset.c] : null, y = next.scrollTop;
    fill(qbox, s.queue.map((id, i) => h('div', { class: 'mp-row', 'data-row': i }, line(id, i + 1, () => M.playQueued(i), { 'data-n': i, 'data-c': 'play' }), h('span', { class: 'mp-grip', title: 'Drag to change the order' }, ic('grip')), b('mp-ib mp-act', `Take ${p.track(id)!.title} out of the queue`, () => dropQ(i), ic('close'), { 'data-n': i, 'data-c': 'out' }))));
    fill(next, h('div', { class: 'mp-nh' }, h('h2', null, 'Queue'), s.queue.length > 0 && b('mp-lnk', '', () => { const was = s.queue; s.queue = []; M.changed(); say(`The queue is empty. ${count(was.length)} taken out.`, () => { p.s.queue = [...was, ...p.s.queue]; M.changed(); }); focusNext(0); }, 'Clear', { 'data-c': 'clear', title: 'Empty the queue' })), s.repeat === 'one' && h('p', null, 'This song repeats. Press Next to move on.'), s.queue.length ? qbox : h('p', null, 'Press + Queue on any song. Your songs play here first, in this order.'),
      h('div', { class: 'mp-nh' }, h('h2', null, `Next from: ${s.fromName}`)), soon.length ? h('div', { class: 'mp-soon' }, soon.map((x, i) => h('div', { class: 'mp-row' }, line(x.id, null, () => M.jump(x.n), { 'data-n': s.queue.length + i, 'data-c': 'play' })))) : h('p', null, s.now ? 'That was the last song. Turn Repeat on, or pick a playlist.' : 'Pick a playlist on the left.'));
    next.scrollTop = y; if (at) focusNext(Number(at[0] ?? 0), at[1]);
  }
  const flash = (i: number) => { const r = qbox.children[i] as HTMLElement; if (!r) return; r.scrollIntoView({ block: 'nearest' }); r.classList.add('new'); setTimeout(() => r.classList.remove('new'), 900); };
  const moveQ = (i: number, to: number) => { const n = p.move(p.s.queue, i, to); M.changed(); return n; };
  dragRows(next, qbox, { height: QH, count: () => p.s.queue.length, row: (t) => Number(t.dataset.row), drop: moveQ });

  // ---------- keys
  const act = () => document.activeElement as HTMLElement, put = (e: Element | null | undefined) => { if (!e) return false; (e as HTMLElement).focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); a.sound('move'); return true; };
  function cell(): [number, string] | null { const f = act(), r = f?.closest?.('[data-row]') as HTMLElement | null; return r && inner.contains(r) ? [Number(r.dataset.row), f.dataset.c ?? 'play'] : null; }
  function focusSong(i: number, c = 'play'): boolean { if (i < 0 || i >= ids.length) return false; const y = i * H, max = scroll.clientHeight; if (y < scroll.scrollTop) scroll.scrollTop = y; else if (y + H > scroll.scrollTop + max) scroll.scrollTop = y + H - max; view(); const r = rows.get(i)!, e = (r.querySelector(`[data-c="${c}"]`) ?? r.querySelector('[data-c=play]')) as HTMLElement; e.focus({ preventScroll: true }); view(); hints(); return true; }
  const focusTop = () => focusSong(Math.min(ids.length - 1, Math.ceil(scroll.scrollTop / H))), focusHead = () => put(head.querySelector('button,input')), focusList = () => put(lists.querySelector('.on') ?? lists.querySelector('button')), focusBar = () => put(bar.play);
  const focusNext = (n: number, c = 'play') => put(next.querySelector(`[data-n="${n}"][data-c="${c}"]`) ?? next.querySelector('[data-n="0"]') ?? next.querySelector('button'));
  const side = (l: Element[], by: number) => { const i = l.indexOf(act()); return put(l[i + by]); };
  function arrows(d: string, shift: boolean): boolean {
    const f = act(), z = (f?.closest('[data-z]') as HTMLElement)?.dataset.z, up = d === 'Up', down = d === 'Down', left = d === 'Left', right = d === 'Right';
    if (z === 'top') { if (down) return focusTop() || focusHead(); return side([...el.querySelectorAll('header button')].filter((x) => (x as HTMLElement).style.visibility !== 'hidden').toSpliced(1, 0, box), left ? -1 : 1); }
    if (z === 'lists') { if (right) return focusTop() || focusHead(); if (left) return true; const l = [...el.querySelectorAll('[data-l]')]; return side(l, up ? -1 : 1) || (up ? put(box) : focusBar()); }
    if (z === 'head') { if (up) return put(box); if (down) return focusTop() || focusBar(); return side([...head.querySelectorAll('button')], left ? -1 : 1) || (left ? focusList() : focusNext(0)); }
    if (z === 'songs') {
      const at = cell(); if (!at) return focusTop(); const [i, c] = at; if (shift && (up || down) && p.own(list) && !find && !adding) { focusSong(moveSong(i, i + (up ? -1 : 1)), c); return true; }
      if (up || down) return focusSong(i + (up ? -1 : 1), c) || (up ? focusHead() : focusBar()); return side([...rows.get(i)!.querySelectorAll('[data-c]')], left ? -1 : 1) || (left ? focusList() : focusNext(0));
    }
    if (z === 'next') {
      const n = Number(f.dataset.n), c = f.dataset.c ?? 'play', q = p.s.queue.length; if (c === 'clear') return left ? focusTop() || focusHead() : down ? focusNext(0) : up ? put(box) : true;
      if (shift && (up || down)) { if (n < q) focusNext(moveQ(n, n + (up ? -1 : 1)), c); return true; } if (left) return c === 'out' ? focusNext(n) : focusTop() || focusHead(); if (right) return n < q ? focusNext(n, 'out') : true;
      const e = next.querySelector(`[data-n="${n + (up ? -1 : 1)}"][data-c="${c}"]`) ?? next.querySelector(`[data-n="${n + (up ? -1 : 1)}"]`); return put(e) || (up ? put(next.querySelector('[data-c=clear]') ?? box) : focusBar());
    }
    if (z === 'bar') { const L = [...bar.el.querySelectorAll('button:not([disabled]),[role=slider],input')], seek = bar.el.querySelector('.seek')!; if (up) return f === seek ? put(bar.play) : focusTop() || focusHead(); if (down) return f !== seek && f.closest('.mp-mid') ? put(seek) : true; return side(L.filter((x) => x !== seek), left ? -1 : 1) || true; }
    return focusList();
  }
  const zones = [() => put(box), focusList, focusHead, focusTop, () => focusNext(0), focusBar], ZN = ['top', 'lists', 'head', 'songs', 'next', 'bar'];
  function hints() {
    const f = act(), z = (f?.closest?.('[data-z]') as HTMLElement)?.dataset.z, k = (t: string) => h('span', { class: 'key' }, t), H2 = (keys: string[], t: string) => h('span', null, keys.map(k), ' ', t);
    const order = [H2(['Shift', '↑', '↓'], 'Move it'), H2(['Delete'], 'Take it out')]; const l = z === 'next' && Number(f.dataset.n) < p.s.queue.length ? order : z === 'songs' && p.own(list) && !find && !adding ? order : [H2(['/'], 'Search'), H2(['Tab'], 'Next part'), H2([keyLabel(a.binds.nextSong)], 'Next song'), H2([keyLabel(a.binds.pauseSong)], 'Pause')]; fill(hint, l);
  }
  el.addEventListener('focusin', hints);
  const key = (e: KeyboardEvent): boolean | 'pass' => {
    const f = act(), typing = f?.tagName === 'INPUT', at = cell(), z = (f?.closest?.('[data-z]') as HTMLElement)?.dataset.z;
    if (menu) { const l = [...menu.querySelectorAll('button')], i = l.indexOf(f as HTMLButtonElement); if (e.code === 'Escape' || e.code === 'ArrowLeft') closeMenu(true); else if (e.code === 'ArrowDown' || e.code === 'ArrowUp' || e.code === 'Tab') put(l[(i + (e.code === 'ArrowUp' || e.shiftKey ? -1 : 1) + l.length) % l.length]); else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) (f as HTMLElement).click(); return true; }
    if (e.code === 'Tab') { let i = ZN.indexOf(z ?? 'top'); for (let n = 0; n < 6; n++) { i = (i + (e.shiftKey ? 5 : 1)) % 6; if (zones[i]()) break; } return true; }
    if (typing) {
      const name = f.classList.contains('mp-name');
      if (e.code === 'Escape') { if (name) { rename(false); focusHead(); return true; } if (f === box && box.value) { search(''); return true; } if (f === bar.num) { bar.num.value = String(bar.level()); bar.play.focus(); return true; } return false; }
      if (e.code === 'Enter') { if (name) { rename(true); if (adding) put(box); else focusHead(); return true; } if (f === box) { focusSong(0); return true; } return false; }
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { if (f === bar.num) { bar.setLevel(bar.level() + (e.code === 'ArrowUp' ? 1 : -1)); bar.num.value = String(bar.level()); return true; } if (f === box && e.code === 'ArrowDown') return (!!head.querySelector('.mp-hit') && focusHead()) || focusSong(0) || focusHead(); return true; }
      return 'pass';
    }
    if (e.key === '/') { box.focus(); box.select(); return true; }
    if (e.code === 'Delete' || e.code === 'Backspace') { if (z === 'next' && Number(f.dataset.n) < p.s.queue.length) { dropQ(Number(f.dataset.n)); return true; } if (at && p.own(list) && !find && !adding) { takeOut(ids[at[0]]); return true; } return e.code === 'Delete' || !!at; }
    if (e.code === 'Escape' && (find || adding)) { if (find) search(''); else done(); return true; } if (e.code === 'Escape' && from) { leave(); return true; }
    const code = ({ KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' } as Record<string, string>)[e.code] ?? e.code;
    if (code.startsWith('Arrow')) { if (f?.dataset.adjust && (code === 'ArrowLeft' || code === 'ArrowRight')) return false; arrows(code.slice(5), e.shiftKey); return true; }
    if (e.code === 'PageDown' || e.code === 'PageUp') { const n = Math.max(1, Math.floor(scroll.clientHeight / H) - 1); if (at) focusSong(Math.max(0, Math.min(ids.length - 1, at[0] + (e.code === 'PageDown' ? n : -n))), at[1]); return true; }
    if (e.code === 'Home' || e.code === 'End') { if (at) focusSong(e.code === 'Home' ? 0 : ids.length - 1, at[1]); return true; } return false;
  };
  /** Ctrl or Cmd with Z does the same as the Undo button. */
  const undoKey = (e: KeyboardEvent) => { if (e.code === 'KeyZ' && (e.metaKey || e.ctrlKey) && undo && act()?.tagName !== 'INPUT') { e.preventDefault(); const f = undo; gone(); f(); } };

  // ---------- keeping the page true
  const update = (c: MusicChange) => { bar.draw(c); if (c === 'time') return; if (!inf(list)) { list = 'all'; from = null; adding = naming = false; } const t = trouble(); fill(strip, t); strip.classList.toggle('on', !!t); el.classList.toggle('stuck', !!t); if (c === 'list') { drawLists(); drawSongs(); } else for (const [i, e] of rows) mark(e, i); if (!naming) drawHead(); drawNext(); el.classList.toggle('live', M.playing); };
  const size = new ResizeObserver(() => { const h1 = Math.round(ROW * rem()); if (h1 !== H) { kind = ''; const l = ids; ids = []; void l; drawSongs(); } view(); }); size.observe(scroll);
  dropPopup(); const off = M.listen(update); window.addEventListener('keydown', undoKey); M.listenTo(true); fresh(); update('list'); if (!M.tracks.length && M.state !== 'empty') void M.load();
  return { el, name: 'music', first: lists.querySelector('.on') as HTMLElement, back: () => a.back(), key, closed: () => { off(); size.disconnect(); clearTimeout(toastT); window.removeEventListener('keydown', undoKey); M.listenTo(false); } };
}

/** The small one, over a stopped run: what plays, what comes next, and one press to another playlist. */
export function quickMusic(a: App): Screen {
  const M = audio.music, p = M.player, bar = deck(a, true), next = h('div', { class: 'mp-qn' }), lists = h('div', { class: 'mp-ql scroll' }), strip = h('div', { class: 'mp-strip' }), ride = btn(['Keep riding', h('span', { class: 'key' }, pad.on ? padLabel('B') : keyLabel(a.binds.music))], () => a.resume(), 'main', { 'data-hover': 'no' });
  let key0 = ''; const draw = (c: MusicChange) => {
    bar.draw(c); if (c === 'time') return; const s = p.s, k = [s.queue, s.now?.id, s.from, s.order, s.lists.length, M.state].join('|'); if (k === key0) return; key0 = k; const f = (document.activeElement as HTMLElement)?.dataset, was = f?.n ?? f?.l; const t = trouble(); fill(strip, t); strip.classList.toggle('on', !!t);
    const row = (id: string, n: number, on: () => void) => { const x = p.track(id)!; return b('mp-main', '', on, [h('img', { src: cover(x), alt: '' }), h('span', { class: 'mp-names' }, h('b', null, x.title), h('span', null, x.artist))], { 'data-n': n, title: 'Play it now' }); }, q = s.queue.slice(0, 6).map((id, i) => row(id, i, () => M.playQueued(i))), soon = p.coming(6 - q.length).map((x, i) => row(x.id, q.length + i, () => M.jump(x.n)));
    fill(next, q.length > 0 && [h('h3', null, s.queue.length > 6 ? `Queue, first 6 of ${s.queue.length}` : 'Queue'), q], soon.length > 0 && [h('h3', null, `Next from: ${s.fromName}`), soon], !q.length && !soon.length && h('p', null, 'Nothing comes after this. Pick a playlist.'));
    fill(lists, p.lists().map((l) => ({ l, s: p.songs(l.id) })).filter((x) => x.s.length).map(({ l, s: ids }) => b('mp-li' + (l.id === s.from ? ' on' : ''), '', () => M.playList(l.id), [h('img', { src: listCover(l.id, ids.slice(0, 4).map((x) => p.track(x)!)), alt: '' }), h('b', null, l.name)], { 'data-l': l.id, title: `Play ${l.name}` })));
    if (was !== undefined) (el.querySelector(f?.n !== undefined ? `[data-n="${was}"]` : `[data-l="${CSS.escape(was)}"]`) as HTMLElement)?.focus({ preventScroll: true });
  };
  const el = h('div', { class: 'dialog mp-quick' }, h('div', { class: 'tm-panel slap' }, h('header', null, h('h1', null, 'Music'), ride, btn('All songs and queue', () => a.go('music', music), '', { 'data-go': 'music', 'data-hover': 'no' })), bar.el, strip, h('div', { class: 'mp-qb' }, h('section', null, h('h2', null, 'Next up'), next), h('section', null, h('h2', null, 'Play a playlist'), lists))));
  const off = M.listen(draw); draw('list'); M.listenTo(true);
  return { el, name: 'quick', first: bar.play, back: () => a.resume(), closed: () => { off(); M.listenTo(false); }, key: (e) => { const f = document.activeElement as HTMLElement; if (e.code === a.binds.music && f?.tagName !== 'INPUT') { if (!e.repeat) a.resume(); return true; } if (f === bar.num && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) { bar.setLevel(bar.level() + (e.code === 'ArrowUp' ? 1 : -1)); bar.num.value = String(bar.level()); return true; } return f === bar.num && /^(Digit|Numpad|Backspace|Delete)/.test(e.code) ? 'pass' : false; } };
}

let pop: HTMLElement | null = null;
export function dropPopup() { pop?.remove(); pop = null; }
/** Everything on the open page that must stay readable, as boxes. A 3D figure counts with the middle of its view. */
function taken(ui: HTMLElement): DOMRect[] {
  const out: DOMRect[] = []; for (const page of ui.querySelectorAll<HTMLElement>('.tm-screen')) { if (page.style.display === 'none') continue;
    for (const e of page.querySelectorAll<HTMLElement>('.tm-panel,button,input,textarea,h1,h2,h3,p,img,label,.logo,.press,.foot > span,.row,.stamp,.key,.window')) { const r = e.getBoundingClientRect(); if (r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0) out.push(r); }
    for (const e of page.querySelectorAll<HTMLElement>('canvas,.gap')) { const r = e.getBoundingClientRect(); if (r.width > 60 && r.height > 60) out.push(new DOMRect(r.left + r.width * 0.2, r.top, r.width * 0.6, r.height)); } }
  return out;
}
const PAD = 8, hits = (l: number, t: number, w: number, h2: number, boxes: DOMRect[]) => boxes.some((r) => l < r.right + PAD && l + w > r.left - PAD && t < r.bottom + PAD && t + h2 > r.top - PAD);
/** The small pop-up in the menus when the song changes. It only appears where nothing is under it; a full page goes without. */
export function songPopup(ui: HTMLElement, head: string, text: string, art: string) {
  dropPopup(); const e = (pop = h('div', { class: 'mp-pop', role: 'status' }, art && h('img', { src: art, alt: '' }), h('span', { class: 'mp-names' }, h('b', null, head), h('span', null, text)))); e.style.visibility = 'hidden'; ui.append(e);
  const w = e.offsetWidth, t = e.offsetHeight, W = innerWidth, H = innerHeight, m = Math.round(H * 0.014), boxes = taken(ui); let at: [number, number] | null = null;
  // along the bottom from the right, then along the top, then up the right side
  const spots: [number, number][] = []; for (const y of [H - t - m, H - t - m * 4, m]) for (let x = W - w - m * 2; x >= m; x -= 24) spots.push([x, y]); for (let y = H - t - m; y >= m; y -= 24) spots.push([W - w - m * 2, y], [m * 2, y]);
  for (const [x, y] of spots) if (!hits(x, y, w, t, boxes)) { at = [x, y]; break; }
  if (!at) { dropPopup(); return; } e.style.left = at[0] + 'px'; e.style.top = at[1] + 'px'; e.style.visibility = '';
  const [x, y] = at, look = setInterval(() => { if (pop !== e) clearInterval(look); else if (hits(x, y, w, t, taken(ui))) dropPopup(); }, 250);
  setTimeout(() => e.classList.add('off'), 4200); setTimeout(() => { clearInterval(look); e.remove(); if (pop === e) pop = null; }, 4600);
}
