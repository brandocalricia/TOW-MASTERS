# Coral Cay: resort inflatables, reef markers, sand.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('coral.bin'); AQUA, SUN, CORAL, SAND = (.02, .42, .5), (.95, .55, .04), (.85, .14, .09), (.72, .58, .4)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):
        R.seed(var + 3); m = Model(f'ramp_slider_{size}{var}'); a, b = ((AQUA, SUN), (CORAL, (.05, .3, .55)))[var]; n = 6
        def paint(c, a=a, b=b):
            if c.y / L > .44: return (WHITE if int((c.x + 9) / .37) % 2 else b,)
            if chevron(c, L, W): return (WHITE,)
            return (a if int((c.x + W / 2) / (W / n)) % 2 else tuple(q * .8 + .06 for q in a),)
        deck(m, L, W, h, 'plain', a, paint, 36, 60, .05, .1, rough=.55, jit=0)
        for i in range(1, n): m.add(tube([(-W / 2 + W * i / n, y, z + .001) for _, y, z in edge(L, W, h, 1)], .008, 5), 'plain', WHITE, jit=0)
        for sx in (-1, 1):
            m.add(tube(edge(L, W, h, sx, .02, -.12, 36), .15, 14), 'plain', WHITE, jit=0, rough=.6); m.add(tube([(sx * (W / 2 + .02), y, .0) for y in [-L * .32 + L * .82 * i / 12 for i in range(13)]], .24, 14), 'plain', b, jit=0, rough=.6)
            for k in range(4):
                y = L * (-.1 + .18 * k); z = rampz(y, L, h) - .22
                if z > .3: m.add(tube([(sx * W / 2, y, .15), (sx * W / 2, y + .02, z)], .1, 12), 'plain', WHITE if k % 2 else a, jit=0, rough=.6)
            for k in range(5): y = L * (-.25 + .16 * k); z = rampz(y, L, h) - .1; m.add(tube([(sx * (W / 2 + .165), y - .14, z), (sx * (W / 2 + .23), y - .08, z + .03), (sx * (W / 2 + .23), y + .08, z + .05), (sx * (W / 2 + .165), y + .14, z + .06)], .016, 6), 'plain', (.02, .02, .025))
            m.add(tube([(sx * (W / 2 + .02), L * .49, h - .02), (sx * (W / 2 + .02), L * .49, h + .34)], .03, 8), 'plain', WHITE); m.add(ball(.09, 14, 10), 'plain', b, at=(sx * (W / 2 + .02), L * .49, h + .4), emis=.7, jit=0)
        for k in range(4): z = .15 + k * (h - .35) / 4; m.add(tube([(-W / 2, L / 2 - .02, z), (W / 2, L / 2 - .02, z)], (h - .35) / 7.4, 12), 'plain', a if k % 2 else WHITE, jit=0, rough=.6)
        waterline(m, -.05, (.12, .2, .12), .12, .5); P.add(m, (1, .22), ao=1.4)
for var in range(3):
    R.seed(var); m = Model(f'rail_pontoon_m{var}'); L = 4
    m.add(plank(.46, L, .06, 0, 2, b=.022), 'plain', (WHITE, SUN, WHITE)[var], at=(0, 0, -.03), rough=.55, jit=0, paint=lambda c: (AQUA,) if abs(c.x) < .07 else (None,))
    for sx in (-1, 1): m.add(tube([(sx * .23, -L / 2 + L * i / 4, -.035) for i in range(5)], .032, 10, False), 'steel', (.75, .77, .78))
    for y in (-1, 1): m.add(tube([(0, y, -.05), (0, y, -1.5)], .055, 10), 'steel', (.7, .72, .73)); m.add(tube([(0, y - .5, -.1), (0, y, -.75)], .025, 8), 'steel', (.7, .72, .73)); m.add(tube([(0, y + .5, -.1), (0, y, -.75)], .025, 8), 'steel', (.7, .72, .73))
    for y in (-1.33, 0, 1.33): m.add(box(.62, 1.2, .5, .09, 4), 'plain', (AQUA, SUN, CORAL)[(var + round(y)) % 3], at=(0, y, -1.28), rough=.7)
    P.add(m, (1, .3))
m = Model('rail_pontoon_e0'); m.add(box(.52, .3, .16, .07, 4), 'plain', CORAL, at=(0, .15, -.08), rough=.6); m.add(tube([(0, .15, -.1), (0, .15, -1.4)], .06, 10), 'steel', (.7, .72, .73)); P.add(m, (1, .4))
def barn(m, r, z0, z1, n, x=0, y=0):
    for _ in range(n): a = R.random() * 2 * pi; m.add(cyl(R.uniform(.02, .045), R.uniform(.02, .05), 6, 0, r1=.012), 'barnacle', (.62, .58, .5), m=T(x + math.cos(a) * r, y + math.sin(a) * r, R.uniform(z0, z1)) @ Rot(z=a) @ Rot(y=pi / 2))
