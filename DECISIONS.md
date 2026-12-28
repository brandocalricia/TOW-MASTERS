# Decisions

Newest at the bottom. Each line says what was chosen and why.

1. **Public link:** GitHub Pages first, because it needs nothing from the owner; Cloudflare is the main host once the owner connects it. The build uses relative paths, so the same files work on both and on itch.io.
2. **Versions:** three 0.188.0, Vite 8.4.6, TypeScript 7.1.2, all pinned exactly. Dependencies are installed with `--ignore-scripts`.
3. **Sculta 0.5.1 is accepted as a build tool.** Checked before installing: the npm JavaScript files are byte-identical to the `v0.5.1` tag of github.com/wrong-nebula/sculta, there are no install scripts, and the WebAssembly module declares no imports, so it can only calculate (no files, no network). The wasm file itself differs from the one stored at that tag. Licence GPL-3.0: it stays a build tool and none of its code ships in the game.
4. **World layout:** every map is an endless corridor along one axis. The boat's line is `x = centre(d)`, where `d` is distance forward. This makes the path cheap, exact and the same for physics, wake, terrain and hazards.
5. **Simulation is plain TypeScript with no three.js import,** so bots and tests run it in Node at thousands of times real speed.
6. **Budgets at the start (28 Dec 2026):** Tripo 1,640 credits (past models cost 35, or 115 with textures and PBR), ElevenLabs 249,126 characters. The owner approved restarting by myself after each Claude usage reset ("keep going after resets"): one wake-up at the reset time, no polling.
7. **Tone mapping: AgX with a contrast and saturation lift** (`src/render/post.ts`). Compared with ACES on Pine Hollow at 12:00 and 18:00: ACES has more punch out of the box but turns the sunset yellow-green and the noon sky navy, and burns the sun's reflection to a flat patch. AgX keeps the hues; a lift of about 1.2 in contrast and saturation before it gives the punch back.
8. **Sky, clouds and reflections are one live picture.** Clouds are marched into a sky picture one strip per frame and store light amounts, not colours. The reflection map is redrawn from it every frame, so there is no PMREM work and water, chrome and haze always match the sky.
9. **Own motion vectors** (`MotionNode` in `src/render/post.ts`): three's built-in ones ignore `positionNode`, which would smear water and waving trees.
7. **Sculta was approved but not used for boats and rides.** The helper built everything in Blender with one shared kit, so bevels, UVs and baked shading match across all 25 models. The spec allows Blender wherever Sculta falls short or does not fit.
8. **Player gear reaches the 3D models through one shared `loadout`** (from the menu branch), not through URL parameters. The parameters stay for tests.
9. **Dynamic camera (owner's request, 28 Dec):** chase, lag, low pass, banking, field-of-view kick and speed ramp make a constant boat speed feel fast. Live slow motion (down to 58 %) happens only at the top of big flips, spins and signature tricks, and snaps back well before landing. Small jumps always run at full speed, so their timing never changes. Both the camera drama and the slow motion can be switched off, and reduced motion switches both off.
