# Redrock Run: layered sandstone.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('redrock.bin'); B = [(.5, .17, .08), (.62, .26, .12), (.42, .12, .06), (.72, .4, .22), (.56, .2, .09), (.8, .55, .36), (.36, .1, .055)]
def ledges(bm, seed, amt=.12, f=3.2):  # hard and soft beds weather differently
    for v in bm.verts:
        c = v.co; z = c.z * f + fbm(c, .5, 3, seed) * .8; k = (n3((0, 0, math.floor(z)), 1.7, seed) * .5 + (z % 1) ** 4 * -.5) * amt; r = Vector((c.x, c.y, 0)); l = r.length
        if l > .05: v.co += r / l * k * min(1, l * 1.5)
    return bm
for i in range(3):
    m = Model(f'solid_boulder_{i}'); s = (1.75, 1.6, 1.55)[i]; m.add(ledges(rock(i * 9 + 2, s, s * .95, 1.6, 5, 16, .72, .1, 1.2), i, .16, 3.5), 'redrock', B[1], paint=strata(B, i), jit=0)
    m.add(ledges(rock(i + 30, .7, .6, .55, 4), i, .08), 'redrock', B[0], paint=strata(B, i + 4), at=((-1, 1, .8)[i], (.9, -.9, 1)[i], .05), jit=0); waterline(m, .05, (.12, .045, .025), .3, .8); P.add(m, (1, .12), tri=True, ao=1.6)
for i in range(3):  # hoodoos
    m = Model(f'solid_pillar_{i}'); r = random.Random(i + 3); prof = [(1.45, -4), (1.5, -1), (1.45, 0)]; z = 0
    while z < 7.4: z += r.uniform(.35, .8); prof.append((r.uniform(.72, 1.22) * (1.05 - z * .035), z))
    prof += [(1.35, 8.0), (1.42, 8.5), (1.1, 9.0), (.4, 9.2), (0, 9.2)]
    bm = lathe(smooth_profile(prof, 7), 56, False, .13, i * 4)
    for v in bm.verts: c = v.co; o = .3 * math.sin(c.z * .5 + i * 2) * min(1, max(0, c.z / 3)); v.co += Vector((o * .5, o * .3, 0)); k = 1 - .14 * max(0, math.sin(math.atan2(c.y, c.x) * 3 + i + c.z * .2)) ** 2; v.co.x *= k; v.co.y *= k
    m.add(ledges(bm, i, .3, 2.6), 'redrock', B[1], paint=strata(B, i + 9), jit=0)
    for k in range(4): m.add(rock(k + i * 5, .5, .45, .4, 3), 'redrock', B[k], paint=strata(B, i), at=(math.cos(k * 1.7) * 1.25, math.sin(k * 1.7) * 1.25, 0), jit=0)
    waterline(m, .1, (.12, .045, .025), .4, .8); P.add(m, (1, .14), tri=True, ao=2)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):
        R.seed(var); m = Model(f'ramp_rockramp_{size}{var}'); sd = var * 5 + 2; col = strata(B, var + 11)
        def top(c, col=col): g = fbm(c, 1.5, 4, sd); return ((.9, .62, .3) if chevron(c, L, W) and g > -.25 else (WHITE if c.y / L > .455 and g > -.3 else col(c + Vector((0, 0, c.y * .3 + g * .4)))[0]),)
        nx, ny = 34, 56
        m.add(surf(lambda u, v: ((u - .5) * W, (v - .5) * L, rampz((v - .5) * L, L, h) - .02 * max(0, abs(u - .5) * 2 - .9) * 10 - .006 * abs(fbm((u * W * 2, v * L * 2, 0), 1.5, 3, sd))), nx, ny), 'redrock', B[3], paint=top, jit=0)
        def flank(sx):  # broken bedding planes dropping into the water
            def f(u, v): y = (v - .5) * L; z1 = rampz(y, L, h) - .02; z = z1 * (1 - u) - 1.8 * u; b = math.floor(z * 3.4 + fbm((0, y, 0), .6, 2, sd)); k = .1 + .22 * abs(n3((b * 3.3, y * .9, sx), 1, sd)) + .1 * abs(fbm((sx, y, z), 2, 3, sd)); return (sx * (W / 2 + (k if u > .03 else 0) + .25 * u), y, z)
            return surf(f if sx < 0 else (lambda u, v: f(u, 1 - v)), 26, ny)
        for sx in (-1, 1): m.add(flank(sx), 'redrock', B[0], paint=col, jit=0)
        def back(u, v): x = (u - .5) * (W + .3); z = h * (1 - v) - 1.8 * v - .02; b = math.floor(z * 3.4); return (x, L / 2 - (0 if v < .03 else .05 + .3 * abs(n3((x * .9, b * 2.1, 5), 1, sd)) * -1 + .0), z)
        m.add(surf(lambda u, v: back(1 - u, 1 - v), 30, 24), 'redrock', B[0], paint=col, jit=0)
        for k in range(9): a = R.choice((-1, 1)); y = R.uniform(-.25, .5) * L; m.add(rock(k + var * 9, .45, .4, .35, 3), 'redrock', B[k % 7], paint=col, at=(a * (W / 2 + R.uniform(.25, .5)), y, R.uniform(-.1, .1)), jit=0)
        for sx in (-1, 1): lantern(m, (sx * (W / 2 + .12), L * .47, h - .04), 1.5)
        waterline(m, .04, (.12, .045, .025), .25, .8); P.add(m, (1, .18), tri=True, ao=1.6)
for var in range(3):
    m = Model(f'rail_archrail_m{var}'); L = 4; sd = var * 3 + 1; col = strata(B, var + 20)
    def fin(u, v):  # a stone fin with a wind-cut window under it
        y = (v - .5) * L; a = u * 2 * pi; e = min(1, (L / 2 - abs(y)) * 1.6); win = .85 * math.exp(-(y / 1.15) ** 4); zt, zb = 0, -.34 - (1 - win / .85) * 3.4; c, s = math.cos(a), math.sin(a); z = (zt + zb) / 2 + (zt - zb) / 2 * math.copysign(abs(s) ** .35, s); w = .24 + .22 * min(1, max(0, -z - .1) / 1.2) + .1 * e * fbm((c, y, z), 1.6, 3, sd) * (z < -.06); return (math.copysign(abs(c) ** .5, c) * w, y, z)
    m.add(surf(fin, 28, 40, True), 'redrock', B[1], paint=lambda c, col=col: ((.86, .55, .32),) if c.z > -.015 else col(c), jit=0); P.add(m, (1, .25), tri=True)
m = Model('rail_archrail_e0'); m.add(rock(4, .42, .4, .3, 4, 12, .75, .08), 'redrock', B[0], paint=strata(B, 3), at=(0, .12, -.31), jit=0); P.add(m, (1, .3), tri=True)
m = Model('item_redrock')  # ammonite
def am(u, v): t = v * 3.3 * 2 * pi; g = math.exp(-.13 * (3.3 * 2 * pi - t)); a = u * 2 * pi; r = .15 * g * (1 + .09 * math.cos(t * 13)); c = .33 * g; return ((c + r * math.cos(a)) * math.cos(t), r * 1.05 * math.sin(a), (c + r * math.cos(a)) * math.sin(t))
m.add(surf(am, 16, 230, True), 'steel', (.85, .5, .2), jit=0, rough=1.3, emis=.05, paint=lambda c: ((1, .55, .2) if math.sin(math.atan2(c.z, c.x) * 13) > -.2 else (.3, .75, .6),)); P.add(m, (1, .4))
P.save()
