# Collision audit

**Status: queued. Not started.** Starts only when the work in progress on 28 Dec 2026 (menus and settings, music, sounds, rider and movement, showpieces, graphics and speed) is finished, merged and committed.

## The request, word for word
> Audit and fix the collision physics across the ENTIRE game: every vehicle, rider, mode, map, obstacle, and surface. I've seen clipping through rails and ramps when jumping onto them, but treat those as examples and assume there are more problems I haven't noticed.
>
> 1. Inventory: go through the code and list every vehicle and every object or surface that can collide, and how each combination should interact.
> 2. Audit: test each combination and log every issue before changing anything: clipping, tunneling at speed, jitter, sticking, missing or mismatched colliders, wrong bounces, invisible walls, falling through the world.
> 3. Find root causes: check collider shapes vs. visible meshes, physics timestep, collision layers, and any code that sets position directly and bypasses physics. Prefer shared fixes that cover every vehicle over one-off patches.
> 4. Fix detection: accurate colliders everywhere, plus continuous collision detection or swept checks for anything fast.
> 5. Fix response: realistic momentum, friction, bounce, and rotation, based on each vehicle's weight and shape. Ramps launch based on speed and slope. Rails lock on smoothly, slide along their length, and release cleanly. Landings and crashes react to speed and angle.
> 6. Verify: retest every combination at low, normal, and max speed, from straight, angled, and off-center approaches. Add automated tests where practical so these bugs don't come back.
>
> Work in small commits, one system at a time. Keep the frame rate and the rest of the game feel unchanged. When done, give me a list of every issue found, its cause, whether it's fixed, and simple steps to test it myself.

## Issues
To be filled in during step 2, before anything is changed.

| Id | Vehicle and object | What goes wrong | Cause | Fixed | How to test it yourself |
|---|---|---|---|---|---|
