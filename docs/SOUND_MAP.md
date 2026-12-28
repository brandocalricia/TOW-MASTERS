# Sound map

Every moment in the game and what is heard. Written by `node tools/audio/map-doc.ts` from `src/audio/soundmap.ts`, the table the game plays from. `tests/soundmap.test.ts` fails when something is missing.

Moments marked `*` are found by the audio code itself. "nothing" is a decision, with its reason.

## Events of the simulation

| Name | When | Heard | Samples |
|---|---|---|---|
| `pop` | Rider pops off the wake | board slaps off the water, a spray of drops, air | slapA, slapB, slapC, slapD, slapE, drop1, drop2, drop3, splashSmall1, splashSmall2, plop1, plop2, plop3, splashMid1, splashMid2, splashMid3 |
| `takeoff` | Rider leaves the water without a jump, or off a ramp | soft air | whAir1, whAir2 |
| `land` | Rider comes down | depends on the ride, see "Rides"; the grade adds its own layer | slapA, slapB, slapC, slapD, slapE, splashBig1, splashBig2, splashBig3 |
| `surface` | A press or butter ends | small splash | splashSmall1, splashSmall2, plop1, plop2, plop3 |
| `railon` | Rider gets onto a rail | depends on the material, see "Rails" | see the section named |
| `railoff` | Rider leaves a rail | a lighter knock of the same material | see the section named |
| `grab` | A hand grabs the board | glove on board | grab1, grab2, grab3 |
| `pass` | The handle goes behind the back | rope swish and a grip | whoosh1, whoosh2, wh2, grab1, grab2, grab3 |
| `sig` | A signature trick starts | a rush of air building | riseAir, whSpin |
| `coin` | A coin is picked up | a coin; each one in a row is a note higher | coinBright |
| `power` | A power-up is picked up | depends on the power-up, see "Power-ups" | see the section named |
| `item` | A collectible is picked up | spray can rattle and a spray | shake, spray |
| `secret` | A hidden area is found | harp notes opening up, then the driver | harpC, riseAir |
| `show` | A showpiece begins | depends on the showpiece, see "Showpieces" | see the section named |
| `near` | An obstacle passes within an arm | a hard, low whoosh past the ear | flyby1, flyby2, whoosh2, wh3 |
| `shield` | The shield saves the rider | the bubble bursts, a knock behind it | balloon, drop1, drop2, drop3, splashMid1, splashMid2, splashMid3 |
| `fall` | The rider falls | depends on what was hit; then flight, a big splash and water over the ears | see the section named |
| `respawn` | Free ride: the rider is back up | water running off | plunge1, plunge2, splashSmall1, splashSmall2, plop1, plop2, plop3 |
| `switch` | The rider turns the board around on the water | short scrub of the board | grab2, cloth1, splashSmall1, plop2 |
| `saved` | A wobble is saved | the rope snaps tight; rider and driver react | creak3, creak1, grab1, grab3, splashSmall1, splashSmall2, plop1, plop2, plop3 |
| `smash` | The mechanical shark eats an obstacle | jaws, splinters, splash | clip, crate, splashMid1, splashMid2, splashMid3 |
| `monster` | The sea monster appears, attacks, leaves | depends on the phase, see "Rare events" | see the section named |

## Landing grades

| Name | When | Heard | Samples |
|---|---|---|---|
| `perfect` | Perfect landing | two bright marimba notes | marimba |
| `clean` | Clean landing | nothing: the landing itself is enough, and it is the most common one |  |
| `sketchy` | Sketchy landing | extra scrub and a messy splash | splashMid3, splashMid1, cloth2 |

## Rides

Played on every landing; the height of the jump is the strength.

| Name | When | Heard | Samples |
|---|---|---|---|
| `ski` | Skis land | two hard slaps, one after the other | slapA, slapB, slapC, slapD, slapE, splashMid1, splashMid2, splashMid3 |
| `board` | Wakeboard lands | flat slap and a sheet of spray | splashMid1, splashMid2, splashMid3, drop1, drop2, drop3 |
| `knee` | Kneeboard lands | low, padded thump | drop1, drop2, drop3, splashMid1, splashMid2, splashMid3 |
| `skate` | Wakeskate lands | shoes on a wooden deck | landWood1, landWood2, splashMid1, splashMid2, splashMid3 |
| `foot` | Bare feet land | wet slaps | slapA, slapB, slapC, slapD, slapE, splashSmall1, splashSmall2 |
| `foil` | Hydrofoil lands | almost nothing: the wing slices in | splashSmall1, plop1, plop3 |
| `hover` | Hoverboard or saucer lands | a cushion of air, no contact | whLow1, whLow2 |
| `heavy` | Couch, piano or bathtub lands | something that should not be out here hits the water | splashBig1, splashBig2, splashBig3, heavy1, heavy2 |
| `shark` | Mechanical shark lands | body slam and a clank inside | splashBig1, splashBig2, splashBig3, gate |

