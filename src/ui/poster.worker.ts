import { drawPoster } from './poster.ts';
onmessage = async (e) => { const { key, id, w, h } = e.data; try { const c = new OffscreenCanvas(w, h); drawPoster(c, id, w, h); (postMessage as (m: unknown) => void)({ key, blob: await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 }) }); } catch { (postMessage as (m: unknown) => void)({ key, blob: null }); } };
