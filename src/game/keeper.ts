// Writes the save: soon after a change, never inside a picture of the ride, and only while this is the tab in use.
import { storeSave, TAB_KEY, type Save, type Store } from './save.ts';

export interface KeeperHost {
  /** Puts the last bits into the save and hands it over. */
  save(): Save;
  /** The browser does not keep it. Called once. */
  onRefused(): void;
  /** Another tab has taken over. From now on nothing is written here. */
  onTaken(): void;
  /** Both only to be replaced in tests. */
  later?: (f: () => void, ms: number) => unknown; idle?: (f: () => void) => void;
}
/** Runs when the browser has a free moment, at the latest after 300 ms. */
const whenFree = (f: () => void) => { const w = globalThis as unknown as { requestIdleCallback?: (f: () => void, o: { timeout: number }) => void }; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 300 }); else setTimeout(f, 0); };
export class Keeper {
  /** Changes are waiting to be written. */ dirty = false; /** Another tab writes now. */ taken = false; /** Closed on purpose: the save was replaced or deleted. */ shut = false;
  /** The browser refused the last write. */ refused = false; private told = false; private waiting = false; private readonly store: Store; private readonly host: KeeperHost; readonly id: string;
  constructor(store: Store, host: KeeperHost, id = Math.random().toString(36).slice(2) + Date.now().toString(36)) { this.store = store; this.host = host; this.id = id; }
  /** The newest tab is the one that writes. */
  claim() { try { this.store.setItem(TAB_KEY, this.id); } catch { /* the first write will tell */ } }
  private mine(): boolean { let at: string | null = null; try { at = this.store.getItem(TAB_KEY); } catch { return true; } return at === null || at === this.id; }
  /** Called when the browser reports a change by another tab, and before every write. */
  check(): boolean { if (!this.taken && !this.mine()) { this.taken = true; this.host.onTaken(); } return !this.taken; }
  /** Something changed: it is written within a second. */
  soon() { this.dirty = true; if (this.waiting) return; this.waiting = true; (this.host.later ?? setTimeout)(() => (this.host.idle ?? whenFree)(() => { this.waiting = false; if (this.dirty) this.now(); }), 400); }
  /** Writes at once. False: it is not kept. */
  now(): boolean {
    if (this.shut || !this.check()) return false; const s = this.host.save(); this.dirty = false; this.refused = !storeSave(this.store, s);
    if (this.refused) this.dirty = true; if ((this.refused || (this.store as { memory?: boolean }).memory) && !this.told) { this.told = true; this.host.onRefused(); } return !this.refused;
  }
  /** Puts another save in place, from a save code. False: the old one is still there. */
  replace(s: Save): boolean { if (!this.check() || (this.store as { memory?: boolean }).memory || !storeSave(this.store, s)) return false; this.shut = true; return true; }
}
