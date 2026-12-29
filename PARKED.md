# Parked

Things that do not meet the bar yet, each with its numbers, what was tried and what to try next. `npm run verify:release` accepts a failing check only if its [id] stands here, in square brackets. At the moment none does.

## High falls below 60 pictures a second on a hot Mac without a fan
- **Measured:** about 47 a second after ten minutes of rain on Pine Hollow (21.2 ms per picture). Automatic, the default, holds 58 to 59 on all maps, which is accepted (DECISIONS.md 27). A warm chip needs 14.7 to 16.2 ms for a picture on High (PERFORMANCE.md), so there is no room for heat.
- **Tried:** a smaller inner picture in small steps, mirror, sky and far shadows drawn less often, a lighter level after a hot ride (with a floor, because Low gained almost nothing), a shorter picture queue, shaders prepared in the menu, buffers no longer sent again for every picture.
- **Next:** the water on Storm Front (3.7 ms, budget 3.0) and sun rays with fog in rain (1.7 ms) are the largest single costs.

## 60 pictures a second without one late picture
- **Measured:** 1.4 to 2.6 % of the pictures in the ten-minute rides came one screen beat late, on every map. The spec asked for none.
- **Tried:** the same as above. The rest has no single cause; part of it is other programs on the Mac.
- **Next:** measure on a Mac with a fan, to tell the game's share from the heat.

## Safari on macOS 15
- **Measured:** about 47 pictures a second in a short ride, ready after 13.4 s, no errors. Safari 26 there has no WebGPU, so the older graphics path is used.
- **Tried:** nothing special for it; Automatic lowers the picture as everywhere.
- **Next:** macOS with WebGPU in Safari, or a lighter first level for the older path.

## One start in Brave took 100 seconds
- **Measured:** once. Normal starts take 5 to 14 s. Not seen again.
- **Tried:** Brave hides what the computer can do, so the game starts on High there. The cause of the slow start was not found.
- **Next:** `node tests/browser/firstkey.ts <port> brave 10` counts the time to the title over ten fresh starts; when it happens again, note `longPieces` and `title` of that line.

## The first trick within 60 seconds, for everyone
- **Measured:** 24 clumsy robots need 37 s in the middle for the first clean landing and 44 s for the first grab, spin or flip, but 2 and 3 of them took 64 to 69 s (docs/FEEL.md). The line `first-trick` of the release check fails because of this, and it is not accepted here: that is a decision to make, not a measuring error.
- **Tried:** nothing in the game yet; it was measured for the first time.
- **Next:** in the first lesson "Steer", accept 3.5 m instead of 4.5 m to each side, or show which side is still missing. To live with it instead, put the id in square brackets into this heading.

## Dawn and dusk are often darker than night
- **Measured:** average brightness of the pictures, 0 to 255, against the night of the same map. Dawn: Pine 31 against 40, Redrock 50/60, Neon 54/84, Sunken 74/77, Storm 44/60. Dusk: Coral 47/55, Redrock 55/60, Neon 74/84, Sunken 45/77, Storm 48/60. A rider in dark clothes barely stands out in dawn on Pine and Redrock and in dusk on Redrock. Coins, rails and the boat stay clear.
- **Tried:** nothing yet. The release check prints these as a note and does not fail for them.
- **Next:** more light from the sky at the two hours in `src/data/daylight.ts`, or the lamps on earlier and off later; then `node tools/checks/pictures.ts <port> hours`.

## Weak players wait longer for something new
- **Measured:** a weak robot's career takes about 43 hours, with a new thing every 45 to 47 minutes; single waits are longer than 90 minutes (`npm run economy`).
- **Tried:** prizes for time on the water instead of tricks and distance (DECISIONS.md 41); that holds for average players at every pay from 90 to 100 %.
- **Next:** a few more prizes for time early in a career.

## The backup copy on GitHub Pages was not opened itself
- **Measured:** `node tools/checks/plainhost.ts <port>` passes on this computer with a host that behaves the same (no special headers, so no shared memory). The page itself was not tested.
- **Tried:** the water's ripples work without shared memory.
- **Next:** open the page after the next release and ride once.

## Small things in the picture
Seen by eye, so without a number where none is given.
- The tow handle passes through a very small rider in spins. A grass skirt covers the knees when seated. Eleven of 792 pairs of trick and ride brush the ride for a few frames. The inner hem of the shorts is ragged on the heaviest bodies. On the two darkest skins the face sinks into shadow under the studio lamps.
- Foam comes in patches at the Redrock ramp. Thin lines of the boat break up against bright water.
- The first boat in the garage froze the page once for 4 s on the older graphics path.
- Not looked at yet: clothes that are soaked.
- **Tried:** nothing noted.
- **Next:** the first group needs work on the model itself, foam and boat lines work in the water and boat materials; soaked clothes need a close look in rain. None of them stops a ride.
