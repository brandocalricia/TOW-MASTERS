# Multiplayer plan (saved for later)

**Status: planned, nothing built.** The owner wants single player or multiplayer once single player "fully works and I'm happy with it" (28 Dec 2026). Start only when the owner says so. Then build it from this file with as little input from them as possible.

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
- To stop boats overlapping, the boats run staggered along the river, 40 m apart, and names float above riders. Coins and power-ups are per player.
- Modes, in build order: **Trick battle** (highest score in 3 minutes, falls cost time instead of ending the run), **Last one riding** (first fall is out, then spectate), **Free ride together** (no score).
- Gear: Trick battle uses fixed fair stats for everyone; looks are always the player's own. Clothes never change stats.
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
8. **Spectator mode.** Join by code or after falling. Spectators receive the same snapshots, 2 s later in ranked matches so nobody can help a player. Switch between riders, free camera, best-trick replays. They send nothing but pings.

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
6. Lobby, room codes, matchmaking, reconnect. Check: two real Chrome windows and one Safari; pull the plug in the middle and come back.
7. Spectators. 8. Menus and texts (as easy as the rest of the game; keyboard and mouse).
9. Safety: random and hostile messages against the server for 10 minutes, too many joins, names filtered, no chat in the first version (quick emotes instead), no personal data stored.
10. Load: 50 rooms with bots against a test deployment, only within the free limits. Then 60 fps check with 4 riders in the picture.
11. A 10-minute playtest for the owner with a friend.

Performance note: three extra riders and boats must fit the 60 fps rule. Boats already have simpler versions for distance; riders need them too. Other riders get simpler hair, cloth and shadows beyond 25 m.

## Ask the owner at the start (once, multiple choice)
1. Ride together as planned (own boats, staggered), or all behind one big boat? Recommended: own boats, because every trick and boat keeps working.
2. Up to 4 riders, or 8? Recommended: 4.
3. Stay strictly on the free plan (about 28 room-hours a day at most), or allow the $5 plan if it gets popular? Recommended: free first.

Everything else: decide, write it in `DECISIONS.md`, carry on. Publishing the server to the owner's Cloudflare account is a new public service: include it in that first question.
