# Coral Cay: resort inflatables, reef markers, sand.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hard import *
from shipkit import letters, facing
P = Pack('coral.bin'); AQUA, SUN, CORAL, SAND = (.02, .42, .5), (.95, .55, .04), (.85, .14, .09), (.72, .58, .4)
def scuff(col, seed=0, foot=None, k=.22):
    """Sun-bleached and scuffed vinyl, dirtier towards the foot."""
    def f(c):
        d = max(0, fbm((c.x * 1.6, c.y * .5, c.z), 1, 3, seed)) * k + (.3 * sm(foot + .9, foot, c.y) if foot is not None else 0); return (mix(col, (.3, .3, .26), min(.6, d)),)
    return f
def handle(m, p, d, out, tint=(.03, .03, .035)):
    """Webbing grab handle: two welded patches and a loop. d = direction along the tube."""
    p, d, out = Vector(p), Vector(d).normalized(), Vector(out).normalized()
    for s in (-1, 1): M, _ = between(p + d * s * .13, p + d * s * .13 + out * .012); m.add(cyl(.065, .012, 12, 0), 'plain', tint, m=M, rough=.7)
    m.add(tube([p + d * -.13, p + d * -.08 + out * .06, p + d * .08 + out * .06, p + d * .13], .014, 6), 'plain', tint)
def valve(m, p, out, tint=WHITE):
    p, out = Vector(p), Vector(out).normalized(); M, _ = between(p, p + out); m.add(cyl(.085, .016, 16, .004), 'plain', (.05, .06, .07), m=M); m.add(cyl(.058, .035, 14, .008), 'plain', tint, m=M @ T(0, 0, .014)); m.add(tube([p + out * .05, p + out * .07 + Vector((.05, .05, 0)), p + out * .01 + Vector((.09, .09, -.02))], .008, 5), 'plain', (.05, .06, .07))
