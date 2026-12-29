# Riding online

**Status: built** (29 Dec 2026). What follows is the plan it was built from; where the code differs, DECISIONS.md 31 to 36 say why.

## Where things are
| Part | Files |
|---|---|
| Rules of a match, keys, pictures, prediction | `src/net/` (runs in the page, on the server and in the tests) |
| Server: entrance, one desk, one object per player, one per room | `server/`, `wrangler.jsonc` |
| The game's side: account, loading, start, end, watching | `src/game/netplay.ts`, "riding online" in `src/game/app.ts` |
| Pages and live board | `src/ui/online*.ts`, `src/ui/live.ts` |
| Ghost riders | `src/render/ghosts.ts` and the files it names |

Try it here: `npx wrangler dev --port 8790 --local --var LOCAL:1 --persist-to .scratch/wr`, then `npm run dev` in a second terminal and two browsers (two tabs of the same browser share one save, so the second one stops).
Checks: `node tests/online/server.ts http://localhost:8790` (the real server, played by bots), `node tests/browser/netride.ts <port> <players> <seconds> <trick|last|free> <folder> <delay ms>` (real pages), `node tests/browser/online.ts <port>` (every page).
Player reports: `/api/desk` on the game's address, opened with the owner's key.

# The original plan
Everything below was written before building. It is kept for its reasons and is not a description of the game. What came out differently:

| The plan says | What was built |
|---|---|
| Boats run 40 m apart | Everyone rides at their true place; another boat is left out while it overlaps your own (DECISIONS.md 32) |
| The server rewinds 250 ms for late keys | It waits up to half a second for them and plays them at the step they were pressed (31) |
| `src/net/remote.ts`, `src/net/clock.ts`, `server/lobby.ts` | Not made. The queue is in `server/desk.ts`, accounts and friends in `server/player.ts`, the match itself in `src/net/match.ts` |
| Small fixed pay | The pay of a ride alone, plus 25 % for the winner and 10 % for the second place; free rides pay nothing (33) |
| After 20 s a match starts, with bots if the player agrees | After 30 s at the latest, or 15 s with two or more riders (an even number for 2 against 2); bots always fill the free places of a public match |
| Queue by region | The queue has a place for a region, but every search sends it empty |
| Watching 2 s late, with a free camera and best-trick replays | Watchers get the same pictures at the same time as the riders and see them with the camera of the rider they follow; they can switch between riders. No free camera, no replays |
| Setting "Outline only" | It is called "Outline" |
| Full, solid riders at the party screen and the results | Party page and Friends panel show a small drawn portrait in the rider's colours, the results are a table with coloured dots. Portraits in the results too. Whole riders are shown while watching and at the start line until Go |
| Snapshots 2 s late in ranked matches | There are no ranked matches, so nothing is held back |
| 30 wake-ups of the server per second | 20, together with the pictures it sends (`SNAP_MS`) |
| Load test with 50 rooms on a test copy | Not done, it would use up the free day. One room with four riders and hostile messages is tested on this computer |

Rules that are easy to miss:
- Sides (`src/net/sides.ts`): in a public match the server makes them fair and keeps two friends together. A party picks its own, but cannot start with an empty side or three on one. A win counts only if a person rode on the other side.
- The hidden skill number learns only from trick battles of three minutes that were ridden to their end.
- Friends get the code of a ride only while it may be watched (`RoomState.watch`), never while the rider looks away. Whoever wants friends to need an invite shows only public rides, because the code of a party also lets people in.
- A player card goes to friends and to people met in a room, never to the blocked or while its owner looks away.
- Names are checked in `server/plain.ts`, with the list unreadable in the source; `tests/names.test.ts` has the refused and the innocent ones.
- When the day's free limit is reached, sockets are opened and closed with code 4029, because a page cannot read why a socket did not open. The page says it once and stops trying.

Methods they asked for: **WebSocket, authoritative server, client-side prediction, interpolation, clock synchronization, lag compensation, matchmaking, spectator mode.** All eight must be in the result.

