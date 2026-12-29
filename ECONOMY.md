# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 16 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 43 | 785 | 2 | 16.7 min | 44.6 min | 3.7 min | 10.1 min | 52 of 56 |
| average | 29 | 468 | 1 | 11.3 min | 31.3 min | 3.1 min | 6.9 min | 56 of 56 |
| strong | 25 | 315 | 2 | 8.9 min | 29.7 min | 2.8 min | 6.1 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.3 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 11.3 min)
- Met: A new thing every 30 to 45 min later (every 31.3 min)
- Met: No average career ever goes over 90 min without a new thing, from the start to its very end (longest 88 min, typical longest 80; after the last new thing 23 min, at most 76)
- Met: Income per hour rises at every stage (23.4k, 44.7k, 52.6k, 61.7k, 66.7k, 72.7k, 75.3k, 81.5k, 92.5k, 98.7k)
- Met: Every map pays clearly more than the one before (pine 116, coral 127, redrock 172, neon 210, glacier 242, sunken 312, storm 365 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (255 against 381 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count, and neither do the 14 small prizes in hidden places. Every wait is included, also the one from the last new thing to the end of the career: the numbers are the time divided by the number of new things.

The sum: 64 new things in 29.3 hours, 11 of them in the first 2 hours. That leaves 53 for 1637 minutes, about one every 31.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 11.9 min early and 35.0 min later.
- Counting every shop item, it is 3.1 min early and 6.9 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 280 items in 30 hours is one every 6 min, and 45 min each would take 210 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- The last hours are held up by prizes for riding on (Rolling Mirror: ride 830 kilometres, Star Hauler: land 14,500 tricks, Undefeated-ish: spend 16 hours on the water, Headliner: land 13,800 tricks, Long Haul: spend 17 hours on the water, Sir Bites-a-Lot: land 15,200 tricks, Storm Chaser: spend 18 hours on the water, Penguin on Leave: land 15,900 tricks, Pilot Light: ride 1,240 kilometres, Hall of Fame: land 16,700 tricks, Champagne: spend 24 hours on the water, Golden Carp: ride 1,400 kilometres): time, distance and tricks come evenly, whatever the player buys. The dearest one lies past the end of most careers, so there is still something to ride for.
- These are averages. Counted from the first minute to the last, the longest single wait in a typical average career is 80 min, and 88 min in the worst of the 16.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 277, 333, 419, 503, 662 Tow Bucks.

Where an average player's money comes from: sponsor pays 62%, map pays 20%, score 10%, goal 2%, change of scenery 2%, coins 1%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.65, Neon Harbor x1.95, Glacier Fjord x2.3, Sunken City x2.8, Storm Front x3.3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 183 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.9 | 23400 | 45 |
| 2.9 to 5.9 | 44700 | 109 |
| 5.9 to 8.8 | 52600 | 148 |
| 8.8 to 11.7 | 61700 | 168 |
| 11.7 to 14.7 | 66700 | 182 |
| 14.7 to 17.6 | 72700 | 190 |
| 17.6 to 20.5 | 75300 | 197 |
| 20.5 to 23.5 | 81500 | 205 |
| 23.5 to 26.4 | 92500 | 217 |
| 26.4 to 29.4 | 98700 | 228 |

Prices follow it. A look worth 600 in the shop lists costs 230, one worth 1,000 620, 3,000 5400, and the dearest costume 54500. Early things become small change, and the last rides and boats take 26 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Sun Visor (230)
- 0.3 h  cosmetic Shark Mitts (230)
- 0.5 h  map Redrock Run
- 0.6 h  driver Captain Nigel
- 0.6 h  sponsor Lakeside Snack Bar
- 0.6 h  ride Trick Skis (2300)
- 0.6 h  cosmetic Stem Shoes (160)
- 0.6 h  cosmetic Shark Slippers (230)
- 0.6 h  cosmetic Slides with Socks (230)
- 0.7 h  cosmetic High-Vis Vest (240)
- 0.7 h  cosmetic Pool Lane Blue (240)
- 0.7 h  cosmetic Lifeguard Red (240)
- 0.7 h  cosmetic Neck Bandana (240)
- 0.8 h  cosmetic Racing Goggles (240)
- 0.9 h  cosmetic Rope Gloves (250)
- 0.9 h  cosmetic Backwards Cap (250)
- 1.0 h  cosmetic Mesh Top (260)
- 1.0 h  cosmetic Garden Hose (260)
- 1.1 h  look The Deep End
- 1.1 h  sponsor Soggy Sock Laundry
- 1.1 h  cosmetic Shell Necklace (260)
- 1.1 h  cosmetic Neoprene Boots (260)
- 1.2 h  cosmetic Foam Clogs (270)
- 1.2 h  cosmetic Beanie (270)
- 1.2 h  cosmetic Fingerless Gloves (280)
- 1.3 h  map Neon Harbor
- 1.3 h  look Red Ochre
- 1.4 h  look Mill Chain
- 1.4 h  ride Kneeboard (5800)
- 1.5 h  look Fireflies
- 1.6 h  outfit Captain Hat
- 1.7 h  cosmetic Pool Party (270)
- 1.8 h  sponsor Big Dave’s Boat Repair
- 1.9 h  ride Beginner Wakeboard (7500)
- 1.9 h  cosmetic Grey Sweats (290)
- 1.9 h  cosmetic Bucket Hat (300)
- 2.0 h  cosmetic Rain Boots (310)
- 2.0 h  cosmetic Flower Lei (310)
- 2.3 h  map Glacier Fjord
- 2.3 h  outfit Foreman Helmet
- 2.3 h  look Borrowed Sign
- 2.3 h  boat Sundowner 19 (9000)
- 2.3 h  outfit Checkerboard Shorts
- 2.4 h  cosmetic Eye Patch (300)
- 2.4 h  cosmetic Tidal (300)
- 2.5 h  cosmetic Sour Lime (320)
- 2.5 h  cosmetic Lobster Feet (310)
- 2.7 h  cosmetic Tie-Dye Tee (320)
- 2.9 h  cosmetic Sailor Tee (320)
- 2.9 h  cosmetic Bubblegum (320)
- 2.9 h  cosmetic Dive Mask (330)
- 2.9 h  cosmetic Round Shades (340)
- 2.9 h  cosmetic Wet Skate Shoes (350)
- 2.9 h  sponsor Quack Sunscreen
- 3.0 h  cosmetic Peach Fizz (360)
- 3.0 h  cosmetic Long Rash Guard (340)
- 3.0 h  map Sunken City
- 3.0 h  look Old Ice
- 3.2 h  outfit Aurora Scarf
- 3.2 h  ride Wakeskate (9500)
- 3.2 h  cosmetic Referee Shirt (360)
- 3.2 h  cosmetic Aviators (370)
- 3.2 h  cosmetic Cargo Shorts (380)
- 3.3 h  cosmetic Mint Rinse (360)
- 3.3 h  cosmetic Long Scarf (380)
- 3.3 h  cosmetic Floral Shorts (390)
- 3.3 h  cosmetic Durag (320)
- 3.4 h  cosmetic Wake Boots (390)
- 3.9 h  ride Barefoot (11000)
- 4.0 h  cosmetic Spray Goggles (390)
- 4.3 h  look Floor Is Lava
- 4.3 h  outfit Market Hat
- 4.3 h  ride Pro Carbon Wakeboard (14000)
- 4.3 h  cosmetic Neon Tights (390)
- 4.3 h  cosmetic Track Joggers (400)
- 4.3 h  cosmetic Banana Tights (400)
- 4.3 h  cosmetic Hoodie (420)
- 4.3 h  cosmetic Wake Helmet (410)
- 4.4 h  cosmetic Impact Vest (430)
- 4.7 h  cosmetic Blue Raspberry (420)
- 4.8 h  map Storm Front
- 4.9 h  boat Vantano Turbo 86 (16000)
- 5.1 h  outfit Yeti Suit
- 5.1 h  outfit Horned Helmet
- 5.1 h  cosmetic Bunny Ears (450)
- 5.1 h  sponsor Fizz Tsunami Soda
- 5.1 h  cosmetic Corner Diner (460)
- 5.2 h  cosmetic Runners (440)
- 5.3 h  cosmetic Hoops Jersey (460)
- 5.3 h  look Patch of Sky
- 5.3 h  cosmetic Slim Vest (470)
- 5.3 h  cosmetic Driving Gloves (460)
- 5.3 h  cosmetic Fuzzy Bucket Hat (480)
- 5.3 h  cosmetic Star Shades (470)
- 5.4 h  cosmetic Bow Tie (480)
- 5.5 h  outfit Stopped Watch
- 5.5 h  cosmetic Barber Shop (500)
- 5.6 h  cosmetic Marsh Camo (430)
- 5.6 h  cosmetic Ski School Vest (500)
- 5.7 h  cosmetic Open Flannel (490)
- 5.7 h  cosmetic Dress Shoes (500)
- 5.7 h  look Northern Lights
- 5.7 h  cosmetic Crosswalk (500)
- 5.9 h  look Solid Gold
- 6.1 h  ride Hydrofoil (18500)
- 6.2 h  cosmetic Ring Boots (500)
- 6.2 h  cosmetic High Tops (520)
- 6.2 h  cosmetic Chef Hat (540)
- 6.2 h  cosmetic Contour (550)
- 6.3 h  boat Sir Quacksalot
- 6.3 h  cosmetic Holiday Shirt (510)
- 6.3 h  cosmetic Short John (510)
- 6.3 h  cosmetic Sunset Shirt (550)
- 6.3 h  cosmetic Neon Vest (570)
- 6.5 h  sponsor Channel Splash TV
- 6.5 h  cosmetic Plaid Trousers (550)
- 6.5 h  cosmetic Blizzard Digital (590)
- 6.6 h  ride Royal Bathtub
- 6.6 h  look Low Tide
- 6.6 h  cosmetic Ski Shades (590)
- 6.6 h  cosmetic Party Cone (610)
- 6.6 h  cosmetic Dune Patrol (590)
- 6.8 h  outfit Knight Armour
- 6.8 h  cosmetic Headphones, Resting (610)
- 6.8 h  ride Runaway Trolley
- 6.9 h  cosmetic Grandma Sweater (590)
- 6.9 h  cosmetic Traffic Cone (640)
- 6.9 h  cosmetic Flame Shorts (640)
- 7.0 h  cosmetic Pine Lake Club (640)
- 7.0 h  outfit Old Diving Suit
- 7.0 h  outfit Pro Carbon Suit
- 7.0 h  cosmetic Grape Soda (680)
- 7.0 h  cosmetic Puffer Vest (680)
- 7.1 h  cosmetic Tiny Backpack (680)
- 7.2 h  outfit Disco Fever
- 7.3 h  outfit Heart Shades
- 7.3 h  outfit Lake Crown
- 7.4 h  cosmetic Candy Helmet (690)
- 7.5 h  cosmetic Long John (690)
- 7.5 h  cosmetic Football Jersey (750)
- 7.7 h  cosmetic Pixel Shades (750)
- 7.7 h  sponsor Moonwater Watches
- 7.8 h  cosmetic Penguin Feet (750)
- 8.0 h  cosmetic Grass Skirt (720)
- 8.0 h  cosmetic Spiked Gloves (720)
- 8.0 h  cosmetic Banana (7000)
- 8.0 h  cosmetic Hotel Lobby (770)
- 8.0 h  cosmetic Ripped Jeans (820)
- 8.1 h  cosmetic Cowboy Hat (820)
- 8.1 h  cosmetic Lumberjack (860)
- 8.2 h  look Second Echo
- 8.2 h  cosmetic Foam Finger (820)
- 8.2 h  cosmetic Big Headphones (860)
- 8.3 h  cosmetic Flying Cap (860)
- 8.3 h  cosmetic Number 7 (770)
- 8.4 h  cosmetic Yellow Raincoat (890)
- 8.4 h  cosmetic Barn Find (890)
- 8.5 h  cosmetic Leather Vest (960)
- 8.6 h  cosmetic Butler Gloves (960)
- 8.6 h  cosmetic Squid Ink (1050)
- 8.8 h  cosmetic Masked Wrestler (8700)
- 9.0 h  cosmetic Kilt (1050)
- 9.0 h  cosmetic Saturday Morning (1050)
- 9.1 h  cosmetic Full Wetsuit (1050)
- 9.1 h  cosmetic Voltage (980)
- 9.1 h  cosmetic Tuxedo Trousers (1050)
- 9.1 h  cosmetic Shark Top (1050)
- 9.1 h  cosmetic Boxing Gloves (1050)
- 9.2 h  cosmetic Propeller Cap (1100)
- 9.2 h  cosmetic Sundown (1150)
- 9.2 h  cosmetic Ember (1150)
- 9.2 h  cosmetic Sunday Racer (1200)
- 9.3 h  cosmetic Cowboy Boots (1200)
- 9.3 h  cosmetic Denim Jacket (1100)
- 9.4 h  cosmetic Shark Tail Pants (1200)
- 9.4 h  cosmetic Lobster Shell (1050)
- 9.7 h  cosmetic Tuxedo (10600)
- 9.7 h  cosmetic Retro Ski Suit (1300)
- 9.8 h  cosmetic Patent Pending (1400)
- 10.1 h  ride Carbon Race Foil (27000)
- 10.1 h  cosmetic Aunt Sheila (1300)
- 10.4 h  cosmetic Sombrero (1400)
- 10.5 h  cosmetic Top Hat (1300)
- 10.5 h  cosmetic Shark Hood (1400)
- 10.6 h  cosmetic Medallion (1400)
- 10.8 h  cosmetic Penguin Pants (1400)
- 10.8 h  cosmetic Where Did I Park (1400)
- 10.8 h  cosmetic Dinosaur Feet (1400)
- 10.8 h  cosmetic Mohawk Helmet (1450)
- 10.8 h  cosmetic Lobster Tail (1550)
- 10.9 h  cosmetic Shark Suit (13800)
- 11.0 h  cosmetic Arcade 84 (1600)
- 11.1 h  look Deep Space
- 11.5 h  boat Ridgeline W24 (31000)
- 11.6 h  cosmetic Campfire (1450)
- 11.6 h  cosmetic Varsity Jacket (1650)
- 11.7 h  cosmetic Reef Camo Suit (1700)
- 11.7 h  cosmetic Cotton Candy (1750)
- 11.8 h  sponsor Rubber Duck Airlines
- 11.8 h  cosmetic Mixtape (1750)
- 11.9 h  outfit Castaway Bandana
- 12.0 h  cosmetic Hero Cape (1550)
- 12.0 h  cosmetic Lobster Hood (1750)
- 12.1 h  cosmetic Conveyor Belt (1900)
- 12.3 h  look Liquid Chrome
- 12.3 h  cosmetic Koi Pond (1600)
- 12.3 h  cosmetic Braided Viking (1750)
- 12.5 h  cosmetic Extra Cheese (2000)
- 12.5 h  cosmetic Dry Suit (1900)
- 12.6 h  cosmetic Penguin Hood (2200)
- 12.6 h  cosmetic High Score (2600)
- 12.7 h  cosmetic Lobster Claws (2450)
- 12.7 h  cosmetic Do Not Drink (2700)
- 12.8 h  cosmetic House Cat (2700)
- 12.9 h  cosmetic Glow Stick (2950)
- 12.9 h  cosmetic Penguin Top (2700)
- 13.2 h  cosmetic Lobster (20000)
- 13.2 h  cosmetic Back Alley (3150)
- 13.3 h  cosmetic Halo (2950)
- 13.5 h  cosmetic Issue One (2800)
- 13.6 h  cosmetic Stacked Chains (3200)
- 13.6 h  cosmetic Prism (3400)
- 13.7 h  outfit Skeleton Suit
- 13.7 h  ride Borrowed Saucer
- 13.8 h  sponsor The Admiral’s Bank
- 13.8 h  cosmetic Laser Visor (3500)
- 13.9 h  cosmetic Neon Summer (3200)
- 13.9 h  cosmetic Old Print Wave (3750)
- 14.0 h  cosmetic Night Swim (3500)
- 14.1 h  cosmetic Cathedral (4000)
- 14.4 h  cosmetic Penguin (23000)
- 14.6 h  cosmetic Show-Off Gold (4000)
- 14.7 h  cosmetic Grandpa Varnish (3800)
- 14.7 h  cosmetic Volcano Day (4100)
- 14.7 h  cosmetic Turtle Shell (4100)
- 14.9 h  cosmetic Hot Rod (4400)
- 14.9 h  cosmetic Liquid Assets (4750)
- 14.9 h  cosmetic Runway Lights (4400)
- 15.0 h  cosmetic Dinosaur Belly (5400)
- 15.1 h  cosmetic Party Lights (5600)
- 15.5 h  ride Jet Foil (32000)
- 15.7 h  cosmetic Pool Floor (5000)
- 15.8 h  cosmetic Holo Foil (5800)
- 15.8 h  cosmetic Fairy Wings (6200)
- 16.0 h  cosmetic Friendly Bite (6600)
- 16.0 h  cosmetic Full Rainbow (6200)
- 16.7 h  ride Living-Room Couch (35500)
- 16.9 h  cosmetic Dinosaur Tail (6600)
- 17.0 h  cosmetic Gold Chain (7000)
- 17.0 h  cosmetic Night Drive (7800)
- 17.2 h  cosmetic Candy Flake (7800)
- 17.2 h  cosmetic Short Fuse (7800)
- 17.3 h  cosmetic Jellyfish Hour (9200)
- 17.4 h  outfit Moon Suit
- 17.8 h  ride Hoverboard (37000)
- 17.9 h  cosmetic Black Tie (10600)
- 17.9 h  cosmetic Dinosaur Head (7800)
- 18.4 h  boat Marlowe Offshore 38 (38000)
- 18.5 h  cosmetic Double Rainbow (11600)
- 19.6 h  ride Mechanical Shark (40000)
- 19.9 h  sponsor Hollowback Root Beer
- 20.5 h  look Rolling Mirror
- 20.7 h  boat Miss Thunderclap (42000)
- 20.7 h  cosmetic Angel Wings (12200)
- 21.1 h  cosmetic Extension Lead (9200)
- 21.2 h  outfit Undefeated-ish
- 22.1 h  ride Grand Piano (43500)
- 22.6 h  outfit Long Haul
- 23.1 h  cosmetic Broken Jetpack (16200)
- 23.8 h  outfit Storm Chaser
- 24.4 h  sponsor World Tow Tour
- 24.8 h  outfit Headliner
- 25.9 h  cosmetic Inflatable Dinosaur (54500)
- 26.1 h  look Star Hauler
- 27.4 h  outfit Sir Bites-a-Lot
- 28.7 h  outfit Penguin on Leave
- 29.5 h  look Pilot Light

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