for size, (L, W, h) in RAMPS.items():  # inflatable slide: lengthwise air chambers, side bolsters, quilted walls, two floats
    for var in (0, 1):
        R.seed(var + 3); m = Model(f'ramp_slider_{size}{var}'); a, b, c2 = ((AQUA, SUN, (.012, .16, .24)), (CORAL, (.05, .3, .55), (.02, .1, .26)))[var]; n = 10 if size == 'x' else 8; IN = W - .16; lw = IN / n; foot = -L / 2
        def top(x, y): s = ((x + IN / 2) / lw % 1) * 2 - 1; return rampz(y, L, h) - .062 * (1 - math.sqrt(max(0, 1 - .97 * s * s)))
        def lane(i, y0, y1, nv, col):
            x0 = -IN / 2 + lw * i; m.add(surf(lambda u, v: (lambda x, y: (x, y, top(min(max(x, x0 + 1e-4), x0 + lw - 1e-4), y)))(x0 + lw * (.5 - .5 * math.cos(u * pi)), y0 + (y1 - y0) * v), 8, nv), 'plain', col, jit=0, rough=.34, paint=scuff(col, i, foot))
        for i in range(n):
            o = min(i, n - 1 - i); lane(i, foot, L * .43, 30, WHITE if o == 0 else a if o % 2 else mix(a, c2, .4)); lane(i, L * .43, L * .5, 3, b if i % 2 else WHITE)
        for i in range(1, n): m.add(tube([(-IN / 2 + lw * i, y, rampz(y, L, h) - .052) for y in [foot + L * k / 16 for k in range(17)]], .011, 5), 'plain', c2, jit=0, rough=.5)  # welded seams
        m.add(surf(lambda u, v: ((.5 - u) * IN, foot + v * L, rampz(foot + v * L, L, h) - .16), 4, 14), 'plain', c2, jit=0)
        k0 = 0; y = foot + L * .2
        while y < L * .36:  # printed arrows with a dark edge
            for col, wd, up, xx in ((c2, .46, .008, .335), (WHITE, .3, .015, .31)):
                H = xx * W
                for i in range(n):  # chamber by chamber, so the print follows every bulge
                    x0 = -IN / 2 + lw * i; xa, xb = max(x0, -H), min(x0 + lw, H)
                    if xb - xa < .02: continue
                    N = [x0 + lw * (.5 - .5 * math.cos(q * pi / 8)) for q in range(9)]; X_ = [xa] + [q for q in N if xa + .004 < q < xb - .004] + [xb]
                    def f(u, v, X_=X_, x0=x0, y=y): x = X_[round(u * (len(X_) - 1))]; yy = y + (.5 * H - abs(x)) * .72 + (v - .5) * wd; return (x, yy, top(min(max(x, x0 + 1e-4), x0 + lw - 1e-4), yy) + up)
                    m.add(surf(f, len(X_) - 1, 3), 'plain', col, jit=0, rough=.42, paint=scuff(col, 9, None, .16))
            y += 2.05
        for s in (-1, 1):
            X = s * (W / 2 - .02); E = [(X, y, rampz(y, L, h) - .15) for y in [foot + .02 + (L - .04) * k / 26 for k in range(27)]]
            m.add(tube(E, lambda t: .172 * min(1, .55 + 9 * min(t, 1 - t)), 14, True), 'plain', b, jit=0, rough=.32, paint=scuff(b, 3, foot, .18))
            y0 = -L * .2; P_ = max(5, round((L * .7) / .8)); zb = -.12
            def wall(u, v, s=s): yy = y0 + (L * .5 - y0) * u; q = (u * P_ % 1) * 2 - 1; zt = rampz(yy, L, h) - .26; z = zb + (zt - zb) * v; r_ = math.sqrt(max(0, 1 - .96 * q * q)) * math.sqrt(max(0, 1 - .9 * (2 * v - 1) ** 2)); return (s * (W / 2 - .1 + .13 * r_), yy, z)
            m.add(surf(wall if s > 0 else (lambda u, v: wall(1 - u, v)), P_ * 6, 7), 'plain', WHITE, jit=0, rough=.36, paint=lambda c: (mix(WHITE if int((c.y - y0) / (L * .5 - y0) * P_ - 1e-4) % 2 else a, (.3, .33, .25), .5 * sm(.5, -.05, c.z)),))
            for k in range(P_ + 1): yy = y0 + (L * .5 - y0) * k / P_; zt = rampz(yy, L, h) - .2; (zt > .2) and m.add(box(.018, .055, zt + .14, .004, 1), 'plain', c2, at=(s * (W / 2 - .075), yy, (zt - .14) / 2), jit=0)  # webbing over the seams
            fl = [(X, -L * .33 + (L * .87) * k / 14, -.02) for k in range(15)]; m.add(tube(fl, lambda t: .27 * math.sqrt(max(.02, 1 - max(0, 1 - t / .07) ** 2)) * math.sqrt(max(.02, 1 - max(0, 1 - (1 - t) / .05) ** 2)), 14), 'plain', c2, jit=0, rough=.36)
            for k in range(4): yy = -L * .22 + L * .2 * k; m.add(torus(.274, .012, 20, 5), 'plain', (.03, .03, .035), at=(X, yy, -.02), rot=(pi / 2, 0, 0)) if yy < L * .5 else 0
            for k in range(5): yy = foot + L * (.12 + .185 * k); d = Vector((0, .2, rampz(yy + .1, L, h) - rampz(yy - .1, L, h))); handle(m, (s * (W / 2 + .15), yy, rampz(yy, L, h) - .13), d, (s, 0, 0))
            valve(m, (s * (W / 2 + .12), foot + L * .3, rampz(foot + L * .3, L, h) - .07), (s * .8, 0, .6)); valve(m, (X, L * .5 - .02, h - .15), (0, 1, 0), b)
            m.add(cyl(.06, .02, 12, .004), 'steel', (.7, .72, .73), at=(X, foot + .2, rampz(foot + .2, L, h) - .0)); m.add(torus(.045, .01, 14, 6), 'steel', (.75, .77, .78), at=(X, foot + .13, rampz(foot + .13, L, h) + .02), rot=(1.2, 0, 0)); m.add(rope([(X, foot + .1, .02), (X + s * .12, foot - .1, -.18), (X + s * .3, foot - .25, -.6), (X + s * .45, foot - .3, -1.3)], .016), 'plain', (.72, .62, .4))
            m.add(tube([(s * (W / 2 + .02), L * .488, h - .1), (s * (W / 2 + .02), L * .488, h + .34)], .026, 8), 'steel', (.78, .8, .8)); m.add(ball(.09, 14, 10), 'plain', b, at=(s * (W / 2 + .02), L * .488, h + .4), emis=.7, jit=0)
            bm = letters('CORAL CAY', lw * .62, 1.1, 0, .2)  # printed along the white lane, read going up
            for v in bm.verts: x, y = s * (IN / 2 - lw / 2) - v.co.z, v.co.x + L * .12; v.co = Vector((x, y, top(x, y) + .014))
            m.add(facing(bm, lambda c: (0, 0, 1)), 'plain', b if var else c2, jit=0, rough=.5)
        m.add(tube([(-W / 2 + .06, foot + .05, -.075), (W / 2 - .06, foot + .05, -.075)], .075, 12), 'plain', b, jit=0, rough=.34)
        nb = 4; rb = (h - .2) / nb / 2
        for k in range(nb): m.add(tube([(-W / 2 + .08, L / 2 - rb * .55, .02 + rb + 2 * rb * k), (W / 2 - .08, L / 2 - rb * .55, .02 + rb + 2 * rb * k)], rb * 1.06, 12), 'plain', a if k % 2 else WHITE, jit=0, rough=.34)
        waterline(m, -.05, (.12, .2, .12), .12, .5); P.add(m, (1, .21), ao=1.0, sharp=.9)
