# Performance

Measured on a MacBook Air M4 (no fan), 2880x1864, visible Chrome, 29 December 2026. The target is 60 pictures a second (16.7 ms each); on a hot Mac 58 is accepted.

## In short
- A cool Mac had plenty to spare on High in an earlier version: about 7 ms per picture on Pine Lake in rain. A warm one takes about 15 now.
- A MacBook Air has no fan. After about 80 seconds of a heavy ride the chip gets warm, very probably lowers its own speed, and the same picture takes longer. The chip's speed cannot be read without an administrator password, so this is concluded from the timings: cooling down brings the speed back.
- **Automatic** is the default and answers the heat: first a little less resolution, then mirror, sky and far shadows are drawn less often, then a softer picture with more sharpening. It climbs back when the Mac is calm again.
- **High** stays as good looking as it is and does not back off. On a warm Mac without a fan it falls below 60.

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

All seven maps, one after the other, ten minutes each, on Automatic, in a visible Chrome window of 3372x1936, plugged in. The fastest boat, every weather of the map, a full day and night.

| Map | Pictures a second | Middle ms | 99 % under ms | Worst ms | Late (over 25 ms) | Late in first / last minute | Page errors |
|---|---|---|---|---|---|---|---|
| Pine Hollow | 58.85 | 16.67 | 33.33 | 81.9 | 679 of 34958 (1.9 %) | 61 / 46 | 0 |
| Coral Cay | 58.59 | 16.67 | 33.33 | 82.2 | 830 of 34843 (2.4 %) | 189 / 84 | 0 |
| Redrock Run | 58.55 | 16.67 | 33.33 | 52 | 855 of 34776 (2.5 %) | 338 / 23 | 0 |
| Neon Harbor | 59.19 | 16.67 | 32.97 | 49.5 | 477 of 34851 (1.4 %) | 81 / 23 | 0 |
| Glacier Fjord | 58.41 | 16.67 | 33.33 | 515.7 | 898 of 34423 (2.6 %) | 363 / 0 | 0 |
| Sunken City | 58.74 | 16.67 | 33.33 | 66.7 | 739 of 34654 (2.1 %) | 175 / 6 | 0 |
| Storm Front | 58.5 | 16.67 | 33.33 | 50.1 | 876 of 34418 (2.5 %) | 147 / 74 | 0 |

**All seven maps meet the owner's rule: 58 or more on a hot Mac** (DECISIONS.md 27). Two to three pictures in a hundred still come one screen beat late (33 ms). The original rule of the spec, 59.5 and not one late picture, is not met on any map. Glacier had one single stop of half a second (515 ms) in ten minutes, cause unknown.

Seconds spent on each picture level in those ten minutes:

- Pine Hollow: High 99, High, softer shadows 101, High, lighter clouds 398
- Coral Cay: High 100, High, lighter spray 100, High, lighter clouds 398
- Redrock Run: High 101, High, softer shadows 101, High, lighter clouds 397
- Neon Harbor: High 63, High, softer shadows 88, High, lighter clouds 447
- Glacier Fjord: High 102, High, softer shadows 69, High, lighter clouds 101, Medium 302, Low plus 29
- Sunken City: High 101, High, softer shadows 102, High, lighter clouds 398
- Storm Front: High 100, High, softer shadows 54, High, lighter clouds 447

Heat alone never takes Automatic below "High, lighter clouds": reflections, sun rays, fog, glow and shadows stay. An earlier round had no such floor and ended as low as the Low level; that gained only about 0.25 pictures a second on Glacier. A ride slower than 50 pictures a second may still go lower. Glacier did so in this round because of one short stop, not because it was slow; that has been corrected since and will be measured again with the new models.

## Automatic against High on a hot Mac
Pine Lake in rain, ten minutes, 2880x1864: High 21.2 ms on average, about 47 pictures a second. Automatic 17.2 ms, about 58.

What the steps of Automatic save, one by one, of 10.4 ms for the graphics chip: 0.3, 0.7, 1.9, 2.3, 2.4 and 2.6 ms. The last step (0.75 of the sharpness) was not checked for shimmer; 0.8 looked fine.

## Safari
Safari 26.0.1 on macOS 15 has no WebGPU, so the game uses the older graphics path. On a quiet Mac: ready after 13.4 s, about 47 pictures a second in a short ride, no page errors.

How to repeat: `npm run build`, serve it with `npx vite preview --port 4173`, plug the Mac in, close everything else, then `node tools/perf.ts <map> 600 4173`. The numbers land in `docs/perf.json`, and `npm run verify:release` reads them.
