# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 100 whole careers of an average player and 16 each of a weak and a strong one, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 45 | 819 | 2 | 18.5 min | 42.0 min | 4.1 min | 10.2 min | 52 of 56 |
| average | 31 | 499 | 1 | 11.4 min | 30.2 min | 3.1 min | 7.2 min | 56 of 56 |
| strong | 27 | 329 | 2 | 8.0 min | 29.0 min | 2.6 min | 6.4 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (31.2 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 11.4 min)
- Met: A new thing every 30 to 45 min later (every 30.2 min)
- Met: No average career ever goes over 90 min without a new thing, from the start to its very end (longest 80 min, typical longest 69; after the last new thing 28 min, at most 64)
- Met: Income per hour rises at every stage (24.3k, 44.9k, 51.9k, 59.9k, 67.1k, 72.2k, 76.9k, 82.2k, 95.1k, 96.8k)
- Met: Every map pays clearly more than the one before (pine 116, coral 127, redrock 172, neon 209, glacier 242, sunken 312, storm 365 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (255 against 381 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count, and neither do the 14 small prizes in hidden places. Every wait is included, also the one from the last new thing to the end of the career: the numbers are the time divided by the number of new things.

The sum: 69 new things in 31.2 hours, 11 of them in the first 2 hours. That leaves 58 for 1750 minutes, about one every 30.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 11.8 min early and 33.3 min later.
- Counting every shop item, it is 3.1 min early and 7.2 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 284 items in 30 hours is one every 6 min, and 45 min each would take 213 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- The second half is held up by 18 prizes for time on the water, in minutes: First Light 750, Rose Gold 800, Undefeated-ish 850, Rolling Mirror 900, Star Hauler 950, Long Haul 1,000, Sunstone 1,050, Headliner 1,100, Comet Tail 1,150, Sir Bites-a-Lot 1,200, Storm Chaser 1,250, Pilot Light 1,300, Dinner Guest 1,350, Penguin on Leave 1,400, Champagne 1,450, Saturday Night Raider 1,500, Golden Carp 1,550, Hall of Fame 1,600. They count minutes because tricks and distance run up to an hour apart between two riders by then. The last ones lie past the end of most careers, so there is still something to ride for.
- These are averages. Counted from the first minute to the last, the longest single wait in a typical average career is 69 min, and 80 min in the worst of the 100.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 277, 333, 419, 503, 662 Tow Bucks.

Where an average player's money comes from: sponsor pays 63%, map pays 20%, score 10%, goal 2%, change of scenery 2%, coins 1%, mixed it up 1%, sightseeing 1%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 3.1 | 24300 | 46 |
| 3.1 to 6.2 | 44900 | 112 |
| 6.2 to 9.4 | 51900 | 150 |
| 9.4 to 12.5 | 59900 | 167 |
| 12.5 to 15.6 | 67100 | 180 |
| 15.6 to 18.7 | 72200 | 189 |
| 18.7 to 21.8 | 76900 | 198 |
| 21.8 to 24.9 | 82200 | 206 |
| 24.9 to 28.1 | 95100 | 219 |
| 28.1 to 31.2 | 96800 | 229 |

Prices follow it. A look worth 600 in the shop lists costs 250, one worth 1,000 690, 3,000 6100, and the dearest costume 60500. Early things become small change, and the last rides and boats take 27 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Shark Mitts (250)
- 0.3 h  cosmetic Shark Slippers (250)
- 0.5 h  map Redrock Run
- 0.6 h  driver Captain Nigel
- 0.6 h  sponsor Lakeside Snack Bar
- 0.6 h  ride Trick Skis (2300)
- 0.6 h  cosmetic Stem Shoes (170)
- 0.6 h  cosmetic Slides with Socks (260)
- 0.6 h  cosmetic Sun Visor (250)
- 0.7 h  cosmetic High-Vis Vest (270)
- 0.7 h  cosmetic Pool Lane Blue (270)
- 0.7 h  cosmetic Lifeguard Red (270)
- 0.8 h  cosmetic Racing Goggles (270)
- 0.8 h  cosmetic Garden Hose (280)
- 0.8 h  cosmetic Mesh Top (280)
- 0.9 h  cosmetic Neck Bandana (270)
- 0.9 h  cosmetic Rope Gloves (280)
- 1.0 h  cosmetic Neoprene Boots (290)
- 1.0 h  cosmetic Backwards Cap (280)
- 1.2 h  map Neon Harbor
- 1.2 h  cosmetic Pool Party (300)
- 1.2 h  cosmetic Foam Clogs (300)
- 1.2 h  cosmetic Shell Necklace (290)
- 1.3 h  sponsor Soggy Sock Laundry
- 1.3 h  cosmetic Fingerless Gloves (310)
- 1.4 h  cosmetic Tidal (330)
- 1.4 h  cosmetic Beanie (300)
- 1.5 h  cosmetic Eye Patch (330)
- 1.5 h  cosmetic Rain Boots (340)
- 1.7 h  map Glacier Fjord
- 1.7 h  ride Kneeboard (5800)
- 1.7 h  cosmetic Flower Lei (340)
- 1.8 h  cosmetic Bucket Hat (330)
- 1.9 h  cosmetic Sour Lime (360)
- 2.0 h  cosmetic Grey Sweats (320)
- 2.0 h  cosmetic Bubblegum (360)
- 2.1 h  cosmetic Tie-Dye Tee (360)
- 2.2 h  cosmetic Sailor Tee (360)
- 2.2 h  cosmetic Dive Mask (370)
- 2.3 h  outfit Aurora Scarf
- 2.3 h  ride Beginner Wakeboard (7500)
- 2.4 h  sponsor Big Dave’s Boat Repair
- 2.4 h  boat Sir Quacksalot
- 2.5 h  look Red Ochre
- 2.5 h  cosmetic Long Rash Guard (380)
- 2.5 h  cosmetic Round Shades (380)
- 2.6 h  outfit Foreman Helmet
- 2.7 h  boat Sundowner 19 (9000)
- 2.8 h  cosmetic Durag (360)
- 2.8 h  cosmetic Peach Fizz (400)
- 2.8 h  cosmetic Mint Rinse (400)
- 2.8 h  cosmetic Wet Skate Shoes (390)
- 2.9 h  cosmetic Aviators (410)
- 2.9 h  cosmetic Cargo Shorts (420)
- 3.0 h  map Sunken City
- 3.0 h  cosmetic Long Scarf (420)
- 3.0 h  cosmetic Floral Shorts (430)
- 3.0 h  cosmetic Neon Tights (430)
- 3.1 h  cosmetic Referee Shirt (400)
- 3.1 h  cosmetic Wake Boots (430)
- 3.1 h  cosmetic Spray Goggles (430)
- 3.2 h  cosmetic Track Joggers (440)
- 3.3 h  cosmetic Lobster Feet (340)
- 3.3 h  cosmetic Blue Raspberry (460)
- 3.4 h  sponsor Quack Sunscreen
- 3.4 h  cosmetic Hoodie (460)
- 3.4 h  cosmetic Marsh Camo (480)
- 3.6 h  ride Wakeskate (9500)
- 3.6 h  cosmetic Wake Helmet (450)
- 3.6 h  cosmetic Banana Tights (440)
- 3.8 h  cosmetic Bunny Ears (500)
- 3.8 h  cosmetic Runners (490)
- 3.9 h  cosmetic Impact Vest (480)
- 4.1 h  cosmetic Driving Gloves (510)
- 4.2 h  map Storm Front
- 4.2 h  look Floor Is Lava
- 4.3 h  ride Barefoot (11000)
- 4.3 h  cosmetic Corner Diner (510)
- 4.5 h  cosmetic Star Shades (520)
- 4.6 h  cosmetic Fuzzy Bucket Hat (530)
- 4.7 h  cosmetic Hoops Jersey (510)
- 4.8 h  cosmetic Slim Vest (520)
- 4.9 h  cosmetic Open Flannel (550)
- 5.1 h  outfit Yeti Suit
- 5.1 h  look Old Ice
- 5.2 h  ride Pro Carbon Wakeboard (14000)
- 5.2 h  cosmetic Crosswalk (560)
- 5.2 h  cosmetic Ski School Vest (560)
- 5.2 h  cosmetic Barber Shop (560)
- 5.3 h  cosmetic Ring Boots (560)
- 5.4 h  cosmetic Bow Tie (530)
- 5.4 h  cosmetic Holiday Shirt (570)
- 5.5 h  sponsor Fizz Tsunami Soda
- 5.5 h  cosmetic Dress Shoes (560)
- 5.9 h  cosmetic Banana (7800)
- 5.9 h  look Patch of Sky
- 6.1 h  boat Vantano Turbo 86 (16000)
- 6.1 h  cosmetic Chef Hat (600)
- 6.2 h  outfit Horned Helmet
- 6.2 h  look Solid Gold
- 6.2 h  cosmetic Short John (570)
- 6.2 h  cosmetic Plaid Trousers (610)
- 6.3 h  outfit Old Diving Suit
- 6.3 h  outfit Pro Carbon Suit
- 6.5 h  outfit Heart Shades
- 6.6 h  ride Hydrofoil (18500)
- 6.7 h  cosmetic Sunset Shirt (610)
- 6.7 h  cosmetic High Tops (580)
- 6.7 h  cosmetic Blizzard Digital (660)
- 6.7 h  look Northern Lights
- 6.7 h  cosmetic Dune Patrol (660)
- 6.7 h  cosmetic Neon Vest (630)
- 6.8 h  cosmetic Ski Shades (660)
- 6.8 h  outfit Disco Fever
- 6.8 h  look Borrowed Sign
- 6.9 h  cosmetic Party Cone (670)
- 6.9 h  outfit Knight Armour
- 6.9 h  outfit Stopped Watch
- 6.9 h  cosmetic Headphones, Resting (670)
- 7.0 h  cosmetic Grandma Sweater (660)
- 7.1 h  cosmetic Flame Shorts (710)
- 7.1 h  cosmetic Traffic Cone (710)
- 7.2 h  cosmetic Grape Soda (760)
- 7.3 h  sponsor Channel Splash TV
- 7.6 h  ride Runaway Trolley
- 7.6 h  cosmetic Contour (610)
- 7.7 h  cosmetic Pine Lake Club (710)
- 7.7 h  cosmetic Long John (770)
- 7.7 h  cosmetic Candy Helmet (770)
- 7.7 h  cosmetic Tiny Backpack (760)
- 7.8 h  outfit Captain Hat
- 7.8 h  look The Deep End
- 7.8 h  cosmetic Grass Skirt (800)
- 7.8 h  cosmetic Football Jersey (830)
- 8.0 h  outfit Market Hat
- 8.2 h  cosmetic Puffer Vest (760)
- 8.3 h  cosmetic Pixel Shades (830)
- 8.5 h  cosmetic Masked Wrestler (9700)
- 8.6 h  cosmetic Spiked Gloves (800)
- 8.7 h  look Mill Chain
- 8.7 h  cosmetic Number 7 (860)
- 8.9 h  cosmetic Penguin Feet (830)
- 8.9 h  cosmetic Foam Finger (910)
- 8.9 h  outfit Checkerboard Shorts
- 8.9 h  look Fireflies
- 8.9 h  outfit Lake Crown
- 9.0 h  cosmetic Ripped Jeans (910)
- 9.1 h  cosmetic Hotel Lobby (860)
- 9.1 h  cosmetic Lumberjack (950)
- 9.1 h  cosmetic Cowboy Hat (910)
- 9.1 h  cosmetic Big Headphones (950)
- 9.4 h  sponsor Moonwater Watches
- 9.4 h  ride Royal Bathtub
- 9.4 h  look Low Tide
- 9.5 h  cosmetic Yellow Raincoat (990)
- 9.5 h  cosmetic Barn Find (990)
- 9.6 h  cosmetic Butler Gloves (1050)
- 9.7 h  cosmetic Leather Vest (1050)
- 9.8 h  cosmetic Squid Ink (1150)
- 9.8 h  cosmetic Flying Cap (950)
- 9.8 h  cosmetic Full Wetsuit (1150)
- 9.8 h  cosmetic Boxing Gloves (1150)
- 9.8 h  cosmetic Voltage (1100)
- 9.8 h  cosmetic Kilt (1150)
- 9.9 h  cosmetic Lobster Shell (1150)
- 10.1 h  cosmetic Saturday Morning (1200)
- 10.1 h  cosmetic Shark Top (1150)
- 10.2 h  cosmetic Tuxedo (11800)
- 10.2 h  cosmetic Denim Jacket (1250)
- 10.2 h  outfit Castaway Bandana
- 10.2 h  cosmetic Propeller Cap (1250)
- 10.4 h  cosmetic Sundown (1300)
- 10.4 h  cosmetic Ember (1300)
- 10.5 h  cosmetic Shark Tail Pants (1350)
- 10.5 h  cosmetic Sunday Racer (1350)
- 10.7 h  cosmetic Aunt Sheila (1450)
- 10.8 h  look Deep Space
- 10.8 h  cosmetic Cowboy Boots (1350)
- 11.0 h  cosmetic Top Hat (1450)
- 11.0 h  cosmetic Patent Pending (1550)
- 11.3 h  ride Carbon Race Foil (27000)
- 11.7 h  boat Ridgeline W24 (31000)
- 11.8 h  cosmetic Retro Ski Suit (1450)
- 11.8 h  cosmetic Medallion (1550)
- 12.0 h  cosmetic Shark Hood (1550)
- 12.0 h  cosmetic Sombrero (1550)
- 12.1 h  sponsor Rubber Duck Airlines
- 12.1 h  cosmetic Dinosaur Feet (1550)
- 12.2 h  cosmetic Where Did I Park (1550)
- 12.2 h  cosmetic Mohawk Helmet (1650)
- 12.3 h  cosmetic Hero Cape (1750)
- 12.3 h  cosmetic Lobster Tail (1750)
- 12.4 h  cosmetic Arcade 84 (1800)
- 12.7 h  cosmetic Shark Suit (15300)
- 12.7 h  cosmetic Campfire (1650)
- 12.8 h  cosmetic Varsity Jacket (1850)
- 12.8 h  cosmetic Penguin Pants (1550)
- 13.0 h  cosmetic Reef Camo Suit (1900)
- 13.0 h  cosmetic Cotton Candy (1950)
- 13.0 h  cosmetic Koi Pond (1800)
- 13.1 h  cosmetic Mixtape (1950)
- 13.3 h  look Liquid Chrome
- 13.3 h  cosmetic Lobster Hood (1950)
- 13.3 h  cosmetic Braided Viking (1950)
- 13.4 h  cosmetic Extra Cheese (2250)
- 13.5 h  cosmetic Dry Suit (2150)
- 13.5 h  cosmetic Conveyor Belt (2100)
- 13.6 h  cosmetic Penguin Hood (2450)
- 13.8 h  cosmetic High Score (2900)
- 13.9 h  ride Borrowed Saucer
- 14.0 h  sponsor The Admiral’s Bank
- 14.0 h  cosmetic House Cat (3000)
- 14.1 h  cosmetic Do Not Drink (3000)
- 14.2 h  cosmetic Lobster Claws (2700)
- 14.2 h  cosmetic Issue One (3150)
- 14.7 h  cosmetic Lobster (22500)
- 14.7 h  cosmetic Halo (3250)
- 14.8 h  cosmetic Glow Stick (3250)
- 14.8 h  cosmetic Penguin Top (3000)
- 14.9 h  cosmetic Back Alley (3500)
- 14.9 h  cosmetic Neon Summer (3600)
- 15.0 h  outfit Skeleton Suit
- 15.0 h  cosmetic Prism (3750)
- 15.0 h  cosmetic Night Swim (3900)
- 15.1 h  cosmetic Stacked Chains (3600)
- 15.2 h  cosmetic Old Print Wave (4150)
- 15.2 h  cosmetic Grandpa Varnish (4200)
- 15.3 h  cosmetic Cathedral (4400)
- 15.3 h  cosmetic Volcano Day (4550)
- 15.4 h  cosmetic Laser Visor (3900)
- 15.4 h  cosmetic Show-Off Gold (4400)
- 15.5 h  cosmetic Runway Lights (4900)
- 15.8 h  cosmetic Penguin (25500)
- 15.9 h  cosmetic Liquid Assets (5300)
- 16.0 h  cosmetic Pool Floor (5600)
- 16.1 h  cosmetic Hot Rod (4900)
- 16.2 h  cosmetic Turtle Shell (4550)
- 16.2 h  cosmetic Party Lights (6200)
- 16.3 h  cosmetic Full Rainbow (6900)
- 16.3 h  cosmetic Dinosaur Belly (6100)
- 16.4 h  cosmetic Friendly Bite (7300)
- 16.6 h  look First Light
- 16.6 h  cosmetic Holo Foil (6500)
- 16.7 h  cosmetic Dinosaur Tail (7300)
- 16.7 h  cosmetic Gold Chain (7800)
- 17.0 h  cosmetic Short Fuse (8700)
- 17.0 h  cosmetic Fairy Wings (6900)
- 17.2 h  cosmetic Candy Flake (8700)
- 17.6 h  ride Jet Foil (32000)
- 17.7 h  look Rose Gold
- 17.7 h  cosmetic Dinosaur Head (8700)
- 17.8 h  cosmetic Night Drive (8700)
- 18.0 h  outfit Moon Suit
- 18.0 h  cosmetic Black Tie (11800)
- 18.1 h  cosmetic Jellyfish Hour (10200)
- 18.3 h  cosmetic Extension Lead (10200)
- 18.4 h  cosmetic Double Rainbow (12900)
- 18.9 h  outfit Undefeated-ish
- 18.9 h  ride Living-Room Couch (35500)
- 19.2 h  cosmetic Broken Jetpack (18000)
- 19.6 h  ride Hoverboard (37000)
- 19.8 h  cosmetic Angel Wings (13500)
- 20.0 h  look Rolling Mirror
- 20.3 h  boat Marlowe Offshore 38 (38000)
- 21.1 h  look Star Hauler
- 21.8 h  look Second Echo
- 21.8 h  sponsor Hollowback Root Beer
- 22.0 h  ride Mechanical Shark (40000)
- 22.2 h  outfit Long Haul
- 22.9 h  boat Miss Thunderclap (42000)
- 23.2 h  look Sunstone
- 24.3 h  outfit Headliner
- 24.4 h  ride Grand Piano (43500)
- 25.3 h  look Comet Tail
- 26.0 h  sponsor World Tow Tour
- 26.4 h  outfit Sir Bites-a-Lot
- 27.5 h  cosmetic Inflatable Dinosaur (60500)
- 27.5 h  outfit Storm Chaser
- 28.6 h  look Pilot Light
- 29.6 h  outfit Dinner Guest
- 30.7 h  outfit Penguin on Leave
- 31.7 h  look Champagne

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
