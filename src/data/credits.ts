// Reads CREDITS.md for the credits page. The licences of most songs ask for the artist, the licence and the source, so every row keeps all three.
export interface Credit { name: string; by: string; licence: string; /** address of the licence text */ terms: string; source: string }
export interface CreditPart { id: 'game' | 'music' | 'sounds' | 'voices'; name: string; notes: string[]; rows: Credit[] }
const PARTS: [CreditPart['id'], string, RegExp][] = [['music', 'Music', /^music/i], ['sounds', 'Sounds', /^sound/i], ['voices', 'Voices', /^voice/i]];
/** Players read this: places inside the project say nothing to them, and a sound is not called by its file ending. */
const forPlayers = (s: string) => s.replace(/\s*\([^)]*\b(?:src|tools|public)\/[^)]*\)/g, '').replace(/\s*\.(?:wav|mp3|flac|aiff?|ogg)\b/gi, '').replace(/_/g, ' ').replace(/ {2,}/g, ' ').trim();
const safe = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[`*]/g, '').trim(), link = (s: string) => /\]\((https?:[^)]+)\)/.exec(s)?.[1] ?? '';
export function readCredits(md: string): CreditPart[] {
  const out: CreditPart[] = [{ id: 'game', name: 'Game', notes: [], rows: [] }, ...PARTS.map(([id, name]) => ({ id, name, notes: [], rows: [] }))], lines = md.split('\n'); let part = out[0], heads: string[] = [];
  const at = (cells: string[], ...names: string[]) => { const i = heads.findIndex((h) => names.includes(h)); return i < 0 ? '' : cells[i] ?? ''; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim(); if (/^#/.test(l)) { const t = l.replace(/^#+\s*/, ''), p = PARTS.find((x) => x[2].test(t)); part = p ? out.find((x) => x.id === p[0])! : out[0]; continue; }
    if (!l.startsWith('|')) { if (l && !l.startsWith('-')) part.notes.push(plain(l)); continue; }
    const cells = l.split('|').slice(1, -1).map((c) => c.trim()); if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (/^\|[\s:|-]+$/.test(lines[i + 1]?.trim() ?? '')) { heads = cells.map((c) => c.toLowerCase()); continue; }
    const year = plain(at(cells, 'year')), licence = at(cells, 'licence'), song = part.id === 'music', show = song ? (s: string) => s : forPlayers; part.rows.push({ name: show(plain(at(cells, 'item', 'song', 'sound', 'role'))), by: [song ? plain(at(cells, 'artist')) : safe(plain(at(cells, 'author', 'artist', 'library voice'))).replace(/\s*\([^)]*\b(?:src|tools|public)\/[^)]*\)/g, ''), year].filter(Boolean).join(', '), licence: plain(licence), terms: link(licence), source: plain(at(cells, 'link', 'source')) });
  }
  return out;
}
