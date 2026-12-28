# Tow Masters: master build prompt

Build **Tow Masters**, a complete, polished, single-player 3D browser game, and publish it as a free web link anyone can open. The player is towed behind a speedboat, lands tricks, chains combos, earns currency, and upgrades from wooden water skis to wakeboards, hydrofoils and finally ridiculous endgame rides.

**The feel:** a classic late-90s/2000s arcade sports game rebuilt with modern graphics. Instantly fun, readable, responsive, "one more run".

**ZERO COMPROMISES:** on my M4 Mac, the game holds a stable 60 fps at all times, with full visual quality and full gameplay quality. Never trade one for another, and never cut content to get there. If something is too slow, keep finding faster techniques that look and play the same. If you are still stuck after several genuinely different attempts, **park it** (section 1) and keep building. Never hide a compromise.

## 1. How to work with me

- I know very little about game development. Make the technical and design decisions yourself, and log the important ones in `DECISIONS.md`.
- My machine is an Apple M4 Mac with 24 GB RAM. Give me macOS instructions.
- Do not use Code Mode in this session. I want Remote Control available.
- **Run on your own from start to finish.** I should not touch the game until it is ready to playtest. Work through every phase in section 11 in order without stopping, asking questions or waiting for approval of your plan. When something is unclear, make the best choice for a fun game, log it in `DECISIONS.md`, and continue. Commit after each working step and push regularly.
- **One setup moment only.** In the first few minutes, also check that Tripo and ElevenLabs are reachable here and that the Mac is set not to sleep, then check what is missing and give me one short list of everything only I can do (GitHub, Cloudflare, any macOS permission), then wait for me to say it's done. After that, never wait for me again. If something later needs me, add it to `BRANDON_TODO.md`, work around it, and continue. Never bypass a login, permission prompt or security block.
- **Parking.** If something can't meet the bar after several different approaches, keep the main build healthy at 60 fps, keep the unfinished part behind a developer switch, and log it in `PARKED.md` with measurements, what you tried and what to try next. Retry every parked item at the end of each later phase and again in the final phase. Anything still parked at the end goes at the top of the final report in plain words.
- **Spend no extra money.** Never buy anything, top up credits, start a paid trial or enter payment details. My existing Tripo (3D models) and ElevenLabs (voices) plans may be used only within credits I already have. Check the balance and cost before each batch, save credits for what matters most (rider first, then boats, then driver voices), and switch to the free route when credits run low or the tools aren't available.
- Put every manual step I must do in one file, `BRANDON_TODO.md`. Explain each step like I'm 5, and say what it does.
- Keep `CLAUDE.md` (architecture, commands, conventions) and `PROGRESS.md` (done, next, known issues) current so a fresh session can resume.
- Never call something done until you have run it, looked at screenshots, and checked the console for errors. If something falls short, say so plainly.
- No placeholder buttons, dead menus or "coming soon" items in the finished game.

**Things I hate. Do not ship any of these:**

- **Repetitive, boring grind.** If an hour of play feels the same as the last one, fix it.
- **Finicky controls.** Inputs respond on the very next frame, do the same thing every time, and forgive small mistakes. No finger-twisting key combos; every trick must be comfortable on a normal laptop keyboard and avoid key combinations that keyboards commonly fail to register. A fall must always feel like my fault.
- **Bad UI and menus.** Any run starts within 2 key presses from the main menu. No menu is more than 2 levels deep. Everything is readable at a glance, consistent, instant and good-looking, with no clutter, walls of text, unskippable screens or nagging pop-ups.

At the end of every phase, review the build against this list and fix what fails.

## 2. Tech

