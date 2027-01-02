// The water. One camera-centred grid, exact physics waves plus wake, fine ripples from a worker, foam that stays put,
// and its own light: Fresnel, sky and mirrored world (mirror.ts), refraction with depth colour, crest glow, sun glitter.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import * as shared from './shared.ts';
import { MOTION, motionOf, SEA, behindColor, behindDepth, sumWaves, surfaceAt, swellSlope, updateSea, wakeSlope, wakeWallN } from './wakeNode.ts';
import { FoamMap } from './foam.ts';
import { FLOW, currentAt, forward, rapidsAt, setFlow } from './flow.ts';
import { Spray } from './spray.ts';
import { mirrored } from './mirror.ts';
import { WATER, type WaterLook } from '../data/waterlooks.ts';
import { hash2 } from '../core/rng.ts';
import { early, warm } from './warm.ts';
import type { Ctx, Quality, RenderModule, View } from './types.ts';
import type { SimEvent } from '../sim/rider.ts';
import { CAUSTIC_N, CAUSTIC_TILE, FFT_N, FIELD_BYTES, fieldViews, PATTERN_N, TILE, type FromWorker, type ToWorker } from '../workers/fft.worker.ts';

type N = any;
const { uniform, texture, attribute, varyingProperty, float, vec2, vec3, vec4, mix, exp, pow, abs, max, min, smoothstep, normalize, reflect, dot, length, Fn, If, Loop, Break, mrt, dFdx, dFdy, screenUV, screenCoordinate, cameraPosition, cameraNear, cameraFar, cameraProjectionMatrix, cameraViewMatrix, perspectiveDepthToViewZ, fract, floor } = TSL as N; // three's shader types change between releases; this side stays loose
const { G, skyRadiance, skyIrradiance, aerial } = shared;
const cloudShadow: (xz: N) => N = (shared as N)['cloudShadow'] ?? (() => float(1));

// ---- textures filled by the worker; they exist from the start so any material can already use caustics()
function halfTex() { const t = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }
function byteTex(f: THREE.PixelFormat, n: number) { const t = new THREE.DataTexture(new Uint8Array(f === THREE.RedFormat ? 1 : 4), 1, 1, f, THREE.UnsignedByteType); void n; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }
function fill(t: THREE.DataTexture, mips: (Uint16Array | Uint8Array)[], n: number) { t.mipmaps = mips.map((data, l) => ({ data, width: n >> l, height: n >> l })) as N; t.image = (t.mipmaps as N)[0]; t.needsUpdate = true; }
const T = { a: [halfTex(), halfTex()], b: [halfTex(), halfTex()], c: [byteTex(THREE.RedFormat, CAUSTIC_N), byteTex(THREE.RedFormat, CAUSTIC_N)], pattern: byteTex(THREE.RGBAFormat, PATTERN_N) }; T.pattern.anisotropy = 2;
const nA = T.a.map((t) => texture(t) as N), nB = T.b.map((t) => texture(t) as N), nC = T.c.map((t) => texture(t) as N), nP = texture(T.pattern) as N;
/** The two newest ripple fields mixed for this very moment, once per frame in a tiny pass, so the big water shader reads one texture instead of two. */
const mixRT = new THREE.RenderTarget(FFT_N, FFT_N, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
mixRT.textures[0].name = 'big'; mixRT.textures[1].name = 'small'; for (const t of mixRT.textures) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; }
const nBig = texture(mixRT.textures[0]) as N, nSmall = texture(mixRT.textures[1]) as N;
const U = {
  blend: uniform(0), offA: uniform(new THREE.Vector2()), offB: uniform(new THREE.Vector2()), offP: uniform(new THREE.Vector2()), camY: uniform(2), yaw: uniform(new THREE.Vector2(1, 0)),
  absorb: uniform(new THREE.Vector3(0.5, 0.2, 0.2)), scatter: uniform(new THREE.Vector3(0.01, 0.05, 0.05)), sss: uniform(new THREE.Vector3(0.1, 0.4, 0.3)), glow: uniform(new THREE.Vector3(0, 0.5, 1)), foamTint: uniform(new THREE.Vector3(1, 1, 1)),
  murk: uniform(0.3), ripple: uniform(new THREE.Vector2(0.07, 0.05)), gusts: uniform(0.8), plankton: uniform(0), whitecaps: uniform(0), caustics: uniform(1), chopLost: uniform(0), light: uniform(1),
  board: uniform(new THREE.Vector3()) as N,
  /** sun shadows: ground shift per metre of height, ship centre + heading (cos, sin), ship half width, half length, height; rider and board as lines */
  throwBy: uniform(new THREE.Vector2()) as N, shipAt: uniform(new THREE.Vector4(0, 0, 1, 0)) as N, shipSize: uniform(new THREE.Vector3(1.05, 2.95, 1)) as N, bodyShade: uniform(new THREE.Vector4()) as N, boardShade: uniform(new THREE.Vector4()) as N, shadeSoft: uniform(0.08) as N, /** half the width of the ride's shadow: a piano throws more than a ski */ rideWide: uniform(0.2) as N, riderAt: uniform(new THREE.Vector2()) as N, pix: uniform(0.001),
  /** dark floor: metres of water that swallow the view, deepest trough */ floor: uniform(new THREE.Vector2(20, 0.3)) as N,
};
const mixMat = new THREE.NodeMaterial(); mixMat.depthTest = mixMat.depthWrite = false; { const q = (TSL as N).uv(); mixMat.fragmentNode = mrt({ big: mix(nA[0].sample(q).level(0), nA[1].sample(q).level(0), U.blend), small: mix(nB[0].sample(q).level(0), nB[1].sample(q).level(0), U.blend) }); }
const mixQuad = new THREE.QuadMesh(mixMat);
const ROT = [Math.cos(0.41), Math.sin(0.41)], rot = (p: N): N => vec2(p.x.mul(ROT[0]).sub(p.y.mul(ROT[1])), p.x.mul(ROT[1]).add(p.y.mul(ROT[0])));

/** Dancing light lines from the surface at a world position. About 1 on average, up to 5 in the bright lines; multiply sunlight by it.
 *  The water already applies it to everything seen THROUGH the surface; use this for what sticks out: dock undersides, hulls, bridge arches. */
