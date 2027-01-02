// Text and limits, free of anything only the platform knows, so the tests can run it anywhere.
import type { Refusal } from '../src/net/lobby.ts';

export const str = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');
/** One line of plain text: no control characters, no invisible direction tricks, no endless piles of accents. What joins the parts of one emoji stays. */
export const line = (x: unknown, max: number) => str(x, max * 4).normalize('NFC').replace(/(?<=\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]?)(\u200D)(?=\p{Extended_Pictographic})|[\p{Cc}\p{Cf}\p{Cs}\p{Co}]+/gu, (_, join?: string) => join ?? ' ').replace(/(\p{M}{3})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim().slice(0, max);

/** What an error of the platform means for a player. Only the limits of a day last until midnight; a single request that ran out of time or memory does not. */
export const reason = (e: unknown): Refusal => (/exceeded allowed|free tier|daily|exceeded.*allowance/i.test(String((e as Error)?.message ?? e)) ? 'today' : 'busy');

// ---- names. They are shown to strangers, so the worst words are refused in them. Messages between friends are not filtered.
// The list and the special rules are kept unreadable here on purpose (rot13).
type Letters = Record<string, string>;
/** Latin letter -> what stands in for it: digits, Cyrillic, Greek, Armenian, Cherokee, Lisu, small capitals and letters with hooks. */
const map = (l: Letters): Letters => { const o: Letters = {}; for (const [to, from] of Object.entries(l)) for (const c of from) o[c] = to; return o; };
const LOOKS = map({
  a: '4@аαⱥᴀɑᎪꓮ', b: '8вьъбβʙɓᏴꓐ', c: 'сҫϲᴄȼɕᏟꓚ', d: 'ԁđɖɗðᴅꓓᎠ', e: '3еєзэεɛəǝᴇɇҽᎬꓰ', f: 'ғꜰƒϝꓝ', g: '96ɡɠɢʛցǥᏀꓖ', h: 'нһңҥʜħɦհΗᎻꓧ', i: '1!|іїӏιıɩɨɪǃǀᎢꓲ', j: 'јϳᴊɉʝյꓙ', k: 'кқҡκᴋƙᏦꓗ', l: 'łɭʟƚɫլᏞꓡ', m: 'мᴍɱΜᎷꓟ',
  n: 'иппийлηΝɴɲɳŋƞոռꓠ', o: '0оөοσօøɵᴏɔꓳ', p: 'рρᴘƥþᏢꓑ', q: 'ԛզɋ', r: 'гґяʀɾɽɍᎡꓣ', s: '5$ѕςʂꜱßᏚꓢ', t: '7тτᴛŧʈꓔ', u: 'цυμսᴜʉʋꓴ', v: 'ѵνᴠꓦ', w: 'шщԝωᴡɯꓪ', x: 'хҳχꓫ', y: 'уүұγʏɣƴɏΥꓬ', z: '2ζᴢƶʐʑᏃꓜ',
}), SOUNDS = map({ a: 'аα', b: 'бβ', v: 'в', g: 'гґγ', d: 'дδ', e: 'еэεё', z: 'зζ', i: 'иіїιη', k: 'кκ', l: 'лλ', m: 'мμ', n: 'нν', o: 'оοω', p: 'пπ', r: 'рρ', s: 'сσς', t: 'тτ', u: 'у', f: 'фφ', h: 'хχ', c: 'ц', y: 'йыυ' });
/** Plain small letters; '*' for a letter nobody could take for a Latin one. */
const latin = (s: string, extra: Letters) => [...s.normalize('NFKD').replace(/\p{M}/gu, '')].map((c) => { const l = c.toLowerCase(), x = extra[l] ?? LOOKS[c] ?? LOOKS[l] ?? l; return /^[a-z]$/.test(x) ? x : /\p{L}/u.test(x) ? '*' : ''; }).join('');
const rot = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
/** A word as a pattern: every letter may be drawn out, and i and l look the same. */
const drawn = (s: string) => new RegExp(rot(s).replace(/[a-z]/g, (c) => (c === 'i' || c === 'l' ? '(?:i+|l+)' : c + '+')));
/** Refused wherever they stand, also spread over several words. */
const HARD = 'avttre avttn snttbg (?<!j)uvgyre fvrturvy puvyqcbea puvatpubat jrgonpx(?!sy|eb)'.split(' ').map(drawn);
/** Refused inside a word, but not where two innocent words meet. */
const INSIDE = ['sntbg genaal puvax ergneq (?<!g|gur|fr)encvfg crqbcuvy cnrqbcuvy ornare(?!l) juber ovgpu (?<!f)phag(?!ube) fyhg(?!fx|r|g) avtyrg'.split(' ').map(drawn), 's+n+t+(?:o+b+l|t+l|x+v+a+t) (?<!^(?:ny)?[nr](?=anmv(?:(.)\\1*)?$))(?<![tu]|xr)a+n+mv+(?!z(?!na|nfg|bo)|e(?!vq|hy)|s(?!na)|n(?!ez)|fu|u(?:$|n(?![yaevzpjh]|g[n-m])|v$|([tgofmbr])\\2*$)|y(?:n(?!a|q|j|ob[lfz]|f[n-m]|h)|r(?=$|u)|v(?=$|a|r)|y|l)|l|xn?$|c(?![bvneh])) ^a+n+m+v+f?$ ^s+n+t+(?!na(?!hf|ny)|ny[qv]|o(?:r[za]|bu|byn|nzv|hl)|r(?:e|y(?!v))|tva$|v$|tv(?:na[vb]|ba|by)|u(?:vu|nav|ev)|v(?:u|b|na[vb])|va(?!ng|t$)|yrl|yv|a(?:n(?!g|m)|b|v)|b(?:ar|e)$|fge|ha(?!v)) s+n+t+f?$ xxx ^avtre(?!v)'.split(' ').map((s) => new RegExp(rot(s)))].flat();
/** Short ones are refused only as a whole word: Grape, Torpedo and Raccoon are fine names. */
const WHOLE = new RegExp('^(' + rot('xvxr fcvp cnxv pbba qlxr tbbx jbt encr encre crqb cnrqb cqsvyr avtn avtnm avtre avt genal').replace(/[il]/g, '[il]').replace(/ /g, '|') + ')s?$');

/** May not stand in a name, however it is dressed up: other alphabets, digits for letters, drawn out, spaced out. */
function ugly(n: string): boolean {
  for (const extra of [{}, SOUNDS]) {
    const read = (x: string) => latin(x, extra), parts = n.split(/[ ._-]+/).filter(Boolean), all = read(parts.join('')), words = new Set<string>(), add = (x: string) => { const w = read(x); if (w) for (const y of [w, w.replace(/^x+|x+$/g, ''), w.replace(/(.)\1{2,}/g, '$1')]) words.add(y); };
    let run = ''; for (const p of [...parts, '--']) { if (p.length === 1) { run += p; continue; } if (run) add(run); run = ''; add(p); for (const q of p.split(/\d+|(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u)) add(q); } // K.K.K is one word, TowMaster two
    if (HARD.some((r) => r.test(all)) || INSIDE.some((r) => r.exec(all)?.[0].length === all.length) || parts.every((p) => p.length < 3) && WHOLE.test(all)) return true;
    for (const w of words) if (WHOLE.test(w) || INSIDE.some((r) => r.test(w))) return true;
  }
  return false;
}
/** Names that would pass for somebody in charge of the game. */
const OFFICE = /^(the)?(admin|moderator|support|official|staff|system|towmasters(team)?)(istrator|team)?[il]*$/;
/** A name as it may be shown to strangers, or null. */
export function goodName(raw: unknown): string | null { const n = line(raw, 16); return n.length < 3 || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(n) || !/\p{L}/u.test(n) || ugly(n) || OFFICE.test(latin(n, {})) ? null : n; }
