// Which calls of the screen draw a picture, when the screen is faster than the frame rate limit.

/** What the running limiter found out. uneven: how far a picture may be off, in ms, when the limit does not divide the screen's rate (60 on 144 Hz). */
export const SCREEN = { uneven: 0 };

/**
 * Keeps any limit exactly, on average: 60 on a 240 Hz screen is every fourth call, 100 on it is every second or third. Returns true when this call should draw.
 * It goes by time and not by counting calls: a fast screen leaves calls out while a picture is being worked on, and counting would wait for them again.
 */
export function createPacer(target = 60) {
  const gaps = new Float64Array(31), sorted = new Float64Array(31), period = 1000 / target; let last = -1, n = 0, tick = 1000 / 60, due = -1e9;
  /** How fast the screen is: one of the shortest of the last 31 gaps. Calls are often late, hardly ever early. */
  const shortest = () => { const m = Math.min(n, 31); for (let i = 0; i < m; i++) { const v = gaps[i]; let j = i; for (; j > 0 && sorted[j - 1] > v; j--) sorted[j] = sorted[j - 1]; sorted[j] = v; } return sorted[Math.floor(m * 0.12)]; };
  return (t: number): boolean => {
    if (last >= 0) { const d = t - last; if (d > 1.5 && d < 40) { gaps[n++ % 31] = d; if (n < 31 || n % 15 === 0) { tick = shortest(); const k = period / tick; SCREEN.uneven = k < 1.03 || Math.abs(k - Math.round(k)) < 0.12 ? 0 : tick / 2; } } }
    last = t; const late = t - due; if (late < -tick / 2) return false;
    due = (late > period / 2 ? t - period / 2 : due + late * 0.02) + period; return true; // small errors even out by themselves; after a long wait only half a picture is made up for, so there is no burst
  };
}