/** much: how strongly it will count. Where that is nothing (dry land), nothing is read. */
export const caustics = (wpos: N, much: N = float(1)): N => Fn(() => { const p = vec3(wpos).toVar(), o = float(0).toVar(); If(U.light.greaterThan(0.5).and(float(much).greaterThan(0.002)), () => { o.assign(causticsAt(p, null)); }); return o; })(); // 0 and no texture reads while "Light through water" is off
const causticsAt = (wpos: N, lod: N | null): N => {
  const drop = wpos.y.negate(), at = wpos.xz.add((G.sunDir as N).xz.div((G.sunDir as N).y.max(0.25)).mul(drop)).toVar();
  const s = (uv: N, t: N) => mix(lod ? nC[0].sample(uv).level(lod.sub(t)) : nC[0].sample(uv), lod ? nC[1].sample(uv).level(lod.sub(t)) : nC[1].sample(uv), U.blend).r.mul(6);
  const a = s(at.div(CAUSTIC_TILE), 0).toVar(), b = s(rot(at).div(CAUSTIC_TILE * 1.63).add(0.31), 0.7).toVar();
  return min(a, b).mul(0.75).add(a.mul(b).mul(0.35)); // two unlike copies: no tiling, thinner lines
};
/** mip level of the caustics map for a bed this far away */
const level2 = (dist: N): N => dist.mul(U.pix).mul(CAUSTIC_N / CAUSTIC_TILE).max(1).log2();

function buildGrid(rad: number, front: number, back: number): THREE.BufferGeometry {
  // Fine in front of the camera and close by, coarse behind and far away.
  const na = front + back, R = 8, FAR = 7200, k = Math.log(FAR / R + 1) / rad, pos = new Float32Array((rad + 1) * (na + 1) * 3), idx = new Uint32Array(rad * na * 6), half = 1.02;
  let p = 0, q = 0;
  for (let j = 0; j <= rad; j++) { const r = j === 0 ? 0 : R * (Math.exp(k * j) - 1); for (let i = 0; i <= na; i++) { const a = i <= front ? -half + (2 * half * i) / front : half + ((2 * Math.PI - 2 * half) * (i - front)) / back; pos[p++] = Math.sin(a) * r; pos[p++] = k * (r + R); pos[p++] = -Math.cos(a) * r; } }
  // what lies in front of the camera comes first in the list, so the rest can be left out when it is out of sight
  for (const [i0, i1] of [[0, front], [front, na]]) for (let j = 0; j < rad; j++) for (let i = i0; i < i1; i++) { const a = j * (na + 1) + i, b = a + na + 1; idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; idx[q++] = a + 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.front = rad * front * 6; return g;
}

/** A dark floor under the water where the view is so flat that no light from the bed gets back up. It hides the river bed there before that is shaded, and nobody can see it through the water. */
function buildFloor(): THREE.Mesh {
  const RINGS = 28, SEG = 72, pos = new Float32Array((RINGS + 1) * (SEG + 1) * 3), idx: number[] = [];
  for (let j = 0, p = 0; j <= RINGS; j++) for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * Math.PI * 2, d = 30 * Math.pow(7000 / 30, j / RINGS); pos[p++] = Math.sin(a) * d; pos[p++] = d; pos[p++] = Math.cos(a) * d; }
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); m.toneMapped = false; m.name = 'deep'; m.userData.worldStatic = true;
  m.vertexNode = Fn(() => { const q = attribute('position', 'vec3'), y = U.camY.negate().sub(U.floor.x.mul(U.camY.max(0.3)).div(q.y).max(0.8)).sub(U.floor.y); return cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(q.x, y, q.z, 0)).xyz, 1)); })();
  m.colorNode = (U.scatter as N).mul((skyIrradiance as N)(vec3(0, 1, 0))); (m as N).mrtNode = mrt({ velocity: vec4(0, 0, 0, 1) });
  const o = new THREE.Mesh(g, m); o.name = 'deep'; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = -5; return o;
}

