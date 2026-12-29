# Pine Hollow: timber, rope, painted lake furniture.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('pine.bin'); ROPE = (.42, .32, .18)
def shade_(c, k): return tuple(q * k for q in c)
def ramp(size, var):
    L, W, h = RAMPS[size]; R.seed(var * 7 + len(size) + L); m = Model(f'ramp_wood_{size}{var}'); n = round(W / .275); pw = W / n; tone = [WOOD, GREY][var]
    def paint(co):
        t = co.y / L + .5; worn = fbm(co, 2.3, 4, var) + fbm(co, 11, 2, 5) * .5
        if t > .93 and worn > -.42: return ((.74, .72, .66) if int((co.x + W / 2) / (W / 8)) % 2 else (.62, .06, .03),)
        return (None,)
    for i in range(n):  # running boards, butt-jointed over a cross beam
        x = -W / 2 + (i + .5) * pw; j = R.choice((-.18, 0, .16)) * L
        for a, b in ((-L / 2, j), (j, L / 2)):
            bm = plank(pw - .012, b - a - .008, .045, .004, 7 if b - a > 3 else 5, b=.007); g = R.uniform(.72, 1.15); tw = R.uniform(-.004, .004)
            for v in bm.verts: v.co += Vector((x, (a + b) / 2, -.0225 + tw))
            m.add(bend(bm, L, h), 'wood', tuple(c * g for c in tone), paint=paint)
        for y in (-L * .46, j - .06, j + .06, L * .47):
            for q in (-.07, .07): m.add(cyl(.008, .006, 6, 0), 'steel', (.12, .1, .09), at=(x + q, y, rampz(y, L, h) - .003))
    chevrons(m, L, W, h, 'wood', (.85, .3, .03), rough=1.1, ragged=.5, nv=20, lift=.013)
    ys = [L * k for k in (-.36, -.18, 0, .18, .34, .485)]
    for y in ys: m.add(plank(.1, W + .16, .15, .01, 4), 'wood', DARK, m=T(0, y, rampz(y, L, h) - .125) @ Rot(z=pi / 2))
    for sx in (-1, 1):
        x = sx * (W / 2 + .035); bm = plank(.07, L * .985, .2, .006, 12)
        for v in bm.verts: v.co += Vector((x, 0, -.07))
        m.add(bend(bm, L, h), 'wood', (.5, .07, .035) if var == 0 else (.06, .16, .2), paint=lambda c: ((None,) if fbm(c, 3, 4, 8) > -.22 else (GREY,)))
        for y in ys[2:]:
            z = rampz(y, L, h); m.add(plank(.13, z + .75, .13, .01, 3), 'wood', DARK, m=T(sx * (W / 2 - .09), y, (z - .85) / 2) @ Rot(x=pi / 2))
            for dz in (-.02, -.13): m.add(bolt(.026, .02), 'rust', (.2, .1, .06), at=(x + sx * .035, y, z + dz), rot=(0, sx * pi / 2, 0))
        for a, b in ((ys[2], ys[3]), (ys[3], ys[4]), (ys[4], ys[5])):
            M, l = between((x + sx * .03, a, .12), (x + sx * .03, b, rampz(b, L, h) - .22)); m.add(plank(.1, l, .04, .005, 3), 'wood', WOOD, m=M @ T(0, 0, l / 2) @ Rot(x=pi / 2) @ Rot(y=pi / 2))
        for k in range(3):  # slatted cladding on the flank
            z = .1 + k * .19; y0 = -L / 2 + L * min(.9, ((-.35 + math.sqrt(.1225 + 2.6 * min(1, (z + .2) / h))) / 1.3)); l = L / 2 - y0
            if l > .6: m.add(plank(.03, l, .155, .012, 6), 'wood', shade_(GREY, R.uniform(.7, 1.1)), at=(sx * W / 2, y0 + l / 2, z))
        for y in (-L * .22, L * .06, L * .33): barrel(m, T(sx * (W / 2 - .5), y, -.16) @ Rot(x=pi / 2), tint=R.choice(((.04, .13, .22), (.4, .1, .04), (.07, .16, .1))))
        m.add(rope([(sx * (W / 2 + .06), -L * .3 + i * L * .028, max(.02, rampz(-L * .3 + i * L * .028, L, h) - .16 - .05 * abs(math.sin(i * .7)))) for i in range(28)], .02), 'plain', ROPE)
        lantern(m, (sx * (W / 2 + .1), L * .475, h + .03), 1.25); m.add(cyl(.045, .5, 10, .01), 'wood', DARK, at=(sx * (W / 2 + .1), L * .475, h - .48))
    for i in range(5): z = .16 + i * (h - .3) / 5; m.add(plank(.2, W, .035, .01, 5), 'wood', shade_(GREY, R.uniform(.7, 1.1)), m=T(0, L / 2 + .02, z) @ Rot(z=pi / 2) @ Rot(y=pi / 2))
    waterline(m); P.add(m, (1, .2), ao=1.6)
