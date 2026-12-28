// The "## Music" part of CREDITS.md, always written from public/music/credits.json, so it names exactly the songs that ship.
import { readFileSync } from 'node:fs';
type Facts = { title: string; artist: string; year: number; licence: string; source: string };
const LINK: Record<string, string> = { 'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/' };
export const MUSIC = '## Music';
/** The lines under the heading. */
export const musicRows = (): string[] => {
  const songs = Object.values(JSON.parse(readFileSync('public/music/credits.json', 'utf8')) as Record<string, Facts>);
  return ['', 'Every song is a recording by the named artist, under the licence shown. Changes made: silence cut at the start and end, some endings faded, loudness matched, saved as AAC.', '', '| Song | Artist | Year | Licence | Source |', '| --- | --- | --- | --- | --- |',
    ...songs.map((s) => `| ${[s.title, s.artist, s.year, `[${s.licence}](${LINK[s.licence]})`, s.source].map((x) => String(x).replaceAll('|', '/')).join(' | ')} |`), ''];
};
