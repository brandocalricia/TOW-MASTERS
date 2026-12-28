# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 41 | 777 | 2 | 20.1 min | 60.0 min | 3.9 min | 13.7 min | 54 of 56 |
| average | 28 | 464 | 1 | 10.1 min | 42.9 min | 2.8 min | 9.7 min | 56 of 56 |
| strong | 24 | 324 | 2 | 8.0 min | 38.2 min | 2.4 min | 8.2 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (27.9 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.1 min)
- Met: A new thing every 30 to 45 min later (every 42.9 min)
- Met: Income per hour rises at every stage (26.8k, 49.5k, 54.1k, 58.4k, 64.1k, 64.5k, 66.4k, 83.1k, 85.7k, 96.2k)
- Met: Every map pays clearly more than the one before (pine 133, coral 149, redrock 174, neon 210, glacier 268, sunken 314, storm 381 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (267 against 391 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 49 new things in 27.9 hours, 12 of them in the first 2 hours. That leaves 37 for 1557 minutes, about one every 42.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.4 min early and 49.9 min later, which misses the target of 30 to 45.
- Counting every shop item, it is 2.8 min early and 9.7 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 207 items in 30 hours is one every 9 min, and 45 min each would take 155 hours.
- These are averages. The longest single wait in a typical average career is 217 min.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 284, 325, 486, 880, 733 Tow Bucks.

Where an average player's money comes from: sponsor pays 60%, map pays 19%, score 12%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.4, Neon Harbor x1.7, Glacier Fjord x2, Sunken City x2.5, Storm Front x3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 138 stars x2, 160 stars x2.25, 178 stars x2.55, 194 stars x2.9, 208 stars x3.3, 220 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.8 | 26800 | 47 |
| 2.8 to 5.7 | 49500 | 112 |
| 5.7 to 8.5 | 54100 | 149 |
| 8.5 to 11.3 | 58400 | 169 |
| 11.3 to 14.1 | 64100 | 179 |
| 14.1 to 17.0 | 64500 | 183 |
| 17.0 to 19.8 | 66400 | 188 |
| 19.8 to 22.6 | 83100 | 206 |
| 22.6 to 25.4 | 85700 | 212 |
| 25.4 to 28.3 | 96200 | 229 |

Prices follow it. A look worth 600 in the shop lists costs 180, one worth 1,000 500, 3,000 4750, and the dearest costume 51500. Early things become small change, and the last rides and boats take 97 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Sun Visor (180)
- 0.3 h  cosmetic Shark Slippers (180)
- 0.3 h  cosmetic Lifeguard Red (190)
- 0.3 h  cosmetic Stem Shoes (120)
- 0.4 h  map Redrock Run
- 0.4 h  cosmetic Rope Gloves (190)
- 0.4 h  cosmetic Pool Lane Blue (190)
- 0.4 h  cosmetic Shark Mitts (180)
- 0.5 h  sponsor Lakeside Snack Bar
- 0.6 h  ride Kneeboard (3300)
- 0.7 h  cosmetic Racing Goggles (190)
- 0.8 h  cosmetic Backwards Cap (190)
- 0.8 h  cosmetic Pool Party (210)
- 0.8 h  cosmetic Neck Bandana (190)
- 0.9 h  cosmetic Garden Hose (200)
- 1.0 h  cosmetic Beanie (210)
- 1.1 h  cosmetic Shell Necklace (210)
- 1.1 h  cosmetic Fingerless Gloves (220)
- 1.2 h  cosmetic Neoprene Boots (210)
- 1.2 h  cosmetic Bucket Hat (230)
- 1.2 h  cosmetic Tidal (230)
- 1.2 h  cosmetic Lobster Feet (240)
- 1.3 h  driver Captain Nigel
- 1.3 h  sponsor Soggy Sock Laundry
- 1.3 h  cosmetic Sailor Tee (250)
- 1.3 h  cosmetic Dive Mask (260)
- 1.3 h  cosmetic Long Rash Guard (270)
- 1.4 h  cosmetic Peach Fizz (280)
- 1.4 h  cosmetic Sour Lime (250)
- 1.4 h  cosmetic Wet Skate Shoes (280)
- 1.7 h  ride Borrowed Saucer
- 1.7 h  ride Beginner Wakeboard (5200)
- 1.8 h  cosmetic Bubblegum (250)
- 2.0 h  look Deep Space
- 2.2 h  outfit Captain Hat
- 2.2 h  boat Sundowner 19 (6500)
- 2.2 h  cosmetic Mint Rinse (280)
- 2.2 h  cosmetic Aviators (290)
- 2.2 h  cosmetic Wake Boots (310)
- 2.2 h  sponsor Big Dave’s Boat Repair
- 2.2 h  cosmetic Floral Shorts (310)
- 2.2 h  cosmetic Spray Goggles (310)
- 2.2 h  cosmetic Moon Gloves (320)
- 2.2 h  cosmetic Blue Raspberry (330)
- 2.2 h  map Neon Harbor
- 2.2 h  cosmetic Wake Helmet (320)
- 2.2 h  cosmetic Banana Tights (320)
- 2.3 h  cosmetic Impact Vest (340)
- 2.3 h  cosmetic Slim Vest (370)
- 2.3 h  look Liquid Chrome
- 2.5 h  ride Wakeskate (7800)
- 2.5 h  cosmetic Corner Diner (370)
- 2.6 h  cosmetic Barber Shop (400)
- 2.6 h  cosmetic Bow Tie (380)
- 2.7 h  map Glacier Fjord
- 2.7 h  cosmetic Ski School Vest (400)
- 2.9 h  map Sunken City
- 2.9 h  ride Barefoot (11000)
- 2.9 h  look Floor Is Lava
- 2.9 h  sponsor Quack Sunscreen
- 2.9 h  cosmetic Crosswalk (400)
- 2.9 h  cosmetic Marsh Camo (340)
- 3.0 h  cosmetic Dress Shoes (400)
- 3.0 h  cosmetic Short John (410)
- 3.0 h  cosmetic Holiday Shirt (410)
- 3.1 h  cosmetic Contour (440)
- 3.1 h  cosmetic Ring Boots (400)
- 3.1 h  cosmetic Blizzard Digital (480)
- 3.1 h  map Storm Front
- 3.2 h  ride Pro Carbon Wakeboard (15000)
- 3.2 h  cosmetic Dune Patrol (480)
- 3.2 h  cosmetic Party Cone (490)
- 3.3 h  cosmetic Flame Shorts (520)
- 3.3 h  cosmetic Pine Lake Club (520)
- 3.3 h  cosmetic Long John (560)
- 3.7 h  boat Vantano Turbo 86 (17000)
- 3.7 h  cosmetic Candy Helmet (560)
- 3.7 h  cosmetic Moon Boots (610)
- 3.7 h  cosmetic Penguin Feet (610)
- 3.7 h  cosmetic Grape Soda (550)
- 3.8 h  outfit Yeti Suit
- 3.8 h  cosmetic Number 7 (630)
- 3.8 h  cosmetic Neon Vest (460)
- 3.9 h  cosmetic Flying Cap (700)
- 3.9 h  cosmetic Hotel Lobby (630)
- 4.0 h  cosmetic Champion Tights (720)
- 4.1 h  sponsor Fizz Tsunami Soda
- 4.1 h  cosmetic Lumberjack (700)
- 4.2 h  look Solid Gold
- 4.2 h  cosmetic Barn Find (720)
- 4.2 h  cosmetic Butler Gloves (790)
- 4.2 h  cosmetic Shark Top (850)
- 4.3 h  outfit Checkerboard Shorts
- 4.5 h  cosmetic Tuxedo Trousers (850)
- 4.5 h  cosmetic Lobster Shell (850)
- 4.5 h  cosmetic Voltage (800)
- 4.5 h  cosmetic Full Wetsuit (870)
- 4.5 h  cosmetic Saturday Morning (880)
- 4.6 h  cosmetic Wrestling Mask (850)
- 4.6 h  cosmetic Sundown (970)
- 4.6 h  cosmetic Gold Chain (920)
- 4.7 h  cosmetic Sunday Racer (990)
- 4.8 h  cosmetic Squid Ink (850)
- 4.8 h  cosmetic Aunt Sheila (1050)
- 4.9 h  cosmetic Shark Tail Pants (990)
- 4.9 h  cosmetic Retro Ski Suit (1100)
- 5.0 h  outfit Heart Shades
- 5.0 h  cosmetic Ember (970)
- 5.0 h  cosmetic Shark Hood (1150)
- 5.3 h  outfit Disco Fever
- 5.4 h  ride Hydrofoil (20000)
- 5.5 h  cosmetic Moon Suit Trousers (1150)
- 6.0 h  outfit Old Diving Suit
- 6.0 h  ride Carbon Race Foil (30000)
- 6.1 h  cosmetic Where Did I Park (1150)
- 6.1 h  cosmetic Dinosaur Feet (1150)
- 6.1 h  cosmetic Penguin Pants (1150)
- 6.1 h  cosmetic Campfire (1200)
- 6.2 h  cosmetic Lobster Tail (1300)
- 6.4 h  cosmetic Patent Pending (1150)
- 6.6 h  cosmetic Champion Cape (1150)
- 6.6 h  outfit Knight Armour
- 6.7 h  outfit Horned Helmet
- 7.1 h  boat Ridgeline W24 (40000)
- 7.1 h  sponsor Channel Splash TV
- 7.1 h  cosmetic Koi Pond (1350)
- 7.2 h  cosmetic Arcade 84 (1350)
- 7.2 h  cosmetic Cotton Candy (1500)
- 7.2 h  cosmetic Reef Camo Suit (1400)
- 7.2 h  cosmetic Lobster Hood (1500)
- 7.3 h  cosmetic Mixtape (1500)
- 7.3 h  cosmetic Extra Cheese (1700)
- 7.5 h  cosmetic Dry Suit (1600)
- 7.5 h  cosmetic Life Support Pack (1850)
- 7.5 h  cosmetic Moon Suit Top (1850)
- 7.7 h  cosmetic Conveyor Belt (1600)
- 7.7 h  cosmetic High Score (2200)
- 7.8 h  cosmetic Penguin Hood (1850)
- 7.9 h  outfit Pro Carbon Suit
- 7.9 h  outfit Lake Crown
- 8.1 h  cosmetic Lobster Claws (2050)
- 8.3 h  cosmetic Tuxedo Jacket (2300)
- 8.3 h  cosmetic House Cat (2300)
- 8.5 h  cosmetic Penguin Top (2300)
- 8.7 h  cosmetic Do Not Drink (2300)
- 8.8 h  look Northern Lights
- 8.8 h  cosmetic Issue One (2400)
- 8.8 h  cosmetic Back Alley (2700)
- 9.1 h  cosmetic Prism (2900)
- 9.1 h  cosmetic Neon Summer (2750)
- 9.2 h  sponsor Moonwater Watches
- 9.3 h  cosmetic Glow Stick (2500)
- 9.4 h  cosmetic Night Swim (3000)
- 9.4 h  cosmetic Grandpa Varnish (3250)
- 9.5 h  cosmetic Moon Helmet (3000)
- 9.6 h  cosmetic Old Print Wave (3200)
- 9.7 h  cosmetic Cathedral (3450)
- 9.9 h  cosmetic Runway Lights (3800)
- 9.9 h  cosmetic Show-Off Gold (3450)
- 10.0 h  cosmetic Volcano Day (3550)
- 10.0 h  cosmetic Hot Rod (3800)
- 10.1 h  cosmetic Pool Floor (4350)
- 10.2 h  cosmetic Banana Peel (4750)
- 10.2 h  cosmetic Liquid Assets (4100)
- 10.3 h  cosmetic Party Lights (4850)
- 10.6 h  cosmetic Dinosaur Belly (4750)
- 10.7 h  cosmetic Full Rainbow (5400)
- 10.8 h  cosmetic Holo Foil (5100)
- 11.2 h  ride Jet Foil (44000)
- 12.2 h  ride Living-Room Couch (58000)
- 12.3 h  cosmetic Friendly Bite (5800)
- 12.3 h  cosmetic Gold Chain (6100)
- 12.4 h  boat Sir Quacksalot
- 12.4 h  cosmetic Dinosaur Tail (5800)
- 12.5 h  cosmetic Night Drive (6900)
- 12.8 h  cosmetic Banana (6100)
- 12.9 h  cosmetic Candy Flake (6900)
- 13.0 h  cosmetic Short Fuse (6900)
- 13.2 h  cosmetic Dinosaur Head (6900)
- 13.8 h  sponsor Rubber Duck Airlines
- 13.9 h  cosmetic Extension Lead (8100)
- 14.3 h  cosmetic Black Tie (9500)
- 14.7 h  cosmetic Tuxedo (9500)
- 15.0 h  cosmetic Jellyfish Hour (8100)
- 15.2 h  cosmetic Double Rainbow (10400)
- 15.4 h  cosmetic Rolling Mirror (17000)
- 15.5 h  cosmetic Masked Wrestler (7700)
- 15.6 h  ride Royal Bathtub
- 15.6 h  cosmetic Shark Suit (12400)
- 16.0 h  cosmetic Lobster (18300)
- 16.4 h  cosmetic Penguin (21000)
- 16.6 h  cosmetic Star Hauler (22500)
- 17.8 h  ride Hoverboard (78000)
- 19.1 h  boat Marlowe Offshore 38 (84000)
- 19.5 h  sponsor The Admiral’s Bank
- 20.6 h  sponsor Hollowback Root Beer
- 21.1 h  cosmetic Moon Suit (32000)
- 22.5 h  ride Mechanical Shark (115000)
- 23.4 h  outfit Skeleton Suit
- 23.9 h  boat Miss Thunderclap (138000)
- 24.6 h  sponsor World Tow Tour
- 26.5 h  cosmetic Inflatable Dinosaur (51500)
- 27.9 h  ride Grand Piano (155000)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
