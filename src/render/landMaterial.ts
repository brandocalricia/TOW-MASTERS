// One terrain shader for every map: per-pixel mountain normals from the tiling field, five photo layers blended by slope, height and wetness.
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, float, mix, normalize, positionGeometry, positionPrevious, positionWorld, texture, transformNormalToView, uniform, varying, vec2, vec3, vec4, step as tslStep } from 'three/tsl';
import { G } from './shared.ts'; import { areaGlow } from './areaLight.ts'; import { A_MAX, TILE, TILE_ROT } from './landHeight.ts'; import type { Biome } from '../data/biomes.ts'; import means from '../data/land-means.json';
type N = any;
export interface LandTextures { col: THREE.DataArrayTexture; nrm: THREE.DataArrayTexture; macro: THREE.DataTexture; bands: THREE.DataTexture }
/** ease: where the vertices of fine and middle blocks start and finish sliding (metres, set from the view distance) */
export const landU = { camD: uniform(0), range: [170, 700, 1e9, 1536, 1e9], ease: [170, 700].map((r) => uniform(new THREE.Vector2(r * 0.72, r * 0.97))) };
/** Smoothstep that may run either way (shader languages leave a > b undefined). */
export const soft = (a: N, b: N, x: N): N => { const lo: N = float(a), t: N = float(x).sub(lo).div(float(b).sub(lo)).clamp(0, 1); return t.mul(t).mul(float(3).sub(t.mul(2))); };
const S = texture as N, at = attribute as N, sst = soft;