function buildMaterial(level: 0 | 1 | 2, ssr: boolean, beams: boolean, foam: FoamMap, rapids: boolean): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide, fog: false }); m.toneMapped = false; m.blending = THREE.NoBlending; m.forceSinglePass = true; /* two sides in one go: otherwise three draws the whole grid twice */ m.name = `water${level}`; (m as N).userData.worldStatic = true;
  // ---- vertex: x,z offset from the camera, y holds the local grid spacing
  const vRel = varyingProperty('vec3', 'wRel'), vP = varyingProperty('vec2', 'wSrc'), vW = varyingProperty('vec4', 'wWake'), vH = varyingProperty('vec2', 'wHigh'), now = varyingProperty('vec4', 'wNow'), old = varyingProperty('vec4', 'wOld'), vSw = varyingProperty('vec4', 'wSwell'), vSx = varyingProperty('float', 'wSwellX');
  m.vertexNode = Fn(() => {
    const g = attribute('position', 'vec3'), p = vec2(g.x.mul(U.yaw.x).sub(g.z.mul(U.yaw.y)), g.x.mul(U.yaw.y).add(g.z.mul(U.yaw.x))).toVar();
    const S = surfaceAt(p, (len) => float(1).sub(smoothstep(0.2, 0.45, g.y.div(len))), true); vSw.assign(vec4(swellSlope(S), S.S.jxx.mul(S.swell), S.S.jzz.mul(S.swell))); vSx.assign(S.S.jxz.mul(S.swell)); // the long swell is smooth enough to be worked out per corner
    // Under the hull the water is pressed down so it never shows inside the boat.
    const hull = float(1).sub(smoothstep(0.72, 1.0, abs(S.u))).mul(smoothstep(-6.1, -5.2, S.r)).mul(float(1).sub(smoothstep(-0.5, -0.05, S.r)));
    // and a hand's breadth under the board, which planes on the surface instead of cutting through it
    const bd = S.X.sub(U.board.xy), dip = exp(dot(bd, bd).mul(-2.2)).mul(U.board.z);
    const rel = vec3(S.X.x, S.y.sub(hull.mul(0.55)).sub(dip).sub(U.camY), S.X.y).toVar();
    vRel.assign(rel); vP.assign(p); vW.assign(vec4(S.u, S.r, S.bend, S.lane)); vH.assign(vec2(S.swellY, S.wake));
    const [n, o] = motionOf(rel, S.vel); now.assign(n); old.assign(o);
    return cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(rel, 0)).xyz, 1));
  })();
  (m as N).mrtNode = mrt({ velocity: vec4(now.xy.div(now.w).sub(old.xy.div(old.w)), 0, 1) });

  // ---- pixel
  m.colorNode = Fn(() => {
    const dist = length(vRel).toVar(), V = vRel.div(dist).negate().toVar(), wpos = vRel.add(cameraPosition).toVar(), X = vRel.xz, u = vW.x, r = vW.y, bend = vW.z, lane = vW.w.clamp(0, 1).toVar();
    // How much water one pixel covers along the view; waves shorter than that become roughness instead of noise.
    const foot = dist.mul(U.pix).div(V.y.max(0.03)).toVar(), keep = (len: N) => float(1).sub(smoothstep(0.12, 0.5, foot.div(len)));
    const far = keep(SEA.b.element(2).w).toVar(), s = { slope: vSw.xy.mul(far), jxx: vSw.z.mul(far), jzz: vSw.w.mul(far), jxz: vSx.mul(far), lost: vSw.xy.dot(vSw.xy).mul(far.oneMinus()).mul(0.5) }, c = { slope: vec2(0).toVar(), jxx: float(0).toVar(), jzz: float(0).toVar(), jxz: float(0).toVar(), lost: float(U.chopLost).toVar() }, ck = float(1).sub(lane);
    If(foot.lessThan(3.6), () => { const w = sumWaves(vP, true, { slope: true }, keep); c.slope.assign(w.slope); c.jxx.assign(w.jxx); c.jzz.assign(w.jzz); c.jxz.assign(w.jxz); c.lost.assign(w.lost); }); // farther out the chop is only sparkle
    const jx = float(1).sub(s.jxx).sub(c.jxx.mul(ck)).toVar(), jz = float(1).sub(s.jzz).sub(c.jzz.mul(ck)).toVar(), jd = s.jxz.add(c.jxz.mul(ck)).negate().toVar(), det = jx.mul(jz).sub(jd.mul(jd)).toVar(), ds = s.slope.add(c.slope.mul(ck)).toVar();
    const slope = vec2(jz.mul(ds.x).sub(jd.mul(ds.y)), jx.mul(ds.y).sub(jd.mul(ds.x))).div(det.max(0.25)).toVar();
    const wkS = wakeSlope(u, r, bend).toVar(); slope.addAssign(wkS);
    // ripples: wind patches decide where the surface is glass and where it is brushed
    const pw = X.add(U.offP).toVar(), pat = nP.sample(pw.div(97).add((G.drift as N).mul(0.004))).toVar(), pat2 = nP.sample(pw.div(23.7).add(pat.g.mul(0.1))).toVar();
    const patch = smoothstep(0.18, 0.85, pat.r.mul(0.65).add(pat2.g.mul(0.35))), gust = mix(float(1), patch.mul(1.35).add(0.12), U.gusts).toVar();
    const wall = wakeWallN(r), e = abs(u).sub(wall).toVar(), behind = smoothstep(0, 4, r).toVar();
    const calm = float(1).sub(lane.mul(1.12).min(0.96)).toVar(), amp = gust.mul((G.chopAmt as N)).mul(calm).toVar();
    // The current carries ripples and foam: two copies of each pattern, cross-faded (see flow.ts)
    const fuv = foam.uvOf(X).toVar(), fIn = smoothstep(0, 0.04, fuv.x).mul(smoothstep(1, 0.96, fuv.x)).mul(smoothstep(0, 0.04, fuv.y)).mul(smoothstep(1, 0.96, fuv.y)).toVar();
    const fl = foam.flow ? foam.flow.drift(fuv, fIn, wpos.xz, u, bend) : null, wild = fl ? fl.turb.mul(ck).toVar() : float(0);
    if (fl) amp.mulAssign(wild.mul(1.1).add(1).mul(fl.calm.mul(-0.6).add(1)));
    /** one tiling field, moved by the flow; xy = slope, z = slope energy lost to distance */
    const gx = dFdx(vP).toVar(), gy = dFdy(vP).toVar();
    const field = (tx: N, size: number, off: N, turn: boolean): N => {
      const way = (q: N) => (turn ? rot(q) : q).div(size), dx = way(gx).toVar(), dy = way(gy).toVar(), get = (p: N) => { const q = way(p).add(off).toVar(), t = tx.sample(q).grad(dx, dy).toVar(); return vec3(t.xy, t.z.sub(dot(t.xy, t.xy)).max(0)).toVar(); };
      if (!fl) return get(vP);
      const a = get(vP.sub(fl.o1).add(fl.j1)), b = get(vP.sub(fl.o2).add(fl.j2)); return vec3(a.xy.mul(fl.w1).add(b.xy.mul(fl.w2)).mul(fl.gain), a.z.mul(fl.w1).add(b.z.mul(fl.w2)));
    };
    const fA = vec3(0, 0, 1).toVar(); If(foot.lessThan(3), () => { fA.assign(field(nBig, TILE[0].size, U.offA, false)); }); const kA = amp.mul(U.ripple.x).toVar();
    const fine = fA.xy.mul(U.ripple.x).mul(gust).toVar(); slope.addAssign(fA.xy.mul(kA)); const rough2 = float(0.0005).add(s.lost).add(c.lost.mul(ck).mul(ck)).add(fA.z.mul(kA).mul(kA)).toVar();
    if (level > 0) {
      const fB = vec3(0, 0, 1).toVar(); If(foot.lessThan(0.4), () => { fB.assign(field(nSmall, TILE[1].size, U.offB, true)); }); // farther out they are pure roughness
      const kB = amp.mul(U.ripple.y).toVar(), b = fB.xy; fine.addAssign(vec2(b.x.mul(ROT[0]).add(b.y.mul(ROT[1])), b.y.mul(ROT[0]).sub(b.x.mul(ROT[1]))).mul(U.ripple.y).mul(gust));
      slope.addAssign(vec2(b.x.mul(ROT[0]).add(b.y.mul(ROT[1])), b.y.mul(ROT[0]).sub(b.x.mul(ROT[1]))).mul(kB)); rough2.addAssign(fB.z.mul(kB).mul(kB));
      // Fine feathered wavelets fan off the outside of the wake, as behind any real hull
      const fe = e.sub(1.3).max(0), fk = float(4.6).div(fe.mul(0.05).add(1)), th = fe.mul(fk).sub(r.mul(0.9)).add(pat2.r.mul(3)), fr = smoothstep(0, 0.8, fe).mul(exp(fe.mul(-0.34))).mul(behind).mul(exp(r.max(0).div(-40))).mul(G.wakeH).mul(0.16).mul(keep(float(1.4))), dv = th.cos().mul(fr).toVar();
      slope.addAssign(vec2(dv.mul(u.sign()), dv.mul(u.sign().mul(bend).sub(0.2))));
      If((G.rain as N).greaterThan(0.01), () => { slope.addAssign(rainRings(pw.mul(4.6), foot).mul(G.rain).mul(0.36)); rough2.addAssign((G.rain as N).mul(0.0022)); });
    }
    // ---- foam
    const fm = foam.tex.sample(fuv).level(0).rg.mul(fIn).toVar(), wc = smoothstep(0.9, 0.55, det.add(pat2.g.sub(0.5).mul(0.3))).mul(U.whitecaps).toVar();
    const dens = max(fm.x, wc.mul(0.8)).toVar(), churn = max(fm.y, wc.mul(0.35)).toVar();
    if (rapids) {
      // Standing waves: the water runs through them, they stay where the river bed put them
      const rk = rapidsAt(wpos.z.negate(), u, wpos.xz).mul(ck).toVar(), th = wpos.z.mul(-2.15).add(pat2.r.mul(8)).add(abs(u).mul(0.45)).toVar();
      slope.addAssign(forward(bend).mul(th.cos()).mul(rk).mul(0.26).mul(keep(float(2.9)))); rough2.addAssign(rk.mul(0.004));
      const top = smoothstep(-0.1, 0.95, th.sin().add(pat2.g.sub(0.5).mul(1.6))).mul(rk).toVar(); dens.assign(max(dens, top.mul(0.72))); churn.assign(max(churn, smoothstep(0.55, 1, top).mul(0.6)));
    }
    // ---- what lies behind: refraction
    const nv0 = normalize(vec3(slope.x.negate(), 1, slope.y.negate())).toVar(), waterZ = (cameraViewMatrix as N).mul(vec4(vRel, 0)).z.negate().toVar();
    const zAt = (uv: N) => perspectiveDepthToViewZ(behindDepth.sample(uv).r, cameraNear, cameraFar).negate();
    const straight = zAt(screenUV).toVar(), through = straight.sub(waterZ).max(0).toVar();
    const tilt = (cameraViewMatrix as N).mul(vec4(nv0.x, 0, nv0.z, 0)).xy.mul(vec2(1, -1)).mul(float(0.32).div(dist.mul(0.25).add(1))).toVar(), shift = (t: N) => screenUV.add(tilt.mul(t.div(t.add(1.5)))).clamp(0.001, 0.999);
    const bent = shift(through.min(zAt(shift(through)).sub(waterZ).max(0))).toVar(); // second look: a board just under the surface is hardly bent, so no copy of it appears on the water beside it
    const bz = zAt(bent).toVar(), ok = bz.greaterThan(waterZ), ruv = ok.select(bent, screenUV), rz = ok.select(bz, straight).toVar();
    const k = rz.div(waterZ).sub(1).max(0).toVar(), path = dist.mul(k).min(400).toVar(), depth = path.mul(V.y).toVar();
    const shade = cloudShadow(wpos.xz).mul(castShadow(X, U)).toVar(), sun = (G.sunColor as N).mul(shade).toVar(), L = G.sunDir as N;
    const seen = behindColor.sample(ruv).rgb.min(40).toVar();
    if (level > 0 && beams) { const floorPos = wpos.sub(V.mul(path)); const cw = exp(depth.mul(-0.22)).mul(smoothstep(0.02, 0.35, depth)).mul(U.caustics).mul(U.light).mul(L.y.max(0).mul(1.6).min(1)).mul(shade).mul(smoothstep(60, 25, dist)).mul(float(1).sub((G.night as N).mul(0.7))).toVar();
      If(cw.greaterThan(0.01), () => { seen.mulAssign(mix(float(1), causticsAt(floorPos, level2(dist)).mul(0.75).add(0.35), cw)); }); }
    const amb = (skyIrradiance as N)(vec3(0, 1, 0)).toVar(), light = amb.add(sun.mul(L.y.max(0).mul(0.32))).toVar();
    const airy = churn.mul(0.75).add(dens.mul(0.18)).toVar(), body = mix(U.scatter as N, (U.sss as N).mul(0.55).add(0.16), airy.mul(0.7)).mul(light).toVar(), trans = exp((U.absorb as N).mul(airy.mul(4).add(1)).mul(path.mul(0.8)).negate()).toVar();
    // light through thin crests and wake walls, strongest looking toward the sun
    const crestH = vH.x.max(0).mul(0.55).add(vH.y.max(0).mul(0.9)).add(slope.length().mul(0.28)).toVar(), toward = pow(max(dot(L, V.negate()), 0), 3), thin = pow(float(1).sub(max(dot(L.mul(vec3(1, 0.35, 1)), nv0), 0)).mul(0.5).add(0.5), 2);
    const sss = (U.sss as N).mul(sun).mul(crestH.min(1.6)).mul(toward.mul(0.42).add(0.05)).mul(thin).mul(float(1).sub(V.y.mul(0.5))).add((U.sss as N).mul(amb).mul(crestH.min(1.4)).mul(0.13));
    const below = seen.mul(trans).add(body.mul(vec3(1).sub(trans))).add(sss.mul(vec3(1).sub(trans.mul(0.6)))).toVar();
    // ---- reflection
    const Nn = normalize(vec3(slope.x.negate(), 1, slope.y.negate())).toVar(), ndv0 = dot(Nn, V), Nf = normalize(Nn.add(V.mul(ndv0.negate().add(0.02).max(0)))).toVar(), ndv = max(dot(Nf, V), 0.02).toVar();
    const alpha = rough2.mul(2).sqrt().min(0.6).toVar(), F = float(0.02).add(pow(float(1).sub(ndv), float(5).mul(exp(alpha.mul(-2.69)))).mul(0.98).div(pow(alpha, 1.5).mul(22.7).add(1))).toVar();
    const Rr = reflect(V.negate(), Nf).toVar(), R = normalize(vec3(Rr.x, abs(Rr.y).add(alpha.mul(0.35)).max(0.004), Rr.z)).toVar();
    const refl = (skyRadiance as N)(R, alpha.mul(0.75).min(0.8)).toVar();
    // what stands on the water and the shore, bent by the waves; steep or rough water keeps only the sky
    if (ssr) If(F.greaterThan(0.024).and(alpha.lessThan(0.5)), () => { const h = (mirrored as N)(vRel, R).toVar(); refl.assign(mix(refl, h.rgb, h.a.mul(float(1).sub(smoothstep(0.2, 0.5, alpha))).mul(smoothstep(0.75, 0.35, slope.length())).mul(smoothstep(0.3, 0.06, abs(vH.y))))); });
    // sun or moon glitter
    // The wake is smooth as glass: without fine ripples of their own its slopes threw the sun back as one white blot, like a lamp behind milk
    const glit = max(lane, 0.45) /* the gentle water beside the wake does the same */, sm = slope.add(fine.mul(glit.mul(1.7))), Ng = normalize(mix(Nf, normalize(vec3(sm.x.negate(), 1, sm.y.negate())), smoothstep(0.05, 0.3, glit))), H = normalize(L.add(V)), nh = max(dot(Ng, H), 0), a2 = rough2.mul(2).add(0.00045).min(0.4), dd = nh.mul(nh).mul(a2.sub(1)).add(1), D = a2.div(dd.mul(dd).mul(3.1416)), nl = max(dot(Nf, L), 0), vis = float(0.25).div(max(ndv.mul(nl.mul(0.5).add(0.5)), 0.08)), Fh = float(0.02).add(pow(float(1).sub(max(dot(H, V), 0)), 5).mul(0.98));
    const spec = sun.mul(D.mul(vis).mul(Fh).mul(nl).min(mix(float(28), float(5), glit))).toVar();
    // Rough water under a low sun spread the light into one flat white sheet, like snow. Only the ripples that lean towards the sun may shine.
    spec.mulAssign(mix(float(1), smoothstep(-0.02, 0.1, dot(fine, normalize(L.xz).negate())).mul(0.85).add(0.15), smoothstep(0.004, 0.03, a2)));
    const col = mix(below, refl, F).add(spec).toVar();
    // ---- foam on top. Shallow edges get their own lapping line. The pattern is only read where there is foam to show.
    const lA = float(0.5).toVar(), lB = float(0.5).toVar(), lC = pat2.b, lit0 = float(0.5).toVar(), sunny = L.xz.mul(0.05);
    If(max(dens, churn).greaterThan(0.012).or(path.mul(V.y.max(0.06)).lessThan(0.6)), () => { // a crest level with the eye is not a shallow
      const one = (p: N) => vec3(nP.sample(p.div(3.3)).grad(gx.div(3.3), gy.div(3.3)).b, nP.sample(rot(p).div(1.13)).grad(rot(gx).div(1.13), rot(gy).div(1.13)).a, nP.sample(p.add(sunny).div(3.3)).grad(gx.div(3.3), gy.div(3.3)).b).toVar(), lp = vP.add(U.offP).toVar();
      const v = fl ? one(lp.sub(fl.o1).add(fl.j1)).mul(fl.w1).add(one(lp.sub(fl.o2).add(fl.j2)).mul(fl.w2)).sub(0.5).mul(fl.gain).add(0.5).clamp(0, 1).toVar() : one(lp);
      lA.assign(v.x); lB.assign(v.y); lit0.assign(v.z);
    });
    const lace = lA.mul(0.55).add(lB.mul(0.27)).add(lC.mul(0.18)).toVar(), lit = lA.sub(lit0).mul(0.88).toVar();
    const lap = (G.time as N).mul(0.9).add(pat2.r.mul(9)).sin().mul(0.5).add(0.5), torn = smoothstep(0.36, 0.62, lA.mul(0.55).add(pat2.r.mul(0.45))).toVar() /* against a steep hull the line is as thick everywhere: torn into patches it reads as foam, not as a cord */, shore = smoothstep(lap.mul(0.22).add(torn.mul(0.2)).add(0.12), 0, dist.mul(straight.div(waterZ).sub(1).max(0)).mul(V.y.max(0.06)).add(lace.oneMinus().mul(0.16)).add(straight.sub(waterZ).lessThan(0.0).select(9, 0))).mul(torn.mul(0.55).add(0.4)).mul(smoothstep(140, 60, dist)).mul(smoothstep(0.9, 1.5, length(X.sub(U.riderAt as N))));
    const cover = max(dens, shore).clamp(0, 1).toVar(), soft = mix(float(0.1), float(0.5), smoothstep(0.03, 0.5, foot)).toVar();
    const lacy = smoothstep(float(1).sub(cover).sub(soft), float(1).sub(cover).add(soft), lace.mul(0.94).add(0.03)).mul(smoothstep(0.015, 0.12, cover)).toVar(), solid = smoothstep(0.42, 1.0, churn.add(lB.sub(0.5).mul(0.55)).add(lA.sub(0.5).mul(0.3))).toVar();
    // Thin foam is a see-through film of bubbles, thick foam is a white mound with its own light and shade
    const film = lacy.mul(lB.mul(0.45).add(0.3)).mul(mix(float(0.75), float(1.25), cover)), rim = smoothstep(0.35, 1, lacy).mul(0.42), fa2 = max(film.add(rim), solid.mul(lB.mul(0.22).add(0.76))).clamp(0, 0.97).toVar(), wrap = dot(Nn, L).mul(0.7).add(0.3).max(0).add(toward.mul(0.35));
    const foamCol = (U.foamTint as N).mul(0.84).mul(amb.mul(lit.mul(0.5).add(0.92)).add(sun.mul(0.318).mul(wrap).mul(lit.mul(1.5).add(0.95).max(0.3)))).mul(lB.mul(0.25).add(lace.mul(0.2)).add(0.66));
    col.assign(mix(col, foamCol, fa2));
    if (level > 0) If((G.rain as N).greaterThan(0.01), () => { col.addAssign(light.mul(rainDots(pw.mul(4.6), foot)).mul((G.rain as N).min(1)).mul(0.55)); });
    // plankton lights up where the water is stirred
    col.addAssign((U.glow as N).mul(U.plankton).mul(G.night).mul(max(pow(churn, 1.5).mul(1.2), dens.mul(dens).mul(lacy).mul(0.7)).mul(lA.mul(lA).mul(1.1).add(lB.mul(0.25)).add(0.1))).mul((U.whitecaps as N).mul(-0.28).add(0.55))); // only where foam can be seen, and less on a sea that is white all over: there the whole water shone like knitted cloth
    return (aerial as N)(col, wpos);
  })();
  return m;
}

