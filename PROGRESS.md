# Progress

## Now (29 Dec 2026, 05:40)
Live: everything up to the picky new player's round. All seven maps, 18 rides, 7 boats, 299 songs, the rider maker, lessons and menus run together; 310 unit tests and every browser check pass, and the public link loads without console errors.

Being measured: whether Automatic, the default level, holds 60 pictures a second in one ten-minute ride on a hot Mac without a fan.

## Next
Ten-minute rides on all seven maps for `docs/perf.json`, the rest of PERFORMANCE.md, README pictures, Safari timing on a quiet Mac, `npm run verify:release`, final report.

## Extra wishes from the owner (all must be in the finished game)
Playtest of 28 Dec, first in line:
  - [x] Rails are solid from the side.
  - [x] The scenery is right from the first picture of every run.
  - [ ] No lag: a cool Mac holds 60 on High; when hot, see PERFORMANCE.md. Under load a key now shows after about 30 ms instead of 110 to 127.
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
- High falls below 60 on a hot Mac without a fan (PERFORMANCE.md).
- Safari 26 on macOS 15 has no WebGPU: the game runs there with the older graphics path, without errors, but slowly.
- Storm Front: ramps, rails and mines are hard to see from 60 m, often behind waves.
- After all big prizes are won, average players have 5 to 13 hours left with only small things to buy.
- Small: the tow handle passes through a very small rider in spins; a grass skirt covers the knees when seated; soaked clothes were not looked at; foam patches at the Redrock ramp; thin boat lines break up against bright water; the first boat in the garage froze the page once for 4 s on the older graphics path.
- One start in Brave took 100 s, cause unknown.
- GitHub Pages copy: the ripple fallback without shared memory is untested.