- TypeScript (strict), Vite and Three.js. Use `WebGPURenderer` with TSL shaders, and a working WebGL2 fallback. Check the current official docs for versions and APIs before writing renderer code; don't rely on memory.
- Custom arcade physics at a fixed 120 Hz step with interpolated rendering. Don't add a general physics engine unless you can justify it.
- Fully static site: no backend, player accounts, analytics or paid services.
- **Hosting must be free and simple.** Keep the code on GitHub and host on Cloudflare's free static hosting, deployed automatically on every push to main. Check its current limits first; at the time of writing that is 25 MiB per file and 20,000 files, so split larger assets into chunks. Set cross-origin isolation headers so multi-threading works. Never add anything that needs a credit card. The only setup I should do is make the free account and connect it once.
- Keep the build host-neutral, so the same files also work on GitHub Pages or itch.io as a backup.
- Keep simulation separate from rendering, with seeded randomness, so multiplayer could be added someday. Build no online features now.
- Put all tuning values (gear, boats, maps, tricks, prices) in typed data files, not scattered through code.
- Save locally with a versioned format, migrations, and an export/import save code in Settings.

## 3. Core loop

Pick map, ride and boat → ride an endless run → chain tricks, dodge hazards, grab pickups → one fall ends the run → results and payout → buy something → go again.

- The boat drives itself along a safe, winding route. The player controls only the rider.
- **Difficulty:** balanced. An average player's run lasts about 2–4 minutes; a skilled player can go much longer. Tune this with the autopilot bots.
- Speed, hazard density and weather build up over time, in waves of tension with short breathers.
- **One fall ends the run, so falls must feel fair:**
  - Hazards are visible at least 2.5 seconds ahead at current speed.
  - A generator check guarantees there is always a survivable path.
  - Landings grade as Perfect, Clean, Sketchy or Fall. Sketchy drops the combo and causes a wobble the player can save by steering against it. Only a clearly bad landing or a solid hit is a Fall.
  - The first 10 seconds have no hazards.
- Wipeouts are funny and over the top: floppy ragdoll, skipping across the water like a stone, gear flying off, huge splash, brief slow motion. Vary them so they stay funny. Never gory. Enter or R skips and restarts in under 2 seconds.

**Modes**

- **Endless Run:** the main game, exactly as above.
- **Free Ride:** no run-ending falls (you pop back up in seconds), no payout, no pressure. Pick any unlocked map, time and weather, turn hazards on or off, and change time live from the pause menu.

**Best trick replay**

- After a run, show the best trick from cinematic angles with slow motion, for about 5–8 seconds.
- Any key skips it instantly, and a setting turns it off completely. Restarting with R skips straight past it. Results stay one key away.
- Record rider, boat and camera data and play it back in the real engine, not as video.

## 4. Movement and controls

Rope: a taut-distance constraint with slight elasticity. Cutting outward builds rope tension and speed; cutting back across the wake turns it into launch height. The wake is a real ramp shape in the physics. As in real life, the water inside it is smoother than the open water outside (see "Smooth wake" in section 9), and I can feel it: riding inside is calm and stable, crossing the wake is a clean ramp, and outside is choppier and bumpier. This must be the most satisfying thing in the game.

| Input | On water | In air |
|---|---|---|
| A / D | Cut left / right | Spin left / right |
| W / S | Lean forward / brake | Front flip / back flip |
| Space | Hold to load, release to pop | n/a |
| Arrow keys | Surface tricks (butters, presses) | Four different grabs, hold for more points |
| E | Switch stance | Handle pass during a spin |
| Shift | n/a | Signature trick when Flow is full |
| R / Esc / M / C | Restart / pause / music / camera | same |

On rails, A/D balances. Keys are remappable. Add input buffering, a short grace window for late pops, and gentle landing assistance when the player is close to aligned.

Camera: a low chase camera with a wide sense of speed. It pulls back for big air, always shows the landing area, and never clips into terrain or water.

## 5. Tricks and scoring

