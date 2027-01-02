# Graphics: the eleven effects

The same frame with each effect off (left) and on (right): `docs/shots/effects.jpg`.

Cost is graphics-chip time per picture at 2880x1864 on High, M4 MacBook, measured by switching one thing on and off inside one page (28 Dec 2026, other programs running, so give or take 0.3 ms). "In X" means the effect is part of that cost and has no price of its own that could be measured.

| Effect | Where in the code | Where you see it | Cost (ms) | Setting |
|---|---|---|---|---|
| Procedural noise | `workers/fft.worker.ts` (ripples), `clouds.ts`, `landNoise.ts`, fog banks in `rays.ts` | Ripples and gusts on the water, clouds, rock, drifting fog | In water (1.9) and clouds (0.7) | Water detail, Clouds |
| Normal maps | `landMaterial.ts`, `propbank.ts`, `hard.ts`, `rider/materials.ts` | Cracks in the Redrock walls, rust, cloth, skin | In land and props | None, always on |
| Roughness maps | Same files | Wet stone against dry sand, dull rust beside bare metal | In land and props | None, always on |
| Ambient occlusion | Baked per model, plus a live pass in `post.ts` | Inside the boat, under seats, between folds | 0.6 | Contact shading |
| Soft directional shadows | `shadows.ts`: crisp at the contact, wider with distance | Hair on neck, arm on leg, boat, props | 1.7 to 2.0 with all shadow maps | Shadows |
| Subsurface scattering | `water.ts` (crests), `rider/materials.ts` (skin), `foliage.ts` (leaves), `propbank.ts` (ice); shared `throughLight` in `shared.ts` | Green light in wave crests, warm skin and bright leaves against the sun, blue ice | In each material | None, always on |
| Planar reflection | `mirror.ts`, read in `water.ts` | Neon signs, shore, boat and rider in the water, also from outside the picture | 0.7, and it saved 1.0 in the water shader | Water reflections |
| Fresnel rim light | `rimLight` in `shared.ts` | Edge of light on rider, boat and hazards, strongest against the light and at night | Not measured on its own | Light edges |
| Volumetric fog | `rays.ts`, per map in `daynight.ts` | Morning mist in Pine, dust in Redrock, harbour fog in Neon, haze in Sunken, spray in Storm | 0.1 on top of the rays; both together 0.9 to 2.1 | Drifting fog, God rays |
| Emissive bloom | `post.ts`, strong at night and light by day | Neon, lamps, sun glitter | 0.6 | Glow |
| ACES filmic tone mapping | `filmic` in `post.ts`, see DECISIONS.md 7 | The whole ride. The garage, the rider maker and the results picture are lit studios of their own and keep AgX (DECISIONS.md 46); garage and rider maker smooth their edges with 4 samples (`smooth` in `src/ui/stage.ts`) | Not measured on its own | None, it is the look |

The rim light is in the materials of the rider, the boat, the hazards and the props.

## Notes for later work
- A buffer flagged `DynamicDrawUsage` is sent to the graphics chip on every draw, changed or not. `engine.ts` takes the flag off; use `needsUpdate` for real changes.
- Several pictures inside one screen tick do not redraw the scene unless `nodeFrame.update()` is called in between. A benchmark that forgets this measures far too little.
- On WebGL shadows keep a fixed softness, because raw shadow depth cannot be read there.

## Pictures the release check makes
`node tools/checks/pictures.ts <port>` and `... <port of the development server> shapes` write to `docs/shots/check/` (not in git): `times.jpg` (every map at dawn, noon, dusk and night), `presets.jpg`, `bodies.jpg`, `faces.jpg`. A program can only tell black, burnt out or equal pictures, broken bodies and page errors; the rest is for eyes. Looked at on 29 December 2026:
- **Times of day:** 28 different pictures, each map known at a glance. Noon is bright and not burnt out, nights keep moon, lamps and glowing wakes readable. Dawn and dusk show the sun at the horizon in gold and orange (DECISIONS.md 48); before that they were often darker than the night. Weakest: Redrock at dawn, where red rock and red light come close to one colour. Average brightness of the pictures, 0 to 255:

  | | Dawn | Noon | Dusk | Night |
  |---|---|---|---|---|
  | Pine Hollow | 122 | 129 | 125 | 39 |
  | Coral | 159 | 108 | 135 | 54 |
  | Redrock | 118 | 162 | 133 | 56 |
  | Neon | 120 | 130 | 129 | 84 |
  | Glacier | 123 | 130 | 130 | 47 |
  | Sunken | 159 | 129 | 120 | 76 |
  | Storm Front | 110 | 126 | 104 | 56 |
- **Presets:** Low keeps the scene but has hard trees, no haze and flat shore; from Medium on the light shafts carry the picture. High and Ultra differ only in grass, plants and fine edges. Extreme draws every pixel of the screen and sets plants, spray and view distance to the top of their sliders; Automatic starts there on RTX 40 and 50 chips.
- **Play mode:** Full gaming (whole screen, no limit), Normal (60), Side by side (60, 30 behind another window, a lighter Automatic). **FPS limit:** any number from 20 to 500, or none.
- **Bodies** from 1.36 to 2.09 m, thinnest, heaviest, strongest, oldest, every slider at either end: all hold together, the vest and shorts follow. Weakest: the inner hem of the shorts is ragged on the heaviest body.
- **Faces** with every slider at either end: strange but human, eyes, brows and hair stay in place. Weakest: on the two darkest skins the features sink into shadow under the studio lamps.
