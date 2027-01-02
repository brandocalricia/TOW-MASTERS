// The game around the game: what is on screen, what happens when a run starts and ends, and everything that is saved.
import * as THREE from 'three/webgpu';
import * as Engine from '../render/engine.ts';
import { Game, type ModuleSet, type RunOptions } from './game.ts';
import { Keys, DEFAULT_KEYS, keyLabel, toldKeys, type Bindings } from './input.ts';
import { keysOf, pad, PAD_KEYS } from './padkeys.ts';
import { Pads } from '../ui/pad.ts';
import { QUALITY, type Quality, type QualityName } from '../render/types.ts';
import { MAPS, MAP_ORDER, type MapId } from '../data/maps.ts';
import { boat as boatDef, ride as rideDef } from '../data/gear.ts';
import { TRICK_BOOK } from '../data/tricks.ts';
import { COLLECT, ITEMS_PER_MAP, goalsOf, type Goal } from '../data/goals.ts';
import { Guide, keyText } from '../ui/goal.ts';
import { AWAY_LIMIT, DEFAULTS, MODES, NO_LIMIT, SETTINGS, presetValues, qualityFrom, readSettings, type SectionId, type Values } from '../data/settings.ts';
import { lookWord, PLACE_PRIZE, shopItem } from '../data/cosmetics-shop.ts';
import { outfit } from '../data/outfits.ts';
import { NEUTRAL, cleanLook, type RiderLook } from '../data/look.ts';
import type { Driver } from '../render/rider/drivers.ts';
import { TrickDemo } from './trickdemo.ts';
import { SoundLinks } from './soundlinks.ts';
import type { DriverId } from './save.ts';
import { audio, type Bus, type UiSound } from '../audio/audio.ts';
import { loadSave, newSave, TAB_KEY, wipeSave, type LoadResult, type Save, type Store } from './save.ts';
import { Keeper } from './keeper.ts';
import { boatStats, claimGoals, luckOf, claimFeats, payOnline, discover, findPlace, finishRun, isNight, levelsOf, mapOpen, rideSetup, type Payout, type Unlock } from './progress.ts';
import { LADDER, REST, RUNG_HIGH, SIZES, TIGHT, Breather, Governor, heldRung, steadyPace } from '../data/ladder.ts';
import { HEAT } from '../render/shared.ts'; import { SCREEN } from '../data/pacer.ts';
import { BENCH_RUN, run as runBench, type BenchResult } from './benchmark.ts';
import { FactTracker, taught } from './facts.ts';
import { loadout } from './loadout.ts';
import { DEMO_GEAR, demoGear } from './demo.ts';
import { RARE_EVENTS } from '../data/events.ts';
import { G } from '../render/shared.ts';
import { Ahead, shaderSet } from '../render/ahead.ts';
import type { SimEvent } from '../sim/rider.ts';
import { Nav, type Screen } from '../ui/nav.ts';
import { Hud, keysFor } from '../ui/hud.ts';
import { paintSpray, Stage } from '../ui/stage.ts';
import { Tutorial, cardView } from '../ui/tutorial.ts';
import { Course, landedCard, lessonRun, nextTrick, steady, trickCard, trickGear, tutorialGear } from './lesson.ts';
import { bookAt } from '../ui/book.ts';
import { fallText, type Fall } from '../data/falls.ts';
import { h, num } from '../ui/dom.ts';
import * as S from '../ui/screens.ts';
import { warmPosters } from '../ui/posters.ts';
import { dropPopup, songPopup } from '../ui/music.ts';
import { cover } from '../ui/covers.ts';
import { isApp, NetPlay } from './netplay.ts';
import type { NetRide } from '../net/ride.ts';
import { rideOptions, type Course as NetCourse, type Mode, type Place } from '../net/match.ts';
import { gearOf } from '../net/kit.ts';
import type { Challenge, Kit, Person } from '../net/lobby.ts';
import type { Ghost } from '../render/types.ts';
import type { BoatId, RideId } from '../data/gear.ts';
import type { Levels } from './save.ts';
import * as O from '../ui/online.ts';
import { Notices } from '../ui/online-notices.ts';
import { LiveBoard } from '../ui/live.ts';

/** Every rider wears at least shorts. */
export function decent(l: RiderLook): RiderLook { const o = l.outfit; if (!o.full && !o.suit && !o.bottom) o.bottom = { id: 'boardshorts', c: [...outfit('boardshorts')!.colors] }; return l; }
const IDLE = () => {};
/** What the loading screen says while each part is made. */
const BUILDING: Record<string, string> = { land: 'Raising the shore', water: 'Filling the lake', props: 'Setting out the ramps and rails', shows: 'Putting up the big sights', areas: 'Hiding a few secrets', wildlife: 'Waking the ducks', events: 'Planning some surprises', monster: 'Feeding something very big', boat: 'Fuelling the boat', rider: 'Getting your rider dressed', driver: 'Calling the driver' };
export type State = 'boot' | 'menu' | 'run' | 'wipeout' | 'replay' | 'results' | 'paused' | 'loading';
export interface RunKind { free?: boolean; trick?: string; tutorial?: boolean; /** ridden with others online */ net?: boolean; /** alone, on exactly the water a friend had, to beat their points */ dare?: Challenge & { from: Person } }
type Make = (a: App) => Screen;
const DRIVER_NAME = { earl: 'Earl', randy: 'Randy', nigel: 'Captain Nigel' };

