# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 100 whole careers of an average player and 16 each of a weak and a strong one, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 44 | 809 | 2 | 17.7 min | 41.5 min | 4.0 min | 10.1 min | 52 of 56 |
| average | 31 | 493 | 1 | 11.5 min | 30.0 min | 3.0 min | 7.1 min | 56 of 56 |
| strong | 26 | 332 | 2 | 8.4 min | 28.6 min | 2.7 min | 6.2 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (30.8 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 11.5 min)
- Met: A new thing every 30 to 45 min later (every 30.0 min)
- Met: No average career ever goes over 90 min without a new thing, from the start to its very end (longest 78 min, typical longest 70; after the last new thing 27 min, at most 62)
- Met: Income per hour rises at every stage (24.5k, 44.4k, 53.5k, 60.4k, 68.3k, 71.7k, 77.3k, 82.4k, 94.8k, 96.1k)
- Met: Every map pays clearly more than the one before (pine 116, coral 127, redrock 172, neon 210, glacier 242, sunken 312, storm 365 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (255 against 381 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count, and neither do the 14 small prizes in hidden places. Every wait is included, also the one from the last new thing to the end of the career: the numbers are the time divided by the number of new things.

The sum: 69 new things in 30.8 hours, 11 of them in the first 2 hours. That leaves 58 for 1729 minutes, about one every 30.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 12.1 min early and 33.4 min later.
- Counting every shop item, it is 3.0 min early and 7.1 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 285 items in 30 hours is one every 6 min, and 45 min each would take 214 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- The second half is held up by 18 prizes for time on the water, in minutes: First Light 750, Rose Gold 800, Undefeated-ish 850, Rolling Mirror 900, Star Hauler 950, Long Haul 1,000, Sunstone 1,050, Headliner 1,100, Comet Tail 1,150, Sir Bites-a-Lot 1,200, Storm Chaser 1,250, Pilot Light 1,300, Dinner Guest 1,350, Penguin on Leave 1,400, Champagne 1,450, Saturday Night Raider 1,500, Golden Carp 1,550, Hall of Fame 1,600. They count minutes because tricks and distance run up to an hour apart between two riders by then. The last ones lie past the end of most careers, so there is still something to ride for.
- These are averages. Counted from the first minute to the last, the longest single wait in a typical average career is 70 min, and 78 min in the worst of the 100.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 277, 333, 419, 503, 662 Tow Bucks.

Where an average player's money comes from: sponsor pays 63%, map pays 20%, score 10%, goal 2%, change of scenery 2%, coins 1%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 3.1 | 24500 | 47 |
| 3.1 to 6.2 | 44400 | 112 |
| 6.2 to 9.2 | 53500 | 150 |
| 9.2 to 12.3 | 60400 | 167 |
| 12.3 to 15.4 | 68300 | 181 |
| 15.4 to 18.5 | 71700 | 189 |
| 18.5 to 21.6 | 77300 | 197 |
| 21.6 to 24.6 | 82400 | 207 |
| 24.6 to 27.7 | 94800 | 219 |
| 27.7 to 30.8 | 96100 | 229 |

Prices follow it. A look worth 600 in the shop lists costs 240, one worth 1,000 660, 3,000 5800, and the dearest costume 58000. Early things become small change, and the last rides and boats take 27 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Shark Mitts (240)
- 0.3 h  cosmetic Shark Slippers (240)
- 0.5 h  map Redrock Run
- 0.6 h  driver Captain Nigel
- 0.6 h  sponsor Lakeside Snack Bar
- 0.6 h  ride Trick Skis (2300)
- 0.6 h  cosmetic Stem Shoes (170)
- 0.6 h  cosmetic Slides with Socks (250)
- 0.6 h  cosmetic Sun Visor (240)
- 0.7 h  cosmetic High-Vis Vest (260)
- 0.7 h  cosmetic Pool Lane Blue (260)
- 0.7 h  cosmetic Lifeguard Red (260)
- 0.8 h  cosmetic Rope Gloves (260)
- 0.8 h  cosmetic Racing Goggles (260)
- 0.8 h  cosmetic Neck Bandana (260)
- 0.9 h  cosmetic Backwards Cap (260)
- 0.9 h  cosmetic Garden Hose (270)
- 1.0 h  cosmetic Neoprene Boots (280)
- 1.0 h  cosmetic Mesh Top (270)
- 1.2 h  map Neon Harbor
- 1.2 h  cosmetic Pool Party (290)
- 1.2 h  cosmetic Foam Clogs (290)
- 1.2 h  cosmetic Shell Necklace (280)
- 1.2 h  sponsor Soggy Sock Laundry
- 1.4 h  map Glacier Fjord
- 1.4 h  outfit Foreman Helmet
- 1.4 h  ride Kneeboard (5800)
- 1.4 h  cosmetic Beanie (290)
- 1.4 h  cosmetic Fingerless Gloves (300)
- 1.5 h  ride Borrowed Saucer
- 1.5 h  cosmetic Bucket Hat (320)
- 1.5 h  cosmetic Eye Patch (320)
- 1.5 h  cosmetic Rain Boots (330)
- 1.6 h  look Mill Chain
- 1.6 h  look Fireflies
- 1.6 h  cosmetic Grey Sweats (310)
- 1.8 h  sponsor Big Dave’s Boat Repair
- 1.8 h  ride Beginner Wakeboard (7500)
- 1.9 h  cosmetic Tidal (320)
- 2.0 h  cosmetic Lobster Feet (330)
- 2.0 h  map Sunken City
- 2.3 h  boat Sundowner 19 (9000)
- 2.3 h  cosmetic Sour Lime (340)
- 2.3 h  cosmetic Flower Lei (330)
- 2.3 h  cosmetic Bubblegum (340)
- 2.3 h  boat Sir Quacksalot
- 2.4 h  cosmetic Tie-Dye Tee (340)
- 2.4 h  cosmetic Sailor Tee (340)
- 2.4 h  cosmetic Dive Mask (350)
- 2.4 h  cosmetic Durag (340)
- 2.4 h  cosmetic Long Rash Guard (360)
- 2.4 h  cosmetic Round Shades (360)
- 2.5 h  cosmetic Mint Rinse (380)
- 2.5 h  cosmetic Referee Shirt (380)
- 2.5 h  look The Deep End
- 2.5 h  cosmetic Peach Fizz (380)
- 2.5 h  cosmetic Cargo Shorts (400)
- 2.6 h  look Red Ochre
- 2.6 h  ride Wakeskate (9500)
- 2.7 h  sponsor Quack Sunscreen
- 2.7 h  cosmetic Wet Skate Shoes (370)
- 2.7 h  cosmetic Aviators (390)
- 2.8 h  map Storm Front
- 2.9 h  ride Barefoot (11000)
- 2.9 h  cosmetic Floral Shorts (410)
- 2.9 h  cosmetic Neon Tights (410)
- 3.0 h  cosmetic Wake Boots (410)
- 3.0 h  look Floor Is Lava
- 3.1 h  cosmetic Long Scarf (400)
- 3.1 h  cosmetic Spray Goggles (410)
- 3.1 h  cosmetic Track Joggers (420)
- 3.2 h  outfit Market Hat
- 3.2 h  cosmetic Wake Helmet (430)
- 3.2 h  cosmetic Banana Tights (420)
- 3.2 h  cosmetic Hoodie (450)
- 3.2 h  cosmetic Impact Vest (460)
- 3.2 h  cosmetic Runners (470)
- 3.3 h  cosmetic Marsh Camo (460)
- 3.3 h  cosmetic Bunny Ears (480)
- 3.3 h  cosmetic Corner Diner (490)
- 3.3 h  cosmetic Hoops Jersey (490)
- 3.3 h  cosmetic Blue Raspberry (450)
- 3.4 h  look Second Echo
- 3.4 h  cosmetic Star Shades (500)
- 3.5 h  outfit Yeti Suit
- 3.7 h  ride Pro Carbon Wakeboard (14000)
- 3.7 h  cosmetic Fuzzy Bucket Hat (510)
- 3.8 h  look Borrowed Sign
- 3.8 h  cosmetic Bow Tie (510)
- 3.8 h  cosmetic Driving Gloves (490)
- 3.9 h  look Patch of Sky
- 3.9 h  sponsor Fizz Tsunami Soda
- 4.0 h  boat Vantano Turbo 86 (16000)
- 4.1 h  outfit Horned Helmet
- 4.1 h  look Old Ice
- 4.1 h  cosmetic Slim Vest (500)
- 4.1 h  cosmetic Barber Shop (540)
- 4.1 h  cosmetic Crosswalk (540)
- 4.2 h  cosmetic Open Flannel (520)
- 4.3 h  cosmetic Ring Boots (540)
- 4.3 h  cosmetic Dress Shoes (540)
- 4.4 h  cosmetic Ski School Vest (540)
- 4.5 h  cosmetic Holiday Shirt (550)
- 4.5 h  outfit Stopped Watch
- 4.5 h  cosmetic Short John (550)
- 4.6 h  cosmetic Chef Hat (570)
- 4.8 h  outfit Knight Armour
- 4.8 h  look Solid Gold
- 4.8 h  cosmetic Plaid Trousers (580)
- 4.8 h  cosmetic Contour (580)
- 4.8 h  cosmetic Neon Vest (610)
- 4.9 h  ride Royal Bathtub
- 4.9 h  look Low Tide
- 4.9 h  cosmetic Sunset Shirt (580)
- 5.0 h  sponsor Channel Splash TV
- 5.0 h  cosmetic Blizzard Digital (630)
- 5.0 h  cosmetic Grandma Sweater (630)
- 5.1 h  cosmetic High Tops (560)
- 5.1 h  cosmetic Party Cone (650)
- 5.2 h  cosmetic Dune Patrol (630)
- 5.3 h  outfit Disco Fever
- 5.3 h  cosmetic Pine Lake Club (690)
- 5.3 h  cosmetic Flame Shorts (690)
- 5.4 h  outfit Captain Hat
- 5.4 h  cosmetic Ski Shades (630)
- 5.4 h  cosmetic Headphones, Resting (650)
- 5.4 h  cosmetic Grape Soda (730)
- 5.4 h  cosmetic Puffer Vest (730)
- 5.5 h  cosmetic Long John (740)
- 5.5 h  cosmetic Traffic Cone (690)
- 5.6 h  cosmetic Grass Skirt (770)
- 5.6 h  cosmetic Spiked Gloves (770)
- 5.7 h  cosmetic Tiny Backpack (730)
- 5.8 h  cosmetic Candy Helmet (740)
- 5.8 h  cosmetic Penguin Feet (800)
- 5.9 h  cosmetic Pixel Shades (800)
- 5.9 h  cosmetic Number 7 (830)
- 6.0 h  cosmetic Football Jersey (800)
- 6.1 h  cosmetic Banana (7400)
- 6.2 h  cosmetic Ripped Jeans (870)
- 6.3 h  cosmetic Cowboy Hat (870)
- 6.5 h  ride Hydrofoil (18500)
- 6.6 h  outfit Old Diving Suit
- 6.6 h  cosmetic Foam Finger (870)
- 6.7 h  cosmetic Flying Cap (920)
- 6.7 h  cosmetic Lumberjack (920)
- 6.8 h  outfit Pro Carbon Suit
- 6.8 h  cosmetic Big Headphones (920)
- 6.8 h  cosmetic Yellow Raincoat (950)
- 7.0 h  look Northern Lights
- 7.1 h  outfit Checkerboard Shorts
- 7.2 h  outfit Heart Shades
- 7.2 h  outfit Lake Crown
- 7.2 h  sponsor Moonwater Watches
- 7.4 h  cosmetic Barn Find (950)
- 7.5 h  cosmetic Champion Tights (950)
- 7.5 h  outfit Aurora Scarf
- 7.5 h  cosmetic Voltage (1050)
- 7.8 h  cosmetic Leather Vest (1050)
- 8.1 h  cosmetic Masked Wrestler (9300)
- 8.2 h  ride Runaway Trolley
- 8.4 h  cosmetic Squid Ink (1100)
- 8.4 h  cosmetic Hotel Lobby (830)
- 8.6 h  cosmetic Kilt (1100)
- 8.6 h  cosmetic Shark Top (1100)
- 8.6 h  cosmetic Tuxedo Trousers (1100)
- 8.7 h  cosmetic Butler Gloves (1050)
- 8.8 h  cosmetic Lobster Shell (1100)
- 8.8 h  cosmetic Saturday Morning (1150)
- 8.8 h  cosmetic Denim Jacket (1200)
- 8.8 h  cosmetic Boxing Gloves (1100)
- 8.9 h  cosmetic Tuxedo (11300)
- 9.0 h  cosmetic Propeller Cap (1200)
- 9.1 h  cosmetic Full Wetsuit (1150)
- 9.1 h  cosmetic Ember (1250)
- 9.6 h  ride Carbon Race Foil (27000)
- 10.0 h  outfit Castaway Bandana
- 10.0 h  boat Ridgeline W24 (31000)
- 10.1 h  cosmetic Cowboy Boots (1300)
- 10.2 h  sponsor Rubber Duck Airlines
- 10.2 h  cosmetic Sundown (1250)
- 10.2 h  cosmetic Sunday Racer (1300)
- 10.3 h  cosmetic Aunt Sheila (1400)
- 10.3 h  cosmetic Top Hat (1400)
- 10.4 h  cosmetic Patent Pending (1450)
- 10.5 h  cosmetic Retro Ski Suit (1400)
- 10.5 h  cosmetic Shark Tail Pants (1300)
- 10.6 h  cosmetic Medallion (1450)
- 10.7 h  cosmetic Where Did I Park (1450)
- 11.0 h  cosmetic Shark Suit (14700)
- 11.1 h  cosmetic Dinosaur Feet (1450)
- 11.1 h  cosmetic Campfire (1550)
- 11.2 h  cosmetic Mohawk Helmet (1550)
- 11.5 h  sponsor The Admiral’s Bank
- 11.5 h  cosmetic Sombrero (1450)
- 11.5 h  cosmetic Lobster Tail (1650)
- 11.6 h  cosmetic Arcade 84 (1700)
- 11.7 h  look Deep Space
- 11.8 h  cosmetic Penguin Pants (1450)
- 12.0 h  cosmetic Hero Cape (1650)
- 12.0 h  cosmetic Koi Pond (1700)
- 12.2 h  cosmetic Cotton Candy (1900)
- 12.2 h  cosmetic Reef Camo Suit (1800)
- 12.2 h  cosmetic Mixtape (1900)
- 12.2 h  cosmetic Braided Viking (1900)
- 12.2 h  cosmetic Varsity Jacket (1800)
- 12.2 h  cosmetic Dry Suit (2050)
- 12.3 h  cosmetic Extra Cheese (2150)
- 12.4 h  cosmetic Lobster Hood (1900)
- 12.4 h  cosmetic Penguin Hood (2350)
- 12.7 h  cosmetic Lobster (21500)
- 12.7 h  cosmetic Conveyor Belt (2000)
- 12.9 h  cosmetic High Score (2750)
- 13.1 h  ride Jet Foil (32000)
- 13.1 h  cosmetic Penguin Top (2850)
- 13.3 h  look Liquid Chrome
- 13.3 h  cosmetic Issue One (3000)
- 13.3 h  cosmetic House Cat (2850)
- 13.4 h  cosmetic Do Not Drink (2850)
- 13.4 h  cosmetic Halo (3150)
- 13.5 h  cosmetic Glow Stick (3150)
- 13.5 h  cosmetic Neon Summer (3450)
- 13.5 h  cosmetic Stacked Chains (3450)
- 13.7 h  cosmetic Back Alley (3350)
- 14.0 h  cosmetic Penguin (24500)
- 14.4 h  ride Living-Room Couch (35500)
- 14.5 h  cosmetic Night Swim (3750)
- 14.5 h  cosmetic Laser Visor (3750)
- 14.7 h  cosmetic Grandpa Varnish (4050)
- 14.8 h  cosmetic Show-Off Gold (4250)
- 14.8 h  cosmetic Cathedral (4250)
- 14.8 h  cosmetic Old Print Wave (4000)
- 15.2 h  outfit Skeleton Suit
- 15.3 h  ride Hoverboard (37000)
- 15.4 h  cosmetic Prism (3600)
- 16.0 h  boat Marlowe Offshore 38 (38000)
- 16.0 h  cosmetic Turtle Shell (4400)
- 16.2 h  cosmetic Hot Rod (4700)
- 16.5 h  cosmetic Volcano Day (4400)
- 16.7 h  look First Light
- 16.7 h  cosmetic Liquid Assets (5100)
- 16.8 h  cosmetic Runway Lights (4700)
- 16.9 h  cosmetic Dinosaur Belly (5800)
- 17.3 h  cosmetic Holo Foil (6200)
- 17.3 h  cosmetic Pool Floor (5400)
- 17.3 h  cosmetic Party Lights (6000)
- 17.7 h  ride Mechanical Shark (40000)
- 17.8 h  outfit Moon Suit
- 17.8 h  look Rose Gold
- 17.9 h  sponsor Hollowback Root Beer
- 18.1 h  cosmetic Friendly Bite (7000)
- 18.9 h  boat Miss Thunderclap (42000)
- 19.0 h  outfit Undefeated-ish
- 19.0 h  cosmetic Dinosaur Tail (7000)
- 19.2 h  cosmetic Gold Chain (7400)
- 19.2 h  cosmetic Short Fuse (8300)
- 19.4 h  cosmetic Night Drive (8300)
- 19.5 h  cosmetic Full Rainbow (6600)
- 20.0 h  look Rolling Mirror
- 20.1 h  ride Grand Piano (43500)
- 20.2 h  cosmetic Fairy Wings (6600)
- 20.4 h  cosmetic Candy Flake (8300)
- 20.6 h  cosmetic Extension Lead (9800)
- 20.7 h  cosmetic Jellyfish Hour (9800)
- 21.1 h  look Star Hauler
- 21.1 h  cosmetic Double Rainbow (12400)
- 21.3 h  cosmetic Dinosaur Head (8300)
- 21.4 h  cosmetic Black Tie (11300)
- 22.2 h  outfit Long Haul
- 22.2 h  cosmetic Angel Wings (13000)
- 23.3 h  look Sunstone
- 23.5 h  sponsor World Tow Tour
- 24.0 h  cosmetic Broken Jetpack (17300)
- 24.3 h  outfit Headliner
- 25.4 h  cosmetic Inflatable Dinosaur (58000)
- 25.5 h  look Comet Tail
- 26.5 h  outfit Sir Bites-a-Lot
- 27.6 h  outfit Storm Chaser
- 28.6 h  look Pilot Light
- 29.7 h  outfit Dinner Guest

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
