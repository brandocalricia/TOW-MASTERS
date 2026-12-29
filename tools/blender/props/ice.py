# Glacier ice: broken facets at three sizes, layers of old snow, dirt lines, blue where it is fresh. Shared by the calving wall, bergs and floes.
from common import *
WEATHER, PALE, BLUE, DEEP, DIRT, SNOWC = (.66, .76, .84), (.80, .87, .92), (.24, .52, .76), (.04, .22, .52), (.30, .31, .32), (.88, .91, .95)
def sm(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
def h2(i, j, s=0): x = math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - math.floor(x)
def mix(a, b, k): return tuple(p * (1 - k) + q * k for p, q in zip(a, b))
def cells(a, b, seed=0):
    """Jittered cells: (distance to the border, cell i, cell j, offset from the middle a, b)."""
    ia, ib = math.floor(a), math.floor(b); best = [9, 0, 0, 0, 0]; second = 9
    for i in range(ia - 1, ia + 2):
        for j in range(ib - 1, ib + 2):
            da, db = a - i - .15 - .7 * h2(i, j, seed), b - j - .15 - .7 * h2(i, j, seed + 5); d = math.hypot(da, db)
            if d < best[0]: second = best[0]; best = [d, i, j, da, db]
            elif d < second: second = d
    return (second - best[0], *best[1:])
def scallop(a, b, seed=0, var=.5, tilt=.5):
    """Shell-shaped breaks: 0 on the sharp ridges between them, up to about 1 in their hollows. No steps, only creases."""
    ia, ib = math.floor(a), math.floor(b); best = 9
    for i in range(ia - 2, ia + 3):
        for j in range(ib - 2, ib + 3):
            da, db = a - i - .1 - .8 * h2(i, j, seed), b - j - .1 - .8 * h2(i, j, seed + 5); best = min(best, da * da + db * db + var * h2(i, j, seed + 7) + tilt * (da * (h2(i, j, seed + 8) - .5) + db * (h2(i, j, seed + 9) - .5)))
    return 1 - best
def layers(p, seed=0):
    """Old snow layers: (-1..1 light or dark, 0..1 dirt). They lie tilted and wavy, thicker below."""
    l = p[2] + .1 * p[1] - .06 * p[0] + 1.3 * fbm(p, .06, 3, seed + 2); a = noise.noise(Vector((l * .85, seed, 3))) + .6 * noise.noise(Vector((l * 2.1, 5, seed))); d = noise.noise(Vector((l * .42 + 11, 1.7, seed)))
    return max(-1, min(1, a * 1.7)), sm(.34, .5, d) * (.55 + .45 * noise.noise(Vector((p[0] * .3, p[1] * .3, p[2] * .3))))
def ice_colour(p, fresh, depth=0, seed=0):
    """fresh 0 = weathered outside, 1 = just broken; depth 0..1 = down in a crack."""
    a, d = layers(p, seed); g = .5 + .5 * fbm(p, .22, 3, seed + 9); c = mix(WEATHER, PALE, g); c = mix(c, BLUE, (.12 + .3 * max(0, -a)) * (1 - fresh)); f = mix(BLUE, DEEP, .35 + .4 * max(0, a) + .25 * g); f = mix(f, PALE, .55 * max(0, -a) ** 1.5)
    c = mix(c, f, fresh); c = mix(c, DEEP, depth * .85); return mix(c, DIRT, d * (.55 - .2 * fresh))
def paint_ice(m, fn, snow=.5, snow_from=2, rough=(1.0, .45)):
    """fn(co) -> (fresh, depth). Snow settles on what looks up."""
    m.bm.normal_update()
    for v in m.bm.verts:
        fresh, depth = fn(v); c = ice_colour(v.co, fresh, depth); k = sm(0, .25, v.normal.z + .3 * fbm(v.co, .5, 3, 1) - snow) * (v.co.z > snow_from) * (1 - fresh * .6); v[m.col] = (*mix(c, SNOWC, k), 1); q = v[m.mat]; v[m.mat] = (LAYERS.index('snow'), 0, .5, (rough[0] * (1 - fresh) + rough[1] * fresh) * (1 - k) + 1.1 * k)
