// Sound front door. Owner: audio helper. Everyone else only calls these.
import type { View } from '../render/types.ts';
import type { SimEvent } from '../sim/rider.ts';
export type Bus = 'master' | 'music' | 'effects' | 'ambience' | 'driver' | 'rider' | 'menu';
export type UiSound = 'move' | 'ok' | 'back' | 'buy' | 'deny' | 'unlock' | 'tick' | 'stamp';
export type DriverId = 'earl' | 'roxy' | 'nigel';
export interface Track { id: string; genre: string; file: string; artist: string; title: string; licence: string; source: string; on?: boolean }
export interface RunSound { map: string; boat: string; ride: string; driver: DriverId; riderVoice: string; best: number }
export const audio = {
  /** Call from the first key press or click. */
  async unlock(): Promise<void> {},
  startRun(_r: RunSound): void {}, stopRun(): void {},
  update(_v: View, _score: { score: number; combo: number; mult: number }): void {},
  event(_e: SimEvent, _v: View): void {},
  /** Things the simulation does not know: 'record', 'goal', 'monster', 'rareevent', 'mapname', 'night'... */
  say(_tag: string): void {},
  ui(_s: UiSound): void {},
  setVolume(_b: Bus, _v: number): void {}, setPaused(_p: boolean): void {},
  setDriver(_o: { on: boolean; clean: boolean; frequency: number; subtitles: boolean }): void {},
  onSubtitle: (_text: string, _who: string, _seconds: number): void => {},
  music: {
    tracks: [] as Track[], current: null as Track | null,
    async load(): Promise<Track[]> { return []; }, setEnabled(_ids: string[]): void {}, next(): void {}, preview(_id: string | null): void {}, setShuffle(_v: boolean): void {}, play(): void {}, stop(): void {},
    onTrack: (_t: Track): void => {},
  },
};
