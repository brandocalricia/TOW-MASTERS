# Parked

Things that do not meet the bar yet, each with its numbers, what was tried and what to try next. `npm run verify:release` accepts a failing check only if its [id] stands here, in square brackets. At the moment none does.

## High falls below 60 pictures a second on a hot Mac without a fan
- **Measured:** about 47 a second after ten minutes of rain on Pine Hollow (21.2 ms per picture). That was an earlier version; High was not ridden for ten minutes again. Automatic, the default, holds 60 on all maps on a quiet Mac. A warm chip needs 14.7 to 16.2 ms for a picture on High (PERFORMANCE.md), so there is no room for heat.
- **Tried:** a smaller inner picture in small steps, mirror, sky and far shadows drawn less often, a lighter level after a hot ride (with a floor, because Low gained almost nothing), a shorter picture queue, shaders prepared in the menu, buffers no longer sent again for every picture.
- **Next:** the water on Storm Front (3.7 ms, budget 3.0) and sun rays with fog in rain (1.7 ms) are the largest single costs.

## 60 pictures a second without one late picture
- **Measured:** 59 of 246445 pictures in the ten-minute rides came late, 2 to 15 on each map; the longest stop was 35.3 ms. The average is 60 on every map. The spec asked for no late picture at all.
- **Tried:** the same as above. What is left has no single cause that was found.
- **Next:** measure on a Mac with a fan, to tell the game's share from the rest.

## Safari on macOS 15
- **Measured:** about 47 pictures a second in a short ride, ready after 13.4 s, no errors. Safari 26 there has no WebGPU, so the older graphics path is used.
- **Tried:** nothing special for it; Automatic lowers the picture as everywhere.
- **Next:** macOS with WebGPU in Safari, or a lighter first level for the older path.

## One start in Brave took 100 seconds
- **Measured:** once. Normal starts take 5 to 14 s. Not seen again.
- **Tried:** Brave hides what the computer can do, so the game starts on High there. The cause of the slow start was not found.
- **Next:** `node tests/browser/firstkey.ts <port> brave 10` counts the time to the title over ten fresh starts; when it happens again, note `longPieces` and `title` of that line.

## Weak players wait longer for something new
- **Measured:** a weak robot's career takes about 43 hours, with a new thing every 45 to 47 minutes; single waits are longer than 90 minutes (`npm run economy`).
- **Tried:** prizes for time on the water instead of tricks and distance (DECISIONS.md 41); that holds for average players at every pay from 90 to 100 %.
- **Next:** a few more prizes for time early in a career.

## Small stops in the menus on the Windows laptop [response]
- **Measured:** every menu answers within 4 to 50 ms (middle value), but the page stands still for 51 to about 100 ms (goal 50) when the next piece or boat shows in the garage, a piece is put on, and the Character page, the Trick Book or its next trick opens. The first boat once took 710 ms.
- **Tried:** nothing yet; no such stop was noted on the Mac.
- **Next:** build those models in smaller parts, or before the page opens.

## Rare short stops on the RTX
- **Measured:** in 45 seconds on Extreme one to three waits of 60 to 90 ms. In a three-minute ride on Pine two of about 70 ms, both in the first 15 seconds, then single pictures 24 to 43 ms after the one before.
- **Tried:** a log of everything built on the chip (nothing new at those moments) and a trace of the browser: its graphics process stands still, the game's own work takes about 10 ms.
- **Next:** the same in a visible window, and with another driver version.

## Small things in the picture
Seen by eye, so without a number where none is given.
- The tow handle passes through a very small rider in spins. A grass skirt covers the knees when seated. Eleven of 792 pairs of trick and ride brush the ride for a few frames. The inner hem of the shorts is ragged on the heaviest bodies. On the two darkest skins the face sinks into shadow under the studio lamps.
- Foam comes in patches at the Redrock ramp. Thin lines of the boat break up against bright water.
- The first boat in the garage froze the page once for 4 s on the older graphics path.
- Not looked at yet: clothes that are soaked.
- **Tried:** nothing noted.
- **Next:** the first group needs work on the model itself, foam and boat lines work in the water and boat materials; soaked clothes need a close look in rain. None of them stops a ride.

## Small things from the player tests on the Windows laptop
Left over from six rounds of simulated players; none of them stops a ride.
- Picture: neon signs mirror weakly; tree tops fray far away; costumes look a little paler on the garage stage than outside; hydrofoil mast and wings stay bright under water; a few hems and hoods have jagged edges; some neck chains sink into thick vests.
- Hair close up: the High Top is streaky below, Skin Fade shows no fade, Cornrows are a few thick bars, Bald on Top has stiff sides.
- Water: near foam looks stamped, bright leaf scraps lie on the water of Sunken City at noon, spray beside the board is two round puffs, and low afternoon sun still makes one third of Neon's water almost white on some courses. From high up the far sea in the storm is a second, lighter strip.
- Garage: the first skis stand edge-on, couch and duck first show their backs, the trolley hangs tipped.
- A hidden place found in Free Ride pays its goal only at the start of the next paid ride, and no page says so. Arrow Down leaves the Settings search and clears it. Under a tie at the start the board in the ride and the results may count places differently.
- Names of riders may cover each other for a moment, mostly at the start line.
- "Longest air" also counts a shaky landing. Trick Book and lesson card may name slightly different hold times.
- Not tried: audible sound, a visible window, ten-minute rides on maps other than Pine Hollow.
- **Tried:** everything larger is repaired (DECISIONS.md W12 to W41).
- **Next:** hems and hoods, which need work on the clothes themselves.

## Controllers
- Tested with a simulated controller only. Not tried: a real one over cable or Bluetooth, how the vibration feels, and a PlayStation controller in a browser that does not know its layout (Firefox).
- A browser lets sound out only after a key or a click, a controller does not count. The game says so once. The Windows starter has no such limit.
