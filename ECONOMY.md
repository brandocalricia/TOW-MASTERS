# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|
| weak | 46 | 863 | 1 | 4 min (9 of 10 under 15) | 18 min (9 of 10 under 67) | 55 of 56 |
| average | 31 | 508 | 1 | 4 min (9 of 10 under 10) | 14 min (9 of 10 under 56) | 56 of 56 |
| strong | 27 | 359 | 1 | 3 min (9 of 10 under 10) | 12 min (9 of 10 under 49) | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (31.0 h)
- Met: First purchase within 2 runs (run 1)
- Met: Something new at least every 15 min in the first 2 hours (every 4.7 min on average)
- Met: Something new at least every 45 min later (every 22.9 min on average, a new ride, boat, map or character every 55 min)
- Met: No map pays more than 15% above or below the others (pine 139, coral 136, redrock 134, neon 138, glacier 136, sunken 137, storm 135 per minute)
- Met: Repeating the best map is worse than switching (97 against 153 per minute)

## How a run pays

Score pay is `200 x (score / map average) ^ 0.6`: a ten times better score pays about 4.0 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 243, 288, 358, 741, 668 Tow Bucks.

Where an average player's money comes from: score 59%, change of scenery 10%, goal 9%, mixed it up 8%, coins 7%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.1 h  ride Slalom Ski (350)
- 0.1 h  cosmetic Pool Lane Blue (300)
- 0.2 h  map Coral Cay
- 0.2 h  ride Trick Skis (1100)
- 0.3 h  map Redrock Run
- 0.3 h  driver Roxy
- 0.3 h  ride Kneeboard (1900)
- 0.4 h  ride Beginner Wakeboard (2700)
- 0.5 h  cosmetic Rental Wetsuit (300)
- 0.5 h  cosmetic Lifeguard Red (300)
- 0.6 h  cosmetic Short Suit (350)
- 0.7 h  cosmetic Shop Copy (400)
- 1.0 h  cosmetic Pool Party (350)
- 1.0 h  cosmetic Sour Lime (450)
- 1.1 h  cosmetic Bubblegum (450)
- 1.2 h  cosmetic Peach Fizz (500)
- 1.3 h  cosmetic Board Shorts (400)
- 1.3 h  cosmetic Tie-Dye Tee (450)
- 1.4 h  cosmetic Two Tone (600)
- 1.5 h  cosmetic Mint Rinse (500)
- 1.6 h  map Neon Harbor
- 1.6 h  cosmetic Rash Guard (550)
- 1.8 h  boat Sundowner 19 (3000)
- 1.9 h  ride Borrowed Saucer
- 1.9 h  cosmetic Water Gloves (700)
- 2.0 h  cosmetic Barber Shop (700)
- 2.0 h  cosmetic Neoprene Boots (800)
- 2.0 h  cosmetic Grape Soda (900)
- 2.1 h  cosmetic Life Vest (600)
- 2.2 h  cosmetic Loud Shirt (800)
- 2.2 h  cosmetic Trucker Cap (900)
- 2.3 h  cosmetic Night Bus (1000)
- 2.4 h  driver Captain Nigel
- 2.5 h  cosmetic Static (1200)
- 2.9 h  ride Wakeskate (3600)
- 3.1 h  cosmetic Shades (1100)
- 3.2 h  cosmetic Skate Helmet (1350)
- 3.4 h  cosmetic Swim Goggles (1250)
- 3.6 h  cosmetic Campfire (1600)
- 3.8 h  cosmetic Pro Wetsuit (1650)
- 3.8 h  cosmetic Bucket Hat (1000)
- 4.1 h  map Glacier Fjord
- 4.2 h  ride Barefoot (4500)
- 4.3 h  cosmetic Race Helmet (1500)
- 4.7 h  ride Pro Carbon Wakeboard (5400)
- 4.9 h  cosmetic Floral Shorts (1950)
- 5.0 h  ride Runaway Trolley
- 5.0 h  cosmetic Pro Vest (1800)
- 5.2 h  cosmetic Swim Top (2100)
- 5.2 h  cosmetic Beanie (2300)
- 5.3 h  cosmetic Bad Weather (1700)
- 5.9 h  boat Vantano Turbo 86 (6500)
- 6.3 h  map Sunken City
- 6.3 h  rider A Tall Cold Stranger
- 6.3 h  cosmetic Mirror Goggles (2450)
- 6.8 h  ride Hydrofoil (6800)
- 6.9 h  cosmetic Team Jersey (2850)
- 7.4 h  cosmetic Deep End (2300)
- 7.7 h  map Storm Front
- 7.8 h  cosmetic Carbon Helmet (2650)
- 8.0 h  rider The Last Dancer
- 8.1 h  cosmetic Hot Sauce (3000)
- 8.8 h  ride Carbon Race Foil (8800)
- 9.0 h  cosmetic Reef Boots (3050)
- 9.2 h  cosmetic Show-Off Gold (3000)
- 9.4 h  cosmetic Signature Series (3600)
- 9.7 h  rider Somebody From 1926
- 9.7 h  cosmetic Shark Suit (3600)
- 10.0 h  cosmetic Party Lights (3800)
- 10.1 h  cosmetic Liquid Assets (3500)
- 10.5 h  cosmetic Tuxedo (4020)
- 11.2 h  ride Jet Foil (11000)
- 11.8 h  boat Ridgeline W24 (11000)
- 12.1 h  boat Sir Quacksalot
- 12.1 h  cosmetic Dry Suit (3250)
- 14.5 h  cosmetic Astronaut (4440)
- 14.8 h  cosmetic Full Rainbow (4000)
- 15.7 h  ride Living-Room Couch (12500)
- 16.9 h  ride Hoverboard (14500)
- 17.4 h  cosmetic Knight Armour (5280)
- 17.7 h  cosmetic Inflatable Dinosaur (4860)
- 18.2 h  cosmetic Sheriff (6540)
- 18.8 h  cosmetic Disco Suit (6960)
- 19.1 h  cosmetic Bee (5700)
- 19.5 h  cosmetic Hot Dog (6120)
- 20.2 h  cosmetic Banana (7380)
- 21.5 h  boat Marlowe Offshore 38 (16500)
- 24.7 h  ride Mechanical Shark (17000)
- 26.2 h  ride Grand Piano (20000)
- 28.0 h  boat Miss Thunderclap (23000)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