## Extra layer of single rides

| Name | When | Heard | Samples |
|---|---|---|---|
| `couch` | The couch lands | cushions and springs | sofa1, sofa2 |
| `bathtub` | The bathtub lands | ceramic | ceramic |
| `trolley` | The trolley lands | loose metal | cart |
| `piano` | The piano lands, pops, grabs, spins | chords and notes that follow the trick | see the section named |

## Falls

| Name | When | Heard | Samples |
|---|---|---|---|
| `landing` | Fell on landing | nothing: the scream and the big splash carry it; the splash is the punch line |  |
| `solid` | Hit an obstacle | depends on the obstacle, see "Obstacles" | see the section named |
| `wobble` | Lost balance | nothing: the scream and the big splash carry it |  |
| `signature` | Signature trick not finished | nothing: the scream and the big splash carry it |  |
| `rail` | Fell off a rail | one knock of the rail before the splash | hollow1, hollow2, hollow3 |

## Obstacles

| Name | When | Heard | Samples |
|---|---|---|---|
| `buoy` | Hit: buoy | hollow plastic and its bell | hollow1, hollow2, hollow3, drop1, metal2, slapB |
| `log` | Hit: log | dull wood, splinters | wood1, landWood2, twigs, slapB |
| `rock` | Hit: rock | stone | rock1, rock2, drop1, drop2, drop3, slapB |
| `dock` | Hit: dock | planks breaking | crate, wood1, landWood2, twigs, slapB |
| `canoe` | Hit: canoe | hollow hull | hollow2, wood1, slapB |
| `sandbar` | Hit: sandbar | a heavy sack into wet sand | sack1, sack2, cloth2, slapB |
| `catamaran` | Hit: catamaran | fibreglass hull and rattling rigging | hollow1, hollow2, hollow3, drop1, chain, slapB |
| `reefpole` | Hit: reef pole | a wooden pole | wood1, landWood2, twigs, slapB |
| `pillar` | Hit: rock pillar | stone | rock1, rock2, drop1, drop2, drop3, slapB |
| `boulder` | Hit: boulder | stone | rock1, rock2, drop1, drop2, drop3, slapB |
| `container` | Hit: shipping container | a huge steel box | drum1, drum2, heavy1, gate, slapB |
| `channelmark` | Hit: channel marker | steel post and bell | drum1, drum2, heavy1, metal2, slapB |
| `jetski` | Hit: jet ski | plastic hull | hollow1, hollow2, hollow3, drop1, can, slapB |
| `iceberg` | Hit: iceberg | ice cracks | iceA, iceB, iceC, drop1, drop2, drop3, slapB |
| `icefloe` | Hit: ice floe | ice cracks | iceA, iceB, iceC, drop1, drop2, drop3, slapB |
| `column` | Hit: stone column | stone | rock1, rock2, drop1, drop2, drop3, slapB |
| `statue` | Hit: statue | stone, a chip falls | rock1, rock2, drop1, drop2, drop3, ceramic, slapB |
| `tree` | Hit: tree | wood and branches | wood1, landWood2, twigs, treefall, slapB |
| `wreck` | Hit: wreck | rotten planks and iron | crate, drum1, slapB |
| `mine` | Hit: old mine | it goes off, comically large | explode1, splashBig3, explodeFar, slapB |
| `spout` | Hit: water spout | swallowed by wind and water | whLow1, splashBig1, splashBig2, splashBig3, slapB |
| `duck` | Hit: giant rubber duck | one enormous squeak | squeak1, squeak2, squeak3, slapB |
| `monster` | Hit: sea monster | wet flesh and a growl | sack1, growl, slapB |

## Ramps

| Name | When | Heard | Samples |
|---|---|---|---|
| `wood` | Up a wooden ramp | planks under the board | rampWood |
| `slider` | Up an inflatable slider | wet rubber | rampRubber |
| `rockramp` | Up a rock ledge | board on stone | rampStone |
| `steel` | Up a steel ramp | board on steel plate | rampMetal |
| `ice` | Up an ice ramp | edge on ice | rampIce |
| `stairs` | Up drowned stairs | rattling over steps | rampStone |
| `wave` | Up a wave face | only a rush of water | plunge1, plunge2 |
| `monster` | Up the monster's back | wet hide | rampRubber |

