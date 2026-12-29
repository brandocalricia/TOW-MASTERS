# Neon Harbor: painted steel, light strips, shipping.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hard import *
from shipkit import letters
from lib import _strip
P = Pack('neon.bin'); CY, MA, AM = (.05, .8, 1), (1, .06, .5), (1, .45, .04); NAVY = (.03, .05, .09)
def strip(m, pts, col, r=.022): m.add(tube(pts, r, 8), 'plain', col, emis=1, rough=.4, jit=0)
STEELP, HAZ, BLACK = (.17, .185, .205), (.85, .5, .02), (.03, .03, .032)
for size, (L, W, h) in RAMPS.items():  # yard-built steel ramp: chequer plates on a welded frame, two flanged float tubes
    for var in (0, 1):
        R.seed(var); m = Model(f'ramp_steel_{size}{var}'); c1, c2 = ((CY, MA), (AM, CY))[var]; foot = -L / 2; NX, NY = (4 if size == 'x' else 3), (4 if size == 's' else 5); IN = W - .2; pw, pl = IN / NX, L * .93 / NY; Z = lambda y: rampz(y, L, h)
        for i in range(NX):
            for j in range(NY):
                x0, y0 = -IN / 2 + pw * i, foot + pl * j; g = .012; tone = R.uniform(.86, 1.12)
                def f(u, v, x0=x0, y0=y0): e = min(u, 1 - u, v, 1 - v); y = y0 + g + (pl - 2 * g) * v; return (x0 + g + (pw - 2 * g) * u, y, Z(y) - (.012 if e == 0 else 0))
                def wear(c, tone=tone): k = sm(-.05, .45, fbm((c.x * 1.4, c.y * .35, 1), 1, 3, 4)) * .55; d = .5 * sm(foot + 1.3, foot + .2, c.y); return (mix(mix(tuple(q * tone for q in STEELP), (.36, .37, .39), k), (.07, .075, .06), d),)
                bm = _strip([[f(u, v) for u in (0, .012, .25, .5, .75, .988, 1)] for v in [0, .012] + [q / 6 for q in range(1, 6)] + [.988, 1]], False, lambda a, b: (a * pw / 6, b * pl / 8)); m.add(bm, 'tread', STEELP, paint=wear, jit=0)
                for q in (.06, .94):
                    for t in (.08, .36, .64, .92): y = y0 + pl * t; m.add(cyl(.02, .008, 6, 0), 'steel', (.4, .41, .42), at=(x0 + pw * q, y, Z(y) - .001))
        m.add(surf(lambda u, v: ((.5 - u) * IN, foot + v * L, Z(foot + v * L) - .06), 3, 12), 'plain', (.06, .065, .075), jit=0)
        y0, y1 = foot + L * .932, L / 2; nb = round(W / .34)  # hazard paint in clean slanted bars
        for i in range(-1, nb + 1):
            def f(u, v, i=i): x = -W / 2 + W * (i + u + v * 1.1) / nb; y = y0 + (y1 - y0) * v; return (min(max(x, -IN / 2), IN / 2), y, Z(y) + .001)
            if -W / 2 + W * (i + 2.1) / nb > -IN / 2 and -W / 2 + W * i / nb < IN / 2: m.add(surf(f, 1, 3), 'plain', HAZ if i % 2 else BLACK, jit=0, rough=.75, paint=lambda c, k=HAZ if i % 2 else BLACK: (mix(k, (.3, .3, .3), .5 * max(0, fbm(c, 2, 3, 2))),))
        y = foot + L * .2
        while y < L * .36:  # lit arrows, pointing up the ramp
            for s in (-1, 1):
                def f(u, v, s=s, y=y): x = v * .3 * W; yy = y + (.15 * W - x) * .72 + (u - .5) * .28; return (s * x, yy, Z(yy) + .008)
                m.add(surf(f if s > 0 else (lambda u, v: f(1 - u, v)), 2, 4), 'plain', c2, emis=.35, rough=.5, jit=0)
            y += 2.05
        for s in (-1, 1):
            X = s * (W / 2 - .05); n = 6 if size == 's' else 8
            E = [(foot + L * k / 22, Z(foot + L * k / 22)) for k in range(23)]  # channel section edge beam: web and two flanges
            for a, b, t0 in ((.0, .02, 0), (-.2, -.18, 0)): m.add(surf(lambda u, v, a=a, b=b: (lambda q: (s * (W / 2 - .1 + (.17 if q[0] else 0)), E[round(v * 22)][0], E[round(v * 22)][1] + (b if q[1] else a)))(((0, 1), (1, 1), (1, 0), (0, 0))[round((u if s > 0 else 1 - u) * 3)]), 3, 22), 'paintrust', (.7, .36, .03), jit=0)
            m.add(surf(lambda u, v: (s * (W / 2 - .02), E[round(v * 22)][0], E[round(v * 22)][1] + (0 - .18 * (u if s > 0 else 1 - u))), 2, 22), 'paintrust', (.7, .36, .03), jit=0)
            strip(m, [(s * (W / 2 + .045), y, z - .085) for y, z in E], c1, .02)
            for k in range(1, n): yy = foot + L * k / n; m.add(box(.12, .018, .17, 0, 1), 'paintrust', (.7, .36, .03), at=(s * (W / 2 + .02), yy, Z(yy) - .09))
            strip(m, [(s * (W / 2 + .1), y, .1) for y in (-L * .3, 0, L * .3, L * .48)], c2, .016)
            m.add(box(.12, L * .85, .12, .015, 1), 'paintrust', NAVY, at=(X, L * .065, .05))
            for i in range(n):
                ya = -L * .3 + L * .78 * i / n; yb = ya + L * .78 / n; z1 = Z(yb) - .2
                if z1 > .2: m.add(box(.1, .1, z1 - .08, .012, 1), 'paintrust', NAVY, at=(X, yb, (z1 + .1) / 2)); M, l = between((X, ya, .1), (X, yb, z1)); m.add(box(.055, .075, l, 0, 1), 'paintrust', NAVY, m=M @ T(0, 0, l / 2)); m.add(prism([(-.17, 0), (.05, 0), (.05, .2)], .014, 0, 1), 'paintrust', NAVY, at=(X + s * .055, yb, .1)); [m.add(cyl(.017, .014, 6, 0), 'steel', (.45, .45, .46), at=(X + s * .062, yb - .02 - .06 * q, .14), rot=(0, s * pi / 2, 0)) for q in (0, 1)]
            Xf = s * (W / 2 - .45); Lf = L * .61; m.add(lathe([(.0, 0), (.2, .0), (.31, .07), (.34, .16)] + [q for k in range(1, 4) for q in ((.34, Lf * k / 4 - .04), (.37, Lf * k / 4 - .035), (.37, Lf * k / 4 + .035), (.34, Lf * k / 4 + .04))] + [(.34, Lf - .16), (.31, Lf - .07), (.2, Lf), (0, Lf)], 18), 'paintrust', (.42, .075, .035), m=T(Xf, -L * .15, -.12) @ Rot(x=-pi / 2))
            beacon(m, h, .07, c2, True, s * (W / 2 + .06), L * .47)
        for k in range(3): z = .25 + k * (h - .55) / 3; m.add(box(W - .2, .08, .12, .012, 1), 'paintrust', NAVY, at=(0, L / 2 - .05, z))
        for x in (-W / 3, 0, W / 3): M, l = between((x - .4, L / 2 - .05, .1), (x + .4, L / 2 - .05, h - .25)); m.add(box(.06, .06, l, 0, 1), 'paintrust', NAVY, m=M @ T(0, 0, l / 2))
        m.add(box(1.5, .02, .5, .006, 1), 'paintrust', (.62, .62, .58), at=(0, L / 2 + .0, h * .5)); m.add(letters(f'NH {("41", "42")[var]}', .34, 1.1, 0, 0), 'plain', BLACK, m=T(0, L / 2 + .013, h * .5) @ Rot(z=pi), jit=0)
        waterline(m, .03); P.add(m, (1, .24), ao=1.4)