- Include spins (180 to 1440), front and back flips, corks, grabs, rail slides, surface tricks, handle passes and at least 8 signature tricks. Name the combined trick on screen, for example "Switch Backside 540 Indy".
- Combo score = sum of trick points × multiplier. Every new trick raises the multiplier. Surface tricks and rails keep the combo alive between jumps. It banks after about 1.5 seconds of clean riding.
- **Air grows with upgrades.** Starter gear gives believable jumps, mid-game gear big ones, and endgame gear ridiculous hang time with room for 1440s. Every step should feel clearly bigger than the last, and starter gear must already be fun.
- An unbanked combo is lost in a fall. Banked score is safe. That risk is the heart of the game.
- Repeating a trick in one run pays 100%, 75%, 50%, then 25%.
- Perfect landings, near misses and higher speed pay bonuses. Clean riding fills the **Flow** meter.
- Results show score, best combo, longest air, coins, goals finished, and an itemised payout.
- **Trick Book**, open from the main menu and pause menu: every trick in the game, grouped by type, each with its exact keys, a looping 3D demo, point value, difficulty, a short tip, and my best score with it.
  - Keys shown always match my current key bindings.
  - Search and filter, mark tricks as landed, and pin up to 3 to show on screen during a run.
  - A "Try it" button drops me into Free Ride with that trick's keys on screen.
  - Build it from the same trick data the game uses, with a test proving every trick is listed and can be done with the keys shown.
- Each map has 8 classic-style goals: score targets, a named trick at a named spot, collectibles, one secret.

## 6. Stats that make sense

Show every stat as a 1–10 bar with a one-line plain-English explanation and a before/after preview. Each stat drives one obvious thing, and the difference must be noticeable in play.

**Ride stats**

- **Edge:** how hard and fast you cut
- **Pop:** how high you launch
- **Spin:** how fast you rotate
- **Stability:** how forgiving landings are
- **Glide:** how well you hold speed and float

**Boat stats**

- **Engine:** top speed, for higher score bonuses and more intensity
- **Ballast:** wake size, for bigger jumps
- **Tower:** higher rope point, for longer hang time
- **Hull:** smoother water and a steadier line in rough weather

Each boat has 5 visible upgrade levels per stat. Rides are sidegrades within a tier, so there is a reason to own several.

## 7. Unlocks

**Rides**

1. Splintery wooden skis (starter)
2. Slalom ski
3. Trick skis
4. Kneeboard
5. Beginner wakeboard
6. Wakeskate
7. Pro carbon wakeboard
8. Barefoot (very hard, huge score bonus)
9. Hydrofoil
10. Carbon race foil
11. Jet foil
12. Hoverboard
13. Living-room couch
14. Mechanical shark
15. Grand piano that plays notes as you trick
16. One secret ride of your own invention

Ride types must handle differently. Foils lift above the chop, carve silently, and use W/S to control height. The couch is heavy and absurd.

**Boats:** rusty fishing skiff, family bowrider, 80s ski boat, modern wake boat, offshore racer, hydroplane, and a secret one. Invent all brands. Upgrades visibly change the boat.

**Cosmetics:** wetsuits, boardshorts, helmets, goggles, board graphics, rope colours, wake-spray colours. Start realistic and affordable; silly outfits cost more and are the show-off items: shark suit, tuxedo, astronaut, inflatable dinosaur, knight armour and more of your own. Silly outfits get the same quality of materials, movement and fit as the realistic ones.

**Secrets**

- **Hidden areas:** at least 2 per map, hinted at by the scenery, reached by skill (a hard gap, a late cut), each with its own look and reward.
- **Rare events:** meteor showers, whale breaches, a UFO, ghost ship, bioluminescent tides and more of your own. Some only happen at certain times or in certain weather. Rare enough to feel special, common enough that a regular player sees several.
- **Sea monster:** a huge original creature, teased by shadows, ripples and driver comments before a full encounter that turns the run into a dramatic chase, with its body as ramps and rails. Fair to survive, big reward.
- **Secret rides and riders:** beyond the secret ride and boat listed above, add at least 2 more rides and 3 unlockable original riders, earned through discoveries and hard feats, never bought.
- A Secrets page shows silhouettes and vague hints only. Secrets pass the same frame rate and fairness rules as everything else.

