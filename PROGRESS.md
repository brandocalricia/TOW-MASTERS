# Progress

## Now (30 Dec 2026)
Riding online is built: accounts without email, friends, messages, parties with a code or link, finding opponents, three modes, solo or two against two, bots for free places, map votes, watching, boards, dares, ghost riders, live table, pay, four outfits that can only be won online, block and report. The server works out every ride itself; pages that agree with it are never corrected (docs/MULTIPLAYER.md, DECISIONS.md 31 to 36).

Checked: four riders at once at 150 ms, all three modes, Safari, a restart of the server in the middle of a ride, a pulled cable, hostile messages, the seams between riding alone and together. The server was reviewed three times and the game's side once by fresh eyes; what they found is fixed.

Not checked: real players in different places, more than a handful of people at once, the free plan's limit in real use (measured from the messages: about 28 room hours a day).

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
- Money that grows with maps and sponsors: about 31 hours in all, no wait over 90 minutes (100 careers checked).
- Real songs by real artists only, in a player with playlists and an exact queue.
- Collisions follow what is drawn (docs/COLLISION_AUDIT.md).

- 299 songs by 186 artists in six genres (surf, punk, hip-hop, rock, reggae, house), 862 MB.

## Reviews, 29 Dec
- [x] Fresh review, 26 points: display after pause and restart, failed loads, saving, two tabs, quick restarts, licences in the credits, dead settings, double voices, a release check that really tests, lost graphics device.
- [x] Picky new player, 27 points: lessons that can work, truthful trick times, a small lesson card, daylight for practice, readable nights, waterspout, reasons on the results page, advice that fits the purse, text over text at the largest size, rail sides, rain and whiteout, dusk by map, waterfall. Not done: pictures for eyebrows, scars and tattoos.

## Windows, 31 Dec
- [x] Extreme preset, a starter for Windows on the fast chip, all checks runnable on Windows (DECISIONS.md W1 to W6).
- [x] Any frame rate limit, play modes, a graphics test that ends with a real ride (W7 to W11).
- [x] Sharper picture, balance meter, and six rounds of play by simulated players with everything serious they found repaired (W12 to W41).
- [x] Controllers (Xbox, PlayStation) in every menu and while riding, Quit Game, riding online from the Windows starter, shortcut (W42 to W46).
- [ ] Ten-minute rides on the Windows laptop: Pine measured (PERFORMANCE.md), the other six maps not.

## Known issues
What falls short of the bar, with numbers and the next step, is in PARKED.md. In short:
- The High preset never backs off, so it may fall below 60 on a hot Mac without a fan (PERFORMANCE.md). Automatic is the default and held 60 in the ten-minute rides.
- Safari 26 on macOS 15 has no WebGPU: the game runs there with the older graphics path, without errors, but slowly.
- Weak players (about 43 hours) still wait longer than 90 minutes at times; the 90-minute rule is checked for average players only.
- 59 of 246445 pictures in the ten-minute rides came late (2 to 15 on each map); the average is 60 a second everywhere.
- Small: the tow handle passes through a very small rider in spins; a grass skirt covers the knees when seated; some tricks brush the ride for a few frames; the shorts have a ragged inner hem on the heaviest bodies; faces with the darkest skins sink into shadow in the studio; soaked clothes were not looked at; foam patches at the Redrock ramp; thin boat lines break up against bright water; the first boat in the garage froze the page once for 4 s on the older graphics path.
- One start in Brave took 100 s, cause unknown.
- The backup copy on GitHub Pages: the water's ripples work without shared memory. Opened and ridden once on 30 December 2026 without console errors; ready after 17 s, slower than the main link. Riding online from there is set up but was not tried.