/** Coloured rock beds for canyon walls: 256 steps over 340 m of height. */
export function bandTexture(): THREE.DataTexture {
  const px = new Uint8Array(256 * 4), pal = [[150, 62, 34], [178, 84, 46], [122, 46, 30], [205, 122, 74], [160, 70, 40], [222, 164, 116], [140, 56, 36], [190, 98, 56], [112, 44, 34], [212, 138, 92]]; let c = 0, left = 0, s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 256; i++) { if (left-- <= 0) { c = Math.floor(r() * pal.length); left = 1 + Math.floor(r() * r() * 12); } const k = 0.88 + r() * 0.24; for (let j = 0; j < 3; j++) px[i * 4 + j] = Math.min(255, pal[c][j] * k); px[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(px, 1, 256, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** kind picks the distance at which vertices slide onto the next coarser grid. caustics(worldPos) may return light to add on the bed. */
export function landMaterial(b: Biome, tx: LandTextures, kind: number, caustics?: (p: N, much?: N) => N): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), L = b.layers!, cheap = kind >= 2, land_near = b.land === 'islets' ? 22 : 70, R = landU.range[kind], ease = landU.ease[kind] as N, from: N = ease ? ease.x : float(R * 0.72), to: N = ease ? ease.y : float(R * 0.97);
  m.userData.worldStatic = true;
  m.positionNode = Fn(() => {
    if (R > 1e8) return positionGeometry;
    const k = sst(from, to, (positionGeometry as N).z.negate().sub(landU.camD).abs()), p = mix(positionGeometry as N, at('morph', 'vec3'), k); (positionPrevious as N).assign(p); return p;
  })();
  const P = positionWorld as N, n0: N = varying(at('nrm', 'vec4')), aux: N = varying(at('aux', 'vec4')), dist: N = P.sub(cameraPosition).length();
  const c = Math.cos(TILE_ROT), s = Math.sin(TILE_ROT), muv: N = vec2(P.x.mul(c).sub(P.z.mul(s)), P.x.mul(s).add(P.z.mul(c))).div(TILE);
  const macro: N = S(tx.macro, muv).toVar(), d1: N = S(tx.macro, muv.mul(9.7).add(0.31)).toVar(), d2: N = S(tx.macro, muv.mul(53.3).add(0.17)).toVar(), d3: N = b.land === 'ice' || b.land === 'quay' || b.land === 'canyon' || b.land === 'ruins' || (cheap && !b.trees.length) ? d2 : S(tx.macro, muv.mul(cheap ? 131 : 187).add(0.63)).toVar(), A: N = n0.w.mul(A_MAX);
  const slopeOf = (g: N): N => vec3(g.x.mul(c).add(g.y.mul(s)).negate(), 0, g.x.mul(s).sub(g.y.mul(c)));
  const base: N = normalize(n0.xyz).toVar();
  const crag: N = A.mul(sst(0.05, 0.4, macro.xy.length().mul(A))).mul(0.42);
  const geo: N = normalize(base.add(slopeOf(macro).mul(base.y.mul(A))).add(slopeOf(d1).mul(crag)).add(slopeOf(d2).mul(crag.mul(0.6)))).toVar();
  const near: N = float(1).sub(sst(land_near, land_near * 6, dist)).toVar(), wob: N = d1.w.sub(0.35).add(d2.z.sub(0.8)).add(d3.w.sub(0.4).mul(0.5)).toVar();
  // blocks from the third level on are 200 m away or more: photo detail is smaller than a pixel there, so they skip it
  const layer = (i: number, uv: N): N => { if (cheap) return vec4(vec3(...L[i][2]).mul(d2.z.mul(0.5).add(0.56)), 0.5); const l = L[i], mean = (means as any)[l[0]] as number[], t = S(tx.col, uv).depth(i) as N, q: N = t.rgb.div(vec3(...(mean as [number, number, number]))), lum: N = q.dot(vec3(0.3, 0.55, 0.15)); return vec4(mix(vec3(lum), q, l[3]).mul(near.mul(0.85).add(0.15)).add(near.oneMinus().mul(0.85)).mul(vec3(...l[2])), t.a.mul(2).sub(1)); };
  const nor = (i: number, uv: N): N => { if (cheap) return vec3(0, 0, 0.85); const t = S(tx.nrm, uv).depth(i) as N; return vec3(t.rg.mul(2).sub(1), t.b); };
  const flat = (i: number) => P.xz.div(L[i][1]);
  // rock is projected from the two sides, so it never stretches down a face
  const ru = L[3][1], w2: N = geo.xz.abs().pow(4), wx: N = w2.x.div(w2.x.add(w2.y).add(1e-4)), ux: N = vec2(P.z, P.y.negate()).div(ru), uz: N = vec2(P.x, P.y.negate()).div(ru);
  // on Glacier the fifth layer is ice: the walls look it up in place of rock, and snow on high ground comes from the first layer
  const isIce = b.land === 'ice' && !cheap, iceIx: N = isIce ? aux.x.greaterThan(0.06).select(float(4), float(3)).toInt() : null, iceC = (q: N): N => { const t: N = S(tx.col, q).depth(iceIx), ix = (i: number): N => t.rgb.div(vec3(...((means as any)[L[i][0]] as [number, number, number]))), on: N = iceIx.equal(4); return vec4(on.select(ix(4), mix(vec3(ix(3).dot(vec3(0.3, 0.55, 0.15))), ix(3), L[3][3]).mul(near.mul(0.85).add(0.15)).add(near.oneMinus().mul(0.85)).mul(vec3(...L[3][2]))), t.a.mul(2).sub(1)); }, iceN = (q: N): N => { const t: N = S(tx.nrm, q).depth(iceIx); return vec3(t.rg.mul(2).sub(1), t.b); };
  let rockC: N = isIce ? mix(iceC(uz), iceC(ux), wx).toVar() : mix(layer(3, uz), layer(3, ux), wx).toVar(), rx = isIce ? iceN(ux) : nor(3, ux), rz = isIce ? iceN(uz) : nor(3, uz), rockN: N = cheap ? vec3(0) : mix(vec3(rz.x, rz.y, 0), vec3(0, rx.y, rx.x), wx), rockR: N = mix(rz.z, rx.z, wx);
  const g0: N = layer(0, flat(0)).toVar(), g1: N = layer(1, flat(1)), cap: N = b.land === 'ice' ? g0 : layer(4, flat(4)).toVar(), gn: N = nor(0, flat(0)), sn: N = nor(2, flat(2));
  let sh: N = layer(2, flat(2)).toVar();
  const steep: N = geo.y.oneMinus().add(wob.mul(0.1)).add(rockC.w.sub(0.5).mul(0.12).mul(near));
  const y: N = P.y, wRock: N = sst(b.rock[0], b.rock[1], steep).toVar(), wShore: N = sst(b.beach[1], b.beach[0], y.add(sh.w.sub(0.5).mul(0.5)).add(wob.mul(0.6))).toVar();
  const wAlt: N = sst(0.35, 0.6, d1.z.mul(0.55).add(macro.w.mul(0.35)).add(g0.w.mul(0.25)).sub(0.2)).toVar();
  const night: N = G.night;
  let col: N = mix(g0.rgb, g1.rgb, wAlt), rough: N = mix(gn.z, sn.z, wShore), tn: N = mix(gn.xy, sn.xy, wShore), extra: N = vec3(0);
  const land = b.land;
  if (land === 'canyon') {
    const wy: N = y.add(d1.w.mul(5)).add(d2.x.mul(900)), band: N = S(tx.bands, vec2(0.5, wy.div(340))).rgb, streak: N = S(tx.macro, vec2(P.x.add(P.z).mul(0.0021), y.mul(0.00011))).w;
    const tint: N = band.div(vec3(...L[3][2])), wall: N = rockC.rgb.mul(mix(vec3(1), tint, 0.72)).mul(mix(float(1), float(0.5), sst(0.45, 0.85, streak).mul(sst(6, 20, y))));
    rockC = vec4(wall, rockC.w).toVar(); const topc: N = cap.rgb.mul(mix(vec3(1), tint, 0.35)); col = mix(col, topc, sst(30, 60, y).mul(0.6));
  }
  if (land === 'islets') { const reef: N = aux.y.mul(sst(-0.3, -0.7, y)), hue: N = d2.w.add(d1.z), cc: N = cap.rgb.mul(mix(vec3(0.75, 0.6, 1.1), vec3(1.5, 0.9, 0.55), sst(0.9, 1.4, hue))).mul(mix(float(1), float(1.5), d2.z)); sh = vec4(mix(sh.rgb, cc, sst(0.25, 0.5, reef.add(sh.w.mul(0.2)))), sh.w).toVar(); }
  // no lawn: straw where it dries out, lush in the dips, bare soil and needles in between
  if (land === 'mountain' || land === 'ruins') {
    const dry: N = sst(0.32, 0.62, d2.w.mul(0.6).add(d3.w.mul(0.45))), bare: N = sst(0.12, 0.55, d3.x.add(d2.y.mul(0.7)).add(g0.w.mul(0.12)));
    col = col.mul(mix(vec3(0.66, 0.86, 0.62), land === 'mountain' ? vec3(1.75, 1.36, 1) : vec3(1.25, 1.12, 0.85), dry)); col = mix(col, vec3(0.072, 0.05, 0.03).mul(g0.w.mul(0.5).add(0.85)), bare.mul(0.75));
  }
  // the forest floor is dark; far away the crowns themselves take over
  const wood: N = !b.trees.length ? float(0) : aux.x.mul(sst(b.treeLine * 1.15, b.treeLine * 0.75, y.add(wob.mul(90))));
  col = col.mul(mix(float(1), float(0.6), wood));
  if (b.trees.length) col = mix(col, vec3(...b.forest).mul(cheap ? d3.w.mul(1.5).add(d2.w.mul(0.5)).add(0.2) : d2.w.mul(0.7).add(0.72)), wood.mul(sst(140, 620, dist)).mul(land === 'canyon' ? 0.35 : 0.92));
  col = mix(col, sh.rgb, wShore);
  // what the last high water left behind: a broken dark line of weed and twigs
  if (!cheap && (land === 'mountain' || land === 'islets')) { const at0 = land === 'islets' ? 0.75 : 0.62; col = mix(col, vec3(0.045, 0.034, 0.02), sst(0.2, 0, y.sub(at0).sub(d3.x.mul(0.07)).sub(d2.z.sub(0.8).mul(0.5)).abs()).mul(sst(0.5, 0.95, d3.w.mul(0.8).add(sh.w.mul(0.55)))).mul(near).mul(land === 'islets' ? 0.5 : 0.75)); }
  // washed-out gravel fans on high ground
  if (land === 'mountain') col = mix(col, vec3(...L[3][2]).mul(0.95).mul(g0.w.mul(0.5).add(0.75)), sst(0.45, 0.8, macro.w.add(wob.mul(0.3))).mul(sst(b.treeLine * 0.7, b.treeLine * 1.2, y)));
  col = mix(col, rockC.rgb, wRock); rough = mix(rough, rockR, wRock);
  let bump: N = mix(vec3(tn.x, 0, tn.y.negate()), rockN, wRock).mul(near); if (cheap && b.trees.length && land !== 'canyon') bump = vec3(d3.x, 0, d3.y).mul(wood.mul(1.1)); // crowns of a wood too far away for single trees
  if (b.cap[0] < 1e5) {
    const line: N = y.add(wob.mul(260 * Math.min(1, b.cap[0] / 300))).add(geo.z.mul(70 * Math.min(1, b.cap[0] / 300))), w: N = sst(b.cap[0], b.cap[0] + b.cap[1], line).mul(sst(b.cap[2] + 0.12, b.cap[2] - 0.06, steep)).toVar();
    col = mix(col, cap.rgb, w); rough = mix(rough, float(0.62), w); bump = mix(bump, bump.mul(0.35), w);
  }
  if (land === 'ice') {
    // old ice: squeezed layers of snow, pale and dull where the weather worked on it, blue in the hollows and fresh breaks, lines of dirt
    const ice: N = sst(0.03, 0.12, aux.x).mul(sst(0.12, 0.34, geo.y.oneMinus().add(rockC.w.sub(0.5).mul(0.25).mul(near)))).toVar(), lum: N = cheap ? vec3(d2.z.mul(0.4).add(0.68)) : rockC.rgb.mul(0.8).add(0.24), high: N = cheap ? float(0.5) : rockC.w, bed: N = y.add(P.x.mul(0.05)).sub(P.z.mul(0.07)).add(d1.w.mul(5)).add(macro.w.mul(9)).toVar();
    const beds: N = S(tx.macro, vec2(0.37, bed.mul(0.014))).toVar(), band: N = beds.w.sub(0.45).mul(2.6).clamp(-1, 1).toVar(), soil: N = sst(0.62, 0.95, S(tx.macro, vec2(0.13, bed.mul(0.0093))).w.add(d2.z.sub(0.8).mul(0.35))).mul(sst(46, 8, y).mul(0.6).add(0.25)).toVar();
    const fresh: N = sst(0.35, 1.15, macro.w.add(d1.w.sub(0.35)).add(d1.z.sub(0.8).mul(0.6))), hollow: N = sst(0.55, 0.05, high), deep: N = aux.y.mul(1.2).add(hollow.mul(0.4)).clamp(0, 1).toVar();
    const old: N = mix(mix(vec3(0.5, 0.66, 0.76), vec3(0.72, 0.82, 0.88), high), vec3(0.3, 0.52, 0.66), band.negate().max(0).mul(0.45).add(0.06)), torn: N = mix(vec3(0.3, 0.53, 0.68), vec3(0.58, 0.75, 0.84), band.max(0).mul(0.5).add(high.mul(0.4))), body: N = mix(mix(old, torn, fresh), vec3(0.05, 0.24, 0.42), deep.mul(0.6));
    col = mix(col, mix(body, vec3(0.24, 0.27, 0.29), soil.mul(0.55)).mul(lum), ice); rough = mix(rough, (cheap ? float(0.6) : rockR.add(0.05)).add(soil.mul(0.25)).sub(fresh.mul(0.12)), ice); extra = vec3(0.022, 0.062, 0.088).mul(ice).mul(deep.mul(0.45).add(0.3)).mul((G.sunColor as N).length().mul(0.16).add(0.03));
  }
  // under water: tint and light nets; above: a dark wet band
  const under: N = sst(0.05, -0.25, y), wetTop: N = land === 'quay' ? 0.9 : land === 'islets' ? 0.34 : 0.42, wet: N = sst(wetTop, wetTop * 0.35, y.add(wob.mul(0.35))).max(G.wet.mul(0.75)).toVar();
  col = col.mul(mix(vec3(1), vec3(...b.bedTint).mul(0.8), under.mul(sst(0, -5, y))));
  col = col.mul(mix(float(1), float(b.wetDark), wet)); rough = mix(rough, float(0.16), wet.mul(under.oneMinus()).mul(0.85));
  if (caustics) col = col.mul(caustics(P, under).mul(under).add(1));
  void night; void tslStep;
  m.colorNode = col; m.roughnessNode = rough.clamp(0.08, 1); m.metalnessNode = float(0);
  m.normalNode = transformNormalToView(normalize(geo.add(bump.mul(land === 'ice' ? aux.x.mul(0.5).add(0.75) : 0.8)))) as N;
  m.aoNode = mix(float(1), macro.z, A.div(500).clamp(0, 1)).mul(mix(float(1), rockC.w.mul(0.5).add(0.62).min(1), wRock.mul(near)));
  const lamp: N = cheap || land === 'none' ? null : areaGlow(col, geo); if (land === 'ice') m.emissiveNode = lamp ? extra.add(lamp) : extra; else if (lamp) m.emissiveNode = lamp;
  return m;
}