**Character creator**

- **Target:** the depth and fun of the Skate 3 creator, with clearly better, modern graphics. Use it as a guide for scope only; never copy its assets, layout, brands or characters. A smaller set of options that all look great beats a huge set that looks rough.
- **Body:** height, weight, muscle, and overall build (shoulders, waist, legs).
- **Face:** at least 12 varied, good-looking starting faces, then sliders for the main features: head shape, brow, eyes, nose, cheeks, jaw, mouth, ears.
- **Details:** full range of natural skin tones plus a few fantasy colours, eye colour, freckles, scars, wrinkles, face paint, and tattoos chosen from set designs and body spots.
- **Hair:** at least 20 styles across all hair types, plus facial hair and eyebrows, all with free colour choice.
- **Style:** mix and match headgear, goggles, tops, bottoms, wetsuits, gloves, footwear and accessories, with colour choices. Outfits are where most of the personality comes from.
- **Attitude:** choose a riding stance, a celebration, a wipeout reaction and a voice for grunts and cheers.
- **Tools:** live 3D view with zoom and rotate, presets, randomise, undo, reset, and at least 5 save slots.
- Any body can use any option. All riders are adults.
- Every body, face and hair option is free from the start. Outfits and gear are what Tow Bucks buy. Editing is available any time from the main menu.
- Looks never change stats. Animation, clothing, grabs and rope grip must fit every body shape without clipping.
- Headgear and goggles are optional, so faces must look good up close. My rider appears in the menus, runs, replays and results.
- After editing, bake the rider into one optimised model so customization costs nothing in frame rate.

**Economy**

- Currency is **Tow Bucks**, earned only by playing. No real money, ads, timers or loot boxes.
- About **30 hours** for an average player to unlock everything.
- First purchase within 2 runs; something new roughly every 10–15 minutes for the first 2 hours; every 30–45 minutes later on.
- **No boring grind.** The 30 hours must come from variety, not repetition: goals, secrets, new maps, new ride types and harder tricks. Never require repeating the same run, never pad prices to stretch time, and make sure no single route or trick is the best way to earn. If there isn't enough fun to fill 30 hours, add variety or shorten it and tell me.
- Write a script that simulates weak, average and strong players and tune prices against these targets. Save the result in `ECONOMY.md`.

## 8. Maps

Seven maps, streamed endlessly in chunks from seeds. Obstacles belong to their setting, and they never all appear in one run.

| Map | Look | Obstacles and features | Weather | Showpiece |
|---|---|---|---|---|
| Pine Hollow (mountain lake, starter) | Golden-hour alpine lake, eroded peaks, pines | Wooden ramps, docks, buoys, logs | Mist, light rain | Jump over a waterfall ledge |
| Coral Cay (tropical) | Clear turquoise shallows, reef, palms | Sandbars, floating sliders, catamarans | Sun showers, rolling swell | Dolphins jumping alongside |
| Redrock Run (desert canyon) | Towering layered cliffs, narrow river | Rock gaps, arches, rapids | Dust, dry lightning | Threading a slot canyon |
| Neon Harbor (night city) | Wet reflections, skyline, neon | Barge rails, containers, ferries | Rain, fog | Rail slide along a bridge cable |
| Glacier Fjord | Ice walls, low sun, aurora | Ice ramps, icebergs, narrow leads | Snow, whiteout gusts | Glacier calving a huge wave |
| Sunken City | Overgrown flooded ruins, light shafts | Rooftop rails, columns, stairs | Humid haze, downpour | Riding through a flooded cathedral |
| Storm Front (endgame) | Open ocean, giant swells | Wave faces as ramps, wreckage | Full storm, waterspouts | Launching off a rogue wave |

