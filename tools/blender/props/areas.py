# Hidden areas: small scenic pockets beside the route. x = metres outward from the pocket's centre (positive = away from the river),
# y = forward. The river-side edge is at x = -9. Parts painted with emission light up when the player finds the place.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from redrock_pal import B
def isle(m, layer, col, r=9, h=1.1, seed=1, paint=None, n=48, squash=.9, hole=0):
    def f(u, v):
        x, y = (u - .5) * 2.6 * r, (v - .5) * 2.6 * r; d = math.hypot(x, y / squash) / r * (1 + .14 * fbm((x * .15, y * .15, seed), 1, 3, seed)); z = h * (1 - max(0, d - .25) ** 2 * 1.9) + .22 * fbm((x * .4, y * .4, 0), 1, 4, seed) - (hole * math.exp(-(d * 2.4) ** 4) if hole else 0); return (x, y, max(z, -2.5) if d < .8 else max(z * (3.2 if z < 0 else 1) - 6 * smooth(1.05, 1.25, d), -9))  # dives under the bed all round, so its square edge never shows
    m.add(surf(f, n, n), layer, col, paint=paint, jit=0); return lambda x, y: f(x / 2.6 / r + .5, y / 2.6 / r + .5)[2]
def cabin(m, M, w=3.4, l=4.4, h=2.4, wall=(.2, .13, .08), roof=(.1, .1, .1), glow=(1, .6, .2)):
    for z in range(int(h / .28)): [m.add(tube([(sx * w / 2, -l / 2 - .2, .14 + z * .28), (sx * w / 2, l / 2 + .2, .14 + z * .28)], .145, 8), 'bark', wall, m=M) for sx in (-1, 1)]; [m.add(tube([(-w / 2 - .2, sy * l / 2, .14 + z * .28 + .02), (w / 2 + .2, sy * l / 2, .14 + z * .28 + .02)], .145, 8), 'bark', wall, m=M) for sy in (-1, 1)]
    for sx in (-1, 1): m.add(surf(lambda u, v, sx=sx: (sx * (u if sx > 0 else 1 - u) * (w / 2 + .6), (v - .5) * (l + 1.2), h + 1.25 - (u if sx > 0 else 1 - u) * 1.55), 6, 8, thick=.1), 'wood', roof, m=M)
    for sy in (-1, 1): m.add(prism([(-w / 2, h), (w / 2, h), (0, h + 1.1)], .12, 0), 'wood', wall, m=M @ T(0, sy * l / 2, 0) @ Rot(z=pi / 2)); m.add(box(.9, .1, .9, .02), 'plain', glow, m=M @ T(sy * .7, sy * (l / 2 + .13), 1.35), emis=.7, jit=0)
    for sx in (-1, 1): m.add(box(.1, 1.3, .9, .02), 'plain', glow, m=M @ T(sx * (w / 2 + .13), 0, 1.35), emis=.7, jit=0); [m.add(box(.14, .06, .95, .01, 1), 'wood', DARK, m=M @ T(sx * (w / 2 + .15), q, 1.35)) for q in (-.65, 0, .65)]
def pinetree(m, x, y, z, h=7, s=1):
    m.add(tube([(x, y, z - .5), (x + .1, y, z + h)], lambda t: .2 * s * (1 - t) + .02, 8), 'bark', (.14, .1, .07))
    for k in range(9): t = k / 9; r = (1 - t) * 1.9 * s + .2; zz = z + h * (.2 + .8 * t); m.add(lathe([(r, -.45), (r * .75, -.1), (r * .25, .55), (.02, .9)], 14, False, .5, k + x), 'lichen', (.03 + .02 * t, .075 + .03 * t, .025), at=(x, y, zz), jit=.2)
def strings(m, a, b, n, col, sag=1.2): c = curve(a, b, 20, sag / 4); m.add(tube(c, .018, 4), 'plain', (.03, .03, .03)); [lantern(m, tuple(Vector(a).lerp(Vector(b), (i + .5) / n) + Vector((0, 0, -sag * 4 * ((i + .5) / n) * (1 - (i + .5) / n) / 4 - .5))), 1.7, col[i % len(col)]) for i in range(n)]
def crystals(m, x, y, z, n, l, col, emis=.6, spread=.6, layer='plain'):
    for k in range(n): d = Vector((R.gauss(0, spread), R.gauss(0, spread), 1)).normalized(); q, _ = between((0, 0, 0), d); r = l * R.uniform(.07, .13); L = l * R.uniform(.5, 1.1); m.add(lathe([(r * .9, 0), (r, L * .75), (0, L)], 6), layer, tuple(c * R.uniform(.7, 1.2) for c in col), m=T(x + R.gauss(0, l * .15), y + R.gauss(0, l * .15), z) @ q, emis=emis, rough=.25, jit=0)
def palm(m, x, y, z, h=5):
    P0 = [(x + .9 * (t / 8) ** 2, y, z + h * t / 8) for t in range(9)]; m.add(tube(P0, lambda t: .17 * (1 - .4 * t), 10, True, .1, 6), 'bark', (.26, .2, .14)); e = Vector(P0[-1])
    for k in range(11): a = k * 2.4; d = Vector((math.cos(a), math.sin(a), 0)); m.add(surf(lambda u, v, d=d: e + d * (2.5 * v) + Vector((-d.y, d.x, 0)) * ((u - .5) * .75 * math.sin(pi * min(1, .1 + .9 * v)) ** .7) + Vector((0, 0, .9 * math.sin(v * 1.9) - 1.5 * v * v - abs(u - .5) * .35)), 4, 9, thick=.012), 'plain', (.1, .2, .04), jit=.2)
