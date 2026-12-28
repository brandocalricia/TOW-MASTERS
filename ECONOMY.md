# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 48 | 836 | 2 | 16.3 min | 74.2 min | 3.9 min | 11.6 min | 52 of 56 |
| average | 36 | 530 | 1 | 10.5 min | 51.8 min | 3.2 min | 8.5 min | 56 of 56 |
| strong | 26 | 335 | 2 | 8.4 min | 40.7 min | 2.8 min | 6.3 min | 56 of 56 |

## Targets

- **Missed**: About 30 hours for an average player (35.6 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.5 min)
- **Missed**: A new thing every 30 to 45 min later (every 51.8 min)
- Met: Income per hour rises at every stage (24.0k, 43.2k, 46.3k, 51.7k, 53.5k, 54.4k, 57.6k, 66.7k, 69.6k, 77.8k)
- **Missed**: Every map pays clearly more than the one before (pine 109, coral 133, redrock 132, neon 181, glacier 229, sunken 281, storm 328 per minute, before the sponsor)
- **Missed**: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (230 against 343 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 50 new things in 35.6 hours, 11 of them in the first 2 hours. That leaves 39 for 2016 minutes, about one every 52.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.5 min early and 60.6 min later, which misses the target of 30 to 45.
- Counting every shop item, it is 3.2 min early and 8.5 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 271 items in 30 hours is one every 7 min, and 45 min each would take 203 hours.
- These are averages. The longest single wait in a typical average career is 283 min.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 319, 328, 363, 714, 641 Tow Bucks.

Where an average player's money comes from: sponsor pays 61%, map pays 18%, score 11%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.4, Neon Harbor x1.7, Glacier Fjord x2, Sunken City x2.5, Storm Front x3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 138 stars x2, 160 stars x2.25, 178 stars x2.55, 194 stars x2.9, 208 stars x3.3, 220 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 3.5 | 24000 | 57 |
| 3.5 to 7.0 | 43200 | 123 |
| 7.0 to 10.5 | 46300 | 159 |
| 10.5 to 14.0 | 51700 | 180 |
| 14.0 to 17.5 | 53500 | 186 |
| 17.5 to 21.0 | 54400 | 190 |
| 21.0 to 24.6 | 57600 | 195 |
| 24.6 to 28.1 | 66700 | 208 |
| 28.1 to 31.6 | 69600 | 213 |
| 31.6 to 35.1 | 77800 | 230 |

Prices follow it. A look worth 600 in the shop lists costs 180, one worth 1,000 500, 3,000 4750, and the dearest costume 51500. Early things become small change, and the last rides and boats take 120 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  sponsor Gus’s Bait Shop
- 0.2 h  ride Trick Skis (1500)
- 0.2 h  cosmetic Slides with Socks (180)
- 0.3 h  cosmetic Sun Visor (180)
- 0.3 h  cosmetic Shark Mitts (180)
- 0.3 h  cosmetic Lifeguard Red (190)
- 0.5 h  sponsor Lakeside Snack Bar
- 0.5 h  cosmetic Pool Lane Blue (190)
- 0.5 h  cosmetic Shark Slippers (180)
- 0.5 h  cosmetic Rope Gloves (190)
- 0.5 h  cosmetic High-Vis Vest (190)
- 0.6 h  cosmetic Racing Goggles (190)
- 0.6 h  cosmetic Backwards Cap (190)
- 0.6 h  cosmetic Stem Shoes (120)
- 0.7 h  map Redrock Run
- 0.7 h  cosmetic Neck Bandana (190)
- 0.7 h  cosmetic Mesh Top (200)
- 0.8 h  map Neon Harbor
- 0.8 h  driver Captain Nigel
- 0.8 h  ride Kneeboard (3300)
- 0.9 h  sponsor Soggy Sock Laundry
- 1.1 h  map Glacier Fjord
- 1.1 h  ride Beginner Wakeboard (5200)
- 1.1 h  cosmetic Neoprene Boots (210)
- 1.2 h  cosmetic Garden Hose (200)
- 1.3 h  boat Sundowner 19 (6500)
- 1.3 h  cosmetic Foam Clogs (210)
- 1.4 h  map Sunken City
- 1.4 h  cosmetic Shell Necklace (210)
- 1.4 h  cosmetic Pool Party (210)
- 1.6 h  sponsor Big Dave’s Boat Repair
- 1.6 h  cosmetic Tidal (230)
- 1.6 h  cosmetic Beanie (210)
- 1.6 h  cosmetic Fingerless Gloves (220)
- 1.7 h  cosmetic Bucket Hat (230)
- 1.7 h  cosmetic Rain Boots (240)
- 1.8 h  cosmetic Flower Lei (240)
- 1.8 h  cosmetic Grey Sweats (230)
- 1.8 h  cosmetic Sour Lime (250)
- 1.9 h  cosmetic Eye Patch (230)
- 1.9 h  cosmetic Bubblegum (250)
- 1.9 h  cosmetic Lobster Feet (240)
- 2.0 h  cosmetic Sailor Tee (250)
- 2.0 h  cosmetic Durag (250)
- 2.0 h  cosmetic Tie-Dye Tee (250)
- 2.0 h  cosmetic Long Rash Guard (270)
- 2.1 h  cosmetic Peach Fizz (280)
- 2.1 h  cosmetic Mint Rinse (280)
- 2.2 h  cosmetic Round Shades (270)
- 2.2 h  cosmetic Referee Shirt (280)
- 2.2 h  cosmetic Aviators (290)
- 2.3 h  sponsor Quack Sunscreen
- 2.3 h  cosmetic Cargo Shorts (300)
- 2.3 h  look Deep Space
- 2.5 h  ride Wakeskate (7800)
- 2.6 h  cosmetic Long Scarf (300)
- 2.6 h  look Floor Is Lava
- 2.6 h  cosmetic Floral Shorts (310)
- 2.9 h  ride Barefoot (11000)
- 2.9 h  cosmetic Neon Tights (310)
- 2.9 h  cosmetic Wake Boots (310)
- 3.0 h  cosmetic Spray Goggles (310)
- 3.0 h  cosmetic Track Joggers (320)
- 3.4 h  cosmetic Wet Skate Shoes (280)
- 3.6 h  map Storm Front
- 3.6 h  ride Pro Carbon Wakeboard (15000)
- 3.7 h  cosmetic Moon Gloves (320)
- 3.7 h  cosmetic Wake Helmet (320)
- 3.9 h  outfit Disco Fever
- 4.1 h  boat Vantano Turbo 86 (17000)
- 4.1 h  cosmetic Dive Mask (260)
- 4.1 h  cosmetic Banana Tights (320)
- 4.1 h  cosmetic Marsh Camo (340)
- 4.2 h  cosmetic Blue Raspberry (330)
- 4.2 h  cosmetic Runners (350)
- 4.2 h  look Solid Gold
- 4.2 h  cosmetic Bunny Ears (360)
- 4.2 h  cosmetic Impact Vest (340)
- 4.3 h  cosmetic Corner Diner (370)
- 4.3 h  cosmetic Hoodie (330)
- 4.3 h  cosmetic Slim Vest (370)
- 4.3 h  cosmetic Driving Gloves (370)
- 4.3 h  cosmetic Star Shades (370)
- 4.3 h  cosmetic Bow Tie (380)
- 4.4 h  cosmetic Hoops Jersey (370)
- 4.4 h  cosmetic Open Flannel (390)
- 4.4 h  cosmetic Fuzzy Bucket Hat (380)
- 4.5 h  cosmetic Barber Shop (400)
- 4.5 h  cosmetic Ski School Vest (400)
- 4.5 h  cosmetic Ring Boots (400)
- 4.6 h  sponsor Fizz Tsunami Soda
- 4.6 h  cosmetic Crosswalk (400)
- 4.7 h  cosmetic Dress Shoes (400)
- 4.7 h  cosmetic High Tops (420)
- 4.7 h  cosmetic Chef Hat (430)
- 4.7 h  cosmetic Short John (410)
- 4.8 h  cosmetic Contour (440)
- 4.9 h  cosmetic Sunset Shirt (440)
- 5.0 h  look Liquid Chrome
- 5.0 h  cosmetic Plaid Trousers (440)
- 5.1 h  cosmetic Neon Vest (460)
- 5.1 h  cosmetic Holiday Shirt (410)
- 5.2 h  cosmetic Grandma Sweater (480)
- 5.6 h  outfit Captain Hat
- 5.7 h  ride Hydrofoil (20000)
- 5.8 h  cosmetic Blizzard Digital (480)
- 5.8 h  cosmetic Ski Shades (480)
- 5.8 h  cosmetic Party Cone (490)
- 5.9 h  cosmetic Pine Lake Club (520)
- 5.9 h  cosmetic Dune Patrol (480)
- 6.2 h  cosmetic Traffic Cone (520)
- 6.2 h  cosmetic Headphones, Resting (490)
- 6.2 h  cosmetic Puffer Vest (550)
- 6.7 h  boat Sir Quacksalot
- 6.7 h  ride Carbon Race Foil (30000)
- 6.7 h  cosmetic Flame Shorts (520)
- 6.7 h  cosmetic Grape Soda (550)
- 6.8 h  outfit Checkerboard Shorts
- 6.8 h  cosmetic Long John (560)
- 6.8 h  ride Borrowed Saucer
- 6.8 h  cosmetic Grass Skirt (580)
- 6.9 h  cosmetic Spiked Gloves (580)
- 6.9 h  sponsor Channel Splash TV
- 6.9 h  cosmetic Tiny Backpack (550)
- 6.9 h  cosmetic Pixel Shades (610)
- 7.0 h  cosmetic Football Jersey (610)
- 7.1 h  outfit Knight Armour
- 7.1 h  cosmetic Moon Boots (610)
- 7.1 h  outfit Old Diving Suit
- 7.1 h  outfit Pro Carbon Suit
- 7.2 h  cosmetic Candy Helmet (560)
- 7.2 h  cosmetic Hotel Lobby (630)
- 7.3 h  outfit Heart Shades
- 7.4 h  cosmetic Penguin Feet (610)
- 7.4 h  cosmetic Foam Finger (660)
- 7.4 h  outfit Yeti Suit
- 7.6 h  cosmetic Cowboy Hat (660)
- 7.6 h  outfit Horned Helmet
- 7.6 h  outfit Lake Crown
- 7.6 h  cosmetic Ripped Jeans (660)
- 8.0 h  cosmetic Number 7 (630)
- 8.1 h  cosmetic Flying Cap (700)
- 8.3 h  ride Royal Bathtub
- 8.3 h  cosmetic Barn Find (720)
- 8.6 h  sponsor Moonwater Watches
- 8.8 h  cosmetic Lumberjack (700)
- 8.8 h  cosmetic Yellow Raincoat (720)
- 8.8 h  cosmetic Big Headphones (700)
- 8.8 h  cosmetic Leather Vest (790)
- 9.0 h  look Northern Lights
- 9.0 h  cosmetic Champion Tights (720)
- 9.0 h  cosmetic Voltage (800)
- 9.2 h  cosmetic Butler Gloves (790)
- 9.2 h  cosmetic Squid Ink (850)
- 9.8 h  cosmetic Shark Top (850)
- 9.8 h  cosmetic Tuxedo Trousers (850)
- 9.9 h  cosmetic Lobster Shell (850)
- 9.9 h  cosmetic Boxing Gloves (850)
- 10.0 h  cosmetic Wrestling Mask (850)
- 10.0 h  cosmetic Kilt (850)
- 10.5 h  boat Ridgeline W24 (40000)
- 10.6 h  cosmetic Denim Jacket (920)
- 10.8 h  cosmetic Full Wetsuit (870)
- 10.8 h  cosmetic Sundown (970)
- 10.8 h  cosmetic Ember (970)
- 10.9 h  cosmetic Saturday Morning (880)
- 10.9 h  cosmetic Sunday Racer (990)
- 10.9 h  cosmetic Propeller Cap (920)
- 10.9 h  cosmetic Cowboy Boots (990)
- 10.9 h  cosmetic Shark Tail Pants (990)
- 11.1 h  cosmetic Aunt Sheila (1050)
- 11.3 h  cosmetic Top Hat (1050)
- 11.3 h  cosmetic Patent Pending (1150)
- 11.3 h  cosmetic Retro Ski Suit (1100)
- 11.4 h  cosmetic Sombrero (1150)
- 11.4 h  cosmetic Shark Hood (1150)
- 11.5 h  cosmetic Moon Suit Trousers (1150)
- 11.6 h  cosmetic Dinosaur Feet (1150)
- 11.7 h  cosmetic Champion Cape (1150)
- 11.7 h  cosmetic Where Did I Park (1150)
- 11.7 h  cosmetic Medallion (1150)
- 11.7 h  cosmetic Campfire (1200)
- 11.7 h  cosmetic Hero Cape (1300)
- 11.8 h  cosmetic Penguin Pants (1150)
- 11.9 h  sponsor Rubber Duck Airlines
- 11.9 h  cosmetic Mohawk Helmet (1200)
- 11.9 h  cosmetic Lobster Tail (1300)
- 12.1 h  cosmetic Varsity Jacket (1400)
- 12.2 h  cosmetic Koi Pond (1350)
- 12.2 h  cosmetic Arcade 84 (1350)
- 12.3 h  cosmetic Mixtape (1500)
- 12.3 h  cosmetic Braided Viking (1500)
- 12.3 h  cosmetic Reef Camo Suit (1400)
- 12.4 h  cosmetic Conveyor Belt (1600)
- 12.4 h  cosmetic Lobster Hood (1500)
- 12.4 h  cosmetic Extra Cheese (1700)
- 12.5 h  cosmetic Moon Suit Top (1850)
- 12.5 h  cosmetic Dry Suit (1600)
- 12.5 h  cosmetic Cotton Candy (1500)
- 12.6 h  cosmetic Penguin Hood (1850)
- 12.7 h  cosmetic Life Support Pack (1850)
- 12.7 h  cosmetic High Score (2200)
- 12.7 h  cosmetic House Cat (2300)
- 12.8 h  cosmetic Tuxedo Jacket (2300)
- 12.8 h  cosmetic Do Not Drink (2300)
- 12.9 h  cosmetic Issue One (2400)
- 13.1 h  cosmetic Glow Stick (2500)
- 13.1 h  cosmetic Penguin Top (2300)
- 13.1 h  cosmetic Halo (2500)
- 13.2 h  cosmetic Lobster Claws (2050)
- 13.2 h  cosmetic Back Alley (2700)
- 13.4 h  cosmetic Neon Summer (2750)
- 13.4 h  cosmetic Stacked Chains (2750)
- 13.6 h  cosmetic Prism (2900)
- 13.7 h  cosmetic Night Swim (3000)
- 13.7 h  cosmetic Moon Helmet (3000)
- 13.7 h  cosmetic Laser Visor (3000)
- 13.9 h  cosmetic Old Print Wave (3200)
- 13.9 h  cosmetic Cathedral (3450)
- 14.1 h  cosmetic Show-Off Gold (3450)
- 14.1 h  cosmetic Grandpa Varnish (3250)
- 14.2 h  cosmetic Runway Lights (3800)
- 14.4 h  cosmetic Turtle Shell (3550)
- 14.5 h  cosmetic Liquid Assets (4100)
- 14.5 h  cosmetic Hot Rod (3800)
- 14.5 h  cosmetic Pool Floor (4350)
- 14.5 h  cosmetic Volcano Day (3550)
- 14.8 h  cosmetic Dinosaur Belly (4750)
- 14.9 h  cosmetic Party Lights (4850)
- 15.0 h  cosmetic Holo Foil (5100)
- 15.1 h  cosmetic Fairy Wings (5400)
- 15.3 h  cosmetic Full Rainbow (5400)
- 15.3 h  cosmetic Dinosaur Tail (5800)
- 15.3 h  cosmetic Banana Peel (4750)
- 15.5 h  cosmetic Friendly Bite (5800)
- 15.5 h  cosmetic Banana (6100)
- 16.3 h  ride Jet Foil (44000)
- 16.4 h  cosmetic Short Fuse (6900)
- 16.7 h  ride Runaway Trolley
- 16.7 h  cosmetic Gold Chain (6100)
- 16.7 h  cosmetic Night Drive (6900)
- 16.8 h  cosmetic Masked Wrestler (7700)
- 17.0 h  cosmetic Dinosaur Head (6900)
- 17.1 h  cosmetic Extension Lead (8100)
- 17.3 h  cosmetic Jellyfish Hour (8100)
- 17.5 h  cosmetic Black Tie (9500)
- 17.5 h  cosmetic Candy Flake (6900)
- 18.0 h  cosmetic Angel Wings (10900)
- 18.0 h  cosmetic Double Rainbow (10400)
- 18.3 h  cosmetic Shark Suit (12400)
- 19.2 h  ride Living-Room Couch (58000)
- 19.6 h  cosmetic Tuxedo (9500)
- 19.8 h  cosmetic Broken Jetpack (14600)
- 20.0 h  cosmetic Lobster (18300)
- 20.5 h  cosmetic Star Hauler (22500)
- 20.8 h  cosmetic Rolling Mirror (17000)
- 21.2 h  cosmetic Penguin (21000)
- 21.8 h  cosmetic Moon Suit (32000)
- 23.2 h  ride Hoverboard (78000)
- 24.9 h  boat Marlowe Offshore 38 (84000)
- 25.5 h  sponsor The Admiral’s Bank
- 25.8 h  outfit Skeleton Suit
- 26.7 h  sponsor Hollowback Root Beer
- 28.6 h  ride Mechanical Shark (115000)
- 30.8 h  boat Miss Thunderclap (138000)
- 31.6 h  sponsor World Tow Tour
- 35.5 h  ride Grand Piano (155000)
- 36.2 h  cosmetic Inflatable Dinosaur (51500)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
