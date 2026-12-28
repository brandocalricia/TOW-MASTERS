# Neon Harbor: painted steel, light strips, shipping.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('neon.bin'); CY, MA, AM = (.05, .8, 1), (1, .06, .5), (1, .45, .04); NAVY = (.03, .05, .09)
def strip(m, pts, col, r=.022): m.add(tube(pts, r, 8), 'plain', col, emis=1, rough=.4, jit=0)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):
        R.seed(var); m = Model(f'ramp_steel_{size}{var}'); c1, c2 = ((CY, MA), (AM, CY))[var]
        def paint(c):
            if c.y / L > .44: return ((.85, .5, .02) if (c.x * 1.6 + c.y * 1.6) % 1 < .5 else (.03, .03, .03), 'paintrust')
            if chevron(c, L, W): return ((.8, .78, .72), 'paintrust')
            return ((.2, .21, .23),)
        deck(m, L, W, h, 'tread', (.2, .21, .23), paint, 44, 88, .05, jit=0)
        for i in range(1, 3): m.add(tube([(-W / 2 + W * i / 3, y, z + .002) for _, y, z in edge(L, W, h, 1)], .012, 5), 'steel', (.3, .3, .32))
        for sx in (-1, 1):
            x = sx * (W / 2 + .02); e = edge(L, W, h, sx, .02, -.09, 30)
            for dz, hh in ((0, .17),): m.add(surf(lambda u, v, sx=sx: (x + sx * (.05 if .2 < (u if sx > 0 else 1 - u) < .8 else .09), -L / 2 + L * v, rampz(-L / 2 + L * v, L, h) + .02 - .24 * ((1 - u) if sx > 0 else u)), 5, 30, thick=.02), 'paintrust', (.7, .36, .03))
            strip(m, edge(L, W, h, sx, .085, -.07, 40), c1); strip(m, [(sx * (W / 2 + .1), y, .1) for y in (-L * .3, 0, L * .3, L * .48)], c2, .018)
            m.add(tube([(sx * (W / 2 - .05), -L * .36, .05), (sx * (W / 2 - .05), L * .49, .05)], .06, 8), 'paintrust', NAVY); n = 6 if size == 's' else 8
            for i in range(n):
                y0 = -L * .3 + L * .78 * i / n; y1 = y0 + L * .78 / n; z1 = rampz(y1, L, h) - .12
                if z1 > .15: m.add(tube([(sx * (W / 2 - .05), y1, .05), (sx * (W / 2 - .05), y1, z1)], .04, 8), 'paintrust', NAVY); m.add(tube([(sx * (W / 2 - .05), y0, .05), (sx * (W / 2 - .05), y1, z1)], .028, 8), 'paintrust', NAVY); m.add(box(.03, .2, .2, .01, 1), 'steel', (.25, .25, .27), at=(sx * (W / 2 - .0), y1, .1))
            m.add(tube([(sx * (W / 2 - .45), -L * .28, -.12), (sx * (W / 2 - .45), L * .46, -.12)], .34, 18), 'paintrust', (.45, .09, .04)); beacon(m, h + .0, .07, c2, True, sx * (W / 2 + .06), L * .47)
        for k in range(3): z = .25 + k * (h - .45) / 3; m.add(box(W - .2, .06, .14, .015, 2), 'paintrust', (.7, .36, .03) if k % 2 else NAVY, at=(0, L / 2 - .04, z))
        for x in (-W / 3, 0, W / 3): M, l = between((x - .4, L / 2 - .05, .1), (x + .4, L / 2 - .05, h - .2)); m.add(cyl(.035, l, 8, 0), 'paintrust', NAVY, m=M)
        waterline(m, .03); P.add(m, (1, .22), ao=1.4)
