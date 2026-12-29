# Sound map

Every moment in the game and what is heard. Written by `node tools/audio/map-doc.ts` from `src/audio/soundmap.ts`, the table the game plays from. `tests/soundmap.test.ts` fails when something is missing.

Moments marked `*` are found by the audio code itself. "nothing" is a decision, with its reason.

## Events of the simulation

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `pop` | Rider pops off the wake | board slaps off the water, a spray of drops, air | slapA, slapB, slapC, slapD, slapE, drop1, drop2, drop3, splashSmall1, splashSmall2, plop1, plop2, plop3, splashMid1, splashMid2, splashMid3 | effects |
| `takeoff` | Rider leaves the water without a jump, or off a ramp | soft air | whAir1, whAir2 | effects |
| `land` | Rider comes down | depends on the ride, see "Rides"; the grade adds its own layer | slapA, slapB, slapC, slapD, slapE, splashBig1, splashBig2, splashBig3 | effects |
| `surface` | A press or butter ends | small splash | splashSmall1, splashSmall2, plop1, plop2, plop3, slapA, slapB, slapC, slapD, slapE | effects |
| `railon` | Rider gets onto a rail | depends on the material, see "Rails" | see the section named | effects |
| `railoff` | Rider leaves a rail | a lighter knock of the same material | see the section named | effects |
| `grab` | A hand grabs the board | glove on board | grab1, grab2, grab3 | effects |
| `pass` | The handle goes behind the back | rope swish and a grip | whoosh1, whoosh2, wh2, grab1, grab2, grab3 | effects |
| `sig` | A signature trick starts | a rush of air building | riseAir, whSpin | effects |
| `coin` | A coin is picked up | a coin; each one in a row is a note higher | coinBright | reward |
| `power` | A power-up is picked up | depends on the power-up, see "Power-ups" | see the section named | reward |
| `item` | A collectible is picked up | spray can rattle and a spray | shake, spray | reward |
| `secret` | A hidden area is found | harp notes opening up, then the driver | harpC, riseAir | reward |
| `show` | A showpiece begins | depends on the showpiece, see "Showpieces" | see the section named | effects |
| `near` | An obstacle passes within an arm | a hard, low whoosh past the ear | flyby1, flyby2, whoosh2, wh3 | effects |
| `nosig` | The signature key is pressed before the Flow meter is full | a short, dull knock | hollow1, hollow2 | effects |
| `bump` | The rider brushes along something and stumbles | one dull knock and a scrub of the board | drop1, drop2, drop3, grab2, cloth1, splashSmall1, splashSmall2, plop1, plop2, plop3 | effects |
| `shield` | The shield saves the rider | the bubble bursts, a knock behind it | balloon, drop1, drop2, drop3, splashMid1, splashMid2, splashMid3 | effects |
| `fall` | The rider falls | depends on what was hit; then flight, a big splash and water over the ears | see the section named | effects |
| `respawn` | Free ride: the rider is back up | water running off | plunge1, plunge2, splashSmall1, splashSmall2, plop1, plop2, plop3 | effects |
| `switch` | The rider turns the board around on the water | short scrub of the board | grab2, cloth1, splashSmall1, plop2 | effects |
| `saved` | A wobble is saved | the rope snaps tight; rider and driver react | creak3, creak1, grab1, grab3, splashSmall1, splashSmall2, plop1, plop2, plop3 | effects |
| `smash` | The mechanical shark eats an obstacle | jaws, splinters, splash | clip, crate, splashMid1, splashMid2, splashMid3 | effects |
| `monster` | The sea monster appears, attacks, leaves | depends on the phase, see "Rare events" | see the section named | effects |

## Landing grades

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `perfect` | Perfect landing | two bright marimba notes | marimba | reward |
| `clean` | Clean landing | nothing: the landing itself is enough, and it is the most common one |  | effects |
| `sketchy` | Sketchy landing | extra scrub and a messy splash | splashMid3, splashMid1, cloth2 | effects |

## Rides

Played on every landing; the height of the jump is the strength.

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `ski` | Skis land | two hard slaps, one after the other | slapA, slapB, slapC, slapD, slapE, splashMid1, splashMid2, splashMid3 | effects |
| `board` | Wakeboard lands | flat slap and a sheet of spray | splashMid1, splashMid2, splashMid3, drop1, drop2, drop3 | effects |
| `knee` | Kneeboard lands | low, padded thump | drop1, drop2, drop3, splashMid1, splashMid2, splashMid3 | effects |
| `skate` | Wakeskate lands | shoes on a wooden deck | landWood1, landWood2, splashMid1, splashMid2, splashMid3 | effects |
| `foot` | Bare feet land | wet slaps | slapA, slapB, slapC, slapD, slapE, splashSmall1, splashSmall2 | effects |
| `foil` | Hydrofoil lands | almost nothing: the wing slices in | splashSmall1, plop1, plop3 | effects |
| `hover` | Hoverboard or saucer lands | a cushion of air, no contact | whLow1, whLow2 | effects |
| `heavy` | Couch, piano or bathtub lands | something that should not be out here hits the water | splashBig1, splashBig2, splashBig3, heavy1, heavy2 | effects |
| `shark` | Mechanical shark lands | body slam and a clank inside | splashBig1, splashBig2, splashBig3, gate | effects |

## Extra layer of single rides

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `couch` | The couch lands | cushions and springs | sofa1, sofa2 | effects |
| `bathtub` | The bathtub lands | ceramic | ceramic | effects |
| `trolley` | The trolley lands | loose metal | cart | effects |
| `piano` | The piano lands, pops, grabs, spins | chords and notes that follow the trick | see the section named | effects |