for s in RAMPS:
    for v in (0, 1): ramp(s, v)

def rail_mid(var):
    R.seed(40 + var); m = Model(f'rail_lograil_m{var}'); r = .235; L = 4.0
    bm = tube([(0, -L / 2 + L * i / 16, -r) for i in range(17)], r, 20, False)
    for v in bm.verts:
        w = min(1, (L / 2 - abs(v.co.y)) * 2.5); k = 1 + .07 * w * fbm(v.co, 2.2, 3, var * 9); v.co.x *= k; v.co.z = min(-r + (v.co.z + r) * k, 0)
        if v.co.z > -.035: v.co.z = 0  # shaved, waxed top
    m.add(bm, 'wood', (.42, .27, .15), paint=lambda c: ((.62, .43, .25),) if c.z > -.03 else ((.27, .17, .1), 'bark') if fbm(c, 2, 3, var) > .1 and c.z < -.12 else (None,))
    for sx in (-1, 1):  # crossed legs
        a, b = Vector((sx * .95, R.uniform(-.1, .1) + sx * .13, -3.6)), Vector((-sx * .27, sx * .13, -.16)); b += (b - a).normalized() * .16
        bark_log(m, [a.lerp(b, i / 5) for i in range(6)], .105, 'wood', (.23, .155, .1), 1, .14, 12)
    for k in range(5): m.add(rope([(math.cos(t) * .27 * (1 + .1 * math.sin(3 * t)), k * .045 - .09 + math.sin(t * .5) * .05, -r - .05 + math.sin(t) * .27) for t in [2 * pi * i / 22 for i in range(23)]], .021), 'plain', (.45, .33, .18))
    if var == 1: lantern(m, (.37, .16, -.62), 1.1); m.add(tube([(.37, .16, -.33), (.22, .13, -.27)], .008, 5), 'steel', IRON)
    if var == 2: m.add(rope(curve((-.3, 0, -.3), (-.5, 1.6, -.95), 14, .1), .02), 'plain', ROPE)
    P.add(m, (1, .3))
def rail_end():
    R.seed(9); m = Model('rail_lograil_e0'); r = .235  # iron collar and painted, sawn end past the rail
    m.add(tube([(0, -.02, -r), (0, .16, -r), (0, .3, -r), (0, .34, -r)], lambda t: r * (1 if t < .9 else .95), 20, True), 'wood', (.42, .27, .15), paint=lambda c: ((.75, .1, .04) if .1 < c.y < .3 else (.55, .38, .22),))
    m.add(tube([(0, -.05, -r), (0, .05, -r)], r + .012, 20, True), 'rust', (.16, .075, .04))
    for i in range(6): a = i * pi / 3; m.add(bolt(.02, .02), 'rust', (.12, .06, .04), m=T(math.cos(a) * (r + .012), 0, -r + math.sin(a) * (r + .012)) @ Rot(y=pi / 2 - a))
    P.add(m, (1, .4))
for v in range(3): rail_mid(v)
rail_end()