R.seed(4); m = Model('solid_reefpole_0'); m.add(tube([(0, 0, -3), (0, 0, 0), (.02, .03, 2.2)], .15, 16, True, .06), 'wood', (.33, .25, .17), paint=lambda c: (WHITE,) if 1.1 < c.z < 1.45 and fbm(c, 5) > -.35 else (None,)); barn(m, .15, -.1, .35, 60)
m.add(prism([(-.42, 1.62), (.42, 1.62), (0, 2.38)], .05, .01), 'plain', (.8, .08, .04), rot=(0, 0, pi / 2), at=(0, -.17, 0), emis=.05); m.add(prism([(-.27, 1.7), (.27, 1.7), (0, 2.2)], .06, .01), 'plain', WHITE, rot=(0, 0, pi / 2), at=(0, -.175, 0), emis=.1); beacon(m, 2.2, .06, (1, .55, .1), False); m.add(rock(5, .55, .5, .4, 4, 12, .8, .3, 3), 'barnacle', (.5, .3, .28), at=(0, 0, -.25)); waterline(m, .1); P.add(m)
m = Model('solid_reefpole_1')
for i in range(4):
    a = i * 1.6; p = [(math.cos(a) * .36, math.sin(a) * .36, -2.6), (math.cos(a) * .16, math.sin(a) * .16, 0), (math.cos(a) * -.12, math.sin(a) * -.12, 2 + i * .13)]; m.add(tube([Vector(p[0]).lerp(Vector(p[2]), k / 14) for k in range(15)], lambda t: .055 * (1 + .14 * (abs((t * 9) % 1 - .5) > .42)), 10), 'plain', (.52, .42, .18))
for k in range(4): m.add(rope([(math.cos(t) * (.1 + .02 * k), math.sin(t) * (.1 + .02 * k), 1.0 + k * .035) for t in [i * .4 for i in range(17)]], .018), 'plain', (.5, .38, .2))
m.add(surf(lambda u, v: (.08 + u * .75, .05 * math.sin(u * 6 + v * 2), 1.95 + .42 * v * (1 - u * .85) + .08 * u), 12, 5, thick=.006), 'plain', SUN, jit=0); lantern(m, (0, 0, 1.12), 1.3); waterline(m, .05); P.add(m)
m = Model('solid_reefpole_2'); m.add(cyl(.3, 3.6, 8, .02), 'stone', (.5, .48, .43), at=(0, 0, -3)); m.add(cyl(.38, .1, 8, .02), 'stone', (.45, .43, .4), at=(0, 0, .6)); m.add(tube([(0, 0, .6), (0, 0, 2.05)], .06, 12), 'paintrust', WHITE); barn(m, .3, -.1, .4, 70)
for i in range(4): m.add(box(.3, .02, .22, .005, 1), 'steel', (.03, .05, .12), m=Rot(z=i * pi / 2) @ T(0, -.17, 1.75) @ Rot(x=-.5))
beacon(m, 2.05, .09, (1, .6, .15)); m.add(cyl(.09, .3, 12, .02), 'plain', SUN, at=(0, 0, 1.2)); waterline(m, .1); P.add(m)
for i in range(3):
    R.seed(i + 20); m = Model(f'solid_sandbar_{i}'); sd = i * 7 + 2
    def hz(x, y, sd=sd): r = math.sqrt((x / 2.3) ** 2 + (y / 2.1) ** 2) * (1 + .16 * fbm((x, y, 0), .7, 3, sd)); return .42 * math.exp(-(r * 1.25) ** 4) * (1 + .25 * fbm((x, y, 2), 1.1, 3, sd)) - .5 * max(0, r - .75) ** 1.5 + .012 * math.sin(x * 14 + 3 * fbm((x, y, 0), 1, 2, sd))
    m.add(surf(lambda u, v: ((u - .5) * 6.4, (v - .5) * 6.2, hz((u - .5) * 6.4, (v - .5) * 6.2)), 56, 56), 'sand', SAND, paint=lambda c: (tuple(q * (.55 if c.z < .1 else 1) for q in SAND),), jit=0)
    for _ in range(14): x, y = R.gauss(0, .8), R.gauss(0, .8); m.add(ball(R.uniform(.025, .06), 8, 6), 'plain', R.choice(((.8, .7, .6), (.75, .45, .35), (.9, .85, .8))), m=T(x, y, hz(x, y)) @ Rot(R.random(), R.random(), R.random()) @ S(1, 1.4, .5))
    def star(x, y, col): m.add(surf(lambda u, v: (math.cos(u * 2 * pi) * v * .17 * (.55 + .45 * math.cos(u * 10 * pi)), math.sin(u * 2 * pi) * v * .17 * (.55 + .45 * math.cos(u * 10 * pi)), .04 * (1 - v * v)), 30, 4), 'barnacle', col, m=T(x, y, hz(x, y) + .008))
    star(.6, -.7, (.85, .2, .06)); star(-.8, -.5, (.6, .12, .3))
    if i == 0:
        for _ in range(3): x, y = R.uniform(-.5, .5), R.uniform(0, .7); leaves(m, [((x + R.gauss(0, .06), y + R.gauss(0, .06), hz(x, y) - .02), (R.gauss(0, .35), R.gauss(0, .35), 1)) for _ in range(34)], .5, .03, (.16, .24, .05))
    if i == 1:
        bark_log(m, [(-1.1, .3, .42), (0, .5, .47), (1.2, .2, .4)], .12, 'wood', (.5, .45, .38), 3, .2); 
        for x, y in ((.5, -.2), (.75, -.05)): m.add(ball(.12, 14, 10), 'bark', (.24, .15, .08), m=T(x, y, hz(x, y) + .07) @ S(1, 1, 1.15))
    if i == 2:
        for k in range(7): a = k * .9; m.add(rock(k + 3, .26, .24, .26, 3, 9, .8, .5, 4), 'barnacle', R.choice(((.75, .3, .3), (.7, .5, .2), (.45, .3, .55))), at=(math.cos(a) * 1.2, math.sin(a) * 1.1, .12))
        lantern(m, (0, .1, .42), 1.6)
    P.add(m, (1, .15), tri=True)
