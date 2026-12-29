# Parked

Things that do not meet the bar yet, each with its numbers, what was tried and what to try next. `npm run verify:release` accepts a failing check only if its [id] stands here; at the moment that is [first-trick].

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

## [first-trick] The first trick within 60 seconds, for everyone
- **Measured:** clumsy robots need 36 s in the middle for the first clean landing and 44 s for the first grab, spin or flip, but 2 of 30 and 6 of 30 rides took 60 to 69 s (docs/FEEL.md).
- **Tried:** nothing yet; it was measured for the first time.
- **Next:** in the first lesson "Steer", accept 3.5 m instead of 4.5 m to each side, or show which side is still missing.

## Small things in the picture
- The tow handle passes through a very small rider in spins. A grass skirt covers the knees when seated. Eleven of 792 pairs of trick and ride brush the ride for a few frames. The inner hem of the shorts is ragged on the heaviest bodies. The first boat in the garage froze the page once for 4 s on the older graphics path.
- **Next:** each needs work on the model itself; none of them stops a ride.
