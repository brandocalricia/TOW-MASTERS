// Gerstner waves. The same component list is uploaded to the GPU, so what is drawn is what is ridden.
import { mulberry32 } from '../core/rng.ts';

export const MAX_WAVES = 10;
export interface Wave { dx: number; dd: number; k: number; w: number; a: number; q: number; ph: number; chop: number }
export interface SeaDef { swell: number; swellLen: number; chop: number; dir: number; steep: number }

export function makeWaves(sea: SeaDef, seed: number): Wave[] {
  const r = mulberry32(seed ^ 0x51ab);
  const out: Wave[] = [];
  const add = (len: number, amp: number, dir: number, chop: number) => {
    const k = (Math.PI * 2) / len;
    out.push({ dx: Math.sin(dir), dd: Math.cos(dir), k, w: Math.sqrt(9.81 * k), a: amp, q: 0, ph: r() * 6.283, chop });
  };
  for (let i = 0; i < 4; i++) add(sea.swellLen * [1, 0.68, 0.45, 0.31][i], sea.swell * [0.55, 0.3, 0.17, 0.09][i], sea.dir + (r() - 0.5) * 0.9, 0);
  for (let i = 0; i < 6; i++) add([7.3, 5.1, 3.7, 2.7, 2.05, 1.6][i], sea.chop * [0.34, 0.26, 0.19, 0.14, 0.1, 0.07][i], sea.dir + (r() - 0.5) * 2.4, 1);
  // Total steepness stays under 1, so crests can never loop or spike, even in a storm.
  let sum = 0;
  for (const w of out) sum += w.k * w.a;
  const q = Math.min(sea.steep, 0.82 / Math.max(sum, 0.82));
  for (const w of out) w.q = q;
  return out;
}

export interface WaveSample { y: number; sx: number; sd: number; /** sideways slope of the long swell alone */ side: number }
const tmp: WaveSample = { y: 0, sx: 0, sd: 0, side: 0 };

/** Height and slope above a fixed point. Gerstner moves water sideways, so solve for the source point first. */
export function sampleWaves(ws: readonly Wave[], x: number, d: number, t: number, swellAmt: number, chopAmt: number, out: WaveSample = tmp): WaveSample {
  let px = x, pd = d;
  for (let it = 0; it < 6; it++) { // steep storm seas need all six to stay within a centimetre of the drawn surface
    let ox = 0, od = 0;
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i], s = w.chop ? chopAmt : swellAmt;
      const c = Math.cos(w.k * (w.dx * px + w.dd * pd) - w.w * t + w.ph) * w.q * w.a * s;
      ox += w.dx * c; od += w.dd * c;
    }
    px = x - ox; pd = d - od;
  }
  let y = 0, sx = 0, sd = 0, side = 0;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i], s = w.chop ? chopAmt : swellAmt;
    const p = w.k * (w.dx * px + w.dd * pd) - w.w * t + w.ph;
    y += w.a * s * Math.sin(p);
    const g = w.a * s * w.k * Math.cos(p);
    sx += w.dx * g; sd += w.dd * g; if (!w.chop) side += w.dx * g;
  }
  out.y = y; out.sx = sx; out.sd = sd; out.side = side;
  return out;
}