## Falls

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `landing` | Fell on landing | nothing: the scream and the big splash carry it; the splash is the punch line |  | effects |
| `solid` | Hit an obstacle | depends on the obstacle, see "Obstacles" | see the section named | effects |
| `wobble` | Lost balance | nothing: the scream and the big splash carry it |  | effects |
| `signature` | Signature trick not finished | nothing: the scream and the big splash carry it |  | effects |
| `rail` | Fell off a rail | one knock of the rail before the splash | hollow1, hollow2, hollow3 | effects |

## Obstacles

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `buoy` | Hit: buoy | hollow plastic and its bell | hollow1, hollow2, hollow3, drop1, metal2, slapB | effects |
| `log` | Hit: log | dull wood, splinters | wood1, landWood2, twigs, slapB | effects |
| `rock` | Hit: rock | stone | rock1, rock2, drop1, drop2, drop3, slapB | effects |
| `dock` | Hit: dock | planks breaking | crate, wood1, landWood2, twigs, slapB | effects |
| `canoe` | Hit: canoe | hollow hull | hollow2, wood1, slapB | effects |
| `sandbar` | Hit: sandbar | a heavy sack into wet sand | sack1, sack2, cloth2, slapB | effects |
| `catamaran` | Hit: catamaran | fibreglass hull and rattling rigging | hollow1, hollow2, hollow3, drop1, chain, slapB | effects |
| `reefpole` | Hit: reef pole | a wooden pole | wood1, landWood2, twigs, slapB | effects |
| `pillar` | Hit: rock pillar | stone | rock1, rock2, drop1, drop2, drop3, slapB | effects |
| `boulder` | Hit: boulder | stone | rock1, rock2, drop1, drop2, drop3, slapB | effects |
| `container` | Hit: shipping container | a huge steel box | drum1, drum2, heavy1, gate, slapB | effects |
| `channelmark` | Hit: channel marker | steel post and bell | drum1, drum2, heavy1, metal2, slapB | effects |
| `jetski` | Hit: jet ski | plastic hull | hollow1, hollow2, hollow3, drop1, can, slapB | effects |
| `iceberg` | Hit: iceberg | ice cracks | iceA, iceB, iceC, drop1, drop2, drop3, slapB | effects |
| `icefloe` | Hit: ice floe | ice cracks | iceA, iceB, iceC, drop1, drop2, drop3, slapB | effects |
| `column` | Hit: stone column | stone | rock1, rock2, drop1, drop2, drop3, slapB | effects |
| `statue` | Hit: statue | stone, a chip falls | rock1, rock2, drop1, drop2, drop3, ceramic, slapB | effects |
| `tree` | Hit: tree | wood and branches | wood1, landWood2, twigs, treefall, slapB | effects |
| `wreck` | Hit: wreck | rotten planks and iron | crate, drum1, slapB | effects |
| `mine` | Hit: old mine | it goes off, comically large | explode1, splashBig3, explodeFar, slapB | effects |
| `spout` | Hit: water spout | swallowed by wind and water | whLow1, splashBig1, splashBig2, splashBig3, slapB | effects |
| `duck` | Hit: giant rubber duck | one enormous squeak | squeak1, squeak2, squeak3, slapB | effects |
| `ferry` | Hit: harbor ferry | a big hollow steel hull and its rail | drum1, drum2, heavy1, gate, chain, slapB | effects |
| `monster` | Hit: sea monster | wet flesh and a growl | sack1, growl, slapB | effects |

## Ramps

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `wood` | Up a wooden ramp | planks under the board | rampWood | effects |
| `slider` | Up an inflatable slider | wet rubber | rampRubber | effects |
| `rockramp` | Up a rock ledge | board on stone | rampStone | effects |
| `steel` | Up a steel ramp | board on steel plate | rampMetal | effects |
| `ice` | Up an ice ramp | edge on ice | rampIce | effects |
| `stairs` | Up drowned stairs | rattling over steps | rampStone | effects |
| `wave` | Up a wave face | only a rush of water | plunge1, plunge2 | effects |
| `monster` | Up the monster's back | wet hide | rampRubber | effects |

## Rails

A knock when the rider gets on, a loop of the material while sliding, a lighter knock when leaving.

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `cable` | Slide on the hanging cable | thin steel, singing (loop) | metalDrop | effects |
| `lograil` | Slide on a log | wood on wood, low (loop) | landWood1, landWood2, wood1 | effects |
| `pontoon` | Slide on a pontoon | hollow plastic drums (loop) | hollow1, hollow2, hollow3 | effects |
| `archrail` | Slide on a stone arch | board on sandstone (loop) | rock1, rock2 | effects |
| `barge` | Slide on a barge edge | steel, ringing (loop) | drum1, drum2, metalDrop | effects |
| `icerail` | Slide on an ice ridge | edge scraping ice (loop) | iceA, iceB, iceC | effects |
| `roof` | Slide on a drowned roof | rattling tiles (loop) | ceramic | effects |
| `mast` | Slide on a lost mast | old wet timber (loop) | wood1, landWood1 | effects |
| `monster` | Slide along the monster | slick hide (loop) | sack1, sack2 | effects |

## Power-ups

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `magnet on` | Coin magnet starts | a clank and a hum of small coins | clip, coinsFloor | reward |
| `magnet off` | Coin magnet ends | one coin drops | coinCup | reward |
| `boost on` | Score boost starts | something ignites | fireWhoosh, rocket | reward |
| `boost off` | Score boost ends | it fizzles out | sizzle | reward |
| `slowmo on` | Slow motion pick-up starts | a tape machine slows; music and world go dull | tapeStop, suck | reward |
| `slowmo off` | Slow motion pick-up ends | the tape comes back up to speed | scratch1, whoosh2 | reward |
| `shield on` | Shield bubble appears | a big soft bubble | mouthPop, plop2 | reward |
| `shield off` | Shield bubble used up | nothing: the shield event already bursts it |  | reward |

## Game moments