for var in range(3):
    R.seed(var); m = Model(f'rail_barge_m{var}'); L = 4
    m.add(box(.34, L, .05, .008, 2), 'steel', (.72, .74, .78), at=(0, 0, -.025), rough=.8); m.add(box(.06, L, .3, .006, 1), 'paintrust', (.75, .4, .03), at=(0, 0, -.2)); m.add(box(.26, L, .04, .008, 1), 'paintrust', (.75, .4, .03), at=(0, 0, -.36))
    for sx in (-1, 1): strip(m, [(sx * .1, -L / 2 + .04, -.075), (sx * .1, 0, -.075), (sx * .1, L / 2 - .04, -.075)], (CY, MA, CY)[var], .018)
    for y in (-1.5, -.5, .5, 1.5): m.add(box(.24, .02, .29, .004, 1), 'paintrust', (.75, .4, .03), at=(0, y, -.2))
    for y in (-1, 1): m.add(box(.2, .2, 2.4, .02, 2), 'paintrust', NAVY, at=(0, y, -1.55)); m.add(box(.42, .42, .04, .01, 1), 'steel', (.3, .3, .32), at=(0, y, -.4))
    m.add(box(1.7, L * .985, 1.1, .05, 2), 'wreck', (.34, .13, .1), at=(0, 0, -1.55), rough=1.1)  # barge flank under the beam
    m.add(box(1.9, L * .99, .1, .03, 2), 'paintrust', (.04, .1, .16), at=(0, 0, -1.02)); m.add(torus(.24, .1, 20, 10), 'plain', (.02, .02, .02), at=(.93, (-1, .3, 1.1)[var], -1.25), rot=(0, pi / 2, 0))
    if var == 1: m.add(box(.6, .5, .3, .03, 2), 'paintrust', (.05, .2, .22), at=(-.62, .6, -.85))
    P.add(m, (1, .4))
m = Model('rail_barge_e0'); m.add(box(.42, .1, .42, .02, 2), 'paintrust', (.75, .4, .03), at=(0, .05, -.22)); m.add(box(.44, .03, .06, .01, 1), 'plain', MA, at=(0, .1, -.1), emis=1, jit=0); m.add(prism([(0, 0), (.55, -.55), (.6, -1.1), (0, -1.1)], 1.7, .04, 2), 'wreck', (.34, .13, .1), at=(0, 0, -1.0)); P.add(m, (1, .5))
for i, (c, g, top) in enumerate((((.02, .3, .1), (.1, 1, .35), 'can'), ((.55, .03, .025), (1, .08, .06), 'cone'), ((.8, .5, .02), (1, .6, .08), 'x'))):
    R.seed(i); m = Model(f'solid_channelmark_{i}')
    m.add(lathe(smooth_profile([(.1, -.7), (.5, -.55), (.68, -.15), (.7, .05), (.68, .22), (.6, .3), (.2, .34)], 5), 32), 'paintrust', c, paint=lambda q: ((.75, .73, .68),) if .1 < q.z < .2 else (None,)); m.add(torus(.7, .05, 40, 8), 'plain', (.02, .02, .02), at=(0, 0, .1))
    for k in range(4):
        a = k * pi / 2 + .4; b = a + pi / 2; p = lambda t, a: (math.cos(a) * (.5 - .3 * t), math.sin(a) * (.5 - .3 * t), .32 + 1.65 * t)
        m.add(tube([p(0, a), p(1, a)], .032, 8), 'paintrust', c)
        for t in (.33, .66, 1): m.add(tube([p(t, a), p(t, b)], .02, 6), 'paintrust', c)
        for t in (0, .33, .66): m.add(tube([p(t, a), p(t + .33, b)], .014, 6), 'paintrust', c)
    m.add(torus(.33, .025, 36, 8), 'plain', g, at=(0, 0, 1.25), emis=1, jit=0); m.add(box(.5, .03, .34, .02, 2), 'plain', (.75, .75, .72), at=(0, -.42, .95), rot=(.18, 0, 0)); beacon(m, 1.97, .1, g)
    if top == 'can': m.add(cyl(.17, .3, 18, .015), 'paintrust', c, at=(0, 0, 2.3))
    elif top == 'cone': m.add(cyl(.2, .34, 18, .01, r1=.01), 'paintrust', c, at=(0, 0, 2.3))
    else:
        for s in (-1, 1): m.add(box(.5, .05, .08, .01, 2), 'paintrust', c, at=(0, 0, 2.47), rot=(0, s * pi / 4, 0))
    m.add(cyl(.02, .3, 6, 0), 'steel', IRON, at=(0, 0, 2.15)); waterline(m, .03); P.add(m)
