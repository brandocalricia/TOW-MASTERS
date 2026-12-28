# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 16 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 40 | 707 | 2 | 17.2 min | 49.8 min | 4.3 min | 10.2 min | 53 of 56 |
| average | 30 | 443 | 1 | 10.5 min | 36.4 min | 3.2 min | 7.6 min | 56 of 56 |
| strong | 23 | 292 | 2 | 8.4 min | 29.1 min | 2.8 min | 5.8 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.8 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.5 min)
- Met: A new thing every 30 to 45 min later (every 36.4 min)
- Met: No wait over 90 min for a new thing, in a typical career (80 min, worst of all careers 88)
- Met: No average career ever waits over 2 hours for a new thing (88 min)
- Met: Income per hour rises at every stage (23.8k, 41.6k, 52.8k, 53.5k, 60.9k, 67.3k, 68.4k, 76.2k, 83.5k, 91.1k)
- Met: Every map pays clearly more than the one before (pine 111, coral 135, redrock 158, neon 211, glacier 265, sunken 314, storm 357 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (250 against 377 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 57 new things in 29.8 hours, 12 of them in the first 2 hours. That leaves 45 for 1667 minutes, about one every 37.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.7 min early and 40.4 min later.
- Counting every shop item, it is 3.2 min early and 7.6 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 257 items in 30 hours is one every 7 min, and 45 min each would take 193 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- These are averages. The longest single wait in a typical average career is 80 min, and 88 min in the worst of the 16.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 319, 317, 363, 634, 745 Tow Bucks.

Where an average player's money comes from: sponsor pays 62%, map pays 20%, score 10%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.9 | 23800 | 47 |
| 2.9 to 5.9 | 41600 | 106 |
| 5.9 to 8.8 | 52800 | 146 |
| 8.8 to 11.8 | 53500 | 164 |
| 11.8 to 14.7 | 60900 | 177 |
| 14.7 to 17.7 | 67300 | 186 |
| 17.7 to 20.6 | 68400 | 194 |
| 20.6 to 23.6 | 76200 | 203 |
| 23.6 to 26.5 | 83500 | 213 |
| 26.5 to 29.5 | 91100 | 227 |

Prices follow it. A look worth 600 in the shop lists costs 230, one worth 1,000 620, 3,000 5400, and the dearest costume 54500. Early things become small change, and the last rides and boats take 29 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  sponsor Gus’s Bait Shop
- 0.4 h  map Redrock Run
- 0.4 h  ride Trick Skis (2300)
- 0.4 h  cosmetic Slides with Socks (230)
- 0.4 h  cosmetic Sun Visor (230)
- 0.4 h  sponsor Lakeside Snack Bar
- 0.4 h  cosmetic Shark Slippers (230)
- 0.4 h  cosmetic Lifeguard Red (240)
- 0.4 h  cosmetic Shark Mitts (230)
- 0.4 h  cosmetic High-Vis Vest (240)
- 0.5 h  driver Captain Nigel
- 0.5 h  cosmetic Racing Goggles (240)
- 0.5 h  cosmetic Pool Lane Blue (240)
- 0.6 h  cosmetic Stem Shoes (160)
- 0.6 h  cosmetic Neck Bandana (240)
- 0.6 h  cosmetic Backwards Cap (250)
- 0.7 h  cosmetic Garden Hose (260)
- 0.8 h  cosmetic Rope Gloves (250)
- 0.8 h  cosmetic Mesh Top (260)
- 0.8 h  cosmetic Shell Necklace (260)
- 1.0 h  map Neon Harbor
- 1.0 h  sponsor Soggy Sock Laundry
- 1.0 h  cosmetic Neoprene Boots (260)
- 1.0 h  cosmetic Pool Party (270)
- 1.3 h  ride Kneeboard (5800)
- 1.3 h  cosmetic Fingerless Gloves (280)
- 1.4 h  cosmetic Grey Sweats (290)
- 1.5 h  map Glacier Fjord
- 1.7 h  sponsor Big Dave’s Boat Repair
- 1.7 h  ride Beginner Wakeboard (7500)
- 2.0 h  boat Sundowner 19 (9000)
- 2.1 h  cosmetic Beanie (270)
- 2.1 h  cosmetic Tidal (300)
- 2.1 h  cosmetic Eye Patch (300)
- 2.2 h  cosmetic Rain Boots (310)
- 2.3 h  cosmetic Bucket Hat (300)
- 2.3 h  cosmetic Foam Clogs (270)
- 2.3 h  cosmetic Lobster Feet (310)
- 2.3 h  cosmetic Flower Lei (310)
- 2.4 h  outfit Captain Hat
- 2.4 h  cosmetic Sour Lime (320)
- 2.4 h  cosmetic Bubblegum (320)
- 2.4 h  cosmetic Tie-Dye Tee (320)
- 2.5 h  cosmetic Durag (320)
- 2.5 h  cosmetic Sailor Tee (320)
- 2.7 h  cosmetic Long Rash Guard (340)
- 2.7 h  cosmetic Wet Skate Shoes (350)
- 2.8 h  cosmetic Round Shades (340)
- 2.8 h  cosmetic Dive Mask (330)
- 2.9 h  cosmetic Peach Fizz (360)
- 2.9 h  sponsor Quack Sunscreen
- 3.1 h  cosmetic Aviators (370)
- 3.2 h  map Sunken City
- 3.3 h  ride Wakeskate (9500)
- 3.5 h  cosmetic Referee Shirt (360)
- 3.6 h  outfit Yeti Suit
- 3.6 h  look Floor Is Lava
- 3.6 h  ride Barefoot (11000)
- 3.7 h  cosmetic Long Scarf (380)
- 4.1 h  ride Pro Carbon Wakeboard (14000)
- 4.1 h  cosmetic Floral Shorts (390)
- 4.3 h  cosmetic Neon Tights (390)
- 4.3 h  cosmetic Wake Boots (390)
- 4.3 h  map Storm Front
- 4.3 h  cosmetic Spray Goggles (390)
- 4.7 h  boat Vantano Turbo 86 (16000)
- 4.9 h  cosmetic Mint Rinse (360)
- 4.9 h  cosmetic Banana Tights (400)
- 5.0 h  boat Sir Quacksalot
- 5.0 h  cosmetic Cargo Shorts (380)
- 5.0 h  cosmetic Wake Helmet (410)
- 5.0 h  cosmetic Blue Raspberry (420)
- 5.0 h  cosmetic Hoodie (420)
- 5.1 h  cosmetic Track Joggers (400)
- 5.1 h  sponsor Fizz Tsunami Soda
- 5.3 h  cosmetic Runners (440)
- 5.3 h  cosmetic Impact Vest (430)
- 5.3 h  cosmetic Corner Diner (460)
- 5.3 h  cosmetic Hoops Jersey (460)
- 5.3 h  outfit Horned Helmet
- 5.3 h  cosmetic Driving Gloves (460)
- 5.3 h  cosmetic Marsh Camo (430)
- 5.5 h  cosmetic Slim Vest (470)
- 5.6 h  cosmetic Bunny Ears (450)
- 5.7 h  cosmetic Star Shades (470)
- 5.7 h  cosmetic Open Flannel (490)
- 5.7 h  cosmetic Bow Tie (480)
- 5.7 h  cosmetic Fuzzy Bucket Hat (480)
- 5.9 h  cosmetic Ski School Vest (500)
- 5.9 h  cosmetic Dress Shoes (500)
- 5.9 h  cosmetic Ring Boots (500)
- 6.1 h  outfit Heart Shades
- 6.1 h  cosmetic Holiday Shirt (510)
- 6.1 h  cosmetic Barber Shop (500)
- 6.2 h  cosmetic Crosswalk (500)
- 6.2 h  cosmetic Chef Hat (540)
- 6.2 h  cosmetic Contour (550)
- 6.3 h  cosmetic Short John (510)
- 6.4 h  cosmetic Plaid Trousers (550)
- 6.4 h  cosmetic Neon Vest (570)
- 6.4 h  cosmetic Blizzard Digital (590)
- 6.5 h  cosmetic Dune Patrol (590)
- 6.6 h  look Solid Gold
- 6.6 h  cosmetic Sunset Shirt (550)
- 6.8 h  cosmetic Grandma Sweater (590)
- 6.8 h  cosmetic High Tops (520)
- 6.9 h  outfit Knight Armour
- 6.9 h  cosmetic Ski Shades (590)
- 6.9 h  cosmetic Party Cone (610)
- 6.9 h  sponsor Channel Splash TV
- 7.0 h  outfit Old Diving Suit
- 7.0 h  cosmetic Flame Shorts (640)
- 7.3 h  ride Hydrofoil (18500)
- 7.3 h  cosmetic Headphones, Resting (610)
- 7.3 h  cosmetic Traffic Cone (640)
- 7.4 h  cosmetic Pine Lake Club (640)
- 7.4 h  cosmetic Grape Soda (680)
- 7.6 h  cosmetic Tiny Backpack (680)
- 7.7 h  cosmetic Puffer Vest (680)
- 7.8 h  look Northern Lights
- 7.8 h  cosmetic Grass Skirt (720)
- 7.8 h  cosmetic Candy Helmet (690)
- 7.8 h  cosmetic Long John (690)
- 7.8 h  cosmetic Pixel Shades (750)
- 7.8 h  cosmetic Football Jersey (750)
- 7.8 h  cosmetic Number 7 (770)
- 8.0 h  ride Runaway Trolley
- 8.0 h  cosmetic Spiked Gloves (720)
- 8.1 h  outfit Disco Fever
- 8.2 h  cosmetic Hotel Lobby (770)
- 8.3 h  cosmetic Foam Finger (820)
- 8.4 h  outfit Pro Carbon Suit
- 8.4 h  cosmetic Cowboy Hat (820)
- 8.5 h  cosmetic Lumberjack (860)
- 8.6 h  outfit Checkerboard Shorts
- 8.6 h  outfit Lake Crown
- 8.6 h  sponsor Moonwater Watches
- 8.7 h  cosmetic Ripped Jeans (820)
- 8.8 h  cosmetic Big Headphones (860)
- 8.9 h  cosmetic Barn Find (890)
- 9.2 h  cosmetic Flying Cap (860)
- 9.2 h  cosmetic Penguin Feet (750)
- 9.3 h  cosmetic Banana (7000)
- 9.3 h  cosmetic Leather Vest (960)
- 9.9 h  ride Carbon Race Foil (27000)
- 9.9 h  cosmetic Butler Gloves (960)
- 9.9 h  cosmetic Voltage (980)
- 9.9 h  cosmetic Squid Ink (1050)
- 9.9 h  cosmetic Saturday Morning (1050)
- 10.0 h  cosmetic Champion Tights (890)
- 10.2 h  cosmetic Full Wetsuit (1050)
- 10.2 h  cosmetic Kilt (1050)
- 10.3 h  cosmetic Shark Top (1050)
- 10.3 h  cosmetic Yellow Raincoat (890)
- 10.5 h  cosmetic Boxing Gloves (1050)
- 10.5 h  cosmetic Wrestling Mask (1050)
- 10.6 h  cosmetic Masked Wrestler (8700)
- 10.7 h  cosmetic Tuxedo Trousers (1050)
- 10.9 h  look Deep Space
- 11.1 h  boat Ridgeline W24 (31000)
- 11.2 h  cosmetic Denim Jacket (1100)
- 11.3 h  cosmetic Lobster Shell (1050)
- 11.3 h  cosmetic Sundown (1150)
- 11.3 h  cosmetic Sunday Racer (1200)
- 11.4 h  cosmetic Propeller Cap (1100)
- 11.4 h  cosmetic Shark Tail Pants (1200)
- 11.4 h  cosmetic Aunt Sheila (1300)
- 11.6 h  cosmetic Retro Ski Suit (1300)
- 11.6 h  cosmetic Ember (1150)
- 11.6 h  cosmetic Cowboy Boots (1200)
- 11.6 h  cosmetic Patent Pending (1400)
- 11.6 h  cosmetic Sombrero (1400)
- 11.8 h  sponsor Rubber Duck Airlines
- 12.0 h  cosmetic Tuxedo (10600)
- 12.1 h  cosmetic Medallion (1400)
- 12.1 h  cosmetic Where Did I Park (1400)
- 12.3 h  cosmetic Top Hat (1300)
- 12.3 h  cosmetic Dinosaur Feet (1400)
- 12.3 h  cosmetic Penguin Pants (1400)
- 12.4 h  cosmetic Mohawk Helmet (1450)
- 12.4 h  cosmetic Hero Cape (1550)
- 12.4 h  cosmetic Shark Hood (1400)
- 12.5 h  cosmetic Arcade 84 (1600)
- 12.6 h  cosmetic Koi Pond (1600)
- 12.8 h  cosmetic Shark Suit (13800)
- 12.8 h  cosmetic Campfire (1450)
- 12.9 h  cosmetic Lobster Tail (1550)
- 13.0 h  look Liquid Chrome
- 13.0 h  cosmetic Cotton Candy (1750)
- 13.1 h  cosmetic Mixtape (1750)
- 13.1 h  cosmetic Reef Camo Suit (1700)
- 13.3 h  cosmetic Braided Viking (1750)
- 13.4 h  cosmetic Lobster Hood (1750)
- 13.4 h  cosmetic Varsity Jacket (1650)
- 13.4 h  cosmetic Conveyor Belt (1900)
- 13.4 h  cosmetic Extra Cheese (2000)
- 13.5 h  cosmetic Penguin Hood (2200)
- 13.5 h  ride Royal Bathtub
- 13.5 h  sponsor The Admiral’s Bank
- 13.5 h  cosmetic Lobster Claws (2450)
- 13.8 h  cosmetic Dry Suit (1900)
- 13.8 h  cosmetic Do Not Drink (2700)
- 13.8 h  cosmetic High Score (2600)
- 13.8 h  cosmetic Issue One (2800)
- 13.9 h  cosmetic Glow Stick (2950)
- 14.1 h  cosmetic Penguin Top (2700)
- 14.1 h  cosmetic Halo (2950)
- 14.5 h  cosmetic Lobster (20000)
- 14.5 h  cosmetic Neon Summer (3200)
- 14.6 h  cosmetic Stacked Chains (3200)
- 14.6 h  cosmetic Prism (3400)
- 14.7 h  cosmetic Night Swim (3500)
- 14.7 h  cosmetic Back Alley (3150)
- 14.8 h  cosmetic Laser Visor (3500)
- 14.9 h  cosmetic House Cat (2700)
- 14.9 h  cosmetic Grandpa Varnish (3800)
- 15.0 h  cosmetic Show-Off Gold (4000)
- 15.3 h  cosmetic Penguin (23000)
- 15.3 h  cosmetic Cathedral (4000)
- 15.4 h  cosmetic Turtle Shell (4100)
- 15.9 h  ride Jet Foil (32000)
- 15.9 h  cosmetic Old Print Wave (3750)
- 16.1 h  cosmetic Runway Lights (4400)
- 16.4 h  ride Living-Room Couch (35500)
- 16.4 h  cosmetic Liquid Assets (4750)
- 16.5 h  outfit Skeleton Suit
- 16.5 h  cosmetic Volcano Day (4100)
- 16.6 h  cosmetic Hot Rod (4400)
- 16.6 h  cosmetic Dinosaur Belly (5400)
- 16.7 h  cosmetic Pool Floor (5000)
- 17.3 h  ride Hoverboard (37000)
- 17.5 h  cosmetic Party Lights (5600)
- 17.6 h  cosmetic Full Rainbow (6200)
- 17.7 h  cosmetic Friendly Bite (6600)
- 17.8 h  ride Borrowed Saucer
- 17.8 h  cosmetic Holo Foil (5800)
- 17.9 h  cosmetic Dinosaur Tail (6600)
- 18.3 h  boat Marlowe Offshore 38 (38000)
- 18.6 h  cosmetic Gold Chain (7000)
- 18.9 h  cosmetic Fairy Wings (6200)
- 19.6 h  ride Mechanical Shark (40000)
- 19.6 h  cosmetic Candy Flake (7800)
- 19.8 h  cosmetic Dinosaur Head (7800)
- 20.2 h  outfit Moon Suit
- 20.4 h  cosmetic Short Fuse (7800)
- 20.5 h  look Rolling Mirror
- 20.5 h  cosmetic Night Drive (7800)
- 20.7 h  cosmetic Black Tie (10600)
- 20.9 h  sponsor Hollowback Root Beer
- 21.1 h  look Star Hauler
- 21.3 h  cosmetic Double Rainbow (11600)
- 21.6 h  cosmetic Extension Lead (9200)
- 22.2 h  boat Miss Thunderclap (42000)
- 23.3 h  ride Grand Piano (43500)
- 23.4 h  cosmetic Angel Wings (12200)
- 23.6 h  cosmetic Jellyfish Hour (9200)
- 24.8 h  cosmetic Inflatable Dinosaur (54500)
- 25.6 h  sponsor World Tow Tour
- 25.9 h  cosmetic Broken Jetpack (16200)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