/** Shadow of the boat, the rider and the board on the water, worked out from their shapes: no texture reads. 1 = lit. X = xz offset from the camera. */
const castShadow = (X: N, u: typeof U): N => {
  const S = u.throwBy, b = X.sub(u.shipAt.xy).toVar(), t = dot(b, S).div(dot(S, S).max(1e-4)).clamp(0, u.shipSize.z), q = b.sub(S.mul(t)).toVar(), l = abs(vec2(q.x.mul(u.shipAt.z).sub(q.y.mul(u.shipAt.w)), q.x.mul(u.shipAt.w).add(q.y.mul(u.shipAt.z)))).sub(u.shipSize.xy.sub(0.35)), sd = length(l.max(0)).add(max(l.x, l.y).min(0)).sub(0.35);
  const stick = (s: N, w: N, soft: N) => { const a = X.sub(s.xy).toVar(), d = s.zw.sub(s.xy).toVar(), k = dot(a, d).div(dot(d, d).max(1e-4)).clamp(0, 1); return smoothstep(w.sub(soft), w.add(soft), length(a.sub(d.mul(k)))); };
  return smoothstep(-0.12, 0.2, sd).mul(stick(u.bodyShade, float(0.25), u.shadeSoft)).mul(stick(u.boardShade, u.rideWide, u.shadeSoft)).mul(0.86).add(0.14);
};

