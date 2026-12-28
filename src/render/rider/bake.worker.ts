// Paints rider textures off the main thread, so a new outfit never makes the game stutter.
import type { RiderLook, SlotId } from '../../data/look.ts';
import { visibleOutfit } from '../../data/outfits.ts';
import { loadBase } from './body.ts';
import { shellsFor } from './garments.ts';
import { setRoot } from './load.ts';
import { paint, restMaps } from './paint.ts';
let queue: Promise<unknown> = Promise.resolve();
self.onmessage = (e: MessageEvent<{ id: number; look: RiderLook; slots: SlotId[]; root: string }>) => { const { id, look, slots, root } = e.data; setRoot(root); if (!look) { void loadBase().then(restMaps).then(() => (self as any).postMessage({ id, error: 'warm' })); return; } queue = queue.then(async () => { try { const worn = visibleOutfit(look), o = await paint(await loadBase(), look, slots.flatMap((k) => (worn[k] ? shellsFor(worn[k]!) : []))), out = { col: o.col.slice(), nrm: o.nrm.slice(), orm: o.orm.slice() }; (self as any).postMessage({ id, ...out }, [out.col.buffer, out.nrm.buffer, out.orm.buffer]); } catch (err) { (self as any).postMessage({ id, error: String(err) }); } }); };