## Why this game is a good fit
Measured on 28 Dec 2026 on the owner's Mac (busy, so the times are on the high side):
- The simulation (`src/sim/`) is plain TypeScript with no browser code, seeded, at a fixed 120 steps per second. A server can run the same files unchanged.
- Playing back only the recorded key presses gave exactly the same run in the same engine.
- One rider costs about 1.5 ms of processor time per second of play, with the autopilot included.
- An average autopilot changes its keys only 3.6 times per second, so there is very little to send.
- A full rider snapshot is about 1.5 kB as text and should fit in 60 to 100 bytes packed. The world never has to be sent: every client builds it from the map and the seed.

Risk: `Math.sin`, `Math.exp` and similar can differ in the last digit between Chrome, Safari and the server. That is why the server decides and corrects clients. Never rely on two machines staying equal for long.

## How players ride together
- Same map, seed, weather, time of day and start time for everyone in a room. Up to 4 riders, plus spectators.
- Everyone has their own boat and rope, so all physics, rides, boats and tricks stay as they are. Riders pass through each other and cannot block or crash each other.
- To stop boats overlapping, the boats run staggered along the river, 40 m apart, and other riders are drawn as ghosts (see "How other riders look"). Coins and power-ups are per player.
- Modes, in build order: **Trick battle** (highest score in 3 minutes, falls cost time instead of ending the run), **Last one riding** (first fall is out, then spectate), **Free ride together** (no score).
- Gear: **the player's own rides, boats and upgrades count in every mode** (owner, 29 Dec 2026). Clothes never change stats.
- What follows from that: the save lies on the player's computer and can be edited, so the server accepts only gear and levels that exist in the game and never a stat number. It cannot prove that they were earned. Matchmaking looks at gear strength as well as skill, and the lobby shows each player's setup before the start.
- Money: small fixed pay per match, decided by the server's result. Single-player saves stay on the player's computer.

These are defaults. Ask the owner only the questions at the end.

## Architecture
```
browser                                   Cloudflare
menus, picture, sound                     Worker: static game files + /api
  net/client.ts  <-- WebSocket (binary) -->  Room (one Durable Object per match, runs src/sim)
                                          Lobby (one Durable Object: queue, room codes)
```
The game is already hosted on Cloudflare Workers, so there is no new company, account or server to look after.

New files: `src/net/protocol.ts` (message formats, shared), `src/net/client.ts`, `src/net/predict.ts`, `src/net/remote.ts` (other riders), `src/net/clock.ts`, `server/room.ts`, `server/lobby.ts`, `server/worker.ts`. The simulation stays free of network code.

### The eight methods here
1. **WebSocket.** Binary messages over `wss`. From client: join, input changes with step number, clock pings. From server: welcome (room, seed, start time), snapshots, events (trick landed, fall, result). Protocol version in the first message; an old client is asked to reload.
2. **Authoritative server.** The room runs one `Sim` per player from their inputs. Score, falls, coins and results come only from the server. The client never sends a position or a score. The server checks message size, rate, step numbers and allowed keys, and drops anything odd.
3. **Client-side prediction.** Your own rider runs locally at once, so the controls feel exactly as in single player (next frame). Keep the last 1 s of inputs and snapshots. When a server snapshot differs beyond a small tolerance, load the server state for that step, replay the inputs since then, and blend the visible difference away over 100 to 150 ms. Needs `Sim.save()` and `Sim.load()`, including the state of the random generator and which pieces were already hit.
4. **Interpolation.** Other riders are drawn about 100 ms in the past between two snapshots (20 per second), and the delay adapts to jitter (80 to 250 ms). Short gaps continue the movement for at most 150 ms, then ease to a stop. Animation comes from the same state fields as single player, so tricks look right.
5. **Clock synchronization.** Eight quick pings at joining, then one every 2 s; keep the sample with the shortest round trip. Everybody agrees on "room step N". Clients run slightly ahead so inputs arrive in time, and drift is corrected by at most 1 % speed, never by a jump.
6. **Lag compensation.** Inputs carry the step they belong to. The server holds state history of 250 ms and applies a slightly late input at its real step by rewinding that one rider and replaying. Later than 250 ms: applied now. Jump timing and landing help are judged at the player's own step, so lag never turns a good landing into a fall. No fight between players needs judging, because riders do not collide.
7. **Matchmaking.** "Play now" puts you in the queue by region and rough skill (last scores); the range widens every 5 s, and after 20 s the match starts with whoever is there, filled up with clearly marked bots if the player agrees. "Play with friends" gives a 5-letter room code and a link. Ready check, map vote, rematch, reconnect within 30 s.
   **Parties** (owner, 29 Dec 2026). Invite a particular person by link or party code, up to 4. The party stays together between matches until someone leaves. The leader picks: play among yourselves, or "Play now" together, and then the whole party always lands in the same room, with free places filled from the queue. Matchmaking goes by the strongest member. People you rode with are listed under "Recent riders" on your own computer, so inviting them again is one press; no email and no passwords. A party survives a dropped connection for 30 seconds.
