# Tow Masters

Single-player 3D browser game. The spec is `TOW_MASTERS_PROMPT.md`; read it at the start of every phase.

## Commands
- `npm run dev` local server, `npm run build` type-check and build to `dist/`
- `npm test` unit tests, `npm run bots` autopilot runs, `npm run economy` price simulation
- `npm run verify:release` every automated check

## Layout
- `src/sim/` pure game logic, 120 Hz, seeded, no three.js and no DOM
- `src/data/` every tuning value and price, typed
- `src/render/` three.js WebGPU/TSL, `src/ui/` menus and HUD, `src/audio/` sound
- `tools/` asset scripts, bots, checks

## Conventions
- Imports carry the `.ts` ending, so Node runs the files directly. Only erasable TypeScript (no enums, no parameter properties).
- Sim axes: `x` right, `y` up, `d` distance forward. Render uses `z = -d`.
- No allocation inside the frame loop.
- Read `DECISIONS.md`, `PROGRESS.md` and `PARKED.md` before starting work.