/** Expanding rings from raindrops, as a slope. */
const rainRings = (p: N, foot: N): N => {
  const o = vec2(0).toVar();
  for (let i = 0; i < 2; i++) {
    const q = p.mul(i ? 0.73 : 1).add(i * 17.3).toVar(), id = floor(q).toVar(), h = fract(vec3(id.x, id.y, id.x.add(id.y)).mul(vec3(0.1031, 0.103, 0.0973)).add(0.13)).toVar(); h.addAssign(dot(h, h.yzx.add(33.33))); const n = fract(h.xxy.add(h.yzz).mul(h.zyx)).toVar();
    const t = fract((G.time as N).mul(1.15).add(n.z)), d = fract(q).sub(n.xy.mul(0.5).add(0.25)).toVar(), l = length(d).max(1e-3).toVar(), w = l.sub(t.mul(0.42)), ring = w.mul(42).sin().mul(smoothstep(0.075, 0, abs(w))).mul(float(1).sub(t)).mul(smoothstep(0.5, 0.36, l));
    o.addAssign(d.div(l).mul(ring));
  }
  return o.mul(smoothstep(0.12, 0.02, foot));
};

/** The white speck each drop kicks up at the moment it hits, same cells as the rings. */
const rainDots = (p: N, foot: N): N => {
  const id = floor(p).toVar(), h = fract(vec3(id.x, id.y, id.x.add(id.y)).mul(vec3(0.1031, 0.103, 0.0973)).add(0.13)).toVar(); h.addAssign(dot(h, h.yzx.add(33.33))); const n = fract(h.xxy.add(h.yzz).mul(h.zyx)).toVar(), t = fract((G.time as N).mul(1.15).add(n.z)).toVar();
  return smoothstep(0.1, 0.03, length(fract(p).sub(n.xy.mul(0.5).add(0.25)))).mul(smoothstep(0.16, 0.02, t)).mul(smoothstep(0.1, 0.03, foot));
};

