# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 16 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 42 | 786 | 3 | 18.0 min | 51.5 min | 4.4 min | 10.6 min | 54 of 56 |
| average | 29 | 465 | 1 | 10.3 min | 36.1 min | 3.0 min | 7.5 min | 56 of 56 |
| strong | 23 | 308 | 2 | 7.9 min | 30.9 min | 2.7 min | 6.1 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.0 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.3 min)
- Met: A new thing every 30 to 45 min later (every 36.1 min)
- Met: No wait over 90 min for a new thing, in a typical career (84 min, worst of all careers 212)
- Met: Income per hour rises at every stage (26.7k, 44.9k, 52.4k, 59.1k, 67.2k, 71.6k, 74.8k, 82.0k, 89.0k, 94.8k)
- Met: Every map pays clearly more than the one before (pine 133, coral 149, redrock 176, neon 211, glacier 265, sunken 314, storm 385 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (269 against 393 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 57 new things in 29.0 hours, 12 of them in the first 2 hours. That leaves 45 for 1620 minutes, about one every 36.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.4 min early and 40.7 min later.
- Counting every shop item, it is 3.0 min early and 7.5 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 259 items in 30 hours is one every 7 min, and 45 min each would take 194 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- These are averages. The longest single wait in a typical average career is 84 min, and 212 min in the worst of the 16.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 284, 325, 486, 880, 733 Tow Bucks.

Where an average player's money comes from: sponsor pays 62%, map pays 19%, score 11%, goal 2%, change of scenery 2%, coins 1%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.4, Neon Harbor x1.7, Glacier Fjord x2, Sunken City x2.5, Storm Front x3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 168 stars x2.5, 180 stars x2.8, 198 stars x3.2, 214 stars x3.8.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.9 | 26700 | 48 |
| 2.9 to 5.8 | 44900 | 110 |
| 5.8 to 8.7 | 52400 | 147 |
| 8.7 to 11.6 | 59100 | 162 |
| 11.6 to 14.5 | 67200 | 177 |
| 14.5 to 17.4 | 71600 | 187 |
| 17.4 to 20.3 | 74800 | 194 |
| 20.3 to 23.2 | 82000 | 203 |
| 23.2 to 26.0 | 89000 | 213 |
| 26.0 to 28.9 | 94800 | 227 |

Prices follow it. A look worth 600 in the shop lists costs 220, one worth 1,000 630, 3,000 6000, and the dearest costume 64500. Early things become small change, and the last rides and boats take 30 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Shark Mitts (220)
- 0.3 h  cosmetic Shark Slippers (220)
- 0.3 h  cosmetic Stem Shoes (150)
- 0.5 h  ride Trick Skis (2300)
- 0.5 h  cosmetic Slides with Socks (230)
- 0.7 h  cosmetic Pool Lane Blue (240)
- 0.7 h  cosmetic Lifeguard Red (240)
- 0.7 h  sponsor Lakeside Snack Bar
- 0.8 h  cosmetic High-Vis Vest (240)
- 0.8 h  cosmetic Sun Visor (220)
- 0.8 h  cosmetic Backwards Cap (240)
- 0.8 h  cosmetic Rope Gloves (240)
- 0.9 h  cosmetic Racing Goggles (240)
- 1.0 h  cosmetic Garden Hose (250)
- 1.1 h  cosmetic Mesh Top (250)
- 1.2 h  map Redrock Run
- 1.2 h  cosmetic Shell Necklace (260)
- 1.2 h  cosmetic Neck Bandana (240)
- 1.2 h  cosmetic Pool Party (270)
- 1.3 h  driver Captain Nigel
- 1.3 h  cosmetic Neoprene Boots (260)
- 1.3 h  cosmetic Foam Clogs (270)
- 1.3 h  cosmetic Beanie (270)
- 1.4 h  sponsor Soggy Sock Laundry
- 1.4 h  cosmetic Tidal (290)
- 1.4 h  cosmetic Bucket Hat (290)
- 1.4 h  cosmetic Eye Patch (290)
- 1.4 h  cosmetic Rain Boots (300)
- 1.5 h  cosmetic Fingerless Gloves (280)
- 1.6 h  cosmetic Grey Sweats (280)
- 1.7 h  cosmetic Flower Lei (300)
- 1.7 h  cosmetic Sour Lime (320)
- 1.7 h  cosmetic Lobster Feet (300)
- 1.7 h  cosmetic Sailor Tee (320)
- 1.9 h  cosmetic Durag (320)
- 2.0 h  boat Sir Quacksalot
- 2.0 h  ride Kneeboard (5800)
- 2.0 h  cosmetic Dive Mask (330)
- 2.1 h  cosmetic Bubblegum (320)
- 2.1 h  cosmetic Tie-Dye Tee (320)
- 2.1 h  cosmetic Long Rash Guard (340)
- 2.1 h  cosmetic Wet Skate Shoes (350)
- 2.2 h  cosmetic Peach Fizz (360)
- 2.2 h  cosmetic Round Shades (340)
- 2.2 h  cosmetic Mint Rinse (360)
- 2.2 h  cosmetic Referee Shirt (360)
- 2.2 h  map Neon Harbor
- 2.2 h  ride Borrowed Saucer
- 2.3 h  map Glacier Fjord
- 2.3 h  ride Beginner Wakeboard (7500)
- 2.4 h  sponsor Big Dave’s Boat Repair
- 2.4 h  cosmetic Long Scarf (380)
- 2.4 h  cosmetic Floral Shorts (390)
- 2.4 h  cosmetic Cargo Shorts (380)
- 2.4 h  cosmetic Wake Boots (390)
- 2.4 h  cosmetic Neon Tights (390)
- 2.5 h  outfit Checkerboard Shorts
- 2.5 h  cosmetic Aviators (370)
- 2.5 h  cosmetic Track Joggers (400)
- 2.7 h  boat Sundowner 19 (9000)
- 2.7 h  cosmetic Banana Tights (400)
- 2.7 h  cosmetic Wake Helmet (410)
- 2.8 h  cosmetic Hoodie (420)
- 2.8 h  cosmetic Blue Raspberry (420)
- 2.8 h  cosmetic Spray Goggles (390)
- 2.9 h  cosmetic Marsh Camo (430)
- 2.9 h  cosmetic Runners (440)
- 3.0 h  cosmetic Corner Diner (460)
- 3.0 h  cosmetic Hoops Jersey (460)
- 3.0 h  cosmetic Driving Gloves (460)
- 3.1 h  map Sunken City
- 3.2 h  ride Wakeskate (9500)
- 3.2 h  cosmetic Slim Vest (470)
- 3.3 h  sponsor Quack Sunscreen
- 3.3 h  cosmetic Bunny Ears (450)
- 3.4 h  cosmetic Impact Vest (430)
- 3.5 h  cosmetic Bow Tie (480)
- 3.6 h  cosmetic Star Shades (470)
- 3.6 h  cosmetic Barber Shop (510)
- 3.7 h  map Storm Front
- 3.8 h  ride Barefoot (11000)
- 3.8 h  cosmetic Open Flannel (490)
- 3.8 h  look Floor Is Lava
- 3.8 h  cosmetic Fuzzy Bucket Hat (480)
- 3.8 h  cosmetic Ski School Vest (510)
- 3.8 h  cosmetic Crosswalk (510)
- 4.0 h  cosmetic Ring Boots (510)
- 4.0 h  cosmetic Short John (520)
- 4.1 h  cosmetic High Tops (530)
- 4.2 h  cosmetic Dress Shoes (510)
- 4.2 h  cosmetic Contour (550)
- 4.2 h  cosmetic Holiday Shirt (520)
- 4.2 h  cosmetic Plaid Trousers (550)
- 4.3 h  cosmetic Neon Vest (580)
- 4.3 h  cosmetic Chef Hat (540)
- 4.3 h  cosmetic Blizzard Digital (600)
- 4.5 h  sponsor Fizz Tsunami Soda
- 4.5 h  cosmetic Dune Patrol (600)
- 4.6 h  outfit Knight Armour
- 4.8 h  outfit Yeti Suit
- 4.8 h  outfit Horned Helmet
- 4.8 h  ride Pro Carbon Wakeboard (15000)
- 4.8 h  cosmetic Sunset Shirt (550)
- 4.8 h  cosmetic Party Cone (610)
- 4.9 h  outfit Heart Shades
- 4.9 h  look Solid Gold
- 4.9 h  cosmetic Ski Shades (600)
- 4.9 h  cosmetic Headphones, Resting (610)
- 5.0 h  cosmetic Grandma Sweater (600)
- 5.0 h  cosmetic Flame Shorts (650)
- 5.0 h  cosmetic Pine Lake Club (650)
- 5.1 h  cosmetic Traffic Cone (650)
- 5.1 h  cosmetic Tiny Backpack (690)
- 5.2 h  outfit Old Diving Suit
- 5.4 h  boat Vantano Turbo 86 (17000)
- 5.4 h  cosmetic Puffer Vest (690)
- 5.5 h  outfit Captain Hat
- 5.5 h  cosmetic Grape Soda (690)
- 5.5 h  cosmetic Candy Helmet (710)
- 5.5 h  cosmetic Spiked Gloves (730)
- 5.5 h  cosmetic Grass Skirt (730)
- 5.5 h  cosmetic Long John (710)
- 5.5 h  cosmetic Penguin Feet (760)
- 5.6 h  cosmetic Football Jersey (760)
- 5.7 h  cosmetic Hotel Lobby (790)
- 5.7 h  cosmetic Ripped Jeans (830)
- 5.9 h  sponsor Channel Splash TV
- 6.0 h  outfit Pro Carbon Suit
- 6.0 h  cosmetic Number 7 (790)
- 6.0 h  cosmetic Cowboy Hat (830)
- 6.2 h  outfit Disco Fever
- 6.2 h  outfit Lake Crown
- 6.2 h  cosmetic Pixel Shades (760)
- 6.2 h  cosmetic Lumberjack (880)
- 6.2 h  cosmetic Flying Cap (880)
- 6.2 h  cosmetic Foam Finger (830)
- 6.2 h  cosmetic Big Headphones (880)
- 6.2 h  cosmetic Champion Tights (910)
- 6.3 h  cosmetic Yellow Raincoat (910)
- 6.4 h  cosmetic Leather Vest (990)
- 6.5 h  cosmetic Voltage (1000)
- 6.6 h  cosmetic Butler Gloves (990)
- 6.7 h  cosmetic Kilt (1050)
- 6.7 h  cosmetic Squid Ink (1050)
- 6.8 h  cosmetic Boxing Gloves (1050)
- 6.8 h  cosmetic Tuxedo Trousers (1050)
- 6.8 h  cosmetic Banana (7700)
- 6.9 h  cosmetic Barn Find (910)
- 6.9 h  cosmetic Lobster Shell (1050)
- 6.9 h  cosmetic Wrestling Mask (1050)
- 6.9 h  cosmetic Full Wetsuit (1100)
- 7.0 h  cosmetic Shark Top (1050)
- 7.0 h  cosmetic Saturday Morning (1100)
- 7.0 h  cosmetic Denim Jacket (1150)
- 7.2 h  ride Hydrofoil (20000)
- 7.4 h  cosmetic Propeller Cap (1150)
- 7.4 h  cosmetic Ember (1200)
- 7.4 h  cosmetic Sunday Racer (1250)
- 7.4 h  cosmetic Sundown (1200)
- 7.5 h  cosmetic Shark Tail Pants (1250)
- 7.6 h  cosmetic Retro Ski Suit (1350)
- 8.0 h  sponsor Moonwater Watches
- 8.1 h  cosmetic Masked Wrestler (9700)
- 8.1 h  cosmetic Cowboy Boots (1250)
- 8.1 h  cosmetic Top Hat (1350)
- 8.2 h  cosmetic Where Did I Park (1450)
- 8.3 h  cosmetic Sombrero (1450)
- 8.5 h  cosmetic Medallion (1450)
- 8.5 h  cosmetic Patent Pending (1450)
- 9.1 h  look Northern Lights
- 9.1 h  cosmetic Dinosaur Feet (1450)
- 9.1 h  cosmetic Shark Hood (1450)
- 9.2 h  cosmetic Campfire (1550)
- 9.4 h  cosmetic Penguin Pants (1450)
- 9.4 h  cosmetic Hero Cape (1650)
- 9.5 h  cosmetic Aunt Sheila (1350)
- 9.5 h  cosmetic Mohawk Helmet (1550)
- 9.7 h  cosmetic Koi Pond (1700)
- 9.7 h  cosmetic Lobster Tail (1650)
- 9.7 h  cosmetic Varsity Jacket (1750)
- 9.7 h  cosmetic Arcade 84 (1700)
- 9.7 h  cosmetic Mixtape (1850)
- 9.8 h  cosmetic Tuxedo (11900)
- 9.9 h  ride Royal Bathtub
- 9.9 h  cosmetic Cotton Candy (1850)
- 10.0 h  cosmetic Reef Camo Suit (1750)
- 10.0 h  cosmetic Braided Viking (1850)
- 10.1 h  cosmetic Dry Suit (2000)
- 10.2 h  cosmetic Extra Cheese (2150)
- 10.3 h  cosmetic Penguin Hood (2350)
- 10.3 h  cosmetic Lobster Hood (1850)
- 10.3 h  cosmetic Conveyor Belt (2000)
- 10.3 h  cosmetic High Score (2750)
- 10.3 h  cosmetic House Cat (2850)
- 10.7 h  look Deep Space
- 10.7 h  cosmetic Lobster Claws (2600)
- 11.1 h  ride Carbon Race Foil (30000)
- 11.1 h  cosmetic Issue One (3000)
- 11.1 h  cosmetic Penguin Top (2850)
- 11.2 h  cosmetic Halo (3150)
- 11.3 h  cosmetic Back Alley (3400)
- 11.4 h  cosmetic Neon Summer (3450)
- 11.5 h  cosmetic Stacked Chains (3450)
- 11.5 h  cosmetic Do Not Drink (2850)
- 11.5 h  cosmetic Glow Stick (3150)
- 11.6 h  cosmetic Laser Visor (3750)
- 11.7 h  cosmetic Night Swim (3750)
- 11.8 h  cosmetic Prism (3650)
- 11.9 h  cosmetic Shark Suit (15600)
- 12.1 h  cosmetic Grandpa Varnish (4100)
- 12.1 h  cosmetic Show-Off Gold (4300)
- 12.4 h  cosmetic Volcano Day (4450)
- 12.4 h  cosmetic Cathedral (4300)
- 12.4 h  cosmetic Runway Lights (4800)
- 12.8 h  cosmetic Lobster (23000)
- 12.8 h  cosmetic Hot Rod (4800)
- 12.9 h  cosmetic Turtle Shell (4450)
- 13.1 h  cosmetic Pool Floor (5500)
- 13.1 h  cosmetic Liquid Assets (5200)
- 13.5 h  cosmetic Penguin (26500)
- 13.7 h  cosmetic Old Print Wave (4050)
- 13.8 h  cosmetic Dinosaur Belly (6000)
- 13.8 h  cosmetic Holo Foil (6400)
- 13.9 h  cosmetic Full Rainbow (6800)
- 14.1 h  cosmetic Friendly Bite (7200)
- 14.2 h  cosmetic Fairy Wings (6800)
- 14.8 h  boat Ridgeline W24 (34000)
- 15.1 h  sponsor Rubber Duck Airlines
- 15.1 h  cosmetic Party Lights (6100)
- 15.3 h  cosmetic Dinosaur Tail (7200)
- 15.4 h  look Liquid Chrome
- 15.5 h  outfit Skeleton Suit
- 15.8 h  cosmetic Short Fuse (8700)
- 16.1 h  sponsor The Admiral’s Bank
- 16.1 h  cosmetic Night Drive (8700)
- 16.6 h  ride Runaway Trolley
- 16.7 h  ride Jet Foil (35000)
- 17.0 h  cosmetic Dinosaur Head (8700)
- 17.2 h  cosmetic Candy Flake (8700)
- 17.3 h  cosmetic Extension Lead (10200)
- 17.8 h  outfit Moon Suit
- 17.8 h  cosmetic Black Tie (11900)
- 17.8 h  cosmetic Gold Chain (7700)
- 18.1 h  cosmetic Angel Wings (13700)
- 18.6 h  ride Living-Room Couch (39000)
- 18.7 h  cosmetic Jellyfish Hour (10200)
- 19.3 h  ride Hoverboard (41000)
- 19.9 h  boat Marlowe Offshore 38 (42000)
- 20.3 h  look Star Hauler
- 20.6 h  look Rolling Mirror
- 20.6 h  cosmetic Double Rainbow (13100)
- 21.0 h  cosmetic Broken Jetpack (18400)
- 21.7 h  ride Mechanical Shark (44000)
- 21.7 h  sponsor Hollowback Root Beer
- 22.5 h  boat Miss Thunderclap (46000)
- 23.5 h  ride Grand Piano (48000)
- 24.8 h  cosmetic Inflatable Dinosaur (64500)
- 25.5 h  sponsor World Tow Tour

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
