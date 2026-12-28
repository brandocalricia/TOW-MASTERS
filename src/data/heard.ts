// What stands on the shore and can be heard. The picture writes it, the sound reads it (src/game/soundlinks.ts).
/** What stands on the shore and can be heard. The dressing writes here while it builds, newest over oldest. */
export class ShoreSounds {
  static readonly SIZE = 384;
  readonly kind: (string | null)[] = new Array(ShoreSounds.SIZE).fill(null); readonly x = new Float32Array(ShoreSounds.SIZE); readonly z = new Float32Array(ShoreSounds.SIZE); private at = 0;
  add(kind: string, x: number, z: number) { const i = this.at; this.at = (i + 1) % ShoreSounds.SIZE; this.kind[i] = kind; this.x[i] = x; this.z[i] = z; }
  clear() { this.kind.fill(null); this.at = 0; }
}
/** Models that make a sound, by the name the dressing uses. */
export const HEARD: Record<string, string> = { fire: 'campfire', bar: 'bar', market: 'market', stall: 'market', stand: 'crowd', sit: 'crowd', rowboat: 'moored', jetty: 'moored', sail: 'moored', boathouse: 'moored', flag: 'flags', bunting: 'flags' };