Coins and power-ups suit each map: magnet, score boost, slow motion, one-hit shield (rare). **Unlocking maps:** Pine Hollow is open from the start. Finishing a share of a map's goals unlocks the next one, never money. Always offer more goals than needed, so nobody gets stuck on one they dislike.

Never copy real landmarks or brands.

**Day and night on every map**

- Every map has a full, continuous 24-hour cycle: dawn, morning, midday, golden hour, dusk, night. Time always moves during play. The times in the table are only each map's signature starting look.
- A full day lasts **60 real minutes** by default, and the clock carries on from run to run. Settings offer slower, faster or paused time.
- I can jump to any time whenever I want, before a run or from the pause menu: dawn, morning, noon, golden hour, dusk, night, midnight, or an exact time on a slider. Time keeps moving from there. Changing it mid-run fades smoothly and never causes an unfair fall.
- Sun, moon, stars, sky, clouds, fog, water colour, shadows, exposure and colour grading all move smoothly, with no popping or sudden light changes.
- The world responds: lights come on in windows, docks and boats, neon wakes up, lighthouses sweep, fireflies and glowing plankton appear, wildlife and ambient sound change.
- Night is beautiful but always readable. The boat has a spotlight and wake lights, and hazards meet the same 2.5-second visibility rule.
- Time of day never changes scoring or payouts.

## 9. Graphics

Target: as close to photoreal as the browser allows, slightly heightened in colour and drama. The water is the star.

- **Water surface:** layered **Gerstner waves** for the large swells, evaluated identically on CPU and GPU so physics matches what is drawn (solve for their sideways motion when finding the height under the rider and boat). Add FFT detail on top for looks only. Prevent loops and spikes in steep storm waves.
- **Water shading:** **Fresnel reflections** (screen-space with a sky and environment fallback), refraction, **depth absorption** so shallows go clear turquoise and deep water goes dark, subsurface glow in crests, sun glitter, and animated **caustics** on shallow beds, hulls, rocks and the undersides of docks.
- **Foam:** **foam maps** that build up and fade over time, fed by wave crests, the wake, landings, shorelines and obstacles, and carried along by the water.
- **Wake and spray:** a real V-shaped wake with persistent foam trails, plus GPU **spray particles**: sheets off the board when cutting, rooster tails, landing splashes, mist and droplets on the lens. Particles are lit by the sun, blend softly into the water, and never hide hazards.
- **Smooth wake, like real life:** study real wakeboarding footage and photos, and match them.
  - The boat's hull flattens the chop, leaving a smooth, glassy lane between the two wake walls where the rider sits. Small waves and ripples are strongly reduced there, and reflections are cleaner.
  - The wake walls are smooth, rounded and clean-faced, with foam only along the crest and where they start to break.
  - Straight behind the propeller is a narrow strip of white, bubbly, churned water. It settles into smooth water with thin foam streaks before it reaches the rider.
  - Outside the wake, the normal chop and swell return through a soft transition, never a visible line. Far behind the boat, the wake widens, fades and the chop slowly comes back.
  - Big swells still pass through and lift the whole wake; only the small chop is flattened. In storms the lane is rougher but still calmer than the open water.
  - Speed, Ballast and Hull upgrades visibly change the wake's size, shape and smoothness. The physics uses the same smoothing as the visuals.
