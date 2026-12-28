# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|
| weak | 48 | 925 | 1 | 8 min (9 of 10 under 27) | 10 min (9 of 10 under 46) | 54 of 56 |
| average | 31 | 502 | 1 | 6 min (9 of 10 under 16) | 8 min (9 of 10 under 33) | 56 of 56 |
| strong | 23 | 329 | 2 | 5 min (9 of 10 under 14) | 7 min (9 of 10 under 27) | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (30.7 h)
- Met: First purchase within 2 runs (run 1)
- Met: Something new every 6 to 15 min in the first 2 hours: often, but earned (every 7.0 min on average)
- Met: Something new at least every 45 min later (every 15.5 min on average, a new ride, boat, map or character every 55 min)
- Met: No map pays more than 15% above or below the others (pine 141, coral 127, redrock 116, neon 129, glacier 131, sunken 129, storm 122 per minute)
- Met: Repeating the best map is worse than switching (99 against 144 per minute)

## How a run pays

Score pay is `150 x (score / map average) ^ 0.8`: a ten times better score pays about 6.3 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 301, 308, 414, 783, 747 Tow Bucks.

Where an average player's money comes from: score 56%, goal 16%, change of scenery 9%, coins 7%, mixed it up 6%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.6 h  map Coral Cay
- 0.6 h  cosmetic Tank Top (730)
- 0.7 h  driver Roxy
- 0.8 h  ride Kneeboard (2400)
- 1.1 h  cosmetic Sweatband (740)
- 1.2 h  map Redrock Run
- 1.4 h  ride Borrowed Saucer
- 1.5 h  boat Sundowner 19 (3000)
- 1.5 h  cosmetic Lifeguard Red (770)
- 1.7 h  cosmetic Swim Top (730)
- 1.8 h  cosmetic Pool Lane Blue (770)
- 1.9 h  ride Beginner Wakeboard (3100)
- 1.9 h  cosmetic Sun Visor (750)
- 2.0 h  map Neon Harbor
- 2.0 h  cosmetic Sock Look (770)
- 2.0 h  cosmetic Snapback (770)
- 2.2 h  ride Wakeskate (3900)
- 2.4 h  cosmetic Neck Bandana (770)
- 2.5 h  cosmetic Shades (780)
- 2.7 h  boat Sir Quacksalot
- 2.7 h  map Glacier Fjord
- 2.7 h  driver Captain Nigel
- 2.7 h  ride Barefoot (4500)
- 2.8 h  cosmetic Rope Gloves (790)
- 3.1 h  ride Pro Carbon Wakeboard (5400)
- 3.5 h  ride Hydrofoil (6800)
- 3.6 h  cosmetic Racing Goggles (770)
- 3.7 h  cosmetic Short Shorts (810)
- 3.8 h  cosmetic Backwards Cap (790)
- 3.9 h  cosmetic Neoprene Boots (810)
- 4.0 h  cosmetic Shell Necklace (810)
- 4.0 h  cosmetic Pool Party (820)
- 4.1 h  cosmetic Rash Guard (840)
- 4.2 h  cosmetic Beanie (820)
- 4.2 h  cosmetic Fingerless Gloves (840)
- 4.2 h  cosmetic Bucket Hat (860)
- 4.2 h  cosmetic Sport Crop (830)
- 4.4 h  cosmetic Sour Lime (900)
- 4.4 h  cosmetic Shop Copy (860)
- 4.6 h  map Sunken City
- 4.7 h  rider A Tall Cold Stranger
- 4.7 h  cosmetic Sailor Tee (900)
- 4.7 h  cosmetic Long Shorts (880)
- 4.8 h  boat Vantano Turbo 86 (7000)
- 4.9 h  cosmetic Dive Mask (910)
- 5.1 h  cosmetic Wet Skate Shoes (940)
- 5.2 h  cosmetic Bubblegum (900)
- 5.3 h  cosmetic Peach Fizz (950)
- 5.4 h  cosmetic Swim Leggings (960)
- 5.4 h  cosmetic Long Rash Guard (920)
- 5.6 h  cosmetic Mint Rinse (950)
- 5.6 h  cosmetic Wake Boots (990)
- 5.6 h  ride Runaway Trolley
- 5.9 h  ride Carbon Race Foil (8800)
- 6.2 h  cosmetic Aviators (960)
- 6.8 h  ride Jet Foil (11000)
- 6.8 h  cosmetic Floral Shorts (990)
- 6.9 h  cosmetic Spray Goggles (990)
- 7.1 h  map Storm Front
- 7.1 h  cosmetic Wake Helmet (1010)
- 7.1 h  cosmetic Two Tone (1040)
- 7.1 h  cosmetic Slim Vest (1090)
- 7.2 h  cosmetic Impact Vest (1040)
- 7.3 h  cosmetic Bow Tie (1100)
- 7.3 h  cosmetic Ski School Vest (1120)
- 7.3 h  cosmetic Checkerboard Shorts (1070)
- 7.4 h  cosmetic Barber Shop (1130)
- 7.4 h  cosmetic Short John (1140)
- 7.5 h  cosmetic Holiday Shirt (1140)
- 7.5 h  cosmetic Heart Shades (1200)
- 7.6 h  cosmetic Loud Shirt (1220)
- 7.8 h  cosmetic Party Cone (1240)
- 7.8 h  boat Ridgeline W24 (11000)
- 7.9 h  cosmetic Spring Suit (1200)
- 8.5 h  ride Royal Bathtub
- 8.6 h  ride Living-Room Couch (12500)
- 8.6 h  rider The Last Dancer
- 8.7 h  cosmetic Flame Shorts (1270)
- 8.8 h  cosmetic Neon Vest (1200)
- 9.0 h  cosmetic Candy Helmet (1330)
- 9.1 h  cosmetic Long John (1330)
- 9.5 h  ride Hoverboard (14500)
- 9.7 h  cosmetic Flying Cap (1480)
- 9.8 h  cosmetic Night Bus (1400)
- 9.9 h  cosmetic Static (1580)
- 10.0 h  cosmetic Grape Soda (1310)
- 10.0 h  cosmetic Full Wetsuit (1640)
- 10.2 h  cosmetic Retro Ski Suit (1820)
- 10.3 h  cosmetic Gold Chain (1690)
- 10.5 h  rider Somebody From 1926
- 10.6 h  cosmetic Campfire (1940)
- 10.7 h  cosmetic Butler Gloves (1560)
- 10.7 h  cosmetic Reef Camo Suit (2080)
- 10.8 h  cosmetic Dry Suit (2210)
- 10.9 h  cosmetic Deep End (2570)
- 11.0 h  cosmetic Captain Hat (1820)
- 11.2 h  cosmetic Bad Weather (2030)
- 11.4 h  cosmetic Horned Helmet (3000)
- 11.6 h  cosmetic Hot Sauce (3200)
- 12.0 h  cosmetic Show-Off Gold (3200)
- 12.2 h  cosmetic Banana (3400)
- 12.6 h  cosmetic Signature Series (3600)
- 12.8 h  cosmetic Liquid Assets (3500)
- 13.2 h  cosmetic Party Lights (3800)
- 13.4 h  cosmetic Full Rainbow (4000)
- 13.7 h  cosmetic Lake Crown (4200)
- 14.1 h  cosmetic Pro Carbon Suit (3600)
- 15.2 h  boat Marlowe Offshore 38 (15000)
- 15.6 h  cosmetic Tuxedo (4200)
- 15.9 h  cosmetic Masked Wrestler (3800)
- 17.7 h  cosmetic Lobster (5800)
- 18.1 h  cosmetic Shark Suit (4800)
- 18.4 h  cosmetic Disco Fever (5400)
- 19.8 h  ride Mechanical Shark (17000)
- 21.3 h  ride Grand Piano (20000)
- 22.7 h  boat Miss Thunderclap (20000)
- 23.6 h  cosmetic Penguin (6200)
- 28.2 h  cosmetic Moon Suit (7600)
- 29.1 h  cosmetic Knight Armour (8800)
- 29.8 h  cosmetic Inflatable Dinosaur (9600)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