def bar(m, w, h_, L, tint, layer='plain', at=(0, 0, 0), r=.03, **k):  # moulded beam with rounded shoulders, its top at at.z
    q = [(-w / 2, -h_ * .5), (-w / 2, -r)] + [(-w / 2 + r - r * math.cos(t), -r + r * math.sin(t)) for t in (.5, 1.1)] + [(-w / 2 + r, 0), (-w * .17, 0), (w * .17, 0), (w / 2 - r, 0)] + [(w / 2 - r + r * math.sin(t), -r + r * math.cos(t)) for t in (.5, 1.1)] + [(w / 2, -r), (w / 2, -h_ * .5), (w * .36, -h_), (-w * .36, -h_), (-w / 2, -h_ * .5)]
    m.add(surf(lambda u, v: (lambda p: (at[0] + p[0], at[1] + (v - .5) * L, at[2] + p[1]))(q[round((1 - u) * (len(q) - 1))]), len(q) - 1, 8), layer, tint, **k)
GAL = (.62, .65, .66)
for var in range(3):  # park rail: moulded beam on galvanised frames, on cube floats or drums
    R.seed(var); m = Model(f'rail_pontoon_m{var}'); L = 4; c1, c2 = ((WHITE, AQUA), (SUN, WHITE), (WHITE, CORAL))[var]
    bar(m, .46, .13, L - .014, c1, rough=.34, jit=0, paint=scuff(c1, var, None, .2)); m.add(box(.15, L - .014, .004, .001, 1), 'plain', c2, at=(0, 0, .0005), jit=0, rough=.4, paint=scuff(c2, 5, None, .3))
    for s in (-1, 1):
        m.add(tube([(s * .245, -L / 2, -.1), (s * .245, 0, -.1), (s * .245, L / 2, -.1)], .03, 10, False), 'steel', GAL)
        for y in (-1.92, 1.92): m.add(box(.03, .13, .1, .008, 1), 'steel', GAL, at=(s * .283, y, -.1)); m.add(cyl(.022, .02, 6, 0), 'steel', IRON, at=(s * .296, y, -.1), rot=(0, s * pi / 2, 0))
        for y in (-1.2, 0, 1.2): m.add(cyl(.018, .012, 6, 0), 'steel', IRON, at=(s * .229, y, -.055), rot=(0, s * pi / 2, 0))
    for y in (-1, 1):
        m.add(box(.5, .09, .05, .01, 1), 'steel', GAL, at=(0, y, -.155)); m.add(box(.62, .11, .05, .01, 1), 'steel', GAL, at=(0, y, -.985))
        for s in (-1, 1): m.add(tube([(s * .2, y, -.16), (s * .28, y, -.98)], .032, 8), 'steel', GAL); m.add(cyl(.024, .03, 6, 0), 'steel', IRON, at=(s * .28, y + .035, -.965)); m.add(tube([(s * .24, y - .04, -.36), (s * .24, y - .75, -.13)], .02, 6), 'steel', GAL)
        m.add(tube([(-.24, y, -.6), (.24, y, -.6)], .02, 6), 'steel', GAL)
    if var != 1:
        for i in range(8):
            for s in (0,):
                y = -1.75 + i * .5; c = (AQUA, WHITE, SUN, WHITE)[(i + var) % 4] if var == 0 else (CORAL, WHITE, AQUA, WHITE)[i % 4]
                bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(.62, .488, .46), verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.055, segments=1, profile=.6, affect='EDGES'); m.add(bm, 'plain', c, at=(0, y, -1.245), rough=.5, jit=.04, wear=.3)
                m.add(box(.4, .3, .012, .004, 1), 'plain', tuple(q * .8 for q in c), at=(0, y, -1.012), jit=0, rough=.6)
        for i in range(9): [m.add(cyl(.05, .035, 8, 0), 'plain', (.04, .045, .05), at=(x, -2 + i * .5 + (.03 if i == 0 else -.03 if i == 8 else 0), -1.045)) for x in (-.26, .26)]  # joining pins on the lugs
    else:
        for i, y in enumerate((-1.62, -.56, .56, 1.62)): m.add(lathe([(0, -.315), (.24, -.315), (.27, -.29), (.27, -.08), (.285, -.065), (.27, -.05), (.27, .05), (.285, .065), (.27, .08), (.27, .29), (.24, .315), (0, .315)], 10), 'plain', rough=.5, m=T(0, y, -1.27) @ Rot(y=pi / 2), tint=(AQUA, SUN, CORAL, AQUA)[i]); [m.add(torus(.283, .012, 10, 4), 'plain', (.03, .03, .035), at=(x, y, -1.27), rot=(0, pi / 2, 0)) for x in (-.2, .2)]
        for s in (-1, 1): m.add(box(.06, L - .02, .07, .01, 1), 'steel', GAL, at=(s * .27, 0, -.985)); m.add(box(.06, L - .02, .05, .01, 1), 'steel', GAL, at=(s * .27, 0, -1.55))
    waterline(m, -1.22, (.1, .16, .08), .12, .5); P.add(m, (1, .24))
