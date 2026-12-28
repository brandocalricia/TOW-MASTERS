# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 35 | 672 | 1 | 20.8 min | 62.1 min | 10.9 min | 21.1 min | 54 of 56 |
| average | 25 | 395 | 1 | 14.7 min | 46.8 min | 6.9 min | 15.2 min | 56 of 56 |
| strong | 19 | 290 | 2 | 11.6 min | 39.0 min | 6.0 min | 12.1 min | 56 of 56 |

## Targets

- **Missed**: About 30 hours for an average player (25.1 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 14.7 min)
- **Missed**: A new thing every 30 to 45 min later (every 46.8 min)
- Met: No map pays more than 15% above or below the others (pine 132, coral 121, redrock 115, neon 124, glacier 128, sunken 122, storm 120 per minute)
- Met: Repeating the best map is worse than switching (92 against 139 per minute)

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 301, 307, 396, 686, 659 Tow Bucks.

Where an average player's money comes from: score 50%, goal 23%, change of scenery 8%, coins 7%, mixed it up 6%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.3 h  cosmetic Pool Lane Blue (620)
- 0.5 h  cosmetic Lifeguard Red (620)
- 0.5 h  map Coral Cay
- 0.6 h  cosmetic Neck Bandana (620)
- 0.9 h  driver Roxy
- 0.9 h  ride Kneeboard (2400)
- 0.9 h  cosmetic Racing Goggles (620)
- 1.0 h  map Redrock Run
- 1.1 h  boat Sundowner 19 (3000)
- 1.1 h  cosmetic Backwards Cap (630)
- 1.3 h  cosmetic Neoprene Boots (650)
- 1.4 h  cosmetic Shell Necklace (650)
- 1.5 h  cosmetic Sun Visor (600)
- 1.6 h  ride Beginner Wakeboard (3100)
- 1.7 h  cosmetic Beanie (660)
- 1.8 h  cosmetic Rope Gloves (630)
- 1.9 h  cosmetic Pool Party (660)
- 2.0 h  boat Sir Quacksalot
- 2.0 h  cosmetic Shop Copy (690)
- 2.0 h  cosmetic Sour Lime (720)
- 2.1 h  outfit Captain Hat
- 2.1 h  cosmetic Fingerless Gloves (670)
- 2.2 h  cosmetic Sailor Tee (720)
- 2.3 h  cosmetic Dive Mask (730)
- 2.4 h  cosmetic Long Rash Guard (740)
- 2.4 h  outfit Checkerboard Shorts
- 2.4 h  cosmetic Wet Skate Shoes (750)
- 2.7 h  ride Wakeskate (3900)
- 2.9 h  cosmetic Peach Fizz (760)
- 3.0 h  map Neon Harbor
- 3.0 h  cosmetic Bubblegum (720)
- 3.1 h  cosmetic Mint Rinse (760)
- 3.2 h  cosmetic Bucket Hat (690)
- 3.5 h  ride Barefoot (4500)
- 3.7 h  cosmetic Wake Boots (790)
- 3.8 h  cosmetic Floral Shorts (790)
- 3.8 h  cosmetic Aviators (770)
- 3.9 h  cosmetic Wake Helmet (810)
- 4.0 h  ride Borrowed Saucer
- 4.0 h  cosmetic Spray Goggles (790)
- 4.2 h  outfit Heart Shades
- 4.3 h  ride Pro Carbon Wakeboard (5400)
- 4.4 h  cosmetic Slim Vest (870)
- 4.5 h  cosmetic Impact Vest (830)
- 4.6 h  map Glacier Fjord
- 4.7 h  driver Captain Nigel
- 4.7 h  ride Hydrofoil (6800)
- 4.9 h  cosmetic Bow Tie (880)
- 5.0 h  boat Vantano Turbo 86 (7000)
- 5.1 h  cosmetic Ski School Vest (900)
- 5.1 h  cosmetic Two Tone (830)
- 5.1 h  cosmetic Short John (910)
- 5.2 h  map Sunken City
- 5.4 h  ride Carbon Race Foil (8800)
- 5.4 h  cosmetic Barber Shop (900)
- 5.4 h  cosmetic Loud Shirt (980)
- 5.4 h  cosmetic Party Cone (990)
- 5.4 h  cosmetic Flame Shorts (1020)
- 5.4 h  cosmetic Grape Soda (1050)
- 5.7 h  cosmetic Neon Vest (960)
- 5.8 h  cosmetic Candy Helmet (1060)
- 5.8 h  cosmetic Long John (1060)
- 5.9 h  cosmetic Night Bus (1120)
- 6.0 h  cosmetic Butler Gloves (1250)
- 6.2 h  map Storm Front
- 6.6 h  ride Jet Foil (11000)
- 6.8 h  cosmetic Holiday Shirt (910)
- 6.8 h  cosmetic Full Wetsuit (1310)
- 6.9 h  cosmetic Static (1260)
- 6.9 h  outfit Disco Fever
- 7.0 h  cosmetic Flying Cap (1180)
- 7.0 h  cosmetic Gold Chain (1350)
- 7.3 h  outfit Yeti Suit
- 7.4 h  boat Ridgeline W24 (11000)
- 7.4 h  ride Living-Room Couch (12500)
- 7.6 h  cosmetic Retro Ski Suit (1460)
- 7.7 h  ride Royal Bathtub
- 7.7 h  cosmetic Bad Weather (1620)
- 7.8 h  cosmetic Reef Camo Suit (1660)
- 7.8 h  cosmetic Deep End (2060)
- 8.0 h  cosmetic Campfire (1550)
- 8.7 h  ride Hoverboard (14500)
- 8.7 h  cosmetic Hot Sauce (2560)
- 9.3 h  cosmetic Liquid Assets (2800)
- 9.3 h  cosmetic Show-Off Gold (2560)
- 9.4 h  cosmetic Signature Series (2880)
- 9.6 h  outfit Horned Helmet
- 9.7 h  cosmetic Dry Suit (1770)
- 9.7 h  cosmetic Party Lights (3040)
- 9.9 h  cosmetic Full Rainbow (3200)
- 10.0 h  outfit Old Diving Suit
- 10.0 h  cosmetic Banana (3400)
- 10.2 h  outfit Knight Armour
- 10.2 h  cosmetic Shark Suit (4800)
- 10.6 h  cosmetic Tuxedo (4200)
- 10.8 h  outfit Pro Carbon Suit
- 10.8 h  outfit Lake Crown
- 10.9 h  cosmetic Penguin (6200)
- 11.3 h  cosmetic Masked Wrestler (3800)
- 12.5 h  boat Marlowe Offshore 38 (15000)
- 13.4 h  cosmetic Lobster (5800)
- 15.5 h  ride Mechanical Shark (17000)
- 17.0 h  ride Grand Piano (20000)
- 17.7 h  cosmetic Inflatable Dinosaur (9600)
- 18.5 h  cosmetic Moon Suit (7600)
- 20.4 h  boat Miss Thunderclap (20000)
- 23.0 h  outfit Skeleton Suit

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
