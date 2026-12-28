// Hands out the map posters. They are drawn in a worker, so no key press waits for one.
import type { MapId } from '../data/maps.ts';
import { h } from './dom.ts';
import { drawPoster, POSTERS } from './poster.ts';

const done = new Map<string, Promise<string>>(), ready = new Map<string, string>(), waiting = new Map<string, (b: Blob | null) => void>(); let worker: Worker | null | undefined;
function here(id: MapId, w: number, hi: number): string { const c = document.createElement('canvas'); c.width = w; c.height = hi; drawPoster(c, id, w, hi); return c.toDataURL('image/jpeg', 0.9); }
function make(id: MapId, w: number, hi: number): Promise<string> {
  const key = id + w, had = done.get(key); if (had) return had;
  if (worker === undefined) try { worker = new Worker(new URL('./poster.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { waiting.get(e.data.key)?.(e.data.blob); waiting.delete(e.data.key); }; worker.onerror = () => { worker = null; for (const f of waiting.values()) f(null); waiting.clear(); }; } catch { worker = null; }
  const p = (worker ? new Promise<Blob | null>((ok) => { waiting.set(key, ok); worker!.postMessage({ key, id, w, h: hi }); }) : Promise.resolve(null)).then((b) => { const u = b ? URL.createObjectURL(b) : here(id, w, hi); ready.set(key, u); return u; }); done.set(key, p); return p;
}
/** The poster as a picture. Until it is drawn, its sky stands there. */
export function poster(id: MapId, w = 560, hi = 350, style = ''): HTMLElement {
  const key = id + w, u = ready.get(key), sky = POSTERS[id].sky, e = h('img', { alt: '', width: w, height: hi, style, ...(u ? { src: u } : {}) }) as HTMLImageElement;
  if (!u) { e.style.background = `linear-gradient(${sky[0]}, ${sky[1]})`; void make(id, w, hi).then((x) => { e.src = x; }); } return e;
}
/** Draws all of them in the background. */
export const warmPosters = (ids: MapId[]) => { for (const id of ids) { void make(id, 560, 350); void make(id, 900, 560); } };
