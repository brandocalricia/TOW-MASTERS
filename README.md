# Tow Masters

A free wakeboarding game that runs in your browser. Hang on behind a boat, jump the wake, spin, grab, grind, and try not to eat the water.

![Pine Hollow, Neon Harbor, Coral Cay and Glacier Fjord while riding](docs/shots/maps.jpg)

**Play:** https://tow-masters.brandocalricia.workers.dev
Backup: https://brandocalricia.github.io/TOW-MASTERS/

Best in Chrome on a computer with a keyboard. Nothing to install, no account, no ads. Your progress is saved in your browser, and Settings can turn it into a code to keep or move to another computer.

## What is in it
- 7 maps, from a mountain lake to a neon city at night, each with its own weather, dangers and one big set piece
- 18 things to ride and 7 boats, with upgrades you can see and feel
- Spins, flips, grabs, surface tricks, rails and signature tricks, all explained in the Trick Book
- Your own rider: body, face, hair, paint and clothes. Clothes only change how you look
- 299 real songs by real artists, from surf to hip-hop, in a player with playlists and a queue
- Sea monsters and other surprises, at random moments

## Run it on your own computer
You need [Node.js](https://nodejs.org) 26 or newer.

```bash
npm install
npm run dev
```

On a Mac you can also double-click `Play Tow Masters.command`.

| Command | What it does |
|---|---|
| `npm run build` | type check, then build into `dist/` |
| `npm test` | unit tests |
| `npm run bots` | robot players ride every map |
| `npm run economy` | simulates how fast a player earns and buys |
| `npm run verify:release` | every automated check |

## How it is made
TypeScript and three.js, drawn with WebGPU (older browsers fall back to WebGL). The game logic in `src/sim/` runs 120 times a second and gives the same result for the same seed. `PLAYTEST.md` is a 15-minute test plan, `DECISIONS.md` says why things are the way they are, and `CREDITS.md` lists every song, sound, picture and model with its licence.
