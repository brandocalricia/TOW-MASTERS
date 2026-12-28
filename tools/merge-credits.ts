// Joins CREDITS.md from several branches without losing a line: node tools/merge-credits.ts branch branch ...
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { MUSIC, musicRows } from './audio/music-rows.ts';
type Sec = { title: string; lines: string[] };
const parse = (t: string): Sec[] => { const out: Sec[] = [{ title: '', lines: [] }]; for (const l of t.split('\n')) { if (/^## /.test(l)) out.push({ title: l, lines: [] }); else out.at(-1)!.lines.push(l.trimEnd()); } return out; };
const all = parse(readFileSync('CREDITS.md', 'utf8'));
for (const b of process.argv.slice(2)) for (const s of parse(execFileSync('git', ['show', `${b}:CREDITS.md`]).toString())) {
  const have = all.find((x) => x.title === s.title);
  if (!have) { all.push(s); continue; }
  const seen = new Set(have.lines); const extra = s.lines.filter((l) => l && !seen.has(l)); if (!extra.length) continue;
  let at = have.lines.length; while (at && !have.lines[at - 1]) at--; have.lines.splice(at, 0, ...extra);
}
// Joining would bring back the rows of songs that were removed, so the music part is written new from the songs that ship.
const music = all.find((s) => s.title === MUSIC); if (music) music.lines = musicRows();
writeFileSync('CREDITS.md', all.map((s) => (s.title ? s.title + '\n' : '') + s.lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()).join('\n\n').trimStart() + '\n');