Played with `audio.cue(name, strength 0..1, pan -1..1)`.

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `step` | * Combo multiplier goes up | a marimba note, one step higher each time | marimba | reward |
| `bank` | * Combo is banked | a short run of marimba notes up to the tonic, more for a bigger combo | marimba, coinsFloor | reward |
| `lost` | * Combo is lost | a record scratch | scratch1 | reward |
| `flowfull` | * Flow meter is full | a cymbal swells and the music opens up | riseCymbal, marimba | reward |
| `wobble` | * The rider starts to wobble | the board chatters | landWood1, hollow2, splashSmall2, plop1 | effects |
| `wake` | * The board crosses the wake | a small slap and spray | splashSmall1, splashSmall2, plop1, plop2, plop3, slapC | effects |
| `turn` | * Half a turn in the air | one swish per half turn, faster turns are higher | whoosh1, whoosh2, whoosh3, wh1, wh2, wh3, wh4 | effects |
| `kick` | * Wide-angle kick on a big pop | a deep push of air under the pop | whLow2 | effects |
| `slowin` | * Live slow motion begins at the top of a big trick | the world is sucked in and goes dull | suck | effects |
| `slowout` | * Slow motion snaps back | a hard whoosh back to full speed | whoosh3, wh2, wh4, whLow1, whLow2 | effects |
| `siglanded` | * A signature trick is landed | orchestra drum, crowd if one is near | bigdrum1, bigdrum2, gong | reward |
| `splash` | * The rider hits the water after a fall | the biggest splash in the game, then water over the ears | splashBig1, splashBig2, splashBig3, heavy1, heavy2, slapA, splashMid1, splashMid2, splashMid3, splashSmall1, splashSmall2, plop1, plop2, plop3 | effects |
| `replayin` | Replay starts | a tape deck: button, whirr | deckButton, tapeRoll | menu |
| `replayout` | Replay ends | tape stops | tapeStop, deckButton | menu |
| `countdown` | Countdown: 3, 2, 1 | drum sticks | stickHit | menu |
| `go` | Countdown: go | both sticks and a crash of air | stickHit, riseCymbal | menu |
| `runstart` | A run begins | the rope comes tight, then the driver | creak1, creak2, creak3, grab1, grab2, plunge1 | effects |
| `record` | Personal best passed during a run | big drum and a cheer, then the driver | bigdrum1, cheer2 | reward |
| `goal` | A goal is finished | sticker slap, spray, two notes | stampA, spray, marimba | reward |
| `tutorialstep` | A tutorial step works | marker tick and two notes | tickWood, marimba | reward |
| `tutorialdone` | The tutorial is finished | crowd, popper | balloon, mouthPop, cheer1 | reward |
| `tally` | Results: numbers count up | one mechanical counter tick per line, not per digit | tickKey | menu |
| `stamp` | Results: the stamp | rubber stamp on paper | stampA, stampB, stampC, drop2 | menu |
| `payout` | Results: Tow Bucks paid out | cash register | register | reward |
| `mapopen` | A new map opens | big paper rip, cheer | paperRip, cheer3 | reward |
| `cheer` | People on shore see a big trick | cheer and clapping, by distance | cheer1, cheer2, cheer3, applause1, applause2 | ambience |
| `ooh` | People on shore see a wipeout | a gasp, then a laugh | gasp, crowdLaugh | ambience |
| `photo` | Photo or thumbnail taken | camera shutter | shutter | menu |

## Showpieces

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `waterfall` | Pine Hollow: The Ledge | the roar of the falls grows and passes (loop) | splashBig2 | ambience |
| `dolphins` | Coral Cay: Dolphin Escort | clicks and whistles, bodies leaving and entering the water | dolphin1, splashMid1, splashMid2, splashMid3, dolphin2 | ambience |
| `slot` | Redrock Run: The Slot | wind squeezed between the walls; every sound echoes harder (loop) | whLow2 | ambience |
| `bridge` | Neon Harbor: Bridge Cable | the cable sings, traffic overhead | gate, horn2 | ambience |
| `calving` | Glacier Fjord: The Calving | cracks, a long roar, the wave | iceA, ice, explodeFar, splashBig3, thunderFar | ambience |
| `cathedral` | Sunken City: Drowned Cathedral | one old bell under the vault | churchBell | ambience |
| `rogue` | Storm Front: Rogue Wave | a wall of water, thunder behind it | whLow1, splashBig1, splashBig3, thunder3 | ambience |

## Rare events and the sea monster

`audio.cue('event:<id>')`; the monster phases come from the simulation.

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `meteors` | Falling Stars | far, soft whooshes overhead | flyby1, flyby2, explodeFar | ambience |
| `breach` | The Big Splash | whale song, then tons of water | whale, splashBig3, bigdrum2, splashBig1 | ambience |
| `saucer` | Unregistered Vehicle | an engine from somewhere else | ufo | ambience |
| `ghostship` | The Pale Lady | timbers, a bell nobody rings | shipCreak, churchBell, swingCreak1, wolf | ambience |
| `glowtide` | Living Light | high soft harp notes in the spray | harpC | ambience |
| `lanterns` | Festival of Wishes | a crowd far off, small fires lifting | fireWhoosh, cheer1, applause1 | ambience |
| `drones` | Swarm Theatre | hundreds of small rotors | drones | ambience |
| `jellies` | The Rising | slow bubbles, low harp | plop1, harpC, plop3 | ambience |
| `leviathan` | Old Hollowback is near | something breathes under the boat | growl, bigdrum1 | ambience |
| `monster:tease` | Sea monster: shadow and ripples | a growl under water, the birds stop | growl, shipCreak | ambience |
| `monster:chase` | Sea monster: it rises | a roar over the whole river, tons of water | roar, splashBig3, bigdrum1, bigdrum2 | ambience |
| `monster:roar` | Sea monster: again during the chase | a shorter roar | roar, roar2 | ambience |
| `monster:end` | Sea monster: it dives | a last low call and a splash | growl, splashBig1 | ambience |

## Along the shore

