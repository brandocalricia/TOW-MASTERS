// The rider's textures: asks the painter (paint.ts, in a worker) for the pictures and hands them to the GPU.
import * as THREE from 'three/webgpu';
import type { RiderLook, SlotId } from '../../data/look.ts';
import type { Base } from './body.ts';
import type { Shell } from './garments.ts';
import { base } from './load.ts';
import { A, paint, stampAll, type Buffers, type Stamp } from './paint.ts';
export * from './paint.ts';

export interface Atlas { col: THREE.DataTexture; nrm: THREE.DataTexture; orm: THREE.DataTexture; /** newest request; older ones waiting in line are skipped */ want?: number; dispose(): void }
type Pictures = Pick<Buffers, 'col' | 'nrm' | 'orm'>;
let worker: Worker | null | undefined, next = 0; const waiting = new Map<number, (r: Pictures & { error?: string }) => void>();
function ask(look: RiderLook, slots: SlotId[]): Promise<Pictures> | null {
  if (worker === undefined) try { worker = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.(e.data); }; worker.onerror = () => { worker = null; for (const f of waiting.values()) f({ error: 'worker' } as any); waiting.clear(); }; } catch { worker = null; }
  if (!worker) return null; const id = next++; return new Promise((ok, no) => { waiting.set(id, (r) => (r.error ? no(new Error(r.error)) : ok(r))); worker!.postMessage({ id, look, slots, root: new URL(base(), document.baseURI).href }); });
}
/** Starts the painter early: it reads its files while the menu is still open. */
export const warmUp = () => { void ask(JSON.parse('null'), [])?.catch(() => {}); };
let queue: Promise<unknown> = Promise.resolve();
/** Paints in the worker; on this thread only if workers are not available. */
export function bakeAtlas(b: Base, l: RiderLook, slots: SlotId[], shells: Shell[], stamps: Stamp[], reuse?: Atlas | null): Promise<Atlas> { const mine = next++; if (reuse) reuse.want = mine; l = JSON.parse(JSON.stringify(l)); const p = queue.then(() => (reuse && reuse.want !== mine ? reuse : bake(b, l, slots, shells, stamps, reuse))); queue = p.catch(() => {}); return p; }
async function bake(b: Base, l: RiderLook, slots: SlotId[], shells: Shell[], stamps: Stamp[], reuse?: Atlas | null): Promise<Atlas> {
  let o: Pictures | null = null, fresh = true; try { o = await ask(JSON.parse(JSON.stringify(l)), slots); } catch { o = null; } if (!o) { fresh = false; o = await paint(b, l, shells); }
  if (stamps.length) { const full = o as Buffers; full.hgt ??= new Float32Array(A * A); await stampAll(full, stamps); }
  const mk = (d: Uint8ClampedArray, srgb: boolean, old?: THREE.DataTexture) => { if (old) { (old.image.data as Uint8Array).set(d); old.needsUpdate = true; return old; } const t = new THREE.DataTexture(new Uint8Array(d.buffer.byteLength === d.byteLength && fresh ? d.buffer : d.slice().buffer) as any, A, A, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const a = { col: mk(o.col, true, reuse?.col), nrm: mk(o.nrm, false, reuse?.nrm), orm: mk(o.orm, false, reuse?.orm) }; if (reuse) return reuse; return { ...a, dispose() { a.col.dispose(); a.nrm.dispose(); a.orm.dispose(); } };
}