- **Terrain:** erosion noise (derivative-based, with ridges, gullies and sediment) combined with **domain warping** for natural, flowing shapes with no visible repetition. Use domain warping for cliff layers, clouds and foam patterns too. Generate in workers, with slope- and height-based material blending and wet shorelines.
- **Foliage:** dense **instanced foliage** (trees, reeds, grass, palms, bushes, underwater plants) with wind movement, varied size and colour, light glowing through leaves, and smooth LOD changes with no popping.
- **Hard surface modeling:** boats, boards, foils, ramps, docks, buildings and machinery need clean, believable construction: bevelled edges that catch light, panel lines, seams, bolts, vents, hinges, correct proportions and crisp shading. Put real geometry where it shows in the outline and baked normal maps for fine detail. Add wear, scratches and water stains where they make sense. No plain boxes or melted-looking shapes.
- **Materials:** full PBR throughout, including clear coat on boats, wet skin and wetsuits, wood, carbon and chrome.
- **Sky:** physically based atmospheric scattering that also lights the scene, with matching **aerial perspective**: distant mountains, islands and skylines fade and shift colour with distance, time of day and weather.
- **Clouds:** raymarched volumetric clouds at reduced resolution with temporal reprojection, lit by the sun and casting soft shadows.
- **Post:** HDR with smooth automatic exposure, filmic **tone mapping** that keeps detail in sun glare and night lights without washing out colour (compare AgX and ACES in the engine and pick the better one), per-map colour grading, subtle bloom, temporal anti-aliasing, and per-object motion blur that never smears the rider or hides hazards.
- **Rider:** full-body motion from blended poses plus inverse kinematics, with arms pulling the rope, knees absorbing chop, and cloth and hair movement. Faces are fully visible and customizable, so give them proper skin shading, eyes, hair and expressions (effort, joy, panic).

All of these must work together under one shared sun, sky and exposure, so nothing looks pasted in. Every effect listed here is required, and each has to pass the 60 fps rule below.

**Performance**

- **The 60 fps rule:** the default preset on my M4 is the full-quality look, with every effect in this section on. It must hold 60 fps in the heaviest moments: storms, big wipeouts, chunk loading, map showpieces.
- **Budget:** 16.7 ms per frame. Aim for 12 ms or less of CPU and of GPU work, leaving headroom for heat and spikes. Give each effect its own ms budget in `PERFORMANCE.md` and track it.
- **Pass mark:** in a 10-minute run on every map, covering day, night and the changes between them (speed up the clock for this test), zero dropped frames caused by the game, and the last minute is as smooth as the first. Trace every missed frame to its cause. If the game caused it, it is a bug: fix it and rerun the test. Only a frame proven by a trace to come from macOS or another app may be excused, and it must be logged in `PERFORMANCE.md`. Test at my screen's real resolution, in a visible Chrome window, plugged in. The battery test needs me to unplug the Mac, so put it in `PLAYTEST.md` for me.
- **Every phase:** run this test on everything built so far before moving on. Fix failures before starting the next phase, or park them following section 1. Any change that causes a slowdown is dealt with before new work continues.
- **How to get there:** render costly effects at reduced resolution and rebuild them over several frames, bake what doesn't change, use workers and GPU compute, compile shaders during loading, avoid memory allocation during play, and spread chunk loading across frames.
- **No hidden downgrades:** resolution scaling with temporal upscaling is allowed only when side-by-side screenshots and motion clips show no visible difference. Never silently switch off an effect or thin out gameplay to hit the number.
- Pace frames evenly at 60, including on 120 Hz screens. Gameplay speed must never depend on frame rate.
- Other computers: offer Low, Medium, High and Ultra presets with auto-detection and a toggle per expensive effect. High is the M4 default; Ultra is optional extra for stronger machines. Low must stay playable on an ordinary older laptop with baked sky and clouds, simpler waves and no motion blur.
- Instancing, LODs, culling, object pooling and compressed textures. No visible loading hitches between chunks.
- Aim for a first playable load under 40 MB; stream other maps on demand. Keep every file under the host's and GitHub's limits.

**Modeling tools**

- Use **Sculta** (formerly called Forma), the headless Rust modeling tool made for AI agents, for hard surface models: boats, boards, foils, ramps, docks and buildings. The original project is `github.com/wrong-nebula/sculta`, and its npm package is `sculta-3d`. There are many copies, so use only the original.
- It is very new. Read its README and licence, check the source and install scripts, and pin an exact version before running it. Use it only as a build tool; do not ship its code inside the game.
- It does not do sculpting, rigging or animation. Use the free official Blender in background mode for those, plus UVs, baking and clean-up, and wherever Sculta falls short. For exact shapes, always use its strict mode. If Sculta fails or looks unsafe, use Blender for everything.
- Keep the scripts that generate each model in the repo. Render every model from several angles, look at it, and redo anything that looks blocky, melted or cheap.