def buoys():
    R.seed(1); m = Model('solid_buoy_0')  # steel lake buoy with lamp
    m.add(lathe(smooth_profile([(.05, -.75), (.3, -.62), (.52, -.2), (.55, .02), (.54, .16), (.42, .3), (.36, .34)], 5), 32), 'paintrust', RED, paint=lambda c: ((.74, .72, .66),) if .05 < c.z < .17 else (None,))
    m.add(cyl(.38, .035, 28, .008), 'rust', (.25, .12, .07), at=(0, 0, .32))
    for i in range(12): a = i * pi / 6; m.add(bolt(.018, .02), 'steel', (.3, .28, .26), at=(math.cos(a) * .33, math.sin(a) * .33, .355))
    for i in range(4):
        a = i * pi / 2 + .4; b = a + pi / 2; m.add(tube([(math.cos(a) * .3, math.sin(a) * .3, .33), (math.cos(a) * .13, math.sin(a) * .13, 1.12)], .02, 8), 'paintrust', RED)
        m.add(tube([(math.cos(a) * .21, math.sin(a) * .21, .72), (math.cos(b) * .21, math.sin(b) * .21, .72)], .013, 6), 'paintrust', RED)
    m.add(cyl(.17, .03, 20, .006), 'paintrust', RED, at=(0, 0, 1.11)); beacon(m, 1.14, .085, (1, .5, .12)); m.add(torus(.09, .018, 14, 6), 'rust', (.2, .1, .06), at=(.5, 0, .22), rot=(pi / 2, .5, 0)); waterline(m, .02); P.add(m)
    m = Model('solid_buoy_1')  # wooden barrel buoy
    for i in range(16):
        bm = plank(.215, 1.15, .035, .004, 7, b=.006)
        for v in bm.verts: y = v.co.y; rr = .55 - .137 * (y / .575) ** 2; v.co = Vector((v.co.x * (rr / .55), rr + v.co.z, y))
        m.add(bm, 'wood', shade_(WOOD, R.uniform(.75, 1.15)), m=T(0, 0, .12) @ Rot(z=i * pi / 8), paint=lambda c: ((.75, .72, .64),) if .3 < c.z < .52 and fbm(c, 4, 3, 1) > -.3 else (None,))
    for z, r in ((-.28, .485), (-.02, .555), (.27, .553), (.55, .487)): m.add(lathe([(r + .004, -.028), (r + .016, -.022), (r + .016, .022), (r + .004, .028)], 32), 'rust', (.2, .1, .06), at=(0, 0, z))
    m.add(cyl(.41, .03, 24, .004), 'wood', DARK, at=(0, 0, .6)); m.add(cyl(.05, .75, 12, .012), 'wood', WOOD, at=(0, 0, .62)); m.add(torus(.1, .02, 14, 6), 'rust', (.18, .09, .05), at=(.22, .1, .7), rot=(pi / 2, 0, .5)); lantern(m, (0, 0, 1.36), 1.2)
    m.add(prism([(0, 0), (.38, .12), (0, .26)], .02, .005), 'plain', RED, at=(0, .05, 1.05)); m.add(rope([(.22 + .06 * math.cos(i * .5), .1 + .3 * i / 26, .66 - .9 * (i / 26) ** 2) for i in range(27)], .017), 'plain', ROPE); waterline(m, .02); P.add(m)
    m = Model('solid_buoy_2')  # stacked tyres with a striped spar
    m.add(torus(.4, .17, 32, 14), 'plain', (.028, .028, .03), at=(0, 0, -.02), rough=.95)
    for i in range(40): m.add(box(.035, .1, .15, .006, 1), 'plain', (.022, .022, .024), m=Rot(z=i * pi / 20) @ T(.555, 0, -.02), rough=.9)
    m.add(torus(.35, .15, 32, 14), 'plain', (.032, .031, .03), at=(.03, .02, .25), rough=.95); m.add(cyl(.33, .06, 20, .01), 'wood', DARK, at=(0, 0, .36))
    for z in range(5): m.add(cyl(.075, .22, 16, .004), 'wood', (WHITE, RED)[z % 2], at=(0, 0, .4 + z * .22))
    for i in range(3): m.add(rope(curve((math.cos(i * 2.1) * .42, math.sin(i * 2.1) * .42, .33), (0, 0, .95), 8, .03), .014), 'plain', ROPE)
    beacon(m, 1.5, .065, (1, .5, .12), False); waterline(m, 0); P.add(m)