8. **Spectator mode.** Join by code or after falling. Spectators receive the same snapshots, 2 s later in ranked matches so nobody can help a player. Switch between riders, free camera, best-trick replays. They send nothing but pings.

### How other riders look (owner, 29 Dec 2026)
Wish: other players never clutter the screen; ghost outlines as in skate games.
- Others are ghosts: a see-through body in their own colour with a clean, soft outline, tricks fully readable. Boat and rope are the same, fainter. Your own rider and boat are always the only solid ones.
- The closer a ghost comes to your rider or to the middle of your view, the fainter it gets, down to a thin outline. It never hides a ramp, a rail, a hazard or your landing spot.
- No spray, wake, shadow, mirror image or camera shake from others, and only quiet sounds of them.
- Small name with a coloured dot, only when far enough away, never more than one line. A landed big trick shows as a short line in the corner, not over the river. Places and scores: see "Live leaderboard".
- Full, solid riders with their real clothes appear where nothing distracts: party screen, start line-up, results, replays, watching.
- Setting "Other riders": Ghost (default), Outline only, Solid, Hidden. Colours also differ by brightness, for colour-blind players.
- One shared material without textures and one draw per ghost, so it is also the cheapest way to draw them. Check with pictures: 3 ghosts at once on every map, day, night and fog.

### Live leaderboard (owner, 29 Dec 2026)
- **Trick battle:** a small board at the edge: place, colour dot, name, score, at most 4 lines, your own line highlighted, time left above it. Places slide when they change. Last 30 seconds: also how many points you are behind or ahead.
- **Last one riding:** who is still riding, who is out and in which place, riders left. Its courses have extra obstacles in the outer lanes, so waiting there does not win (DECISIONS.md 51).
- **Free ride together:** no board, there is nothing to win. Only names in the party list.
- **Watching:** the same board; click a line to follow that rider.
- After the match the full board with best trick, longest combo and pay.
- Scores come only from the server, so everyone sees the same board. Combos still running show as a small "+" amount, not yet counted.
- It is a display part like the others: it can be moved, made larger or switched off, and it may not touch the score, the Flow meter, subtitles or key hints at any size.

