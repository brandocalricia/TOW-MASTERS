# Economy

Written by `npm run economy` (tools/bots/economy.ts). It plays 9 whole careers for each kind of player, with run results from 1260 real autopilot runs, then checks the targets.

| Player | Hours to own everything | Runs | First purchase after run | New thing every, first 2 h | Later | Counting every shop item, first 2 h | Later | Goals |
|---|---|---|---|---|---|---|---|---|
| weak | 43 | 802 | 2 | 19.5 min | 61.9 min | 9.5 min | 26.2 min | 54 of 56 |
| average | 28 | 462 | 1 | 10.2 min | 42.6 min | 5.7 min | 18.1 min | 56 of 56 |
| strong | 23 | 309 | 2 | 7.2 min | 40.4 min | 4.2 min | 16.1 min | 56 of 56 |

## Targets

- Met: About 30 hours for an average player (28.3 h)
- Met: First purchase within 2 runs (run 1)
- Met: A new thing every 10 to 15 min in the first 2 hours (every 10.2 min)
- Met: A new thing every 30 to 45 min later (every 42.6 min)
- Met: No map pays more than 15% above or below the others (pine 133, coral 124, redrock 124, neon 124, glacier 134, sunken 126, storm 127 per minute)
- Met: Repeating the best map is worse than switching (94 against 143 per minute)

## What counts as a new thing

The same rule early and late: a map, a ride, a boat, a driver, a full costume, or an outfit won as a prize or found. Bought single clothes, ropes, spray colours, board graphics and boat upgrades are extras and do not count. Every wait is included: the numbers are the time divided by the number of new things.

The sum: 49 new things in 28.3 hours, 12 of them in the first 2 hours. That leaves 37 for 1578 minutes, about one every 43.

What this rule hides:

- Six prizes are one piece of clothing (shorts, hats, shades, a wetsuit). Without them the average player waits 10.5 min early and 48.0 min later, which misses the target of 30 to 45.
- Counting every shop item, it is 5.7 min early and 18.1 min later, which is **not** 10 to 15 and 30 to 45. It cannot be: 109 items in 30 hours is one every 17 min, and 45 min each would take 82 hours.
- These are averages. The longest single wait in a typical average career is 192 min.
- The targets are checked for the average player only; the weak and strong rows above fall outside some of them.

## How a run pays

Score pay is `165 x (score / map average) ^ 0.69`: a ten times better score pays about 4.9 times as much, so no single trick can be farmed. Average score pay by gear tier on Pine Hollow: 284, 325, 486, 880, 733 Tow Bucks.

Where an average player's money comes from: score 53%, goal 18%, change of scenery 9%, coins 7%, mixed it up 6%, sightseeing 3%, hidden places 2%, different ride 1%, new best score 0%, new map 0%, first-time tricks 0%, first-time trick 0%, same run again -0%.

Riding the same map with the same ride pays 100, 100, 90, 80, then 70%. Changing maps adds 25%.

## One average career

