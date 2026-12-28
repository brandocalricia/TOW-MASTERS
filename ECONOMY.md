# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 16 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 40 | 706 | 2 | 15.7 min | 51.7 min | 4.4 min | 10.2 min | 52 of 56 |
| average | 30 | 445 | 1 | 11.7 min | 36.3 min | 3.3 min | 7.7 min | 56 of 56 |
| strong | 23 | 292 | 2 | 8.1 min | 30.0 min | 2.9 min | 5.9 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.8 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 11.7 min)
- Met: A new thing every 30 to 45 min later (every 36.3 min)
- Met: No wait over 90 min for a new thing, in a typical career (84 min, worst of all careers 90)
- Met: Income per hour rises at every stage (21.8k, 40.4k, 52.1k, 55.0k, 61.2k, 63.9k, 68.8k, 73.7k, 81.2k, 89.9k)
- Met: Every map pays clearly more than the one before (pine 109, coral 133, redrock 156, neon 207, glacier 264, sunken 315, storm 361 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (253 against 380 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 57 new things in 29.8 hours, 11 of them in the first 2 hours. That leaves 46 for 1669 minutes, about one every 36.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 11.9 min early and 40.5 min later.
- Counting every shop item, it is 3.3 min early and 7.7 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 254 items in 30 hours is one every 7 min, and 45 min each would take 191 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- These are averages. The longest single wait in a typical average career is 84 min, and 90 min in the worst of the 16.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 319, 328, 363, 714, 641 Tow Bucks.

Where an average player's money comes from: sponsor pays 61%, map pays 20%, score 10%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 3.0 | 21800 | 46 |
| 3.0 to 6.0 | 40400 | 105 |
| 6.0 to 9.0 | 52100 | 144 |
| 9.0 to 12.0 | 55000 | 164 |
| 12.0 to 15.0 | 61200 | 177 |
| 15.0 to 18.0 | 63900 | 186 |
| 18.0 to 21.0 | 68800 | 195 |
| 21.0 to 24.0 | 73700 | 203 |
| 24.0 to 27.1 | 81200 | 213 |
| 27.1 to 30.1 | 89900 | 227 |

Prices follow it. A look worth 600 in the shop lists costs 230, one worth 1,000 620, 3,000 5400, and the dearest costume 54500. Early things become small change, and the last rides and boats take 29 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  sponsor Gus’s Bait Shop
- 0.2 h  ride Trick Skis (2300)
- 0.3 h  map Redrock Run
- 0.3 h  cosmetic Sun Visor (230)
- 0.3 h  cosmetic Slides with Socks (230)
- 0.3 h  cosmetic Shark Mitts (230)
- 0.3 h  cosmetic Shark Slippers (230)
- 0.4 h  cosmetic Pool Lane Blue (240)
- 0.4 h  driver Captain Nigel
- 0.4 h  sponsor Lakeside Snack Bar
- 0.4 h  cosmetic High-Vis Vest (240)
- 0.4 h  cosmetic Lifeguard Red (240)
- 0.4 h  cosmetic Neck Bandana (240)
- 0.4 h  cosmetic Racing Goggles (240)
- 0.5 h  cosmetic Backwards Cap (250)
- 0.5 h  cosmetic Rope Gloves (250)
- 0.5 h  cosmetic Stem Shoes (160)
- 0.5 h  cosmetic Neoprene Boots (260)
- 0.6 h  cosmetic Mesh Top (260)
- 0.6 h  cosmetic Pool Party (270)
- 0.6 h  cosmetic Garden Hose (260)
- 0.7 h  cosmetic Beanie (270)
- 0.7 h  cosmetic Fingerless Gloves (280)
- 0.8 h  sponsor Soggy Sock Laundry
- 0.8 h  cosmetic Shell Necklace (260)
- 0.9 h  cosmetic Grey Sweats (290)
- 0.9 h  cosmetic Foam Clogs (270)
- 0.9 h  cosmetic Bucket Hat (300)
- 1.0 h  cosmetic Rain Boots (310)
- 1.0 h  cosmetic Tidal (300)
- 1.0 h  cosmetic Eye Patch (300)
- 1.2 h  map Neon Harbor
- 1.4 h  ride Kneeboard (5800)
- 1.4 h  cosmetic Lobster Feet (310)
- 1.4 h  cosmetic Bubblegum (320)
- 1.4 h  cosmetic Sailor Tee (320)
- 1.4 h  cosmetic Flower Lei (310)
- 1.4 h  cosmetic Sour Lime (320)
- 1.5 h  cosmetic Dive Mask (330)
- 1.9 h  ride Borrowed Saucer
- 1.9 h  sponsor Big Dave’s Boat Repair
- 1.9 h  ride Beginner Wakeboard (7500)
- 2.0 h  cosmetic Long Rash Guard (340)
- 2.3 h  map Glacier Fjord
- 2.3 h  boat Sundowner 19 (9000)
- 2.4 h  cosmetic Tie-Dye Tee (320)
- 2.4 h  cosmetic Round Shades (340)
- 2.4 h  cosmetic Durag (320)
- 2.5 h  cosmetic Peach Fizz (360)
- 2.5 h  cosmetic Wet Skate Shoes (350)
- 2.5 h  cosmetic Mint Rinse (360)
- 2.5 h  cosmetic Aviators (370)
- 2.5 h  map Sunken City
- 2.7 h  ride Wakeskate (9500)
- 2.7 h  cosmetic Referee Shirt (360)
- 2.7 h  cosmetic Long Scarf (380)
- 2.7 h  cosmetic Neon Tights (390)
- 2.9 h  sponsor Quack Sunscreen
- 2.9 h  cosmetic Cargo Shorts (380)
- 2.9 h  cosmetic Floral Shorts (390)
- 2.9 h  cosmetic Track Joggers (400)
- 2.9 h  cosmetic Banana Tights (400)
- 2.9 h  cosmetic Wake Boots (390)
- 3.0 h  cosmetic Wake Helmet (410)
- 3.0 h  cosmetic Hoodie (420)
- 3.0 h  cosmetic Marsh Camo (430)
- 3.0 h  cosmetic Impact Vest (430)
- 3.1 h  cosmetic Blue Raspberry (420)
- 3.1 h  cosmetic Runners (440)
- 3.1 h  cosmetic Bunny Ears (450)
- 3.2 h  cosmetic Spray Goggles (390)
- 3.4 h  outfit Disco Fever
- 3.4 h  ride Barefoot (11000)
- 3.5 h  cosmetic Driving Gloves (460)
- 3.5 h  cosmetic Hoops Jersey (460)
- 3.5 h  cosmetic Slim Vest (470)
- 3.5 h  cosmetic Star Shades (470)
- 3.5 h  cosmetic Fuzzy Bucket Hat (480)
- 3.7 h  outfit Checkerboard Shorts
- 3.7 h  look Floor Is Lava
- 3.7 h  cosmetic Bow Tie (480)
- 3.7 h  cosmetic Barber Shop (500)
- 4.0 h  map Storm Front
- 4.0 h  ride Pro Carbon Wakeboard (14000)
- 4.0 h  cosmetic Crosswalk (500)
- 4.0 h  cosmetic Ski School Vest (500)
- 4.1 h  outfit Yeti Suit
- 4.2 h  boat Vantano Turbo 86 (16000)
- 4.2 h  cosmetic Corner Diner (460)
- 4.2 h  cosmetic Ring Boots (500)
- 4.3 h  cosmetic Dress Shoes (500)
- 4.4 h  sponsor Fizz Tsunami Soda
- 4.4 h  cosmetic Open Flannel (490)
- 4.4 h  cosmetic Short John (510)
- 4.4 h  cosmetic High Tops (520)
- 4.5 h  cosmetic Contour (550)
- 4.5 h  cosmetic Holiday Shirt (510)
- 4.7 h  cosmetic Sunset Shirt (550)
- 4.7 h  cosmetic Plaid Trousers (550)
- 4.7 h  cosmetic Chef Hat (540)
- 4.7 h  cosmetic Blizzard Digital (590)
- 4.8 h  outfit Heart Shades
- 4.8 h  cosmetic Grandma Sweater (590)
- 4.9 h  cosmetic Dune Patrol (590)
- 4.9 h  cosmetic Neon Vest (570)
- 5.0 h  cosmetic Party Cone (610)
- 5.3 h  cosmetic Pine Lake Club (640)
- 5.3 h  cosmetic Headphones, Resting (610)
- 5.4 h  outfit Horned Helmet
- 5.4 h  cosmetic Flame Shorts (640)
- 5.4 h  cosmetic Traffic Cone (640)
- 5.5 h  outfit Captain Hat
- 5.5 h  look Solid Gold
- 5.5 h  cosmetic Puffer Vest (680)
- 5.5 h  cosmetic Grape Soda (680)
- 5.5 h  cosmetic Ski Shades (590)
- 5.8 h  ride Hydrofoil (18500)
- 5.9 h  cosmetic Candy Helmet (690)
- 5.9 h  cosmetic Grass Skirt (720)
- 6.4 h  outfit Old Diving Suit
- 6.5 h  ride Carbon Race Foil (27000)
- 6.5 h  cosmetic Long John (690)
- 6.5 h  cosmetic Football Jersey (750)
- 6.5 h  cosmetic Spiked Gloves (720)
- 6.5 h  cosmetic Pixel Shades (750)
- 6.5 h  cosmetic Number 7 (770)
- 6.6 h  sponsor Channel Splash TV
- 7.1 h  boat Ridgeline W24 (31000)
- 7.1 h  cosmetic Penguin Feet (750)
- 7.1 h  cosmetic Hotel Lobby (770)
- 7.1 h  cosmetic Foam Finger (820)
- 7.2 h  cosmetic Tiny Backpack (680)
- 7.2 h  outfit Knight Armour
- 7.2 h  cosmetic Cowboy Hat (820)
- 7.2 h  cosmetic Ripped Jeans (820)
- 7.3 h  cosmetic Flying Cap (860)
- 7.3 h  cosmetic Lumberjack (860)
- 7.3 h  cosmetic Yellow Raincoat (890)
- 7.5 h  cosmetic Barn Find (890)
- 7.5 h  cosmetic Big Headphones (860)
- 7.6 h  cosmetic Butler Gloves (960)
- 7.6 h  cosmetic Voltage (980)
- 7.6 h  cosmetic Leather Vest (960)
- 7.7 h  cosmetic Squid Ink (1050)
- 7.7 h  cosmetic Champion Tights (890)
- 7.7 h  cosmetic Full Wetsuit (1050)
- 7.7 h  cosmetic Kilt (1050)
- 7.7 h  cosmetic Shark Top (1050)
- 7.8 h  outfit Pro Carbon Suit
- 7.8 h  look Northern Lights
- 7.8 h  outfit Lake Crown
- 8.0 h  cosmetic Tuxedo Trousers (1050)
- 8.0 h  cosmetic Lobster Shell (1050)
- 8.1 h  sponsor Moonwater Watches
- 8.4 h  cosmetic Boxing Gloves (1050)
- 8.5 h  cosmetic Wrestling Mask (1050)
- 8.5 h  cosmetic Denim Jacket (1100)
- 8.6 h  cosmetic Banana (7000)
- 8.7 h  cosmetic Sundown (1150)
- 8.8 h  cosmetic Saturday Morning (1050)
- 8.8 h  cosmetic Ember (1150)
- 9.1 h  cosmetic Sunday Racer (1200)
- 9.1 h  cosmetic Propeller Cap (1100)
- 9.1 h  cosmetic Shark Tail Pants (1200)
- 9.1 h  cosmetic Retro Ski Suit (1300)
- 9.2 h  cosmetic Top Hat (1300)
- 9.2 h  cosmetic Cowboy Boots (1200)
- 9.2 h  cosmetic Patent Pending (1400)
- 9.4 h  ride Runaway Trolley
- 9.5 h  cosmetic Sombrero (1400)
- 9.8 h  ride Jet Foil (32000)
- 9.8 h  cosmetic Aunt Sheila (1300)
- 9.9 h  cosmetic Shark Hood (1400)
- 10.1 h  cosmetic Dinosaur Feet (1400)
- 10.1 h  cosmetic Medallion (1400)
- 10.2 h  cosmetic Champion Cape (1400)
- 10.2 h  cosmetic Where Did I Park (1400)
- 10.4 h  cosmetic Masked Wrestler (8700)
- 10.5 h  cosmetic Campfire (1450)
- 10.5 h  cosmetic Hero Cape (1550)
- 10.9 h  look Deep Space
- 10.9 h  ride Living-Room Couch (35500)
- 10.9 h  cosmetic Mohawk Helmet (1450)
- 10.9 h  cosmetic Arcade 84 (1600)
- 11.2 h  cosmetic Penguin Pants (1400)
- 11.4 h  cosmetic Varsity Jacket (1650)
- 11.4 h  cosmetic Lobster Tail (1550)
- 11.6 h  cosmetic Tuxedo (10600)
- 11.6 h  cosmetic Reef Camo Suit (1700)
- 11.6 h  cosmetic Mixtape (1750)
- 11.6 h  cosmetic Braided Viking (1750)
- 11.9 h  ride Hoverboard (37000)
- 12.0 h  cosmetic Koi Pond (1600)
- 12.1 h  cosmetic Cotton Candy (1750)
- 12.3 h  cosmetic Conveyor Belt (1900)
- 12.7 h  boat Marlowe Offshore 38 (38000)
- 12.9 h  sponsor Rubber Duck Airlines
- 13.0 h  cosmetic Extra Cheese (2000)
- 13.0 h  cosmetic Penguin Hood (2200)
- 13.0 h  cosmetic Lobster Claws (2450)
- 13.2 h  cosmetic Lobster Hood (1750)
- 13.3 h  cosmetic Do Not Drink (2700)
- 13.3 h  cosmetic Dry Suit (1900)
- 13.6 h  cosmetic Shark Suit (13800)
- 13.6 h  cosmetic High Score (2600)
- 13.9 h  cosmetic Issue One (2800)
- 13.9 h  cosmetic Penguin Top (2700)
- 14.1 h  cosmetic House Cat (2700)
- 14.4 h  cosmetic Lobster (20000)
- 14.5 h  cosmetic Halo (2950)
- 14.5 h  cosmetic Neon Summer (3200)
- 14.5 h  cosmetic Stacked Chains (3200)
- 14.7 h  cosmetic Prism (3400)
- 14.9 h  cosmetic Back Alley (3150)
- 15.3 h  cosmetic Penguin (23000)
- 15.6 h  cosmetic Night Swim (3500)
- 15.6 h  cosmetic Laser Visor (3500)
- 15.6 h  cosmetic Glow Stick (2950)
- 15.7 h  look Liquid Chrome
- 15.8 h  cosmetic Grandpa Varnish (3800)
- 15.9 h  cosmetic Old Print Wave (3750)
- 16.0 h  cosmetic Volcano Day (4100)
- 16.2 h  cosmetic Cathedral (4000)
- 16.4 h  boat Sir Quacksalot
- 16.4 h  cosmetic Show-Off Gold (4000)
- 16.4 h  cosmetic Runway Lights (4400)
- 16.5 h  sponsor The Admiral’s Bank
- 16.5 h  cosmetic Turtle Shell (4100)
- 16.7 h  outfit Skeleton Suit
- 16.7 h  cosmetic Hot Rod (4400)
- 16.8 h  cosmetic Pool Floor (5000)
- 16.9 h  cosmetic Party Lights (5600)
- 17.0 h  cosmetic Holo Foil (5800)
- 17.0 h  cosmetic Liquid Assets (4750)
- 17.2 h  cosmetic Dinosaur Belly (5400)
- 17.9 h  ride Mechanical Shark (40000)
- 18.0 h  cosmetic Full Rainbow (6200)
- 18.2 h  cosmetic Dinosaur Tail (6600)
- 18.3 h  cosmetic Friendly Bite (6600)
- 19.0 h  boat Miss Thunderclap (42000)
- 19.1 h  cosmetic Fairy Wings (6200)
- 19.3 h  cosmetic Short Fuse (7800)
- 19.5 h  cosmetic Gold Chain (7000)
- 19.5 h  cosmetic Candy Flake (7800)
- 20.2 h  ride Grand Piano (43500)
- 20.3 h  look Rolling Mirror
- 20.6 h  cosmetic Night Drive (7800)
- 20.8 h  cosmetic Dinosaur Head (7800)
- 21.3 h  outfit Moon Suit
- 21.3 h  look Star Hauler
- 21.3 h  cosmetic Jellyfish Hour (9200)
- 21.7 h  cosmetic Double Rainbow (11600)
- 21.8 h  sponsor Hollowback Root Beer
- 22.6 h  cosmetic Inflatable Dinosaur (54500)
- 22.7 h  ride Royal Bathtub
- 23.0 h  cosmetic Black Tie (10600)
- 23.4 h  cosmetic Extension Lead (9200)
- 23.8 h  cosmetic Angel Wings (12200)
- 24.9 h  cosmetic Broken Jetpack (16200)
- 25.2 h  sponsor World Tow Tour

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
