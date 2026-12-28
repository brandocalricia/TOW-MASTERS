// Converts the downloaded music to the shipped files: -14 LUFS, true peak under -1 dB, AAC. Writes credits.json and tracks.json.
//   node tools/audio/music.ts   (sources in ~/.cache/towmasters-vet/music/raw)
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
const RAW = `${homedir()}/.cache/towmasters-vet/music/raw/`, OUT = 'public/music/';
const BY4 = 'CC BY 4.0', BY3 = 'CC BY 3.0', CC0 = 'CC0 1.0', OGA = 'https://opengameart.org/content/', KM = 'https://incompetech.com/music/royalty-free/index.html?isrc=', X3 = OGA + '7-pop-punk-chiptune-tracks';
const T: [string, string, string, string, string, string][] = [
  ['house/funky-house', 'funky-house.mp3', 'Of Far Different Nature', 'Funky House', CC0, OGA + 'funky-house'],
  ['house/electric-dream', 'electric-dream.mp3', 'Of Far Different Nature', 'Electric Dream', BY4, OGA + 'electric-dream'],
  ['house/vengeance', 'vengeance-electro.mp3', 'Of Far Different Nature', 'Vengeance', CC0, OGA + 'vengeance-electro'],
  ['house/bouncer', 'bouncer-0.mp3', 'Of Far Different Nature', 'Bouncer', CC0, OGA + 'bouncer-0'],
  ['house/slampe', 'slampe-synthwave-house.ogg', 'Fupi', 'Slampe', CC0, OGA + 'slampe-synthwave-house'],
  ['surf/surf-shimmy', 'km-Surf_Shimmy.mp3', 'Kevin MacLeod', 'Surf Shimmy', BY4, KM],
  ['surf/happy-bee-surf', 'km-Happy_Bee_-_Surf.mp3', 'Kevin MacLeod', 'Happy Bee - Surf', BY4, KM],
  ['surf/bummin-on-tremelo', 'km-Bummin_on_Tremelo.mp3', 'Kevin MacLeod', 'Bummin on Tremelo', BY4, KM],
  ['surf/surf-inspector', 'km-Surf_Inspector.mp3', 'Kevin MacLeod', 'Surf Inspector', BY4, KM],
  ['surf/sock-hop', 'km-Sock_Hop.mp3', 'Kevin MacLeod', 'Sock Hop', BY4, KM],
  ['punk/now-this-is-a-waterpark', '3x/3xBlast - Now This Is A Waterpark! (Looped).ogg', '3xBlast', 'Now This Is A Waterpark!', CC0, X3],
  ['punk/the-best-move', '3x/3xBlast - The Best Move Is To Keep Going (Looped).ogg', '3xBlast', 'The Best Move Is To Keep Going', CC0, X3],
  ['punk/lets-go-olive-boy', "3x/3xBlast - Let's Go, Olive Boy! (Looped).ogg", '3xBlast', "Let's Go, Olive Boy!", CC0, X3],
  ['punk/poggers-tonight', '3x/3xBlast - Babe, You Look Poggers Tonight! (Looped).ogg', '3xBlast', 'Babe, You Look Poggers Tonight!', CC0, X3],
  ['punk/the-wreck', 'wreck/Zander Noriega - The Wreck.mp3', 'Zander Noriega', 'The Wreck', BY3, OGA + 'the-wreck'],
  ['punk/flesh-and-blood', 'punk-hardcore.mp3', 'Pro Sensory', 'Flesh and Blood', CC0, OGA + 'punk-hardcore'],
];
const isrc: Record<string, string> = { 'Bummin on Tremelo': 'USUAN1700032', 'Surf Shimmy': 'USUAN1700018', 'Happy Bee - Surf': 'USUAN1300015', 'Surf Inspector': 'USUAN1100497', 'Sock Hop': 'USUAN1100495' };
const credits: Record<string, object> = {}; let sum = 0;
for (const [out, src, artist, title, licence, source] of T) {
  const file = `${OUT}${out}.m4a`; mkdirSync(file.replace(/\/[^/]+$/, ''), { recursive: true });
  if (!existsSync(file)) {
    const log = spawnSync('ffmpeg', ['-hide_banner', '-i', RAW + src, '-map', '0:a', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const I = Number([...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)![1]);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', RAW + src, '-map', '0:a', '-map_metadata', '-1', '-af', `volume=${(-14 - I).toFixed(2)}dB,aresample=176400,alimiter=limit=${out.includes("tremelo") ? 0.6 : 0.84}:attack=${out.includes("tremelo") ? 0.5 : 4}:release=60:level=0,aresample=44100`, '-c:a', 'aac_at', '-b:a', '112k', '-movflags', '+faststart', file]);
  }
  sum += statSync(file).size;
  credits[`${out}.m4a`] = { artist, title, licence, source: source === KM ? `https://incompetech.com/music/royalty-free/index.html?isrc=${isrc[title]}` : source };
}
writeFileSync(OUT + 'credits.json', JSON.stringify(credits, null, 1) + '\n');
console.log(T.length, 'tracks', (sum / 1e6).toFixed(1), 'MB');