### Friends, messages and the rest (owner, 29 Dec 2026)
- **Who you are:** friends and messages need a lasting identity. A player picks a name once and gets a tag (Name#4821). A secret key stays in the browser; a recovery code brings the player back on another computer. No email, no password, no real name. The server keeps a hash of the key, never the key.
- **Friends:** add by tag, by link or from Recent riders; accept or decline; online, riding or away; one press to invite to the party, join or watch; remove.
- **Messages:** one to one between friends only, and a party chat. Unread counter, sent and seen, works while the friend is offline. Length and rate limits, plain text only, links are not clickable. Kept 30 days, then deleted; either side can delete a conversation for itself.
- **Safety:** block and report on every name, do not disturb, a switch for who may send requests, no word filter on messages (owner's choice), no messages from strangers. Reports are stored for the owner to read; the owner is the only one who can act on them, so messages stay off until there is a page for that.
- **Also worth having:** player card (rider, best scores, favourite ride), leaderboards per map (friends, this week, all time), "beat my run" challenges to a friend that work when they are offline, invites and friend requests as small notices, quick emotes in a match.
- **In the menus:** one "Friends" button on the title screen and in the pause menu opens a side panel: party on top, friends below, messages beside it. Everything in at most two presses, keyboard and mouse, and never over the picture during a ride. Single player never needs any of it.
- **Storage:** a Durable Object per player, on the free plan only. Measure writes and reads against the free limits before building; messages are the first thing to be capped.

### Numbers
Server steps at 120 per second in batches (30 wake-ups per second), snapshots 20 per second, inputs only on change plus 5 keep-alives per second. Aim: under 5 kB/s down and 1 kB/s up per player; playable at 150 ms round trip, 30 ms jitter and 2 % loss.

## Cost
Cloudflare's price page, read on 28 Dec 2026 (check it again before building): https://developers.cloudflare.com/durable-objects/platform/pricing/
- Free plan: 13,000 GB-s of running time and 100,000 requests a day. A room counts as 128 MB, so running time allows about 28 room-hours a day for the whole game.
- Incoming messages also count. For billing, 20 WebSocket messages count as 1 request; the page does not clearly say that the free daily limit counts the same way. If it does not, four players sending 8 messages a second would use up the daily limit in under an hour. **Measure this first.** Fewer messages (inputs only on change, no keep-alive while inputs flow) is the first lever.
- Over the free limit the service returns errors, it does not send a bill. The paid plan has a $5 monthly minimum. **Never switch to it without the owner's yes.** Show "servers are full today" kindly when the limit is reached; single player must always work.

## Build order
Each step ends with its check passing. Use one branch and worktree per part, as in single player.
1. `Sim.save()/load()` and packed messages. Check: save at 200 random moments of bot runs, load, continue: identical to the original run, on all maps, rides and events.
2. Room server on the Mac (`wrangler dev`) with bots as clients. Check: 4 bots, 10 minutes, all results equal the server's own runs.
3. Clock and prediction. Check with a fake bad network (0, 80, 150, 250 ms; 30 ms jitter; 2 % loss): own input visible next frame, corrections under 10 cm for 99 % at 150 ms.
4. Other riders with interpolation. Check: film strips at 150 ms with loss, no jumps or sliding.
5. Lag compensation. Check: the same key recording at 0 and at 150 ms gives the same tricks and landings.
6. Lobby, parties, room codes, matchmaking, reconnect. Check: two real Chrome windows and one Safari; pull the plug in the middle and come back.
7. Spectators. 7b. Identity, friends, party chat, messages, block and report, leaderboards, challenges. Check: two browsers become friends, write to each other online and offline, block works at once, recovery code works in a clean browser. 8. Menus and texts (as easy as the rest of the game; keyboard and mouse).
9. Safety: random and hostile messages against the server for 10 minutes, too many joins, names filtered; messages only between friends and in a party, with block and report; nothing stored but name, tag, friends, messages of 30 days and scores.
10. Load: 50 rooms with bots against a test deployment, only within the free limits. Then 60 fps check with 4 riders in the picture.
11. A 10-minute playtest for the owner with a friend.

Performance note: three extra riders and boats must fit the 60 fps rule. Boats already have simpler versions for distance; riders need them too. Other riders get simpler hair, cloth and shadows beyond 25 m.

## The owner's answers (29 Dec 2026)
Still valid, except where the table at the top of the plan says otherwise.
1. Everyone has their own boat on the same river; riders pass through each other.
2. Up to 4 riders.
3. All three modes: Trick battle, Last one riding, Free ride together.
4. Upgrades count.
5. Free plan only. Never switch to a paid plan.
6. Friends, direct messages and the rest, all in the menus (see "Friends, messages and the rest").
7. Parties: ride with a particular friend and stay together (see Matchmaking).

Second round of answers (29 Dec 2026). Where they differ from the text above, these win.
- Trick battle lasts 3 minutes; in a custom party the host picks the length.
- A fall costs the running combo and about 3 seconds, no points.
- Map: everyone votes between 3.
- Solo and 2 against 2.
- No way to disturb other players: pure skill.
- Too few people: clearly marked bots fill the free places.
- Opponents: similar gear and skill, even if it takes a little longer.
- **Casual only for now, no ranks.** Keep hidden skill numbers for matching, show none.
- Pay: the same money as alone, plus some clothes that can only be won online (looks only).
- No voice chat.
- Messages are never filtered. Block and report stay. Player names are public on boards, so slurs in names are refused (my choice, not asked).
- Anyone may watch a ride. A setting to switch that off for yourself stays in (my choice).
- Players must be 18 or older: a clear question before the first online match, and the same line on the page. Single player keeps its own 18+ question for the Unhinged driver.
- First a test by the owner and a few friends by invite link, then everyone.

Approved to build on 29 Dec 2026, after single player is proven smooth. The server goes to the same Cloudflare account as the game, on the free plan.

Everything else: decide, write it in `DECISIONS.md`, carry on.
