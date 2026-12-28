# How the rider moves

Reference is real footage, watched frame by frame. No picture from it is in this repository.

## What real riders do
Times in seconds, 0 = the board leaves the water, T = it touches down again. Read from stills at 8 to 10 per second, so about 0.1 s exact.

| Source | Seen |
|---|---|
| [Heelside 360 with a grab](https://www.youtube.com/watch?v=am79cA1bSbA) (real speed, then slow) | -1.0 to -0.4: deep sit on the heel edge, thighs level, chest upright, bar at the belly, elbows bent, head turned over the front shoulder. -0.4 to 0: legs push long up the wake, board nose climbs. +0.1: legs nearly straight, board about 45 degrees nose up. +0.1 to 0.2: back hand leaves the bar and swings wide. +0.3 to 0.4: front knee comes in first, then the back one; the hand meets the board. From +0.8: legs open again, free arm high and wide. T about 1.2: touches with almost straight legs. T+0.1 to 0.25: knees give first, then the chest folds level, free hand falls to the water. Held to T+0.5, stands up slowly until T+1.2. |
| [Heelside frontside 180](https://www.youtube.com/watch?v=oxhv43lvIQc) | Air about 1.1. Legs long for the first 0.25. Knees about 90 degrees at the top, never a full squat. Legs reach for the water 0.25 before T. Deepest 0.12 to 0.25 after T, tall again 0.75 after T. |
| [Heelside back roll](https://www.youtube.com/watch?v=QtqfWlFh_u8) (slow motion) | Body stays long while the board passes the head, knees come in when upside down, opens for the last quarter, spots the landing before the board is down, then absorbs. |
| [Heel edge](https://www.youtube.com/watch?v=ZYjwrrqrFok), [toe edge](https://www.youtube.com/watch?v=MtJew4Ivn4o) lessons | Heel edge: sit over the heels, upper body quiet and upright. Toe edge: tall, hips over the toes, bar at the front hip. Movement starts at the board, the upper body follows. |

Still to study: presses, rails, handle passes.

## How the code does it
`src/render/rider/pose.ts` runs three layers every frame:
1. **goal**: what the rider wants now, as about 60 numbers, from the simulation alone.
2. **pose**: every number follows its goal on its own spring (`FEEL`: speed in Hz, damping). Head 4 Hz, shoulders 2.5, hips 2, chest 1.5, loose arms 2 with overshoot. That order is what makes the head lead and the arms trail.
3. **apply**: inverse kinematics lock feet and hands. `rig.ts` lets elbows and knees swing to a new direction, never jump.

`motion.ts` holds the parts with physics:
- `Legs`: the hips are a weight on two springs. Waves, wake and landings push the board up into that weight, so knees bend because of the real vertical speed.
- `rollStyle`: seeded differences per jump (depth, board angle, twist, whether a hand lets go, timing). Replays match.
- `drift`: slow small movement with a separate rhythm per body part.

The simulation changes its frame of reference when the board leaves or meets the water. `fixQ`/`fixP` carry that difference over and let it fade in about 0.2 s. The board angle after an edge change shows 35 % on the first frame and the rest within 0.1 s.

Moments with their own logic:
- **Take-off**: `takeoffIn` in `motion.ts` works out the seconds to the wake crest or ramp lip from the view, only while Space is held. The legs start to push before the crest. Let go early and the push blends back out. The simulation is only read.
- **Grabs**: hips stay above the board, and `miss` folds the body further until the hand has the edge. On skis the hand takes the edge beside the boot, because nobody reaches the tips.
- **Tip grabs** (nose, tail): the hips slide toward the hand and the spine bends sideways, so the chest stays up; edge grabs fold.
- **Limits**: `keepBar` keeps the bar within arm's reach, `limitHand` caps the wrist, `softHand` and `softWrist` cap how fast a hand turns. Every hard limit drifts a little (`lively`), otherwise a joint resting on it looks frozen.
- **Falls** (`ragdoll.ts`): startle, then the wipeout style, then arms out or over the head before the hit, then limp, then up to the surface, treading water and waving. Muscles pull weighted points and push back on the trunk.
- **Getting up**: `Animator.getUp()` plays a deep-water start for 2.2 s after a respawn in Free Ride.
- **Standing** (`idle.ts`): weight on one leg, changed about every 6 s, breathing, looking around, hand on the hip; eight whole-body celebrations with a dip first.

## Tools
- `node tools/rider/lab.ts film out.png "do=jump360&from=air:-0.4&view=side,chase&gear=start"`: stick film without a browser, with the real simulation, skeleton and pose code.
- `node tools/rider/lab.ts measure "gear=end&seconds=120"`: speed and stillness per joint.
- `node tools/rider/pops.ts`, `node tools/rider/still.ts`: list every jump and every freeze with its moment.
- Falls: add `fall=1.5&style=flail&why=solid` to the film. `node tools/rider/latency.ts 5209`: degrees the drawn board turned on the first frame after a key press.
- Goal was 95 % of jumps without a joint still for 0.25 s. Reached: 97 % on start gear, 91 % mid, 81 % end. What is left are long grabs, where a real arm is quiet too. Natural movement beats the number; do not add twitching.
- `tests/motion.test.ts` keeps the limits. "Still" means slower than 3 degrees per second.
