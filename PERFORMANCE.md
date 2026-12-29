# Performance

Measured on a MacBook Air M4 (no fan), 2880x1864, visible Chrome, 29 December 2026. The target is 60 pictures a second (16.7 ms each); on a hot Mac 58 is accepted.

## In short
- A cool Mac has plenty to spare on High: about 7 ms per picture on Pine Lake in rain.
- A MacBook Air has no fan. After about 80 seconds of a heavy ride the chip gets warm, very probably lowers its own speed, and the same picture takes longer. The chip's speed cannot be read without an administrator password, so this is concluded from the timings: cooling down brings the speed back.
- **Automatic** is the default and answers the heat: first a little less resolution, then mirror, sky and far shadows are drawn less often, then a softer picture with more sharpening. It climbs back when the Mac is calm again.
- **High** stays as good looking as it is and does not back off. On a warm Mac without a fan it falls below 60.

## Whole picture, High, Pine Lake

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

| Part | Budget ms | Measured ms |
|---|---|---|
| Water with waves, foam and light | 3.0 | 2.6 |
| Terrain | 2.0 | 2.0 |
| Trees and plants | 2.0 | 1.8 |
| Upscaler | 1.2 | 1.1 |
| Sun rays and fog | 1.0 | 0.9 |
| Contact shading | 0.8 | 0.75 |
| Shadows and their soft edge | 1.2 | 1.0 |
| Mirror in the water | 0.5 | 0.4 |

The parts were measured by switching one thing at a time off and on, in an earlier version. They overlap, so they do not add up to the whole picture. The page itself (game logic, sound, menus) needs about 6 ms per picture on the processor, beside the graphics chip.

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