m = Model('rail_pontoon_e0'); m.add(surf(lambda u, v: (lambda a, t: ((.23 - .06 * (1 - math.sqrt(max(0, 1 - t * t)))) * math.copysign(abs(math.cos(a)) ** .45, math.cos(a)), t * .3, -.075 + (.075 - .045 * t ** 3) * math.copysign(abs(math.sin(a)) ** .5, math.sin(a))))(-u * 2 * pi, v), 14, 5, True), 'plain', CORAL, rough=.34, jit=0); m.add(ball(.075, 8, 5), 'plain', CORAL, m=T(0, .29, -.07) @ S(2.2, .5, .8), rough=.34, jit=0)
[m.add(cyl(.03, .02, 6, 0), 'steel', GAL, at=(s * .225, .06, -.07), rot=(0, s * pi / 2, 0)) for s in (-1, 1)]; m.add(tube([(0, .12, -.12), (0, .12, -1.4)], .045, 10), 'steel', GAL); P.add(m, (1, .4))
def barn(m, r, z0, z1, n, x=0, y=0):
    for _ in range(n): a = R.random() * 2 * pi; m.add(cyl(R.uniform(.02, .045), R.uniform(.02, .05), 6, 0, r1=.012), 'barnacle', (.62, .58, .5), m=T(x + math.cos(a) * r, y + math.sin(a) * r, R.uniform(z0, z1)) @ Rot(z=a) @ Rot(y=pi / 2))