## Rails

A knock when the rider gets on, a loop of the material while sliding, a lighter knock when leaving.

| Name | When | Heard | Samples |
|---|---|---|---|
| `lograil` | Slide on a log | wood on wood, low (loop) | landWood1, landWood2, wood1 |
| `pontoon` | Slide on a pontoon | hollow plastic drums (loop) | hollow1, hollow2, hollow3 |
| `archrail` | Slide on a stone arch | board on sandstone (loop) | rock1, rock2 |
| `barge` | Slide on a barge edge | steel, ringing (loop) | drum1, drum2, metalDrop |
| `icerail` | Slide on an ice ridge | edge scraping ice (loop) | iceA, iceB, iceC |
| `roof` | Slide on a drowned roof | rattling tiles (loop) | ceramic |
| `mast` | Slide on a lost mast | old wet timber (loop) | wood1, landWood1 |
| `monster` | Slide along the monster | slick hide (loop) | sack1, sack2 |

## Power-ups

| Name | When | Heard | Samples |
|---|---|---|---|
| `magnet on` | Coin magnet starts | a clank and a hum of small coins | clip, coinsFloor |
| `magnet off` | Coin magnet ends | one coin drops | coinCup |
| `boost on` | Super pop starts | something ignites | fireWhoosh, rocket |
| `boost off` | Super pop ends | it fizzles out | sizzle |
| `slowmo on` | Slow motion pick-up starts | a tape machine slows; music and world go dull | tapeStop, suck |
| `slowmo off` | Slow motion pick-up ends | the tape comes back up to speed | scratch1, whoosh2 |
| `shield on` | Shield bubble appears | a big soft bubble | mouthPop, plop2 |
| `shield off` | Shield bubble used up | nothing: the shield event already bursts it |  |

## Game moments

Played with `audio.cue(name, strength 0..1, pan -1..1)`.

| Name | When | Heard | Samples |
|---|---|---|---|
| `step` | * Combo multiplier goes up | a marimba note, one step higher each time | marimba |
| `bank` | * Combo is banked | a short run of marimba notes up to the tonic, more for a bigger combo | marimba, coinsFloor |
| `lost` | * Combo is lost | a record scratch | scratch1 |
| `flowfull` | * Flow meter is full | a cymbal swells and the music opens up | riseCymbal, marimba |
| `wobble` | * The rider starts to wobble | the board chatters | landWood1, hollow2, splashSmall2, plop1 |
| `wake` | * The board crosses the wake | a small slap and spray | splashSmall1, splashSmall2, plop1, plop2, plop3, slapC |
| `turn` | * Half a turn in the air | one swish per half turn, faster turns are higher | whoosh1, whoosh2, whoosh3, wh1, wh2, wh3, wh4 |
| `kick` | * Wide-angle kick on a big pop | a deep push of air under the pop | whLow2 |
| `slowin` | * Live slow motion begins at the top of a big trick | the world is sucked in and goes dull | suck |
| `slowout` | * Slow motion snaps back | a hard whoosh back to full speed | whoosh3, wh2, whLow1 |
| `siglanded` | * A signature trick is landed | orchestra drum, crowd if one is near | bigdrum1, bigdrum2, gong |
| `splash` | * The rider hits the water after a fall | the biggest splash in the game, then water over the ears | splashBig1, splashBig2, splashBig3, heavy1, heavy2, slapA, splashMid1, splashMid2, splashMid3, splashSmall1, splashSmall2, plop1, plop2, plop3 |
| `replayin` | Replay starts | a tape deck: button, whirr | deckButton, tapeRoll |
| `replayout` | Replay ends | tape stops | tapeStop, deckButton |
| `countdown` | Countdown: 3, 2, 1 | drum sticks | stickHit |
| `go` | Countdown: go | both sticks and a crash of air | stickHit, riseCymbal |
| `runstart` | A run begins | the rope comes tight, then the driver | creak1, creak2, creak3, grab1, grab2, plunge1 |
| `record` | Personal best passed during a run | big drum and a cheer, then the driver | bigdrum1, cheer2 |
| `goal` | A goal is finished | sticker slap, spray, two notes | stampA, spray, marimba |
| `tutorialstep` | A tutorial step works | marker tick and two notes | tickWood, marimba |
| `tutorialdone` | The tutorial is finished | crowd, popper | balloon, mouthPop, cheer1 |
| `tally` | Results: numbers count up | one mechanical counter tick per line, not per digit | tickKey |
| `stamp` | Results: the stamp | rubber stamp on paper | stampA, stampB, stampC, drop2 |
| `payout` | Results: Tow Bucks paid out | cash register | register |
| `mapopen` | A new map opens | big paper rip, cheer | paperRip, cheer3 |
| `cheer` | People on shore see a big trick | cheer and clapping, by distance | cheer1, cheer2, cheer3, applause1, applause2 |
| `ooh` | People on shore see a wipeout | a gasp, then a laugh | gasp, crowdLaugh |
| `photo` | Photo or thumbnail taken | camera shutter | shutter |

