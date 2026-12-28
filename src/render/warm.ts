// Shaders are built here before anybody sees a picture. Every pass (shadows, mirror, sky, post) asks for its own, and one built on the spot stops
// the browser's whole graphics process, in Brave for ten seconds and more. So real pictures are drawn behind the loading screen while each shader
// is built at the side; three leaves out what is not ready yet. Little work per picture, so the loading screen keeps moving.
import type * as THREE from 'three/webgpu';
type N = any;
/** Pictures drawn after the last shader arrived: shadow rings, mirror and sky parts take turns, and everything must have been drawn once with all its parts. */
const CLEAN = 9;
export interface WarmOptions { /** Pictures without a missing part before it is done. */ clean?: number; /** Milliseconds of building per picture. */ slice?: number; /** Shaders under way at once. */ wide?: number; /** Milliseconds without any progress after which the rest is built on the spot. */ patience?: number }
export async function warm(renderer: THREE.WebGPURenderer, draw: () => void, { clean = CLEAN, slice = 24, wide = 12, patience = 20000 }: WarmOptions = {}): Promise<number> {
  const r = renderer as N, back = r.backend, make = back.createRenderPipeline, one = r._renderObjectDirect, from = performance.now(), frames = (r._nodes ?? r._nodeManager).nodeFrame; let moved = from, pics = 0, open = 0, built = 0, spent = 0, missing = false;
  back.createRenderPipeline = function (o: N, jobs: Promise<void>[] | null) { if (jobs) { make.call(back, o, jobs); return; } const l: Promise<void>[] = []; make.call(back, o, l); built++; moved = performance.now(); for (const p of l) { open++; const done = () => { open--; moved = performance.now(); }; void p.then(done, done); } };
  let inner = 0; // the last quad of a picture draws the whole scene inside itself, so only the time of its own counts
  r._renderObjectDirect = function (...a: N[]) {
    if (spent > slice || open >= wide) { missing = true; return; } const n = built, t = performance.now(), outer = inner; inner = 0; one.apply(r, a); const all = performance.now() - t, own = all - inner; inner = outer + all;
    if (own > 3) spent += own; if (built > n) missing = true;
  };
  try {
    for (let good = 0; good < clean && performance.now() - moved < patience;) {
      pics++; spent = 0; missing = false; const waited = open > 0; frames.update(); const n = built; draw(); if (missing && built === n && open === 0) slice *= 1.5; /* a busy computer: known things alone fill the slice */ good = missing || waited || open > 0 ? 0 : good + 1;
      await new Promise<void>((ok) => { if (document.hidden) setTimeout(ok, 4); else requestAnimationFrame(() => ok()); });
    }
  } finally { back.createRenderPipeline = make; r._renderObjectDirect = one; }
  if (new URLSearchParams(location.search).get('warm')) console.info(`warm: ${built} shaders in ${Math.round(performance.now() - from)} ms, slice ${slice.toFixed(0)}, ${open} open, ${pics} pictures`);
  return built;
}