def weld(m, a, b, r=.011): m.add(tube([a, b], r, 5), 'paintrust', (.1, .13, .16), jit=0)
for var in range(3):  # sliding beam welded along a work barge
    R.seed(var); m = Model(f'rail_barge_m{var}'); L = 4; O = (.75, .4, .03); D = (.045, .11, .15); zd = -.97
    m.add(box(.34, L, .05, .008, 2), 'steel', (.72, .74, .78), at=(0, 0, -.025), rough=.8); m.add(box(.05, L, .3, 0, 1), 'paintrust', O, at=(0, 0, -.2)); m.add(box(.26, L, .04, .006, 1), 'paintrust', O, at=(0, 0, -.36))
    for s in (-1, 1): strip(m, [(s * .1, -L / 2 + .04, -.075), (s * .1, L / 2 - .04, -.075)], (CY, MA, CY)[var], .018); m.add(box(.012, L, .035, 0, 1), 'steel', (.62, .64, .68), at=(s * .166, 0, -.05))
    for y in (-1.5, -.5, .5, 1.5): m.add(prism([(-.008, -.34), (.008, -.34), (.008, -.05), (-.008, -.05)], .24, 0, 1), 'paintrust', O, at=(0, y, 0))
    for y in (-1, 1):
        m.add(box(.18, .18, .56, .015, 1), 'paintrust', NAVY, at=(0, y, -.67)); m.add(box(.4, .4, .03, .006, 1), 'paintrust', NAVY, at=(0, y, zd + .015)); m.add(box(.3, .3, .025, .005, 1), 'paintrust', NAVY, at=(0, y, -.392))
        for sx in (-1, 1): [m.add(cyl(.02, .025, 6, 0), 'steel', (.4, .41, .42), at=(sx * .15, y + sy * .15, zd + .028)) for sy in (-1, 1)]; m.add(prism([(0, 0), (.2, 0), (0, .24)], .016, 0, 1), 'paintrust', NAVY, m=T(sx * .09, y, zd + .03) @ Rot(z=-sx * pi / 2))
    def flank(c): k = max(0, 1 - abs(c.z + 1.28) / .13) * sm(-.1, .35, fbm((c.x, c.y * .6, c.z * 5), 1, 3, var)); return (mix(D, (.3, .3, .3), .8 * k), 'plain' if k > .3 else None)  # rub marks from years alongside
    m.add(box(1.7, L * .985, .55, .05, 2), 'paintrust', D, at=(0, 0, -1.27), jit=0, paint=flank); m.add(box(1.66, L * .985, .6, .05, 1), 'wreck', (.3, .1, .07), at=(0, 0, -1.8), jit=0)
    m.add(box(1.9, L * .99, .06, .015, 1), 'paintrust', D, at=(0, 0, zd - .03), jit=0)
    for s in (-1, 1): m.add(tube([(s * .95, -L / 2 + .02, zd - .06), (s * .95, L / 2 - .02, zd - .06)], .055, 10), 'plain', RUBBER); weld(m, (s * .47, -L / 2 + .03, zd), (s * .47, L / 2 - .03, zd))
    for y in (-.66, .66): weld(m, (-.93, y, zd), (.93, y, zd))
    ty = (-1, .3, 1.1)[var]; m.add(torus(.24, .1, 20, 10), 'tread', RUBBER, at=(.93, ty, -1.3), rot=(0, pi / 2, 0)); m.add(tube([(1.01, ty - .1, -1.12), (.9, ty, zd + .02), (1.01, ty + .1, -1.12)], .014, 5), 'steel', (.3, .3, .3))
    if var == 0: m.add(cyl(.24, .05, 20, .01), 'paintrust', (.5, .1, .04), at=(-.62, .1, zd)); [m.add(tube([(-.62 + .15 * math.cos(a), .1 + .15 * math.sin(a), zd + .055), (-.62 + .25 * math.cos(a), .1 + .25 * math.sin(a), zd + .065)], .014, 5), 'steel', (.4, .4, .4)) for a in [k * pi / 3 for k in range(6)]]; m.add(tube([(-.7, .1, zd + .05), (-.7, .1, zd + .1), (-.54, .1, zd + .1), (-.54, .1, zd + .05)], .012, 5), 'steel', (.5, .5, .5))
    if var == 1:
        for y in (.4, .8): m.add(lathe([(.1, 0), (.085, .03), (.08, .2), (.115, .23), (.115, .26), (0, .275)], 14), 'paintrust', HAZ, at=(-.62, y, zd))
        m.add(box(.34, .7, .025, .005, 1), 'paintrust', D, at=(-.62, .6, zd + .01)); m.add(rope([(-.62 + .13 * math.cos(t * .5) * (1 if t < 12 else -1), .6 + .27 * math.sin(t * .5), zd + .06 + t * .004) for t in range(26)], .02), 'plain', (.55, .45, .28))
    if var == 2: m.add(tube([(-.62, -.5, zd), (-.62, -.5, zd + .24), (-.62, -.42, zd + .33), (-.62, -.32, zd + .24)], .045, 10), 'paintrust', HAZ); m.add(box(.5, .62, .16, .02, 2), 'paintrust', (.05, .2, .22), at=(-.62, .75, zd + .09)); m.add(box(.54, .66, .03, .008, 1), 'paintrust', (.05, .2, .22), at=(-.62, .75, zd + .18)); m.add(letters('H9', .26, 1.05, 0, 0), 'plain', (.75, .75, .7), m=T(-.62, .75, zd + .197) @ Rot(z=-pi / 2) @ Rot(x=-pi / 2), jit=0)
    m.add(letters('NH 2085', .2, 1.1, 0, 0), 'plain', (.7, .7, .66), m=T(.853, -.1 if var != 1 else -1.1, -1.22) @ Rot(z=pi / 2), jit=0)
    P.add(m, (1, .3))
