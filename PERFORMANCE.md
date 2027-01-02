# Performance

Measured on a MacBook Air M4 (no fan), 2880x1864, visible Chrome, 29 and 30 December 2026. The target is 60 pictures a second (16.7 ms each); on a hot Mac 58 is accepted.

## In short
- A cool Mac had plenty to spare on High in an earlier version: about 7 ms per picture on Pine Lake in rain. A warm one takes about 15 now.
- A MacBook Air has no fan. After about 80 seconds of a heavy ride the chip gets warm, very probably lowers its own speed, and the same picture takes longer. The chip's speed cannot be read without an administrator password, so this is concluded from the timings: cooling down brings the speed back.
- **Automatic** is the default and answers the heat: first a little less resolution, then mirror, sky and far shadows are drawn less often, then a softer picture with more sharpening. It climbs back when the Mac is calm again.
- **High** stays as good looking as it is and does not back off. On a warm Mac without a fan it falls below 60.

## A Windows laptop with an RTX 5060 (31 December 2026)

Lenovo with an AMD Ryzen AI 7 450, NVIDIA GeForce RTX 5060 Laptop (8 GB) and a second, weak graphics chip (AMD Radeon 860M), 2560x1600 at 240 Hz, plugged in. Measured in Edge without a window, drawn at the full 2560x1600, a robot riding, 10 to 15 seconds a ride. Short rides: heat over ten minutes was not part of this.

- **Extreme, limit 60, all seven maps:** no picture over 25 ms in 696 to 870 pictures a map. The longest wait was 23.1 ms.
- **Extreme, limit 60, the heaviest scenes, full gear:** 60.0 a second on Pine in mist (3 of 599 late) and on Storm in a storm (0 of 599).
- **Full gaming (Automatic, no limit), full size:** about 78 a second on Pine, 92 on Neon and 100 on Storm, with 0 to 5 late pictures a ride and no stop over 42 ms. The hidden browser calls unevenly, so a real screen may differ.
- **Ten minutes on Pine, Automatic, limit 60, full size:** 59.9 a second, always on Extreme, 24 of 35462 pictures late, the chip at most 72 degrees when read once a minute. One single stop of 407 ms, cause not looked into. The other six maps were not ridden for ten minutes here.
- **1 January 2027, the version of that evening, 45 seconds a map, Automatic, limit 60, full size:** on the RTX (Extreme) 59.7 to 60.0 a second on all seven maps, 4 to 8 late pictures of about 2,690, the longest wait 88 ms. On the Radeon (High) 59.5 to 59.9 a second, 5 to 19 late, the longest wait 92 ms.
- **The limit** used to give 53 instead of 60 on fast screens, see DECISIONS.md W7.
- **Two chips:** Windows gives Edge and Chrome the Radeon, whatever the page asks for. `Play Tow Masters.cmd` starts the game on the RTX. On the Radeon, Automatic drew 56 a second on Pine in a 20-second ride, with 68 of 1119 pictures late, so the public link in a normal browser window is less smooth on this laptop than the starter.

## Whole picture, High, Pine Lake

These are older measurements, from an earlier version. A quiet, cool Mac was not available when the budgets below were measured, so the 7.3 has not been confirmed for the present version.

| Situation | ms |
|---|---|
| Chip flat out, still scene, rain, quiet Mac | 7.3 |
| The same in mist | 8.6 |
| Still scene, rain, straight after a ten-minute ride (*) | 9.0 |
| Moving ride, warm (*) | 10.8 to 12.6 |
| Paced by the screen, one picture at a time, warm (*) | about 17 |
| Real ride in rain, ten minutes, average | 21 |

(*) Other programs were running, so give or take.

## Budget per effect

Measured on 29 December 2026 in the evening with `node tools/checks/effects.ts <port of the development server> <map> <hour> <weather>`: High, 2807x1816 (what the game draws on this screen), a robot riding, each thing switched off and on again 7 times (parts of the world 14 times) in short turns. The Mac was warm and other programs were working on it, so the numbers are those of a warm chip. Switching nothing gave between -0.15 and +0.30 ms: differences of 0.3 ms mean nothing. Minus values are printed as 0.

