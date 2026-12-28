# Collision audit

**Status: steps 1 and 2 done, fixes under way.** Tools: `node tools/bots/collide.ts [-v] [ramp|rail|solid|world]` drives every pair, `node tools/bots/shapes.ts [-v]` compares colliders with the drawn models, `tools/bots/cost.ts` measures a step.

## The request, word for word
> Audit and fix the collision physics across the ENTIRE game: every vehicle, rider, mode, map, obstacle, and surface. I've seen clipping through rails and ramps when jumping onto them, but treat those as examples and assume there are more problems I haven't noticed.
>
> 1. Inventory: go through the code and list every vehicle and every object or surface that can collide, and how each combination should interact.
> 2. Audit: test each combination and log every issue before changing anything: clipping, tunneling at speed, jitter, sticking, missing or mismatched colliders, wrong bounces, invisible walls, falling through the world.
> 3. Find root causes: check collider shapes vs. visible meshes, physics timestep, collision layers, and any code that sets position directly and bypasses physics. Prefer shared fixes that cover every vehicle over one-off patches.
> 4. Fix detection: accurate colliders everywhere, plus continuous collision detection or swept checks for anything fast.
> 5. Fix response: realistic momentum, friction, bounce, and rotation, based on each vehicle's weight and shape. Ramps launch based on speed and slope. Rails lock on smoothly, slide along their length, and release cleanly. Landings and crashes react to speed and angle.
> 6. Verify: retest every combination at low, normal, and max speed, from straight, angled, and off-center approaches. Add automated tests where practical so these bugs don't come back.
>
> Work in small commits, one system at a time. Keep the frame rate and the rest of the game feel unchanged. When done, give me a list of every issue found, its cause, whether it's fixed, and simple steps to test it myself.

## Inventory
The simulation runs at a fixed 120 steps a second, so at top speed (23 m/s) a rider moves 0.19 m a step. Free Ride, the tutorial, the Trick Book demo and normal runs all use the same code (`src/sim/rider.ts`); a replay plays back recorded positions and has no physics of its own. So one fix reaches every mode.

**Rides, by class.** ski: wood skis, slalom, trick skis. board: beginner board, pro board. knee: kneeboard. skate: wakeskate, trolley. foot: barefoot. foil: hydrofoil, race foil, jet foil (0.75 m of mast under the board). hover: hoverboard, saucer. heavy: couch, piano, bathtub. shark. Every class meets every object below.