export class App {
  state: State = 'boot'; save: Save; loaded: LoadResult['note']; v: Values; binds: Bindings; readonly ui: HTMLElement; readonly nav = new Nav(); readonly hud = new Hud(); readonly stage: Stage; readonly keys: Keys;
  /** riding online */ readonly net: NetPlay; readonly live: LiveBoard; /** small news at the edge */ readonly notices: Notices; readonly game: Game; readonly frame: any; readonly renderer: THREE.WebGPURenderer; private readonly guess: QualityName; private readonly store: Store; private stack: { make: Make; s: Screen; stage: boolean; name: string; last?: HTMLElement }[] = []; private wipeEl = h('div', { class: 'wipe' });
  tracker!: FactTracker; private paid: Goal[] = []; private openAt: MapId[] = []; run: RunKind = {}; payout: Payout | null = null; private tut: Tutorial | null = null; private fallT = 0; private gearKey: Record<string, string> = {}; private mapKey = ''; private busy = false; private quality = ''; private ending = false; private attractT = 0; private recordSaid = false;
  constructor(renderer: THREE.WebGPURenderer, set: ModuleSet, ui: HTMLElement, store: Store) {
    this.renderer = renderer; { const told = renderer.onDeviceLost; renderer.onDeviceLost = (i) => { told.call(renderer, i); this.gone(); }; } this.ui = ui; this.store = store; this.keeper = new Keeper(store, { save: () => this.packed(), onRefused: () => this.refused(), onTaken: () => this.sleep() }); this.keeper.claim(); const l = loadSave(store); this.save = l.save; this.loaded = l.note; this.v = readSettings(this.save.settings); this.binds = { ...DEFAULT_KEYS, ...this.save.binds } as Bindings;
    this.guess = detect(renderer); this.game = new Game(renderer, set); this.frame = new Engine.Frame(); this.ahead = new Ahead(renderer, () => this.state === 'menu' && !this.busy && !this.testing && !document.hidden && performance.now() - this.asked > 300); this.stage = new Stage(renderer, set); this.keys = new Keys(this.game.input); this.game.onStepped = () => this.keys.seen(); this.keys.enabled = false; this.keys.bind = this.binds; this.keys.onAction = (a) => this.action(a);
    this.game.onEvent = (e) => this.event(e); this.game.onReplayEnd = () => { if (this.state === 'replay') { audio.cue('replayout'); this.showResults(); } };
    this.nav.onMove = () => this.hint('move'); this.nav.onOk = (tab) => this.hint(tab ? 'tab' : 'ok'); this.nav.onBack = () => this.hint('back');
    audio.onSubtitle = (text, who, sec) => this.hud.say(DRIVER_NAME[who as keyof typeof DRIVER_NAME] ?? who, text, sec); audio.music.use(this.save.music); audio.music.onSave = () => this.persist(); audio.music.onTrack = (t) => this.songNote(t.title, t.artist, cover(t)); audio.music.onNote = (text) => this.songNote('Song skipped', text);
    this.nav.extra = (code) => { const b = this.binds; if (code === b.music || code === b.nextSong || code === b.pauseSong) this.songKey(code === b.music ? 'music' : code === b.nextSong ? 'nextSong' : 'pauseSong'); else if (code === b.mute) this.mute(); };
    ui.append(this.hud.root, this.wipeEl); this.hud.root.style.display = 'none';
    this.net = new NetPlay(this, store); this.live = new LiveBoard(this); this.notices = new Notices(this); this.ui.insertBefore(this.live.root, this.wipeEl); this.ui.append(this.notices.root);
    this.pads = new Pads(this); this.game.beforeStep = () => this.pads.step();
    window.addEventListener('keydown', (e) => this.skipKey(e), true); window.addEventListener('pointerdown', (e) => { if (this.state === 'replay' && this.game.replay) { e.preventDefault(); e.stopImmediatePropagation(); this.game.stopReplay(); } }, true); const unlock = () => { if (this.heard) return; this.heard = true; void audio.unlock(); void audio.music.load(); /* a browser gives the whole screen only for a key or a click, so Full gaming takes it with the first one */ if (this.v.play === 'game' && !this.filled && navigator.userActivation?.isActive !== false) this.set('fullscreen', true); }; this.nav.wake = unlock; const asked = () => { this.asked = performance.now(); }; for (const e of ['keydown', 'pointerdown', 'click', 'input'] as const) window.addEventListener(e, asked, true); document.addEventListener('focusin', asked); window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('blur', () => { this.behind = true; this.stopCount(); if (this.state === 'run' && this.v.autoPause && !this.game.net) this.pause(); if (this.v.muteBlur) audio.setVolume('master', 0); }); window.addEventListener('focus', () => { this.behind = false; this.keeper.check(); this.masterVolume(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.stopCount(); if (this.state === 'run' && this.v.autoPause && !this.game.net) this.pause(); this.persist(true); } }); window.addEventListener('pagehide', (e) => { if (!e.persisted && !this.keeper.taken && !this.game.net && (this.state === 'run' || this.state === 'paused' || this.state === 'wipeout')) this.settle(); /* a reload in the middle of a ride pays like leaving it from the menu */ this.persist(true); }); window.addEventListener('storage', (e) => { if (e.key === TAB_KEY || e.key === null) this.keeper.check(); });
    window.addEventListener('resize', () => this.frame.resize(this.game.ctx)); document.addEventListener('fullscreenchange', () => { this.v.fullscreen = !!document.fullscreenElement; });
    let px = 0, py = 0, drag = false; ui.addEventListener('pointerdown', (e) => { if (this.stage.active && (e.target as HTMLElement).closest('.gap')) { drag = true; px = e.clientX; py = e.clientY; } }); window.addEventListener('pointermove', (e) => { if (!drag) return; this.stage.drags(true, e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; }); window.addEventListener('pointerup', () => { drag = false; this.stage.drags(false); });
  }

  // ---------- start
  async boot() {
    this.guide = new Guide(this.hud); void audio.prepare();
    this.applySettings(); this.equip(); const cover = document.getElementById('boot'), bar = cover?.querySelector<HTMLElement>('.bar i'), word = cover?.querySelector<HTMLElement>('.pc'); let top = 0.02;
    await this.loadMap(this.attractOptions(), (k) => { if (bar && k > top + 0.004) { top = k; bar.style.transform = `scaleX(${k})`; if (word) word.textContent = `Loading ${Math.min(99, Math.round(k * 100))} %`; } }); warmPosters(MAP_ORDER); await this.stage.warm(); this.state = 'menu'; this.game.autopilot(true, 'strong');
    this.show(S.title);
    // The painted lake stays until the real one has been drawn a few times without a stall; then it fades, and the name is already in its place.
    if (cover) { let calm = 0, last = performance.now(); for (let i = 0; i < 90 && calm < 5; i++) { await new Promise((ok) => requestAnimationFrame(ok)); const n = performance.now(); calm = n - last < 70 ? calm + 1 : 0; last = n; } cover.style.pointerEvents = 'none'; cover.classList.add('out'); setTimeout(() => cover.remove(), 950); }
    window.setTimeout(() => this.land()?.prepare(this.seed), 600); // the first ride
    window.setTimeout(() => void audio.warm(), 300);
    window.setInterval(() => this.lookAhead(), 500);
    this.owedPrizes(); this.net.open(); if (this.loaded === 'backup' || this.loaded === 'reset' || this.loaded === 'newer') this.over(S.notice(this.loaded)); else if (this.net.wanted) this.over(O.invited(this.net.wanted)); else if (this.net.wantedFriend) O.friendAsked(this);
  }
  /** Prizes that came into the game after this save had already earned them. */
  private owedPrizes() { const l = claimFeats(this.save); if (!l.length) return; this.notices.say(l.length === 1 ? `New for what you have done already: ${l[0].name}. It is in the garage.` : `${l.length} new prizes for what you have done already. They are in the garage.`, false); this.persist(); }
  private attractOptions(): RunOptions { const m = this.save.pick.map; return { map: mapOpen(this.save, m) ? m : 'pine', seed: this.nextSeed(mapOpen(this.save, m) ? m : 'pine'), ride: { edge: 7, pop: 7, spin: 7, stability: 9, glide: 6 }, boat: DEMO_GEAR.boat, cls: rideDef(this.save.pick.ride).cls, rideBonus: 1, hour: this.save.clock, weather: MAPS[m].weather[0], freeRide: true }; }
  private readonly links = new SoundLinks(); /** The signs and counts for open goals during a ride. */ private guide!: Guide;
  /** The Trick Book's moving picture. */
  readonly demo: TrickDemo = new TrickDemo({ game: () => this.game, ride: () => this.save.pick.ride, swap: async (o) => { this.equip(); await this.swapGear(o); }, setHour: (h) => { this.game.hour = h; this.frame.setHour?.(h, true); } });
  private async loadMap(o: RunOptions, progress: (share: number, what: string) => void = IDLE) {
    const g = this.game, total = Math.max(1, g.set.length), from = performance.now(); let seen = 0, mb = 0; const none = !this.mapKey; if (progress !== IDLE) performance.setResourceTimingBufferSize(2000);
    // The bar is made of what really happened: files that arrived first, then parts of the world that are standing.
    const step = () => { const l = performance.getEntriesByType('resource') as PerformanceResourceTiming[]; for (; seen < l.length; seen++) if (l[seen].responseEnd > from || none) mb += l[seen].encodedBodySize / 1e6; const k = Math.min(1, g.modules.length / total), f = 1 - Math.exp(-mb / 3.5); progress(0.9 * k + (1 - k) * 0.4 * f, !g.modules.length ? 'Packing the boat' : k < 1 ? BUILDING[g.set[g.modules.length].name] ?? 'Building the shore' : 'Mixing the light and the colours'); };
    const t = progress === IDLE ? 0 : window.setInterval(step, 60);
    try { const q = qualityFrom(this.v, this.auto); this.mapKey = ''; await g.load(o, q); g.frame(1 / 60); await this.frame.setup(g.ctx, g.view); this.quality = JSON.stringify(q); this.mapKey = o.map; this.gearKey = this.gear(); for (const { m } of g.modules) if ('onSeen' in m) (m as any).onSeen = (id: string) => { if (id !== 'leviathan') this.discover(id, EVENT_NAMES[id]); }; this.links.attach(g); this.moduleOptions(); progress(1, 'Ready'); } finally { clearInterval(t); }
  }

  // ---------- graphics on Automatic
  /** Steps the governor went down since the page was opened. */
  eased = 0; private gov: Governor | null = null; private want: number | null = null;
  /** The rung Automatic starts from: the tested one, else a guess from the kind of computer. */
  get autoRung(): number { const b = this.save.bench, r = b?.use ? b.rung : LADDER.findIndex((r) => r.q === QUALITY[this.guess] || r.name.toLowerCase() === this.guess); return this.v.play === 'share' ? Math.min(LADDER.length - 1, Math.max(RUNG_HIGH, r + 1)) : r; }
  /** Pictures a second at most right now, 0 = no limit. */
  get cap(): number { const n = Number(this.v.fpsLimit), m = n >= NO_LIMIT ? 0 : n; return this.v.play === 'share' && this.behind ? Math.min(m || AWAY_LIMIT, AWAY_LIMIT) : m; }
  /** Another window is in front. */ private behind = false;
  /** With a limit this low every picture looks late to the watcher, so Automatic leaves the level alone. */
  private get slowCap() { return this.cap > 0 && this.cap < 58; }
  /** The starter on the desktop asks for a play mode, once: what the player picks later stays. */
  startIn(mode: string) { if (!(mode in MODES) || this.save.flags.mode) return; this.v.play = mode; this.v.fpsLimit = MODES[mode].limit; this.save.flags.mode = true; }
  /** The page already has the whole screen, by its own doing or as a window without borders. */
  private get filled() { return !!document.fullscreenElement || (innerHeight >= screen.height - 1 && innerWidth >= screen.width - 1); }
  get auto(): Quality { return LADDER[Math.min(LADDER.length - 1, this.autoRung + this.eased)].q; }
  /** Screen or graphics path differ from the last test, so its answer may be wrong now. */
  get benchOld(): boolean { const b = this.save.bench, c = this.renderer.domElement; if (!b) return false; const path = (this.renderer.backend as any).isWebGPUBackend ? 'WebGPU' : 'WebGL', a = (c.width * c.height) / Math.max(1, b.pixels[0] * b.pixels[1]); return b.backend !== path || a > 1.15 || a < 0.87; }
  private readonly breath = new Breather(); private steady = 16.7;
  private govern(raw: number) {
    HEAT.easing = this.v.preset === 'auto' && !this.slowCap && this.breath.at < SIZES.length - 1;
    if (this.v.preset !== 'auto' && this.frame.share !== 1) { this.breath.reset(); this.frame.rest(false); this.frame.size(1, this.game.ctx.quality); }
    if (raw < 0.25) { this.pace = this.pace * 0.99 + raw * 10; this.steady = steadyPace(this.steady, raw * 1000); }
    if (this.v.preset !== 'auto' || this.slowCap || document.hidden) return; const base = this.autoRung, g = (this.gov ??= new Governor(base + this.eased, base)), s = this.game.sim, t = this.frame.gpuTimes?.();
    // Above 60 the chip may be as busy as it likes: a waiting line is no reason for a smaller picture then. A limit that does not divide the screen's rate makes pictures a little early or late by itself.
    this.quick += (Math.min(raw * 1000, 60) - this.quick) * 0.1; const ms = raw * 1000 - (this.cap ? SCREEN.uneven : 0), share = this.breath.frame(ms, this.quick < 15.5 ? Math.min(HEAT.wait, TIGHT) : HEAT.wait, HEAT.busy); if (share !== null) { this.frame.rest(this.breath.at >= REST); this.frame.size(share, this.game.ctx.quality); }
    if (this.want !== null) return; // the next run starts lighter, that is decided; this one still goes on step by step above
    const now = base + this.eased, worn = this.breath.worn ? heldRung(now + 2, base, now, this.steady) : now; if (worn > now) { this.want = g.rung = worn; return; } // two: the first rung down saves too little to feel
    if (this.breath.at < SIZES.length - 1 && this.pace < 22) return; // first the inner picture gets a little smaller, unseen and at once; only when that is not enough does the next run start lighter
    const still = s.mode === 'water' && s.lastAirSince > 1 && !this.game.view.rider.surface, to = g.frame(ms, this.eased && t ? t.sky + t.picture : 0, still); if (to === null) return;
    // Changing the level rebuilds what the graphics card runs and holds the picture for seconds, so it waits for the next run. A very slow ride goes down further at once.
    const more = to > base + this.eased ? (this.pace > 45 ? 5 : this.pace > 30 ? 3 : this.pace > 18.2 ? 1 : 0) : 0; g.rung = to > now ? heldRung(to + more, base, now, this.steady) : to; if (g.rung !== now) this.want = g.rung;
  }
  /** Puts a changed Automatic level into the picture. */
  private async settleQuality() {
    if (this.want === null) return; const down = this.want > this.autoRung + this.eased; this.eased = Math.max(0, this.want - this.autoRung); this.want = null; this.frame.timing = this.eased > 0; this.gov = this.eased ? this.gov : null; if (this.v.preset !== 'auto') return; if (down) { this.frame.share = this.breath.lighter(); this.frame.rest(false); }
    const l = S.loading(this, this.game.opts.map), next = () => new Promise<void>((ok) => requestAnimationFrame(() => ok())); this.ui.append(l.el); l.set(0.3, down ? 'Making the picture lighter, so it runs smoothly' : 'Your computer can do more: making the picture better'); await next(); await next(); this.applySettings();
    // drawn behind the screen until nothing has to be built any more
    for (let i = 0, calm = 0, t = performance.now(); i < 120 && calm < 4; i++) { this.frame.render(this.game.ctx, this.game.view); await next(); const n = performance.now(); calm = n - t < 80 ? calm + 1 : 0; t = n; l.set(Math.min(0.95, 0.3 + i * 0.05), 'Mixing the light and the colours'); } l.el.remove();
  }
  /** Frame time of the ride in ms, smoothed. */
  private pace = 16.7; /** the same over the last ten pictures or so */ private quick = 16.7;
  testing = false; /** live rides of the last test, for the checks */ tried: BenchResult['tried'] = [];
  /** Rides the test track on several quality levels. Always ends where the player was, also when stopped (then null). */
  async benchmark(o: { progress: (part: number, name: string) => void; signal: AbortSignal; ready: () => void }): Promise<BenchResult | null> {
    if (this.testing || this.state !== 'menu') return null; this.testing = true; const g = this.game, look = { ...loadout }; let r: BenchResult | null = null;
    try { this.peek(null); await g.load({ ...BENCH_RUN }, LADDER[RUNG_HIGH].q); await this.frame.setup(g.ctx, g.view); g.freeCam = false; o.ready(); r = await runBench(g, this.frame, { ...o, guess: LADDER.findIndex((x) => x.q === QUALITY[this.guess] || x.name.toLowerCase() === this.guess) }); this.tried = r.tried; } catch (e) { if ((e as Error).message !== 'stopped') console.error(e); }
    Object.assign(loadout, look); this.quality = ''; g.bot = null; try { await this.loadMap({ ...this.attractOptions() }); this.game.autopilot(true, 'strong'); this.testing = false; } catch (e) { this.testing = false; await this.safely(() => Promise.reject(e), () => this.toMenu()); } return r;
  }
  keepBench(r: BenchResult, use: boolean) { this.save.bench = { rung: r.rung, name: r.name, ms: r.ms, ok: r.ok, when: r.when, pixels: r.pixels, backend: r.backend, use }; this.eased = 0; this.want = null; this.gov = null; this.frame.timing = false; if (use) this.set('preset', 'auto'); else { this.applySettings(); this.persist(true); } }

  // ---------- screens. Never more than two deep under the main menu.
  private mount(make: Make, stage: boolean, name = '') { if (this.keeper.taken) make = S.otherTab; else if (this.dead) make = S.lost; dropPopup(); const s = make(this); s.el.classList.add('tm-screen'); this.ui.insertBefore(s.el, this.wipeEl); this.stack.push({ make, s, stage, name }); this.keys.enabled = false; this.nav.open(s); }
  /** Replaces everything on screen. */
  show(make: Make, stage = false) { this.clear(); if (stage) this.stage.open(); this.mount(make, stage); }
  /** Opens a page over the current one. `name` is the button to return to. */
  go(name: string, make: Make, stage = false) { this.wipe(() => { const u = this.stack[this.stack.length - 1]; if (u) { u.s.el.inert = true; u.s.el.style.display = 'none'; } if (stage) this.stage.open(); else this.stage.close(); this.mount(make, stage, name); }); }
  /** Opens a small box over the current page. */
  over(make: Make) { this.sound('open'); const u = this.stack[this.stack.length - 1]; if (u) { u.s.el.inert = true; u.last = document.activeElement as HTMLElement; } this.mount(make, u?.stage ?? false); }
  /** Changes the top page for another one at the same depth. */
  swap(name: string, make: Make, stage = false) { this.wipe(() => { const t = this.stack.pop(); t?.s.closed?.(); t?.s.el.remove(); if (stage) this.stage.open(); else this.stage.close(); this.mount(make, stage, name); }); }
  /** Removes a small box without returning focus, for boxes that lead somewhere else. */
  dropBox() { const t = this.stack[this.stack.length - 1]; if (!t?.s.el.classList.contains('dialog')) return; this.stack.pop(); t.s.closed?.(); t.s.el.remove(); const u = this.stack[this.stack.length - 1]; if (u) { u.s.el.inert = false; this.nav.screen = u.s; } }
  back() {
    if (this.stack.length < 2 || this.busy) return; const t = this.stack[this.stack.length - 1], u = this.stack[this.stack.length - 2], box = t.s.el.classList.contains('dialog');
    const drop = () => { this.stack.pop(); t.s.closed?.(); t.s.el.remove(); };
    if (box) { this.sound('close'); drop(); u.s.el.inert = false; this.nav.open({ ...u.s, first: u.last ?? u.s.first }); return; }
    this.wipe(() => { drop(); if (u.stage) this.stage.open(); else this.stage.close(); u.s.closed?.(); const s = u.make(this); s.el.classList.add('tm-screen'); u.s.el.replaceWith(s.el); u.s = s; this.nav.open({ ...s, first: (t.name && (s.el.querySelector(`[data-go="${t.name}"]`) as HTMLElement)) || s.first }); });
  }
  private clear() { for (const x of this.stack) { x.s.closed?.(); x.s.el.remove(); } this.stack.length = 0; this.stage.close(); this.nav.close(); }
  /** Another page: it stands there at once, and a strip of paint runs across it for show. Nothing waits for the strip. */
  wipe(change: () => void) {
    if (this.busy) return; change(); if (this.v.calm || this.v.still) return; audio.ui('stamp'); const w = this.wipeEl; w.className = 'wipe'; w.getAnimations().forEach((x) => x.cancel());
    w.animate([{ transform: 'translateX(-20%) skewX(-12deg) scaleX(.3)' }, { transform: 'translateX(100%) skewX(-12deg) scaleX(.3)' }], { duration: 200, easing: 'cubic-bezier(.3,0,.6,1)' });
  }
  /** Into or out of a run: here the paint covers the screen while the world behind it changes, for as long as that takes. */
  private cover(change: () => void | Promise<void>) {
    if (this.busy) return; if (this.v.calm || this.v.still) { void change(); return; } this.busy = true; const w = this.wipeEl; w.className = 'wipe'; void w.offsetWidth; w.classList.add('in'); audio.ui('stamp');
    setTimeout(async () => { this.busy = false; try { await change(); } finally { w.className = 'wipe out'; w.style.transition = 'none'; w.style.transform = 'translateX(0) skewX(-12deg)'; void w.offsetWidth; w.style.transition = ''; w.style.transform = ''; } }, 100);
  }
  get depth() { return this.stack.length; } get top() { return this.stack[this.stack.length - 1]?.s; }

  /** Shows the running picture inside a window of a page: slid sideways so the rider sits in it, or shrunk to fit ('mini'). null puts it back. */
  peek(r: DOMRect | null, mini = false) { const c = this.renderer.domElement.style; if (!r) { c.transform = ''; return; } c.transformOrigin = '0 0'; c.transform = mini ? `translate(${r.left}px,${r.top}px) scale(${r.width / innerWidth},${r.height / innerHeight})` : `translateX(${Math.round(r.left + r.width / 2 - innerWidth / 2)}px)`; }

  // ---------- runs
  play(kind: RunKind = {}) { if (this.busy) return; this.cover(() => this.safely(() => this.begin(kind), () => this.play(kind))); }
  /** The seed of the run after this one, known early so its land can be built ahead. */
  private seed = 1 + Math.floor(Math.random() * 1e6); private land() { return this.game.modules.find((m) => m.name === 'land')?.m as unknown as { whole: boolean; hurry: boolean; prepared(seed: number): boolean; prepare(seed: number): void } | undefined; }
  /** Whoever starts again within the first seconds rides the same course once more: its land still stands, the next one is not built yet. */
  private nextSeed(map: MapId): number { const l = this.land(); if (l && this.mapKey === map && !l.prepared(this.seed)) return this.game.opts.seed; const s = this.seed; this.seed = 1 + Math.floor(Math.random() * 1e6); return s; }
  /** Nothing of a new ride is shown before its land and shaders are there and the old picture is forgotten. The ride itself stands still until then. */
  private async whole(say?: (k: number, what: string) => void) {
    const g = this.game, land = this.land(), was = g.paused; let l: ReturnType<typeof S.loading> | null = null; g.paused = true; if (land) land.hurry = true;
    const slow = say ? 0 : window.setTimeout(() => { l = S.loading(this, g.opts.map); this.ui.append(l.el); this.wipeEl.className = 'wipe'; l.set(0.5, 'Getting the shore ready'); }, 600);
    say?.(0.97, 'Mixing the light and the colours'); this.frame.everything = !!say; try { await this.frame.settle(g.ctx, g.view, () => g.frame(1 / 60), () => !!land && !land.whole); } finally { clearTimeout(slow); (l as ReturnType<typeof S.loading> | null)?.el.remove(); g.paused = was; if (land) land.hurry = false; }
    if (!this.run.net) window.setTimeout(() => this.land()?.prepare(this.seed), 800);
  }
  private options(): RunOptions {
    const s = this.save, p = s.pick, f = !!this.run.free, w = MAPS[p.map].weather, teach = !!this.run.tutorial || !!this.run.trick;
    if (p.hour !== null && !teach) { s.clock = p.hour; p.hour = null; }
    const d = this.run.dare; if (d) return { map: d.map, seed: d.seed, ...rideSetup(s), freeRide: false, hazards: true, weather: w.find((x) => x === d.weather) ?? w[0], landHelp: Number(this.v.landHelp), hour: s.clock };
    return this.lesson({ map: p.map, seed: this.nextSeed(p.map), ...rideSetup(s), freeRide: f, hazards: teach ? false : f ? p.freeHazards : true, weather: f && !teach ? (w.includes(p.freeWeather) ? p.freeWeather : w[0]) : Math.random() < 0.6 || teach ? w[0] : w[1 + Math.floor(Math.random() * (w.length - 1))], landHelp: Number(this.v.landHelp), hour: s.clock });
  }
  /** A lesson has its own light, weather and boat; the player's clock and choices stay as they are. */
  private lesson(o: RunOptions): RunOptions { if (!this.run.trick && !this.run.tutorial) return o; const id = this.save.pick.ride, l = lessonRun(o, ''); return { ...l, weather: MAPS[l.map].weather[0], ...(this.run.trick ? trickGear(id) : tutorialGear(id)) }; }
  private get learning() { return this.run.trick ? TRICK_BOOK.find((b) => b.id === this.run.trick)! : null; }
  private course = new Course();
  private card() { const t = this.learning; if (t) this.hud.teach(...cardView(trickCard(t, this.game.sim.tun, Number(this.v.speed)), keysOf(this.told, t.group))); }
  /** Enter during a lesson: the next step of the tutorial, or the next trick of the book. */
  private onward() { if (this.state !== 'run' || this.busy) return false; if (this.tut) { this.tut.skip(); return true; } const t = this.learning; if (!t) return false; this.settle(); this.play({ trick: nextTrick(t.id).id }); return true; }
  /** Which change of the world is the newest. An older one that finishes late must not touch the state. */
  private turnNo = 0; private moving: Promise<void> = Promise.resolve();
  /** A part of the world did not arrive, for example because the connection broke. Nothing hangs: the player tries again or goes back. */
  private async safely(change: () => Promise<void>, again: () => void) {
    const n = ++this.turnNo; await this.moving; if (n !== this.turnNo) return;
    try { await change(); this.failures = 0; } catch (e) {
      console.warn('the world could not be loaded', e); this.failures++; this.ui.querySelectorAll('.load').forEach((x) => x.remove()); this.state = 'loading'; this.mapKey = ''; this.gearKey = {}; this.game.bot = null; this.game.paused = false; this.keys.enabled = false; this.hud.root.style.display = 'none'; audio.stopRun(); audio.setPaused(false);
      this.show(S.failed(() => { if (this.failures > 2) location.reload(); else again(); }, () => this.toMenu()));
    }
  }
  private failures = 0;
  private async begin(kind: RunKind) {
    this.run = kind; if (kind.trick || kind.tutorial) kind.free = true; if (kind.tutorial) this.save.pick.map = 'pine'; if (kind.dare) this.save.pick.map = kind.dare.map; if (!mapOpen(this.save, this.save.pick.map)) this.save.pick.map = 'pine';
    this.clear(); this.state = 'loading'; this.wipeEl.className = 'wipe'; await this.demo.close(); await this.settleQuality(); this.equip(); const o = this.options(); const g = this.game;
    g.bot = null; g.freeCam = false; const q = JSON.stringify(qualityFrom(this.v, this.auto));
    if (this.mapKey !== o.map || this.quality !== q && g.ctx.quality.name !== qualityFrom(this.v, this.auto).name) { const l = S.loading(this, o.map); this.ui.append(l.el); this.wipeEl.className = 'wipe'; await this.loadMap(o, l.set); await this.whole(l.set); l.el.remove(); } else { await this.swapGear(o); this.frame.setHour?.(o.hour, true); await this.whole(); }
    this.startRun();
  }
  /** What each part is built from. The driver sits in the boat, so a new boat needs a new driver as well. */
  private gear(): Record<string, string> { const l = loadout, k = (...x: unknown[]) => JSON.stringify(x); return { boat: k(l.boat, l.levels, l.skin), rider: k(l.ride, l.look, l.graphic, l.rope), driver: k(l.driver, l.boat, l.levels, l.skin) }; }
  /** Starts the run `o` and rebuilds the boat, the rider and the driver where they changed; the map stays. */
  private swapGear(o: Parameters<Game['restart']>[0]) { return this.inLine(() => this.swapNow(o)); }
  /** One change of gear after the other: two at once would leave a boat or a rider behind in the world. */
  private swaps: Promise<unknown> = Promise.resolve(); private inLine(f: () => Promise<void>): Promise<void> { const p = this.swaps.then(f); this.swaps = p.catch(() => {}); return p; }
  private async swapNow(o: Parameters<Game['restart']>[0]) {
    const g = this.game, now = this.gear(), old = this.gearKey; this.gearKey = now; g.restart(o); let any = false;
    for (const s of g.set) { // the set lists the boat before the driver
      if (!(s.name in now) || now[s.name] === old[s.name]) continue; const i = g.modules.findIndex((m) => m.name === s.name); if (i < 0) continue;
      const m = s.make(), was = g.modules[i].m; await m.init(g.ctx); (was as unknown as { model?: { group: THREE.Object3D } }).model?.group.removeFromParent(); (was as unknown as Driver).body?.parts.group.removeFromParent(); was.dispose(); g.modules[i] = { name: s.name, m }; any = true;
    }
    if (any) g.restart(o);
  }
  private startRun() {
    const g = this.game, p = this.save.pick; this.payout = null; this.fell = null; this.judged = 0; this.paid = []; this.extras = []; this.found = []; this.ending = false; this.recordSaid = false; this.openAt = MAP_ORDER.filter((m) => mapOpen(this.save, m)); this.tracker = new FactTracker(g.score, { map: g.opts.map, ride: p.ride, boat: p.boat, hour: g.hour, free: !!this.run.free });
    { const d = g.modules.find((m) => m.name === 'events')?.m as { luck?: object } | undefined; if (d) d.luck = luckOf(this.save); } this.guide.start(this.run.free ? [] : goalsOf(p.map), this.save, this.tracker.f, this.told); g.paused = false; g.timeScale = Number(this.v.speed); this.hud.reset(); if (this.greet) { this.greet = false; this.hud.message('You are ready', 'Now ride for real.'); } this.hud.beat(this.run.dare ? `Beat ${this.run.dare.from.name}: ${num(this.run.dare.score)}` : '', this.run.dare?.score, this.run.dare?.from.name); this.hud.teach(); dropPopup(); this.hud.root.style.display = ''; this.hud.root.style.opacity = String(this.v.hudOpacity); /* pausing hides it, and a run can start from there */ this.keys.clear(); this.keys.enabled = true; this.nav.close(); this.state = 'run'; this.camera();
    audio.startRun({ map: g.opts.map, boat: p.boat, ride: p.ride, driver: p.driver, riderVoice: VOICE[loadout.look?.voice ?? 'v3'] ?? 'chill', ...{ sim: g.sim }, best: this.save.records[g.opts.map]?.score ?? 0 }); audio.setPaused(false);
    this.tut = null; if (this.run.tutorial) { const t = (this.tut = new Tutorial((c) => this.hud.teach(...(c ? cardView(c, this.told) : [])))); t.mult = () => g.score.mult; t.onStep = () => audio.cue('tutorialstep'); t.done = () => { audio.cue('tutorialdone'); this.save.flags.tutorial = true; this.persist(); this.tut = null; this.greet = true; this.settle(); this.play({}); }; t.start(g.sim); }
    this.course.reset(); this.card();
    this.net.on.ridingAlone(!this.run.net); if (this.keeper.taken) { this.sleep(); return; } if (this.run.net) return; if (document.hidden || !document.hasFocus()) if (!(window as any).__tmNoFocus) this.pause();
  }
  /** From a ride or a crash this is always instant. A lighter or richer picture has to wait for the results page or the menu. */
  restart(quick = false) { if (this.state === 'loading' || this.busy || this.game.net) return; const calm = !quick && this.state === 'results'; if (this.state === 'run' || this.state === 'paused') this.settle(); this.cover(() => this.safely(async () => { this.clear(); this.equip(); this.game.replay = null; this.state = 'loading'; if (this.want !== null && (calm || this.want > this.autoRung + this.eased)) { this.wipeEl.className = 'wipe'; await this.settleQuality(); } /* lighter at every restart, better only from the results */ const o = this.options(); await this.swapGear(o); await this.whole(); this.startRun(); }, () => this.play(this.run))); }
  /** Banks the run into the save exactly once. */
  private settle() {
    if (this.ending || !this.tracker) return; this.ending = true; const g = this.game; g.score.finish(); this.tracker.pull(); if (!this.run.trick && !this.run.tutorial) this.save.clock = g.hour; if (!this.run.trick && !this.run.tutorial) this.payout = finishRun(this.save, this.tracker.f, this.paid, this.openAt, this.extras, this.found); else for (const id in this.tracker.f.book) { const b = this.tracker.f.book[id], old = this.save.book[id]; this.save.book[id] = { n: (old?.n ?? 0) + b.n, best: Math.max(old?.best ?? 0, b.best), paid: !!old?.paid }; }
    this.persist(true);
  }
  pause(make: Make = S.pause) { if (this.state !== 'run') return; if (this.game.net) { if (this.stack.length) return; this.keys.clear(); this.keys.enabled = false; this.over(make === S.pause ? O.rideMenu : make); return; } /* nobody can stop a shared ride: the menu opens over it */ this.state = 'paused'; this.game.paused = true; this.keys.clear(); audio.setPaused(true); this.hud.root.style.opacity = '.0'; this.over(make); }
  resume(counted = false) {
    if (this.game.net && this.state === 'run') { this.clear(); this.keys.clear(); this.keys.enabled = true; return; }
    if (this.state !== 'paused') return; if (this.demo.on) { void this.demo.close().then(() => this.resume(counted)); return; } const n = counted ? 0 : Number(this.v.countIn); if (n) { this.clear(); this.hud.root.style.opacity = String(this.v.hudOpacity); this.count(n); return; } if (!counted) this.clear(); this.state = 'run'; this.game.paused = false; this.game.timeScale = Number(this.v.speed); this.keys.clear(); this.keys.enabled = true; audio.setPaused(false); this.hud.root.style.opacity = String(this.v.hudOpacity); }
  /** Looked away while it counted: back to the pause menu, so nobody rides unseen. */
  private stopCount() { const e = this.ui.querySelector('.countin'); if (!e || this.state !== 'paused') return; e.remove(); this.hud.root.style.opacity = '0'; this.over(S.pause); }
  /** 3, 2, 1 over the standing game. */
  private count(n: number) { const e = h('div', { class: 'countin' }, String(n)); this.ui.append(e); const step = () => { if (!e.isConnected || this.state !== 'paused' || this.stack.length) { e.remove(); return; } if (--n < 1) { e.remove(); audio.cue('go'); this.resume(true); return; } e.textContent = String(n); audio.cue('countdown'); setTimeout(step, 700); }; audio.cue('countdown'); setTimeout(step, 700); }
  /** Leaves the run. Banked points are paid; an open combo is banked too. */
  quit(to: Make = S.menu) { this.settle(); const paid = this.payout && !this.run.free; this.game.paused = false; audio.setPaused(false); if (paid && this.tracker.f.stats.score > 0) { this.wipe(() => { this.clear(); this.showResults(); }); return; } this.toMenu(to); }
  /** From the pause menu straight into practising a trick. */
  quitTo(kind: RunKind) { if (this.demo.on) { void this.demo.close().then(() => this.quitTo(kind)); return; } this.settle(); this.game.paused = false; audio.setPaused(false); this.hud.root.style.opacity = String(this.v.hudOpacity); this.play(kind); }
  toMenu(to: Make = S.menu) { this.persist(); this.cover(() => this.safely(async () => { this.clear(); this.unjoin(); this.net.on.ridingAlone(false); await this.demo.close(); this.hud.root.style.display = 'none'; this.hud.teach(); this.tut = null; audio.stopRun(); this.state = 'loading'; this.keys.enabled = false; this.game.paused = false; this.game.timeScale = 1; this.equip(); { const o = this.attractOptions(), lesson = !!(this.run.trick || this.run.tutorial), back = lesson ? this.save.clock : this.game.hour; if (lesson) this.frame.setHour?.(back, true); if (this.mapKey) await this.swapGear({ ...(this.mapKey === o.map ? o : { ...this.game.opts, freeRide: true, respawnAfter: undefined, together: undefined }), hour: back }); else { const l = S.loading(this, o.map); this.ui.append(l.el); await this.loadMap(this.failures > 1 ? { ...o, map: 'pine', weather: MAPS.pine.weather[0] } : o, l.set); l.el.remove(); } } await this.whole(); this.state = 'menu'; this.game.autopilot(true, 'strong'); this.show(S.menu); if (to !== S.menu) { const u = this.stack[0]; u.s.el.inert = true; u.s.el.style.display = 'none'; this.mount(to, false, 'book'); } }, () => this.toMenu(to))); }
  // ---------- riding online
  levels(id: string): Record<string, number> { return { ...levelsOf(this.save, id as BoatId) }; }
  private netCover: ReturnType<typeof S.loading> | null = null;
  private netOptions(c: NetCourse, k: Kit): RunOptions { const g = gearOf(k)!; return { ...rideOptions(c, g), map: c.map, rideBonus: g.bonus, hour: c.hour }; }
  /** Puts on what is ridden online. mine false: somebody else's things, when looking over their shoulder. */
  private netGear(k: Kit, mine: boolean) { this.equip(); const l = loadout; l.ride = k.ride as RideId; l.boat = k.boat as BoatId; l.levels = { engine: 0, ballast: 0, tower: 0, hull: 0, ...k.levels } as Levels; if (!mine) { l.look = decent(cleanLook((k.look ?? NEUTRAL) as RiderLook)); l.skin = ''; l.graphic = 0; } }
  private unjoin() { const g = this.game; if (g.net) g.join(null); if (this.run.net) void (g.modules.find((m) => m.name === 'ghosts')?.m as unknown as { prepare(l: Ghost[]): Promise<void> } | undefined)?.prepare([]); this.live.hide(); this.netCover?.el.remove(); this.netCover = null; this.run.net = false; }
  /** Time to vote for the map: whatever was going on ends properly first. */
  netVote() { if (this.top?.name === 'vote' || this.state === 'boot') return; const later = () => { if (this.net.room?.phase === 'vote') this.netVote(); }; if (this.demo.on) { void this.demo.close().then(later); return; } if (this.busy || this.state === 'loading' || this.testing) { setTimeout(later, 200); return; } const alone = !this.game.net && (this.state === 'run' || this.state === 'paused' || this.state === 'wipeout'); const was = this.top?.name ?? ''; this.endAlone(); this.show(O.vote); const what = this.net.on.match ? 'Riders found.' : 'Your party is starting.'; if (alone) this.notices.say(`${what} Your own ride ended here and was paid.`, false); else if (!was.startsWith('online') && was !== 'netresults') this.notices.say(what, false); }
  /** A ride alone is paid out before a shared one begins. */
  private endAlone() { if (this.game.net) return; if (this.state === 'replay') { this.game.replay = null; this.state = 'results'; return; } if (this.state === 'run' || this.state === 'paused' || this.state === 'wipeout') { this.settle(); this.game.paused = true; this.hud.root.style.display = 'none'; this.hud.teach(); this.tut = null; audio.stopRun(); audio.setPaused(false); this.keys.enabled = false; this.state = 'results'; } }
  /** Builds the map and the gear of a shared ride and stands ready at the first step. False: something else came in between. */
  async netLoad(c: NetCourse, k: Kit, watch: boolean, ghosts: Ghost[], alive: () => boolean): Promise<boolean> {
    while (this.busy || this.testing || this.state === 'loading' || this.state === 'boot') { await new Promise((ok) => setTimeout(ok, 60)); if (!alive()) return false; } const n = ++this.turnNo; await this.moving; if (n !== this.turnNo || !alive()) return false;
    const work = this.netBuild(n, c, k, watch, ghosts); this.moving = work.then(() => {}, () => {}); return work; // whoever changes the world next waits for this
  }
  private async netBuild(n: number, c: NetCourse, k: Kit, watch: boolean, ghosts: Ghost[]): Promise<boolean> {
    const g = this.game; await this.demo.close(); this.endAlone(); if (g.replay) g.replay = null; this.unjoin(); this.clear(); this.run = { free: true, net: true }; this.state = 'loading'; this.keys.enabled = false; this.wipeEl.className = 'wipe'; const l = (this.netCover = S.loading(this, c.map)); this.ui.append(l.el); await this.settleQuality(); if (n !== this.turnNo) return false; this.netGear(k, !watch);
    const o = this.netOptions(c, k); g.bot = null; g.freeCam = false; g.paused = false; if (this.mapKey !== c.map) { await this.loadMap(o, l.set); if (n !== this.turnNo) return false; g.restart(o); } else { l.set(0.5, 'Getting the shore ready'); await this.swapGear(o); this.frame.setHour?.(c.hour, true); } if (n !== this.turnNo) return false;
    l.set(0.93, 'Calling the other riders'); (g.ctx as any).others = this.v.others; await (g.modules.find((m) => m.name === 'ghosts')?.m as unknown as { prepare(l: Ghost[]): Promise<void> } | undefined)?.prepare(ghosts); if (n !== this.turnNo) return false; await this.whole(l.set); if (n !== this.turnNo) return false; l.set(1, 'Waiting for the others'); return true;
  }
  netStart(n: NetRide, ghosts: Ghost[]) { this.game.join(n, ghosts); this.startRun(); this.netCover?.el.remove(); this.netCover = null; this.live.show(); }
  /** Another rider's boat, board and clothes, for whoever watches. */
  netFollow(k: Kit, still: () => boolean): Promise<void> { return this.inLine(async () => { const c = this.net.room?.course; if (!still() || !c) return; const was = this.game.hour; this.netGear(k, false); await this.swapNow({ ...this.netOptions(c, k), hour: was }); this.hud.reset(); }); }
  /** The shared ride is over: the server's points are paid out and the table is shown. */
  netEnd(mine: Place | null, n: number, mode: Mode): Payout | null {
    const g = this.game; let pay: Payout | null = null; if (mine && this.state === 'run' && !this.ending) { this.ending = true; g.score.finish(); this.tracker.pull(); pay = payOnline(this.save, this.tracker.f, mine, n, mode, !!this.net.sides); this.persist(true); }
    this.unjoin(); g.paused = true; this.clear(); this.payout = this.net.pay = pay; this.state = 'results'; this.keys.enabled = false; this.hud.root.style.display = 'none'; this.hud.teach(); audio.stopRun(); this.show(O.results, true); return pay;
  }
  /** The server counts the wins; here they only open clothes. */
  onlineWins(n: number) { if (n <= this.save.wins) return; this.save.wins = n; for (const u of claimFeats(this.save)) this.notices.say(`New outfit: ${u.name}. Put it on in the garage.`, false); this.persist(); }
  /** What is being built is not wanted any more. */
  netCancel() { if (this.state === 'loading') { ++this.turnNo; this.state = 'results'; } }
  /** The vote ended without a ride, for example because the server was restarted. */
  netVoteOver() { if (this.top?.name !== 'vote') return; if (this.busy) setTimeout(() => { if (this.net.room?.phase !== 'vote') this.netVoteOver(); }, 150); else this.netStop(); }
  /** After a reload in the middle of a shared ride: offers the way back, once the menu stands. */
  /** The party page, unless a ride begins by itself first. */
  netPage(tries = 20) { setTimeout(() => { if (this.state !== 'menu' || this.busy || this.top?.name !== 'menu') return; if (this.net.on.party) this.go('party', O.online); else if (tries > 0) this.netPage(tries - 1); }, 300); }
  netBack(go: () => void, tries = 40) { if (this.net.on.party || this.net.on.match) return; if (this.top?.name !== 'menu' || this.busy) { if (tries > 0) setTimeout(() => this.netBack(go, tries - 1), 500); return; } this.over(S.ask('Back to your ride?', 'You were riding with others when this page closed. Your place is still there.', 'Go back', () => { this.back(); go(); })); ([...(this.top?.el.querySelectorAll('button') ?? [])].at(-1) as HTMLElement | undefined)?.focus(); }
  netStop() { if (this.state === 'boot') return; if (this.busy) { setTimeout(() => { if (this.net.stage === 'off') this.netStop(); }, 60); return; } this.netCancel(); const p = this.net.on.party; this.toMenu(p ? O.online : S.menu); }
  netFailed() { this.unjoin(); this.state = 'loading'; this.mapKey = ''; this.gearKey = {}; this.show(S.failed(() => this.toMenu(), () => this.toMenu())); }
  private showResults() { this.state = 'results'; this.game.paused = true; this.tracker.f.stats = { ...this.tracker.f.stats }; /* nothing that still moves out there may count on */ this.keys.enabled = false; this.hud.root.style.display = 'none'; this.hud.teach(); audio.stopRun(); this.show(S.results, true); }
  private afterFall() { if (this.state !== 'wipeout') return; this.settle(); this.hud.root.style.display = 'none'; if (this.v.replay && this.game.startReplay()) { this.state = 'replay'; audio.cue('replayin'); const b = this.game.recorder.best!; this.show(S.replay(b.name, b.pts)); this.nav.close(); } else this.showResults(); }
  /** The last landing went wrong because an arrow was still held, and that is why he is down now. */
  private get heldOn() { const s = this.game.score; return s.s.time - s.heldT < 4; }
  private skipKey(e: KeyboardEvent) {
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    if (this.game.net && this.state === 'run' && !this.stack.length) { // watching: the arrows go from rider to rider; 1 to 6 say something
      const by = this.net.watching ? (e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0) : 0, say = /^Digit([1-6])$/.exec(e.code); if (by || say && this.net.slot >= 0) { e.preventDefault(); e.stopImmediatePropagation(); if (by) this.net.other(by); else this.net.on.act({ t: 'emote', n: Number(say![1]) - 1 }); return; }
    }
    if (this.state === 'run' && e.code === 'Escape' && !this.stack.length && !Object.values(this.binds).includes('Escape')) { e.preventDefault(); e.stopImmediatePropagation(); this.action('pause'); return; } // with another key for the pause, Esc still opens it
    if (this.state === 'paused' && e.code === 'Escape' && !e.repeat && !this.stack.length && this.ui.querySelector('.countin')) { /* the count before riding on is called off */ e.preventDefault(); e.stopImmediatePropagation(); this.ui.querySelector('.countin')?.remove(); this.hud.root.style.opacity = '.0'; this.over(S.pause); return; }
    if (this.state === 'run' && e.code === 'Enter' && this.onward()) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (this.state === 'wipeout') { if (e.code === this.binds.restart) { e.preventDefault(); e.stopImmediatePropagation(); this.settle(); this.restart(); } else if ((e.code === 'Enter' || e.code === 'Escape') && this.fallT > 0.25) { e.preventDefault(); e.stopImmediatePropagation(); this.afterFall(); } }
    else if (this.state === 'replay') { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === this.binds.restart) { this.state = 'results'; this.game.replay = null; this.restart(true); } else this.game.stopReplay(); }
  }
  action(a: string) { if (this.busy) return; if (this.state === 'run') { if (a === 'pause') { const t = this.learning; if (t) this.quit(bookAt(t.id)); else this.pause(); } if (a === 'restart') this.restart(); if (a === 'camera') { const c = this.game.cam.s, near = c.distance > 1.15 * Number(this.v.camDist); c.distance = Number(this.v.camDist) * (near ? 0.85 : c.distance < 0.95 * Number(this.v.camDist) ? 1 : 1.35); } } this.songKey(a); if (a === 'mute') { this.mute(); this.hud.message(this.muted ? 'Sound off' : 'Sound on', this.muted ? `Press ${keyLabel(this.binds.mute)} to hear it again.` : ''); } }
  /** The mute key silences everything without touching the sliders. */
  muted = false;
  mute(v = !this.muted) { this.muted = v; this.masterVolume(); }
  /** Clean language passes over songs with swearing. One that is on right now stops too, and a paused one does not come back. */
  private cleanSongs(on: boolean) { const m = audio.music, p = m.player, was = p.clean; p.clean = on; if (on !== was) p.respread(); if (!on || was || !m.current?.explicit) return; if (m.playing) m.next(); else { p.next(); m.changed(); } }
  private masterVolume() { audio.setVolume('master', this.muted || this.keeper.taken ? 0 : Number(this.v['v.master'])); }
  /** The music keys work while riding and in every menu. */
  private songKey(a: string) {
    const M = audio.music, top = this.top?.name;
    if (a === 'music') { if (this.state === 'run') this.pause(S.quickMusic); else if (top === 'menu' || top === 'pause' || top === 'results') this.go('music', S.music); }
    if (a === 'nextSong') M.next(); if (a === 'pauseSong') { M.toggle(); this.songNote(M.playing ? 'Music on' : 'Music paused', M.playing ? M.current?.title ?? '' : `${keyLabel(this.shown.pauseSong)} starts it again`, M.current ? cover(M.current) : ''); }
  }
  /** A small pop-up: on the riding display during a run, in the corner of the menus otherwise. The music page shows it all itself. */
  private songNote(head: string, text: string, art = '') { if (this.state === 'run' || this.state === 'wipeout') this.hud.nowPlaying(head, text, art); else if (this.top?.name !== 'music' && this.v['h.music']) songPopup(this.ui, head, text, art); }

