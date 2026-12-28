# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 42 | 778 | 2 | 18.9 min | 51.6 min | 4.3 min | 14.3 min | 54 of 56 |
| average | 29 | 475 | 1 | 10.0 min | 36.4 min | 3.1 min | 10.2 min | 56 of 56 |
| strong | 24 | 339 | 2 | 7.9 min | 32.4 min | 2.6 min | 8.9 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (29.1 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.0 min)
- Met: A new thing every 30 to 45 min later (every 36.4 min)
- Met: No wait over 90 min for a new thing, in a typical career (85 min, worst of all careers 90)
- Met: Income per hour rises at every stage (28.0k, 45.5k, 50.0k, 58.2k, 58.5k, 65.7k, 71.3k, 77.7k, 80.5k, 88.7k)
- Met: Every map pays clearly more than the one before (pine 133, coral 149, redrock 174, neon 210, glacier 268, sunken 314, storm 381 per minute, before the sponsor)
- Met: No old map can be farmed better than switching between the newest two (also with the bonus for a change of scenery)
- Met: Repeating the best map is worse than switching between the best two (267 against 391 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit or a look won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 57 new things in 29.1 hours, 12 of them in the first 2 hours. That leaves 45 for 1625 minutes, about one every 36.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.4 min early and 41.5 min later.
- Counting every shop item, it is 3.1 min early and 10.2 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 200 items in 30 hours is one every 9 min, and 45 min each would take 150 hours.
- He is patient: after 40 minutes without anything new he stops buying small things and saves for the next ride, boat or costume. Somebody who spends every Tow Buck on hats waits longer.
- These are averages. The longest single wait in a typical average career is 85 min, and 90 min in the worst of the 9.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 284, 325, 486, 880, 733 Tow Bucks.

Where an average player's money comes from: sponsor pays 59%, map pays 20%, score 12%, goal 3%, change of scenery 2%, coins 2%, mixed it up 1%, sightseeing 1%, hidden places 0%, different ride 0%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

Then everything on the payslip except goals and rare sights is multiplied twice. First by the map: Pine Hollow x1, Coral Cay x1.2, Redrock Run x1.4, Neon Harbor x1.7, Glacier Fjord x2, Sunken City x2.5, Storm Front x3. Then by the sponsor, who comes with stars (one for every goal, ride, boat, boat upgrade and hidden place): 8 stars x1.1, 18 stars x1.2, 32 stars x1.3, 50 stars x1.45, 75 stars x1.6, 105 stars x1.8, 134 stars x2, 154 stars x2.25, 170 stars x2.5, 183 stars x2.75, 200 stars x3.05, 220 stars x3.4.

## Income through the career

| Hours played | Tow Bucks per hour | Stars |
|---|---|---|
| 0.0 to 2.9 | 28000 | 50 |
| 2.9 to 5.8 | 45500 | 111 |
| 5.8 to 8.8 | 50000 | 145 |
| 8.8 to 11.7 | 58200 | 159 |
| 11.7 to 14.6 | 58500 | 163 |
| 14.6 to 17.5 | 65700 | 177 |
| 17.5 to 20.5 | 71300 | 191 |
| 20.5 to 23.4 | 77700 | 203 |
| 23.4 to 26.3 | 80500 | 213 |
| 26.3 to 29.2 | 88700 | 227 |

Prices follow it. A look worth 600 in the shop lists costs 220, one worth 1,000 630, 3,000 6000, and the dearest costume 64500. Early things become small change, and the last rides and boats take 45 minutes of late income at most.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.3 h  sponsor Gus’s Bait Shop
- 0.3 h  cosmetic Shark Mitts (220)
- 0.3 h  cosmetic Shark Slippers (220)
- 0.3 h  cosmetic Stem Shoes (150)
- 0.5 h  ride Trick Skis (2200)
- 0.5 h  cosmetic Lifeguard Red (240)
- 0.6 h  cosmetic Pool Lane Blue (240)
- 0.6 h  cosmetic Sun Visor (220)
- 0.6 h  map Redrock Run
- 0.7 h  cosmetic Rope Gloves (240)
- 0.7 h  cosmetic Racing Goggles (240)
- 0.7 h  sponsor Lakeside Snack Bar
- 0.7 h  cosmetic Neck Bandana (240)
- 0.7 h  cosmetic Garden Hose (250)
- 0.8 h  map Neon Harbor
- 0.8 h  driver Captain Nigel
- 0.8 h  cosmetic Shell Necklace (260)
- 0.9 h  cosmetic Backwards Cap (240)
- 0.9 h  sponsor Soggy Sock Laundry
- 1.1 h  map Glacier Fjord
- 1.1 h  ride Kneeboard (5500)
- 1.1 h  cosmetic Pool Party (270)
- 1.3 h  ride Beginner Wakeboard (7500)
- 1.3 h  cosmetic Neoprene Boots (260)
- 1.3 h  cosmetic Beanie (270)
- 1.4 h  sponsor Big Dave’s Boat Repair
- 1.4 h  cosmetic Bucket Hat (290)
- 1.4 h  cosmetic Lobster Feet (300)
- 1.5 h  map Sunken City
- 1.6 h  boat Sundowner 19 (9000)
- 1.6 h  cosmetic Sour Lime (320)
- 1.7 h  cosmetic Fingerless Gloves (280)
- 1.7 h  cosmetic Bubblegum (320)
- 1.7 h  cosmetic Tidal (290)
- 1.8 h  map Storm Front
- 1.8 h  ride Wakeskate (9500)
- 2.1 h  ride Barefoot (11000)
- 2.1 h  cosmetic Long Rash Guard (340)
- 2.2 h  cosmetic Sailor Tee (320)
- 2.2 h  cosmetic Dive Mask (330)
- 2.2 h  cosmetic Wet Skate Shoes (350)
- 2.3 h  cosmetic Mint Rinse (360)
- 2.4 h  cosmetic Peach Fizz (360)
- 2.4 h  cosmetic Floral Shorts (390)
- 2.4 h  cosmetic Spray Goggles (390)
- 2.4 h  sponsor Quack Sunscreen
- 2.4 h  cosmetic Banana Tights (400)
- 2.4 h  cosmetic Wake Boots (390)
- 2.4 h  cosmetic Aviators (370)
- 2.4 h  cosmetic Blue Raspberry (420)
- 2.5 h  cosmetic Impact Vest (430)
- 2.5 h  cosmetic Marsh Camo (430)
- 2.5 h  cosmetic Wake Helmet (410)
- 2.7 h  look Floor Is Lava
- 2.7 h  cosmetic Bow Tie (480)
- 2.7 h  cosmetic Barber Shop (510)
- 2.7 h  cosmetic Slim Vest (470)
- 2.7 h  cosmetic Corner Diner (460)
- 2.7 h  cosmetic Crosswalk (510)
- 3.0 h  ride Pro Carbon Wakeboard (15000)
- 3.1 h  cosmetic Ring Boots (510)
- 3.1 h  cosmetic Dress Shoes (510)
- 3.1 h  cosmetic Holiday Shirt (520)
- 3.2 h  cosmetic Short John (520)
- 3.2 h  cosmetic Neon Vest (580)
- 3.2 h  cosmetic Blizzard Digital (600)
- 3.2 h  cosmetic Dune Patrol (600)
- 3.2 h  cosmetic Contour (550)
- 3.2 h  cosmetic Party Cone (610)
- 3.2 h  cosmetic Pine Lake Club (650)
- 3.3 h  cosmetic Ski School Vest (510)
- 3.5 h  cosmetic Long John (710)
- 3.6 h  cosmetic Candy Helmet (710)
- 3.8 h  cosmetic Banana (7700)
- 3.8 h  cosmetic Penguin Feet (760)
- 3.8 h  cosmetic Number 7 (790)
- 3.8 h  cosmetic Flame Shorts (650)
- 3.8 h  cosmetic Lumberjack (880)
- 4.0 h  cosmetic Grape Soda (690)
- 4.1 h  cosmetic Barn Find (910)
- 4.1 h  cosmetic Hotel Lobby (790)
- 4.2 h  cosmetic Flying Cap (880)
- 4.5 h  cosmetic Masked Wrestler (9700)
- 4.5 h  cosmetic Squid Ink (1050)
- 4.6 h  cosmetic Voltage (1000)
- 4.7 h  cosmetic Tuxedo Trousers (1050)
- 4.7 h  cosmetic Lobster Shell (1050)
- 4.8 h  cosmetic Shark Top (1050)
- 5.0 h  boat Vantano Turbo 86 (17000)
- 5.1 h  cosmetic Butler Gloves (990)
- 5.1 h  cosmetic Gold Chain (1150)
- 5.1 h  cosmetic Full Wetsuit (1100)
- 5.1 h  cosmetic Sundown (1200)
- 5.2 h  sponsor Fizz Tsunami Soda
- 5.2 h  cosmetic Saturday Morning (1100)
- 5.3 h  cosmetic Ember (1200)
- 5.5 h  cosmetic Aunt Sheila (1350)
- 6.1 h  cosmetic Tuxedo (11900)
- 6.5 h  cosmetic Shark Tail Pants (1250)
- 6.6 h  outfit Old Diving Suit
- 6.6 h  outfit Knight Armour
- 6.6 h  cosmetic Sunday Racer (1250)
- 6.7 h  outfit Yeti Suit
- 6.7 h  look Solid Gold
- 6.7 h  cosmetic Retro Ski Suit (1350)
- 6.7 h  cosmetic Patent Pending (1450)
- 6.8 h  cosmetic Dinosaur Feet (1450)
- 6.8 h  cosmetic Penguin Pants (1450)
- 6.9 h  cosmetic Where Did I Park (1450)
- 6.9 h  cosmetic Lobster Tail (1650)
- 7.3 h  look Northern Lights
- 7.3 h  ride Hydrofoil (20000)
- 7.4 h  boat Sir Quacksalot
- 7.4 h  cosmetic Arcade 84 (1700)
- 7.4 h  cosmetic Campfire (1550)
- 7.5 h  cosmetic Koi Pond (1700)
- 7.5 h  cosmetic Cotton Candy (1850)
- 7.7 h  outfit Disco Fever
- 7.7 h  cosmetic Mixtape (1850)
- 7.8 h  outfit Captain Hat
- 7.8 h  sponsor Channel Splash TV
- 7.9 h  cosmetic Shark Hood (1450)
- 8.1 h  cosmetic Reef Camo Suit (1750)
- 8.2 h  outfit Checkerboard Shorts
- 8.2 h  cosmetic Conveyor Belt (2000)
- 8.3 h  outfit Pro Carbon Suit
- 8.3 h  cosmetic Extra Cheese (2150)
- 8.4 h  outfit Horned Helmet
- 8.4 h  cosmetic Penguin Hood (2350)
- 8.7 h  cosmetic Lobster Claws (2600)
- 8.8 h  cosmetic Dry Suit (2000)
- 8.8 h  cosmetic High Score (2750)
- 8.9 h  outfit Heart Shades
- 8.9 h  outfit Lake Crown
- 9.2 h  cosmetic House Cat (2850)
- 9.2 h  cosmetic Do Not Drink (2850)
- 9.3 h  look Liquid Chrome
- 9.4 h  cosmetic Lobster Hood (1850)
- 9.6 h  cosmetic Glow Stick (3150)
- 9.6 h  cosmetic Penguin Top (2850)
- 9.7 h  cosmetic Neon Summer (3450)
- 9.9 h  look Deep Space
- 10.2 h  sponsor Moonwater Watches
- 10.2 h  cosmetic Issue One (3000)
- 10.3 h  cosmetic Night Swim (3750)
- 10.9 h  cosmetic Shark Suit (15600)
- 11.2 h  cosmetic Back Alley (3400)
- 11.2 h  cosmetic Old Print Wave (4050)
- 11.3 h  cosmetic Prism (3650)
- 11.4 h  cosmetic Cathedral (4300)
- 11.5 h  ride Runaway Trolley
- 11.8 h  ride Carbon Race Foil (30000)
- 11.9 h  cosmetic Show-Off Gold (4300)
- 12.2 h  cosmetic Runway Lights (4800)
- 12.3 h  cosmetic Grandpa Varnish (4100)
- 12.3 h  cosmetic Hot Rod (4800)
- 12.5 h  cosmetic Lobster (23000)
- 12.7 h  cosmetic Pool Floor (5500)
- 12.8 h  cosmetic Dinosaur Belly (6000)
- 13.2 h  cosmetic Penguin (26500)
- 13.5 h  cosmetic Party Lights (6100)
- 13.6 h  cosmetic Volcano Day (4450)
- 13.6 h  cosmetic Holo Foil (6400)
- 13.7 h  cosmetic Liquid Assets (5200)
- 13.7 h  cosmetic Friendly Bite (7200)
- 13.8 h  cosmetic Dinosaur Tail (7200)
- 14.5 h  ride Jet Foil (38000)
- 15.0 h  boat Ridgeline W24 (38000)
- 15.3 h  sponsor Rubber Duck Airlines
- 15.4 h  ride Royal Bathtub
- 15.5 h  cosmetic Full Rainbow (6800)
- 15.8 h  cosmetic Night Drive (8700)
- 16.0 h  outfit Skeleton Suit
- 16.1 h  sponsor The Admiral’s Bank
- 16.2 h  cosmetic Candy Flake (8700)
- 17.1 h  ride Living-Room Couch (45000)
- 17.2 h  cosmetic Short Fuse (8700)
- 17.4 h  cosmetic Dinosaur Head (8700)
- 17.4 h  cosmetic Gold Chain (7700)
- 17.7 h  cosmetic Jellyfish Hour (10200)
- 18.3 h  ride Hoverboard (50000)
- 18.9 h  boat Marlowe Offshore 38 (54000)
- 19.0 h  cosmetic Black Tie (11900)
- 19.2 h  cosmetic Double Rainbow (13100)
- 20.0 h  look Star Hauler
- 20.3 h  ride Mechanical Shark (58000)
- 20.5 h  cosmetic Extension Lead (10200)
- 20.6 h  ride Borrowed Saucer
- 21.9 h  boat Miss Thunderclap (62000)
- 21.9 h  sponsor Hollowback Root Beer
- 22.0 h  outfit Moon Suit
- 22.2 h  look Rolling Mirror
- 23.6 h  ride Grand Piano (67000)
- 24.8 h  cosmetic Inflatable Dinosaur (64500)
- 26.5 h  sponsor World Tow Tour

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