| Object | Where | How it should behave |
|---|---|---|
| Water, wake, swell | all maps | Carries the rider; never falls through |
| Ramp, small, big and showpiece (6.5 x 4.4 x 1.6, 8.5 x 4.4 x 2.3, 9 x 6 x 2.6 m), and the monster's back | all maps | Ride up from the foot, thrown off the end by speed and slope; the side is a wall: low part steps up, otherwise glance or crash by speed and angle; riding off the side drops, not snaps |
| Rail, 16 to 34 m, 0.95 to 1.4 m high (own skin per map, cable, monster) | all maps | From above: locks on smoothly, slides the whole length, lets go at the end. From the water: its side turns you away or trips you, its end stops you |
| Solids that stand: buoy, log, rock, dock, canoe, sandbar, pillar, boulder, container, channel mark, reef pole, iceberg, ice floe, column, statue, tree, wreck, mine, spout | per map | Hit what you see, miss what you do not see. Head-on crash, graze along the side glances. Can be jumped if you are above its real top |
| Solids that drift: duck, log, catamaran, jet ski, ice floe, container and others | per map | The same, at the place it is drawn. Never through the boat |
| Hover and heavy and shark specials | all | Hover glides over low things, couch, piano, bathtub and shark smash small things |
| Showpieces, hidden areas, guides, shores, islands, bed | all maps | Stay outside 14.2 m from the boat's line, so nobody can reach them |
| Events (whale, sea monster's leaps, wildlife) | all maps | Picture only, kept off the rider's path by `src/render/eventPaths.ts` and its test |
| Boats: skiff, bowrider, eighties, wakeboat, offshore, hydroplane, duck boat | all maps | Follow the line; nothing may stand or drift through the hull |
| Rope (tight, slack) | all | Holds the distance; no snap when it changes |
| Falling body and loose board | all maps | Bounce off the thing that was hit, not pass through it |

## What the audit measured before any change
27,351 approaches: 9 ride classes x low 9.5, normal 14.5, top 23 m/s x straight, off centre, angled, from the side, from the air, on every solid of every map in all 3 versions.

| Object | Approaches | With something wrong |
|---|---|---|
| Ramps | 2,268 | 529 |
| Rails | 2,160 | 694 |
| Solids | 22,923 | 3,678 |

Checked and found clean: showpieces and hidden areas (nearest solid part 14.3 m from the line, Redrock), shores and islands (`tools/shore-check.ts`), monster pieces (same shapes as ramps and rails, same faults), falling through the water (never), ramp decks (model and collider within 0.07 m along the middle), events (guarded by a test). Tunnelling: at 0.19 m a step nothing thicker than a rail is skipped; a rail (0.9 m) is crossed in 4 steps at the hardest cut.

Cost of a step before: about 5,000 ns, 40 to 70 bytes.

## Issues

| Id | Vehicle and object | What goes wrong | Cause | Fixed | How to test it yourself |
|---|---|---|---|---|---|
| 1 | Every ride, side of a ramp | Riding into the side lifts the rider onto the top in one step, up to 1.3 m (240 of 324 approaches near the high end) | `surfaceAt` and `rampUnder` treat the ramp as solid up to its edge, with no side wall | no | Aim at the side of a ramp instead of its foot |
| 2 | Every ride, take-off with a tight rope | Snaps 0.2 to 0.4 m toward the boat in one step | `launch()` sets `this.stretch = 0` at once | no | Cut hard, jump at the top of the wake, watch the board at take-off |
| 3 | Every ride, leaving a ramp over its side | Drops up to 2.4 m to the water in one step | On the water the height is set directly to the surface, with no fall | no | Ride up a ramp and steer off its side |
| 4 | Every ride, side of a ramp near its end | Thrown up to 1 m along the rope in one step | Follows from 1: the sudden height shortens the rope's reach | no | As 1, near the high end |
| 5 | Every ride, flying into a ramp's side below the deck | Lands on top at once, or rises through the deck | Landing test only asks "below the surface", never from which side | no | Jump low toward the side of a ramp |
| 6 | Foil and hover, ramps | Board sinks into the deck (up to 0.4 m), the mast goes through it | Height follows the surface with a lag meant for chop | no | Ride a foil up a ramp at speed |
| 7 | Every ride, rail from the water, side-on | Passes straight through (460 of 648; the rest only because they never reach it) | Rails exist only for riders in the air; there is no collision from the water | no | Steer through a rail |
| 8 | Every ride, rail end-on from the water | Passes through lengthwise under or inside the rail (108 of 108) | As 7 | no | Ride straight at the front end of a rail |
| 9 | Every ride, landing beside or below a rail | Snaps up to 1.1 m sideways and 0.75 m up, through the rail's body | The catch window is a box around the rail, and the pull to the middle takes 0.07 s | no | Jump at a rail and come down half a metre beside it |
| 10 | Every ride, last 2 m of a rail | Falls through it | The catch ignores the last 2 m | no | Land at the very end of a rail |
| 11 | Every ride, long things: log, canoe, container, catamaran, jet ski, dock, wreck | Crash with 0.7 to 1.2 m of air between (log 277 of 486 angled, catamaran every time), and long ends that can be ridden through | Colliders are circles around the middle, the models are long and turned | no | Pass a log or catamaran close along its narrow side |
| 12 | Every ride, rounded things: rock, boulder, iceberg, dock | Crash above thin air when jumping close over the edge | One height for the whole circle | no | Jump over the edge of a rock |
| 13 | Every ride, sandbar, buoy, container, iceberg 0, wreck 0 | Wrong height: you pass through the top (sandbar 0.35 m, drawn 1.0 m) or crash above it | Height table does not match the models, which were rebuilt | no | Jump over a sandbar low |
| 14 | Every ride, column, wreck 0 | Reach further than the collider (column 1.7 against 0.9 m, wreck 2.7 against 1.9 m) and can be ridden through | As 13 | no | Pass a storm wreck very close |
| 15 | Foil, all low things | The mast goes through logs, floes, ducks, rocks | The over-test looks at the board, not at the mast below it | no | Ride a foil over a log |
| 16 | Heavy rides and shark | A couch or piano (1 m half width) touches only like a pair of skis, so it overlaps what it passes | One body radius, 0.32 m, for all rides | no | Pass a rock closely on the couch |
| 17 | Drifting things | Turn slowly on the screen while the collider does not know | The turn is made by the drawing code with its own clock | no | Watch a drifting log, then ride at its end |
| 18 | Boats and drifting things | A drifting duck or catamaran cuts 0.1 m into the hull of the duck boat (964 in 25 seeds x 7 maps x 6 km), hydroplane (568), wakeboat and offshore (16) | The drift speed was set for a narrow hull | no | Drive the duck boat on Pine Lake and look at ducks crossing behind it |
| 19 | Solids in solids | Two obstacles stand inside each other (303) | Only ramps and rails are checked when placing | no | Hard to find by hand: Pine Lake, a log and a buoy in one place |
| 20 | Solids behind a rail | An obstacle stands where you land after the rail (319) | The check stops at the 100 m section it was made in | no | Ride many rails to the end |
| 21 | Every ride, any touch | A light graze at walking speed sideways crashes like a head-on hit, and every crash throws the rider the same way | `fall()` ignores the direction and weight | no | Brush along the side of a container |
| 22 | Falling body | Flies through the rock, ramp or rail it just hit | The ragdoll knows only the water | no | Crash into an iceberg and watch the body |
| 23 | Every ride, near miss reward | "Near" measured from the circle, so given for wide passes of long things and not for close ones | As 11 | no | Pass a canoe closely along its side |

The rope itself passes through tall things by design: a rope that catches would end runs for something the player cannot see.
