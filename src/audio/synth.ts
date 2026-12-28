// Engine settings and the notes of the piano.

/** One recorded engine per boat. lo/hi: playback rate at cruise and flat out; cut: how bright it is there. */
export interface EngineSpec { loop: string; lo: number; hi: number; gain: number; cut: [number, number]; twin?: number; wash: number }
export const ENGINES: Record<string, EngineSpec> = {
  skiff: { loop: 'engSkiff', lo: 0.95, hi: 1.65, gain: 0.95, cut: [2600, 6500], wash: 0.6 }, bowrider: { loop: 'engBow', lo: 0.9, hi: 1.6, gain: 0.9, cut: [1500, 4200], wash: 0.8 }, eighties: { loop: 'engV8', lo: 1.05, hi: 1.95, gain: 0.95, cut: [1500, 5200], wash: 0.8 },
  wakeboat: { loop: 'engWake', lo: 0.85, hi: 1.45, gain: 1, cut: [900, 2600], wash: 1.3 }, offshore: { loop: 'engOff', lo: 0.85, hi: 1.6, gain: 0.95, cut: [2400, 8000], twin: 1.017, wash: 1 }, hydroplane: { loop: 'engJet', lo: 0.8, hi: 1.45, gain: 0.8, cut: [2500, 8000], wash: 0.7 }, duckboat: { loop: 'engDuck', lo: 1.2, hi: 2, gain: 0.85, cut: [1800, 4200], wash: 0.9 },
};
/** The piano ride: the MIDI notes there is a recording of. The player bends between them. */
export const PIANO_ROOTS = [36, 43, 48, 53, 57, 60, 64, 67, 71, 74, 77, 81, 84, 91];
