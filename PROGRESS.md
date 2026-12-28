# Progress

## Now (28 Dec 2026, afternoon)
All seven maps, boats, rides, rider, menus and showpieces run together on `main`. Helpers are on their second round, each on its own branch in `.scratch/wt/<name>`.

| Branch | State |
|---|---|
| water, land, audio, player | finished and joined |
| ui | round 3 joined: 28 h pacing, honest loading bar, graphics change only between runs |
| rider | round 3 joined; now boots that bend with the leg |
| motion | weight in presses, butters, rails and grabs joined; now flips, handle passes, other rides, drivers |
| sky | mirror, light edges, fog, ACES, soft shadows joined; now the on/off sheet and GPU cost |
| props | monster leaps along the river, events random, joined; now the model audit |
| machines | model audit of 18 rides and 7 boats in progress |
| songs | 35 or more real songs per genre in progress |

The lead owns `src/sim/`, `src/game/game.ts`, `src/render/camera.ts`, replay, merging, performance and the release check.
After each merge: type check, tests, browser check, screenshots, push, live check.

## Next
Second-round merges, 60 fps on every map, Safari check, faster start-up, fresh-eyes review, README, PERFORMANCE.md, PLAYTEST.md, `verify:release`, final report.

## Queued: starts after the current work is finished and committed
- Collision audit of the whole game, full request in docs/COLLISION_AUDIT.md (owner, 28 Dec). Log every issue first, then shared fixes in small commits, then a final issue list with test steps for the owner.

## Extra wishes from the owner (all must be in the finished game)
- **Playtest by the owner (28 Dec, about 22:05, on the live version 2fbd0b3), first in line.** Their words: "im still going straighnt through the side of rails and also everytime i load up a new run the scenery is all glitchy for a few secs then it becomes normal fixx that. also its probalby becuase ur doing a bunch of stuff here but still, it feels laggy when i js playtested and the menu is not responding fast the whole game should be super ressponseive as well and not laggy. also when i click shift in the air while trying to the the signature tricks it only triggers like 1 in 10 times which is annotying make sure each trick triggers when intended and the trickbook says exaclty what to do as well." Then: "oh i forgot flow was a thing thats prob why fix the other stuff tho and still make sure".
  - [x] Rails are solid from the side (motion; the live version did not have the collision fixes yet).
  - [x] The scenery is right from the first picture of every run (sky).
  - [ ] No lag: frame time measured on a quiet Mac, High well under 16.7 ms (sky).
  - [ ] Only what the run needs is loaded and drawn (sky). Their words: "also tyou sghould only load what you need to during the players run so it lags less . shouldnt affect gameplay or ghow the game looks at all".
  - [x] Menus answer at once: every click and key shows a result within 100 ms (ui).
  - [x] Every trick triggers when meant; signature tricks keep the full Flow meter, but the game says so when it is not full (motion).
  - [x] The Trick Book says exactly what to press and when, for all 44 tricks, checked by a test that follows its words (motion).
- The rider moves like a real person in everything they do (skeletal animation, body parts moving in order, no frozen poses): in progress (motion).
- Many songs per genre (goal 35 or more each), playlists and an exact-order queue in a player as easy as Spotify: in progress (songs, player).
- Settings: an exact volume slider (0 to 100, steps of 1) for every sound type plus master, no on/off switches, everything covered, good looking: in progress (ui, audio).
- Real songs by real artists only, never AI-made or code-made music; the chiptune punk tracks are being replaced by recorded bands: in progress (audio).
- Eleven graphics effects by name: procedural noise, normal maps, roughness maps, ambient occlusion, soft directional shadows, subsurface scattering, planar reflection, Fresnel rim light, volumetric fog, emissive bloom, ACES filmic tone mapping. Missing or partial: planar reflection, rim light, volumetric fog, ACES; shadow softness to confirm: in progress (sky). Proof goes to docs/GRAPHICS.md.
- Presets plus a benchmark that finds the best settings for this device: logic done, screen to come (ui).
- Custom characters only, no templates, no secret riders; unlocks are clothes for that rider, looks only: done on `integ`.
- Dynamic camera with six moves: done.
- God rays: merged. Weak in a closed storm.
- Flow mapping on the water: merged.
- World dressing on all 7 maps, seen from the ride camera: done, round 3 on `integ`. Coral is still the emptiest.
- Sound effects at every moment that needs one, checked with the earshot listening tool: in progress (audio).

- First loading screen, completely new (owner, 28 Dec 17:55), their words: "the loading screen when you first leoad into the game needs to be completely revamped rn it just looks like this which doesnt make snees it should just have the game name and what ever eles yoau think will hook people in and look the most aesthetically pleasing". Now it shows a small Pine Hollow card, map name, riding tip and building text on an empty blue page. Wanted: TOW MASTERS as the star, full-screen art with motion, a quiet progress line, no map name, no tip, no technical text, flowing straight into the title screen. Must show within a second and stay smooth while shaders build. The map card stays only for later map changes. Seen in Brave: test there too.
- The "now playing" card covers the corner of the creator panel: move it.

