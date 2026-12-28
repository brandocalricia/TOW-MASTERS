# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|
| weak | 46 | 894 | 1 | 7 min (9 of 10 under 21) | 10 min (9 of 10 under 42) | 54 of 56 |
| average | 32 | 511 | 1 | 6 min (9 of 10 under 15) | 8 min (9 of 10 under 35) | 56 of 56 |
| strong | 24 | 362 | 2 | 5 min (9 of 10 under 12) | 7 min (9 of 10 under 29) | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (31.7 h)
- Met: First purchase within 2 runs (run 1)
- Met: Something new every 6 to 15 min in the first 2 hours: often, but earned (every 7.5 min on average)
- Met: Something new at least every 45 min later (every 15.6 min on average, a new ride, boat, map or character every 56 min)
- Met: No map pays more than 15% above or below the others (pine 132, coral 121, redrock 115, neon 124, glacier 128, sunken 122, storm 120 per minute)
- Met: Repeating the best map is worse than switching (92 against 139 per minute)

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 301, 307, 396, 686, 659 Tow Bucks.

Where an average player's money comes from: score 53%, goal 19%, change of scenery 9%, coins 7%, mixed it up 6%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.3 h  cosmetic Sweatband (740)
- 0.5 h  map Coral Cay
- 0.6 h  driver Roxy
- 0.7 h  cosmetic Sun Visor (750)
- 0.9 h  cosmetic Tank Top (730)
- 1.1 h  ride Kneeboard (2400)
- 1.2 h  cosmetic Swim Top (730)
- 1.4 h  map Redrock Run
- 1.6 h  boat Sundowner 19 (3000)
- 1.7 h  cosmetic Pool Lane Blue (770)
- 2.1 h  ride Beginner Wakeboard (3100)
- 2.1 h  cosmetic Lifeguard Red (770)
- 2.3 h  cosmetic Snapback (770)
- 2.4 h  cosmetic Racing Goggles (770)
- 2.5 h  cosmetic Shades (780)
- 2.7 h  map Neon Harbor
- 2.8 h  ride Wakeskate (3900)
- 2.8 h  cosmetic Neck Bandana (770)
- 3.0 h  cosmetic Rope Gloves (790)
- 3.2 h  driver Captain Nigel
- 3.4 h  ride Barefoot (4500)
- 3.5 h  cosmetic Short Shorts (810)
- 3.6 h  cosmetic Neoprene Boots (810)
- 3.7 h  cosmetic Sock Look (770)
- 3.9 h  cosmetic Pool Party (820)
- 4.0 h  cosmetic Backwards Cap (790)
- 4.0 h  cosmetic Beanie (820)
- 4.1 h  cosmetic Shell Necklace (810)
- 4.2 h  cosmetic Fingerless Gloves (840)
- 4.3 h  boat Sir Quacksalot
- 4.4 h  map Glacier Fjord
- 4.4 h  ride Pro Carbon Wakeboard (5400)
- 4.5 h  cosmetic Shop Copy (860)
- 4.7 h  ride Runaway Trolley
- 4.8 h  cosmetic Rash Guard (840)
- 4.8 h  cosmetic Bucket Hat (860)
- 4.9 h  cosmetic Sport Crop (830)
- 5.0 h  cosmetic Long Shorts (880)
- 5.1 h  cosmetic Bubblegum (900)
- 5.2 h  cosmetic Sailor Tee (900)
- 5.3 h  cosmetic Sour Lime (900)
- 5.3 h  cosmetic Wet Skate Shoes (940)
- 5.4 h  cosmetic Dive Mask (910)
- 5.5 h  ride Hydrofoil (6800)
- 5.6 h  cosmetic Mint Rinse (950)
- 5.6 h  cosmetic Long Rash Guard (920)
- 5.8 h  cosmetic Swim Leggings (960)
- 6.1 h  boat Vantano Turbo 86 (7000)
- 6.3 h  map Sunken City
- 6.3 h  cosmetic Floral Shorts (990)
- 6.3 h  cosmetic Wake Boots (990)
- 6.4 h  ride Carbon Race Foil (8800)
- 6.7 h  cosmetic Peach Fizz (950)
- 6.7 h  cosmetic Spray Goggles (990)
- 6.9 h  map Storm Front
- 6.9 h  cosmetic Wake Helmet (1010)
- 6.9 h  cosmetic Impact Vest (1040)
- 7.1 h  cosmetic Checkerboard Shorts (1070)
- 7.4 h  ride Jet Foil (11000)
- 7.4 h  cosmetic Aviators (960)
- 7.6 h  boat Ridgeline W24 (11000)
- 7.7 h  cosmetic Slim Vest (1090)
- 8.1 h  cosmetic Bow Tie (1100)
- 8.1 h  cosmetic Barber Shop (1130)
- 8.1 h  cosmetic Holiday Shirt (1140)
- 8.1 h  cosmetic Two Tone (1040)
- 8.3 h  cosmetic Spring Suit (1200)
- 8.4 h  cosmetic Short John (1140)
- 9.0 h  ride Living-Room Couch (12500)
- 9.2 h  cosmetic Neon Vest (1200)
- 9.4 h  cosmetic Ski School Vest (1120)
- 9.4 h  cosmetic Heart Shades (1200)
- 9.5 h  cosmetic Flame Shorts (1270)
- 9.9 h  rider A Tall Cold Stranger
- 9.9 h  rider The Last Dancer
- 9.9 h  ride Borrowed Saucer
- 9.9 h  ride Hoverboard (14500)
- 10.0 h  cosmetic Grape Soda (1310)
- 10.0 h  rider Somebody From 1926
- 10.0 h  cosmetic Long John (1330)
- 10.0 h  cosmetic Loud Shirt (1220)
- 10.0 h  cosmetic Party Cone (1240)
- 10.2 h  cosmetic Night Bus (1400)
- 10.2 h  cosmetic Candy Helmet (1330)
- 10.4 h  cosmetic Flying Cap (1480)
- 10.4 h  cosmetic Full Wetsuit (1640)
- 10.6 h  cosmetic Butler Gloves (1560)
- 10.7 h  cosmetic Gold Chain (1690)
- 10.8 h  cosmetic Static (1580)
- 10.8 h  cosmetic Retro Ski Suit (1820)
- 11.3 h  cosmetic Bad Weather (2030)
- 11.3 h  cosmetic Campfire (1940)
- 11.4 h  cosmetic Dry Suit (2210)
- 11.6 h  cosmetic Reef Camo Suit (2080)
- 11.7 h  cosmetic Captain Hat (1820)
- 12.0 h  cosmetic Horned Helmet (3000)
- 12.2 h  cosmetic Deep End (2570)
- 12.4 h  cosmetic Banana (3400)
- 12.8 h  cosmetic Liquid Assets (3500)
- 13.2 h  cosmetic Show-Off Gold (3200)
- 13.4 h  cosmetic Pro Carbon Suit (3600)
- 13.6 h  cosmetic Signature Series (3600)
- 14.2 h  cosmetic Masked Wrestler (3800)
- 14.3 h  cosmetic Party Lights (3800)
- 14.6 h  cosmetic Full Rainbow (4000)
- 14.8 h  cosmetic Hot Sauce (3200)
- 15.2 h  cosmetic Lake Crown (4200)
- 16.3 h  boat Marlowe Offshore 38 (15000)
- 17.0 h  cosmetic Tuxedo (4200)
- 18.9 h  cosmetic Shark Suit (4800)
- 19.2 h  cosmetic Penguin (6200)
- 20.6 h  ride Mechanical Shark (17000)
- 21.3 h  cosmetic Moon Suit (7600)
- 21.7 h  cosmetic Disco Fever (5400)
- 23.3 h  ride Grand Piano (20000)
- 24.0 h  cosmetic Lobster (5800)
- 24.1 h  ride Royal Bathtub
- 25.5 h  boat Miss Thunderclap (20000)
- 29.3 h  cosmetic Knight Armour (8800)
- 31.6 h  cosmetic Inflatable Dinosaur (9600)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
