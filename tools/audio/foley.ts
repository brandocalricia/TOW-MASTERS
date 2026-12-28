// New foley from the earshot catalogue (MIT; its realistic designs are learned from public-domain recordings).
//   node tools/audio/foley.ts   -> .scratch/foley/<name>.wav     (needs ~/.cache/towmasters-vet/earshot)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
/** design id -> names to make. Several names = several takes of the same thing. */
export const FOLEY: Record<string, string[]> = {
  'water/plop': ['plop1', 'plop2', 'plop3'], 'splash/plunge': ['plunge1', 'plunge2'], 'hit/slap': ['slapA', 'slapB', 'slapC'], 'hit/drop': ['drop1', 'drop2', 'drop3'], 'heavy_drop/floor': ['heavy1', 'heavy2'], 'sofa/sit': ['sofa1', 'sofa2'], 'drop/sack': ['sack1', 'sack2'],
  'leather/grab': ['grab1', 'grab2', 'grab3'], 'cloth/rustle': ['cloth1', 'cloth2'], 'boom/heavy': ['boomA'], 'bass_drum/orchestral': ['bigdrum1', 'bigdrum2'], 'timpani/hit': ['timp'], 'gong/hit': ['gong'],
  'swell/cymbal': ['riseCymbal'], 'swell/air': ['riseAir'], 'cymbal/reverse': ['revCymbal'], 'suck/in': ['suck'], 'whoosh/stick': ['wh1', 'wh2', 'wh3', 'wh4'], 'whoosh/airy': ['whAir1', 'whAir2'], 'whoosh/low': ['whLow1', 'whLow2'], 'whoosh/spin': ['whSpin'], 'pass/flyby': ['flyby1', 'flyby2'],
  'gate/metal': ['gate'], 'metal/drop': ['metalDrop'], 'brake_drum/hit': ['drum1', 'drum2'], 'can/drop': ['can'], 'plate/ceramic': ['ceramic'], 'ice/crack': ['iceA', 'iceB', 'iceC'], 'twigs/snap': ['twigs'], 'tree/fall': ['treefall'], 'break/crate': ['crate'], 'land/wood': ['landWood1', 'landWood2'], 'knock/hollow': ['hollow1', 'hollow2', 'hollow3'], 'gavel/strike': ['gavel'],
  'toy/squeak': ['squeak1', 'squeak2', 'squeak3'], 'explosion/near': ['explode1'], 'explosion/far': ['explodeFar'], 'crowd/cheer': ['cheer1', 'cheer2', 'cheer3'], 'applause/audience': ['applause1', 'applause2'], 'gasp/breath': ['gasp'], 'laugh/crowd': ['crowdLaugh'],
  'owl/hoot': ['owl'], 'duck/quack': ['quack1', 'quack2'], 'wolf/howl': ['wolf'], 'crow/caw': ['crow'], 'lion/roar': ['lion'], 'bear/growl': ['bear'],
  'flick/paper': ['paperFlick'], 'page/turn': ['page'], 'paper/ball': ['paperBall'], 'paper/rip': ['paperRip'], 'stamp/press': ['stampA', 'stampB'], 'switch/small': ['switchSmall'], 'switch/wall': ['switchWall'], 'dial/click': ['dial'], 'tick/key': ['tickKey'], 'tick/wood': ['tickWood'], 'pen/cap': ['penCap'], 'marker/whiteboard': ['marker'], 'spray_can/spray': ['sprayA'], 'zipper/jacket': ['zip'], 'velcro/rip': ['velcro'], 'clip/snap': ['clip'],
  'door/knock': ['knock'], 'buzzer/deny': ['buzz'], 'cash_register/open': ['register'], 'coins/floor': ['coinsFloor'], 'coin/cup': ['coinCup'], 'coin/bright': ['coinBright'], 'coin/flip': ['coinFlip'], 'sticks/count': ['sticks'], 'clap/hands': ['clap'], 'whistle/referee': ['ref'], 'win/fanfare': ['fanfare'], 'party_popper/pop': ['popper'],
  'tape/roll': ['tapeRoll'], 'stop/tape': ['tapeStop'], 'switch/push': ['deckButton'], 'camera/shutter': ['shutter'], 'record/scratch': ['scratch1'], 'rocket/launch': ['rocket'], 'balloon/burst': ['balloon'], 'pop/mouth': ['mouthPop'], 'cork/bottle': ['cork'], 'fire/whoosh': ['fireWhoosh'], 'water/sizzle': ['sizzle'], 'chain/rattle': ['chain'], 'swing/creak': ['swingCreak1', 'swingCreak2'], 'ice_skate/glide': ['skateGlide'], 'hose/spray': ['bedHose'], 'wind/gale': ['bedGale'], 'wind/open': ['bedWind'], 'break/rock': ['breakRock'], 'motorboat/run': ['motorboat'], 'scream/person': ['screamP'], 'door/creak': ['doorCreak'], 'bow/shot': ['bow'],
  'fire/camp': ['bedFire'], 'cafe/busy': ['bedBar'], 'stream/river': ['bedFall'], 'cloth/flag': ['flag'],
};
const E = `${homedir()}/.cache/towmasters-vet/earshot/venv/bin/earshot`, OUT = '.scratch/foley';
export const NOTES: [string, string, string][] = [['marimba', 'note/marimba', 'C5'], ['harpC', 'note/harp', 'C5'], ['pizzC', 'note/pizzicato', 'C5'], ['bellG', 'note/church_bell', 'G4']];
if (import.meta.main) {
  mkdirSync(OUT, { recursive: true }); const sounds: object[] = [];
  for (const [id, names] of Object.entries(FOLEY)) names.forEach((name, i) => { if (!existsSync(`${OUT}/${name}.wav`)) sounds.push({ name, sound: id, want: id.replace('/', ' '), seed: i + 1 }); });
  for (const [name, sound, pitch] of NOTES) if (!existsSync(`${OUT}/${name}.wav`)) sounds.push({ name, sound, want: 'one note', pitch });
  const part = Number(process.argv[2] ?? 40);
  for (let i = 0; i < sounds.length; i += part) { writeFileSync('.scratch/foley.json', JSON.stringify({ format: 'wav', sounds: sounds.slice(i, i + part) })); const t = OUT + '.tmp'; console.log(execFileSync(E, ['make', '--spec', '.scratch/foley.json', '-o', t], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter((l) => /wav:/.test(l) && !/, clean\)/.test(l)).join('\n')); for (const s of sounds.slice(i, i + part) as { name: string }[]) if (existsSync(`${t}/${s.name}.wav`)) renameSync(`${t}/${s.name}.wav`, `${OUT}/${s.name}.wav`); }
}