  /** How the last ride ended, null when the player left it. */
  fell: Fall | null = null;
  private event(e: SimEvent) {
    if (this.state !== 'run' && this.state !== 'wipeout') return; const g = this.game; audio.event(e, g.view); this.tut?.event(e, g.sim);
    if (e.t === 'land' && !g.freeCam) g.cam.kick((e.trick.grade === 'perfect' ? 0.25 : 0.4) * g.sim.landImpact); if (e.t === 'fall') g.cam.kick(0.9);
    if (e.t === 'land' || e.t === 'surface' || e.t === 'railoff' || e.t === 'item' || e.t === 'secret' || e.t === 'near' || e.t === 'show') this.facts();
    if (e.t === 'nosig') this.hud.noFlow();
    if (e.t === 'secret') {
      const d = findPlace(this.save, e.area), prize = PLACE_PRIZE.get(e.area); this.hud.message(d.first ? 'Hidden place found' : 'Hidden place', e.area, 'pink'); audio.say('secret'); this.found.push(...d.unlocks);
      for (const u of d.unlocks) this.hud.message(u.id === prize?.id ? `Your prize: ${u.name}` : 'Unlocked', u.id === prize?.id ? `${lookWord(prize)[0].toUpperCase()}${lookWord(prize).slice(1)}, waiting in the garage` : u.name, 'pink'); if (d.first) { audio.ui('unlock'); this.persist(); }
    }
    if (e.t === 'near' && g.sim.wobble <= 0) this.hud.near(40 * g.score.boost);
    if (e.t === 'item') { const m = g.opts.map, n = new Set([...(this.save.items[m] ?? []), ...this.tracker.f.items]).size; this.guide.picked(e.variant); this.hud.message(`Found a ${COLLECT[m].one}`, n < ITEMS_PER_MAP ? `${n} of ${ITEMS_PER_MAP} ${COLLECT[m].many}` : 'That is all of them.'); }
    if (e.t === 'monster' && e.phase === 'end' && e.survived) this.discover('leviathan', EVENT_NAMES.leviathan ?? 'Survived the monster');
    if (e.t === 'fall' && g.sim.monster?.phase === 'chase') this.hud.message('It got you', this.run.free ? 'It is still out there.' : 'Outlast it next time for a big reward.', 'pink');
    if (e.t === 'fall') this.pads.rumble(380, 0.9, 0.7); else if (e.t === 'land' && !g.freeCam) this.pads.rumble(e.trick.grade === 'sketchy' ? 260 : 130, e.trick.grade === 'sketchy' ? 0.7 : Math.min(0.6, 0.2 + e.trick.height * 0.06), 0.25); else if (e.t === 'railon') this.pads.rumble(160, 0.15, 0.5);
    if (e.t === 'fall') { this.keys.letGo(); if (!g.sim.free) this.guide.hide(); }
    if (e.t === 'fall' && g.sim.free && !g.net && g.sim.monster?.phase !== 'chase') this.hud.message('You fell', fallText({ why: e.why, skin: e.skin, yaw: g.sim.yaw, flip: g.sim.flip, held: this.heldOn }), 'pink');
    if (e.t === 'railoff' && e.fell && !g.freeCam) this.hud.message('You slid off the rail', g.score.lost >= 50 ? `The ${g.score.lost.toLocaleString('en-US')} points of your combo are gone.` : 'Tap against the side you tip to.', 'pink');
    if (e.t === 'fall' && !g.sim.free && g.net) { this.net.fell(); return; }
    if (e.t === 'fall' && !g.sim.free) { this.fell = { why: e.why, skin: e.skin, yaw: g.sim.yaw, flip: g.sim.flip, hunted: g.sim.monster?.phase === 'chase', lost: this.heldOn ? Math.max(g.score.lost, g.score.heldLost) : g.score.lost, held: this.heldOn }; window.setTimeout(() => { if (this.state === 'wipeout') this.stage.prepare([{ kind: 'rider', look: this.look() }]); }, 700); /* mostly there already */ this.state = 'wipeout'; this.fallT = 0; }
  }
  private again = 0; private judged = 0; /** the next ride is the first after the tutorial */ private greet = false;
  private facts() {
    if (!this.run.free) this.guide.count(this.save, this.tracker.f);
    const f = this.tracker, ids = f.pull(); if (ids.length) this.hud.landed(ids);
    const all = this.game.score.done; if (this.judged > all.length) this.judged = 0; let hit = 0; for (; this.judged < all.length; this.judged++) if (this.run.trick && taught(all[this.judged], this.run.trick)) hit = Math.max(hit, all[this.judged].pts);
    if (hit) { const t = this.learning!; this.hud.teach(...cardView(landedCard(t, num(hit)), this.told)); clearTimeout(this.again); this.again = window.setTimeout(() => { if (this.state === 'run' && this.learning === t) this.card(); }, 5000); audio.ui('unlock'); }
    for (const g of claimGoals(this.save, f.f)) { this.paid.push(g); this.guide.done(g); this.hud.goal(g); audio.cue('goal'); audio.say('goal'); this.persist(); }
  }
/** Rare sights pay when seen. The monster only pays when the rider comes out the other side. */
  discover(id: string, name = id) {
    if (this.run.free || (this.state !== 'run' && this.state !== 'wipeout')) return; const d = discover(this.save, id), big = id === 'leviathan'; if (!d.pay) return; this.extras.push({ note: name, amount: d.pay });
    if (!big) audio.say('rareevent'); audio.ui('unlock'); this.hud.message(big ? (d.first ? 'You survived it' : 'Survived again') : name, `+${num(d.pay)} Tow Bucks`, 'pink'); this.found.push(...d.unlocks); for (const u of d.unlocks) this.hud.message('Unlocked', u.name, 'pink'); this.persist();
  }
  private found: Unlock[] = [];
  private extras: { note: string; amount: number }[] = [];