def cat(i, c1, c2):
    R.seed(i); m = Model(f'solid_catamaran_{i}')
    for sx in (-1, 1):
        def f(u, v, sx=sx): t = v; a = u * 2 * pi; w = .2 * max(0, 1 - max(0, t - .3) ** 2 * 1.95) ** .8 * min(1, .55 + t * 3); y = -1.75 + 3.5 * t; z = .16 + .2 * max(0, t - .7) ** 1.4; return (sx * .95 + math.cos(a) * w, y, z + math.sin(a) * (.17 if math.sin(a) > 0 else .3 * (1 - .4 * t ** 3)))
        m.add(surf(f, 20, 30, True), 'plain', WHITE, rough=.35, jit=0, paint=lambda c: (c1,) if .16 < c.z < .235 else ((c2,) if c.z < .02 else (None,)))
        m.add(surf(lambda u, v, sx=sx: (sx * .95 + (u - .5) * .03, -1.72 - .14 * v, .32 - .75 * v * (1 - .1 * u)), 3, 4, thick=.03), 'plain', c2); m.add(tube([(sx * .95, -1.9, .33), (sx * .75, -1.35, .42)], .015, 6), 'steel', (.6, .6, .6))
    for y in (-.95, .75): m.add(tube([(-1.02, y, .34), (1.02, y, .34)], .05, 12), 'steel', (.72, .74, .75))
    m.add(surf(lambda u, v: ((u - .5) * 1.7, -.93 + v * 1.65, .36 - .05 * math.sin(u * pi) * math.sin(v * pi)), 12, 12, thick=.008), 'plain', (.03, .035, .05), rough=.95); m.add(tube([(0, .75, .34), (0, .72, 3.05)], .035, 10), 'steel', (.8, .8, .8)); m.add(tube([(0, .7, .72), (.12, -1.3, .7)], .028, 10), 'steel', (.8, .8, .8))
    s = [c1, WHITE, c2, WHITE]
    for side in (0, 1): m.add(surf(lambda u, v, side=side: ((u if not side else 1 - u) * .12 * (1 - v) + .13 * math.sin((u if not side else 1 - u) * pi) * (1 - .3 * v) + side * .004, .69 - (u if not side else 1 - u) * 1.95 * (1 - v) ** .75 * 1.0, .8 + v * 2.2), 16, 26), 'plain', WHITE, rough=.8, jit=0, paint=lambda c: (s[int((c.z - .8) / 2.21 * 7) % 4],))
    for sx in (-1, 1): m.add(tube([(0, .72, 2.7), (sx * .98, .4, .34)], .006, 4), 'steel', (.6, .6, .6))
    lantern(m, (0, .72, 3.02), .9); waterline(m, -.02, (.1, .15, .1), .1, .5); P.add(m)
cat(0, CORAL, (.03, .1, .35)); cat(1, SUN, (.02, .35, .4)); cat(2, (.35, .08, .4), CORAL)
m = Model('item_coral')  # conch shell
def sh(u, v): t = v * 5.2 * 2 * pi; g = math.exp(-.085 * t); a = u * 2 * pi; r = .21 * g * (1 + .16 * math.cos(t * 6)); c = .24 * g; return ((c + r * math.cos(a)) * math.cos(t), (c + r * math.cos(a)) * math.sin(t), -.3 + .85 * (1 - g) + r * 1.15 * math.sin(a))
m.add(surf(sh, 18, 150, True), 'plain', (.9, .5, .36), rough=.35, jit=0, emis=.05, paint=lambda c: ((.95, .72, .55) if n3(c, 9) > .1 else (.8, .32, .2),)); m.add(surf(lambda u, v: (.22 + .3 * u, -.05 - .4 * (u - .2) * v, -.52 + .6 * v), 8, 10, thick=.03), 'plain', (1, .45, .4), rough=.25, emis=.08, jit=0); P.add(m, (1, .5))
P.save()
