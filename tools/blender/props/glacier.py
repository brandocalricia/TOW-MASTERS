# Glacier Fjord: ice, snow and dark wet rock.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('glacier.bin'); SNOW, ICE, DEEP = (.86, .9, .94), (.42, .68, .8), (.06, .32, .46)
def ice(c, n=None): g = fbm(c, 1.2, 4, 3); k = min(1, max(0, .5 + g * 1.4)); return tuple(a * k + b * (1 - k) for a, b in zip(ICE, DEEP))
def frost(m, z0=.25, amt=.45):
    m.bm.normal_update()
    for v in m.bm.verts:
        a = v.normal.z + .35 * fbm(v.co, 2, 3, 1) - amt; k = min(1, max(0, a * 6)) if v.co.z > z0 else 0; c = v[m.col]; v[m.col] = (*(c[i] * (1 - k) + SNOW[i] * k for i in range(3)), 1); q = v[m.mat]; v[m.mat] = (q.x, q.y, q.z, q.w * (1 - k) + 1.1 * k)
for i in range(3):
    m = Model(f'solid_iceberg_{i}'); r = random.Random(i * 5 + 1); bm = rock(i * 11 + 4, (2.2, 1.9, 2.1)[i], (1.9, 2.2, 2.0)[i], 2.5, 5, 15, .62, .06, 1.1)
    for v in bm.verts: c = v.co; lean = max(0, c.z) * (.18, -.14, .1)[i]; pk = max(0, 1 - math.hypot(c.x - .4 * (i - 1), c.y) / 1.5); c.x += lean; c.z = c.z * (1 + .35 * pk) if c.z > 0 else c.z * .7; und = math.exp(-((c.z - .12) / .16) ** 2) * .1; c.x *= 1 - und; c.y *= 1 - und
    m.add(bm, 'snow', ICE, paint=lambda c: (ice(c),), jit=0, rough=.45); m.add(rock(i + 50, .8, .7, 1.3, 4, 12, .6, .06), 'snow', ICE, paint=lambda c: (ice(c),), at=((1.2, -1.2, 1)[i], (.9, .8, -1)[i], -.05), jit=0, rough=.45); frost(m); P.add(m, (1, .15), tri=True, ao=1.8)
for i in range(3):
    m = Model(f'solid_icefloe_{i}'); rr = random.Random(i); poly = [(1.42 * (1 - .16 * rr.random()), 2 * pi * k / 11 + rr.uniform(-.16, .16)) for k in range(11)]
    def rad(a): a %= 2 * pi; ks = sorted((b % (2 * pi), r) for r, b in poly); ks = [(ks[-1][0] - 2 * pi, ks[-1][1])] + ks + [(ks[0][0] + 2 * pi, ks[0][1])]; j = max(n for n in range(len(ks)) if ks[n][0] <= a); j = min(j, len(ks) - 2); t = (a - ks[j][0]) / (ks[j + 1][0] - ks[j][0]); p0, p1 = [Vector((math.cos(b) * r, math.sin(b) * r)) for b, r in (ks[j], ks[j + 1])]; return p0.lerp(p1, t).length
    prof = [(0, .3), (.3, .31), (.6, .3), (.88, .3), (.95, .33), (1, .27), (1.01, .12), (.96, .0), (1.02, -.15), (.9, -.4), (.5, -.55), (0, -.58)]
    m.add(surf(lambda u, v: (lambda k, t: (math.cos(u * 2 * pi) * rad(u * 2 * pi) * (prof[k][0] * (1 - t) + prof[k + 1][0] * t), math.sin(u * 2 * pi) * rad(u * 2 * pi) * (prof[k][0] * (1 - t) + prof[k + 1][0] * t), (prof[k][1] * (1 - t) + prof[k + 1][1] * t) + .04 * fbm((math.cos(u * 6.283) * v * 2, math.sin(u * 6.283) * v * 2, 0), 1.4, 3, i)))(min(10, int(v * 11)), v * 11 - min(10, int(v * 11))), 66, 44, True), 'snow', ICE, paint=lambda c: (ice(c),), jit=0, rough=.5)
    for k in range(3): m.add(rock(k + i * 7, .3, .24, .24, 3, 10, .6), 'snow', ICE, at=(math.cos(k * 2.2 + i) * .8, math.sin(k * 2.2 + i) * .8, .32), paint=lambda c: (ice(c),), jit=0, rough=.5)
    frost(m, .2, .55); P.add(m, (1, .2), tri=True)
