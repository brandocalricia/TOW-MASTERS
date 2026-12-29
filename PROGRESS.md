# Progress

## Now (29 Dec 2026, 15:40)
All models and textures were rebuilt in a hard surface round: ships, vehicles, city, ruins, ice, shores, ramps, rails, hazards, hidden areas, people. The lag of the version from noon is found and fixed (DECISIONS.md 29 and 30): one minute on each of the seven maps in full-screen Brave on a warm Mac gave 7 late pictures out of 25,194 and none over 34 ms; before, Glacier alone lost 371 in a minute.

## Next
Ten-minute rides on all seven maps for `docs/perf.json`, `npm run verify:release`, then the online version (docs/MULTIPLAYER.md).

## Extra wishes from the owner (all must be in the finished game)
Playtest of 28 Dec, first in line:
  - [x] Rails are solid from the side.
  - [x] The scenery is right from the first picture of every run.
  - [x] No lag: steady 60 on Automatic on all maps, also on a warm Mac; a key shows after about 16 to 35 ms instead of 100.
  - [x] Only what the run needs is loaded and drawn: maps are prepared in the menu, and a ride on pine keeps about 100 MB less in graphics memory.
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

- 299 songs by 186 artists in six genres (surf, punk, hip-hop, rock, reggae, house), 862 MB.

## Reviews, 29 Dec
- [x] Fresh review, 26 points: display after pause and restart, failed loads, saving, two tabs, quick restarts, licences in the credits, dead settings, double voices, a release check that really tests, lost graphics device.
- [x] Picky new player, 27 points: lessons that can work, truthful trick times, a small lesson card, daylight for practice, readable nights, waterspout, reasons on the results page, advice that fits the purse, text over text at the largest size, rail sides, rain and whiteout, dusk by map, waterfall. Not done: pictures for eyebrows, scars and tattoos.

## Known issues
- The High preset never backs off, so it may fall below 60 on a hot Mac without a fan (PERFORMANCE.md). Automatic is the default and holds 60.
- Safari 26 on macOS 15 has no WebGPU: the game runs there with the older graphics path, without errors, but slowly.
- Storm Front: ramps, rails and mines are hard to see from 60 m, often behind waves.
- After all big prizes are won, average players have 5 to 13 hours left with only small things to buy.
- Small: the tow handle passes through a very small rider in spins; a grass skirt covers the knees when seated; soaked clothes were not looked at; foam patches at the Redrock ramp; thin boat lines break up against bright water; the first boat in the garage froze the page once for 4 s on the older graphics path.
- One start in Brave took 100 s, cause unknown.
- GitHub Pages copy: the ripple fallback without shared memory is untested.
