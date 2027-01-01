// Which calls of the screen draw a picture, when the screen is faster than the frame rate limit.

/**
 * Even pacing: on a 120 Hz screen every second call draws, on 240 Hz every fourth, on 60 Hz each one. Returns true when this call should draw.
 * It goes by time and not by counting calls: a fast screen leaves calls out while a picture is being worked on, and counting would wait for them again.
 */
export function createPacer(target = 60) {
  const gaps = new Float64Array(31), sorted = new Float64Array(31); let last = -1, n = 0, tick = 1000 / 60, from = -1e9;
  /** How fast the screen is: one of the shortest of the last 31 gaps. Calls are often late, hardly ever early. */
  const shortest = () => { const m = Math.min(n, 31); for (let i = 0; i < m; i++) { const v = gaps[i]; let j = i; for (; j > 0 && sorted[j - 1] > v; j--) sorted[j] = sorted[j - 1]; sorted[j] = v; } return sorted[Math.floor(m * 0.12)]; };
  return (t: number): boolean => {
    if (last >= 0) { const d = t - last; if (d > 2 && d < 40) { gaps[n++ % 31] = d; if (n < 31 || n % 15 === 0) tick = shortest(); } }
    last = t; const every = Math.max(1, Math.round(1000 / tick / target)); if (every === 1) { from = t; return true; }
    const want = 1000 / target, own = every * tick, period = Math.abs(own - want) < want * 0.13 ? want : own; // 144 Hz has no even 60: there it draws every second call
    const late = t - from - period; if (late < -tick / 2) return false;
    from = late > tick / 2 ? t - Math.min(late, period / 2) : t; return true; // a picture a whole call late is made up for by the next one; smaller errors are not carried along
  };
}
