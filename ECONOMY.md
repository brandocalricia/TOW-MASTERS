# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 16 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 40 | 700 | 2 | 16.0 min | 50.6 min | 4.3 min | 10.3 min | 53 of 56 |
| average | 30 | 447 | 1 | 11.1 min | 36.2 min | 3.4 min | 7.6 min | 56 of 56 |
| strong | 23 | 287 | 2 | 8.3 min | 29.3 min | 2.9 min | 5.8 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (30.0 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 11.1 min)
- Met: A new thing every 30 to 45 min later (every 36.2 min)
- Met: No wait over 90 min for a new thing, in a typical career (80 min, worst of all careers 251)
- Met: Income per hour rises at every stage (22.0k, 42.7k, 50.4k, 55.2k, 61.9k, 66.8k, 69.9k, 75.5k, 81.2k, 89.5k)
- Met: Every map pays clearly more than the one before (pine 111, coral 135, redrock 158, neon 211, glacier 265, sunken 314, storm 357 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (250 against 377 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 57 new things in 30.0 hours, 11 of them in the first 2 hours. That leaves 46 for 1683 minutes, about one every 37.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 11.2 min early and 39.9 min later.
- Counting every shop item, it is 3.4 min early and 7.6 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 259 items in 30 hours is one every 7 min, and 45 min each would take 194 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- These are averages. The longest single wait in a typical average career is 80 min, and 251 min in the worst of the 16.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 319, 317, 363, 634, 745 Tow Bucks.

Where an average player's money comes from: sponsor pays 62%, map pays 20%, score 10%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 3.0 | 22000 | 47 |
| 3.0 to 5.9 | 42700 | 103 |
| 5.9 to 8.9 | 50400 | 146 |
| 8.9 to 11.9 | 55200 | 163 |
| 11.9 to 14.9 | 61900 | 177 |
| 14.9 to 17.8 | 66800 | 188 |
| 17.8 to 20.8 | 69900 | 195 |
| 20.8 to 23.8 | 75500 | 204 |
| 23.8 to 26.8 | 81200 | 213 |
| 26.8 to 29.7 | 89500 | 227 |

Prices follow it. A look worth 600 in the shop lists costs 230, one worth 1,000 620, 3,000 5400, and the dearest costume 54500. Early things become small change, and the last rides and boats take 29 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  sponsor Gus’s Bait Shop
- 0.2 h  ride Trick Skis (2300)
- 0.4 h  map Redrock Run
- 0.4 h  cosmetic Sun Visor (230)
- 0.4 h  cosmetic Slides with Socks (230)
- 0.4 h  cosmetic Shark Mitts (230)
- 0.4 h  cosmetic Shark Slippers (230)
- 0.4 h  cosmetic Pool Lane Blue (240)
- 0.4 h  driver Captain Nigel
- 0.4 h  sponsor Lakeside Snack Bar
- 0.6 h  ride Kneeboard (5800)
- 0.7 h  cosmetic Lifeguard Red (240)
- 0.8 h  map Neon Harbor
- 0.8 h  cosmetic High-Vis Vest (240)
- 0.8 h  cosmetic Neck Bandana (240)
- 0.9 h  map Glacier Fjord
- 0.9 h  sponsor Soggy Sock Laundry
- 1.0 h  ride Beginner Wakeboard (7500)
- 1.0 h  cosmetic Stem Shoes (160)
- 1.0 h  cosmetic Backwards Cap (250)
- 1.0 h  cosmetic Racing Goggles (240)
- 1.0 h  cosmetic Garden Hose (260)
- 1.0 h  cosmetic Rope Gloves (250)
- 1.0 h  cosmetic Mesh Top (260)
- 1.1 h  cosmetic Shell Necklace (260)
- 1.1 h  cosmetic Foam Clogs (270)
- 1.2 h  cosmetic Beanie (270)
- 1.2 h  cosmetic Neoprene Boots (260)
- 1.2 h  cosmetic Fingerless Gloves (280)
- 1.2 h  cosmetic Pool Party (270)
- 1.3 h  cosmetic Bucket Hat (300)
- 1.3 h  cosmetic Eye Patch (300)
- 1.3 h  cosmetic Rain Boots (310)
- 1.3 h  cosmetic Flower Lei (310)
- 1.4 h  sponsor Big Dave’s Boat Repair
- 1.4 h  cosmetic Tidal (300)
- 1.4 h  cosmetic Lobster Feet (310)
- 1.4 h  cosmetic Bubblegum (320)
- 1.5 h  cosmetic Sour Lime (320)
- 1.6 h  cosmetic Sailor Tee (320)
- 1.9 h  cosmetic Banana (7000)
- 2.1 h  outfit Captain Hat
- 2.3 h  boat Sundowner 19 (9000)
- 2.3 h  cosmetic Tie-Dye Tee (320)
- 2.4 h  cosmetic Grey Sweats (290)
- 2.4 h  cosmetic Dive Mask (330)
- 2.4 h  cosmetic Round Shades (340)
- 2.4 h  cosmetic Durag (320)
- 2.4 h  cosmetic Long Rash Guard (340)
- 2.5 h  cosmetic Wet Skate Shoes (350)
- 2.5 h  cosmetic Mint Rinse (360)
- 2.5 h  cosmetic Peach Fizz (360)
- 2.6 h  cosmetic Cargo Shorts (380)
- 2.7 h  cosmetic Long Scarf (380)
- 2.8 h  cosmetic Aviators (370)
- 2.8 h  cosmetic Referee Shirt (360)
- 2.8 h  cosmetic Neon Tights (390)
- 2.9 h  map Sunken City
- 2.9 h  cosmetic Spray Goggles (390)
- 2.9 h  cosmetic Track Joggers (400)
- 2.9 h  cosmetic Wake Boots (390)
- 2.9 h  cosmetic Floral Shorts (390)
- 2.9 h  cosmetic Blue Raspberry (420)
- 3.0 h  sponsor Quack Sunscreen
- 3.0 h  cosmetic Hoodie (420)
- 3.0 h  cosmetic Marsh Camo (430)
- 3.1 h  cosmetic Wake Helmet (410)
- 3.1 h  cosmetic Impact Vest (430)
- 3.1 h  cosmetic Bunny Ears (450)
- 3.2 h  cosmetic Corner Diner (460)
- 3.2 h  cosmetic Runners (440)
- 3.4 h  cosmetic Slim Vest (470)
- 3.4 h  cosmetic Star Shades (470)
- 3.4 h  cosmetic Hoops Jersey (460)
- 3.4 h  cosmetic Driving Gloves (460)
- 3.4 h  cosmetic Fuzzy Bucket Hat (480)
- 3.7 h  ride Wakeskate (9500)
- 3.7 h  cosmetic Barber Shop (500)
- 3.7 h  cosmetic Bow Tie (480)
- 3.8 h  look Floor Is Lava
- 4.1 h  ride Barefoot (11000)
- 4.1 h  cosmetic Ski School Vest (500)
- 4.4 h  cosmetic Open Flannel (490)
- 4.4 h  cosmetic Ring Boots (500)
- 4.4 h  cosmetic Crosswalk (500)
- 4.8 h  ride Pro Carbon Wakeboard (14000)
- 4.9 h  map Storm Front
- 5.2 h  boat Vantano Turbo 86 (16000)
- 5.3 h  cosmetic Holiday Shirt (510)
- 5.3 h  cosmetic Short John (510)
- 5.3 h  boat Sir Quacksalot
- 5.3 h  cosmetic Chef Hat (540)
- 5.3 h  cosmetic Contour (550)
- 5.3 h  cosmetic High Tops (520)
- 5.5 h  outfit Knight Armour
- 5.5 h  sponsor Fizz Tsunami Soda
- 5.5 h  cosmetic Plaid Trousers (550)
- 5.5 h  cosmetic Dress Shoes (500)
- 5.5 h  cosmetic Sunset Shirt (550)
- 5.5 h  cosmetic Dune Patrol (590)
- 5.5 h  outfit Yeti Suit
- 5.5 h  cosmetic Blizzard Digital (590)
- 5.5 h  cosmetic Grandma Sweater (590)
- 5.5 h  cosmetic Neon Vest (570)
- 5.5 h  cosmetic Party Cone (610)
- 5.6 h  outfit Disco Fever
- 5.6 h  look Solid Gold
- 5.7 h  outfit Checkerboard Shorts
- 5.7 h  cosmetic Pine Lake Club (640)
- 5.7 h  cosmetic Headphones, Resting (610)
- 5.8 h  cosmetic Ski Shades (590)
- 5.8 h  cosmetic Traffic Cone (640)
- 5.8 h  cosmetic Puffer Vest (680)
- 5.8 h  cosmetic Grape Soda (680)
- 5.8 h  cosmetic Flame Shorts (640)
- 5.8 h  cosmetic Candy Helmet (690)
- 6.0 h  outfit Horned Helmet
- 6.0 h  cosmetic Grass Skirt (720)
- 6.1 h  cosmetic Spiked Gloves (720)
- 6.2 h  cosmetic Tiny Backpack (680)
- 6.4 h  cosmetic Pixel Shades (750)
- 6.4 h  cosmetic Long John (690)
- 6.6 h  cosmetic Masked Wrestler (8700)
- 6.6 h  cosmetic Penguin Feet (750)
- 6.7 h  cosmetic Number 7 (770)
- 6.7 h  cosmetic Ripped Jeans (820)
- 6.7 h  cosmetic Hotel Lobby (770)
- 6.7 h  cosmetic Foam Finger (820)
- 6.7 h  cosmetic Lumberjack (860)
- 6.9 h  sponsor Channel Splash TV
- 6.9 h  cosmetic Cowboy Hat (820)
- 6.9 h  cosmetic Flying Cap (860)
- 7.1 h  cosmetic Football Jersey (750)
- 7.1 h  cosmetic Big Headphones (860)
- 7.1 h  cosmetic Barn Find (890)
- 7.1 h  cosmetic Yellow Raincoat (890)
- 7.2 h  outfit Heart Shades
- 7.2 h  cosmetic Butler Gloves (960)
- 7.3 h  look Northern Lights
- 7.3 h  cosmetic Squid Ink (1050)
- 7.4 h  cosmetic Saturday Morning (1050)
- 7.5 h  cosmetic Leather Vest (960)
- 7.5 h  cosmetic Full Wetsuit (1050)
- 7.7 h  cosmetic Kilt (1050)
- 7.7 h  cosmetic Voltage (980)
- 7.7 h  cosmetic Tuxedo Trousers (1050)
- 7.8 h  outfit Old Diving Suit
- 7.8 h  cosmetic Shark Top (1050)
- 7.9 h  cosmetic Boxing Gloves (1050)
- 8.0 h  cosmetic Propeller Cap (1100)
- 8.2 h  cosmetic Lobster Shell (1050)
- 8.2 h  cosmetic Denim Jacket (1100)
- 8.2 h  cosmetic Ember (1150)
- 8.2 h  cosmetic Sunday Racer (1200)
- 8.4 h  outfit Pro Carbon Suit
- 8.4 h  outfit Lake Crown
- 8.4 h  ride Hydrofoil (18500)
- 8.5 h  cosmetic Cowboy Boots (1200)
- 8.5 h  cosmetic Shark Tail Pants (1200)
- 8.6 h  cosmetic Sundown (1150)
- 8.8 h  cosmetic Aunt Sheila (1300)
- 8.9 h  cosmetic Top Hat (1300)
- 9.0 h  sponsor Moonwater Watches
- 9.0 h  cosmetic Patent Pending (1400)
- 9.1 h  ride Runaway Trolley
- 9.1 h  cosmetic Where Did I Park (1400)
- 9.3 h  cosmetic Retro Ski Suit (1300)
- 9.3 h  cosmetic Medallion (1400)
- 9.3 h  cosmetic Sombrero (1400)
- 9.3 h  cosmetic Dinosaur Feet (1400)
- 9.7 h  cosmetic Shark Hood (1400)
- 10.0 h  cosmetic Tuxedo (10600)
- 10.0 h  cosmetic Penguin Pants (1400)
- 10.2 h  cosmetic Hero Cape (1550)
- 10.2 h  cosmetic Lobster Tail (1550)
- 10.3 h  cosmetic Arcade 84 (1600)
- 10.3 h  cosmetic Mohawk Helmet (1450)
- 10.5 h  cosmetic Koi Pond (1600)
- 10.6 h  look Deep Space
- 10.7 h  ride Carbon Race Foil (27000)
- 10.9 h  cosmetic Campfire (1450)
- 10.9 h  cosmetic Reef Camo Suit (1700)
- 11.0 h  cosmetic Cotton Candy (1750)
- 11.0 h  cosmetic Mixtape (1750)
- 11.1 h  cosmetic Lobster Hood (1750)
- 11.2 h  cosmetic Varsity Jacket (1650)
- 11.5 h  cosmetic Shark Suit (13800)
- 11.5 h  cosmetic Dry Suit (1900)
- 11.5 h  cosmetic Braided Viking (1750)
- 11.6 h  cosmetic Penguin Hood (2200)
- 11.7 h  ride Borrowed Saucer
- 11.8 h  cosmetic Lobster Claws (2450)
- 11.9 h  cosmetic High Score (2600)
- 11.9 h  cosmetic Conveyor Belt (1900)
- 11.9 h  cosmetic Extra Cheese (2000)
- 11.9 h  cosmetic House Cat (2700)
- 11.9 h  cosmetic Issue One (2800)
- 12.1 h  cosmetic Do Not Drink (2700)
- 12.2 h  cosmetic Penguin Top (2700)
- 12.2 h  cosmetic Glow Stick (2950)
- 12.5 h  cosmetic Lobster (20000)
- 12.6 h  cosmetic Neon Summer (3200)
- 12.6 h  cosmetic Stacked Chains (3200)
- 13.1 h  boat Ridgeline W24 (31000)
- 13.4 h  sponsor Rubber Duck Airlines
- 13.5 h  cosmetic Halo (2950)
- 13.6 h  cosmetic Back Alley (3150)
- 13.8 h  cosmetic Prism (3400)
- 14.2 h  look Liquid Chrome
- 14.5 h  ride Jet Foil (32000)
- 14.6 h  cosmetic Old Print Wave (3750)
- 14.9 h  cosmetic Grandpa Varnish (3800)
- 15.0 h  cosmetic Laser Visor (3500)
- 15.0 h  cosmetic Show-Off Gold (4000)
- 15.0 h  sponsor The Admiral’s Bank
- 15.1 h  cosmetic Night Swim (3500)
- 15.5 h  cosmetic Penguin (23000)
- 15.6 h  cosmetic Turtle Shell (4100)
- 15.9 h  cosmetic Volcano Day (4100)
- 16.0 h  cosmetic Hot Rod (4400)
- 16.1 h  cosmetic Cathedral (4000)
- 16.4 h  outfit Skeleton Suit
- 16.5 h  ride Living-Room Couch (35500)
- 16.6 h  cosmetic Runway Lights (4400)
- 16.6 h  cosmetic Dinosaur Belly (5400)
- 16.8 h  cosmetic Pool Floor (5000)
- 16.8 h  cosmetic Liquid Assets (4750)
- 16.9 h  cosmetic Holo Foil (5800)
- 17.0 h  cosmetic Party Lights (5600)
- 17.1 h  cosmetic Full Rainbow (6200)
- 17.1 h  cosmetic Friendly Bite (6600)
- 17.6 h  ride Hoverboard (37000)
- 17.8 h  cosmetic Fairy Wings (6200)
- 18.3 h  boat Marlowe Offshore 38 (38000)
- 18.6 h  cosmetic Gold Chain (7000)
- 19.5 h  ride Mechanical Shark (40000)
- 19.8 h  cosmetic Dinosaur Tail (6600)
- 19.9 h  cosmetic Candy Flake (7800)
- 20.0 h  outfit Moon Suit
- 20.1 h  cosmetic Dinosaur Head (7800)
- 20.2 h  cosmetic Extension Lead (9200)
- 20.3 h  look Star Hauler
- 20.4 h  look Rolling Mirror
- 20.7 h  sponsor Hollowback Root Beer
- 21.0 h  cosmetic Jellyfish Hour (9200)
- 21.7 h  boat Miss Thunderclap (42000)
- 21.8 h  cosmetic Short Fuse (7800)
- 22.0 h  cosmetic Night Drive (7800)
- 22.2 h  cosmetic Black Tie (10600)
- 22.9 h  ride Grand Piano (43500)
- 23.4 h  cosmetic Double Rainbow (11600)
- 24.1 h  cosmetic Inflatable Dinosaur (54500)
- 24.7 h  cosmetic Angel Wings (12200)
- 25.8 h  ride Royal Bathtub
- 25.8 h  sponsor World Tow Tour
- 27.1 h  cosmetic Broken Jetpack (16200)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
