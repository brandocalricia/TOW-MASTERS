# Tow Masters

3D browser game: riding alone, and online with up to 4 riders. Riding alone must always work without the server. The spec is `TOW_MASTERS_PROMPT.md`; read it at the start of every phase.

## Commands
- `npm run dev` local server, `npm run build` type-check and build to `dist/`
- `npm test` unit tests, `npm run bots` autopilot runs, `npm run economy` price simulation
- `npm run verify:release` every automated check, the online server included (roughly an hour, the ten-minute rides not counted). `node tools/verify-release.ts pages,looks` runs only some groups: code, numbers, pages, online, looks, live, speed. A new script in `tests/browser/` must be added to it. Measurements without pass or fail, by hand: `tools/checks/effects.ts`, `tools/hazard-contrast.ts`, `tools/perf.ts`
- Server: `npx wrangler dev --port 8790 --local --var LOCAL:1 --persist-to .scratch/wr` (needs `dist/`, so build once first); `npm run dev` passes `/api` on to it
- Server tests, with it running: `node tests/online/server.ts http://localhost:8790`; pages: `node tests/browser/online.ts 5173`
- `npx tsc -p server` type-checks the server; `npm run build` does not

## Layout
- `src/sim/` pure game logic, 120 Hz, seeded, no three.js and no DOM
- `src/data/` every tuning value and price, typed
- `src/render/` three.js WebGPU/TSL, `src/ui/` menus and HUD, `src/audio/` sound
- `src/net/` online rules, messages, prediction: shared by page, server and tests, no DOM
- `server/` Cloudflare Worker and its Durable Objects; `src/game/netplay.ts` is the game's side. See `docs/MULTIPLAYER.md`
- Controllers: `src/game/padride.ts` (sticks to ride keys, pure), `src/game/padkeys.ts` (names), `src/ui/pad.ts` (reading, menus, typing)
- `tools/` asset scripts, bots, checks

## Conventions
- Imports carry the `.ts` ending, so Node runs the files directly. Only erasable TypeScript (no enums, no parameter properties).
- Sim axes: `x` right, `y` up, `d` distance forward. Render uses `z = -d`.
- No allocation inside the frame loop.
- Read `DECISIONS.md`, `PROGRESS.md` and `PARKED.md` before starting work.
