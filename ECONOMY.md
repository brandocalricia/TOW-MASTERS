# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 40 | 770 | 1 | 21.1 min | 60.6 min | 10.4 min | 20.8 min | 54 of 56 |
| average | 28 | 441 | 1 | 15.6 min | 44.8 min | 7.3 min | 15.0 min | 56 of 56 |
| strong | 22 | 315 | 2 | 11.4 min | 37.7 min | 5.7 min | 12.0 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (27.8 h)
- Met: First purchase within 2 runs (run 1)
- **Missed**: A new thing every 10 to 15 min in the first 2 hours (every 15.6 min)
- Met: A new thing every 30 to 45 min later (every 44.8 min)
- Met: No map pays more than 15% above or below the others (pine 132, coral 121, redrock 115, neon 124, glacier 128, sunken 122, storm 120 per minute)
- Met: Repeating the best map is worse than switching (92 against 139 per minute)

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 301, 307, 396, 686, 659 Tow Bucks.

Where an average player's money comes from: score 52%, goal 21%, change of scenery 8%, coins 7%, mixed it up 6%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.3 h  cosmetic Sweatband (590)
- 0.5 h  cosmetic Swim Top (580)
- 0.5 h  map Coral Cay
- 0.5 h  cosmetic Tank Top (580)
- 0.8 h  ride Kneeboard (2400)
- 0.9 h  driver Roxy
- 1.1 h  boat Sundowner 19 (3000)
- 1.1 h  cosmetic Sun Visor (600)
- 1.2 h  map Redrock Run
- 1.2 h  cosmetic Pool Lane Blue (620)
- 1.4 h  cosmetic Snapback (620)
- 1.5 h  cosmetic Shades (620)
- 1.7 h  ride Beginner Wakeboard (3100)
- 1.8 h  cosmetic Lifeguard Red (620)
- 1.9 h  cosmetic Neck Bandana (620)
- 1.9 h  cosmetic Rope Gloves (630)
- 2.3 h  ride Wakeskate (3900)
- 2.3 h  cosmetic Sock Look (620)
- 2.4 h  cosmetic Backwards Cap (630)
- 2.8 h  boat Sir Quacksalot
- 2.8 h  cosmetic Short Shorts (650)
- 2.8 h  cosmetic Shell Necklace (650)
- 3.0 h  cosmetic Neoprene Boots (650)
- 3.0 h  cosmetic Sport Crop (660)
- 3.0 h  cosmetic Beanie (660)
- 3.1 h  cosmetic Racing Goggles (620)
- 3.3 h  map Neon Harbor
- 3.4 h  ride Barefoot (4500)
- 3.8 h  ride Pro Carbon Wakeboard (5400)
- 3.8 h  cosmetic Fingerless Gloves (670)
- 3.8 h  cosmetic Rash Guard (670)
- 3.8 h  cosmetic Bucket Hat (690)
- 4.2 h  cosmetic Pool Party (660)
- 4.2 h  cosmetic Sour Lime (720)
- 4.3 h  map Glacier Fjord
- 4.3 h  cosmetic Shop Copy (690)
- 4.3 h  cosmetic Long Shorts (700)
- 4.4 h  cosmetic Dive Mask (730)
- 4.5 h  cosmetic Sailor Tee (720)
- 4.6 h  cosmetic Bubblegum (720)
- 4.7 h  cosmetic Peach Fizz (760)
- 4.8 h  cosmetic Wet Skate Shoes (750)
- 4.8 h  cosmetic Swim Leggings (770)
- 4.9 h  cosmetic Aviators (770)
- 5.2 h  driver Captain Nigel
- 5.3 h  ride Hydrofoil (6800)
- 5.3 h  cosmetic Mint Rinse (760)
- 5.4 h  cosmetic Long Rash Guard (740)
- 5.6 h  cosmetic Spray Goggles (790)
- 5.6 h  cosmetic Wake Helmet (810)
- 5.6 h  cosmetic Floral Shorts (790)
- 5.6 h  cosmetic Impact Vest (830)
- 6.0 h  boat Vantano Turbo 86 (7000)
- 6.1 h  cosmetic Two Tone (830)
- 6.1 h  cosmetic Slim Vest (870)
- 6.1 h  cosmetic Checkerboard Shorts (860)
- 6.1 h  cosmetic Barber Shop (900)
- 6.4 h  cosmetic Bow Tie (880)
- 6.4 h  cosmetic Holiday Shirt (910)
- 6.4 h  cosmetic Wake Boots (790)
- 6.5 h  cosmetic Spring Suit (960)
- 6.5 h  cosmetic Neon Vest (960)
- 6.5 h  cosmetic Heart Shades (960)
- 6.6 h  cosmetic Ski School Vest (900)
- 6.8 h  cosmetic Loud Shirt (980)
- 6.9 h  cosmetic Short John (910)
- 6.9 h  cosmetic Flame Shorts (1020)
- 7.1 h  cosmetic Long John (1060)
- 7.5 h  cosmetic Candy Helmet (1060)
- 7.9 h  ride Carbon Race Foil (8800)
- 8.0 h  cosmetic Grape Soda (1050)
- 8.1 h  cosmetic Night Bus (1120)
- 8.1 h  cosmetic Butler Gloves (1250)
- 8.3 h  cosmetic Party Cone (990)
- 8.8 h  cosmetic Static (1260)
- 8.9 h  cosmetic Flying Cap (1180)
- 9.0 h  cosmetic Gold Chain (1350)
- 9.2 h  ride Borrowed Saucer
- 9.5 h  map Sunken City
- 9.5 h  ride Jet Foil (11000)
- 9.9 h  boat Ridgeline W24 (11000)
- 10.0 h  cosmetic Captain Hat (1460)
- 10.2 h  rider A Tall Cold Stranger
- 10.7 h  ride Living-Room Couch (12500)
- 10.9 h  cosmetic Full Wetsuit (1310)
- 11.2 h  cosmetic Retro Ski Suit (1460)
- 11.2 h  cosmetic Reef Camo Suit (1660)
- 11.3 h  cosmetic Dry Suit (1770)
- 11.5 h  cosmetic Campfire (1550)
- 11.5 h  cosmetic Bad Weather (1620)
- 11.7 h  cosmetic Horned Helmet (2400)
- 12.0 h  cosmetic Hot Sauce (2560)
- 12.3 h  cosmetic Deep End (2060)
- 12.3 h  cosmetic Signature Series (2880)
- 12.4 h  cosmetic Show-Off Gold (2560)
- 12.6 h  cosmetic Party Lights (3040)
- 12.7 h  map Storm Front
- 12.7 h  cosmetic Full Rainbow (3200)
- 12.9 h  cosmetic Pro Carbon Suit (2880)
- 13.6 h  ride Hoverboard (14500)
- 13.8 h  cosmetic Lake Crown (3360)
- 14.0 h  cosmetic Banana (3400)
- 14.2 h  cosmetic Tuxedo (4200)
- 14.6 h  cosmetic Masked Wrestler (3800)
- 14.6 h  cosmetic Liquid Assets (2800)
- 14.9 h  rider Somebody From 1926
- 14.9 h  boat Marlowe Offshore 38 (15000)
- 15.0 h  cosmetic Shark Suit (4800)
- 15.6 h  cosmetic Penguin (6200)
- 16.4 h  cosmetic Disco Fever (5400)
- 16.7 h  cosmetic Lobster (5800)
- 17.5 h  cosmetic Moon Suit (7600)
- 19.1 h  ride Mechanical Shark (17000)
- 20.7 h  ride Grand Piano (20000)
- 21.6 h  cosmetic Inflatable Dinosaur (9600)
- 23.2 h  boat Miss Thunderclap (20000)
- 24.4 h  rider The Last Dancer
- 25.0 h  cosmetic Knight Armour (8800)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
