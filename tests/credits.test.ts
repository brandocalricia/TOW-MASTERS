import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readCredits } from '../src/data/credits.ts';

const parts = readCredits(readFileSync('CREDITS.md', 'utf8'));
test('every song is credited with artist, licence, licence text and source', () => {
  const rows = parts.find((p) => p.id === 'music')!.rows, songs = Object.values(JSON.parse(readFileSync('public/music/credits.json', 'utf8'))) as { title: string; artist: string; licence: string; source: string }[]; assert.equal(rows.length, songs.length);
  for (const s of songs) { const r = rows.find((x) => x.source === s.source); assert.ok(r, `${s.title} by ${s.artist}`); assert.ok(r.by.startsWith(s.artist.trim()), s.artist); assert.equal(r.licence.replace(' 1.0', ''), s.licence.replace(' 1.0', '')); assert.match(r.terms, /^https:\/\/creativecommons\.org\//); assert.match(r.source, /^https?:\/\//); }
});
test('the credits hold no table heads, no leftovers and no empty parts', () => {
  for (const p of parts) { assert.ok(p.rows.length > 5, p.id); for (const r of p.rows) { assert.ok(r.name && !/^(song|item|sound|role|roxy|-+)$/i.test(r.name), r.name); assert.ok(r.by, r.name); if (p.id !== 'voices') assert.ok(r.licence, r.name); } }
});
test('players see no file paths and no file endings', () => {
  for (const p of parts) for (const r of p.rows) for (const s of [r.name, r.by, r.licence]) { assert.doesNotMatch(s, /\b(src|tools|public)\//, s); if (p.id !== 'music') assert.doesNotMatch(s, /\.(wav|mp3|flac|aiff?|ogg|ts)\b|%[0-9A-F]{2}/i, s); }
});