**Assets**

- Use CC0 assets plus code-generated ones. Good places to look: Poly Haven, ambientCG, Quaternius, Kenney, and MakeHuman for the rider. Verify the licence of each item on its own page.
- List every asset, source and licence in `CREDITS.md`. If an asset doesn't match the realistic look, restyle or rebuild it. Build the rider on a base with real face and body morphs; MakeHuman is the first one to evaluate, with Tripo for outfits, gear and hair where it helps. Compare close-up screenshots of at least two approaches before choosing. If faces still don't look good up close, improve them or lean on a more stylised look that does; don't wait for me.

## 10. Sound and interface

**Music menu, in the style of classic skateboarding games**

- Three genres: House/Electronic, Surf Rock, 90s–2000s Skate Punk.
- Turn whole genres or single tracks on and off, preview, skip, shuffle, and see a "now playing" pop-up. Choices are saved.
- At least 4 tracks per genre from CC0 or CC BY sources, credited properly. Never use commercial songs. If you can't find enough, generate original ones in code and say which.
- Let me add songs by dropping files in `public/music/<genre>/`; a build script updates the list.
- Music muffles underwater and in slow motion, and swells at high Flow.

**Sound effects:** engine that follows speed, wind, water, rope creak, carving, pops, landings, splashes, map ambience. Separate volume sliders.

**Boat driver**

- The driver is a visible, funny character who hypes me up, calls out big tricks, warns about hazards and lovingly roasts my wipeouts. Create at least 3 drivers with different personalities, unlockable along the way.
- At least 100 short lines per driver, tied to what is actually happening. Never repeat a line within 10 minutes, and never talk over the action constantly.
- Generate the voices during development with ElevenLabs within my existing credits, using stock or designed voices, and ship them as compressed audio. Check that my plan's terms allow use in a public game. If that isn't possible, use a free, openly licensed text-to-speech model (check Kokoro first). Never imitate a real person. Redo lines that sound robotic.
- Roasts can include some swearing. Keep it funny, not constant, and never use slurs or jokes about race, gender, sexuality, religion, disability, or body and looks. Roast the riding, not the person. Record a clean version of every line with swearing.
- Settings: voice on/off, clean language on/off (ask once on first launch), volume, how often they talk, subtitles.

**Interface**

- **Style: a 2000s skate game, done with modern polish.** Stickers, spray paint, torn paper, marker scribbles, halftone, grainy textures, bold chunky type and punchy transitions, with an original identity. Grit goes on the decoration, never on readability: text stays large, clear and high contrast. The title screen is a live scene of the rider being towed.
- During play show only score, combo, Flow, speed and trick names.
- The shop shows the item in 3D with stat previews. A "best next buy" hint is optional.
- **Tutorial:** starts automatically the first time I play, right after a quick character pick (full creator or a preset). Learn by doing, one skill at a time: steering, cutting for speed, popping off the wake, landing, a grab, a spin, a combo, rails, dodging. Each step waits until I succeed, shows the key on screen, and gives a hint if I struggle. No walls of text. About 3 minutes, skippable, and replayable from the menu.
- **Main menu:** Play, Free Ride, Garage (rides and boats), Character, Trick Book, Goals, Music, Settings, Credits.

**Settings: a complete menu, with nothing missing**

