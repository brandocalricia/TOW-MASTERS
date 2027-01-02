# Tow Masters

A free wakeboarding game that runs in your browser. Hang on behind a boat, jump the wake, spin, grab, grind, and try not to eat the water. Ride alone, or online with up to three others.

![Pine Hollow, Neon Harbor, Coral Cay and Glacier Fjord while riding](docs/shots/maps.jpg)

**Play:** https://tow-masters.brandocalricia.workers.dev
Backup: https://brandocalricia.github.io/TOW-MASTERS/

Best in Chrome on a computer, with a keyboard or a controller (Xbox or PlayStation, laid out like Skate 3; the layout is under Settings, Controls). Nothing to install and no ads. Riding alone needs no account. Your progress is saved in your browser, and Settings can turn it into a code to keep or move to another computer.

## What is in it
- 7 maps, from a mountain lake to a neon city at night, each with its own weather, dangers and one big set piece
- 18 things to ride and 7 boats, with upgrades you can see and feel
- Spins, flips, grabs, surface tricks, rails and signature tricks, all explained in the Trick Book
- Your own rider: body, face, hair, paint and clothes. Clothes only change how you look
- 299 real songs by real artists, from surf to hip-hop, in a player with playlists and a queue
- Sea monsters and other surprises, at random moments

## Riding online
Up to four riders share the same water, each behind their own boat. You pass through each other, so nobody can block you. The others look like ghosts, and a setting changes that.

- **Trick battle:** most points when the time is up wins
- **Last one riding:** one fall and you are out
- **Free ride together:** no points and no clock

Make a party and send the link, or let the game find riders of about your level. Bots, clearly marked, can fill free places. There are friends, messages, a party chat, boards with the best scores, and watching. You can block or report any player.

Riding online is for players of 18 and older. It needs a name, but no email and no password. A recovery code is the only way back to your account on another computer, so keep it.

The server runs on free hosting with a daily limit. When the limit is reached, riding online opens again at midnight UTC. Riding alone always works.

## Run it on your own computer
You need [Node.js](https://nodejs.org) 26 or newer.

```bash
npm install
npm run dev
```

On a Mac you can also double-click `Play Tow Masters.command`, on Windows `Play Tow Masters.cmd` (it also picks the fast graphics chip on laptops with two). On Windows that is also enough for riding online, and `powershell -ExecutionPolicy Bypass -File tools\shortcut.ps1` puts the game on the Desktop and in the Start menu. Quit Game in the menu closes it. On a Mac it is enough for riding alone.

For riding online, start the server too. Build once first, because the server needs the `dist/` folder:

```bash
npm run build
npx wrangler dev --port 8790 --local --var LOCAL:1 --persist-to .scratch/wr
```

Then run `npm run dev` in a second terminal and open http://localhost:5173. Everything stays on your computer. For a second rider use a private window or another browser, because only one tab per browser can play.

| Command | What it does |
|---|---|
| `npm run build` | type check, then build into `dist/` |
| `npm test` | unit tests, the rules of online matches included |
| `npm run bots` | robot players ride every map; fails when runs get too short, too long or unfair |
| `npm run economy` | simulates how fast a player earns and buys |
| `npm run verify:release` | the release check: build, unit tests, robot players, prices, the game in Chrome, pictures, the online server, speed. Takes roughly an hour |
| `node tests/online/server.ts http://localhost:8790` | bots play against the running server |
| `node tests/browser/online.ts 5173` | the online pages in Chrome, with the server and `npm run dev` running |

## How it is made
TypeScript and three.js, drawn with WebGPU (older browsers fall back to WebGL). The game logic in `src/sim/` runs 120 times a second and gives the same result for the same seed. Online, the server (`server/`, on Cloudflare Workers) runs the same logic from the keys each player pressed, so it alone decides the score. `docs/MULTIPLAYER.md` says more. `PLAYTEST.md` is a 15-minute test plan with 10 more minutes for riding online, `DECISIONS.md` says why things are the way they are, and `CREDITS.md` lists every song, sound, picture and model with its licence.