`audio.near(kind, metres, pan)`, called every frame while within reach.

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `campfire` | A campfire near the water | crackling (loop) |  | ambience |
| `bar` | A bar or cafe on the shore | people talking, glasses (loop) |  | ambience |
| `crowd` | People on a jetty or beach | people talking; they cheer a big trick (loop) |  | ambience |
| `market` | Market stalls | people talking (loop) |  | ambience |
| `waterfall` | Falling water | roar (loop) |  | ambience |
| `moored` | Moored boats and docks | wood and rope creaking | swingCreak1, swingCreak2, shipCreak | ambience |
| `flags` | Flags and sails | cloth in the wind | flag | ambience |
| `gull` | Gulls overhead | a single call | gullCall1, gullCall2 | ambience |
| `duck` | Ducks take off | quacks | quack1, quack2 | ambience |
| `seal` | Seals on the ice | barks | seal1, seal2 | ambience |
| `whale` | A whale in the distance | song | whale | ambience |
| `owl` | An owl at night | hoots | owl | ambience |
| `wolf` | Far wolves on the fjord at night | a howl | wolf | ambience |
| `eagle` | A bird of prey over the canyon | a cry | eagle | ambience |
| `horn` | Ships in the harbor and at sea | a horn | horn2 | ambience |
| `fireflies` | Fireflies | nothing: they make no sound; the crickets of the place cover them |  | ambience |
| `fishshadows` | Fish under the board | nothing: under water and silent |  | ambience |
| `lamps` | Lamps, windows, neon signs | nothing: too far to be heard over a boat engine |  | ambience |

## Weather

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `clear` | Clear | nothing: the ambience of the map is the sound |  | ambience |
| `rain` | Rain | rain on water (loop) |  | ambience |
| `sunshower` | Sun shower | light rain (loop) |  | ambience |
| `downpour` | Downpour | heavy rain, thunder (loop) |  | ambience |
| `mist` | Mist | nothing: mist is quiet; the driver may remark on it |  | ambience |
| `fog` | Fog | nothing: fog is quiet; ship horns are heard more |  | ambience |
| `haze` | Haze | nothing: no sound of its own |  | ambience |
| `swell` | Swell | more hull slaps and louder water (loop) |  | ambience |
| `dust` | Dust | harder wind (loop) |  | ambience |
| `drylightning` | Dry lightning | thunder after the flash | thunder1, thunder2, thunder3 | ambience |
| `snow` | Snow | soft wind (loop) |  | ambience |
| `whiteout` | Whiteout | howling wind (loop) |  | ambience |
| `storm` | Storm | sea, wind, rain, thunder (loop) |  | ambience |
| `squall` | Squall | heavy rain, wind, thunder (loop) |  | ambience |
| `eye` | The eye | the storm falls silent, a few gulls (loop) |  | ambience |
| `lightning` | A lightning strike, audio.thunder(near) | a crack when it is close, a rumble when it is far, delayed by distance | thunder1, thunder2, thunder3 | ambience |

## Menus

`audio.ui(name)`.

| Name | When | Heard | Samples | Channel |
|---|---|---|---|---|
| `move` | Focus moves to another button | the edge of a sticker | tickWood | menu |
| `ok` | A button is pressed | a cap clicks on | penCap, drop3 | menu |
| `back` | One level back | paper flicked away | paperFlick | menu |
| `buy` | Something is bought | cash register and a sticker slapped on | register, stampA | menu |
| `deny` | Not possible: too expensive, locked | two dull knocks | knock | menu |
| `unlock` | Something new is unlocked | spray and three rising notes | spray, marimba | reward |
| `tick` | A slider or a number moves | counter tick | tickKey | menu |
| `stamp` | Screen wipe, a stamp lands | rubber stamp | stampA, stampB, stampC | menu |
| `toggle` | A switch is flipped | light switch | switchSmall, switchWall | menu |
| `slider` | A slider is dragged | one dial click per step | dial | menu |
| `tab` | Another tab | a page turns | page | menu |
| `open` | A panel opens | paper pulled out | paperRip | menu |
| `close` | A panel closes | paper crumpled | paperBall | menu |
| `equip` | Gear is put on | a clip snaps shut | clip, zip | menu |
| `type` | A key is remapped or a code typed | one key | tickKey | menu |
| `paint` | A colour or sticker is chosen | a short spray | spray | menu |
| `pin` | A trick is pinned to the screen | a sticker pressed on | stampB | menu |
| `error` | A save could not be read | a buzzer | buzz | menu |

## Loops that follow the game

| What | How |
|---|---|
| engine | one recorded engine per boat; speed sets the pitch, rope pull sets the effort, distance dulls it (engine) |
| wind | recorded wind, louder and higher with speed and in the air (effects) |
| rush | recorded river water under the board, gone in the air, almost gone on a foil (effects) |
| hiss | spray thrown by the edge (effects) |
| press | the board pushed deeper in a press or butter (effects) |
| wash | propeller wash behind the boat (engine) |
| rail | material of the rail under the board (effects) |
| hum | jet foil, hoverboard, saucer and shark motors (effects) |
| cart | the trolley rattles whenever it is on water (effects) |
| rope | creaks when the pull is strong (effects) |
| hull | the boat meets a wave (engine) |
| ambience | recorded places by map, hour and weather (ambience) |
| echo | canyon, harbor, ice and vault echoes (effects) |
| under | after a fall everything is dull until the rider surfaces (effects) |
| music | dull under water, in slow motion and in the pause menu; opens up with Flow; steps back for the driver (music) |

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

## What the listening tool heard

Tool: earshot (two audio models, run on this Mac, nothing uploaded). z of 2.5 and more means it is heard as what it should be; "sounds real" of 0.77 and more means a recording, 0.17 and less means made by code. The tool hears single sounds well; very short clicks and thuds it mostly cannot name, whatever their source.

