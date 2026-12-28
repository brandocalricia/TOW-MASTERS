# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 42 | 789 | 2 | 18.5 min | 62.7 min | 3.6 min | 10.4 min | 54 of 56 |
| average | 30 | 478 | 1 | 10.1 min | 44.0 min | 2.8 min | 7.3 min | 56 of 56 |
| strong | 23 | 322 | 2 | 8.2 min | 37.9 min | 2.4 min | 5.8 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.6 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.1 min)
- Met: A new thing every 30 to 45 min later (every 44.0 min)
- Met: Income per hour rises at every stage (28.3k, 50.2k, 53.5k, 64.6k, 64.9k, 66.0k, 67.2k, 78.3k, 83.8k, 99.9k)
- Met: Every map pays clearly more than the one before (pine 133, coral 149, redrock 174, neon 210, glacier 268, sunken 314, storm 381 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (267 against 391 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 50 new things in 29.6 hours, 11 of them in the first 2 hours. That leaves 39 for 1658 minutes, about one every 43.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.2 min early and 51.7 min later, which misses the target of 30 to 45.
- Counting every shop item, it is 2.8 min early and 7.3 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 271 items in 30 hours is one every 7 min, and 45 min each would take 203 hours.
- These are averages. The longest single wait in a typical average career is 201 min.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 284, 325, 486, 880, 733 Tow Bucks.

Where an average player's money comes from: sponsor pays 60%, map pays 19%, score 11%, goal 3%, change of scenery 2%, coins 1%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.4, Neon Harbor x1.7, Glacier Fjord x2, Sunken City x2.5, Storm Front x3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 138 stars x2, 160 stars x2.25, 178 stars x2.55, 194 stars x2.9, 208 stars x3.3, 220 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.9 | 28300 | 48 |
| 2.9 to 5.9 | 50200 | 116 |
| 5.9 to 8.8 | 53500 | 154 |
| 8.8 to 11.7 | 64600 | 174 |
| 11.7 to 14.6 | 64900 | 183 |
| 14.6 to 17.6 | 66000 | 188 |
| 17.6 to 20.5 | 67200 | 191 |
| 20.5 to 23.4 | 78300 | 205 |
| 23.4 to 26.4 | 83800 | 210 |
| 26.4 to 29.3 | 99900 | 228 |

Prices follow it. A look worth 600 in the shop lists costs 180, one worth 1,000 500, 3,000 4750, and the dearest costume 51500. Early things become small change, and the last rides and boats take 93 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Slides with Socks (180)
- 0.3 h  cosmetic Shark Mitts (180)
- 0.3 h  cosmetic Shark Slippers (180)
- 0.3 h  cosmetic Stem Shoes (120)
- 0.4 h  map Redrock Run
- 0.4 h  cosmetic Pool Lane Blue (190)
- 0.4 h  cosmetic Lifeguard Red (190)
- 0.4 h  cosmetic Sun Visor (180)
- 0.5 h  sponsor Lakeside Snack Bar
- 0.6 h  ride Kneeboard (3300)
- 0.7 h  cosmetic Rope Gloves (190)
- 0.8 h  cosmetic High-Vis Vest (190)
- 0.8 h  cosmetic Neck Bandana (190)
- 0.8 h  cosmetic Backwards Cap (190)
- 0.9 h  cosmetic Racing Goggles (190)
- 1.0 h  cosmetic Mesh Top (200)
- 1.1 h  cosmetic Pool Party (210)
- 1.1 h  cosmetic Neoprene Boots (210)
- 1.2 h  cosmetic Garden Hose (200)
- 1.2 h  cosmetic Beanie (210)
- 1.2 h  cosmetic Foam Clogs (210)
- 1.2 h  cosmetic Shell Necklace (210)
- 1.3 h  driver Captain Nigel
- 1.3 h  sponsor Soggy Sock Laundry
- 1.3 h  cosmetic Grey Sweats (230)
- 1.3 h  cosmetic Bucket Hat (230)
- 1.4 h  cosmetic Eye Patch (230)
- 1.4 h  boat Sir Quacksalot
- 1.4 h  cosmetic Fingerless Gloves (220)
- 1.4 h  cosmetic Tidal (230)
- 1.6 h  ride Beginner Wakeboard (5200)
- 1.7 h  cosmetic Flower Lei (240)
- 1.7 h  cosmetic Rain Boots (240)
- 1.8 h  cosmetic Sour Lime (250)
- 1.8 h  map Neon Harbor
- 2.0 h  look Deep Space
- 2.0 h  boat Sundowner 19 (6500)
- 2.0 h  cosmetic Sailor Tee (250)
- 2.0 h  cosmetic Lobster Feet (240)
- 2.1 h  map Glacier Fjord
- 2.1 h  sponsor Big Dave’s Boat Repair
- 2.3 h  ride Wakeskate (7800)
- 2.3 h  cosmetic Tie-Dye Tee (250)
- 2.3 h  cosmetic Bubblegum (250)
- 2.4 h  cosmetic Dive Mask (260)
- 2.4 h  cosmetic Durag (250)
- 2.4 h  cosmetic Long Rash Guard (270)
- 2.4 h  cosmetic Peach Fizz (280)
- 2.5 h  look Liquid Chrome
- 2.5 h  cosmetic Round Shades (270)
- 2.5 h  cosmetic Mint Rinse (280)
- 2.5 h  cosmetic Referee Shirt (280)
- 2.5 h  cosmetic Aviators (290)
- 2.5 h  map Sunken City
- 2.5 h  cosmetic Cargo Shorts (300)
- 2.6 h  cosmetic Wet Skate Shoes (280)
- 2.6 h  cosmetic Floral Shorts (310)
- 2.6 h  cosmetic Wake Boots (310)
- 2.7 h  look Floor Is Lava
- 2.7 h  sponsor Quack Sunscreen
- 2.7 h  cosmetic Neon Tights (310)
- 2.7 h  cosmetic Long Scarf (300)
- 2.7 h  cosmetic Track Joggers (320)
- 2.7 h  cosmetic Moon Gloves (320)
- 2.8 h  map Storm Front
- 2.8 h  ride Barefoot (11000)
- 2.8 h  cosmetic Banana Tights (320)
- 2.9 h  cosmetic Blue Raspberry (330)
- 2.9 h  cosmetic Hoodie (330)
- 3.0 h  cosmetic Spray Goggles (310)
- 3.0 h  cosmetic Marsh Camo (340)
- 3.1 h  look Solid Gold
- 3.1 h  cosmetic Impact Vest (340)
- 3.1 h  cosmetic Wake Helmet (320)
- 3.2 h  cosmetic Corner Diner (370)
- 3.2 h  cosmetic Hoops Jersey (370)
- 3.3 h  cosmetic Slim Vest (370)
- 3.3 h  cosmetic Bunny Ears (360)
- 3.3 h  cosmetic Driving Gloves (370)
- 3.3 h  cosmetic Star Shades (370)
- 3.3 h  cosmetic Fuzzy Bucket Hat (380)
- 3.4 h  cosmetic Open Flannel (390)
- 3.4 h  cosmetic Bow Tie (380)
- 3.4 h  cosmetic Crosswalk (400)
- 3.5 h  sponsor Fizz Tsunami Soda
- 3.6 h  ride Pro Carbon Wakeboard (15000)
- 3.6 h  cosmetic Runners (350)
- 3.7 h  cosmetic Barber Shop (400)
- 3.7 h  cosmetic Ski School Vest (400)
- 3.7 h  cosmetic Holiday Shirt (410)
- 3.8 h  cosmetic Dress Shoes (400)
- 3.8 h  cosmetic High Tops (420)
- 3.8 h  cosmetic Ring Boots (400)
- 4.0 h  cosmetic Short John (410)
- 4.1 h  outfit Disco Fever
- 4.1 h  cosmetic Plaid Trousers (440)
- 4.1 h  cosmetic Chef Hat (430)
- 4.2 h  cosmetic Contour (440)
- 4.3 h  outfit Heart Shades
- 4.5 h  outfit Captain Hat
- 4.5 h  cosmetic Sunset Shirt (440)
- 4.5 h  cosmetic Blizzard Digital (480)
- 4.5 h  outfit Old Diving Suit
- 4.5 h  outfit Knight Armour
- 4.5 h  cosmetic Grandma Sweater (480)
- 4.5 h  cosmetic Neon Vest (460)
- 4.6 h  cosmetic Party Cone (490)
- 4.6 h  cosmetic Headphones, Resting (490)
- 4.7 h  cosmetic Ski Shades (480)
- 4.9 h  boat Vantano Turbo 86 (17000)
- 5.0 h  cosmetic Pine Lake Club (520)
- 5.0 h  cosmetic Dune Patrol (480)
- 5.0 h  cosmetic Grape Soda (550)
- 5.1 h  cosmetic Puffer Vest (550)
- 5.1 h  cosmetic Traffic Cone (520)
- 5.1 h  cosmetic Flame Shorts (520)
- 5.1 h  cosmetic Candy Helmet (560)
- 5.2 h  outfit Yeti Suit
- 5.2 h  sponsor Channel Splash TV
- 5.2 h  cosmetic Grass Skirt (580)
- 5.3 h  cosmetic Spiked Gloves (580)
- 5.3 h  cosmetic Football Jersey (610)
- 5.3 h  cosmetic Tiny Backpack (550)
- 5.3 h  cosmetic Moon Boots (610)
- 5.4 h  cosmetic Penguin Feet (610)
- 5.4 h  cosmetic Long John (560)
- 5.4 h  cosmetic Hotel Lobby (630)
- 5.4 h  cosmetic Number 7 (630)
- 5.5 h  cosmetic Foam Finger (660)
- 5.5 h  cosmetic Pixel Shades (610)
- 5.6 h  outfit Horned Helmet
- 5.6 h  cosmetic Lumberjack (700)
- 5.7 h  cosmetic Cowboy Hat (660)
- 5.8 h  cosmetic Big Headphones (700)
- 5.8 h  cosmetic Barn Find (720)
- 5.9 h  cosmetic Flying Cap (700)
- 6.1 h  cosmetic Ripped Jeans (660)
- 6.1 h  cosmetic Leather Vest (790)
- 6.1 h  cosmetic Champion Tights (720)
- 6.1 h  outfit Pro Carbon Suit
- 6.1 h  cosmetic Butler Gloves (790)
- 6.2 h  outfit Checkerboard Shorts
- 6.2 h  outfit Lake Crown
- 6.3 h  cosmetic Yellow Raincoat (720)
- 6.3 h  cosmetic Squid Ink (850)
- 6.4 h  cosmetic Kilt (850)
- 6.4 h  cosmetic Shark Top (850)
- 6.6 h  cosmetic Voltage (800)
- 6.6 h  cosmetic Lobster Shell (850)
- 7.3 h  ride Hydrofoil (20000)
- 7.4 h  sponsor Moonwater Watches
- 7.4 h  cosmetic Tuxedo Trousers (850)
- 7.4 h  cosmetic Full Wetsuit (870)
- 7.6 h  cosmetic Boxing Gloves (850)
- 7.6 h  cosmetic Wrestling Mask (850)
- 7.6 h  cosmetic Saturday Morning (880)
- 7.8 h  ride Carbon Race Foil (30000)
- 7.8 h  cosmetic Denim Jacket (920)
- 8.5 h  ride Borrowed Saucer
- 8.5 h  boat Ridgeline W24 (40000)
- 8.6 h  cosmetic Ember (970)
- 8.6 h  cosmetic Propeller Cap (920)
- 8.6 h  cosmetic Sunday Racer (990)
- 8.6 h  cosmetic Cowboy Boots (990)
- 8.7 h  cosmetic Aunt Sheila (1050)
- 8.8 h  cosmetic Top Hat (1050)
- 8.9 h  cosmetic Retro Ski Suit (1100)
- 8.9 h  cosmetic Patent Pending (1150)
- 9.0 h  cosmetic Sundown (970)
- 9.0 h  cosmetic Where Did I Park (1150)
- 9.2 h  cosmetic Medallion (1150)
- 9.2 h  cosmetic Shark Hood (1150)
- 9.2 h  cosmetic Moon Suit Trousers (1150)
- 9.3 h  cosmetic Dinosaur Feet (1150)
- 9.3 h  cosmetic Sombrero (1150)
- 9.4 h  cosmetic Champion Cape (1150)
- 9.4 h  cosmetic Shark Tail Pants (990)
- 9.6 h  cosmetic Mohawk Helmet (1200)
- 9.7 h  cosmetic Penguin Pants (1150)
- 9.8 h  cosmetic Campfire (1200)
- 9.8 h  cosmetic Hero Cape (1300)
- 9.9 h  cosmetic Arcade 84 (1350)
- 9.9 h  cosmetic Varsity Jacket (1400)
- 9.9 h  cosmetic Lobster Tail (1300)
- 10.0 h  cosmetic Reef Camo Suit (1400)
- 10.0 h  cosmetic Cotton Candy (1500)
- 10.1 h  cosmetic Mixtape (1500)
- 10.2 h  cosmetic Koi Pond (1350)
- 10.2 h  cosmetic Braided Viking (1500)
- 10.3 h  sponsor Rubber Duck Airlines
- 10.3 h  cosmetic Lobster Hood (1500)
- 10.5 h  cosmetic Extra Cheese (1700)
- 10.6 h  ride Royal Bathtub
- 10.6 h  look Northern Lights
- 10.7 h  cosmetic Moon Suit Top (1850)
- 10.7 h  cosmetic Conveyor Belt (1600)
- 10.7 h  cosmetic Dry Suit (1600)
- 10.7 h  cosmetic Penguin Hood (1850)
- 10.7 h  cosmetic High Score (2200)
- 10.8 h  cosmetic Lobster Claws (2050)
- 11.0 h  cosmetic Life Support Pack (1850)
- 11.5 h  ride Jet Foil (44000)
- 11.6 h  cosmetic Tuxedo Jacket (2300)
- 11.7 h  cosmetic Penguin Top (2300)
- 11.7 h  cosmetic Do Not Drink (2300)
- 11.7 h  cosmetic Issue One (2400)
- 11.9 h  cosmetic Glow Stick (2500)
- 11.9 h  cosmetic Back Alley (2700)
- 11.9 h  cosmetic Neon Summer (2750)
- 11.9 h  cosmetic Halo (2500)
- 12.0 h  cosmetic Stacked Chains (2750)
- 12.1 h  cosmetic Night Swim (3000)
- 12.1 h  cosmetic Prism (2900)
- 12.1 h  cosmetic Laser Visor (3000)
- 12.3 h  cosmetic Moon Helmet (3000)
- 12.3 h  cosmetic Old Print Wave (3200)
- 12.3 h  cosmetic Grandpa Varnish (3250)
- 12.4 h  cosmetic House Cat (2300)
- 12.4 h  cosmetic Volcano Day (3550)
- 12.5 h  cosmetic Show-Off Gold (3450)
- 12.5 h  cosmetic Cathedral (3450)
- 12.8 h  cosmetic Runway Lights (3800)
- 12.8 h  cosmetic Hot Rod (3800)
- 13.4 h  ride Living-Room Couch (58000)
- 13.5 h  cosmetic Pool Floor (4350)
- 13.6 h  cosmetic Dinosaur Belly (4750)
- 13.6 h  cosmetic Liquid Assets (4100)
- 13.7 h  cosmetic Turtle Shell (3550)
- 13.7 h  cosmetic Party Lights (4850)
- 13.8 h  cosmetic Banana Peel (4750)
- 14.0 h  cosmetic Holo Foil (5100)
- 14.1 h  cosmetic Fairy Wings (5400)
- 15.0 h  ride Hoverboard (78000)
- 15.1 h  cosmetic Full Rainbow (5400)
- 15.2 h  cosmetic Gold Chain (6100)
- 15.3 h  cosmetic Friendly Bite (5800)
- 15.6 h  cosmetic Dinosaur Tail (5800)
- 15.6 h  cosmetic Short Fuse (6900)
- 15.7 h  cosmetic Banana (6100)
- 16.0 h  cosmetic Candy Flake (6900)
- 16.1 h  cosmetic Masked Wrestler (7700)
- 16.1 h  cosmetic Dinosaur Head (6900)
- 16.1 h  cosmetic Night Drive (6900)
- 16.3 h  cosmetic Extension Lead (8100)
- 16.4 h  cosmetic Black Tie (9500)
- 16.5 h  cosmetic Jellyfish Hour (8100)
- 16.7 h  cosmetic Double Rainbow (10400)
- 16.8 h  cosmetic Tuxedo (9500)
- 17.0 h  cosmetic Angel Wings (10900)
- 17.2 h  cosmetic Broken Jetpack (14600)
- 17.3 h  cosmetic Rolling Mirror (17000)
- 17.9 h  cosmetic Shark Suit (12400)
- 18.0 h  cosmetic Lobster (18300)
- 18.2 h  cosmetic Star Hauler (22500)
- 19.6 h  boat Marlowe Offshore 38 (84000)
- 19.9 h  sponsor The Admiral’s Bank
- 21.4 h  sponsor Hollowback Root Beer
- 21.8 h  cosmetic Moon Suit (32000)
- 22.3 h  cosmetic Penguin (21000)
- 23.4 h  ride Mechanical Shark (115000)
- 24.9 h  boat Miss Thunderclap (138000)
- 25.3 h  outfit Skeleton Suit
- 25.8 h  sponsor World Tow Tour
- 27.7 h  cosmetic Inflatable Dinosaur (51500)
- 28.6 h  ride Runaway Trolley
- 29.2 h  ride Grand Piano (155000)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