def smooth(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
def done(P, m, tri=False, r=.55): P.add(m, (r,), tri=tri, ao=2.5)
def guide(P, k):  # one of the six markers that lead round the headland into the pocket; its foot is at 0, the river side is -x
    m = Model('guide'); R.seed(11)
    if k == 'pine': m.add(tube([(0, 0, -2), (.05, 0, 1.2), (0, .03, 2.6)], .09, 9), 'bark', (.16, .11, .07)); m.add(tube([(0, 0, 2.3), (-.35, 0, 2.62), (-.7, 0, 2.6)], .045, 7), 'wood', DARK); lantern(m, (-.66, 0, 1.85), 2.5)
    if k == 'coral': [m.add(tube([(.1 * math.cos(a), .1 * math.sin(a), -2), (.03 * math.cos(a), .03 * math.sin(a), 1.6), (.2 * math.cos(a), .2 * math.sin(a), 2.5)], .05, 7), 'bark', (.32, .24, .13)) for a in (0, 2.1, 4.2)]; m.add(lathe(smooth_profile([(.16, 2.2), (.3, 2.45), (.26, 2.9), (.05, 3.15)], 5), 14), 'plain', (.1, .75, 1), emis=.9, jit=0)
    if k == 'redrock': [m.add(rock(i + 3, .62 - .09 * i, .58 - .08 * i, .26, 3, 12, .72), 'redrock', B[i % 7], at=(.05 * math.sin(i * 2), .05 * math.cos(i * 3), -.1 + i * .42)) for i in range(6)]; m.add(tube([(-.62 + .12 * abs(math.sin(t)), .34 * (1 - t / 13) * math.cos(t), .85 + .34 * (1 - t / 13) * math.sin(t)) for t in [i * .5 for i in range(24)]], .04, 6), 'plain', (1, .5, .1), emis=1, jit=0)
    if k == 'neon': m.add(tube([(0, 0, -3), (0, 0, 3.4)], .09, 8), 'steel', IRON); m.add(box(.1, 2.1, 1.1, .06), 'paintrust', (.06, .08, .11), at=(-.12, 0, 2.7)); m.add(tube([(-.22, -.8, 2.7), (-.22, .75, 2.7), (-.22, .3, 3.05), (-.22, .75, 2.7), (-.22, .3, 2.35)], .05, 7), 'plain', (1, .06, .5), emis=1, jit=0)
    if k == 'glacier': crystals(m, 0, 0, -.5, 7, 2.6, (.2, .7, 1), .8, .4); m.add(rock(3, .8, .7, .5, 3), 'snow', (.8, .88, .94), at=(.1, 0, -.1))
    if k == 'sunken': m.add(lathe(smooth_profile([(.5, -2), (.5, .2), (.38, .4), (.34, 1.6), (.36, 1.75), (.1, 1.72)], 4), 18), 'stone', (.5, .46, .38)); moss(m, .1, 3, (.08, .13, .03), .9, 2, .9); lantern(m, (0, 0, 1.72), 2.6, (.45, 1, .7))
    if k == 'storm': m.add(cyl(.6, .8, 16, .12), 'paintrust', (.6, .08, .04), at=(0, 0, .1)); m.add(tube([(0, 0, .4), (0, 0, 2.7)], .07, 8), 'steel', IRON); lantern(m, (0, 0, 2.5), 3, (1, .75, .35))
    P.add(m, (.8,), ao=1.2)
def pine():
    P = Pack('areas_pine.bin'); R.seed(4); m = Model('area0')  # Mill Pond
    z = isle(m, 'lichen', (.1, .15, .045), 9, 1.2, 3); M = T(1.5, 1, z(1.5, 1) - .1); cabin(m, M, 4, 5, 3.4, (.18, .13, .09), (.13, .07, .05)); m.add(box(1.1, 1.1, 2.6, .05), 'rock', (.2, .19, .18), m=M @ T(1, 1.4, 4.4))
    for k in range(6): m.add(rock(k, .7, .6, .5, 3), 'rock', (.22, .21, .2), at=(-4.5 + R.gauss(0, 1.5), -5 + k * 1.9, .3))
    for x, y in ((5, -5), (7, 0), (6, 5), (2, 7.5), (0, -7)): pinetree(m, x, y, z(x, y), R.uniform(5, 8.5))
    strings(m, (-5.5, -5, 3.2), (-1, 1, 4.6), 6, ((1, .62, .22),)); [m.add(tube([(x, y, -1), (x, y, h)], .08, 8), 'wood', DARK) for x, y, h in ((-5.5, -5, 3.3),)]; lantern(m, (-3.2, 4.5, 1.1), 3); done(P, m)
    m = Model('area0_spin')  # the water wheel, turning about x
    for s in (-1, 1): m.add(torus(2.3, .09, 40, 8), 'wood', (.16, .11, .07), at=(s * .55, 0, 0), rot=(0, pi / 2, 0)); m.add(torus(1.75, .06, 36, 6), 'wood', (.16, .11, .07), at=(s * .55, 0, 0), rot=(0, pi / 2, 0)); [m.add(tube([(s * .55, 0, 0), (s * .55, 2.3 * math.cos(k * pi / 6), 2.3 * math.sin(k * pi / 6))], .06, 6), 'wood', (.18, .12, .08)) for k in range(12)]
    for k in range(20): m.add(plank(.62, 1.2, .05, .01, 2), 'wood', (.2, .15, .1), m=Rot(x=k * pi / 10) @ T(0, 0, 2.05) @ Rot(z=pi / 2) @ Rot(y=pi / 2))
    m.add(cyl(.16, 2.6, 12, .02), 'wood', DARK, m=T(-1.3, 0, 0) @ Rot(y=pi / 2)); done(P, m)
    R.seed(6); m = Model('area1')  # Lantern Cove
    def rim(u, v): a = -1.9 + 3.8 * u; r = 7.5 + 5 * v + 1.0 * fbm((a * 2, v * 2, 0), 1, 4, 2); return (math.cos(a) * r - 1, math.sin(a) * r, -2.4 + 9.4 * min(1, v * 2.4) ** .7 * (1 - (abs(u - .5) * 2) ** 3) + fbm((a * 3, v * 5, 1), 1, 4, 5) * .9)
    m.add(surf(lambda u, v: rim(1 - u, v), 70, 30), 'rock', (.2, .19, .18), jit=0); moss(m, .5, 20, (.08, .13, .035), 1.1, 1, .5)
    for k in range(7): a = -1.5 + k * .5; pinetree(m, math.cos(a) * 11, math.sin(a) * 11, 5.5, 6)
    for k in range(6): a = -1.7 + k * .56; b = a + 1.3; strings(m, (math.cos(a) * 7 - 1, math.sin(a) * 7, 5 + k % 2), (math.cos(b) * 6.5 - 1, math.sin(b) * 6.5, 5.4 - k % 2), 6, ((1, .55, .16), (1, .3, .1), (.95, .75, .3)), 2.2)
    for k in range(18): x, y = R.uniform(-6, 4.5), R.uniform(-5.5, 5.5); m.add(cyl(.32, .06, 10, .01), 'wood', WOOD, at=(x, y, .0)); lantern(m, (x, y, .05), 1.9, ((1, .55, .16), (1, .35, .12))[k % 2])
    hx = 2.5; [m.add(plank(.24, 4.4, .05), 'wood', GREY, m=T(hx + k * .26, 0, .7)) for k in range(9)]; [m.add(tube([(x, y, -2), (x, y, 1.0)], .09, 8), 'wood', DARK) for x in (hx, hx + 2.1) for y in (-2, 2)]; cabin(m, T(6, 0, .8), 2.6, 3, 2); done(P, m); guide(P, 'pine'); P.save()
def coral():
    P = Pack('areas_coral.bin'); R.seed(2); SAND = (.72, .58, .4); m = Model('area0')  # Blue Hole
    z = isle(m, 'sand', SAND, 9.5, .75, 4, None, 60, 1, 4.5)
    for k in range(40): a = R.uniform(0, 2 * pi); r = R.uniform(3.4, 5); m.add(rock(k, .4, .4, .4, 2, 9, .75, .5, 3), 'barnacle', R.choice(((.8, .25, .3), (.85, .5, .15), (.5, .25, .6), (.2, .5, .5))), at=(math.cos(a) * r, math.sin(a) * r, R.uniform(-.7, .3)))
    for k in range(26): a = k * .8; r = 2.9 + .5 * math.sin(k * 3); crystals(m, math.cos(a) * r, math.sin(a) * r, -1.0, 2, 1.6, (.05, .65, 1), .8, .3)
    m.add(cyl(3.3, .04, 48, 0), 'plain', (.02, .32, .8), at=(0, 0, .02), emis=.35, rough=.1, jit=0); [palm(m, x, y, z(x, y), R.uniform(4, 6)) for x, y in ((6.5, 2), (6, -3.5), (3.5, 6.5), (-1, -7.2), (7.4, .2))]; done(P, m)
    R.seed(5); m = Model('area1')  # Shipwreck Lagoon
    z = isle(m, 'sand', SAND, 10, .8, 9, None, 50, .85)
    def hu(u, v): t = v; a = u * pi; w = 2.6 * min(1, (1 - t) * 3) ** .6 * min(1, .7 + t * 1.5); d = 3.2 + .8 * (2 * t - 1) ** 2; return (math.cos(a) * w, -7 + 14 * t, 1.6 + .8 * (2 * t - 1) ** 2 - math.sin(a) ** .75 * d)
    W = T(2.2, .5, 2.1) @ Rot(.13, -.38, .45)  # heeled over, broken back to the sea, masts still up
    for i in range(12):  # long strakes, some sprung loose, a hole torn in the side
        j = R.randint(-3, 0)
        while j < 28:
            n = R.randint(5, 9); a0, a1 = max(j, 0) / 28 + .004, min(j + n, 28) / 28 - .004; j += n
            if a1 - a0 < .05 or R.random() < .12 or (1 < i < 6 and .3 < (a0 + a1) / 2 < .52): continue
            lift = R.choice((0, 0, 0, .14)); m.add(surf(lambda u, v, i=i, a0=a0, a1=a1, lift=lift: Vector(hu((i + .04 + .92 * u) / 12, a0 + (a1 - a0) * v)) * (1 + lift * .3 * v * v), 2, 7, thick=.07), 'wood', tuple(c * R.uniform(.65, 1.25) for c in (.24, .17, .11)), m=W)
    for q in (0, 1): m.add(tube([Vector(hu(q, k / 28)) + Vector((0, 0, .06)) for k in range(29)], .13, 7), 'wood', (.3, .21, .12), m=W)
    m.add(tube([Vector(hu(.5, k / 28)) * 1.03 for k in range(29)], .17, 7), 'wood', DARK, m=W); m.add(tube([(0, 6.6, 1.9), (0, 8.8, 3), (0, 11, 3.6)], lambda t: .17 * (1 - .5 * t), 8), 'wood', (.25, .18, .12), m=W)
    for k in range(9): m.add(plank(.42, 4.4 - .3 * abs(k - 4), .07, .02, 2), 'wood', GREY, m=W @ T(0, -6.2 + k * .46, 1.5) @ Rot(z=pi / 2))  # what is left of the deck
    for j in range(0, 29, 2): m.add(tube([Vector(hu(i / 14, j / 28)) * .97 for i in range(15)], .1, 6), 'wood', DARK, m=W)
    for y, h in ((-2.6, 9.5), (3, 7)): m.add(tube([(0, y, -1), (.2, y, h)], .2, 9), 'wood', (.25, .18, .12), m=W); m.add(tube([(-2.6, y, h * .75), (2.6, y, h * .8)], .1, 7), 'wood', (.25, .18, .12), m=W); m.add(surf(lambda u, v, y=y, h=h: ((u - .5) * 4.6, y + .4 * math.sin(v * 3), h * .74 - 2.2 * v * (1 - .5 * max(0, fbm((u * 4, y, 0), 1, 3)))), 14, 8, thick=.015), 'plain', (.5, .45, .36), m=W)
    m.add(box(1.0, .65, .5, .04), 'wood', (.25, .13, .06), at=(-3.6, -3, z(-3.6, -3) + .25)); [m.add(cyl(.09, .02, 10, .004), 'steel', (1, .62, .13), m=T(-3.6 + R.gauss(0, .6), -3 + R.gauss(0, .5), z(-3.6, -3) + R.uniform(.02, .7)) @ Rot(R.random(), R.random(), 0), emis=.35, jit=0) for _ in range(70)]
    [palm(m, x, y, z(x, y), R.uniform(4, 6)) for x, y in ((7, 5), (7.5, -4), (-2, 7.5))]; lantern(m, (-2.4, -4.4, z(-2.4, -4.4)), 3); done(P, m); guide(P, 'coral'); P.save()
def redrock():
    P = Pack('areas_redrock.bin'); R.seed(3); col = strata(B, 8); GL = ((1, .55, .15), (.95, .85, .6), (.3, .9, .8)); m = Model('area0')  # Painted Cave
    big = lambda c: col(Vector((c.x * .25, c.y * .12, c.z * .33 + .02 * c.y)))
    A0, A1 = -.32, pi + .32
    def face(f, toward, nu, nv, **k):  # shows the side that looks along `toward`
        p = Vector(f(.5, .5)); n = (Vector(f(.51, .5)) - p).cross(Vector(f(.5, .51)) - p); g = f if n.dot(Vector(toward)) > 0 else (lambda u, v: f(1 - u, v)); m.add(surf(g, nu, nv), 'redrock', B[1], jit=0, **k)
    def rim(a): return 1 + .13 * fbm((math.cos(a) * 1.7, math.sin(a) * 1.7, 3), 1, 3, 4)
    def crag(u, v):  # thick rock round the mouth, running back into the canyon wall
        a = A0 + (A1 - A0) * u; q = v ** .8; w = rim(a) * (1 - q) + (1 + .2 * fbm((math.cos(a) * 1.3, math.sin(a) * 1.3, 9), 1, 3, 7)) * q; y, z = math.cos(a) * (4.7 + 12.3 * q) * w, math.sin(a) * (6.2 + 12.5 * q) * w; x = -6.3 - 1.5 * math.sin(pi * min(1, v * 2.2)) * (v < .455) + 21 * v ** 2.3
        e = smooth(0, .1, v); b = z * .75 + fbm((x * .1, y * .1, z * .1), 1, 3, 3) * 2.4; d = e * (.7 * n3((math.floor(b) * 5.3, y * .12, 1), 1) + .45 * (b % 1) ** 3 + 1.5 * fbm((x * .14, y * .14, z * .14), 1, 4, 5)); return (x - d, y * (1 + .03 * d), z + .25 * d)
    def cave(a, t):  # the chamber: opens wide behind the mouth and closes in a tall back wall
        f = (rim(a) * (1 - smooth(0, .3, t)) + smooth(0, .3, t)) * (1 + .75 * smooth(0, .4, t)) * math.sqrt(max(0, 1 - t ** 6)); return Vector((-6.3 + 15 * t + .5 * fbm((math.cos(a) * f * 2, math.sin(a) * f * 2, t * 3), 1, 4, 2) * smooth(0, .15, t), 4.7 * math.cos(a) * f, 6.2 * math.sin(a) * f * (1 - .1 * t)))
    face(crag, (-1, 0, .3), 150, 70, paint=lambda c: (tuple(x * y for x, y in zip(big(c)[0], (.86, .74, .68))),)); face(lambda u, v: cave(A0 + (A1 - A0) * u, v), (0, 0, -1), 110, 70, paint=lambda c: (tuple(x * .42 for x in big(c)[0]),))
    def mark(y0, z0, pts, g, s=1.0, w=.075):  # paintings on the back wall
        q = []
        for x, y in pts:
            Y, Z = y0 + x * s, z0 + y * s; a = math.atan2(Z / 5.6, Y / 4.7); r = math.hypot(Z / 5.6, Y / 4.7); lo, hi = .5, 1
            for _ in range(24): t = (lo + hi) / 2; lo, hi = (t, hi) if 1.75 * math.sqrt(max(0, 1 - t ** 6)) > r else (lo, t)
            q.append(cave(a, lo) + Vector((-.14, 0, 0)))
        m.add(tube(q, w, 6), 'plain', g, emis=.75, jit=0)
    for k in range(5): y = -5 + k * 2.4; [mark(y, 1.6, q, GL[1]) for q in ([(0, 0), (.1, 1), (0, 2)], [(-.6, 1.8), (0, 1.3), (.6, 1.9)], [(-.4, -.7), (0, 0), (.4, -.7)], [(.28 * math.cos(t), 2.4 + .3 * math.sin(t)) for t in [i * .7 for i in range(10)]])]
    mark(-1.6, 6.6, [(1.5 * (1 - i / 34) * math.cos(i * .5), 1.5 * (1 - i / 34) * math.sin(i * .5)) for i in range(32)], GL[0], 1, .11); mark(3, 6, [(-2, 0), (-1, .8), (0, .2), (1, .9), (2, .1)], GL[2], 1, .1); [mark(-3 + .7 * k, 4.9 + .1 * math.sin(k), [(0, 0), (.05, .3)], GL[2], 1, .1) for k in range(9)]
    isle(m, 'redrock', B[3], 6.6, .5, 2)
    for k in range(3): m.add(tube([(1 + .5 * math.cos(k * 2.1), .5 * math.sin(k * 2.1), .5), (1, 0, 1.0)], .09, 7), 'bark', (.1, .07, .05))
    m.add(lathe(smooth_profile([(.32, .5), (.4, .8), (.2, 1.3), (0, 1.9)], 5), 12, False, .4, 2), 'plain', (1, .42, .08), at=(1, 0, 0), emis=1, jit=0)
    for k in range(9): s_ = (-1) ** k; m.add(rock(k + 60, R.uniform(.8, 1.9), R.uniform(.8, 1.8), R.uniform(.7, 1.5), 3, 13, .72), 'redrock', B[1], paint=big, at=(R.uniform(-8, -5.5), s_ * R.uniform(6, 13), R.uniform(-.3, .2)), jit=0)
    bmesh.ops.transform(m.bm, matrix=Rot(z=-.6), verts=m.bm.verts); P.add(m, (.6,), tri=True, ao=7)
    R.seed(9); m = Model('area1'); isle(m, 'redrock', B[3], 9, .6, 6)  # Echo Basin
    for k in range(7):
        a = -1.9 + k * .63; x, y = math.cos(a) * 8, math.sin(a) * 8.5; h = 5 + 3 * math.sin(k * 2.1) ** 2; b = a + .32; x2, y2 = math.cos(b) * 8, math.sin(b) * 8.5
        m.add(tube([(x, y, -2), (x, y, h * .6), (x * .6 + x2 * .4, y * .6 + y2 * .4, h), (x2, y2, h * .55), (x2 * 1.02, y2 * 1.02, -2)], lambda t: 1.0 - .35 * math.sin(t * pi), 20, True, .3, .8, k), 'redrock', B[1], paint=lambda c: col(c * .6), jit=0)
        for j in range(3): m.add(tube([(x * .75 + x2 * .25 + (j - 1) * .5, (y + y2) / 2, h - .8), (x * .75 + x2 * .25 + (j - 1) * .5, (y + y2) / 2, h - 2.4 - j * .3)], .015, 4), 'plain', DARK); m.add(cyl(.11, 1.1, 10, .02), 'steel', (.95, .6, .22), at=(x * .75 + x2 * .25 + (j - 1) * .5, (y + y2) / 2, h - 3.5 - j * .3), emis=.3, jit=0)
    for r in (2, 3.4, 4.8): [m.add(rock(int(r * 9 + k), .24, .24, .2, 2), 'redrock', B[k % 7], at=(math.cos(k * 2 * pi / (r * 5)) * r, math.sin(k * 2 * pi / (r * 5)) * r, .55)) for k in range(int(r * 5))]; m.add(torus(r - .5, .05, 60, 6), 'plain', (1, .6, .2), at=(0, 0, .62), emis=.8, jit=0)
    crystals(m, 0, 0, .4, 9, 2.2, (1, .5, .15), .7); done(P, m, True); guide(P, 'redrock'); P.save()
def neon():
    P = Pack('areas_neon.bin'); CY, MA, AM, GR = (.05, .8, 1), (1, .06, .5), (1, .5, .08), (.2, 1, .4); R.seed(3); ST = (.06, .08, .11); m = Model('area0')  # Drydock Nine
    for s in (-1, 1): m.add(box(17, 2, 5.5, .12, 2), 'stone', (.26, .26, .26), at=(0, s * 7.2, .4)); [m.add(tube([(-8 + k * 2, s * 6.1, 3.2), (-8 + k * 2, s * 6.1, 4.1)], .05, 6), 'paintrust', (.8, .5, .04)) for k in range(9)]; m.add(tube([(-8.2, s * 6.1, 4.1), (8.2, s * 6.1, 4.1)], .05, 6), 'paintrust', (.8, .5, .04)); m.add(tube([(-8.3, s * 6.15, 3.0), (8.3, s * 6.15, 3.0)], .07, 6), 'plain', CY, emis=.9, jit=0)
    m.add(box(2, 16, 5.5, .12, 2), 'stone', (.24, .24, .24), at=(8, 0, .4))
    def hull_(u, v): t = v; a = u * pi; w = 2.6 * (1 - max(0, t - .55) ** 2 * 4.6) ** .7; return (6 - 12.5 * t, math.cos(a) * w, 5.2 + 1.0 * t * t - math.sin(a) ** .6 * 5)
    m.add(surf(hull_, 40, 40, thick=.08), 'wreck', (.36, .1, .07), paint=lambda c: ((.36, .1, .07) if c.z < 2.7 else (.07, .14, .2),), jit=0); m.add(box(3, 3, 2.6, .1, 2), 'paintrust', (.7, .7, .66), at=(3.6, 0, 6.6)); m.add(box(.1, 2.6, .8, .02), 'plain', AM, at=(2.05, 0, 7.1), emis=.7, jit=0)
    for x in (-5, 2): [m.add(tube([(x, s * 6.4, 3), (x, s * 6.4, 12)], .3, 8), 'paintrust', (.8, .4, .03)) for s in (-1, 1)]; m.add(box(.8, 14, .8, .05), 'paintrust', (.8, .4, .03), at=(x, 0, 12.2)); m.add(tube([(x, 1, 12), (x, 1, 8.5)], .04, 5), 'steel', IRON)
    m.add(tube([(8.2 - .0, -2.6 + 1.5 * math.cos(t), 9 + 1.5 * math.sin(t)) for t in [i * .33 for i in range(20)]] + [(8.2, -1.1, 8.6), (8.2, -1.5, 6.6), (8.2, -2.6, 5.8)], .16, 8), 'plain', MA, emis=1, jit=0); [m.add(box(.12, w_, .16, .03), 'plain', CY, at=(8.1, 2.6, 6.4 + k * .8), emis=1, jit=0) for k, w_ in enumerate((3.6, 2.6, 3.6, 1.6))]; done(P, m)
    R.seed(7); m = Model('area1')  # Rooftop Canal
    m.add(box(17, 17, 3.2, .1, 2), 'stone', (.23, .23, .24), at=(0, 0, -.6)); m.add(box(3.4, 17.2, .1, .02), 'plain', (.02, .1, .16), at=(-3.5, 0, 1.02), rough=.08, emis=.02)
    for s in (-1, 1): m.add(box(.35, 17, .6, .05), 'stone', (.3, .3, .3), at=(-3.5 + s * 1.9, 0, 1.2)); m.add(tube([(-3.5 + s * 1.7, -8.4, 1.3), (-3.5 + s * 1.7, 8.4, 1.3)], .05, 6), 'plain', (CY, MA)[s > 0], emis=1, jit=0)
    m.add(cyl(1.7, 3, 24, .06), 'wood', (.24, .15, .09), at=(5.2, 4.8, 3.6)); m.add(cyl(1.9, 1.2, 24, .02, r1=.05), 'steel', (.3, .3, .3), at=(5.2, 4.8, 6.6)); [m.add(tube([(5.2 + 1.3 * math.cos(k * pi / 2), 4.8 + 1.3 * math.sin(k * pi / 2), 1), (5.2 + 1.2 * math.cos(k * pi / 2), 4.8 + 1.2 * math.sin(k * pi / 2), 3.6)], .1, 6), 'rust', (.2, .1, .06)) for k in range(4)]
    for k in range(9): x, y = R.uniform(0, 7.5), R.uniform(-7.5, 1); m.add(box(.9, .9, .6, .06), 'wood', WOOD, at=(x, y, 1.3)); leaves(m, [((x + R.gauss(0, .3), y + R.gauss(0, .3), 1.6 + R.random() * .8), (R.gauss(0, 1), R.gauss(0, 1), .8)) for _ in range(36)], .6, .25, (.07, .2, .06))
    for a, b in (((-1, -8, 5), (7, 1, 5.4)), ((-1, 0, 5), (7.5, -7, 5.2)), ((-1.2, 8, 5.2), (3, 2, 5.6))): strings(m, a, b, 7, (AM, MA, CY), 2)
    for x, y in ((-1, -8), (7, 1), (-1, 0), (7.5, -7), (-1.2, 8), (3, 2)): m.add(tube([(x, y, .9), (x, y, 5.5)], .06, 6), 'steel', IRON)
    m.add(box(.3, 5, 2.4, .08), 'paintrust', ST, at=(8, -1, 6.5)); m.add(tube([(7.8, -3 + k * .2, 6.5 + .75 * math.sin(k * .63)) for k in range(21)], .08, 7), 'plain', CY, emis=1, jit=0); m.add(tube([(7.8, -3 + k * .2, 6.1 + .75 * math.sin(k * .63 + .8)) for k in range(21)], .08, 7), 'plain', MA, emis=1, jit=0); done(P, m); guide(P, 'neon'); P.save()
def glacier():
    P = Pack('areas_glacier.bin'); ICE, DEEP, SNOW = (.12, .5, .86), (.02, .22, .55), (.86, .9, .94); ic = lambda c: (tuple(a * k + b * (1 - k) for k in [min(1, max(0, .5 + 1.3 * fbm(c, .5, 4, 3)))] for a, b in zip(ICE, DEEP)),); R.seed(2); m = Model('area0')  # Crystal Cavern
    def arch(u, v): a = u * pi; r = 6.5 + 1.2 * math.sin(v * 5) - 1.5 * v; return (-7 + 15 * v, math.cos(a) * r, -1.5 + math.sin(a) * r * 1.35 + .5 * fbm((u * 5, v * 5, 0), 1, 4, 2))
    m.add(surf(arch, 60, 40), 'snow', ICE, paint=ic, rough=.35, jit=0); m.add(surf(lambda u, v: Vector((arch(1 - u, v)[0], arch(1 - u, v)[1] * 1.45, arch(1 - u, v)[2] * 1.4 + .6 + .7 * fbm((u * 6, v * 5, 3), 1, 4, 4))), 70, 40), 'snow', ICE, paint=lambda c: (SNOW,) if c.z > 6.5 + 2 * fbm(c, .4, 3, 1) else ic(c), jit=0); m.add(surf(lambda u, v: Vector(arch(u, 0)).lerp(Vector((arch(u, 0)[0], arch(u, 0)[1] * 1.45, arch(u, 0)[2] * 1.4 + .6)), v) + Vector((-.8 * math.sin(v * pi), 0, 0)), 50, 8), 'snow', ICE, paint=ic, rough=.3, jit=0); m.add(surf(lambda u, v: (8 - 1.5 * v, math.cos(u * pi) * 6 * (1 - v), -1.5 + math.sin(u * pi) * 8 * (1 - v)), 24, 10), 'snow', DEEP, jit=0); m.add(box(14, 11, 1, .2), 'snow', ICE, at=(1, 0, -.2), rough=.3)
    for k in range(15): s = R.choice((-1, 1)); crystals(m, R.uniform(-5, 6.5), s * R.uniform(2.6, 4.8), .2, 5, R.uniform(1.5, 3.6), R.choice(((.15, .7, 1), (.45, .3, 1), (.1, .95, .85))), .65)
    for k in range(26): x, y = R.uniform(-6.5, 5), R.uniform(-3.4, 3.4); m.add(cyl(.13, R.uniform(.7, 2.2), 7, 0, r1=.01), 'snow', (.6, .82, .9), m=T(x, y, 6.4 - .22 * y * y) @ Rot(x=pi), rough=.25)
    crystals(m, 5, 0, .2, 12, 5, (.3, .75, 1), .75, .35); done(P, m, True)
    R.seed(4); m = Model('area1'); z = isle(m, 'snow', SNOW, 10, 1.2, 5, None, 54, .9, 1.9)  # Aurora Bay
    m.add(cyl(2.9, .05, 40, 0), 'plain', (.05, .75, .7), at=(0, 0, .5), emis=.35, rough=.08, jit=0); [m.add(rock(k, .5, .45, .4, 3), 'rock', (.1, .11, .12), at=(math.cos(k * .42) * 3.4, math.sin(k * .42) * 3.2, .75)) for k in range(15)]
    m.add(lathe(smooth_profile([(2.0, .7), (1.95, 1.4), (1.5, 2.2), (.8, 2.75), (0, 2.95)], 5), 32), 'snow', SNOW, at=(5.3, 3.6, .1)); [m.add(lathe([(2.02 - .0 * z_, .7 + z_ * .42), (2.0, .73 + z_ * .42)], 32), 'snow', ICE, at=(5.3, 3.6, .1)) for z_ in range(2)]; m.add(surf(lambda u, v: (5.3 - 1.4 - 1.4 * v, 3.6 + math.cos(u * pi) * .75, .6 + math.sin(u * pi) * 1.15), 14, 5, thick=.18), 'snow', SNOW); m.add(cyl(.62, .1, 20, 0), 'plain', (1, .55, .15), at=(3.7, 3.6, 1.15), rot=(0, pi / 2, 0), emis=.8, jit=0)
    for k in range(9): a = -1.6 + k * .4; m.add(rock(k + 20, 1.3, 1.5, 2.6 + 1.4 * math.sin(k * 2), 4, 12, .6, .06), 'snow', ICE, paint=ic, at=(math.cos(a) * 9, math.sin(a) * 9.5, .6), rough=.4, jit=0)
    [lantern(m, (x, y, z(x, y)), 3, (.4, 1, .75)) for x, y in ((-4, -3.5), (-4.4, 3), (2, -5.5))]; done(P, m, True); guide(P, 'glacier'); P.save()
def sunken():
    P = Pack('areas_sunken.bin'); MARB, OLD = (.55, .5, .42), (.42, .38, .32); R.seed(3); m = Model('area0')  # Market Atrium
    m.add(box(17, 17, 2, .08, 2), 'stone', OLD, at=(0, 0, -.6))
    for k in range(12): a = k * pi / 6; x, y = math.cos(a) * 7.4, math.sin(a) * 7.4; m.add(lathe(smooth_profile([(.5, .3), (.42, .7), (.36, 1), (.33, 4.6), (.5, 5), (.55, 5.1)], 4), 18), 'stone', MARB, at=(x, y, 0)); m.add(tube([(math.cos(a) * 7.4 * math.cos(q), math.sin(a) * 7.4 * math.cos(q), 5.1 + 4.6 * math.sin(q)) for q in [i * pi / 24 for i in range(13)]], .1, 6), 'rust', (.12, .2, .17)); (k % 3) and ivy(m, [(x * .97, y * .97, 5.4 - j * .4) for j in range(11)], .22, 44, .24)
    for q in (.3, .7, 1.1): m.add(torus(7.4 * math.cos(q), .07, 60, 6), 'rust', (.12, .2, .17), at=(0, 0, 5.1 + 4.6 * math.sin(q)))
    for k in range(6):  # stalls with striped awnings
        a = k * pi / 3 + .4; M = Rot(z=a) @ T(4.6, 0, .4); c = R.choice(((.6, .1, .07), (.08, .3, .4), (.7, .45, .08), (.15, .35, .15))); [m.add(tube([(sx, sy, 0), (sx, sy, 2.2)], .05, 6), 'wood', DARK, m=M) for sx in (-.7, .7) for sy in (-1.1, 1.1)]; m.add(surf(lambda u, v: ((u - .5) * 1.9, (v - .5) * 2.7, 2.5 - (.5 - u) * .7 - .08 * math.sin(v * 9) ** 2), 6, 24, thick=.02), 'plain', c, m=M, paint=lambda p, c=c, M=M: (c if int(((M.inverted() @ p).y + 9) / .3) % 2 else WHITE,), jit=0); m.add(box(.9, 2.2, .8, .04), 'wood', WOOD, m=M @ T(0, 0, .4)); [m.add(ball(R.uniform(.1, .18), 10, 7), 'plain', R.choice(((.85, .3, .03), (.7, .05, .05), (.2, .4, .05), (.6, .5, .05))), m=M @ T(R.uniform(-.35, .35), R.uniform(-1, 1), .92)) for _ in range(12)]; lantern(m, tuple(M @ Vector((-.7, 1.1, 2.2))), 1.8, (.5, 1, .75))
    m.add(lathe(smooth_profile([(1.7, .4), (1.7, .9), (1.4, .95), (.3, 1), (.25, 1.9), (.9, 2.1), (.85, 2.2), (.12, 2.2), (.1, 2.9), (0, 3)], 4), 32), 'stone', MARB); m.add(cyl(1.35, .04, 28, 0), 'plain', (.1, .8, .6), at=(0, 0, .86), emis=.5, jit=0); moss(m, .1, 8, (.08, .13, .03), .8, 2, .8); done(P, m, True)
    R.seed(8); m = Model('area1'); z = isle(m, 'lichen', (.09, .15, .035), 9, .9, 7); L = T(2.6, .5, 0) @ Rot(.05, .11, .3)  # Clocktower Gardens
    m.add(box(3.6, 3.6, 12, .1, 2), 'stone', OLD, m=L @ T(0, 0, 4.6)); m.add(box(4.1, 4.1, .5, .08, 2), 'stone', MARB, m=L @ T(0, 0, 10.7)); m.add(cyl(2.9, 3.6, 4, .02, r1=.05), 'stone', (.42, .16, .08), m=L @ T(0, 0, 11) @ Rot(z=pi / 4)); [m.add(box(.4, .4, 11, .05), 'stone', MARB, m=L @ T(sx * 1.75, sy * 1.75, 4.6)) for sx in (-1, 1) for sy in (-1, 1)]
    for r in range(4): Q = L @ Rot(z=r * pi / 2) @ T(0, -1.86, 8.6) @ Rot(x=pi / 2); m.add(cyl(1.35, .06, 40, .01), 'plain', (.95, .85, .6), m=Q, emis=.55, jit=0); m.add(torus(1.38, .12, 40, 8), 'steel', (.6, .4, .15), m=Q); [m.add(box(.07, .24, .05, .01, 1), 'plain', (.03, .03, .03), m=Q @ Rot(z=k * pi / 6) @ T(0, 1.12, .07)) for k in range(12)]; m.add(box(.08, .9, .04, .01), 'plain', (.03, .03, .03), m=Q @ Rot(z=.9) @ T(0, .42, .09)); m.add(box(.1, .62, .04, .01), 'plain', (.03, .03, .03), m=Q @ Rot(z=-1.3) @ T(0, .28, .1))
    ivy(m, [tuple(L @ Vector((-1.95 + .1 * math.sin(k), -1.9, 9 - k * .6))) for k in range(16)], .4, 150, .3)
    for k in range(60): x, y = R.uniform(-7, 7), R.uniform(-7, 7); q = R.choice(((.9, .15, .3), (.95, .6, .1), (.6, .3, .9), (.95, .9, .8))); (math.hypot(x - 2.6, y) > 2.8) and (leaves(m, [((x + R.gauss(0, .15), y + R.gauss(0, .15), z(x, y)), (R.gauss(0, .5), R.gauss(0, .5), 1)) for _ in range(6)], .5, .07, (.08, .18, .04)), m.add(ball(.11, 8, 5), 'plain', q, at=(x, y, z(x, y) + .5), emis=.12))
    [lantern(m, (x, y, z(x, y)), 3, (.5, 1, .75)) for x, y in ((-5, -3), (-5, 3.6), (-1, -5.5))]; done(P, m); guide(P, 'sunken'); P.save()
def storm():
    P = Pack('areas_storm.bin'); R.seed(3); m = Model('area0')  # Eye of the Storm: a drowned lighthouse
    for k in range(16): a = k * 2.4; m.add(rock(k, 1.7, 1.5, 1.3, 3, 14, .72), 'rock', (.12, .13, .14), at=(math.cos(a) * (1 + k * .3), math.sin(a) * (1 + k * .3), -.2))
    m.add(lathe(smooth_profile([(2.3, -3), (2.1, 0), (1.65, 5), (1.4, 10), (1.38, 10.5)], 6), 40), 'stone', (.6, .58, .54), paint=lambda c: ((.5, .06, .04),) if 2.5 < c.z < 5 or 7.4 < c.z < 9.6 else (None,), jit=0); m.add(cyl(2.1, .25, 32, .05), 'rust', (.2, .1, .06), at=(0, 0, 10.5)); m.add(lathe([(1.05, 10.7), (1.05, 12.6)], 12), 'plain', (1, .8, .45), emis=.9, jit=0); m.add(cyl(1.4, 1.1, 24, .02, r1=.08), 'paintrust', (.5, .06, .04), at=(0, 0, 12.6)); [m.add(tube([(1.1 * math.cos(k * pi / 4), 1.1 * math.sin(k * pi / 4), 10.7), (1.1 * math.cos(k * pi / 4), 1.1 * math.sin(k * pi / 4), 12.7)], .06, 6), 'steel', IRON) for k in range(8)]; [m.add(tube([(2 * math.cos(k * pi / 8), 2 * math.sin(k * pi / 8), 10.7), (2 * math.cos(k * pi / 8), 2 * math.sin(k * pi / 8), 11.6)], .03, 5), 'rust', (.25, .12, .07)) for k in range(16)]; m.add(torus(2, .035, 40, 6), 'rust', (.25, .12, .07), at=(0, 0, 11.6)); waterline(m, .9, (.03, .05, .03), 1, .8); done(P, m)
    R.seed(8); m = Model('area1')  # Graveyard Shoal
    for k in range(12): m.add(rock(k + 5, 1.5, 1.3, .9, 3, 13, .72), 'rock', (.11, .12, .13), at=(R.uniform(-7, 7), R.uniform(-8, 8), -.35))
    for x, y, r, lean, s in ((-3, -5, .4, .75, 1), (3.5, 1, -1.2, 1.0, 1.3), (-2, 6, 2.2, .6, .9)):
        M = T(x, y, -.6) @ Rot(z=r) @ Rot(x=lean) @ S(s)
        def bow(u, v): q = u * 2 - 1; w = 1.8 * (1 - v ** 2.2) ** .8 + .02; return (math.copysign(abs(q) ** .55, q) * w * (.45 + .55 * abs(q)), -1 + 6 * v, -1.4 + 2.9 * abs(q) ** .9 + .8 * v * v)
        m.add(surf(bow, 34, 24, thick=.05), 'wreck', (.36, .13, .09), m=M, jit=0); [m.add(tube([Vector(bow(q, j / 14)) for j in range(15)], .07, 7), 'rust', (.2, .1, .06), m=M) for q in (0, 1)]
    for x, y, h in ((0, -1, 9), (5, -5, 7), (-5, 1.5, 6.5), (4, 6, 8)): t = (R.uniform(-.25, .25), R.uniform(-.25, .25)); m.add(tube([(x, y, -2), (x + t[0] * h, y + t[1] * h, h)], .2, 9), 'wood', (.2, .16, .12)); m.add(tube([(x + t[0] * h * .7 - 2, y + t[1] * h * .7, h * .7), (x + t[0] * h * .7 + 2, y + t[1] * h * .7, h * .74)], .1, 7), 'wood', (.2, .16, .12)); m.add(surf(lambda u, v, x=x, y=y, h=h, t=t: (x + t[0] * h * .7 + (u - .5) * 3.4, y + t[1] * h * .7 + .3 * math.sin(v * 4 + u * 3), h * .71 - 2.4 * v * (1 - .8 * max(0, fbm((u * 4, x, 0), 1, 3)))), 14, 8, thick=.015), 'plain', (.36, .36, .33)); lantern(m, (x + t[0] * h * .5, y + t[1] * h * .5 - .3, h * .5), 2.6, (.35, 1, .7))
    waterline(m, .5, (.03, .05, .03), .7, .8); done(P, m); guide(P, 'storm'); P.save()
for f in sys.argv[sys.argv.index('--') + 1:]: globals()[f]()
