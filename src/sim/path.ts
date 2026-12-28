import { mulberry32, smoothstep } from '../core/rng.ts';

/** The boat's line: x = centre(d). A sum of slow curves, so it is exact, cheap and endless. */
export class Path {
  private a: number[] = []; private k: number[] = []; private p: number[] = [];
  constructor(seed: number, amp: number, len: number) {
    const r = mulberry32(seed ^ 0x9a77);
    for (let i = 0; i < 4; i++) {
      const l = len * [1, 0.57, 0.36, 0.23][i] * (0.9 + r() * 0.2);
      this.a.push(amp * [0.6, 0.26, 0.11, 0.04][i]); this.k.push((Math.PI * 2) / l); this.p.push(r() * 6.283);
    }
  }
  centre(d: number): number {
    let x = 0;
    for (let i = 0; i < 4; i++) x += this.a[i] * (Math.sin(this.k[i] * d + this.p[i]) - Math.sin(this.p[i]));
    return x * smoothstep(-20, 160, d);
  }
  slope(d: number): number { return (this.centre(d + 0.5) - this.centre(d - 0.5)); }
}