## Showpieces

| Name | When | Heard | Samples |
|---|---|---|---|
| `waterfall` | Pine Hollow: The Ledge | the roar of the falls grows and passes (loop) | splashBig2 |
| `dolphins` | Coral Cay: Dolphin Escort | clicks and whistles, bodies leaving and entering the water | dolphin1, splashMid1, splashMid2, splashMid3, dolphin2 |
| `slot` | Redrock Run: The Slot | wind squeezed between the walls; every sound echoes harder (loop) | whLow2 |
| `bridge` | Neon Harbor: Bridge Cable | the cable sings, traffic overhead | gate, horn2 |
| `calving` | Glacier Fjord: The Calving | cracks, a long roar, the wave | iceA, ice, explodeFar, splashBig3, thunderFar |
| `cathedral` | Sunken City: Drowned Cathedral | one old bell under the vault | churchBell |
| `rogue` | Storm Front: Rogue Wave | a wall of water, thunder behind it | whLow1, splashBig1, splashBig3, thunder3 |

## Rare events and the sea monster

`audio.cue('event:<id>')`; the monster phases come from the simulation.

| Name | When | Heard | Samples |
|---|---|---|---|
| `meteors` | Falling Stars | far, soft whooshes overhead | flyby1, flyby2, explodeFar |
| `breach` | The Big Splash | whale song, then tons of water | whale, splashBig3, bigdrum2, splashBig1 |
| `saucer` | Unregistered Vehicle | an engine from somewhere else | ufo |
| `ghostship` | The Pale Lady | timbers, a bell nobody rings | shipCreak, churchBell, swingCreak1, wolf |
| `glowtide` | Living Light | high soft harp notes in the spray | harpC |
| `lanterns` | Festival of Wishes | a crowd far off, small fires lifting | fireWhoosh, cheer1, applause1 |
| `drones` | Swarm Theatre | hundreds of small rotors | drones |
| `jellies` | The Rising | slow bubbles, low harp | plop1, harpC, plop3 |
| `leviathan` | Old Hollowback is near | something breathes under the boat | growl, bigdrum1 |
| `monster:tease` | Sea monster: shadow and ripples | a growl under water, the birds stop | growl, shipCreak |
| `monster:chase` | Sea monster: it rises | a roar over the whole river, tons of water | roar, splashBig3, bigdrum1, bigdrum2 |
| `monster:roar` | Sea monster: again during the chase | a shorter roar | roar, roar2 |
| `monster:end` | Sea monster: it dives | a last low call and a splash | growl, splashBig1 |

## Along the shore

`audio.near(kind, metres, pan)`, called every frame while within reach.

| Name | When | Heard | Samples |
|---|---|---|---|
| `campfire` | A campfire near the water | crackling (loop) |  |
| `bar` | A bar or cafe on the shore | people talking, glasses (loop) |  |
| `crowd` | People on a jetty or beach | people talking; they cheer a big trick (loop) |  |
| `market` | Market stalls | people talking (loop) |  |
| `waterfall` | Falling water | roar (loop) |  |
| `moored` | Moored boats and docks | wood and rope creaking | swingCreak1, swingCreak2, shipCreak |
| `flags` | Flags and sails | cloth in the wind | flag |
| `gull` | Gulls overhead | a single call | gullCall1, gullCall2 |
| `duck` | Ducks take off | quacks | quack1, quack2 |
| `seal` | Seals on the ice | barks | seal1, seal2 |
| `whale` | A whale in the distance | song | whale |
| `owl` | An owl at night | hoots | owl |
| `wolf` | Far wolves on the fjord at night | a howl | wolf |
| `eagle` | A bird of prey over the canyon | a cry | eagle |
| `horn` | Ships in the harbor and at sea | a horn | horn2 |
| `fireflies` | Fireflies | nothing: they make no sound; the crickets of the place cover them |  |
| `fishshadows` | Fish under the board | nothing: under water and silent |  |
| `lamps` | Lamps, windows, neon signs | nothing: too far to be heard over a boat engine |  |

