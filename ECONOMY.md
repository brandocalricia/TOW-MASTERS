# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|
| weak | 46 | 905 | 1 | 3 min (9 of 10 under 9) | 11 min (9 of 10 under 67) | 54 of 56 |
| average | 33 | 630 | 1 | 2 min (9 of 10 under 8) | 8 min (9 of 10 under 55) | 54 of 56 |
| strong | 27 | 398 | 2 | 1 min (9 of 10 under 9) | 8 min (9 of 10 under 47) | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (32.8 h)
- Met: First purchase within 2 runs (run 1)
- Met: Something new at least every 15 min in the first 2 hours (every 3.1 min on average)
- Met: Something new at least every 45 min later (every 21.6 min on average, a new ride, boat, map or character every 58 min)
- Met: No map pays more than 15% above or below the others (pine 140, coral 132, redrock 129, neon 137, glacier 143, sunken 132, storm 145 per minute)
- Met: Repeating the best map is worse than switching (101 against 154 per minute)

## How a run pays

Score pay is `200 x (score / map average) ^ 0.6`: a ten times better score pays about 4.0 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 337, 343, 429, 691, 667 Tow Bucks.

Where an average player's money comes from: score 61%, mixed it up 9%, change of scenery 8%, goal 8%, coins 7%, sightseeing 3%, hidden places 2%, different ride 2%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.1 h  ride Trick Skis (1100)
- 0.2 h  map Coral Cay
- 0.2 h  cosmetic Swim Top (60)
- 0.2 h  cosmetic Sun Visor (80)
- 0.3 h  driver Roxy
- 0.4 h  ride Kneeboard (1900)
- 0.4 h  cosmetic Sock Look (90)
- 0.4 h  map Redrock Run
- 0.4 h  cosmetic Sweatband (70)
- 0.4 h  cosmetic Tank Top (60)
- 0.5 h  cosmetic Racing Goggles (90)
- 0.6 h  cosmetic Snapback (90)
- 0.7 h  cosmetic Neck Bandana (90)
- 0.7 h  cosmetic Backwards Cap (110)
- 0.7 h  cosmetic Shades (100)
- 0.8 h  cosmetic Short Shorts (120)
- 0.9 h  cosmetic Neoprene Boots (120)
- 0.9 h  cosmetic Rope Gloves (110)
- 0.9 h  cosmetic Beanie (130)
- 0.9 h  cosmetic Rash Guard (150)
- 0.9 h  cosmetic Fingerless Gloves (150)
- 0.9 h  cosmetic Shell Necklace (120)
- 1.1 h  ride Beginner Wakeboard (2700)
- 1.1 h  cosmetic Long Shorts (180)
- 1.2 h  cosmetic Sport Crop (140)
- 1.4 h  boat Sundowner 19 (3000)
- 1.4 h  cosmetic Dive Mask (200)
- 1.4 h  cosmetic Sailor Tee (190)
- 1.5 h  ride Borrowed Saucer
- 1.5 h  cosmetic Wet Skate Shoes (220)
- 1.6 h  cosmetic Swim Leggings (240)
- 1.6 h  cosmetic Aviators (240)
- 1.6 h  cosmetic Bucket Hat (160)
- 1.8 h  cosmetic Long Rash Guard (210)
- 1.8 h  cosmetic Wake Boots (260)
- 1.9 h  map Neon Harbor
- 2.0 h  map Glacier Fjord
- 2.0 h  ride Wakeskate (3600)
- 2.1 h  ride Barefoot (4500)
- 2.2 h  driver Captain Nigel
- 2.2 h  cosmetic Spray Goggles (260)
- 2.2 h  cosmetic Lifeguard Red (300)
- 2.4 h  cosmetic Floral Shorts (260)
- 2.4 h  cosmetic Wake Helmet (280)
- 2.4 h  cosmetic Pool Lane Blue (300)
- 2.4 h  cosmetic Checkerboard Shorts (320)
- 2.6 h  cosmetic Impact Vest (300)
- 3.1 h  ride Pro Carbon Wakeboard (5400)
- 3.1 h  cosmetic Pool Party (350)
- 3.2 h  cosmetic Ski School Vest (360)
- 3.2 h  cosmetic Bow Tie (350)
- 3.2 h  cosmetic Short John (380)
- 3.4 h  cosmetic Slim Vest (340)
- 3.4 h  cosmetic Spring Suit (420)
- 3.4 h  cosmetic Holiday Shirt (380)
- 3.7 h  boat Vantano Turbo 86 (6500)
- 3.7 h  cosmetic Heart Shades (420)
- 3.7 h  cosmetic Sour Lime (450)
- 3.7 h  cosmetic Neon Vest (420)
- 3.7 h  cosmetic Bubblegum (450)
- 3.9 h  cosmetic Party Cone (450)
- 3.9 h  cosmetic Shop Copy (400)
- 3.9 h  cosmetic Flame Shorts (480)
- 4.0 h  cosmetic Long John (520)
- 4.1 h  cosmetic Candy Helmet (520)
- 4.3 h  cosmetic Peach Fizz (500)
- 4.4 h  cosmetic Two Tone (600)
- 4.5 h  cosmetic Barber Shop (700)
- 4.6 h  cosmetic Flying Cap (640)
- 4.8 h  cosmetic Butler Gloves (700)
- 4.9 h  cosmetic Loud Shirt (800)
- 4.9 h  cosmetic Full Wetsuit (760)
- 5.0 h  cosmetic Mint Rinse (500)
- 5.1 h  cosmetic Retro Ski Suit (900)
- 5.2 h  cosmetic Gold Chain (800)
- 5.3 h  cosmetic Captain Hat (900)
- 5.5 h  cosmetic Reef Camo Suit (1100)
- 5.6 h  cosmetic Grape Soda (900)
- 5.7 h  cosmetic Night Bus (1000)
- 5.9 h  ride Runaway Trolley
- 5.9 h  cosmetic Dry Suit (1200)
- 6.3 h  boat Sir Quacksalot
- 6.3 h  cosmetic Static (1200)
- 6.3 h  cosmetic Horned Helmet (1800)
- 6.4 h  map Sunken City
- 6.4 h  cosmetic Campfire (1600)
- 6.6 h  rider A Tall Cold Stranger
- 6.7 h  ride Hydrofoil (6800)
- 6.8 h  cosmetic Bad Weather (1700)
- 7.6 h  cosmetic Pro Carbon Suit (2400)
- 7.8 h  map Storm Front
- 8.5 h  cosmetic Show-Off Gold (3000)
- 8.6 h  cosmetic Deep End (2300)
- 9.0 h  cosmetic Liquid Assets (3500)
- 9.0 h  rider The Last Dancer
- 9.5 h  ride Carbon Race Foil (8800)
- 9.9 h  cosmetic Party Lights (3800)
- 10.0 h  rider Somebody From 1926
- 10.6 h  ride Jet Foil (11000)
- 11.3 h  boat Ridgeline W24 (11000)
- 11.6 h  cosmetic Hot Sauce (3000)
- 11.9 h  cosmetic Full Rainbow (4000)
- 12.2 h  cosmetic Banana (4200)
- 12.6 h  cosmetic Signature Series (3600)
- 13.0 h  cosmetic Masked Wrestler (4800)
- 13.9 h  ride Living-Room Couch (12500)
- 14.4 h  cosmetic Shark Suit (6000)
- 14.7 h  cosmetic Lake Crown (5200)
- 15.2 h  cosmetic Tuxedo (5200)
- 16.4 h  ride Hoverboard (14500)
- 17.7 h  boat Marlowe Offshore 38 (16500)
- 18.2 h  ride Royal Bathtub
- 20.4 h  cosmetic Penguin (7800)
- 21.6 h  ride Mechanical Shark (17000)
- 22.3 h  cosmetic Lobster (7200)
- 22.9 h  cosmetic Disco Fever (6800)
- 24.4 h  ride Grand Piano (20000)
- 26.2 h  boat Miss Thunderclap (23000)
- 30.9 h  cosmetic Moon Suit (9500)
- 31.8 h  cosmetic Knight Armour (11000)
- 32.6 h  cosmetic Inflatable Dinosaur (12000)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