def logs():
    R.seed(5); m = Model('solid_log_0'); bark_log(m, [(-1.25, .1, .1), (-.7, -.02, .13), (0, .03, .12), (.7, .0, .15), (1.3, -.08, .13)], .33, stubs=4); moss(m, .2, 1, amt=1.1); waterline(m, -.02); P.add(m)
    m = Model('solid_log_1'); bark_log(m, [(-1.2, .28, .05), (0, .34, .1), (1.2, .22, .06)], .27, stubs=3); bark_log(m, [(1.1, -.38, .02), (0, -.24, .1), (-1.05, -.3, .05)], .24, tint=(.3, .25, .2), stubs=2); bark_log(m, [(-.75, -.75, .2), (.1, 0, .36), (.75, .8, .26)], .15, tint=(.26, .2, .15), stubs=2)
    moss(m, .15, 1, amt=1.0); waterline(m, -.02); P.add(m)
    m = Model('solid_log_2')  # driftwood with its root plate
    bark_log(m, [(-1.2, .2, .08), (-.5, .06, .1), (.2, 0, .12), (.8, -.02, .2)], .27, 'wood', (.42, .37, .31), 3, .22, taper=1.15)
    for i in range(11):
        a = i * 2.4; l = R.uniform(.35, .75); d = Vector((.45, math.cos(a) * .8, math.sin(a) * .7)); p = Vector((.8, 0, .2)); m.add(tube([p, p + d * l * .5 + Vector((0, 0, .02)), p + d * l + Vector((R.uniform(0, .2), R.uniform(-.1, .1), R.uniform(-.1, .1)))], lambda t: .1 * (1 - .8 * t), 8, True, .3, 5), 'wood', (.38, .33, .27))
    waterline(m, -.02); P.add(m)