for i in range(3):
    m = Model(f'solid_rock_{i}'); m.add(rock(i * 3 + 70, 1.5, 1.4, 1.35, 5, 17, .7, .1), 'rock', (.09, .1, .115), at=(0, 0, -.05)); m.add(rock(i + 90, .6, .5, .5, 4), 'rock', (.08, .09, .1), at=(-.9, .8 - i * .7, 0)); frost(m, .45, .62); waterline(m, .05, (.03, .035, .04)); P.add(m, (1, .12), tri=True, ao=1.5)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):
        m = Model(f'ramp_ice_{size}{var}'); sd = var * 3 + 1; col = (.02, .2, .5) if var == 0 else (.6, .06, .03)
        def top(c):
            if c.y / L > .46: return (col,)
            g = fbm(c, .9, 4, sd); return (tuple(a * (.5 + g) + b * (.5 - g) for a, b in zip((.55, .78, .88), (.2, .5, .64))),)
        m.add(surf(lambda u, v: ((u - .5) * W, (v - .5) * L, rampz((v - .5) * L, L, h) - .15 * max(0, abs(u - .5) * 2 - .95)), 44, 84), 'snow', ICE, paint=top, jit=0, rough=.32)
        chevrons(m, L, W, h, 'plain', col, rough=.6)
        def flank(sx):
            def f(u, v): y = (v - .5) * L; z1 = rampz(y, L, h) - .01; z = z1 * (1 - u) - 1.5 * u; n = n3((y * 1.3, 0, sx), 1, sd); k = .3 * abs(((y * .8 + n * 1.2) % 1) - .5) + .12 * fbm((sx, y, z * .4), 1.6, 3, sd); return (sx * (W / 2 + (k + .1 * u if u > .02 else 0)), y, z)
            return surf(f if sx < 0 else (lambda u, v: f(u, 1 - v)), 14, 60)
        for sx in (-1, 1):
            m.add(flank(sx), 'snow', ICE, paint=lambda c: (ice(c),), jit=0, rough=.4)
            for k in range(9):  # wind lip of snow along the edge
                y = -L * .36 + k * L * .1; m.add(rock(k + var * 9, .24, L * .075, .15, 3, 6, .85, .12), 'snow', SNOW, at=(sx * (W / 2 + .1), y, rampz(y, L, h) + .0), jit=.03)
            m.add(tube([(sx * (W / 2 + .12), L * .48, h - .3), (sx * (W / 2 + .12), L * .48, h + .55)], .025, 8), 'plain', (.85, .2, .02)); beacon(m, h + .52, .06, (1, .5, .1), False, sx * (W / 2 + .12), L * .48)
        def back(u, v): x = (u - .5) * (W + .15); z = h * (1 - v) - 1.5 * v - .01; return (x, L / 2 + (0 if v < .03 else .28 * abs(((x * .9 + n3((x, 0, 1), 1, sd)) % 1) - .5) + .04), z)
        m.add(surf(lambda u, v: back(1 - u, 1 - v), 44, 12), 'snow', ICE, paint=lambda c: (ice(c),), jit=0, rough=.4)
        for k in range(16): x = -W / 2 + W * (k + .5) / 16; l = R.uniform(.15, .6); m.add(cyl(.045, l, 7, 0, r1=.004), 'snow', (.6, .82, .9), m=T(x, L / 2 + .06, h - .06) @ Rot(x=pi), rough=.25)
        P.add(m, (1, .18), tri=True, ao=1.6)
for var in range(3):
    m = Model(f'rail_icerail_m{var}'); L = 4; sd = var + 1
    def fin(u, v):
        y = (v - .5) * L; a = u * 2 * pi; win = math.exp(-(y / 1.25) ** 4); zb = -.3 - (1 - win) * 3.2; c, s = math.cos(a), math.sin(a); z = zb / 2 - zb / 2 * math.copysign(abs(s) ** .3, s); e = min(1, (L / 2 - abs(y)) * 2); w = .23 + .3 * min(1, max(0, -z - .15)) + .1 * e * fbm((c, y * 2, z * .5), 1.6, 3, sd) * (z < -.05); return (math.copysign(abs(c) ** .45, c) * w, y, z)
    m.add(surf(fin, 28, 44, True), 'snow', ICE, paint=lambda c: ((.62, .84, .92) if c.z > -.02 else ice(c),), jit=0, rough=.3)
    for k in range(9): y = R.uniform(-.95, .95); m.add(cyl(.04, R.uniform(.15, .5), 7, 0, r1=.004), 'snow', (.6, .82, .9), m=T(R.uniform(-.12, .12), y, -.27) @ Rot(x=pi), rough=.25)
    P.add(m, (1, .3), tri=True)
m = Model('rail_icerail_e0'); m.add(rock(9, .3, .36, .24, 4, 14, .7, .05), 'snow', ICE, at=(0, .1, -.25), paint=lambda c: (ice(c),), jit=0, rough=.3); m.add(cyl(.028, .5, 8, 0), 'plain', (.85, .2, .02), at=(.32, .1, -.35)); P.add(m, (1, .4), tri=True)
m = Model('item_glacier')  # ice crystal star
for i in range(6):
    A = Rot(y=i * pi / 3); m.add(cyl(.05, .56, 6, .0, r1=.035), 'steel', (.55, .85, 1), m=A, rough=.5, emis=.15, jit=0); m.add(cyl(.06, .14, 6, 0, r1=.0), 'steel', (.7, .92, 1), m=A @ T(0, 0, .55), rough=.4, emis=.25, jit=0)
    for z, l in ((.24, .2), (.4, .14)):
        for s in (-1, 1): m.add(cyl(.032, l, 6, 0, r1=.012), 'steel', (.6, .88, 1), m=A @ T(0, 0, z) @ Rot(y=s * 1.0), rough=.5, emis=.15, jit=0)
m.add(rock(3, .13, .1, .13, 2, 8, .7, 0), 'plain', (.5, .85, 1), emis=.8, jit=0); P.add(m, (1, .6)); P.save()
