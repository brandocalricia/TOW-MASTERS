// The shouts every rider voice records, in take order. Writes .scratch/takes/rider-<voice>.json for split.ts.
import { writeFileSync } from 'node:fs';
export const RIDER_VOICES = ['chill', 'gruff', 'bright', 'bold', 'squeaky', 'posh'] as const;
export const SHOUTS: [string, string][] = [['pop', 'Hup!'], ['pop', 'Hah!'], ['pop', 'Hyah!'], ['pop', 'Huh!'], ['cheer', 'Woo!'], ['cheer', 'Yeah!'], ['cheer', "Let's go!"], ['cheer', 'Woo hoo!'], ['cheer', 'Yes! Yes!'], ['cheer', 'Ha ha ha!'], ['big', 'Yeeeaaah!'], ['big', 'Wooooo!'],
  ['panic', 'Whoa, whoa, whoa!'], ['panic', 'No, no, no, no!'], ['panic', 'Oh no!'], ['scream', 'Waaaah!'], ['scream', 'Aaaah!'], ['hit', 'Oof!'], ['hit', 'Ow!'], ['hit', 'Ugh!'], ['up', "I'm good! I'm good!"], ['up', 'Again!'], ['up', 'Okay. Okay.']];
const n: Record<string, number> = {};
export const SHOUT_IDS = SHOUTS.map(([k, text]) => ({ k: `${k}-${(n[k] = (n[k] ?? 0) + 1)}`, text }));
if (import.meta.main) for (const v of RIDER_VOICES) writeFileSync(`.scratch/takes/rider-${v}.json`, JSON.stringify(SHOUT_IDS.map((x) => ({ id: `rider_${v}-${x.k}`, text: x.text })), null, 1));
/** The model added or merged a shout here and there; whisper showed what each cut really is. old cut -> what it is used for (null = not used). */
const shift = { 'cheer-2': 'cheer', 'big-1': 'cheer', 'big-2': 'big', 'panic-1': 'big', 'panic-2': 'panic', 'panic-3': 'panic' };
export const RIDER_FIX: Record<string, Record<string, string | null>> = {
  chill: {}, gruff: { ...shift, 'scream-1': 'panic', 'scream-2': 'scream', 'hit-1': 'scream', 'up-1': 'up' },
  bright: { ...shift, 'pop-2': null, 'cheer-1': 'pop', 'scream-1': 'scream' },
  bold: { ...shift, 'pop-1': null, 'pop-4': null, 'scream-1': 'panic', 'scream-2': 'scream', 'hit-1': 'scream' },
  squeaky: { 'pop-1': 'big', 'cheer-1': 'pop', 'cheer-2': 'cheer', 'big-1': 'cheer', 'big-2': 'big', 'panic-1': null }, // pop-1 was a spare; it now holds the "Wooooo!" that was stuck to panic-1
  posh: { ...shift, 'pop-1': null, 'scream-1': 'panic', 'scream-2': 'scream', 'hit-1': 'scream' },
};
/** Final list for a voice: file it was cut to, and the id the game uses. */
export function riderClips(v: string): { file: string; id: string; text: string }[] {
  const c: Record<string, number> = {};
  return SHOUT_IDS.flatMap(({ k, text }) => { const f = RIDER_FIX[v][k], kind = f === undefined ? k.split('-')[0] : f; if (!kind) return []; c[kind] = (c[kind] ?? 0) + 1; return [{ file: `rider_${v}-${k}`, id: `rider_${v}-${kind}-${c[kind]}`, text: kind === k.split('-')[0] && f === undefined ? text : `(${kind})` }]; });
}