| Part | Budget ms | Pine, 11:00, clear | Storm, 11:00, rain | Neon, 22:00, rain | State |
|---|---|---|---|---|---|
| Water surface with waves, foam and light | 3.0 | 1.9 | 3.7 | 3.0 | Over on Storm Front, where water fills the picture and there are no trees |
| Ground, rock, buildings, far backdrop | 2.0 | 0.5 | 2.4 | 2.2 | Slightly over on Storm Front and Neon |
| Trees and plants | 2.0 | 0.6 | none | none | Within; 1.6 in a wooded spot |
| Sky, drawn as background | 1.0 | 0.3 | 0.9 | 0.2 | Within |
| Clouds, reflection and light maps, one step per picture | 1.0 | 0.9 | 0.7 | 0.3 | Within |
| Sun rays and fog | 1.7 | 0.5 | 1.3 | 1.7 | At the limit in rain at night; the old budget was 1.0 |
| Upscaler | 1.8 | 1.0 | 1.5 | 1.8 | At the limit; the old budget was 1.2 |
| Motion blur | 1.1 | 1.0 | 1.0 | 0.9 | Within; nothing while the picture stands still |
| Glow | 0.8 | 0.3 | 0.6 | 0.8 | Within |
| Contact shading | 0.8 | 0.9 | 0.5 | 0.4 | Within the error |
| Mirror in the water | 0.5 | 0.4 | 0.4 | 0.5 | Within |
| Drawing the shadow maps | 0.5 | 0.3 | 0.2 | 0.4 | Within; reading them is part of water, ground, boat and rider |
| Drops on the lens, soaked | 0.5 | 0.1 | 0.9 | 0 | Hardly measurable: the three runs disagree. Nothing on a dry lens |
| Rider, ride and rope | 0.5 | 0.2 | 0.4 | 0.2 | Within |
| Boat and driver | 0.4 | 0.1 | 0.1 | 0.3 | Within |
| Obstacles, ramps, rails, coins | 0.4 | 0.2 | 0 | 0 | Within |
| Spray, 260 to 650 drops in the air | 0.3 | 0.1 | 0 | 0.1 | Within |
| Rain or snow | 0.3 | none | 0 | 0.1 | Within |
| **Whole picture, pushed out as fast as possible** | 16.7 | 14.7 | 15.4 | 16.2 | A warm chip on High has nothing to spare. Automatic answers that |

The parts overlap, so they do not add up to the whole picture. The budgets of sun rays with fog and of the upscaler were raised to what they really take; the rest of the old eight kept theirs, and the ten others got theirs with this measurement.

On the processor, per picture: 3.6 ms on Pine, 2.8 on Storm Front, 5.3 on Neon, nearly all of it handing the picture to the graphics chip. Of the game's own parts the water with foam and spray takes 0.2 to 0.4 ms, the rider about 0.1, obstacles about 0.1, and no other part more than 0.04. Game logic, sound and menus come on top in a real ride.

Graphics memory in the same runs: 680 to 810 MB, of that 630 to 740 MB pictures, the game's own drawing buffers included.

## Late pictures and what caused them

| Cause | State |
|---|---|
| Warm chip | The main cause. Automatic answers it, High does not |
| Shaders built during a ride | Removed: maps are prepared in the menu, 0 built in the rides checked |
| Five to six pictures waiting in the browser's queue, so keys answered after 110 to 127 ms | Fixed: two in the queue when the chip is busy, about 30 ms |
| Buffers sent to the chip again for every picture (12 ms) | Fixed |
| Other programs on the Mac | Seen in several runs; the game cannot fix that |
| Pictures of 25 to 30 ms on the warm chip | No single cause found |
| A gap of about 2.4 s in the recordings | Not a late picture: the test rider had fallen and lay in the water, and the counter only watched the distance. The screen kept drawing |
| A restart that also changes the level | 1.3 to 2.4 s once, behind the wipe; a plain restart takes about 0.3 s |

