# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 55 | 1063 | 2 | 20.1 min | 80.0 min | 9.8 min | 21.2 min | 54 of 56 |
| average | 36 | 571 | 1 | 10.0 min | 54.1 min | 5.5 min | 14.1 min | 56 of 56 |
| strong | 30 | 383 | 2 | 7.3 min | 50.7 min | 4.5 min | 11.9 min | 56 of 56 |

## Targets

- **Missed**: About 30 hours for an average player (35.7 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.0 min)
- **Missed**: A new thing every 30 to 45 min later (every 54.1 min)
- Met: No map pays more than 15% above or below the others (pine 133, coral 124, redrock 125, neon 124, glacier 133, sunken 125, storm 128 per minute)
- Met: Repeating the best map is worse than switching (93 against 144 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 50 new things in 35.7 hours, 12 of them in the first 2 hours. That leaves 38 for 2024 minutes, about one every 53.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.6 min early and 61.9 min later, which misses the target of 30 to 45.
- Counting every shop item, it is 5.5 min early and 14.1 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 165 items in 30 hours is one every 11 min, and 45 min each would take 124 hours.
- These are averages. The longest single wait in a typical average career is 488 min.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 284, 325, 486, 880, 733 Tow Bucks.

Where an average player's money comes from: score 55%, goal 15%, change of scenery 10%, coins 7%, mixed it up 6%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.4 h  map Redrock Run
- 0.5 h  ride Kneeboard (2400)
- 0.5 h  cosmetic Sun Visor (600)
- 0.6 h  map Neon Harbor
- 0.6 h  driver Captain Nigel
- 0.6 h  boat Sundowner 19 (3000)
- 0.7 h  cosmetic Shark Mitts (600)
- 0.8 h  map Glacier Fjord
- 0.8 h  ride Beginner Wakeboard (3100)
- 0.9 h  cosmetic Lifeguard Red (620)
- 1.0 h  ride Wakeskate (3900)
- 1.2 h  cosmetic Stem Shoes (500)
- 1.2 h  map Sunken City
- 1.4 h  ride Barefoot (4500)
- 1.4 h  cosmetic Pool Lane Blue (620)
- 1.4 h  cosmetic Neck Bandana (620)
- 1.5 h  cosmetic Shark Slippers (600)
- 1.5 h  cosmetic Backwards Cap (630)
- 1.6 h  cosmetic Racing Goggles (620)
- 1.7 h  ride Borrowed Saucer
- 1.7 h  cosmetic Shell Necklace (650)
- 1.8 h  ride Pro Carbon Wakeboard (5400)
- 1.8 h  cosmetic Rope Gloves (630)
- 1.9 h  outfit Yeti Suit
- 2.1 h  ride Hydrofoil (6800)
- 2.4 h  boat Vantano Turbo 86 (7000)
- 2.5 h  boat Sir Quacksalot
- 2.5 h  cosmetic Pool Party (660)
- 2.5 h  cosmetic Fingerless Gloves (670)
- 2.6 h  cosmetic Beanie (660)
- 2.6 h  cosmetic Bucket Hat (690)
- 2.8 h  cosmetic Neoprene Boots (650)
- 2.8 h  cosmetic Sour Lime (720)
- 2.9 h  cosmetic Lobster Feet (700)
- 3.0 h  outfit Captain Hat
- 3.0 h  cosmetic Sailor Tee (720)
- 3.2 h  cosmetic Dive Mask (730)
- 3.2 h  cosmetic Long Rash Guard (740)
- 3.3 h  cosmetic Tidal (690)
- 3.3 h  cosmetic Bubblegum (720)
- 3.4 h  cosmetic Mint Rinse (760)
- 3.5 h  cosmetic Aviators (770)
- 3.6 h  cosmetic Peach Fizz (760)
- 3.7 h  cosmetic Wake Boots (790)
- 3.7 h  cosmetic Floral Shorts (790)
- 4.2 h  map Storm Front
- 4.3 h  ride Carbon Race Foil (8800)
- 4.3 h  cosmetic Spray Goggles (790)
- 4.5 h  outfit Heart Shades
- 4.7 h  boat Ridgeline W24 (11000)
- 5.0 h  cosmetic Wet Skate Shoes (750)
- 5.1 h  cosmetic Banana Tights (800)
- 5.1 h  cosmetic Wake Helmet (810)
- 5.1 h  cosmetic Marsh Camo (830)
- 5.1 h  cosmetic Moon Gloves (800)
- 5.1 h  cosmetic Corner Diner (860)
- 5.1 h  cosmetic Impact Vest (830)
- 5.1 h  cosmetic Slim Vest (870)
- 5.2 h  outfit Checkerboard Shorts
- 5.2 h  cosmetic Barber Shop (900)
- 5.2 h  cosmetic Bow Tie (880)
- 5.3 h  cosmetic Ski School Vest (900)
- 5.3 h  cosmetic Crosswalk (900)
- 5.3 h  cosmetic Holiday Shirt (910)
- 5.9 h  ride Jet Foil (12500)
- 6.0 h  outfit Horned Helmet
- 6.1 h  outfit Disco Fever
- 6.2 h  cosmetic Ring Boots (900)
- 6.7 h  ride Living-Room Couch (14500)
- 6.9 h  cosmetic Dress Shoes (900)
- 7.5 h  outfit Old Diving Suit
- 7.5 h  ride Hoverboard (17000)
- 7.6 h  cosmetic Short John (910)
- 7.6 h  outfit Knight Armour
- 7.6 h  cosmetic Blizzard Digital (980)
- 7.7 h  outfit Pro Carbon Suit
- 7.7 h  outfit Lake Crown
- 7.8 h  cosmetic Contour (940)
- 7.8 h  cosmetic Neon Vest (960)
- 7.8 h  cosmetic Party Cone (990)
- 7.8 h  cosmetic Pine Lake Club (1020)
- 7.9 h  cosmetic Flame Shorts (1020)
- 8.1 h  cosmetic Dune Patrol (980)
- 8.1 h  cosmetic Long John (1060)
- 8.4 h  cosmetic Candy Helmet (1060)
- 8.5 h  cosmetic Penguin Feet (1100)
- 8.5 h  cosmetic Moon Boots (1100)
- 8.7 h  cosmetic Number 7 (1120)
- 8.7 h  cosmetic Hotel Lobby (1120)
- 8.7 h  cosmetic Grape Soda (1050)
- 8.8 h  cosmetic Champion Tights (1200)
- 8.9 h  cosmetic Butler Gloves (1250)
- 9.2 h  cosmetic Voltage (1260)
- 9.2 h  cosmetic Flying Cap (1180)
- 9.2 h  cosmetic Lumberjack (1180)
- 9.3 h  cosmetic Shark Top (1300)
- 9.4 h  cosmetic Wrestling Mask (1300)
- 9.4 h  cosmetic Full Wetsuit (1310)
- 9.6 h  cosmetic Saturday Morning (1320)
- 9.6 h  cosmetic Lobster Shell (1300)
- 9.7 h  cosmetic Ember (1380)
- 9.7 h  cosmetic Sundown (1380)
- 9.8 h  cosmetic Aunt Sheila (1450)
- 10.0 h  cosmetic Retro Ski Suit (1460)
- 10.0 h  cosmetic Tuxedo Trousers (1300)
- 10.1 h  cosmetic Shark Hood (1500)
- 10.1 h  cosmetic Shark Tail Pants (1400)
- 10.3 h  cosmetic Patent Pending (1500)
- 10.6 h  cosmetic Dinosaur Feet (1500)
- 10.8 h  cosmetic Penguin Pants (1500)
- 10.8 h  cosmetic Campfire (1550)
- 10.8 h  cosmetic Moon Suit Trousers (1500)
- 10.9 h  cosmetic Champion Cape (1500)
- 11.3 h  cosmetic Lobster Tail (1600)
- 11.4 h  cosmetic Koi Pond (1620)
- 11.4 h  cosmetic Arcade 84 (1620)
- 11.5 h  cosmetic Reef Camo Suit (1660)
- 11.5 h  cosmetic Conveyor Belt (1760)
- 11.6 h  cosmetic Dry Suit (1770)
- 11.8 h  cosmetic Mixtape (1700)
- 11.9 h  cosmetic Moon Suit Top (1900)
- 12.2 h  cosmetic Lobster Hood (1700)
- 12.3 h  cosmetic Life Support Pack (1900)
- 12.5 h  cosmetic Extra Cheese (1820)
- 12.7 h  cosmetic Penguin Hood (1900)
- 13.0 h  cosmetic Tuxedo Jacket (2100)
- 13.0 h  cosmetic High Score (2060)
- 13.1 h  cosmetic Penguin Top (2100)
- 13.5 h  cosmetic Lobster Claws (2000)
- 13.6 h  cosmetic Prism (2360)
- 13.7 h  cosmetic Back Alley (2280)
- 13.9 h  cosmetic Issue One (2150)
- 14.2 h  cosmetic Old Print Wave (2480)
- 14.4 h  cosmetic Cathedral (2560)
- 14.6 h  cosmetic Liquid Assets (2800)
- 14.8 h  cosmetic Show-Off Gold (2560)
- 15.0 h  cosmetic Pool Floor (2880)
- 15.3 h  cosmetic Moon Helmet (2400)
- 15.4 h  cosmetic Dinosaur Belly (3000)
- 15.7 h  cosmetic Banana Peel (3000)
- 16.4 h  cosmetic Holo Foil (3100)
- 16.5 h  cosmetic Party Lights (3040)
- 16.6 h  cosmetic Banana (3400)
- 16.9 h  cosmetic Night Drive (3600)
- 17.2 h  cosmetic Dinosaur Head (3600)
- 17.7 h  cosmetic Full Rainbow (3200)
- 18.0 h  cosmetic Jellyfish Hour (3900)
- 18.1 h  cosmetic Masked Wrestler (3800)
- 18.5 h  cosmetic Dinosaur Tail (3300)
- 18.8 h  cosmetic Lobster (5800)
- 19.3 h  cosmetic Tuxedo (4200)
- 19.8 h  cosmetic Moon Suit (7600)
- 20.3 h  cosmetic Shark Suit (4800)
- 21.6 h  boat Marlowe Offshore 38 (17500)
- 22.1 h  outfit Skeleton Suit
- 24.7 h  ride Mechanical Shark (20500)
- 25.6 h  ride Royal Bathtub
- 25.6 h  cosmetic Penguin (6200)
- 27.1 h  boat Miss Thunderclap (24000)
- 28.1 h  cosmetic Inflatable Dinosaur (9600)
- 29.9 h  ride Grand Piano (24500)
- 31.8 h  ride Runaway Trolley

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