def docks():
    def deck(m, w, l, z, n, gone=(), tone=GREY):
        G_ = [R.uniform(.7, 1.15) for _ in range(17)]
        for i in range(n):
            if i in gone: continue
            m.add(plank(l / n - .014, w, .04, .008, 5), 'wood', tuple(c * g_ for c in tone for g_ in [G_[i % 17]]), m=T(0, -l / 2 + (i + .5) * l / n, z - .02) @ Rot(z=pi / 2 + R.gauss(0, .006)))
            for sx in (-w * .42, w * .42): m.add(cyl(.009, .006, 6, 0), 'rust', (.12, .07, .05), at=(sx, -l / 2 + (i + .5) * l / n, z - .002))
        for sx in (-w * .42, 0, w * .42): m.add(plank(.07, l - .04, .15, .006, 4), 'wood', DARK, at=(sx, 0, z - .12))
    def post(m, x, y, z, r=.095): bark_log(m, [(x, y, -3), (x, y, -1), (x + .01, y, 0), (x, y + .01, z)], r, 'wood', (.24, .18, .125), 0, .1, 14, taper=.92); m.add(cyl(r * 1.02, .05, 14, .012, r1=r * .6), 'rust', (.22, .11, .065), at=(x, y, z))
    R.seed(11); m = Model('solid_dock_0'); deck(m, 2.5, 2.5, .62, 14)
    for x in (-1.2, 1.2):
        for y in (-1.2, 1.2): post(m, x, y, 1.0)
    ladder(m, 0, -1.27, -.7, .62, rot=pi); lantern(m, (-1.2, -1.2, 1.05), 1.5); m.add(rope(curve((1.2, -1.2, .9), (1.2, 1.2, .9), 16, .14), .025), 'plain', ROPE); m.add(rope([(1.2 + math.cos(t) * .115, 1.2 + math.sin(t) * .115, .8 + t * .008) for t in [i * .45 for i in range(40)]], .02), 'plain', ROPE)
    m.add(torus(.3, .11, 24, 10), 'plain', (.03, .03, .03), at=(1.33, 0, .28), rot=(0, pi / 2, 0)); waterline(m, .1); P.add(m, ao=1.6)
    m = Model('solid_dock_1'); deck(m, 2.4, 2.6, .5, 14, (3, 4, 9, 13), (.24, .2, .16))
    for x, y, z in ((-1.15, -1.25, .8), (1.15, -1.2, .35), (-1.15, 1.2, 1.0), (1.2, 1.25, .7)): post(m, x, y, z)
    m.add(plank(.17, 1.9, .04, .02, 5), 'wood', GREY, m=T(.35, -.45, .35) @ Rot(x=-.42, z=.5)); m.add(plank(.17, 1.4, .04, .02, 5), 'wood', GREY, m=T(-.5, 1.1, .3) @ Rot(x=.5, z=-.7)); lantern(m, (-1.15, 1.2, 1.05), 1.5)
    m.add(rope(curve((-1.15, -1.25, .7), (1.15, -1.2, .25), 16, .2), .022), 'plain', ROPE); waterline(m, .12); P.add(m, ao=1.6)
    m = Model('solid_dock_2'); deck(m, 2.5, 2.3, .52, 13, (), WOOD)  # swim float on barrels
    for x in (-.8, .8):
        for y in (-.55, .5): barrel(m, T(x, y, .1) @ Rot(x=pi / 2), .29, .9, R.choice(((.04, .13, .22), (.45, .28, .03))))
    for sx in (-1, 1): m.add(plank(.05, 2.34, .17, .006, 4), 'wood', (.6, .57, .5), at=(sx * 1.27, 0, .43))
    ladder(m, .5, 1.17, -.6, .52); m.add(cyl(.028, 1.5, 10, .006), 'steel', (.6, .6, .6), at=(-1.1, -1, .5)); m.add(surf(lambda u, v: (-1.1 + u * .62, -1 + .07 * math.sin(u * 7 + v), 1.55 + v * .4 - u * .05), 10, 5, thick=.006), 'plain', ORANGE, jit=0); lantern(m, (1.05, -.95, .52), 1.5)
    m.add(box(.62, .42, .28, .05, 3), 'plain', (.05, .22, .4), at=(.35, -.3, .66)); m.add(box(.64, .44, .08, .03, 3), 'plain', WHITE, at=(.35, -.3, .83)); waterline(m, .1); P.add(m, ao=1.6)
def rocks():
    for i, (s, sx, sy, sz) in enumerate(((3, 1.55, 1.4, 1.35), (8, 1.45, 1.6, 1.3), (14, 1.3, 1.25, 1.42))):
        R.seed(60 + i); m = Model(f'solid_rock_{i}'); m.add(rock(s, sx, sy, sz, 5, 18, .74, .1, 1.5), 'rock', (.3, .285, .265), at=(0, 0, -.05))
        if i != 1: m.add(rock(s + 40, .62, .5, .5, 4), 'rock', (.27, .26, .25), at=(.95 - 1.9 * (i == 2), -.75, .02))
        if i == 1: m.add(rock(s + 41, .75, .6, .62, 4), 'rock', (.31, .29, .27), at=(-.7, .7, .3))
        def foot(c):  # down to the bed: in Coral's clear water it hung in the middle
            if c.z > -.4: return c
            t = min(1, (-.4 - c.z) / .95); k = 1 + .15 * t + .35 * t ** 3 / (1.15 - t); return Vector((c.x * k, c.y * k, -.4 - t * 6))
        m.warp(foot)
        moss(m, .12, 2, amt=.85, seed=i * 5 + 1, f=1.3); waterline(m, .02, (.045, .045, .03), .3); P.add(m, (1, .12), tri=True, ao=1.5)
