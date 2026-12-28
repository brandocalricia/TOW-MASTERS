// The shouts every rider voice records, in take order. Writes .scratch/takes/rider-<voice>.json for split.ts.
import { writeFileSync } from 'node:fs';
export const RIDER_VOICES = ['chill', 'gruff', 'bright', 'bold'] as const;
export const SHOUTS: [string, string][] = [['pop', 'Hup!'], ['pop', 'Hah!'], ['pop', 'Hyah!'], ['pop', 'Huh!'], ['cheer', 'Woo!'], ['cheer', 'Yeah!'], ['cheer', "Let's go!"], ['cheer', 'Woo hoo!'], ['cheer', 'Yes! Yes!'], ['cheer', 'Ha ha ha!'], ['big', 'Yeeeaaah!'], ['big', 'Wooooo!'],
  ['panic', 'Whoa, whoa, whoa!'], ['panic', 'No, no, no, no!'], ['panic', 'Oh no!'], ['scream', 'Waaaah!'], ['scream', 'Aaaah!'], ['hit', 'Oof!'], ['hit', 'Ow!'], ['hit', 'Ugh!'], ['up', "I'm good! I'm good!"], ['up', 'Again!'], ['up', 'Okay. Okay.']];
const n: Record<string, number> = {};
export const SHOUT_IDS = SHOUTS.map(([k, text]) => ({ k: `${k}-${(n[k] = (n[k] ?? 0) + 1)}`, text }));
if (import.meta.main) for (const v of RIDER_VOICES) writeFileSync(`.scratch/takes/rider-${v}.json`, JSON.stringify(SHOUT_IDS.map((x) => ({ id: `rider_${v}-${x.k}`, text: x.text })), null, 1));