m = Model('rail_barge_e0'); m.add(box(.42, .1, .42, .02, 2), 'paintrust', (.75, .4, .03), at=(0, .05, -.22)); m.add(box(.44, .03, .06, .01, 1), 'plain', MA, at=(0, .1, -.1), emis=1, jit=0); m.add(prism([(0, 0), (.55, -.55), (.6, -1.1), (0, -1.1)], 1.7, .04, 2), 'paintrust', (.045, .11, .15), at=(0, 0, -1.0)); [m.add(cyl(.02, .02, 6, 0), 'steel', (.4, .4, .4), at=(x, .1, z), rot=(-pi / 2, 0, 0)) for x in (-.16, .16) for z in (-.36, -.18)]; P.add(m, (1, .5))
for i, (c, g, top) in enumerate((((.02, .3, .1), (.1, 1, .35), 'can'), ((.55, .03, .025), (1, .08, .06), 'cone'), ((.8, .5, .02), (1, .6, .08), 'x'))):
    R.seed(i); m = Model(f'solid_channelmark_{i}')
    m.add(lathe(smooth_profile([(.1, -.7), (.5, -.55), (.68, -.15), (.7, .05), (.68, .22), (.6, .3), (.2, .34), (0, .345)], 4), 28), 'paintrust', c, paint=lambda q: ((.75, .73, .68),) if .1 < q.z < .2 else (None,)); m.add(torus(.7, .05, 28, 8), 'plain', RUBBER, at=(0, 0, .1))
    for k in range(4):
        a = k * pi / 2 + .4; b = a + pi / 2; p = lambda t, a: (math.cos(a) * (.5 - .3 * t), math.sin(a) * (.5 - .3 * t), .32 + 1.65 * t)
        m.add(tube([p(0, a), p(1, a)], .032, 8), 'paintrust', c)
        for t in (.33, .66, 1): m.add(tube([p(t, a), p(t, b)], .02, 6), 'paintrust', c)
        for t in (0, .33, .66): m.add(tube([p(t, a), p(t + .33, b)], .014, 6), 'paintrust', c)
    m.add(torus(.33, .025, 36, 8), 'plain', g, at=(0, 0, 1.25), emis=1, jit=0); SG = T(0, -.43, .95) @ Rot(.18); m.add(box(.52, .02, .36, .012, 2), 'plain', (.75, .75, .72), m=SG); m.add(box(.46, .024, .3, .008, 1), 'plain', ((.02, .22, .08), (.45, .025, .02), (.03, .03, .03))[i], m=SG, jit=0); m.add(letters(('7', '12', '3')[i], .33, 1.05, .016, 0), 'plain', ((.85, .85, .8), (.85, .85, .8), (.9, .6, .04))[i], m=SG, jit=0)
    for sx in (-1, 1): [m.add(cyl(.013, .012, 6, 0), 'steel', (.4, .4, .4), m=SG @ T(sx * .235, -.012, sz * .155) @ Rot(pi / 2)) for sz in (-1, 1)]; m.add(tube([(sx * .5, .12, .28), (sx * .52, .12, .4), (sx * .52, -.12, .4), (sx * .5, -.12, .28)], .022, 6), 'steel', (.35, .35, .35))
    m.add(cyl(.16, .035, 14, .006), 'paintrust', c, at=(0, 0, .33)); m.add(torus(.655, .012, 32, 5), 'paintrust', c, at=(0, 0, .25)); beacon(m, 1.97, .1, g)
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
    M0 = T(0, 0, .52) @ Rot(tilt[0], tilt[1], tilt[2]); 0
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
    for s in (-1, 1):  # owner's name on both long sides, laid on the ribs
        bm = letters('PORT HARROW', .5, 1.06, 0, 0); m.add(bm, 'plain', (.74, .73, .68), m=M0 @ T(0, s * (W / 2 - .008), .25) @ Rot(z=0 if s < 0 else pi), jit=0, rough=.9)
        m.add(letters('NHRU 208 5', .16, 1.1, 0, 0), 'plain', (.74, .73, .68), m=M0 @ T(s * -1.2, s * (W / 2 - .008), .84) @ Rot(z=0 if s < 0 else pi), jit=0, rough=.9)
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