def hull(m, L, B, D, layer, tint, inner, n=26, k=14, rocker=.28, thick=.03, M=Matrix(), gunnel=WOOD, lift=.94):
    def f(u, v):
        t = v * 2 - 1; b = B * max(0, 1 - abs(t) ** 2.6) ** .75 + .006; a = (u - .5) * pi; dep = D * (1 - .12 * abs(t) ** 3); c = max(math.cos(a), 0)
        return (math.sin(a) * b, t * L / 2 * (1 - .03 * c), -(c ** .8) * dep + rocker * abs(t) ** 3 + D * lift)
    def g(u, v): x, y, z = f(1 - u, v); a = (.5 - u) * pi; return (x - math.sin(a) * thick, y, z + thick * max(math.cos(a), 0))
    m.add(surf(f, k, n), layer, tint, m=M); m.add(surf(g, k, n), 'wood', inner, m=M)
    for s in (0, 1): m.add(tube([Vector(f(s, j / n)) + Vector((0, 0, .008)) for j in range(n + 1)], .024, 8), 'wood', gunnel, m=M)
    return f
def canoes():
    R.seed(21); m = Model('solid_canoe_0'); M = Rot(z=.35); f = hull(m, 3.3, .46, .42, 'plain', (.42, .05, .03), (.45, .28, .14), M=M)
    for j in range(3, 24): m.add(tube([Vector(f(.04 + .92 * i / 10, j / 26)) * .985 + Vector((0, 0, .02)) for i in range(11)], .011, 5), 'wood', (.5, .32, .17), m=M)
    for y in (-.85, .75): m.add(plank(.24, .8, .025, .004, 3), 'wood', WOOD, m=M @ T(0, y, .22) @ Rot(z=pi / 2))
    m.add(tube([(.12, -1.0, .32), (-.2, .3, .36)], .017, 8), 'wood', (.55, .36, .2), m=M); m.add(box(.16, .46, .022, .01, 2), 'wood', (.6, .38, .2), m=M @ T(-.26, .52, .365) @ Rot(z=.24)); m.add(box(.4, .34, .22, .05, 3), 'plain', (.1, .16, .06), m=M @ T(.02, -.2, .13)); lantern(m, tuple(M @ Vector((0, 1.38, .46))), 1.0)
    m.add(rope([tuple(M @ Vector((.05 * math.sin(i), 1.55 + i * .02, .5 - i * .035))) for i in range(18)], .014), 'plain', ROPE); P.add(m)
    m = Model('solid_canoe_1'); hull(m, 3.2, .5, .44, 'plain', (.04, .17, .13), (.4, .25, .13), lift=.62, M=T(0, 0, .42) @ Rot(z=-.5) @ Rot(y=pi + .12), gunnel=(.5, .32, .17))  # capsized
    m.add(tube([Rot(z=-.5) @ Vector((0, -1.45 + 2.9 * i / 12, .6 - .22 * abs(i / 6 - 1) ** 3)) for i in range(13)], .022, 6), 'wood', WOOD); m.add(tube([(-1, .6, .03), (.35, 1.05, .05)], .018, 8), 'wood', (.55, .36, .2)); m.add(box(.17, .48, .022, .01, 2), 'wood', (.6, .38, .2), m=T(-1.2, .53, .03) @ Rot(z=1.25)); waterline(m, 0); P.add(m)
    m = Model('solid_canoe_2'); M = Rot(z=1.0); f = hull(m, 2.9, .68, .46, 'wood', (.62, .6, .54), (.33, .24, .16), rocker=.16, M=M, gunnel=(.08, .22, .3))  # rowing boat
    for j in range(4):
        for u in (.09 + j * .075, .91 - j * .075): m.add(tube([Vector(f(u, .06 + .88 * i / 24)) * 1.012 for i in range(25)], .009, 5), 'wood', (.5, .48, .43), m=M)
    for y in (-.8, 0, .75): m.add(plank(.26, 1.18, .03, .004, 3), 'wood', WOOD, m=M @ T(0, y, .2) @ Rot(z=pi / 2))
    for s in (-1, 1): m.add(tube([(s * .2, -.9, .34), (s * 1.0, .55, .28)], .02, 8), 'wood', (.55, .36, .2), m=M); m.add(tube([(s * .66, -.1, .28), (s * .66, -.1, .42)], .016, 6), 'steel', IRON, m=M)
    lantern(m, tuple(M @ Vector((0, -1.2, .42))), 1.3); waterline(m, 0); P.add(m)
