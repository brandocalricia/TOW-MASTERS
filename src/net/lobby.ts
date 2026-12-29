// Everything that is said outside a match, as JSON over two sockets: `home` (your own account: friends, messages, invites) and `room` (a party or a
// match with everyone in it). Shared by the pages and the server, so both always agree.
import type { MapId } from '../data/maps.ts';
import type { Course, Mode, Place } from './match.ts';
import type { SavedScore, SavedSim } from './state.ts';

/** What a player rides with. The server looks the numbers up itself; levels are 0 to 5 per boat stat. */
export interface Kit { ride: string; boat: string; levels: Record<string, number>; /** clothes and body, looks only */ look: unknown }
export interface Person { id: string; name: string; tag: string }
export type Presence = 'off' | 'on' | 'riding';
export interface Friend extends Person { state: Presence; /** code of the party they can be joined in, if they allow it */ party?: string; /** code of the ride they are in and may be watched in */ ride?: string; unread: number; last?: Note }
/** What a player's card shows: looks and results, nothing private. */
export interface Card { look: unknown; /** the ride used most online */ ride: string | null; wins: number; played: number; best: { map: MapId; score: number }[] }
export interface Note { n: number; mine: boolean; text: string; at: number; seen: boolean }
export interface Notice { n: number; kind: 'request' | 'invite' | 'challenge'; from: Person; at: number; /** invite: party code */ code?: string; /** challenge */ run?: Challenge }
export interface Challenge { map: MapId; seed: number; score: number; weather: string }
export interface Me extends Person { friends: Friend[]; notices: Notice[]; blocked: Person[]; /** hidden from friends */ hide: boolean; /** who may send requests */ requests: 'all' | 'none'; /** nobody may watch */ private: boolean; /** friends may join my party without an invite */ open: boolean; wins: number; played: number }

export type HomeUp =
  | { t: 'hello'; v: number; id: string; key: string }
  | { t: 'state'; state: Presence; party?: string; ride?: string } | { t: 'card'; id: string }
  | { t: 'add'; who: string } | { t: 'answer'; n: number; yes: boolean } | { t: 'remove'; id: string }
  | { t: 'say'; to: string; text: string } | { t: 'read'; with: string } | { t: 'history'; with: string; before?: number } | { t: 'forget'; with: string }
  | { t: 'invite'; to: string; code: string } | { t: 'dare'; to: string; run: Challenge } | { t: 'dismiss'; n: number }
  | { t: 'block'; id: string; on: boolean } | { t: 'report'; id: string; why: string; text: string }
  | { t: 'set'; hide?: boolean; requests?: 'all' | 'none'; private?: boolean; open?: boolean; name?: string }
  | /** deletes the account, friends, messages and scores; open reports about the player stay up to 180 days */ { t: 'erase' };
export type HomeDown =
  | /** null: this player keeps the card to themselves, or is gone */ { t: 'card'; id: string; card: Card | null }
  | { t: 'me'; me: Me } | { t: 'friend'; f: Friend } | { t: 'gone'; id: string } | { t: 'note'; with: string; note: Note } | { t: 'seen'; with: string } | { t: 'history'; with: string; notes: Note[]; more: boolean }
  | { t: 'notice'; n: Notice } | { t: 'done'; what: string; text: string } | { t: 'no'; what: string; why: Refusal; text: string };
/** Why something was refused. The page has a plain sentence for each. */
export type Refusal = 'old' | 'full' | 'gone' | 'key' | 'name' | 'busy' | 'fast' | 'blocked' | 'self' | 'unknown' | 'adult' | 'today' | 'started' | 'banned' | 'bad';

export interface Seat extends Person { slot: number; team: 0 | 1; ready: boolean; here: boolean; bot: boolean; kit: Kit; /** still loading the map */ loading: boolean }
/** What the host of a party decides; a public match has fixed ones and a vote for the map. */
export interface Rules { mode: Mode; teams: boolean; seconds: number; map: MapId | 'vote' | 'any'; bots: 0 | 1 | 2 | 3; /** may anyone with the code watch */ watch: boolean }
export const RULES: Rules = { mode: 'trick', teams: false, seconds: 180, map: 'vote', bots: 0, watch: true };
export type Phase = 'wait' | 'vote' | 'load' | 'ride' | 'end';
export interface RoomState { code: string; open: boolean; phase: Phase; host: string; rules: Rules; seats: Seat[]; watchers: number; /** may this be watched right now: the leader allows it and nobody here objects */ watch: boolean; /** maps to vote on and the votes so far */ vote: { maps: MapId[]; count: number[] } | null; /** server time at which the phase ends, 0 = open */ until: number; course: Course | null; /** server time of step 0 */ startAt: number; places: Place[] | null; sides: [number, number] | null; /** a party looking for a public match */ seeking: boolean }

export type RoomUp =
  | { t: 'join'; v: number; id: string; key: string; kit: Kit; watch: boolean }
  | { t: 'kit'; kit: Kit } | { t: 'ready'; on: boolean } | { t: 'team'; team: 0 | 1 } | { t: 'rules'; rules: Partial<Rules> } | { t: 'vote'; map: number } | { t: 'loaded' }
  | { t: 'start' } | /** the leader ends a ride that has no end of its own */ { t: 'stop' } | { t: 'seek'; on: boolean; mode: Mode; teams: boolean } | { t: 'kick'; slot: number } | { t: 'host'; slot: number } | { t: 'chat'; text: string } | { t: 'emote'; n: number }
  | { t: 'full' } | { t: 'again' } | { t: 'leave' };
export type RoomDown =
  | { t: 'room'; you: number; now: number; room: RoomState } | { t: 'full'; slot: number; n: number; mask: number; sim: SavedSim; score: SavedScore }
  | { t: 'trick'; slot: number; name: string; pts: number } | { t: 'fall'; slot: number } | { t: 'out'; slot: number; left: number }
  | { t: 'chat'; from: Person; text: string; at: number } | { t: 'emote'; slot: number; n: number } | { t: 'go'; code: string } | { t: 'no'; what: string; why: Refusal; text: string };

/** Online pay for a match, the same scale as riding alone: worked out by the page from the server's result. */
export const EMOTES = ['Nice!', 'Wow!', 'Oops', 'Again?', 'Good ride', 'Catch me'] as const;
export const LIMIT = { name: [3, 16], text: 300, chat: 200, friends: 100, notices: 50, keep: 30 * 86400_000, /** messages in ten seconds */ rate: 8 } as const;

export interface BoardRow { rank: number; name: string; tag: string; score: number; you: boolean; at: number }
/** Said to a page whose own account is not there any more, for example deleted on another computer. */
export const NO_ACCOUNT = 'This account no longer exists. It was deleted. You can make a new one at any time, and riding alone always works.';
/** Code with which a socket is closed when the day's limit is used up: the page stops trying. */
export const FULL_TODAY = 4029;
/** Plain sentences for refusals. */
export const WHY: Record<Refusal, string> = {
  old: 'A newer version of the game is out. Reload the page to ride online.', full: 'This party is full.', gone: 'This party no longer exists.', key: 'This account could not be opened. Use your recovery code.', name: 'Please pick another name.', busy: 'The server is busy. Try again in a moment.',
  fast: 'Slow down a little.', blocked: 'You cannot reach this player.', self: 'That is you.', unknown: 'No player has this tag.', adult: 'Riding online is for players of 18 and older.', today: 'The online servers are full for today. They open again at midnight UTC. Riding alone always works.', started: 'This match has already started. You can watch it.', banned: 'This account may no longer ride online.', bad: 'That did not work.',
};
