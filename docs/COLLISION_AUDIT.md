# Collision audit

**Status: done, 28 Dec 2026. All 23 issues fixed, with small leftovers listed at the end.** Tools: `npm run collide` runs everything (about a minute), `node tools/bots/collide.ts [-v] [ramp|rail|solid|world]` drives every pair, `node tools/bots/shapes.ts [-v]` compares colliders with the drawn models, `tools/bots/cost.ts` measures a step.

## The request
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
| Solids that drift: duck, log, catamaran, jet ski, ice floe, container, harbor ferry and others | per map | The same, at the place it is drawn. Never through the boat |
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

(After two corrections to the tool the old solids code scores 3,220: things on the bed are now measured from the bed, not from the moving water, and heights are rounded in the collider's favour.)

Checked and found clean: showpieces and hidden areas (nearest solid part 14.3 m from the line, Redrock), shores and islands (`tools/shore-check.ts`), monster pieces (same shapes as ramps and rails, same faults), falling through the water (never), ramp decks (model and collider within 0.07 m along the middle), events (guarded by a test). Tunnelling: at 0.19 m a step nothing thicker than a rail is skipped; a rail (0.9 m) is crossed in 4 steps at the hardest cut.

Cost of a step before: about 5,000 ns, 40 to 70 bytes.

## Issues

| Id | Vehicle and object | What goes wrong | Cause | Fixed | How to test it yourself |
|---|---|---|---|---|---|
| 1 | Every ride, side of a ramp | Riding into the side lifts the rider onto the top in one step, up to 1.3 m (240 of 324 approaches near the high end) | `surfaceAt` and `rampUnder` treat the ramp as solid up to its edge, with no side wall | yes. Ramps have side walls. Up to 0.25 m you slip up; higher, you are pushed off with a stumble; above about 9 m/s sideways you crash. Storm's wave ramp has soft slopes instead, as drawn | Steer at the side of a ramp gently, then hard |
| 2 | Every ride, take-off with a tight rope | Snaps 0.2 to 0.4 m toward the boat in one step | `launch()` sets `this.stretch = 0` at once | yes. The slack fades over a third of a second | Cut hard, jump at the top of the wake: the board leaves smoothly |
| 3 | Every ride, leaving a ramp over its side | Drops up to 2.4 m to the water in one step | On the water the height is set directly to the surface, with no fall | yes. Leaving the side starts a real fall with the speed you had | Ride up a ramp and steer off its side |
| 4 | Every ride, side of a ramp near its end | Thrown up to 1 m along the rope in one step | Follows from 1: the sudden height shortens the rope's reach | yes. Gone with 1 and 2 | As 1, near the high end |
| 5 | Every ride, flying into a ramp's side below the deck | Lands on top at once, or rises through the deck | Landing test only asks "below the surface", never from which side | yes. The game remembers whether you came from above; from the side it is a wall, and nobody rises through the deck | Jump low toward the side of a ramp |
| 6 | Foil and hover, ramps | Board sinks into the deck (up to 0.4 m), the mast goes through it | Height follows the surface with a lag meant for chop | yes. Foils rise onto their mast at the foot and follow the deck exactly | Ride the hydrofoil up a ramp at speed |
| 7 | Every ride, rail from the water, side-on | Passes straight through (460 of 648; the rest only because they never reach it) | Rails exist only for riders in the air; there is no collision from the water | yes. Rails are solid from the water: they turn you away and you stumble (steer against it to save it) | Steer into the side of a rail |
| 8 | Every ride, rail end-on from the water | Passes through lengthwise under or inside the rail (108 of 108) | As 7 | yes. The front end trips you to one side; met squarely above 17 m/s it stops you | Ride straight at the front end of a rail |
| 9 | Every ride, landing beside or below a rail | Snaps up to 1.1 m sideways and 0.75 m up, through the rail's body | The catch window is a box around the rail, and the pull to the middle takes 0.07 s | yes. On the way down you are steered onto the middle over up to half a second; only contact from above locks on; a hop that is nearly high enough gets there | Jump at a rail and come down half a metre beside its middle |
| 10 | Every ride, last 2 m of a rail | Falls through it | The catch ignores the last 2 m | yes. Holds to the last 15 cm | Land at the very end of a rail |
| 11 | Every ride, long things: log, canoe, container, catamaran, jet ski, dock, wreck | Crash with 0.7 to 1.2 m of air between (log 277 of 486 angled, catamaran every time), and long ends that can be ridden through | Colliders are circles around the middle, the models are long and turned | yes. Every solid has the outline and turn of its model, measured from the model files | Pass a log or catamaran close along its narrow side |
| 12 | Every ride, rounded things: rock, boulder, iceberg, dock | Crash above thin air when jumping close over the edge | One height for the whole circle | yes. The outline is stored at nine heights | Jump over the edge of a rock |
| 13 | Every ride, sandbar, buoy, container, iceberg 0, wreck 0 | Wrong height: you pass through the top (sandbar 0.35 m, drawn 1.0 m) or crash above it | Height table does not match the models, which were rebuilt | yes. Real tops from the models | Jump low over a sandbar on Coral |
| 14 | Every ride, column, wreck 0 | Reach further than the collider (column 1.7 against 0.9 m, wreck 2.7 against 1.9 m) and can be ridden through | As 13 | yes. As 11 | Pass a wreck on Storm very close |
| 15 | Foil, all low things | The mast goes through logs, floes, ducks, rocks | The over-test looks at the board, not at the mast below it | yes. The mast (0.6 m of it) counts | Ride a foil at a log: jump, or it stops you |
| 16 | Heavy rides and shark | A couch or piano (1 m half width) touches only like a pair of skis, so it overlaps what it passes | One body radius, 0.32 m, for all rides | yes. Every class has its own width: couch, piano, bathtub 0.6 m, shark 0.45, others 0.25 to 0.35 | Pass a rock closely on the couch |
| 17 | Drifting things | Turn slowly on the screen while the collider does not know | The turn is made by the drawing code with its own clock | yes. Turn and collider use the same number, tied to the boat's place | Ride at the end of a drifting log |
| 18 | Boats and drifting things | A drifting duck or catamaran cuts 0.1 m into the hull of the duck boat (964 in 25 seeds x 7 maps x 6 km), hydroplane (568), wakeboat and offshore (16) | The drift speed was set for a narrow hull | yes. Drifting things cross fast enough to clear the widest hull | Drive the duck boat on Pine Lake and watch the ducks |
| 19 | Solids in solids | Two obstacles stand inside each other (303) | Only ramps and rails are checked when placing | yes. Placement checks every pair, also with the stretch before, and keeps drifting things out of ramps and rails | Nothing to see any more; `node tools/bots/collide.ts world` |
| 20 | Solids behind a rail | An obstacle stands where you land after the rail (319) | The check stops at the 100 m section it was made in | yes. 25 m behind every rail stay free | Ride rails to the end and land |
| 21 | Every ride, any touch | A light graze at walking speed sideways crashes like a head-on hit, and every crash throws the rider the same way | `fall()` ignores the direction and weight | yes. Light touches knock and wobble you (3.2 m/s, heavy rides more); a real crash throws you by speed, angle and weight | Brush along a container, then ride at it |
| 22 | Falling body | Flies through the rock, ramp or rail it just hit | The ragdoll knows only the water | yes. Body and loose board bounce off solids, ramps and rails and scrape along them | Crash into an iceberg and watch the body |
| 23 | Every ride, near miss reward | "Near" measured from the circle, so given for wide passes of long things and not for close ones | As 11 | yes. Near is the real gap to the outline | Pass a canoe closely along its side |

The rope itself passes through tall things by design: a rope that catches would end runs for something the player cannot see.

## After
| Object | Approaches | Wrong before | Wrong now |
|---|---|---|---|
| Ramps | 2,268 | 529 | 0 |
| Rails (Neon's barge and Sunken's roof added) | 4,320 | 694 of 2,160 | 0 |
| Solids | 22,923 | 3,678 | 98 |
| Boat, placement (25 seeds x 7 maps x 6 km) | | 2,186 | 0 |

- **What the 98 are:** contacts of a few centimetres for a moment (a container's corner, a foil's mast over a duck's head, the edge of a sandbar). Not chased further: tighter outlines would cost more than they show.
- **In the tests:** `tests/collision.test.ts` runs a sample of all of it, checks that no step moves a rider further than his speed allows, and drops a body onto an iceberg.
- **Cost of a step:** 6 to 9 % up, measured side by side with the old code in one process. No new allocation in the step, but for the events.
- **Rope:** still passes through tall things, by design.
- **Hidden rule of thumb:** the autopilot riders learned that rails and ramps are walls, because they used to ride through them.

## Nobody gets through a rail
`node tools/bots/railside.ts`: 9 kinds of rail, 18 rides, slow to top speed, from both sides, on the water and in low air, on the water with the key held toward the rail. 43,740 tries, 0 through. Whoever trips ends on the side he came from, and a falling body cannot slide under. A foil's edge overlaps the drawn rail by up to 0.24 m for a moment. Pictures from the game, two rows per rail (from the left, from the right): `docs/shots/rails/sides.jpg`; in the first Glacier row the rail itself is not drawn yet, because the picture script runs ahead of the browser. The sea monster's back has numbers only, no picture.

## The harbor ferry (added 29 Dec 2026)
Neon Harbor's ferry (`ferry`, 9.4 x 3.5 m, 6.3 m to the masthead) is the longest thing that drifts, so it has rules of its own:
- It lies straight across the river and never turns (`SQUARE` in `src/sim/solid.ts`). Drawing, rider, falling body and the checks use the same place and turn.
- Its outline is a long box with round ends. The ends hold few points, so `shapes.ts --write` trims less there than for other solids.
- It starts slowly from its side and is never more than about 26 m from the boat's line, so it does not touch the quay (at least 6.6 m of water, 400 km checked).
- When the rider arrives, its bow is just over the calm lane: 12.6 m or more are free behind it. It keeps out of the landings of ramps and rails, and only one crosses at a time. About one every two kilometres.
- The coin row beside it lies on the free side and leads round the hull; nothing that can be picked up lies in its way. The three ferries (different name and colours, same outline) take turns by seed.
- The boats never meet it: `node tools/bots/collide.ts world`. The rules are tested in `tests/collision.test.ts`.

## Autopilot rides before and after
Measured before the last two changes (rail sides, trick keys). Median time and score of 40 runs per cell, so single cells swing by a third (160 runs each: Glacier average 160 to 176 s, Sunken average 182 to 177 s).

| Map, rider | Starter gear | Full gear |
|---|---|---|
| pine weak | 132 to 179 s, 11,682 to 13,298 | 100 to 158 s, 36,589 to 47,898 |
| pine average | 175 to 273 s, 30,689 to 38,677 | 201 to 153 s, 164,750 to 114,051 |
| pine strong | 283 to 409 s, 84,698 to 84,737 | 236 to 375 s, 312,375 to 340,745 |
| coral weak | 100 to 182 s, 9,333 to 11,531 | 119 to 156 s, 39,601 to 50,371 |
| coral average | 181 to 238 s, 31,564 to 33,090 | 130 to 169 s, 134,666 to 136,403 |
| coral strong | 231 to 381 s, 74,684 to 74,201 | 136 to 263 s, 177,627 to 240,111 |
| redrock weak | 131 to 137 s, 12,144 to 11,123 | 121 to 136 s, 36,643 to 32,638 |
| redrock average | 141 to 183 s, 31,288 to 26,176 | 128 to 176 s, 97,060 to 102,219 |
| redrock strong | 199 to 296 s, 66,831 to 63,439 | 129 to 225 s, 143,871 to 186,411 |
| neon weak | 135 to 145 s, 11,733 to 12,701 | 148 to 130 s, 43,250 to 38,910 |
| neon average | 142 to 217 s, 29,478 to 31,207 | 148 to 160 s, 128,691 to 99,523 |
| neon strong | 272 to 348 s, 75,755 to 63,060 | 152 to 180 s, 202,845 to 193,961 |
| glacier weak | 87 to 139 s, 7,954 to 10,815 | 95 to 133 s, 28,747 to 31,357 |
| glacier average | 178 to 212 s, 32,515 to 29,789 | 127 to 158 s, 106,279 to 100,406 |
| glacier strong | 227 to 301 s, 75,794 to 61,320 | 125 to 181 s, 225,264 to 181,731 |
| sunken weak | 113 to 138 s, 11,511 to 9,763 | 107 to 153 s, 27,779 to 37,519 |
| sunken average | 211 to 187 s, 33,826 to 27,819 | 141 to 133 s, 121,147 to 92,854 |
| sunken strong | 258 to 258 s, 94,696 to 59,806 | 187 to 141 s, 222,160 to 166,597 |
| storm weak | 106 to 119 s, 10,070 to 10,791 | 100 to 108 s, 36,206 to 33,678 |
| storm average | 158 to 222 s, 29,998 to 25,737 | 123 to 111 s, 75,320 to 68,119 |
| storm strong | 234 to 264 s, 86,598 to 60,460 | 99 to 184 s, 157,408 to 183,823 |

Most rides last longer because crashes in thin air are gone. That is a fault repaired, not a tuning choice.