## Ten-minute rides

Measured in the night of 30 December 2026 with exactly the published code. All seven maps, one after the other, ten minutes each, on Automatic, in a visible Chrome window of about 3400x1950, plugged in, nothing else working on the Mac. The fastest boat, every weather of the map, a full day and night.

| Map | Pictures a second | Middle ms | 99 % under ms | Worst ms | Late (over 25 ms) | Late in first / last minute | Page errors |
|---|---|---|---|---|---|---|---|
| Pine Hollow | 59.98 | 16.67 | 18.65 | 35.3 | 15 of 35088 (0.04 %) | 1 / 4 | 0 |
| Coral Cay | 59.99 | 16.67 | 18.67 | 34.8 | 9 of 35176 (0.03 %) | 2 / 0 | 0 |
| Redrock Run | 59.98 | 16.67 | 18.64 | 34.9 | 10 of 35110 (0.03 %) | 1 / 2 | 0 |
| Neon Harbor | 60 | 16.67 | 18.62 | 34.7 | 2 of 35648 (0.01 %) | 0 / 0 | 0 |
| Glacier Fjord | 59.99 | 16.67 | 18.62 | 35.3 | 6 of 35348 (0.02 %) | 0 / 0 | 0 |
| Sunken City | 59.98 | 16.67 | 18.64 | 35.3 | 13 of 34950 (0.04 %) | 2 / 2 | 0 |
| Storm Front | 59.99 | 16.67 | 18.65 | 35.3 | 4 of 35125 (0.01 %) | 0 / 2 | 0 |

**Every map holds 60 pictures a second** (59.98 to 60), above the spec's 59.5 and the accepted 58 (DECISIONS.md 27). 59 of 246445 pictures came late, about one in 4200. The spec's "not one late picture" is therefore still not met. The longest single stop was 35.3 ms.

The rides of the day before, on an older version, gave 58.4 to 59.2 with 1.4 to 2.6 % late. Both the game and the load on the Mac were different, so how much of the gain belongs to the game is not known. On a Mac that is busy or hot, expect numbers between the two.

Seconds spent on each picture level in those ten minutes:

- Pine Hollow: High 264, High, softer shadows 102, High, lighter clouds 234
- Coral Cay: High 376, High, softer shadows 223
- Redrock Run: High 88, High, softer shadows 514
- Neon Harbor: High 601
- Glacier Fjord: High 100, High, softer shadows 102, High, lighter clouds 398
- Sunken City: High 159, High, softer shadows 172, High, lighter clouds 271
- Storm Front: High 591, High, softer shadows 8

Automatic never went below "High, lighter clouds" in these rides, and used that level on Pine Hollow, Glacier Fjord, Sunken City. Heat alone never takes it below that level: reflections, sun rays, fog, glow and shadows stay. A ride slower than 50 pictures a second may still go lower.

## Automatic against High on a hot Mac
Measured on an earlier version.

Pine Lake in rain, ten minutes, 2880x1864: High 21.2 ms on average, about 47 pictures a second. Automatic 17.2 ms, about 58.

What the steps of Automatic save, one by one, of 10.4 ms for the graphics chip: 0.3, 0.7, 1.9, 2.3, 2.4 and 2.6 ms. The last step (0.75 of the sharpness) was not checked for shimmer; 0.8 looked fine.

## Safari
Safari 26.0.1 on macOS 15 has no WebGPU, so the game uses the older graphics path. On a quiet Mac: ready after 13.4 s, about 47 pictures a second in a short ride, no page errors.

How to repeat: `npm run build`, serve it with `npx vite preview --port 4173`, plug the Mac in, close everything else, then `node tools/perf.ts <map> 600 4173`. The numbers land in `docs/perf.json`, and `npm run verify:release` reads them.
