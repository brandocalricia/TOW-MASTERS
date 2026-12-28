# Progress

## Now (28 Dec 2026, afternoon)
All seven maps, boats, rides, rider, menus and showpieces run together on `main`. Helpers are on their second round, each on its own branch in `.scratch/wt/<name>`.

| Branch | State |
|---|---|
| water | both rounds merged, with flow mapping |
| sky | both rounds merged, with god rays; now cutting GPU cost |
| machines | first round merged; now simpler versions for distance and small fixes |
| land | first round merged; world dressing in progress |
| props | first round merged; second round in progress |
| rider | first round merged; faces, hair and clothing in progress |
| ui | first round merged; second round in progress |
| audio | sounds, music, voices and the listening pass in progress, nothing merged yet |

The lead owns `src/sim/`, `src/game/game.ts`, `src/render/camera.ts`, replay, merging, performance and the release check.
After each merge: type check, tests, browser check, screenshots, push, live check.

## Next
Second-round merges, 60 fps on every map, Safari check, faster start-up, fresh-eyes review, README, PERFORMANCE.md, PLAYTEST.md, `verify:release`, final report.

## Extra wishes from the owner (all must be in the finished game)
- The rider moves like a real person in everything they do (skeletal animation, body parts moving in order, no frozen poses): in progress (motion).
- Many songs per genre (goal 35 or more each), playlists and an exact-order queue in a player as easy as Spotify: in progress (songs, player).
- Settings: an exact volume slider (0 to 100, steps of 1) for every sound type plus master, no on/off switches, everything covered, good looking: in progress (ui, audio).
- Real songs by real artists only, never AI-made or code-made music; the chiptune punk tracks are being replaced by recorded bands: in progress (audio).
- Custom characters only: the player builds a rider in the creator, no ready-made templates and no secret riders. Unlocks are clothes and gear for that rider; clothes are looks only: in progress (ui, rider).
- Dynamic camera with six moves: done.
- God rays: merged. Weak in a closed storm.
- Flow mapping on the water: merged.
- World dressing on all 7 maps, seen from the ride camera: in progress (land).
- Sound effects at every moment that needs one, checked with the earshot listening tool: in progress (audio).

## Known issues
- Speed: the full pine map took 18 to 20 ms of GPU time per picture on a busy Mac; the limit is 16.7 and the target 12. No clean measurement yet.
- God rays cost about 1.2 ms against a budget of 0.6.
- Night: the boat spotlight burns the board to pure white.
- Lake water shows through the floor of the skiff.
- Offshore, duck, bowrider and wakeboat are slightly over 60k triangles; no simpler versions for distance.
- Ballast upgrades do not lower the stern.
- Check the licence of the font used for lettering on the boats.
- The driver is not rebuilt when the boat or driver changes in the garage.
- Glacier: average survival not timed again since its obstacle density was lowered.
- GitHub Pages copy: the ripple fallback without shared memory is untested.
