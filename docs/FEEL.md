# Feel tuning log

Measured with `node tools/bots/feel.ts` and `node tools/bots/run-bots.ts`, and looked at with `tools/strip.ts`.

## Round 1: 10 weakest points
| # | Weak point | Fix |
|---|---|---|
| 1 | Crossing the wake threw the rider into the air by accident (1.5 s on endgame gear) | Knees absorb it unless Space is held |
| 2 | Pop timing made no difference | Release within about 75 ms of the crest: 14 % more height and a "perfect pop" cue |
| 3 | A late pop on endgame gear skipped the height limit (24 m) | One shared soft ceiling, about 4 s of air at most |
| 4 | Steering on starter gear was slow to bite | Edge starts at 30 % on the first step; 1 m sideways in 0.33 s (was 0.38) |
| 5 | Flat pop on starter gear was limp | Base pop raised |
| 6 | Rails could not be caught at all (search stopped too early) | Fixed; generous catch window |
| 7 | "Perfect" on nearly every landing | Needs a turn finished late, or landing on the back slope of the wake |
| 8 | Holding a spin too long by a hair meant a crash | Spins finish themselves; every spin has a 240-440 ms clean release window |
| 9 | Hazards never crossed the calm lane, so parking in the middle was safe | Drifting hazards cross it after the boat has passed |
| 10 | Bots jumped blindly into hazards, so difficulty numbers lied | Better riders check the landing first |

## Round 2: watched frame by frame
Camera let the rider slide to the edge of the picture on wide cuts: it now follows more closely. Replay camera looked at empty sky: raised so the water and landing are in frame.

## Round 3: every ride, every map, real keys
- `node tools/latency.ts`: 12 real key presses in Chrome, each visible on the very next frame (median 16 ms, worst 18 ms).
- Average bot, starter gear, median run: Pine 169-221 s, Coral 204 s, Redrock 131 s, Neon 204 s, Glacier 100 s, Sunken 232 s, Storm 179 s. Glacier was short, so its hazards are slightly less dense now.
- Couch, piano and bathtub scored low for their tier: slow to steer and killed by small things. Heavy rides now plough through small obstacles for points.

## Camera drama
`node tools/camprobe.ts`, 45 s per run: boat speed changes by under 1 m/s while the view goes from 62 to 78 degrees, the horizon tilts up to 6.7 degrees and the camera drops to 1 m above the water. Rider out of the picture: 0 frames. Water below a jump hidden: 0 frames.

## The first trick of a first-time player
`node tests/browser/clumsy.ts 5317 1,2,3,4,5,6,7,8` (29 Dec 2026, part of `npm run verify:release`). A slow, clumsy robot reads every card, reacts late, holds keys too long, presses wrong ones, and steers left or right by the throw of a die. Real keys in the real tutorial, counted from the first moment of the ride. 24 rides, seeds 1 to 24, all measured the same way:

| | Middle | Slowest | Over 60 s |
|---|---|---|---|
| First clean landing the game names and pays as a trick (a plain jump with 0.75 s of air is a "Straight Air") | 37 s | 69 s | 2 of 24 |
| First grab, spin or flip landed clean | 44 s | 69 s | 3 of 24 |

So the goal of 60 seconds is met by most, not by everyone. What costs the slowest ones their time is the first card, "Steer": it wants one swing to each side, and a robot that chooses the side blindly needed 32 to 44 s for that. Somebody who reads "to the left, then to the right" is faster. Seed 6, the unluckiest thrower, needed 64 to 69 s in every round. The release check uses seeds 1 to 8 and has two lines: one fails when something is broken (tutorial not finished, a page error, no clean landing after 90 s), the other, `first-trick`, when anybody needs more than 60 s for the first landing or the middle player more than 60 s for a grab, spin or flip. Because of seed 6 the second one fails at the moment. In each round one robot rides the whole tutorial: a little over two minutes, with one step skipped.

## How long runs last
`node tools/bots/run-bots.ts 40 all start` and `... end`: an average player's middle run lasts 164 to 233 s with starter gear and 126 to 195 s with the best gear, depending on the map. The spec wants 2 to 4 minutes, and the check fails outside that.