def ducks():
    # Bathtub-sized painted decoys, adrift from some lakeside fair.
    def duck(name, head, neck, breast, body, wing, tail, bill, seed):
        R.seed(seed); m = Model(name); stripe = lambda c, k: tuple(q * (.75 + .4 * (math.sin(c.y * k + c.z * 9) > 0)) for q in wing)
        def shape(u, v):
            a = u * 2 * pi; q = max(math.sin(pi * v), 0); z0 = .16 + .12 * v ** 2 + .36 * max(0, v - .72) ** 1.2
            return (math.cos(a) * q ** .62 * .52, .78 - 1.6 * v, z0 + math.sin(a) * (.4 * q ** .7 if math.sin(a) > 0 else .3 * q ** .6))
        def col(c):
            if c.y > .28 and c.z < .5: return (breast,)
            if abs(c.x) > .3 and -.62 < c.y < .3 and c.z > .16: return (stripe(c, 16),)
            return (tail if c.y < -.55 else body,)
        m.add(surf(shape, 28, 26, True), 'wood', body, paint=col, jit=0, rough=.75)
        for s in (-1, 1):
            m.add(surf(lambda u, v, s=s: (s * (.5 * math.sin(pi * (.12 + .76 * v)) ** .5 + .035 * math.sin(pi * u) ** .5 - .02), .34 - 1.02 * v, .2 + .3 * u + .1 * v), 8, 18, thick=.012), 'wood', wing, paint=lambda c: ((.02, .1, .42),) if -.36 < c.y < -.16 and c.z < .36 else (stripe(c, 20),), jit=0, rough=.75)
            m.add(ball(.03, 10, 8), 'plain', (.01, .01, .01), at=(s * .165, .72, .77), rough=.1); m.add(torus(.034, .008, 12, 5), 'plain', (.7, .45, .05), at=(s * .163, .72, .77), rot=(0, pi / 2, 0))
        m.add(tube([(0, .5, .32), (0, .57, .5), (0, .58, .62)], lambda t: .2 - .05 * t, 18, False), 'wood', WHITE if neck else head, jit=0, rough=.75); m.add(ball(.2, 24, 16), 'wood', head, m=T(0, .62, .72) @ S(.92, 1.16, .95), jit=0, rough=.7)
        m.add(surf(lambda u, v: (.095 * math.cos(u * 2 * pi) * (1 + .25 * v), .8 + .27 * v, .685 - .03 * v + .045 * math.sin(u * 2 * pi) * (1 - .55 * v)), 14, 8, True), 'plain', bill, jit=0, rough=.6); m.add(ball(.1, 14, 8), 'plain', bill, m=T(0, 1.06, .655) @ S(1.17, .45, .24), jit=0, rough=.6)
        m.add(torus(.05, .012, 12, 6), 'steel', IRON, at=(0, .74, .12), rot=(0, pi / 2, 0)); waterline(m, -.04); P.add(m)
    duck('solid_duck_0', (.015, .16, .07), True, (.19, .07, .03), (.42, .4, .36), (.33, .3, .26), (.05, .05, .05), (.65, .5, .06), 1)
    duck('solid_duck_1', (.26, .16, .09), False, (.3, .19, .1), (.28, .18, .1), (.2, .125, .07), (.4, .3, .2), (.5, .25, .05), 2)
    duck('solid_duck_2', (.8, .78, .72), False, (.8, .78, .72), (.82, .8, .74), (.72, .7, .66), (.75, .73, .7), (.8, .3, .03), 3)
buoys(); logs(); docks(); rocks(); canoes(); ducks()
R.seed(2); m = Model('item_pine'); lantern(m, (0, 0, -.4), 2.9, (1, .66, .25), (.62, .4, .12)); P.add(m, (1,))  # collectible: a brass lantern
P.save()