- Driver language with three levels (owner, 28 Dec, about 18:00), their words: "add another setting for the voice driver settings. He should be able to swear way more. Make it way more inappropriate. I'm fine with that. Give me the option. Give me 3 options. Give me a clean option, a medium, and then like super inappropriate, like saying the most out of pocket shit possible." Plan: Clean, Medium, Unhinged, in Settings under audio and as the choice on the first rider screen (replaces the on/off "clean" switch, old saves carried over). Unhinged needs many new lines of its own for every moment, not swear words added to old ones, with subtitles. No slurs or hate, nothing sexual about minors. Voices: only ElevenLabs credits already there; never buy. Balance on 28 Dec, about 18:00: 230,441 of 249,126 left. Owner: "You should be able to get the full catalog of this last voice setting for every driver in line in the game": so Unhinged covers every driver (Earl, Nigel, Roxy) and every moment, with several times more lines than now. The present 515 driver recordings and 89 rider recordings cost 18,685 credits.

- Drivers (owner, 28 Dec, evening), after reading twelve sample Unhinged lines: "Even further also all the drivers should be men". So Unhinged goes clearly further than the samples in the chat. Roxy is replaced by a man: Randy, ski champion 1984 to 1989, same loud 80s energy, new body, face, hair and clothes, new male voice, all present lines recorded again in that voice (Clean and Medium too), names in menus, subtitles, credits and docs changed, old saves that chose Roxy move to Randy. Listen for three voices that are easy to tell apart.
- Driver unlocks: all three always shown in the Play page, locked ones with plain progress ("Randy: 3 of 7 goals"), Randy at 4 goals and Nigel at 12 (were 7 and 32), a short voice clip when a driver is highlighted, also when locked.
- Many more songs (owner, 28 Dec, about 21:05): "we need many more songs added in". First the 108 that are ready, then at least 75 per genre (225 or more), at most 5 per artist, 650 MB in all.
- Subtitles off and driver mute (owner, same time): already in Settings under Sound; now also in the pause menu.
- Three more music genres (owner, 28 Dec, about 21:10): "add hip-hop, rock and reggae too". 40 or more each, then 75 or more of punk, surf and house. Player prepared by ui.
- Clothes and skins (owner, about 21:20): "Also add more skins and add pieces of cool clothing I can mix and match as well should t only be set outfits." Costumes split into pieces, about 60 new pieces, a slot for the back (rider); about 24 more board graphics, 8 boat paints, ropes and sprays (machines); garage and creator ready for it, saved outfits (ui).
- Money (owner, same message): "in game the more u progress the faster u should get money everything should make senese". Later maps pay more, a rank raises pay, income per hour rises through the whole career, prices follow (ui).
- Every trick on every ride (owner, 28 Dec, about 21:30): "all tricks should be possible on all boards/vehicles and all the animations should look correct based off what ur riding as well". 44 tricks x 18 rides: audit with numbers and film strips, then fixes by ride class (land helper, owns pose.ts, motion.ts, idle.ts; sim numbers go through the motion helper).
- Map quests clearer and fairer (owner, 28 Dec, evening), their words: "make the quests to unlock new locations easier to understand and figure out without giving them away I think u made them a little too hard at least with starter gear it's really hard and the other ones are hard to understand". Plan: every map must be openable with starter ride and boat by an average player in a few runs (prove it with bots on starter gear, map by map; lower scores, spins and the number of goals needed where they fail, first map first). Say what to do in everyday words, name the trick and its keys (link to the Trick Book), show what the named spot looks like and when it is coming up during the ride, show progress in the run. Secret places keep their mystery: hints get warmer after a few runs without finding them, never the answer. Hard goals stay as extras, never needed to open a map. Check with a fresh reader who has not seen the game that each goal is understood. Goals: src/data/goals.ts, needGoals in src/data/maps.ts; then rerun the pacing check.

## Known issues
- Speed, measured honestly on a quiet Mac, 28 Dec 19:06, 2880x1864, pine in mist: High 14.8 ms, High with lighter clouds 13.9, Medium plus 12.3, Medium 12.0. Limit 16.7. The benchmark numbers from before (High 10.3) were wrong: five of six pictures skipped the world.
- God rays cost about 1.2 ms against a budget of 0.6.
- Glacier: average survival not timed again since its obstacle density was lowered.
- GitHub Pages copy: the ripple fallback without shared memory is untested.
- Boats: not yet checked for a visible jump when they switch to a simpler version; upgrades are hard to see at normal ride distance.
