# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 16 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 41 | 816 | 2 | 17.7 min | 48.6 min | 4.2 min | 10.3 min | 55 of 56 |
| average | 29 | 432 | 1 | 10.8 min | 35.9 min | 3.2 min | 7.5 min | 56 of 56 |
| strong | 23 | 289 | 2 | 8.0 min | 29.5 min | 3.0 min | 5.7 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.3 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.8 min)
- Met: A new thing every 30 to 45 min later (every 35.9 min)
- Met: No wait over 90 min for a new thing, in a typical career (81 min, worst of all careers 108)
- Met: Income per hour rises at every stage (25.2k, 42.9k, 50.8k, 57.7k, 62.6k, 67.4k, 68.5k, 76.4k, 84.2k, 89.6k)
- Met: Every map pays clearly more than the one before (pine 119, coral 131, redrock 166, neon 210, glacier 252, sunken 302, storm 368 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (258 against 377 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 57 new things in 29.3 hours, 12 of them in the first 2 hours. That leaves 45 for 1640 minutes, about one every 36.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 11.2 min early and 39.5 min later.
- Counting every shop item, it is 3.2 min early and 7.5 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 257 items in 30 hours is one every 7 min, and 45 min each would take 193 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- These are averages. The longest single wait in a typical average career is 81 min, and 108 min in the worst of the 16.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 266, 317, 325, 714, 780 Tow Bucks.

Where an average player's money comes from: sponsor pays 62%, map pays 20%, score 10%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.9 | 25200 | 47 |
| 2.9 to 5.9 | 42900 | 112 |
| 5.9 to 8.8 | 50800 | 149 |
| 8.8 to 11.7 | 57700 | 166 |
| 11.7 to 14.6 | 62600 | 178 |
| 14.6 to 17.6 | 67400 | 186 |
| 17.6 to 20.5 | 68500 | 194 |
| 20.5 to 23.4 | 76400 | 202 |
| 23.4 to 26.4 | 84200 | 213 |
| 26.4 to 29.3 | 89600 | 227 |

Prices follow it. A look worth 600 in the shop lists costs 230, one worth 1,000 620, 3,000 5400, and the dearest costume 54500. Early things become small change, and the last rides and boats take 29 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Sun Visor (230)
- 0.3 h  cosmetic Shark Mitts (230)
- 0.6 h  ride Trick Skis (2300)
- 0.6 h  cosmetic Slides with Socks (230)
- 0.7 h  sponsor Lakeside Snack Bar
- 0.7 h  cosmetic Lifeguard Red (240)
- 0.8 h  cosmetic Shark Slippers (230)
- 0.8 h  cosmetic Stem Shoes (160)
- 0.8 h  cosmetic High-Vis Vest (240)
- 0.9 h  cosmetic Pool Lane Blue (240)
- 0.9 h  cosmetic Racing Goggles (240)
- 1.0 h  cosmetic Rope Gloves (250)
- 1.1 h  map Redrock Run
- 1.2 h  cosmetic Neck Bandana (240)
- 1.2 h  cosmetic Garden Hose (260)
- 1.2 h  cosmetic Backwards Cap (250)
- 1.2 h  cosmetic Neoprene Boots (260)
- 1.4 h  driver Captain Nigel
- 1.4 h  cosmetic Mesh Top (260)
- 1.4 h  cosmetic Shell Necklace (260)
- 1.4 h  cosmetic Pool Party (270)
- 1.4 h  sponsor Soggy Sock Laundry
- 1.4 h  ride Borrowed Saucer
- 1.4 h  cosmetic Fingerless Gloves (280)
- 1.4 h  cosmetic Grey Sweats (290)
- 1.4 h  cosmetic Tidal (300)
- 1.5 h  boat Sir Quacksalot
- 1.5 h  outfit Checkerboard Shorts
- 1.7 h  ride Kneeboard (5800)
- 1.7 h  cosmetic Beanie (270)
- 1.7 h  cosmetic Foam Clogs (270)
- 1.8 h  cosmetic Eye Patch (300)
- 1.9 h  map Neon Harbor
- 1.9 h  sponsor Big Dave’s Boat Repair
- 1.9 h  ride Beginner Wakeboard (7500)
- 1.9 h  cosmetic Bucket Hat (300)
- 2.1 h  cosmetic Rain Boots (310)
- 2.2 h  map Glacier Fjord
- 2.3 h  boat Sundowner 19 (9000)
- 2.6 h  ride Wakeskate (9500)
- 2.6 h  cosmetic Lobster Feet (310)
- 2.6 h  cosmetic Flower Lei (310)
- 2.6 h  cosmetic Bubblegum (320)
- 2.7 h  cosmetic Tie-Dye Tee (320)
- 2.7 h  cosmetic Durag (320)
- 2.7 h  cosmetic Sailor Tee (320)
- 2.7 h  cosmetic Sour Lime (320)
- 2.9 h  cosmetic Round Shades (340)
- 2.9 h  cosmetic Wet Skate Shoes (350)
- 2.9 h  cosmetic Long Rash Guard (340)
- 3.0 h  cosmetic Mint Rinse (360)
- 3.0 h  cosmetic Peach Fizz (360)
- 3.1 h  map Sunken City
- 3.1 h  sponsor Quack Sunscreen
- 3.2 h  ride Barefoot (11000)
- 3.2 h  cosmetic Dive Mask (330)
- 3.2 h  cosmetic Referee Shirt (360)
- 3.2 h  cosmetic Cargo Shorts (380)
- 3.4 h  cosmetic Floral Shorts (390)
- 3.4 h  cosmetic Long Scarf (380)
- 3.5 h  map Storm Front
- 3.5 h  look Floor Is Lava
- 3.5 h  cosmetic Neon Tights (390)
- 3.5 h  cosmetic Spray Goggles (390)
- 3.5 h  cosmetic Track Joggers (400)
- 3.7 h  ride Pro Carbon Wakeboard (14000)
- 3.7 h  cosmetic Wake Boots (390)
- 3.7 h  cosmetic Wake Helmet (410)
- 3.9 h  cosmetic Blue Raspberry (420)
- 3.9 h  cosmetic Banana Tights (400)
- 3.9 h  cosmetic Marsh Camo (430)
- 4.0 h  cosmetic Impact Vest (430)
- 4.0 h  cosmetic Hoodie (420)
- 4.0 h  cosmetic Runners (440)
- 4.2 h  outfit Heart Shades
- 4.3 h  cosmetic Corner Diner (460)
- 4.4 h  cosmetic Aviators (370)
- 4.6 h  boat Vantano Turbo 86 (16000)
- 4.7 h  sponsor Fizz Tsunami Soda
- 4.7 h  cosmetic Bunny Ears (450)
- 4.7 h  cosmetic Driving Gloves (460)
- 4.7 h  cosmetic Star Shades (470)
- 4.7 h  cosmetic Slim Vest (470)
- 4.8 h  cosmetic Hoops Jersey (460)
- 4.9 h  look Northern Lights
- 4.9 h  cosmetic Bow Tie (480)
- 5.1 h  outfit Knight Armour
- 5.1 h  cosmetic Barber Shop (500)
- 5.1 h  cosmetic Fuzzy Bucket Hat (480)
- 5.1 h  cosmetic Crosswalk (500)
- 5.1 h  cosmetic Dress Shoes (500)
- 5.1 h  cosmetic Ring Boots (500)
- 5.1 h  cosmetic Holiday Shirt (510)
- 5.2 h  cosmetic Short John (510)
- 5.2 h  cosmetic Ski School Vest (500)
- 5.3 h  cosmetic Chef Hat (540)
- 5.3 h  cosmetic Contour (550)
- 5.3 h  look Solid Gold
- 5.3 h  cosmetic Open Flannel (490)
- 5.3 h  cosmetic Sunset Shirt (550)
- 5.5 h  cosmetic Plaid Trousers (550)
- 5.5 h  cosmetic Neon Vest (570)
- 5.5 h  cosmetic Dune Patrol (590)
- 5.6 h  cosmetic Grandma Sweater (590)
- 5.6 h  cosmetic Blizzard Digital (590)
- 5.7 h  cosmetic High Tops (520)
- 5.7 h  cosmetic Party Cone (610)
- 5.7 h  cosmetic Pine Lake Club (640)
- 5.7 h  cosmetic Headphones, Resting (610)
- 5.7 h  cosmetic Ski Shades (590)
- 5.8 h  cosmetic Grape Soda (680)
- 5.9 h  sponsor Channel Splash TV
- 5.9 h  cosmetic Traffic Cone (640)
- 5.9 h  cosmetic Flame Shorts (640)
- 5.9 h  cosmetic Long John (690)
- 5.9 h  cosmetic Candy Helmet (690)
- 6.1 h  outfit Yeti Suit
- 6.1 h  cosmetic Puffer Vest (680)
- 6.1 h  cosmetic Spiked Gloves (720)
- 6.1 h  cosmetic Tiny Backpack (680)
- 6.1 h  cosmetic Grass Skirt (720)
- 6.1 h  cosmetic Pixel Shades (750)
- 6.1 h  outfit Horned Helmet
- 6.1 h  cosmetic Penguin Feet (750)
- 6.1 h  cosmetic Number 7 (770)
- 6.2 h  cosmetic Ripped Jeans (820)
- 6.2 h  cosmetic Football Jersey (750)
- 6.2 h  cosmetic Hotel Lobby (770)
- 6.2 h  outfit Captain Hat
- 6.3 h  cosmetic Lumberjack (860)
- 6.3 h  cosmetic Cowboy Hat (820)
- 6.3 h  cosmetic Flying Cap (860)
- 6.4 h  cosmetic Big Headphones (860)
- 6.5 h  cosmetic Yellow Raincoat (890)
- 6.5 h  cosmetic Barn Find (890)
- 6.5 h  cosmetic Champion Tights (890)
- 6.5 h  cosmetic Butler Gloves (960)
- 6.5 h  cosmetic Voltage (980)
- 6.5 h  cosmetic Squid Ink (1050)
- 6.5 h  cosmetic Leather Vest (960)
- 6.6 h  cosmetic Saturday Morning (1050)
- 6.6 h  cosmetic Foam Finger (820)
- 6.6 h  cosmetic Boxing Gloves (1050)
- 6.7 h  cosmetic Full Wetsuit (1050)
- 6.8 h  cosmetic Shark Top (1050)
- 6.8 h  cosmetic Tuxedo Trousers (1050)
- 6.9 h  outfit Old Diving Suit
- 6.9 h  outfit Pro Carbon Suit
- 6.9 h  cosmetic Wrestling Mask (1050)
- 7.0 h  cosmetic Lobster Shell (1050)
- 7.0 h  outfit Disco Fever
- 7.0 h  outfit Lake Crown
- 7.0 h  cosmetic Propeller Cap (1100)
- 7.1 h  cosmetic Sundown (1150)
- 7.1 h  cosmetic Denim Jacket (1100)
- 7.1 h  cosmetic Ember (1150)
- 7.2 h  ride Runaway Trolley
- 7.2 h  cosmetic Sunday Racer (1200)
- 7.7 h  ride Hydrofoil (18500)
- 7.7 h  cosmetic Kilt (1050)
- 7.8 h  cosmetic Shark Tail Pants (1200)
- 7.8 h  sponsor Moonwater Watches
- 7.8 h  cosmetic Aunt Sheila (1300)
- 7.8 h  cosmetic Top Hat (1300)
- 7.9 h  cosmetic Cowboy Boots (1200)
- 7.9 h  cosmetic Retro Ski Suit (1300)
- 7.9 h  cosmetic Patent Pending (1400)
- 8.1 h  cosmetic Medallion (1400)
- 8.2 h  cosmetic Sombrero (1400)
- 8.3 h  cosmetic Shark Hood (1400)
- 8.3 h  cosmetic Dinosaur Feet (1400)
- 8.4 h  cosmetic Banana (7000)
- 8.6 h  cosmetic Champion Cape (1400)
- 8.6 h  cosmetic Penguin Pants (1400)
- 8.8 h  cosmetic Campfire (1450)
- 8.8 h  cosmetic Where Did I Park (1400)
- 8.8 h  cosmetic Hero Cape (1550)
- 8.8 h  cosmetic Mohawk Helmet (1450)
- 8.9 h  cosmetic Lobster Tail (1550)
- 8.9 h  cosmetic Koi Pond (1600)
- 9.0 h  ride Royal Bathtub
- 9.2 h  cosmetic Arcade 84 (1600)
- 9.3 h  cosmetic Cotton Candy (1750)
- 9.3 h  cosmetic Mixtape (1750)
- 9.4 h  cosmetic Varsity Jacket (1650)
- 9.4 h  cosmetic Braided Viking (1750)
- 9.6 h  cosmetic Conveyor Belt (1900)
- 9.6 h  cosmetic Dry Suit (1900)
- 9.7 h  cosmetic Masked Wrestler (8700)
- 9.7 h  cosmetic Extra Cheese (2000)
- 9.7 h  cosmetic Lobster Hood (1750)
- 9.9 h  cosmetic Lobster Claws (2450)
- 9.9 h  cosmetic Reef Camo Suit (1700)
- 9.9 h  cosmetic High Score (2600)
- 9.9 h  cosmetic Do Not Drink (2700)
- 10.0 h  cosmetic House Cat (2700)
- 10.0 h  cosmetic Penguin Top (2700)
- 10.4 h  cosmetic Issue One (2800)
- 10.4 h  cosmetic Penguin Hood (2200)
- 10.6 h  cosmetic Tuxedo (10600)
- 10.6 h  cosmetic Glow Stick (2950)
- 10.8 h  cosmetic Halo (2950)
- 10.9 h  cosmetic Stacked Chains (3200)
- 11.0 h  cosmetic Neon Summer (3200)
- 11.1 h  cosmetic Night Swim (3500)
- 11.1 h  cosmetic Laser Visor (3500)
- 11.1 h  cosmetic Back Alley (3150)
- 11.5 h  cosmetic Shark Suit (13800)
- 11.6 h  cosmetic Prism (3400)
- 11.6 h  cosmetic Old Print Wave (3750)
- 11.8 h  look Deep Space
- 12.1 h  ride Carbon Race Foil (27000)
- 12.2 h  cosmetic Cathedral (4000)
- 12.2 h  cosmetic Show-Off Gold (4000)
- 12.3 h  cosmetic Turtle Shell (4100)
- 12.4 h  cosmetic Grandpa Varnish (3800)
- 12.5 h  cosmetic Hot Rod (4400)
- 12.5 h  cosmetic Volcano Day (4100)
- 12.6 h  cosmetic Runway Lights (4400)
- 12.7 h  cosmetic Dinosaur Belly (5400)
- 13.0 h  cosmetic Lobster (20000)
- 13.0 h  cosmetic Pool Floor (5000)
- 13.1 h  cosmetic Holo Foil (5800)
- 13.3 h  cosmetic Liquid Assets (4750)
- 13.4 h  cosmetic Party Lights (5600)
- 13.8 h  cosmetic Penguin (23000)
- 14.1 h  cosmetic Fairy Wings (6200)
- 14.6 h  boat Ridgeline W24 (31000)
- 14.6 h  sponsor Rubber Duck Airlines
- 15.0 h  cosmetic Dinosaur Tail (6600)
- 15.7 h  ride Jet Foil (32000)
- 15.9 h  sponsor The Admiral’s Bank
- 16.0 h  outfit Skeleton Suit
- 16.0 h  cosmetic Full Rainbow (6200)
- 16.4 h  cosmetic Friendly Bite (6600)
- 17.1 h  ride Living-Room Couch (35500)
- 17.5 h  cosmetic Short Fuse (7800)
- 17.5 h  cosmetic Night Drive (7800)
- 17.7 h  look Liquid Chrome
- 17.7 h  cosmetic Candy Flake (7800)
- 18.3 h  ride Hoverboard (37000)
- 18.5 h  cosmetic Extension Lead (9200)
- 18.5 h  cosmetic Jellyfish Hour (9200)
- 18.8 h  cosmetic Dinosaur Head (7800)
- 18.8 h  cosmetic Double Rainbow (11600)
- 18.9 h  cosmetic Gold Chain (7000)
- 19.5 h  boat Marlowe Offshore 38 (38000)
- 19.6 h  outfit Moon Suit
- 19.6 h  look Rolling Mirror
- 19.9 h  cosmetic Black Tie (10600)
- 20.7 h  ride Mechanical Shark (40000)
- 21.2 h  sponsor Hollowback Root Beer
- 21.9 h  boat Miss Thunderclap (42000)
- 22.0 h  look Star Hauler
- 22.3 h  cosmetic Angel Wings (12200)
- 23.0 h  ride Grand Piano (43500)
- 24.2 h  cosmetic Inflatable Dinosaur (54500)
- 25.7 h  sponsor World Tow Tour
- 27.5 h  cosmetic Broken Jetpack (16200)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
