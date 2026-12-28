// Fetches the compact rider files made by tools/rider/build.ts and keeps them for the session.
export interface Pack { [k: string]: any }
const T: Record<string, any> = { Float32Array, Uint32Array, Uint16Array, Int16Array, Uint8Array, Int8Array };
let root = ''; /** a worker's own address is not the page's, so the page tells it where the files are */ export const setRoot = (r: string) => { root = r; }; export const base = () => root || ((import.meta as any).env?.BASE_URL ?? '/');
const packs = new Map<string, Promise<Pack>>(), images = new Map<string, Promise<ImageData>>(), bitmaps = new Map<string, Promise<ImageBitmap>>();

export function loadPack(name: string): Promise<Pack> {
  let p = packs.get(name);
  if (!p) {
    p = (async () => {
      const r = await fetch(`${base()}models/rider/${name}.bin`); if (!r.ok) throw new Error(`rider file ${name} missing (${r.status})`);
      let buf = await r.arrayBuffer(); const h = new Uint8Array(buf, 0, 2);
      if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // some hosts already unpack it
      const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o: Pack = { ...head };
      for (const [k, [t, off, len]] of Object.entries(head.dir as Record<string, [string, number, number]>)) o[k] = new T[t](buf, 4 + n + off, len);
      return o;
    })();
    packs.set(name, p); p.catch(() => packs.delete(name));
  }
  return p;
}
export function loadBitmap(name: string): Promise<ImageBitmap> {
  let p = bitmaps.get(name);
  if (!p) { p = (async () => { const r = await fetch(`${base()}textures/rider/${name}.webp`); if (!r.ok) throw new Error(`rider texture ${name} missing (${r.status})`); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); })(); bitmaps.set(name, p); p.catch(() => bitmaps.delete(name)); }
  return p;
}
export function loadPixels(name: string): Promise<ImageData> {
  let p = images.get(name);
  if (!p) { p = loadBitmap(name).then((b) => { const c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height); }); images.set(name, p); p.catch(() => images.delete(name)); }
  return p;
}
