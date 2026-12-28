# Progress

## Now (28 Dec 2026, afternoon)
All seven maps, boats, rides, rider, menus and showpieces run together on `main`. Helpers are on their second round, each on its own branch in `.scratch/wt/<name>`.

| Branch | State |
|---|---|
| water, land, audio, player | finished and joined |
| ui | round 3 joined: 28 h pacing, honest loading bar, graphics change only between runs |
| rider | round 3 joined; now boots that bend with the leg |
| motion | weight in presses, butters, rails and grabs joined; now flips, handle passes, other rides, drivers |
| sky | mirror, light edges, fog, ACES, soft shadows joined; now the on/off sheet and GPU cost |
| props | monster leaps along the river, events random, joined; now the model audit |
| machines | model audit of 18 rides and 7 boats in progress |
| songs | 35 or more real songs per genre in progress |

The lead owns `src/sim/`, `src/game/game.ts`, `src/render/camera.ts`, replay, merging, performance and the release check.
After each merge: type check, tests, browser check, screenshots, push, live check.

## Next
Second-round merges, 60 fps on every map, Safari check, faster start-up, fresh-eyes review, README, PERFORMANCE.md, PLAYTEST.md, `verify:release`, final report.

## Extra wishes from the owner (all must be in the finished game)
Playtest of 28 Dec, first in line:
  - [x] Rails are solid from the side.
  - [x] The scenery is right from the first picture of every run.
  - [ ] No lag: frame time measured on a quiet Mac, High well under 16.7 ms.
  - [ ] Only what the run needs is loaded and drawn, without a visible change.
  - [x] Menus answer at once: every click and key shows a result within 100 ms.
  - [x] Every trick triggers when meant; signature tricks need the full Flow meter, and the game says so when it is not full.
  - [x] The Trick Book says exactly what to press and when, for all 44 tricks, checked by a test that follows its words.

Done:
- Loading screen: the game's name first, no technical text.
- Custom riders only, no ready-made ones, no secret riders; clothes are looks only: 121 pieces to mix, costumes in parts, saved mixes, 200 random mixes checked for poke-through.
- The rider moves like a real person; all 44 tricks can be landed on all 18 rides behind the best boat and look right (11 of 792 pairs brush the ride for a few frames).
- Six camera moves, god rays, flow mapping, world dressing on all maps, eleven graphics effects by name (docs/GRAPHICS.md), presets and a benchmark.
- An exact slider from 0 to 100 for every kind of sound; subtitles and driver can be switched in the pause menu.
- Three male drivers, three language levels (Clean, Medium, Unhinged 18+), driver unlocks shown plainly.
- Map quests in plain words that starter gear can finish; hidden places keep their mystery.
- Money that grows with maps and sponsors: 30 hours in all, no wait over 90 minutes.
- Real songs by real artists only, in a player with playlists and an exact queue.
- Collisions follow what is drawn (docs/COLLISION_AUDIT.md).

Still coming:
- Hip-hop (40 or more songs), then more house, surf and punk, 1,000 MB in all at most.
- Faults from the fresh review of 29 Dec: see the list below.

## Fresh review, 29 Dec
- [ ] The display stays hidden after pause and restart; a failed map load gets stuck; saving (at once, full storage, two tabs); quick restarts count as runs; song licences in the credits page; smaller state faults (ui).
- [ ] "View distance" and "Light through water" do nothing (water).
- [ ] Two of six rider voices are doubles, no sample in the creator (audio).
- [ ] verify:release passes on things it does not really test (lead).

## Known issues
- Speed, measured honestly on a quiet Mac, 28 Dec 19:06, 2880x1864, pine in mist: High 14.8 ms, High with lighter clouds 13.9, Medium plus 12.3, Medium 12.0. Limit 16.7. The benchmark numbers from before (High 10.3) were wrong: five of six pictures skipped the world.
- God rays cost about 1.2 ms against a budget of 0.6.
- Glacier: average survival not timed again since its obstacle density was lowered.
- GitHub Pages copy: the ripple fallback without shared memory is untested.
- Boats: not yet checked for a visible jump when they switch to a simpler version; upgrades are hard to see at normal ride distance.