- **Graphics:** preset, resolution scale, fullscreen, field of view, a separate control for every expensive effect, brightness with a calibration image, fps counter.
- **Gameplay:** camera distance and height, camera shake, landing help, speed units, on-screen hints, replay on/off, time-of-day speed.
- **Controls:** remap every key with conflict warnings, hold or toggle options, reset to default.
- **Audio:** master, music, effects, ambience, driver voice, rider voice and menu volumes, plus mute when the tab loses focus.
- **HUD:** size, opacity, position, turn each element on or off, or hide it all.
- **Accessibility:** colour-blind-safe hazard markers, text size, high contrast, subtitles, reduced motion, reduced flashing, slower game speed option.
- **Data:** export/import save, reset settings, delete save (with a clear confirmation).
- Every setting has a plain-English explanation, applies instantly where possible, saves automatically, and has a reset per section. Settings open from the pause menu too, and losing window focus pauses the game.
- Keyboard-only navigation throughout. On phones, show a friendly "play on a computer" screen.

## 11. Phases

1. **Setup:** repo, tooling, test page, automatic deploy, docs.
2. **Feel prototype:** plain grey shapes; rope, wake, pop, air control, landings, combos, falls and restart. Tune it until it is fun with no graphics. **Do not stop here.** Since I'm not testing this, prove the feel yourself: measure input delay, run bots with weak, average and strong skill, play it through real key presses, review frame sequences of every move, and list its 10 weakest points. Fix them and repeat at least 3 rounds before moving on.
3. **One finished map:** Pine Hollow at final visual quality with its full day and night cycle and a good-looking default rider, passing the 60 fps rule. This sets the bar for everything else.
4. **Character creator:** full body, face, hair and outfits, working with every animation.
5. **Progression:** gear, boats, stats, shop, economy, goals, Trick Book, Free Ride, saves.
6. **Remaining maps:** one at a time, each held to the Pine Hollow bar for looks and frame rate.
7. **Sound and interface:** music menu, effects, driver voices, replay, tutorial, full settings, title screen.
8. **Polish and release:** full test pass, performance pass, retry everything parked, README with screenshots, publish.
9. **Fresh-eyes review:** pretend you are a picky player seeing it for the first time. Play from a new save through tutorial, runs, shop, character creator, every map, every menu and every secret. Write down everything boring, ugly, confusing or broken, fix it, and repeat until a full pass finds nothing serious.

## 12. Testing

- Unit tests for scoring, trick naming, landing grades, economy, saves and the survivable-path check.
- An autopilot bot that plays seeded runs, used for long-run stability, difficulty and economy checks.
- Automated browser tests in real Chrome with screenshots of every menu and preset, every map at dawn, noon, dusk and night, and a wide spread of character shapes. Look at the screenshots critically and fix what looks cheap.
- A debug overlay (`?debug=1`) with fps, frame cost by effect, seed, and jump-to-map and jump-to-time controls.
- Check Chrome and Safari on macOS.

## 13. Finished means

- The public link works from a clean browser with no console errors.
- All 7 maps, every ride, boat, outfit and secret, the shop, goals, character creator, Trick Book, Free Ride, day and night cycles, driver voices, skippable replay, music menu, tutorial and every setting work.
- Every map passes the 60 fps rule on my M4 at full default quality, with the measurements in `PERFORMANCE.md`.
- Average-player unlock time simulates to about 30 hours without forcing repetition (a shorter time is fine if the reason is in `DECISIONS.md`).
- A first-time player lands a trick within 60 seconds.
- `BRANDON_TODO.md`, `README.md` and `CREDITS.md` are complete.
- `npm run verify:release` runs every automated check and passes, with its output shown in the session. It fails on any missing feature, placeholder, console error or frame rate failure that isn't listed in `PARKED.md`.
- `Play Tow Masters.command` in the repo folder starts the game locally with a double-click, as a backup to the web link.
- `PLAYTEST.md` gives me a simple 15-minute playtest plan, the link, and a short list of questions about how it feels.
- The final report says what works, what is still parked, what could not be tested, and how much of my Tripo and ElevenLabs credits were used. Never report something as finished if it wasn't checked.

Start now: check my machine and tools, give me the one-time setup list, and wait only for that. Then build all the way through Phase 9 without stopping.
