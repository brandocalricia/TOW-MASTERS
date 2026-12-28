# Progress

## Now (28 Dec 2026)
Phase 1 done. Phase 2 simulation done, feel tuning rounds in progress. Phases 3-7 are being built in parallel by eight helpers, each on its own branch and worktree in `.scratch/wt/<name>`, with briefs in `.scratch/briefs/`:

| Branch | Builds |
|---|---|
| sky | atmosphere, clouds, light, shadows, post, engine |
| water | ocean, wake, foam, spray |
| land | terrain, foliage, backdrops for 7 maps |
| machines | 7 boats, 18 rides |
| props | ramps, rails, hazards, showpieces, wildlife, events, monster |
| rider | character, creator, outfits, animation, drivers |
| ui | app shell, menus, HUD, saves, goals, economy, tutorial, settings |
| audio | effects, music, driver voices |

The lead owns `src/sim/`, `src/game/game.ts`, `src/render/camera.ts`, replay, merging, performance and the release check.
Merge order: sky, water, land, machines, props, rider, audio, ui. After each merge: type check, tests, screenshots.

## Next
Feel rounds, replay, merges, 60 fps pass on every map, fresh-eyes review, `verify:release`, PLAYTEST.md, final report.

## Extra wishes from the owner (all must be in the finished game)
- Dynamic camera with six moves: done.
- World dressing on all 7 maps, seen from the ride camera: land helper.
- God rays: sky helper.
- Flow mapping on the water: water helper (second round).
- Sound effects at every moment that needs one, checked with the earshot listening tool: audio helper.

## Merged into main so far
- water (with sky up to 4484afb), machines.

## Known issues, to fix while putting it together
- Night: the boat spotlight burns the board to pure white; balance the lights with the real rider.
- Jagged fringe around moving things from the upscaler (sky helper is fixing it).
- GPU cost not measured yet; water may be too expensive. Cheapest cuts: reflection march steps, grid size, foam map size. Measure only when no helper uses the GPU.
- Landing splash can hide the rider's lower half for a moment; check against the 2.5 s hazard visibility rule.
- Boat and rider cast no shadow on the water.
- Offshore, duck, bowrider and wakeboat are slightly over 60k triangles when fully upgraded; no simpler versions for distance.
- Ballast upgrades do not lower the stern; hull upgrades are hard to see from behind.
- Check the licence of the font used for lettering on the boats (Blender's built-in font).
- The chosen boat and ride reach the models through `src/game/loadout.ts` once the ui branch is merged.
