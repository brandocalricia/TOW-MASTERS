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

## Known issues
None logged yet.
