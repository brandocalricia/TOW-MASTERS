// Splits all driver lines into recording takes of similar mood and writes the text to send to the voice model.
//   node tools/audio/takes.ts   ->  .scratch/takes/<driver>-<n>.txt (prompt) and .json (ids and words, in order)
import { mkdirSync, writeFileSync } from 'node:fs';
import { DRIVERS, LINES, type LineTag } from '../../src/data/lines.ts';
import type { DriverId } from '../../src/audio/audio.ts';
const groups: { mood: Record<DriverId, string>; tags: LineTag[] }[] = [
  { mood: { earl: '[deadpan]', randy: '[excited] [shouting]', nigel: '[theatrically]' }, tags: ['start', 'respawn', 'power', 'shield', 'smash', 'goal', 'hazard', 'hazardL', 'hazardR', 'record'] },
  { mood: { earl: '[dry, mildly impressed]', randy: '[thrilled] [shouting]', nigel: '[grandly impressed]' }, tags: ['bigair', 'perfect', 'combo', 'signature'] },
  { mood: { earl: '[deadpan]', randy: '[amazed] [shouting]', nigel: '[drily]' }, tags: ['nearmiss', 'saved', 'rail', 'sketchy', 'secret', 'show'] },
  { mood: { earl: '[unimpressed, deadpan]', randy: '[laughing, excited]', nigel: '[mock sorrow]' }, tags: ['fall:solid', 'fall:landing', 'fall:wobble', 'fall:signature', 'fall:rail'] },
  { mood: { earl: '[grumbling]', randy: '[excited]', nigel: '[wryly]' }, tags: ['idle', 'map:pine', 'map:coral', 'map:redrock', 'map:neon', 'map:glacier', 'map:sunken', 'map:storm', 'rain', 'snow', 'fog', 'wind', 'squall', 'night', 'golden', 'monster', 'monsterfight', 'rareevent'] },
];
mkdirSync('.scratch/takes', { recursive: true });
let total = 0;
for (const d of Object.keys(DRIVERS) as DriverId[]) groups.forEach((g, i) => {
  const items = g.tags.flatMap((t) => LINES.filter((l) => l.driver === d && l.tag === t)).flatMap((l) => (l.clean ? [{ id: l.id, text: l.text }, { id: l.id + 'c', text: l.clean }] : [{ id: l.id, text: l.text }]));
  const prompt = g.mood[d] + ' ' + items.map((x) => x.text).join(' [long pause]\n\n');
  total += prompt.length;
  writeFileSync(`.scratch/takes/${d}-${i + 1}.txt`, prompt); writeFileSync(`.scratch/takes/${d}-${i + 1}.json`, JSON.stringify(items, null, 1));
  console.log(d, i + 1, items.length, 'lines', prompt.length, 'characters');
});
console.log('total', total);