  // ---------- every frame
  /** Tests switch this off to skip ahead quickly. */
  draws = true;
  /** A page with its own 3D view hides the game completely, so nothing behind it is drawn. */
  covered = false;
  /** When the last key, click or change of highlight came. */
  /** While the menu is open, the shaders of the map chosen in Play are built, then those of the other open maps, newest first. It stops for every key and for every ride. */
  readonly ahead: Ahead; private nextUp = '';
  private lookAhead() {
    if (this.state === 'menu' && !this.busy && !this.testing && !this.covered && !this.stage.active && performance.now() - this.asked > 900) { const p = this.save.pick; this.stage.prepare([{ kind: 'rider', look: this.look() }, { kind: 'ride', id: p.ride, graphic: String(p.graphic === 'graphic-stock' ? 0 : shopItem(p.graphic)?.index ?? 0) }, { kind: 'boat', id: p.boat, levels: levelsOf(this.save, p.boat), skin: p.boatskin.slice(9) }]); }
    if (this.state !== 'menu' || this.busy || this.testing) return; const q = qualityFrom(this.v, this.auto), chosen = this.save.pick.map, key = `${shaderSet(q)} ${chosen} ${this.mapKey}`; if (key === this.nextUp) return; this.nextUp = key;
    this.ahead.want([chosen, ...[...MAP_ORDER].reverse().filter((m) => m !== chosen && mapOpen(this.save, m))].filter((m) => m !== this.mapKey), q);
  }
  private asked = -1e9; private shownAt = 0; private late = 0; private cost = 0; private turn = 0;
  /** In the menus the page goes first: right after a key the 3D picture leaves out a frame or two, and on a slow computer it runs at half rate or less. */
  private waits(now: number): boolean {
    if (this.state !== 'menu' && this.state !== 'paused' && this.state !== 'results' || !this.draws) return false; if (now - this.shownAt > 120) return false;
    if (this.state === 'paused' && now - this.asked > 700) return now - this.shownAt < 95; // nothing moves: ten pictures a second, so the computer cools down for the ride
    if (now - this.asked < 40) return true; return this.cost > 7 && ++this.turn % (this.cost > 16 ? 4 : 2) !== 0;
  }
  /** a controller, if there is one */ readonly pads: Pads;
  /** the browser lets sound out */ get hears() { return audio.running; }
  /** A lesson or the tutorial is on: one button goes on to the next step. */ get taught() { return !!this.tut || !!this.learning; }
  tick(raw: number) {
    this.pads.poll();
    this.frame.idle = this.state === 'menu' && performance.now() - this.asked > 300; if (this.state === 'boot' || this.state === 'loading' || this.testing || this.covered) return;
    const now = performance.now(); if (this.waits(now)) { this.late += raw; return; } raw += this.late; this.late = 0; this.shownAt = now; this.world(raw); this.cost += (performance.now() - now - this.cost) * 0.1;
  }
  private world(raw: number) {
    const g = this.game; if (this.stage.active) { this.stage.render(raw); return; }
    g.frame(raw); const v = g.view;
    if (this.state === 'run') { this.govern(raw); this.tut?.tick(g.sim, v.dt); const less = this.learning; if (less) { steady(g.sim, !!less.match.sig); if (less.group === 'Rails') { this.course.bring('rail', g.sim); this.course.guide(g.sim, v.dt); } } const st = g.score.s; if (!this.run.free && Math.floor(st.time) !== Math.floor(st.time - v.dt)) { this.facts(); const best = this.save.records[g.opts.map]?.score ?? 0; if (!this.recordSaid && best > 3000 && st.score > best) { this.recordSaid = true; audio.say('record'); this.hud.message('New best score', `Old best ${num(best)}`); } } this.hud.tick(v, g.score, g.sim, true); this.links.tick(g, this.frame.sky?.dn, v.dt); this.guide.tick(g.sim, v.dt); if (g.net) { this.net.tick(); this.live.tick(v.dt); } audio.update(v, g.score.s.score ? { score: g.score.s.score, combo: g.score.combo, mult: g.score.mult } : ZERO); }
    else if (this.state === 'wipeout') { this.fallT += raw; g.timeScale = Number(this.v.speed) * (this.fallT > 0.15 && this.fallT < 1.1 && !this.v.calm ? 0.45 : 1); this.hud.tick(v, g.score, g.sim, true); audio.update(v, ZERO); if (this.fallT > 3.1) this.afterFall(); }
    if (this.demo.on) this.demo.tick(raw); else if (this.state === 'menu') { if (g.sim.mode === 'fall') this.attractT += raw; else this.attractT = 0; if (g.sim.distance > 9000) { this.newCourse(); } }
    this.paint(); this.hud.countFrame(raw); if (this.draws) this.frame.render(g.ctx, v);
  }
  /** The demo ride behind the menu came to its end and starts on a new course. Whoever presses Play meanwhile wins: that change waits for this one and then sets the state alone. */
  private newCourse() { const n = ++this.turnNo; this.state = 'loading'; { const o = this.attractOptions(); this.game.restart({ ...(o.map === this.mapKey ? o : { ...this.game.opts, seed: 1 + Math.floor(Math.random() * 1e6), freeRide: true, respawnAfter: undefined, together: undefined }), hour: this.game.hour }); } this.moving = this.whole(IDLE).then(() => { if (n === this.turnNo && this.state === 'loading') { this.state = 'menu'; this.game.autopilot(true, 'strong'); } }, (e) => { console.warn(e); if (n === this.turnNo) this.state = 'menu'; }); }
  setTime(hour: number) { this.game.hour = this.save.clock = hour; this.frame.setHour?.(hour); }