## Weather

| Name | When | Heard | Samples |
|---|---|---|---|
| `clear` | Clear | nothing: the ambience of the map is the sound |  |
| `rain` | Rain | rain on water (loop) |  |
| `sunshower` | Sun shower | light rain (loop) |  |
| `downpour` | Downpour | heavy rain, thunder (loop) |  |
| `mist` | Mist | nothing: mist is quiet; the driver may remark on it |  |
| `fog` | Fog | nothing: fog is quiet; ship horns are heard more |  |
| `haze` | Haze | nothing: no sound of its own |  |
| `swell` | Swell | more hull slaps and louder water (loop) |  |
| `dust` | Dust | harder wind (loop) |  |
| `drylightning` | Dry lightning | thunder after the flash | thunder1, thunder2, thunder3 |
| `snow` | Snow | soft wind (loop) |  |
| `whiteout` | Whiteout | howling wind (loop) |  |
| `storm` | Storm | sea, wind, rain, thunder (loop) |  |
| `squall` | Squall | heavy rain, wind, thunder (loop) |  |
| `eye` | The eye | the storm falls silent, a few gulls (loop) |  |
| `lightning` | A lightning strike, audio.thunder(near) | a crack when it is close, a rumble when it is far, delayed by distance | thunder1, thunder2, thunder3 |

## Menus

`audio.ui(name)`.

| Name | When | Heard | Samples |
|---|---|---|---|
| `move` | Focus moves to another button | the edge of a sticker | tickWood |
| `ok` | A button is pressed | a cap clicks on | penCap, drop3 |
| `back` | One level back | paper flicked away | paperFlick |
| `buy` | Something is bought | cash register and a sticker slapped on | register, stampA |
| `deny` | Not possible: too expensive, locked | two dull knocks | knock |
| `unlock` | Something new is unlocked | spray and three rising notes | spray, marimba |
| `tick` | A slider or a number moves | counter tick | tickKey |
| `stamp` | Screen wipe, a stamp lands | rubber stamp | stampA, stampB, stampC |
| `toggle` | A switch is flipped | light switch | switchSmall, switchWall |
| `slider` | A slider is dragged | one dial click per step | dial |
| `tab` | Another tab | a page turns | page |
| `open` | A panel opens | paper pulled out | paperRip |
| `close` | A panel closes | paper crumpled | paperBall |
| `equip` | Gear is put on | a clip snaps shut | clip, zip |
| `type` | A key is remapped or a code typed | one key | tickKey |
| `paint` | A colour or sticker is chosen | a short spray | spray |
| `pin` | A trick is pinned to the screen | a sticker pressed on | stampB |
| `error` | A save could not be read | a buzzer | buzz |

## Loops that follow the game

| What | How |
|---|---|
| engine | one recorded engine per boat; speed sets the pitch, rope pull sets the effort, distance dulls it |
| wind | recorded wind, louder and higher with speed and in the air |
| rush | recorded river water under the board, gone in the air, almost gone on a foil |
| hiss | spray thrown by the edge |
| press | the board pushed deeper in a press or butter |
| wash | propeller wash behind the boat |
| rail | material of the rail under the board |
| hum | jet foil, hoverboard, saucer and shark motors |
| cart | the trolley rattles whenever it is on water |
| rope | creaks when the pull is strong |
| hull | the boat meets a wave |
| ambience | recorded places by map, hour and weather |
| echo | canyon, harbor, ice and vault echoes |
| under | after a fall everything is dull until the rider surfaces |
| music | dull under water, in slow motion and in the pause menu; opens up with Flow; steps back for the driver |

## Silent on purpose

| What | How |
|---|---|
| mouse hover | the focus sound would chatter as the pointer crosses the menu; only keyboard focus and clicks sound |
| score counting up in the HUD | the bank sound marks it once |
| subtitles | they repeat a voice |
| now playing pop-up | the song itself is the sound |
| HUD fades | no cause to hear |
| loading bar | the music carries it |
| scrolling lists | continuous motion |
| time of day jump | the ambience changes under it |
| edging and carving | a loop that follows the edge, not an event |
| clean landing | the landing itself |