export class Water implements RenderModule {
  mesh!: THREE.Mesh; floor = buildFloor(); private corner = new THREE.Vector3(); foam!: FoamMap; spray!: Spray; private worker!: Worker; private latest = 0; private pending = false; private arrived = -1; private slots: ArrayBufferLike[] = []; private back: ArrayBuffer | undefined; private fallback = false; private fresh = false; private tNew = 0; private tOld = 0; private step: Extract<ToWorker, { t: 'step' }> = { t: 'step', time: 0, slot: 0, light: true }; /** pictures of the light patterns that have come in since they were switched on; the first may still be an old one */ private lit = 2;
  private vp = new THREE.Matrix4(); private rotV = new THREE.Matrix4(); private lastCam = new THREE.Vector3(); private hasLast = false; private look!: WaterLook; private dir = new THREE.Vector3(); private tip = new THREE.Vector3(); private level: 0 | 1 | 2 = 2;
  private ready!: Promise<void>;

  async init(ctx: Ctx) {
    early.begin?.(ctx);
    this.look = WATER[ctx.map.id]; this.applyLook(ctx);
    this.worker = new Worker(new URL('../workers/fft.worker.ts', import.meta.url), { type: 'module' });
    // Both sides look at the same two blocks of memory where the page allows it, so ripples cost no garbage; otherwise blocks are posted and copied.
    this.fallback = !globalThis.crossOriginIsolated; const Mem = this.fallback ? ArrayBuffer : SharedArrayBuffer; this.slots = [new Mem(FIELD_BYTES), new Mem(FIELD_BYTES)];
    let done!: () => void; this.ready = new Promise((r) => { done = r; }); let got = 0;
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data; if (m.t === 'pattern') { fill(T.pattern, m.mips, PATTERN_N); return; }
      if (m.buf) { new Uint8Array(this.slots[m.slot]).set(new Uint8Array(m.buf)); this.back = m.buf; }
      if (got < 2) { this.latest = m.slot; this.tOld = this.tNew; this.tNew = m.time; if (++got === 2) { for (let i = 0; i < 2; i++) { const f = fieldViews(this.slots[i]); fill(T.a[i], f.a, FFT_N); fill(T.b[i], f.b, FFT_N); fill(T.c[i], f.c, CAUSTIC_N); } done(); } return; }
      this.arrived = m.time; this.pending = false;
    };
    const send = (m: ToWorker) => this.worker.postMessage(m);
    send({ t: 'init', seed: ctx.seed, wind: Math.atan2(-Math.cos(ctx.map.sea.dir), Math.sin(ctx.map.sea.dir)), shared: this.fallback ? null : this.slots as SharedArrayBuffer[] }); send({ t: 'step', time: 0, slot: 0, light: true }); send({ t: 'step', time: 0.034, slot: 1, light: true });
    await this.ready; this.fresh = true;
    this.make(ctx); this.spray = new Spray(ctx, this.foam, nP); ctx.scene.add(this.spray.mesh); await warm(ctx.renderer, () => { this.blend(ctx.renderer); this.foam.draw(ctx.renderer); }, { clean: 1 }); this.reset(ctx);
  }
  private applyLook(ctx: Ctx) {
    const l = this.look; U.absorb.value.set(...l.absorb); U.scatter.value.set(...l.scatter); U.sss.value.set(...l.sss); U.glow.value.set(...l.glow); U.foamTint.value.set(...l.foamTint); U.murk.value = l.murk; U.ripple.value.set(...l.ripple); U.gusts.value = l.gusts; U.whitecaps.value = l.whitecaps; U.caustics.value = l.caustics;
    U.plankton.value = (hash2(ctx.seed, 91) % 1000) / 1000 < l.plankton ? 1 : 0;
  }
  private make(ctx: Ctx) {
    const q = ctx.quality; this.level = q.water; this.made = [q.water, q.ssr, q.caustics, q.particles].join(); const foamy = `${ctx.map.id} ${q.water}`; if (foamy !== this.foamy) { this.foamy = foamy; this.foam?.dispose(); this.foam = new FoamMap(q.water === 0 ? 512 : 1024, nP, q.water === 0 ? 0 : this.look.whitecaps, q.water > 0, this.look.flow.streaks); }
    if (this.step.light !== q.caustics) { this.step.light = q.caustics; this.lit = q.caustics && this.mesh ? 0 : 2; U.light.value = 0; } if (this.lit >= 2) U.light.value = q.caustics ? 1 : 0;
    const geo = q.water === 0 ? buildGrid(170, 130, 50) : q.water === 1 ? buildGrid(260, 200, 70) : buildGrid(300, 240, 80), mat = buildMaterial(q.water, q.ssr, q.caustics, this.foam, this.look.flow.rapids > 0);
    if (this.mesh) { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.geometry = geo; this.mesh.material = mat; }
    else { this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'water'; this.mesh.matrixAutoUpdate = false; ctx.scene.add(this.mesh, this.floor); }
  }
  private made = ''; private foamy = '';
  setQuality(q: Quality, ctx: Ctx) { ctx.quality = q; const k = [q.water, q.ssr, q.caustics, q.particles].join(); if (k === this.made) return; this.make(ctx); this.spray.setQuality(q, this.foam); }
  reset(ctx: Ctx) { this.applyLook(ctx); this.foam.clear(); this.spray.clear(); this.hasLast = false; this.bare = true; }
  private bare = false;
  /** The boat did not start here: the wake of the last seconds is already on the water when a run becomes visible. Without it the white water, and at night its glow, would grow for four seconds in view. */
  private runUp(v: View, ctx: Ctx) {
    this.bare = false; const r = v.rider, path = ctx.sim.path, x = r.pos.x, z = r.pos.z, d = r.d, dt = v.dt, time = G.time.value, r0 = SEA.r0.value, u = x - path.centre(d), half = ctx.map.shore.half < 500 ? ctx.map.shore.half : 400, a = SEA.a.array, b = SEA.b.array, w = a.map((q: THREE.Vector4) => q.w); v.dt = 0.05;
    for (let i = 130; i > 0; i--) {
      const t = i * 0.05, back = t * v.speed; r.d = d - back; r.pos.x = path.centre(r.d) + u; r.pos.z = z + back; SEA.r0.value = r0 - back; G.time.value = time - t; for (let k = 0; k < a.length; k++) a[k].w = w[k] + b[k].z * t;
      setFlow(this.look.flow, half, ctx.map.sea.dir, v.time - t); this.foam.update(v, ctx);
    }
    r.d = d; r.pos.x = x; r.pos.z = z; v.dt = dt; G.time.value = time; SEA.r0.value = r0; for (let k = 0; k < a.length; k++) a[k].w = w[k]; setFlow(this.look.flow, half, ctx.map.sea.dir, v.time);
  }
  /** Glowing plankton tonight or not, for menus and photo mode. */
  setPlankton(v: number) { U.plankton.value = v; }
  get plankton(): number { return U.plankton.value; }

  update(v: View, ctx: Ctx) {
    const cam = ctx.camera, c = cam.position, ox = c.x, oz = c.z; updateSea(ox, oz, v.boat.d); U.camY.value = c.y;
    cam.getWorldDirection(this.dir); const l = Math.hypot(this.dir.x, this.dir.z) || 1; U.yaw.value.set(-this.dir.z / l, this.dir.x / l);
    this.sight(ctx, l); U.offA.value.set((ox / TILE[0].size) % 1, (oz / TILE[0].size) % 1); U.offB.value.set(((ox * ROT[0] - oz * ROT[1]) / TILE[1].size) % 1, ((ox * ROT[1] + oz * ROT[0]) / TILE[1].size) % 1); U.offP.value.set(ox, oz);
    U.pix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(400, ctx.renderer.domElement.height * ctx.quality.scale);
    // motion vectors, measured from the camera so they stay exact far down the river
    this.rotV.copy(cam.matrixWorld).setPosition(0, 0, 0).invert(); this.vp.multiplyMatrices(cam.projectionMatrix, this.rotV); MOTION.old.value.copy(this.hasLast ? MOTION.now.value : this.vp); MOTION.now.value.copy(this.vp);
    MOTION.cam.value.copy(c); if (this.hasLast) MOTION.cam.value.sub(this.lastCam); else MOTION.cam.value.set(0, 0, 0); this.lastCam.copy(c); this.hasLast = true;
    setFlow(this.look.flow, ctx.map.shore.half < 500 ? ctx.map.shore.half : 400, ctx.map.sea.dir, v.time); this.shadows(v, ox, oz, ctx.sim.cls === 'heavy');
    U.board.value.set(v.rider.pos.x - ox, v.rider.pos.z - oz, v.rider.mode === 'water' && !ctx.sim.foil ? 0.07 : 0); this.ripples(v); this.blend(ctx.renderer); if (this.bare) this.runUp(v, ctx); this.foam.slow = shared.HEAT.rest; this.foam.update(v, ctx); this.spray.update(v, ctx);
  }
  /** Leaves out the part of the grid behind the camera when no corner of the picture looks there, and sets the dark floor. */
  private sight(ctx: Ctx, l: number) {
    const cam = ctx.camera, g = this.mesh.geometry, c = this.corner; let all = false;
    for (let i = 0; i < 4; i++) { c.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0.5).applyMatrix4(cam.projectionMatrixInverse).transformDirection(cam.matrixWorld); const f = (c.x * this.dir.x + c.z * this.dir.z) / l, s = Math.abs(c.x * this.dir.z - c.z * this.dir.x) / l; if (f <= 0 || s > f * 1.45) all = true; }
    g.setDrawRange(0, all ? Infinity : g.userData.front);
    const a = this.look.absorb, b = SEA.b.array; let t = 0.15 + (G.wakeH.value as number) * 0.3; for (let i = 0; i < b.length; i++) t += b[i].x; U.floor.value.set(3.4 / (0.8 * Math.max(0.01, Math.min(a[0], a[1], a[2]))), t); this.floor.visible = cam.position.y > t;
  }
  private shadows(v: View, ox: number, oz: number, big: boolean) {
    const half = big ? 0.5 : 0.62; U.rideWide.value = big ? 0.62 : 0.2;
    const L = G.sunDir.value as THREE.Vector3, r = v.rider, k = -1 / Math.max(L.y, 0.14), sx = L.x * k, sz = L.z * k, p = this.tip, w = r.waterY; U.throwBy.value.set(sx, sz);
    U.shipAt.value.set(v.boat.pos.x - ox, v.boat.pos.z - oz, Math.cos(v.boat.yaw), Math.sin(v.boat.yaw)); U.riderAt.value.set(r.pos.x - ox, r.pos.z - oz);
    this.cast(r, 0, 0.1, 0, w, sx, sz, ox, oz); const ax = p.x, az = p.z; this.cast(r, 0, 1.72 - 0.45 * r.crouch, 0, w, sx, sz, ox, oz); U.bodyShade.value.set(ax, az, p.x, p.z);
    this.cast(r, 0, 0, half, w, sx, sz, ox, oz); const bx = p.x, bz = p.z; this.cast(r, 0, 0, -half, w, sx, sz, ox, oz); U.boardShade.value.set(bx, bz, p.x, p.z); U.shadeSoft.value = 0.06 + Math.min(0.3, Math.max(0, r.pos.y - w) * 0.05);
  }
  /** Where a point of the rider throws its shadow. */
  private cast(r: View['rider'], x: number, y: number, z: number, w: number, sx: number, sz: number, ox: number, oz: number) { const p = this.tip.set(x, y, z).applyQuaternion(r.quat).add(r.pos), q = Math.max(0, p.y - w); p.x += sx * q - ox; p.z += sz * q - oz; }
  private blend(R: THREE.WebGPURenderer) {
    let l = 0; const b = SEA.b.array, a = SEA.a.array; for (let i = 4; i < b.length; i++) l += (b[i].x * a[i].z) ** 2 * 0.5; U.chopLost.value = l;
    const t = R.getRenderTarget(), m = R.getMRT(); R.setMRT(null); R.setRenderTarget(mixRT); mixQuad.render(R); R.setRenderTarget(t); R.setMRT(m);
  }
  private ripples(v: View) {
    const t = v.time;
    // Show the newest field fully before replacing the older one, so nothing ever jumps.
    let k = this.tNew > this.tOld ? (t - 0.05 - this.tOld) / (this.tNew - this.tOld) : 1; if (this.fresh) { k = 1; this.fresh = false; }
    if (k >= 1) {
      k = 1;
      if (this.arrived >= 0) { const o = this.latest ^ 1; T.a[o].needsUpdate = T.b[o].needsUpdate = true; if (this.step.light) { T.c[o].needsUpdate = true; if (this.lit < 3 && ++this.lit === 3) U.light.value = 1; } this.latest = o; this.tOld = Math.max(this.tNew, t - 0.09); this.tNew = this.arrived; this.arrived = -1; k = Math.min(1, Math.max(0, (t - 0.05 - this.tOld) / Math.max(0.001, this.tNew - this.tOld))); }
      else if (!this.pending) { this.pending = true; const s = this.step; s.time = Math.max(t, this.tNew + 0.02); s.slot = this.latest ^ 1; if (this.back) { s.buf = this.back; this.back = undefined; this.worker.postMessage(s, [s.buf]); s.buf = undefined; } else this.worker.postMessage(s); }
    }
    U.blend.value = this.latest ? k : 1 - k;
  }
  onEvent(e: SimEvent, v: View, ctx: Ctx) { this.spray.onEvent(e, v, ctx); }
  dispose() { this.worker.terminate(); this.floor.removeFromParent(); this.floor.geometry.dispose(); (this.floor.material as THREE.Material).dispose(); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.foam.dispose(); this.spray.dispose(); }

  /** Draws the shader's own height at random points into a small target and compares with the simulation. Largest error in metres. */
  async checkSea(ctx: Ctx, n = 256): Promise<{ max: number; mean: number; n: number }> {
    const W = 16, pts = new Float32Array(W * W * 4), sim = ctx.sim, ox = SEA.origin.value.x, oz = SEA.origin.value.y; updateSea(ox, oz, sim.bd); /* the picture smooths the boat between steps, the test must not */ for (let i = 0; i < W * W; i++) { pts[i * 4] = sim.x + (Math.random() - 0.5) * 34 - ox; pts[i * 4 + 1] = -(sim.bd - 5 - Math.random() * 45) - oz; }
    const t = new THREE.DataTexture(pts, W, W, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const m = new THREE.NodeMaterial(), uv = (TSL as N).uv;
    m.fragmentNode = Fn(() => { const s = surfaceAt((texture(t).sample(uv()) as N).xy); return vec4(s.X, s.y, 1); })(); const q = new THREE.QuadMesh(m), rt = new THREE.RenderTarget(W, W, { type: THREE.FloatType, depthBuffer: false }), R = ctx.renderer;
    R.setRenderTarget(rt); q.render(R); R.setRenderTarget(null); const o = (await R.readRenderTargetPixelsAsync(rt, 0, 0, W, W)) as Float32Array; let mx = 0, sum = 0, c = 0;
    for (let i = 0; i < W * W && c < n; i++, c++) { const d = Math.abs(o[i * 4 + 2] - ctx.waterY(o[i * 4] + ox, o[i * 4 + 1] + oz)); mx = Math.max(mx, d); sum += d; } rt.dispose(); t.dispose(); m.dispose(); return { max: mx, mean: sum / c, n: c };
  }
}