  // ---------- settings and save
  /** Something changed. It is written within a second, or at once when it must not get lost. */
  persist(now = false) { this.net.geared(); if (now) this.keeper.now(); else this.keeper.soon(); }
  private keeper: Keeper;
  private packed(): Save { this.save.settings = {}; for (const s of SETTINGS) if (this.v[s.id] !== DEFAULTS[s.id]) this.save.settings[s.id] = this.v[s.id]; return this.save; }
  /** The browser keeps nothing. Said once, as soon as nobody is riding. */
  private refused() { const ask = () => { if (this.keeper.taken) return; if ((this.state === 'menu' || this.state === 'results') && this.stack.length && this.top?.name !== 'title' && !this.top?.el.classList.contains('dialog')) this.over(S.notKept); else setTimeout(ask, 700); }; ask(); }
  /** Another tab took over: this one stops and writes nothing any more. */
  private sleep() { this.net.on.close(); this.keys.clear(); this.keys.enabled = false; this.game.paused = true; this.covered = true; audio.setPaused(true); this.masterVolume(); this.hud.root.style.display = 'none'; this.show(S.otherTab); }
  /** The browser took the graphics chip away (driver restart, sleep, too little memory). Nothing can be drawn until the page loads again: the ride is paid out and written first. */
  private dead = false;
  private gone() { if (this.dead) return; this.dead = true; if (this.keeper.taken) return; try { if (this.state === 'run' || this.state === 'paused' || this.state === 'wipeout') this.settle(); } catch (e) { console.error(e); } this.persist(true); this.keys.clear(); this.keys.enabled = false; this.game.paused = true; this.covered = true; this.wipeEl.className = 'wipe'; audio.setPaused(true); this.hud.root.style.display = 'none'; this.show(S.lost); }
  /** Closes the game: what was ridden is paid and written first. A browser may not let a page close itself; then it says that it can be closed. */
  exit() {
    if (!this.game.net && (this.state === 'run' || this.state === 'paused' || this.state === 'wipeout')) this.settle(); this.net.on.close(); this.persist(true); audio.setPaused(true); this.game.paused = true;
    window.close(); if (isApp()) void fetch('/quit', { method: 'POST', headers: { 'x-tow': 'quit' } }).catch(() => {}); setTimeout(() => this.show(S.bye), 500);
  }
  wipeAll() { this.keeper.shut = true; wipeSave(this.store); location.reload(); }
  /** False: the browser could not store it, and the old save is still in place. */
  replaceSave(s: Save): boolean { if (!this.keeper.replace(s)) return false; location.reload(); return true; }
  set(id: string, value: boolean | number | string) {
    if (id === 'lang' && value === 'wild' && !this.save.flags.adult) { // asked once
      this.over(S.ask('Adults only', 'Unhinged drivers swear nonstop and tell filthy jokes. Only turn this on if you are 18 or older.', 'I am 18 or older', () => { this.save.flags.adult = true; this.back(); this.set('lang', 'wild'); window.dispatchEvent(new Event('tm-lang')); })); return;
    }
    this.v[id] = value;
    if (id === 'preset' && value !== 'custom') Object.assign(this.v, presetValues(value === 'auto' ? this.auto : (value as QualityName))); else if (id.startsWith('g.') && this.v.preset !== 'custom') { Object.assign(this.v, presetValues(this.v.preset === 'auto' ? this.auto : (this.v.preset as QualityName)), { [id]: value }); this.v.preset = 'custom'; }
    if (id === 'play') { const m = MODES[String(value)]; this.save.flags.mode = true; this.v.fpsLimit = m.limit; this.eased = 0; this.want = null; this.gov = null; if (m.full ? !this.filled : m.full === false && document.fullscreenElement) { this.set('fullscreen', !!m.full); return; } }
    if (id === 'fullscreen') { if (value) void document.documentElement.requestFullscreen?.().catch(() => { this.v.fullscreen = false; }); else if (document.fullscreenElement) void document.exitFullscreen(); }
    if (id === 'quiet') this.net.nudge(); /* the sign on the Friends button */ if (id.startsWith('v.')) { this.volumes(); this.persist(); return; }
    this.applySettings(); if (/^(cam|fov$|motion$)/.test(id) && this.game.paused) this.game.cam.snap(); this.persist();
  }
  resetSection(sec: SectionId) { for (const s of SETTINGS) if (s.section === sec) this.v[s.id] = s.def; if (sec === 'controls') { this.binds = { ...DEFAULT_KEYS }; this.save.binds = {}; } if (sec === 'hud') this.save.hud = {}; if (sec === 'graphics') Object.assign(this.v, presetValues(this.auto)); this.applySettings(); this.persist(); }
  /** The keys as texts name them: with "Swap front and back flips" on, the ones that really do it. */
  get told(): Bindings { return toldKeys(this.shown, !!this.v.invertFlips); }
  /** The keys to name on the screen: those of the controller while one is in use. */
  get shown(): Bindings { return pad.on ? PAD_KEYS : this.binds; }
  bind(a: keyof Bindings, code: string) { this.binds = { ...this.binds, [a]: code }; this.save.binds = Object.fromEntries(Object.entries(this.binds).filter(([k, c]) => DEFAULT_KEYS[k as keyof Bindings] !== c)); this.applySettings(); this.persist(); }
  /** Learning needs steady timing, so the tutorial and Try it never slow down time. */
  private camera() { const v = this.v, learn = this.state !== 'menu' && !!(this.run.tutorial || this.run.trick); this.game.cam.s = { distance: Number(v.camDist), height: Number(v.camHeight), fov: Number(v.fov), shake: v.calm ? 0 : Number(v.shake), motion: v.calm ? 0 : Number(v.motion), ramp: !v.calm && !learn && !!v.ramp }; }
  /** One line back to normal. */
  reset(id: string) { if (id.startsWith('key.')) { const k = id.slice(4) as keyof Bindings; this.bind(k, DEFAULT_KEYS[k]); } else if (id.startsWith('g.')) this.set(id, presetValues(this.auto)[id]); else this.set(id, DEFAULTS[id]); }
  changed(id: string): boolean { if (id.startsWith('key.')) { const k = id.slice(4) as keyof Bindings; return this.binds[k] !== DEFAULT_KEYS[k]; } return id.startsWith('g.') ? this.v.preset === 'custom' && this.v[id] !== presetValues(this.auto)[id] : this.v[id] !== DEFAULTS[id]; }
  private heard = false;
  private volumes() {
    const v = this.v; this.masterVolume(); for (const b of ['music', 'engine', 'effects', 'reward', 'ambience', 'driver', 'rider', 'menu'] as Bus[]) audio.setVolume(b, Number(v['v.' + b])); audio.setDriver({ on: Number(v['v.driver']) > 0, lang: v.lang as 'clean' | 'medium' | 'wild', frequency: { '0.5': 0.15, '1': 0.5, '1.6': 1 }[String(v.talk)] ?? 0.5, subtitles: !!v.subtitles }); this.cleanSongs(v.lang === 'clean');
  }
  applySettings() {
    const v = this.v, d = document.documentElement, g = this.game, on = (k: string, y: unknown) => (y ? d.setAttribute(k, '') : d.removeAttribute(k));
    if (v.preset !== 'custom') Object.assign(v, presetValues(v.preset === 'auto' ? this.auto : (v.preset as QualityName)));
    d.style.setProperty('--text', String(v.text)); d.dataset.palette = String(v.palette); on('data-contrast', v.contrast); on('data-big', Number(v.text) > 1.1); on('data-calm', v.calm); on('data-still', v.still || v.calm); d.style.setProperty('--subs', String(v.subSize)); g.invertFlips = !!v.invertFlips; this.ui.classList.toggle('nomouse', !v.mouse); this.nav.mouse = !!v.mouse; loadout.calm = !!v.calm; loadout.noFlash = !!v.noFlash; G.flashAmt.value = v.noFlash ? 0.12 : 1;
    this.camera(); const day = Number(v.day); g.timePaused = day === 0 || (this.state !== 'menu' && !!(this.run.tutorial || this.run.trick)); if (day) g.dayMinutes = day; if (this.state === 'run') g.timeScale = Number(v.speed);
    if (this.game.ctx) (this.game.ctx as any).others = v.others;
    this.keys.bind = this.binds; this.keys.toggleGrabs = !!v.toggleGrabs; this.hud.apply(v, this.shown, this.save.hud, this.save.pins); this.tut?.redraw(); this.guide.keys(this.told); if (this.learning && !this.tut && (this.state === 'run' || this.state === 'paused')) this.card(); if (this.state === 'paused') this.hud.root.style.opacity = '0';
    this.volumes();
    if (this.frame.setBrightness) this.frame.setBrightness(Number(v.brightness)); else this.renderer.domElement.style.filter = v.brightness === 1 ? '' : `brightness(${v.brightness})`;
    if (g.ctx) { const q = qualityFrom(v, this.auto), k = JSON.stringify(q); if (k !== this.quality) { this.quality = k; this.frame.setQuality?.(g.ctx, q); g.ctx.quality = q; for (const { m } of g.modules) m.setQuality?.(q, g.ctx); } this.moduleOptions(); }
  }
  /** Spray colour goes to the water, softer lightning to the sky. Two-colour sprays drift between their colours. */
  private paint() { const w = this.game.modules.find((m) => m.name === 'water')?.m as any, c = w?.spray?.tint?.value as THREE.Color | undefined, s = loadout.spray; if (c) paintSpray(c, s, this.game.view.time, G.night.value as number); }
  private moduleOptions() { for (const { m } of this.game.modules) { const x = m as any; if ('markers' in x) { if (x.setHazardMarkers) x.setHazardMarkers(this.v.markers); else x.markers = this.v.markers; } } }
  /** Copies what the player picked into the shared loadout. */
  equip() {
    const p = this.save.pick, l = loadout, r = shopItem(p.rope), s = shopItem(p.spray); l.ride = p.ride; l.boat = p.boat; l.levels = { ...levelsOf(this.save, p.boat) }; l.skin = shopItem(p.boatskin)?.id.slice(9) ?? ''; l.driver = p.driver; l.graphic = shopItem(p.graphic)?.index ?? 0;
    if (r) l.rope = { color: r.color!, color2: r.color2!, style: r.style }; if (s) l.spray = { color: s.color!, color2: s.color2!, style: s.style }; l.look = this.look();
  }
  look(): RiderLook { return decent(cleanLook(this.save.look ?? NEUTRAL)); }
  /** The look with one item put on; anything that cannot be worn with it comes off. */
  dressed(id: string, l = this.look()): RiderLook { const o = outfit(id); if (!o) return l; if (o.slot !== 'full') delete l.outfit.full; if (o.slot === 'top' || o.slot === 'bottom') delete l.outfit.suit; l.outfit[o.slot] = { id, c: [...o.colors] }; return decent(l); }
  wear(id: string) { const l = this.look(), o = outfit(id); if (!o) return; if (l.outfit[o.slot]?.id === id) { delete l.outfit[o.slot]; this.save.look = decent(l); } else this.save.look = this.dressed(id); this.equip(); this.persist(); }
  /** Lets a driver say one line, also one who is not hired yet. */
  meet(id: DriverId) { this.quiet(); audio.meet(id); }
  private said = 0;
  /** Takes the plain click away from a button that is heard in another way. */
  quiet() { this.said = performance.now(); }
  sound(s: UiSound) { this.said = performance.now(); audio.ui(s); }
  /** The plain click of a key press. A page that plays its own sound for it wins, so nothing sounds twice. */
  private hint(s: UiSound) { const t = window.event?.timeStamp ?? performance.now(); setTimeout(() => { if (this.said < t) audio.ui(s); }, 0); }
  get night() { return isNight(this.game.hour); }
}
/** The voices of the creator and their recordings. */
const VOICE: Record<string, string> = { v1: 'gruff', v2: 'bright', v3: 'chill', v4: 'bold', v5: 'squeaky', v6: 'posh' };
addEventListener('tm-voice', (e) => audio.hearVoice(VOICE[(e as CustomEvent<string>).detail])); // picked or only highlighted in the creator
const EVENT_NAMES: Record<string, string> = Object.fromEntries(RARE_EVENTS.map((e) => [e.id, e.name]));
const ZERO = { score: 0, combo: 0, mult: 0 };
/** Apple and other recent graphics chips get High. Old fallback renderers and small machines start lower. */
function detect(r: THREE.WebGPURenderer): QualityName { const gl = !(r.backend as any).isWebGPUBackend, cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory ?? 8; if (!gl && (navigator as any).brave) return 'high'; // Brave makes both numbers up to protect its users. Too heavy? Automatic steps down before the next run.
  if (cores <= 4 || mem <= 4) return 'low'; if (gl) return 'medium'; const chip = (r.backend as any).device?.adapterInfo; return chip?.vendor === 'nvidia' && /^(lovelace|blackwell)/.test(chip.architecture) ? 'extreme' : 'high'; } // RTX 40 and 50: an RTX 5060 Laptop holds Extreme at 2560 x 1600 on every map, see PERFORMANCE.md
void QUALITY;
