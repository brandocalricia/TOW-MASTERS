# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|
| weak | 45 | 906 | 1 | 3 min (9 of 10 under 8) | 11 min (9 of 10 under 62) | 55 of 56 |
| average | 32 | 537 | 1 | 2 min (9 of 10 under 8) | 8 min (9 of 10 under 49) | 56 of 56 |
| strong | 28 | 372 | 1 | 1 min (9 of 10 under 8) | 8 min (9 of 10 under 51) | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (32.1 h)
- Met: First purchase within 2 runs (run 1)
- Met: Something new at least every 15 min in the first 2 hours (every 3.2 min on average)
- Met: Something new at least every 45 min later (every 20.6 min on average, a new ride, boat, map or character every 57 min)
- Met: No map pays more than 15% above or below the others (pine 139, coral 136, redrock 130, neon 138, glacier 136, sunken 137, storm 131 per minute)
- Met: Repeating the best map is worse than switching (97 against 152 per minute)

## How a run pays

Score pay is `200 x (score / map average) ^ 0.6`: a ten times better score pays about 4.0 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 243, 288, 358, 741, 668 Tow Bucks.

Where an average player's money comes from: score 60%, change of scenery 10%, goal 9%, mixed it up 8%, coins 7%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.1 h  cosmetic Swim Top (60)
- 0.2 h  map Coral Cay
- 0.2 h  ride Trick Skis (1100)
- 0.2 h  cosmetic Sun Visor (80)
- 0.2 h  cosmetic Sock Look (90)
- 0.2 h  cosmetic Sweatband (70)
- 0.2 h  cosmetic Racing Goggles (90)
- 0.2 h  cosmetic Neck Bandana (90)
- 0.3 h  cosmetic Tank Top (60)
- 0.3 h  cosmetic Rope Gloves (110)
- 0.4 h  driver Roxy
- 0.4 h  map Redrock Run
- 0.4 h  ride Kneeboard (1900)
- 0.5 h  cosmetic Shades (100)
- 0.5 h  cosmetic Short Shorts (120)
- 0.5 h  cosmetic Backwards Cap (110)
- 0.6 h  cosmetic Shell Necklace (120)
- 0.6 h  cosmetic Neoprene Boots (120)
- 0.7 h  cosmetic Snapback (90)
- 0.9 h  cosmetic Sport Crop (140)
- 0.9 h  cosmetic Fingerless Gloves (150)
- 0.9 h  cosmetic Bucket Hat (160)
- 0.9 h  cosmetic Beanie (130)
- 1.0 h  cosmetic Long Shorts (180)
- 1.0 h  cosmetic Rash Guard (150)
- 1.1 h  cosmetic Long Rash Guard (210)
- 1.1 h  cosmetic Wet Skate Shoes (220)
- 1.3 h  ride Beginner Wakeboard (2700)
- 1.5 h  map Neon Harbor
- 1.5 h  boat Sundowner 19 (3000)
- 1.5 h  cosmetic Sailor Tee (190)
- 1.7 h  cosmetic Swim Leggings (240)
- 1.7 h  cosmetic Dive Mask (200)
- 1.8 h  cosmetic Floral Shorts (260)
- 1.8 h  cosmetic Spray Goggles (260)
- 1.8 h  cosmetic Wake Helmet (280)
- 1.9 h  cosmetic Aviators (240)
- 1.9 h  cosmetic Lifeguard Red (300)
- 2.0 h  cosmetic Impact Vest (300)
- 2.2 h  cosmetic Checkerboard Shorts (320)
- 2.2 h  cosmetic Pool Lane Blue (300)
- 2.3 h  cosmetic Wake Boots (260)
- 2.4 h  cosmetic Bow Tie (350)
- 2.5 h  ride Wakeskate (3600)
- 2.6 h  cosmetic Ski School Vest (360)
- 2.7 h  ride Borrowed Saucer
- 2.7 h  cosmetic Holiday Shirt (380)
- 2.8 h  map Glacier Fjord
- 2.8 h  driver Captain Nigel
- 3.0 h  ride Barefoot (4500)
- 3.0 h  cosmetic Pool Party (350)
- 3.0 h  cosmetic Slim Vest (340)
- 3.1 h  cosmetic Short John (380)
- 3.1 h  cosmetic Spring Suit (420)
- 3.2 h  cosmetic Shop Copy (400)
- 3.2 h  cosmetic Heart Shades (420)
- 3.6 h  ride Pro Carbon Wakeboard (5400)
- 3.7 h  cosmetic Bubblegum (450)
- 3.8 h  cosmetic Sour Lime (450)
- 4.0 h  boat Vantano Turbo 86 (6500)
- 4.0 h  cosmetic Flame Shorts (480)
- 4.2 h  cosmetic Neon Vest (420)
- 4.2 h  cosmetic Mint Rinse (500)
- 4.3 h  cosmetic Long John (520)
- 4.4 h  cosmetic Party Cone (450)
- 4.5 h  cosmetic Two Tone (600)
- 4.6 h  boat Sir Quacksalot
- 4.6 h  cosmetic Peach Fizz (500)
- 4.6 h  cosmetic Flying Cap (640)
- 4.6 h  cosmetic Barber Shop (700)
- 4.7 h  cosmetic Full Wetsuit (760)
- 4.7 h  cosmetic Butler Gloves (700)
- 4.9 h  cosmetic Candy Helmet (520)
- 5.0 h  ride Runaway Trolley
- 5.1 h  cosmetic Loud Shirt (800)
- 5.2 h  cosmetic Grape Soda (900)
- 5.2 h  cosmetic Gold Chain (800)
- 5.3 h  map Sunken City
- 5.3 h  cosmetic Retro Ski Suit (900)
- 5.5 h  ride Hydrofoil (6800)
- 5.5 h  rider A Tall Cold Stranger
- 5.5 h  cosmetic Reef Camo Suit (1100)
- 5.6 h  cosmetic Static (1200)
- 5.7 h  cosmetic Captain Hat (900)
- 5.8 h  cosmetic Dry Suit (1200)
- 5.9 h  cosmetic Night Bus (1000)
- 6.2 h  cosmetic Horned Helmet (1800)
- 6.5 h  cosmetic Campfire (1600)
- 6.7 h  map Storm Front
- 6.7 h  cosmetic Deep End (2300)
- 7.2 h  cosmetic Pro Carbon Suit (2400)
- 7.2 h  cosmetic Bad Weather (1700)
- 8.1 h  rider The Last Dancer
- 8.1 h  ride Carbon Race Foil (8800)
- 8.3 h  cosmetic Show-Off Gold (3000)
- 8.4 h  rider Somebody From 1926
- 8.8 h  ride Jet Foil (11000)
- 9.1 h  cosmetic Liquid Assets (3500)
- 9.4 h  cosmetic Hot Sauce (3000)
- 9.6 h  cosmetic Signature Series (3600)
- 10.2 h  boat Ridgeline W24 (11000)
- 10.3 h  ride Royal Bathtub
- 11.1 h  ride Living-Room Couch (12500)
- 11.5 h  cosmetic Banana (4200)
- 11.8 h  cosmetic Party Lights (3800)
- 12.0 h  cosmetic Full Rainbow (4000)
- 12.4 h  cosmetic Lake Crown (5200)
- 12.9 h  cosmetic Masked Wrestler (4800)
- 13.4 h  cosmetic Disco Fever (6800)
- 13.9 h  cosmetic Tuxedo (5200)
- 14.4 h  cosmetic Shark Suit (6000)
- 15.4 h  ride Hoverboard (14500)
- 16.0 h  cosmetic Lobster (7200)
- 17.3 h  boat Marlowe Offshore 38 (16500)
- 20.6 h  ride Mechanical Shark (17000)
- 22.1 h  ride Grand Piano (20000)
- 22.8 h  cosmetic Penguin (7800)
- 23.6 h  cosmetic Moon Suit (9500)
- 24.4 h  cosmetic Knight Armour (11000)
- 26.1 h  boat Miss Thunderclap (23000)
- 31.9 h  cosmetic Inflatable Dinosaur (12000)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