def container(i, c, tilt):
    R.seed(i); m = Model(f'solid_container_{i}'); L, W, H = 4.3, 2.3, 2.3
    def wall(l, hh, M):  # corrugated sheet
        def f(u, v): k = (u * l / .28) % 1; d = .045 * max(-1, min(1, math.sin(k * 2 * pi) * 1.8)); return ((u - .5) * l, -d, (v - .5) * hh)
        m.add(surf(f, int(l / .28 * 8), 6), 'paintrust', c, m=M, jit=0)
    M0 = T(0, 0, .52) @ Rot(tilt[0], tilt[1], tilt[2]); Q = lambda *a, **k: M0 @ T(*a)
    for s, r in ((-1, 0), (1, pi)): wall(L - .2, H - .2, M0 @ T(0, s * (W / 2 - .06), 0) @ Rot(z=r))
    wall(W - .2, H - .2, M0 @ T(-(L / 2 - .06), 0, 0) @ Rot(z=-pi / 2)); m.add(surf(lambda u, v: ((u - .5) * (L - .15), (v - .5) * (W - .15), H / 2 - .05 + .02 * math.sin(u * L / .28 * 2 * pi)), 96, 4), 'paintrust', c, m=M0, jit=0); m.add(box(L - .2, W - .2, .1, .01), 'rust', (.2, .09, .05), m=M0 @ T(0, 0, -H / 2 + .08))
    for sy in (-1, 1):
        for sz in (-1, 1): m.add(box(L, .13, .13, .015, 2), 'paintrust', c, m=M0 @ T(0, sy * (W / 2 - .06), sz * (H / 2 - .06)))
        for sx in (-1, 1): m.add(box(.13, .13, H, .015, 2), 'paintrust', c, m=M0 @ T(sx * (L / 2 - .06), sy * (W / 2 - .06), 0))
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.add(box(.13, W, .13, .015, 2), 'paintrust', c, m=M0 @ T(sx * (L / 2 - .06), 0, sz * (H / 2 - .06)))
            for sy in (-1, 1): m.add(box(.17, .17, .13, .02, 2), 'rust', (.12, .1, .09), m=M0 @ T(sx * (L / 2 - .07), sy * (W / 2 - .07), sz * (H / 2 - .055)))
    for s in (-1, 1):  # doors with locking bars
        m.add(box(.05, W / 2 - .16, H - .28, .015, 2), 'paintrust', c, m=M0 @ T(L / 2 - .05, s * (W / 4 - .03), 0))
        for q in (.25, .75): y = s * (W / 2 - .12) * q; m.add(cyl(.022, H - .3, 8, 0), 'steel', (.5, .5, .5), m=M0 @ T(L / 2 + .01, y, -H / 2 + .15)); m.add(box(.03, .34, .04, .008, 1), 'steel', (.45, .45, .45), m=M0 @ T(L / 2 + .03, y + s * .1, -.15))
    for sx in (-1, 1): p = M0 @ Vector((sx * (L / 2 - .1), 0, H / 2)); beacon(m, p.z, .07, (1, .3, .05), False, p.x, p.y)
    waterline(m, .08); P.add(m, ao=1.2)
container(0, (.05, .2, .3), (.1, -.14, .3)); container(1, (.55, .13, .03), (-.16, .1, -.4)); container(2, (.07, .26, .12), (.2, .06, .9))
def jetski(i, c1, c2):
    R.seed(i); m = Model(f'solid_jetski_{i}')
    def f(u, v): t = v; a = u * 2 * pi; w = .5 * max(0, 1 - max(0, t - .35) ** 2 * 2.3) ** .75 * min(1, .8 + t); zc = .14 + .26 * max(0, t - .55) ** 1.5; s = math.sin(a); return (math.cos(a) * w * (1 - .25 * max(0, -s) ** 2), -1.35 + 2.7 * t, zc + (s * (.2 + .22 * math.sin(pi * min(1, t * 1.05)) ** 2) if s > 0 else s * .3))
    def pc(c):
        if c.z < .1: return ((.02, .02, .025),)
        return (c2,) if c.z > .14 and abs(c.x) > .33 and (c.y * 1.3 + c.z * 2) % 1.7 < .55 else (None,)
    m.add(surf(f, 32, 36, True), 'plain', c1, paint=pc, rough=.3, jit=0); m.add(tube([(math.cos(a) * .53 * (1 if y < .1 else max(.1, 1 - (y - .1) ** 2 * .62)), y, .13 + .1 * max(0, y)) for a, y in [(0, -1.3 + 2.4 * k / 14) for k in range(15)] + [(pi, 1.1 - 2.4 * k / 14) for k in range(15)]], .035, 8), 'plain', (.02, .02, .02))
    m.add(surf(lambda u, v: (math.cos(u * pi) * (.19 - .03 * v), -.95 + 1.15 * v, .46 + math.sin(u * pi) * (.2 + .06 * math.sin(v * pi * 1.5))), 14, 16), 'plain', (.025, .025, .03), rough=1.0); m.add(surf(lambda u, v: (math.cos(u * pi) * (.24 - .1 * v), .2 + .62 * v, .5 + math.sin(u * pi) * (.36 - .3 * v)), 16, 10), 'plain', c2, rough=.3, jit=0)
    m.add(tube([(-.36, .16, 1.0), (-.12, .28, .98), (.12, .28, .98), (.36, .16, 1.0)], .022, 8), 'steel', (.15, .15, .16)); [m.add(tube([(s * .24, .21, .995), (s * .38, .15, 1.0)], .032, 10), 'plain', (.02, .02, .02)) for s in (-1, 1)]; m.add(tube([(0, .3, .7), (0, .27, .98)], .07, 10), 'plain', (.03, .03, .035))
    m.add(surf(lambda u, v: ((u - .5) * .42, .42 - .16 * v + .5 * (u - .5) ** 2 * -1, .84 + .2 * v), 8, 5, thick=.012), 'plain', (.04, .1, .14), rough=.15); strip(m, [(-.3, .95, .43), (0, 1.12, .44), (.3, .95, .43)], (.8, .9, 1), .02); strip(m, [(-.22, -1.33, .28), (.22, -1.33, .28)], (1, .05, .03), .018)
    waterline(m, -.05, k=.4); P.add(m)