- 0.2 h  map Coral Cay
- 0.2 h  driver Randy
- 0.2 h  ride Slalom Ski (350)
- 0.2 h  ride Trick Skis (1500)
- 0.4 h  map Redrock Run
- 0.5 h  ride Kneeboard (2400)
- 0.5 h  cosmetic Lifeguard Red (620)
- 0.6 h  map Neon Harbor
- 0.6 h  driver Captain Nigel
- 0.6 h  boat Sundowner 19 (3000)
- 0.9 h  ride Beginner Wakeboard (3100)
- 1.0 h  ride Wakeskate (3900)
- 1.2 h  outfit Checkerboard Shorts
- 1.2 h  cosmetic Sun Visor (600)
- 1.2 h  cosmetic Racing Goggles (620)
- 1.3 h  map Glacier Fjord
- 1.4 h  cosmetic Neck Bandana (620)
- 1.4 h  cosmetic Pool Lane Blue (620)
- 1.4 h  cosmetic Neoprene Boots (650)
- 1.6 h  cosmetic Shell Necklace (650)
- 1.7 h  cosmetic Backwards Cap (630)
- 1.9 h  cosmetic Pool Party (660)
- 2.0 h  cosmetic Beanie (660)
- 2.1 h  ride Borrowed Saucer
- 2.1 h  cosmetic Shop Copy (690)
- 2.2 h  ride Barefoot (4500)
- 2.2 h  cosmetic Rope Gloves (630)
- 2.3 h  cosmetic Bucket Hat (690)
- 2.3 h  cosmetic Fingerless Gloves (670)
- 2.5 h  cosmetic Bubblegum (720)
- 2.5 h  cosmetic Sour Lime (720)
- 2.6 h  cosmetic Sailor Tee (720)
- 2.7 h  cosmetic Dive Mask (730)
- 2.8 h  cosmetic Long Rash Guard (740)
- 2.9 h  map Sunken City
- 3.0 h  outfit Captain Hat
- 3.1 h  ride Pro Carbon Wakeboard (5400)
- 3.1 h  cosmetic Mint Rinse (760)
- 3.2 h  ride Hydrofoil (6800)
- 3.3 h  cosmetic Wet Skate Shoes (750)
- 3.4 h  cosmetic Floral Shorts (790)
- 3.5 h  map Storm Front
- 3.5 h  boat Vantano Turbo 86 (7000)
- 3.8 h  ride Carbon Race Foil (8800)
- 3.8 h  cosmetic Aviators (770)
- 3.8 h  cosmetic Wake Boots (790)
- 3.9 h  cosmetic Wake Helmet (810)
- 4.0 h  cosmetic Peach Fizz (760)
- 4.3 h  boat Ridgeline W24 (11000)
- 4.3 h  cosmetic Impact Vest (830)
- 4.4 h  outfit Disco Fever
- 4.4 h  cosmetic Two Tone (830)
- 4.7 h  boat Sir Quacksalot
- 4.7 h  cosmetic Bow Tie (880)
- 4.7 h  cosmetic Spray Goggles (790)
- 4.8 h  cosmetic Barber Shop (900)
- 5.0 h  cosmetic Holiday Shirt (910)
- 5.2 h  ride Jet Foil (12500)
- 5.3 h  outfit Heart Shades
- 5.3 h  cosmetic Short John (910)
- 5.4 h  cosmetic Slim Vest (870)
- 5.5 h  cosmetic Ski School Vest (900)
- 5.5 h  cosmetic Loud Shirt (980)
- 5.7 h  cosmetic Flame Shorts (1020)
- 5.7 h  outfit Yeti Suit
- 5.7 h  outfit Horned Helmet
- 5.7 h  cosmetic Party Cone (990)
- 5.8 h  cosmetic Long John (1060)
- 5.9 h  cosmetic Neon Vest (960)
- 6.0 h  cosmetic Grape Soda (1050)
- 6.5 h  cosmetic Candy Helmet (1060)
- 6.6 h  cosmetic Night Bus (1120)
- 6.7 h  cosmetic Flying Cap (1180)
- 6.7 h  cosmetic Butler Gloves (1250)
- 6.8 h  cosmetic Static (1260)
- 6.8 h  cosmetic Retro Ski Suit (1460)
- 7.0 h  cosmetic Full Wetsuit (1310)
- 7.1 h  outfit Pro Carbon Suit
- 7.1 h  cosmetic Gold Chain (1350)
- 7.2 h  cosmetic Campfire (1550)
- 7.2 h  cosmetic Reef Camo Suit (1660)
- 7.5 h  cosmetic Deep End (2060)
- 7.6 h  cosmetic Show-Off Gold (2560)
- 7.7 h  cosmetic Bad Weather (1620)
- 7.9 h  cosmetic Liquid Assets (2800)
- 8.2 h  cosmetic Dry Suit (1770)
- 8.2 h  cosmetic Hot Sauce (2560)
- 8.8 h  outfit Old Diving Suit
- 8.8 h  outfit Knight Armour
- 8.8 h  outfit Lake Crown
- 9.4 h  ride Living-Room Couch (14500)
- 9.7 h  cosmetic Full Rainbow (3200)
- 10.0 h  cosmetic Signature Series (2880)
- 10.2 h  cosmetic Party Lights (3040)
- 10.6 h  cosmetic Masked Wrestler (3800)
- 11.0 h  cosmetic Shark Suit (4800)
- 11.3 h  cosmetic Banana (3400)
- 11.8 h  cosmetic Tuxedo (4200)
- 11.9 h  cosmetic Lobster (5800)
- 12.7 h  cosmetic Moon Suit (7600)
- 13.1 h  cosmetic Penguin (6200)
- 14.4 h  ride Hoverboard (17000)
- 15.2 h  ride Royal Bathtub
- 15.9 h  boat Marlowe Offshore 38 (17500)
- 18.9 h  ride Mechanical Shark (20500)
- 19.8 h  cosmetic Inflatable Dinosaur (9600)
- 20.7 h  outfit Skeleton Suit
- 21.8 h  boat Miss Thunderclap (24000)
- 24.0 h  ride Grand Piano (24500)

## What this cannot know

The autopilot does not aim at goals, so the script gives each run a chance to finish one open goal (28.000000000000004% divided by difficulty for an average player). It assumes 45 seconds in menus between runs. Whether the 30 hours feel fun can only be judged by playing.
