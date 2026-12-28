# Performance

Measured on a MacBook Air M4 (no fan), 2880x1864, visible Chrome, 29 December 2026. The target is 60 pictures a second: 16.7 ms each.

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

RESULTS

How to repeat: `npm run build`, serve it with `npx vite preview --port 4173`, plug the Mac in, close everything else, then `node tools/perf.ts <map> 600 4173`. The numbers land in `docs/perf.json`, and `npm run verify:release` reads them.