Before: 78 sounds, 54 heard as intended, 40 sounding recorded, 29 sounding synthetic (all engines, clicks, thuds, creaks, chimes and piano were computed). Now: 209 sounds, 152 heard as intended, 192 sounding recorded, 0 sounding synthetic.

| Sample | Should be | Match z | Sounds real | Closest to | Note |
|---|---|---|---|---|---|
| applause1 | applause | 4.2 | 0.92 | applause, celebratory and joyful music |  |
| applause2 | applause | 4.2 | 0.94 | applause, a crowd cheering |  |
| balloon | a balloon bursting | 2.1 | 0.92 | a box lid closing, a snare hit |  |
| bigdrum1 | a big bass drum hit | 3.5 | 0.80 | a big drum hit, a deep cinematic boom |  |
| bigdrum2 | a big bass drum hit | 3.5 | 0.85 | a big drum hit, a deep cinematic boom |  |
| buzz | an error buzzer | 3.1 | 0.48 | an error buzz, a record scratch |  |
| can | an empty can dropping | 4.3 | 0.99 | a triangle hit, a snare hit |  |
| cart | a shopping cart rattling | 3.3 | 0.98 | an old typewriter, coins dropping |  |
| ceramic | a ceramic plate | 1.8 | 0.96 | ice cubes in a glass, a triangle hit |  |
| chain | a chain rattling | 3.2 | 0.75 | coins dropping, dominoes falling |  |
| cheer1 | a crowd cheering | 4.0 | 0.87 | applause, a crowd cheering |  |
| cheer2 | a crowd cheering | 4.1 | 0.95 | applause, a crowd cheering |  |
| cheer3 | a crowd cheering | 2.5 | 0.99 | applause, celebratory and joyful music |  |
| churchBell | a church bell tolling | 4.1 | 0.97 | church bells, bells |  |
| clip | a small mechanical click | 2.5 | 0.97 | a ratchet clicking, a pen click |  |
| cloth1 | cloth rustling | 2.0 | 0.93 | a fast whoosh, a whip pan transition |  |
| cloth2 | cloth rustling | 2.3 | 0.95 | a body falling on the ground, cloth whipping through the air |  |
| coinBright | a coin pickup | 3.7 | 0.83 | a success chime, a triangle hit |  |
| coinCup | a coin dropped in a cup | 4.6 | 0.85 | ice cubes in a glass, a triangle hit |  |
| coinsFloor | coins falling on the floor | 4.8 | 0.68 | coins dropping, dominoes falling |  |
| crate | a wooden crate breaking | 4.0 | 0.96 | a snare hit, a snare roll |  |
| creak1 | a rope creaking | 2.1 | 0.72 | a body falling on the ground, a record scratch |  |
| creak2 | a rope creaking | 2.7 | 0.93 | a record scratch, a body falling on the ground |  |
| creak3 | a rope creaking | 2.3 | 0.97 | a rubber stretch, a squishy wet squelch |  |
| creak4 | a rope creaking | 2.3 | 0.82 | a record scratch, a rubber stretch |  |
| crowdLaugh | a group of people laughing | 4.3 | 0.99 | children laughing, people laughing |  |
| deckButton | a small mechanical click | 1.5 | 0.90 | ice cubes in a glass, a wooden block hit |  |
| dial | a dial clicking | 0.3 | 0.97 | a triangle hit, a snare hit |  |
| dolphin1 | a dolphin clicking and whistling | 2.3 | 1.00 | people laughing, children laughing |  |
| dolphin2 | a dolphin clicking and whistling | 2.4 | 1.00 | a balloon squeak, a finger squeaking on glass |  |
| drones | drones flying | 2.8 | 0.69 | a bee flying by, insects buzzing |  |
| drop1 | a dull thud | 1.4 | 0.84 | a punchy impact hit, a fast whoosh |  |
| drop2 | a dull thud | 1.3 | 0.79 | a punchy impact hit, a fast whoosh |  |
| drop3 | a dull thud | 1.5 | 0.89 | a punchy impact hit, a punchy kick drum pattern |  |
| drum1 | a hit on a steel drum brake | 1.0 | 0.97 | a kalimba note, a triangle hit |  |
| drum2 | a hit on a steel drum brake | 1.4 | 0.96 | a snare hit, a triangle hit |  |
| eagle | an eagle screeching | 3.7 | 0.94 | a balloon squeak, a cat meowing |  |
| explode1 | an explosion | 3.8 | 0.99 | an explosion, fireworks exploding |  |
| explodeFar | a distant explosion | 2.1 | 0.66 | an explosion, being underwater |  |
| fireWhoosh | fire igniting with a whoosh | 2.4 | 0.96 | a fast whoosh, a swoosh passing by |  |
| flag | a flag in the wind | 3.3 | 0.71 | bubbles underwater, a record scratch |  |
| flyby1 | something flying past fast | 2.4 | 0.98 | a fast whoosh, a swoosh passing by |  |
| flyby2 | something flying past fast | 1.5 | 0.74 | a fast whoosh, a sustained glass harp tone |  |
| gasp | a gasp | 4.6 | 0.99 | a punchy impact hit, crisp hi-hats |  |
| gate | a metal gate slamming | 3.1 | 0.90 | a snare roll, a cymbal roll |  |
| gong | a gong | 3.3 | 0.54 | a sustained glass harp tone, a cymbal roll |  |
| grab1 | hand grabbing leather | 1.3 | 0.98 | a box lid closing, a snare hit |  |
| grab2 | hand grabbing leather | 1.6 | 0.98 | a quick swipe, a snare hit |  |
| grab3 | hand grabbing leather | 1.2 | 0.98 | a box lid closing, a snare hit |  |
| growl | a monster growl | 5.5 | 0.94 | a cow mooing, bubbles underwater |  |
| gullCall1 | a seagull call | 4.7 | 0.93 | a finger squeaking on glass, a record scratch |  |
| gullCall2 | a seagull call | 4.9 | 0.95 | a balloon squeak, a finger squeaking on glass |  |
| harpC | a harp note | 3.6 | 0.98 | a sustained glass harp tone, pizzicato strings |  |
| heavy1 | a heavy object dropping on the floor | 1.4 | 0.93 | a snare hit, a snare roll |  |
| heavy2 | a heavy object dropping on the floor | 3.4 | 0.99 | a door slam, a big drum hit |  |
| hollow1 | a hollow wooden knock | 3.6 | 0.94 | a wooden block hit, a wooden knock |  |
| hollow2 | a hollow wooden knock | 3.5 | 0.92 | a wooden block hit, a snare hit |  |
| hollow3 | a hollow wooden knock | 3.0 | 0.98 | a wooden block hit, a wooden knock |  |
| horn2 | a ship horn | 3.3 | 0.98 | a cow mooing, a phone vibration buzz |  |
| ice | ice cracking | 4.0 | 0.94 | walking through dry leaves, paper rustling |  |
| iceA | ice cracking | 4.5 | 0.96 | ice cubes in a glass, lego bricks clicking |  |
| iceB | ice cracking | 4.3 | 0.99 | a squishy wet squelch, ice cubes in a glass |  |
| iceC | ice cracking | 4.5 | 0.96 | a squishy wet squelch, ice cubes in a glass |  |
| knock | knocking on a door | 3.1 | 0.95 | a wooden block hit, a single mechanical keyboard key press |  |
| landWood1 | feet landing on a wooden floor | 3.7 | 0.93 | a snare hit, a box lid closing |  |
| landWood2 | feet landing on a wooden floor | 3.6 | 0.93 | a punchy impact hit, a snare hit |  |
| marimba | a marimba note | 5.3 | 0.71 | a kalimba note, a marimba |  |
| metal2 | an anvil hit | 5.0 | 0.89 | a triangle hit, a glass ting |  |
| metalDrop | metal dropping on the floor | 3.7 | 0.96 | a snare hit, a triangle hit |  |
| mouthPop | a mouth pop | 4.5 | 0.89 | a mouth pop, a cork pop |  |
| owl | an owl hooting | 3.8 | 0.96 | a balloon squeak, a cat meowing |  |
| page | turning a page | 3.2 | 0.98 | a squishy wet squelch, crisp hi-hats |  |
| paperBall | crumpling paper | 5.5 | 0.92 | paper rustling, a squishy wet squelch |  |
| paperFlick | flicking paper | 1.6 | 0.98 | a squishy wet squelch, a quick swipe |  |
| paperRip | ripping paper | 4.9 | 0.99 | a quick swipe, a record scratch |  |
| penCap | a small mechanical click | 2.7 | 0.98 | a soft key release click, a pen click |  |
| piano36 | a grand piano note | 2.8 | 0.94 | solo piano music, a sustained glass harp tone |  |
| piano43 | a grand piano note | 3.1 | 0.98 | solo piano music, a sustained glass harp tone |  |
| piano48 | a grand piano note | 2.9 | 0.95 | a sustained glass harp tone, a kalimba note |  |
| piano53 | a grand piano note | 2.9 | 0.95 | solo piano music, a success chime |  |
| piano57 | a grand piano note | 3.2 | 0.99 | solo piano music, a sustained glass harp tone |  |
| piano60 | a grand piano note | 2.7 | 0.96 | solo piano music, a success chime |  |
| piano64 | a grand piano note | 3.1 | 0.99 | solo piano music, a celesta note |  |
| piano67 | a grand piano note | 2.8 | 0.98 | solo piano music, a sustained glass harp tone |  |
| piano71 | a grand piano note | 2.8 | 0.99 | solo piano music, a sustained glass harp tone |  |
| piano74 | a grand piano note | 2.7 | 0.99 | a sustained glass harp tone, solo piano music |  |
| piano77 | a grand piano note | 2.6 | 0.99 | a sustained glass harp tone, solo piano music |  |
| piano81 | a grand piano note | 2.2 | 0.99 | a sustained glass harp tone, a wine glass ring |  |
| piano84 | a grand piano note | 2.1 | 0.98 | a sustained glass harp tone, a wine glass ring |  |
| piano91 | a grand piano note | 1.7 | 0.90 | a sustained glass harp tone, ice cubes in a glass |  |
| plop1 | a drop falling into water | 4.0 | 0.95 | bubbles underwater, a liquid bloop |  |
| plop2 | a drop falling into water | 3.6 | 0.88 | a water drop, a liquid bloop |  |
| plop3 | a drop falling into water | 3.0 | 0.95 | bubbles underwater, pouring water |  |
| plunge1 | an object plunging into water | 3.4 | 0.97 | a squishy wet squelch, an object plunging into water |  |
| plunge2 | an object plunging into water | 3.7 | 0.99 | a squishy wet squelch, a liquid bloop |  |
| quack1 | a duck quacking | 2.5 | 0.99 | a balloon squeak, a snare hit |  |
| quack2 | a duck quacking | 2.5 | 0.99 | a snare hit, crisp hi-hats |  |
| rampIce | an ice skate gliding on ice | 3.8 | 0.98 | a snare roll, ice cubes in a glass |  |
| rampMetal | scraping on metal | -0.0 | 0.95 | a metallic clang, an explosion |  |
| rampRubber | rubbing rubber | 3.1 | 0.93 | a squishy wet squelch, a rubber stretch |  |
| rampStone | scraping on stone | 4.0 | 0.96 | a sustained glass harp tone, a wine glass ring |  |
| rampWood | a skateboard rolling on wood | 3.1 | 0.98 | a record scratch, a horse neighing |  |
| register | a cash register | 1.5 | 1.00 | a triangle hit, a bicycle bell |  |
| riseAir | a rising air whoosh | 1.6 | 0.96 | a spray can hissing, a snare roll |  |
| riseCymbal | a cymbal swell | 4.5 | 0.92 | a cymbal roll, a reverse cymbal swell |  |
| roar | a monster roar | 4.7 | 0.91 | a horse neighing, a cow mooing |  |
| roar2 | a monster roar | 5.7 | 0.95 | a cow mooing, bubbles underwater |  |
| rock1 | a stone impact | 4.4 | 0.98 | a punchy impact hit, an explosion |  |
| rock2 | a stone impact | 4.6 | 0.99 | a punchy impact hit, a door slam |  |
| rocket | a rocket launching | 4.2 | 0.96 | an explosion, fireworks exploding |  |
| sack1 | a heavy sack dropped on the ground | 1.1 | 0.96 | a punchy impact hit, a soft key release click |  |
| sack2 | a heavy sack dropped on the ground | 1.2 | 0.95 | a punchy impact hit, a fast whoosh |  |
| scratch1 | a record scratch | 4.1 | 0.80 | a record scratch, a snare roll |  |
| seal1 | a seal barking | 2.3 | 0.95 | a horse neighing, a snare roll |  |
| seal2 | a seal barking | 1.8 | 0.95 | a balloon squeak, a phone vibration buzz |  |
| shake | a spray can being shaken | 4.4 | 0.98 | a spray can hissing, a can opening |  |
| shipCreak | an old ship creaking | 2.7 | 0.98 | a phone vibration buzz, a creaking door |  |
| shutter | a camera shutter | 3.1 | 0.99 | a camera shutter click, a ratchet clicking |  |
| sizzle | water sizzling | 2.4 | 0.88 | a spray can hissing, crisp hi-hats |  |
| slapA | a hand slapping water | 2.1 | 1.00 | a punchy impact hit, bubbles underwater |  |
| slapB | a hand slapping water | 3.5 | 1.00 | a punchy impact hit, an object plunging into water |  |
| slapC | a hand slapping water | 3.1 | 0.99 | a squishy wet squelch, a quick swipe |  |
| slapD | a hand slapping water | 3.6 | 0.99 | a squishy wet squelch, an object plunging into water |  |
| slapE | a hand slapping water | 2.6 | 0.98 | a water drop, an object plunging into water |  |
| sofa1 | sitting down on a sofa | 3.5 | 0.81 | cloth rustling, cloth whipping through the air |  |
| sofa2 | sitting down on a sofa | 3.2 | 0.82 | a body falling on the ground, cloth rustling |  |
| splashBig1 | a big water splash | 4.0 | 0.98 | an object plunging into water, bubbles underwater |  |
| splashBig2 | a big water splash | 3.4 | 0.94 | bubbles underwater, an object plunging into water |  |
| splashBig3 | a big water splash | 4.2 | 0.99 | an object plunging into water, water splashing |  |
| splashMid1 | a water splash | 4.1 | 0.99 | a squishy wet squelch, water splashing |  |
| splashMid2 | a water splash | 3.5 | 0.95 | bubbles underwater, a squishy wet squelch |  |
| splashMid3 | a water splash | 3.7 | 0.99 | an object plunging into water, a squishy wet squelch |  |
| splashSmall1 | a small water splash | 2.9 | 0.99 | a liquid bloop, a water drop |  |
| splashSmall2 | a small water splash | 2.9 | 1.00 | a squishy wet squelch, an object plunging into water |  |
| spray | a spray can spraying | 3.7 | 0.92 | a spray can hissing, crisp hi-hats |  |
| squeak1 | a squeaky rubber toy | 4.0 | 0.97 | a balloon squeak, a finger squeaking on glass |  |
| squeak2 | a squeaky rubber toy | 5.3 | 0.95 | a balloon squeak, a finger squeaking on glass |  |
| squeak3 | a squeaky rubber toy | 4.0 | 0.97 | a balloon squeak, a creaking door |  |
| stampA | a rubber stamp on paper | 2.2 | 0.97 | a box lid closing, a single mechanical keyboard key press |  |
| stampB | a rubber stamp on paper | 1.7 | 0.94 | a single mechanical keyboard key press, a box lid closing |  |
| stampC | a rubber stamp on paper | 1.9 | 0.98 | a single mechanical keyboard key press, a spacebar press |  |
| stickHit | drum sticks hitting | -0.9 | 0.66 | a snare hit, a snare roll |  |
| suck | a reverse suction sound | 3.0 | 0.81 | a fast whoosh, a swoosh passing by |  |
| swingCreak1 | a wooden swing creaking | 4.1 | 0.97 | a finger squeaking on glass, a printer printing |  |
| swingCreak2 | a wooden swing creaking | 4.2 | 0.98 | a balloon squeak, a finger squeaking on glass |  |
| switchSmall | a light switch | 1.1 | 0.95 | a camera shutter click, a can opening |  |
| switchWall | a light switch | 1.8 | 0.98 | a single mechanical keyboard key press, a spacebar press |  |
| tapeRoll | a tape machine running | 1.1 | 0.97 | a spray can hissing, a squishy wet squelch |  |
| tapeStop | a tape stopping | -0.3 | 0.50 | a sub bass drop, an error buzz |  |
| thunder1 | a thunder clap | 4.2 | 0.95 | a thunder clap, a thunderstorm |  |
| thunder2 | a thunder clap | 4.3 | 0.98 | a thunder clap, a thunderstorm |  |
| thunder3 | a thunder clap | 2.4 | 0.95 | a gust of wind rushing past, wind blowing |  |
| thunderFar | distant thunder | 2.5 | 0.75 | a sub bass drop, a low rumble |  |
| tickKey | a small mechanical click | 0.9 | 0.75 | a snare hit, keys jingling |  |
| tickWood | a small mechanical click | 2.3 | 0.80 | a snare hit, a soft key release click |  |
| treefall | a tree falling | 2.9 | 0.99 | a car engine starting, digging in soil |  |
| twigs | twigs snapping | 3.2 | 0.99 | a camera shutter click, a branch snapping |  |
| ufo | an alien spaceship | 3.6 | 0.60 | a sub bass drop, a deep sub bass |  |
| wh1 | a fast whoosh | 4.5 | 0.97 | a fast whoosh, a stick swung fast through the air |  |
| wh2 | a fast whoosh | 4.3 | 0.97 | a fast whoosh, a stick swung fast through the air |  |
| wh3 | a fast whoosh | 4.3 | 0.99 | a fast whoosh, a stick swung fast through the air |  |
| wh4 | a fast whoosh | 4.5 | 0.91 | a fast whoosh, a stick swung fast through the air |  |
| whAir1 | an airy whoosh | 4.0 | 0.86 | a fast whoosh, a stick swung fast through the air |  |
| whAir2 | an airy whoosh | 2.4 | 0.81 | a fast whoosh, a stick swung fast through the air |  |
| whLow1 | a deep low whoosh | 2.6 | 0.72 | an explosion, a deep cinematic whoosh |  |
| whLow2 | a deep low whoosh | 2.9 | 0.92 | a fast whoosh, a deep cinematic whoosh |  |
| whSpin | a fast whoosh | 4.7 | 0.98 | a fast whoosh, a stick swung fast through the air |  |
| whale | a whale song | 3.3 | 0.86 | a sustained glass harp tone, a cymbal roll |  |
| whoosh1 | a fast whoosh | 3.0 | 0.98 | a quick swipe, a fast whoosh |  |
| whoosh2 | a fast whoosh | 3.6 | 0.75 | a fast whoosh, a punchy kick drum pattern |  |
| whoosh3 | a fast whoosh | 4.6 | 0.99 | a fast whoosh, a stick swung fast through the air |  |
| wolf | a wolf howling | 5.2 | 0.97 | a sustained glass harp tone, a phone vibration buzz |  |
| wood1 | a wooden thud | 2.9 | 0.99 | a punchy impact hit, a kick drum |  |
| zip | a zipper | 3.7 | 0.95 | a rubber stretch, a zipper |  |
| birds | birds singing in a park | 3.4 | 0.95 | skylarks over a meadow, a quiet countryside morning |  |
| meadow | a summer field at dusk with insects | 3.1 | 0.97 | skylarks over a meadow, birds singing in the morning |  |
| crickets | crickets at night | 4.3 | 0.97 | crickets at night, a summer meadow with insects |  |
| frogs | frogs and crickets at night | 7.1 | 0.93 | bubbles underwater, crickets at night |  |
| gulls | seagulls at the beach | 3.6 | 0.81 | ocean waves, a gust of wind rushing past |  |
| jungle | jungle birds and insects | 4.4 | 0.96 | skylarks over a meadow, a summer meadow with insects |  |
| city | a city at night | 3.3 | 0.84 | a city street with traffic, a man shouting |  |
| harbor | waves in a harbor | 4.5 | 0.88 | water splashing, ocean waves |  |
| desert | desert wind | 3.7 | 0.89 | a gust of wind rushing past, a kettle whistling |  |
| arctic | cold howling wind | 3.4 | 0.78 | a crowd cheering, a kettle whistling |  |
| lapping | small waves lapping on a shore | 5.0 | 0.82 | ocean waves, water splashing |  |
| sea | a stormy sea | 4.2 | 0.81 | ocean waves, a waterfall |  |
| cave | water dripping in a cave | 4.5 | 0.79 | a toilet flushing, being underwater |  |
| rain | rain falling | 3.6 | 0.90 | heavy rain, a thunderstorm |  |
| rainHeavy | heavy rain | 4.2 | 0.95 | heavy rain, rain on a roof |  |
| creek | a small creek flowing | 4.9 | 0.95 | pouring water, a stream flowing |  |
| bedFire | a crackling campfire | 4.1 | 0.87 | a crackling fire, a squishy wet squelch |  |
| bedBar | a busy cafe with people talking | 4.0 | 0.79 | an office ambience, a busy cafe |  |
| engSkiff | a small outboard motor boat engine | 3.6 | 0.99 | a printer printing, a computer fan hum |  |
| engBow | a motor boat engine | 4.8 | 0.93 | bubbles underwater, being underwater |  |
| engV8 | a v8 engine | 2.5 | 0.93 | a computer fan hum, a bass guitar |  |
| engWake | a motor boat engine | 5.9 | 0.91 | a motorcycle revving, an electrical hum |  |
| engOff | a loud powerboat engine | 5.2 | 0.91 | bubbles underwater, a waterfall |  |
| engJet | a jet turbine engine | 2.2 | 0.95 | a computer fan hum, a power drill |  |
| engDuck | a small old boat engine | 4.3 | 0.88 | bubbles underwater, a computer fan hum |  |
| railWood | a skateboard sliding on wood | 3.7 | 0.98 | a saw cutting wood, a power drill |  |
| railMetal | a skateboard grinding on metal | 3.2 | 0.98 | digging in soil, a metal scrape |  |
| railStone | scraping on stone | 5.3 | 0.91 | a metal scrape, a kettle whistling |  |
| railIce | an ice skate gliding on ice | 2.7 | 0.98 | digging in soil, a metal scrape |  |
| railPlastic | plastic being dragged | 2.3 | 0.99 | scissors cutting, a record scratch |  |
| cartRun | a shopping cart rolling | 2.4 | 0.93 | a printer printing, bubbles underwater |  |
| bedGale | strong wind | 3.2 | 0.89 | a gust of wind rushing past, wind blowing |  |
| bedWind | wind blowing | 3.2 | 0.94 | a gust of wind rushing past, wind blowing |  |
| bedFall | a waterfall | 3.5 | 0.90 | a waterfall, heavy rain |  |
| bedRush | water rushing past a fast boat | 4.3 | 0.85 | bubbles underwater, ocean waves |  |