jetski(0, (.7, .7, .68), (.75, .04, .04)); jetski(1, (.05, .35, .5), (.9, .85, .1)); jetski(2, (.06, .06, .07), (.95, .3, .02))
for var in range(3):  # the great bridge cable, sagging low enough to slide
    m = Model(f'rail_cable_m{var}'); L = 4; r = .3
    bm = _strand = surf(lambda u, v: (lambda a, y: (math.cos(a) * (r - .03 + .03 * abs(math.cos(u * 12 * pi))), y, -r + math.sin(a) * (r - .03 + .03 * abs(math.cos(u * 12 * pi)))))(u * 2 * pi + (v - .5) * 2 * pi, (v - .5) * L), 72, 26, True); m.add(bm, 'steel', (.42, .44, .48), jit=0, rough=1.4)
    for y in (-1, 1): m.add(tube([(0, y - .14, -r), (0, y + .14, -r)], r + .035, 24), 'paintrust', (.05, .075, .11)); [m.add(bolt(.03, .04), 'steel', (.5, .5, .5), at=(s * .3, y + q, -.12), rot=(0, s * .9, 0)) for s in (-1, 1) for q in (-.08, .08)]
    m.add(box(.5, .5, 3, .05, 2), 'paintrust', (.05, .075, .11), at=(0, 1, -2.1)); m.add(box(.8, .34, .3, .05, 2), 'paintrust', (.7, .36, .03), at=(0, 1, -.62)); strip(m, [(s * .33, -L / 2 + L * k / 6, -r) for s in (1,) for k in range(7)], (MA, CY, MA)[var], .02); strip(m, [(-.33, -L / 2 + L * k / 6, -r) for k in range(7)], (MA, CY, MA)[var], .02)
    P.add(m, (1, .3))
m = Model('rail_cable_e0'); m.add(tube([(0, -.1, -.3), (0, .35, -.3), (0, .5, -.3)], lambda t: .38 if t < .7 else .3, 24), 'paintrust', (.7, .36, .03)); m.add(torus(.36, .03, 24, 6), 'plain', MA, at=(0, .3, -.3), rot=(pi / 2, 0, 0), emis=1, jit=0); P.add(m, (1, .4))
m = Model('item_neon')  # cassette tape
m.add(box(.95, .14, .62, .04, 3), 'plain', (.07, .05, .14), rough=.5, jit=0); m.add(box(.8, .155, .4, .02, 2), 'plain', MA, at=(0, 0, .06), emis=.35, jit=0); m.add(box(.8, .16, .09, .01, 1), 'plain', CY, at=(0, 0, .16), emis=.6, jit=0); m.add(box(.42, .165, .15, .03, 2), 'plain', (.02, .02, .03), at=(0, 0, .03))
for sx in (-1, 1): m.add(cyl(.07, .18, 6, .01), 'plain', WHITE, at=(sx * .13, .09, .03), rot=(pi / 2, 0, 0), emis=.2, jit=0); m.add(cyl(.02, .16, 8, 0), 'steel', IRON, at=(sx * .4, .08, .25), rot=(pi / 2, 0, 0))
m.add(prism([(-.075, -.31), (.075, -.31), (.075, -.2), (-.075, -.2)], .58, .015, 2), 'plain', (.1, .08, .2)); P.add(m, (1, .6)); P.save()
