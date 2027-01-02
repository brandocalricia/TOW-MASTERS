// Who rides with whom in two against two, and when a win is a win. Pure logic for the server, the pages and the tests.
import { MAX_RIDERS } from './protocol.ts';
import type { Course, Place } from './match.ts';

type Side = 0 | 1;
/** Fair sides for a public match: two friends who came together stay together, everybody else goes where fewer people are. Nobody is moved without need. */
export function fairSides(people: readonly { id: string; team: Side }[], parties: readonly (readonly string[])[]): Side[] {
  const out: (Side | null)[] = people.map(() => null), n = [0, 0], put = (l: number[]) => { const t: Side = n[0] === n[1] ? people[l[0]].team : n[0] < n[1] ? 0 : 1; for (const i of l) out[i] = t; n[t] += l.length; };
  for (const p of parties) { const l = p.length === 2 ? people.flatMap((x, i) => (p.includes(x.id) ? [i] : [])) : []; if (l.length === 2) put(l); }
  people.forEach((_, i) => { if (out[i] === null) put([i]); }); return out as Side[];
}
/** Why this party cannot ride two against two as it stands, in plain words. null: it can. Bots fill the smaller side first, as the server does. */
export function uneven(teams: readonly Side[], bots: number): string | null {
  const n = [0, 1].map((t) => teams.filter((x) => x === t).length); for (let i = Math.min(bots, MAX_RIDERS - teams.length); i > 0; i--) n[n[1] < n[0] ? 1 : 0]++;
  return Math.max(...n) > 2 ? 'Two against two: a side can have only two riders. Somebody has to change sides.' : Math.min(...n) < 1 ? 'Two against two: one side is empty. Somebody has to change sides, or add bots.' : null;
}
/** A win counts only for somebody who rode, and only against people: somebody else who really rode, and in a team match on the other side. rode: slots of the people who did. */
export const realWin = (places: readonly Place[], slot: number, rode: readonly number[], teams: boolean): boolean => { const me = places.find((p) => p.slot === slot); return me?.place === 1 && rode.includes(slot) && places.some((p) => p.slot !== slot && rode.includes(p.slot) && (!teams || p.team !== me.team)); };
/** The hidden skill number compares points, so it learns only from trick battles of three minutes that were ridden to their end. */
export const teaches = (c: Pick<Course, 'mode' | 'seconds'>, whole: boolean): boolean => c.mode === 'trick' && c.seconds === 180 && whole;