R.seed(4); m = Model('solid_reefpole_0'); m.add(tube([(0, 0, -3), (0, 0, 0), (.02, .03, 2.2)], .15, 16, True, .06), 'wood', (.33, .25, .17), paint=lambda c: (WHITE,) if 1.1 < c.z < 1.45 and fbm(c, 5) > -.35 else (None,)); barn(m, .15, -.1, .35, 60)
m.add(prism([(-.42, 1.62), (.42, 1.62), (0, 2.38)], .05, .01), 'plain', (.8, .08, .04), rot=(0, 0, pi / 2), at=(0, -.17, 0), emis=.05); m.add(prism([(-.27, 1.7), (.27, 1.7), (0, 2.2)], .06, .01), 'plain', WHITE, rot=(0, 0, pi / 2), at=(0, -.175, 0), emis=.1); m.add(letters('!', .5, 1, .212, 0), 'plain', (.03, .03, .03), at=(0, 0, 1.9), jit=0); beacon(m, 2.2, .06, (1, .55, .1), False); m.add(rock(5, .55, .5, .4, 4, 12, .8, .3, 3), 'barnacle', (.5, .3, .28), at=(0, 0, -.25)); waterline(m, .1); P.add(m)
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
        m.add(surf(f, 18, 24, True), 'plain', WHITE, rough=.35, jit=0, paint=lambda c: (c1,) if .16 < c.z < .235 else ((c2,) if c.z < .02 else (None,)))
        m.add(surf(lambda u, v, sx=sx: Vector((sx * .95, -1.75, .13)).lerp(Vector(f(1 - u, 0, sx)), 1 - v) - Vector((0, .025 * v * (2 - v), 0)), 20, 3), 'plain', WHITE, rough=.35, jit=0)  # closed stern
        m.add(cyl(.03, .02, 10, .004), 'steel', (.5, .5, .5), at=(sx * .95, -1.775, .2), rot=(pi / 2, 0, 0)); m.add(cyl(.09, .012, 16, .003), 'plain', (.05, .05, .055), at=(sx * .95, .15, .325)); m.add(tube([(sx * .95, 1.5, .35), (sx * .95, 1.62, .41), (sx * .95, 1.7, .37)], .012, 6), 'steel', (.7, .7, .7))
        for k in range(6): y = -.85 + k * .28; m.add(tube([(sx * .8, y, .355), (sx * .87, y + .07, .335), (sx * .8, y + .14, .355)], .008, 3), 'plain', (.75, .74, .7))  # lacing
        m.add(tube([(sx * .82, -.93, .362), (sx * .82, .72, .362)], .012, 6), 'plain', (.6, .6, .58))
        m.add(surf(lambda u, v, sx=sx: (sx * .95 + (u - .5) * .03, -1.72 - .14 * v, .32 - .75 * v * (1 - .1 * u)), 3, 4, thick=.03), 'plain', c2); m.add(tube([(sx * .95, -1.9, .33), (sx * .75, -1.35, .42)], .015, 6), 'steel', (.6, .6, .6))
    for y in (-.95, .75): m.add(tube([(-1.02, y, .34), (1.02, y, .34)], .05, 12), 'steel', (.72, .74, .75))
    m.add(surf(lambda u, v: ((u - .5) * 1.7, -.93 + v * 1.65, .36 - .05 * math.sin(u * pi) * math.sin(v * pi)), 12, 12, thick=.008), 'plain', (.03, .035, .05), rough=.95); [m.add(tube([(x, -.92, .372), (x, .71, .372)], .012, 5), 'plain', c1, jit=0) for x in (-.4, .4)]; m.add(tube([(0, .75, .34), (0, .72, 3.05)], .035, 10), 'steel', (.8, .8, .8)); m.add(tube([(0, .7, .72), (.12, -1.3, .7)], .028, 10), 'steel', (.8, .8, .8))
    s = [c1, WHITE, c2, WHITE]
    for side in (0, 1): m.add(surf(lambda u, v, side=side: ((u if not side else 1 - u) * .12 * (1 - v) + .13 * math.sin((u if not side else 1 - u) * pi) * (1 - .3 * v) + side * .004, .69 - (u if not side else 1 - u) * 1.95 * (1 - v) ** .75 * 1.0, .8 + v * 2.2), 16, 26), 'plain', WHITE, rough=.8, jit=0, paint=lambda c: (s[int((c.z - .8) / 2.21 * 7) % 4],))
    for k in range(1, 7):  # battens
        v = k / 7.4; m.add(tube([(.12 * u * (1 - v) + .13 * math.sin(u * pi) * (1 - .3 * v) + .004, .69 - u * 1.95 * (1 - v) ** .75, .8 + v * 2.2) for u in [q / 8 for q in range(9)]], .009, 5), 'plain', (.5, .5, .48))
    for sx in (-1, 1): m.add(tube([(0, .72, 2.7), (sx * .98, .4, .34)], .006, 4), 'steel', (.6, .6, .6))
    lantern(m, (0, .72, 3.02), .9); waterline(m, -.02, (.1, .15, .1), .1, .5); P.add(m)
cat(0, CORAL, (.03, .1, .35)); cat(1, SUN, (.02, .35, .4)); cat(2, (.35, .08, .4), CORAL)
m = Model('item_coral')  # conch shell
def sh(u, v): t = v * 5.2 * 2 * pi; g = math.exp(-.085 * t); a = u * 2 * pi; r = .21 * g * (1 + .16 * math.cos(t * 6)); c = .24 * g; return ((c + r * math.cos(a)) * math.cos(t), (c + r * math.cos(a)) * math.sin(t), -.3 + .85 * (1 - g) + r * 1.15 * math.sin(a))
m.add(surf(sh, 18, 150, True), 'plain', (.9, .5, .36), rough=.35, jit=0, emis=.05, paint=lambda c: ((.95, .72, .55) if n3(c, 9) > .1 else (.8, .32, .2),)); P.add(m, (1, .5))
P.save()
