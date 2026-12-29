# Neon Harbor's little night ferry: double-ended steel hull, lit saloon, open top deck, wheelhouse, funnel, strings of bulbs.
# blender --background --factory-startup --python tools/blender/props/ferry.py, then node tools/pack-props.ts. Bow to +y (the game's -z), waterline at 0.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hard import *
from shipkit import letters, face
P = Pack('ferry.bin'); HL, HB, DECK = 4.62, 1.66, .84; CREAM, INK, TEAK = (.68, .64, .54), (.02, .022, .028), (.3, .17, .085); CY, MA, AM, WARM = (.05, .8, 1), (1, .06, .5), (1, .45, .04), (.15, .074, .021)
def top(y): return 1.0 + .3 * abs(y / HL) ** 3
def wide(y, z):
    """Half width of the hull: fine and raked at the water, full at the deck."""
    k = min(max((z + .55) / 1.55, 0), 1.2); L = HL * (.9 + .1 * min(k, 1)); u = min(abs(y) / L, 1); a = (1 - u ** 3) ** .7; b = (1 - u ** 4.6) ** .5; return HB * (.8 + .2 * min(k, 1) ** .7) * (a + (b - a) * min(k, 1))
def reach(z): return HL * (.9 + .1 * min(max((z + .55) / 1.55, 0), 1))
def skin(m, z0, z1, layer, tint, inn=0, n=44, nv=2, up=True, **k):
    """A band of hull between two heights (numbers or functions of y), both sides."""
    f0, f1 = (z if callable(z) else (lambda y, z=z: z) for z in (z0, z1))
    for s in (-1, 1):
        def f(u, v, s=s):
            t = math.sin((u - .5) * pi) * (1 if (s > 0) == up else -1); y = t * HL; z = f0(y) + (f1(y) - f0(y)) * v; y = t * reach(z); return (s * max(0, wide(y, z) - inn), y * (1 - inn / HL), z)
        m.add(surf(f, n, nv), layer, tint, **k)
def line(m, z, r, layer, tint, off=0, y0=-1, y1=1, n=26, sides=(-1, 1), **k):
    """Bar running along the hull."""
    zf = z if callable(z) else (lambda y: z)
    for s in sides:
        P_ = []
        for i in range(n + 1): t = math.sin((y0 + (y1 - y0) * i / n) * pi / 2); q = zf(t * HL); y = t * reach(q); P_.append((s * (wide(y, q) + off * (1 - abs(t) ** 8)), y * (1 + off / HL), q))
        m.add(tube(P_, r, 6), layer, tint, **k)
def pane(m, M, w, h, r, folk=True, frame=INK, tint=WARM):
    """Lit window: the glow is strongest under the ceiling lamps, people sit and stand in front of it."""
    z0_ = (M @ Vector((0, 0, -h / 2))).z; m.add(surf(lambda u, v: ((u - .5) * w, -.006, (v - .5) * h), 2, 4), 'plain', tint, m=M, emis=.9, rough=.14, jit=.14, wear=0, paint=lambda c: (tuple(q * (.42 + .75 * sm(z0_, z0_ + h, c.z)) for q in tint),))
    for s in (-1, 1): m.add(box(.05, .05, h + .1, 0), 'plain', frame, m=M @ T(s * (w / 2 + .02), -.02, 0), rough=.5); m.add(box(w + .08, .05, .05, 0), 'plain', frame, m=M @ T(0, -.02, s * (h / 2 + .02)), rough=.5)
    m.add(box(w * .96, .008, .035, 0), 'plain', (.5, .34, .17), m=M @ T(0, -.009, h * .4), emis=.8, jit=0)
    if not folk: return
    m.add(box(w, .008, h * .2, 0), 'plain', (.03, .018, .012), m=M @ T(0, -.012, -h * .4), wear=0)  # backs of the benches
    for _ in range(r.choice((0, 1, 1, 2))):
        x, up = r.uniform(-.3, .3) * w, r.uniform(-.06, .16) * h; c = (.028, .014, .012)
        m.add(ball(.072, 8, 4), 'plain', c, m=M @ T(x, -.012, up + .02) @ S(.85, .12, 1.1), wear=0); m.add(surf(lambda u, v: ((u - .5) * .4 * (1 - .8 * v ** 5) * (1 - .12 * v), -.013, -h * .42 + (up - .03 + h * .42) * v), 4, 6), 'plain', c, m=M @ T(x, 0, 0), wear=0)
def house(m, poly, z0, z1, sill, head, counts, low, high, r, folk=True, gap=.13, trim=INK):
    """Cabin on a plan of straight walls (counter-clockwise). counts: windows in each wall."""
    n = len(poly)
    for i in range(n):
        a, b = Vector((*poly[i], 0)), Vector((*poly[(i + 1) % n], 0)); d = b - a; L = d.length; M = Matrix.Translation((a + b) / 2) @ Rot(z=math.atan2(d.y, d.x))
        m.add(box(L, .06, sill - z0, 0), 'plain', low, m=M @ T(0, .03, (z0 + sill) / 2), jit=0, rough=.8); m.add(box(L, .06, z1 - sill, 0), 'plain', high, m=M @ T(0, .03, (sill + z1) / 2), jit=0, rough=.7)
        m.add(box(L + .03, .05, .045, .012, 1), 'plain', trim, m=M @ T(0, -.012, sill), jit=0); m.add(tube([(0, -.012, z0), (0, -.012, z1)], .035, 8), 'plain', high, m=Matrix.Translation(a))
        k = counts[i]
        if k:
            w = L / k
            for j in range(k): pane(m, M @ T(-L / 2 + w * (j + .5), 0, (sill + head) / 2 + .03), w - gap, head - sill - .1, r, folk)
def buoy(m, M, r=.23):
    for k in range(8): a = k * pi / 4; m.add(tube([(math.cos(a + q * pi / 12) * r, 0, math.sin(a + q * pi / 12) * r) for q in range(4)], .052, 6), 'plain', (.78, .75, .68) if k % 4 == 0 else (.85, .13, .015), m=M, jit=0, rough=.7)
def ferry(i, name, hull_, accent, glow, sign):
    R.seed(i); r = random.Random(i + 40); m = Model(f'solid_ferry_{i}')
    # hull: bands with crisp edges, belting, stems, portholes
    skin(m, -1.0, .07, 'paintrust', (.2, .03, .02), nv=3); skin(m, .07, .17, 'plain', CREAM, nv=1, rough=.8, jit=0); skin(m, .17, top, 'paintrust', hull_, nv=4, jit=0); skin(m, lambda y: DECK - .02, top, 'paintrust', tuple(c * .8 for c in CREAM), inn=.05, nv=1, up=False)
    m.add(surf(lambda u, v: (lambda y: ((2 * u - 1) * max(0, wide(y, DECK) - .04), y, DECK))(math.sin((v - .5) * pi) * reach(DECK) * .995), 6, 30), 'tread', (.17, .19, .19), rough=1.1)
    line(m, top, .045, 'wood', TEAK, -.02); line(m, .72, .07, 'plain', RUBBER, .045, rough=1.4); line(m, .82, .02, 'steel', STEEL, .05); line(m, .62, .02, 'steel', STEEL, .05); line(m, .36, .016, 'plain', CREAM, .008)
    for s in (-1, 1):
        for q in (-1, 1): line(m, .5, .06, 'plain', RUBBER, .045, .72 * q, q, 8, (s,), rough=1.4)
        m.add(tube([(0, s * (reach(z) + .02), z) for z in (-.95, -.5, -.1, .3, .7, top(HL) + .04)], .06, 8), 'steel', DARKST)
        for y in (-2.45, -1.5, 1.5, 2.45): X = wide(y, .47); m.add(torus(.105, .02, 12, 4), 'steel', (.55, .5, .36), at=(s * (X + .005), y, .47), rot=(0, pi / 2, 0)); m.add(cyl(.095, .02, 14, 0), 'plain', WARM, m=T(s * (X - .012), y, .47) @ Rot(y=pi / 2), emis=1, jit=0, rough=.15)
        for y in (-3.05, -.75, .75, 3.05): X = wide(y, .45) - .02; m.add(lathe([(.15, -.07), (.2, -.085), (.243, -.066), (.25, 0), (.243, .066), (.2, .085), (.15, .07)], 18), 'tread', RUBBER, m=T(s * (X + .13), y, .42) @ Rot(y=pi / 2), rough=1.2); [m.add(tube([(s * (X + .1), y + q * .1, .62), (s * (X + .04), y + q * .12, top(y))], .014, 5), 'rust', (.16, .1, .07)) for q in (-1, 1)]
        neon(m, [(s * (wide(y, .97) + .035), y, .93) for y in [-2.9 + 5.8 * k / 14 for k in range(15)]], glow, .02, pins=False)
        # side rail with a gate
        for y0, y1 in ((-3.0, -.5), (.5, 3.0)):
            Y = [y0 + (y1 - y0) * k / 4 for k in range(5)]
            for h in (.3, .58, .84): m.add(tube([(s * (wide(y, 1) - .03), y, top(y) + h) for y in Y], .02 if h > .8 else .013, 6), 'plain', CREAM)
            for y in Y: x = s * (wide(y, 1) - .03); m.add(tube([(x, y, top(y)), (x, y, top(y) + .84)], .018, 6), 'plain', CREAM)
        m.add(box(.03, .94, .55, .01, 1), 'plain', accent, at=(s * (wide(0, 1) - .03), 0, 1.5)); m.add(box(.012, .1, .1, .003, 1), 'steel', STEEL, at=(s * (wide(0, 1) - .01), .36, 1.55))
        for q in (-1, 1):  # bitts on the end decks, posts that carry the roof
            for d in (-.09, .09): m.add(cyl(.045, .34, 8, 0), 'plain', INK, at=(s * .55, q * (3.72 + d), DECK)); m.add(cyl(.065, .03, 8, 0), 'plain', INK, at=(s * .55, q * (3.72 + d), DECK + .32))
            m.add(tube([(s * 1.12, q * 3.28, DECK), (s * 1.12, q * 3.28, 3.0)], .04, 8), 'plain', CREAM)
            m.add(rope([(s * (.55 + .1 * math.cos(a)), q * 3.72 + .17 * math.sin(a), DECK + .06 + .02 * a / 6.28) for a in [k * pi / 4 for k in range(17)]], .02, 4), 'plain', (.42, .34, .2))
    # saloon with eight sides, doors at both ends
    a, b, c = 1.22, 3.0, .62; plan = [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]; house(m, plan, DECK, 2.94, 1.56, 2.68, (6, 1, 0, 1, 6, 1, 0, 1), hull_, CREAM, r)
    for q, d in ((1, 'y'), (-1, '-y')):
        M = face(0, q * b, 0, d); m.add(box(.98, .04, 1.86, .01, 1), 'plain', accent, m=M @ T(0, -.01, DECK + .95)); m.add(box(.78, .02, 1.68, .004, 1), 'plain', (.2, .1, .03), m=M @ T(0, -.03, DECK + .9), emis=1, jit=0, rough=.2); m.add(box(.03, .03, 1.7, .005, 1), 'plain', INK, m=M @ T(0, -.045, DECK + .9)); [m.add(tube([(s * .08, -.05, DECK + .7), (s * .08, -.09, DECK + .72), (s * .08, -.09, DECK + 1.1), (s * .08, -.05, DECK + 1.12)], .012, 6), 'steel', STEEL, m=M) for s in (-1, 1)]
        for s in (-1, 1): m.add(ball(.075, 10, 7), 'plain', (1, .72, .38), m=M @ T(s * .42, -.35, 2.93) @ S(1, 1, .6), emis=1, jit=0)
        x = .36 * q; m.add(ball(.08, 10, 7), 'plain', (.03, .014, .012), m=M @ T(x * .6, -.045, DECK + 1.52) @ S(.85, .12, 1.1), wear=0); m.add(surf(lambda u, v: ((u - .5) * .38 * (1 - .7 * v ** 4), -.046, DECK + .1 + 1.36 * v), 4, 8), 'plain', (.03, .014, .012), m=M @ T(x * .6, 0, 0), wear=0)
    # roof: slab with a round edge in the accent colour, light tube below it, planked top deck
    RY, RW = 3.62, 1.52; rw = lambda t: RW * (1 - abs(t) ** 4.5) ** .42; ring_ = [(math.copysign(rw(math.sin(t)), math.cos(t) + 1e-9), RY * math.sin(t)) for t in [-pi / 2 + 2 * pi * k / 56 for k in range(57)]]
    for z, up in ((2.94, 0), (3.08, 1)): m.add(surf(lambda u, v: (lambda y: (((2 * u - 1) if up else (1 - 2 * u)) * rw(y / RY), y, z))(RY * .9999 * math.sin((v - .5) * pi)), 6, 26), 'wood' if up else 'plain', (.4, .27, .16) if up else CREAM, rough=1)
    for z in (2.965, 3.055): m.add(tube([(x, y, z) for x, y in ring_], .06, 8, False), 'plain', accent, jit=0, rough=.6)
    neon(m, [(x * .985, y * .985, 2.9) for x, y in ring_], glow, .022, pins=False)
    rl = [(x * .94, y * .955, 3.09) for x, y in ring_[::4]]
    for h in (.28, .54, .8): m.add(tube([(x, y, z + h) for x, y, z in [(x * .94, y * .955, 3.09) for x, y in ring_[::2]]], .021 if h > .7 else .013, 6, False), 'plain', CREAM)
    for x, y, z in rl[:-1]: m.add(tube([(x, y, z), (x, y, z + .8)], .017, 6), 'plain', CREAM)
    for s in (-1, 1):  # the name in light on both sides, lifebuoys, benches back to back
        M = face(s * 1.5, -.55, 3.5, 'x' if s > 0 else '-x'); m.add(box(2.7, .06, .5, .02, 2), 'plain', INK, m=M @ T(0, .02, 0)); m.add(tube([(-1.35, -.02, -.25), (1.35, -.02, -.25), (1.35, -.02, .25), (-1.35, -.02, .25), (-1.35, -.02, -.25)], .014, 6), 'plain', glow, m=M, emis=.8, jit=0); m.add(letters(name, .4, 1.04, 0, 0), 'plain', sign, m=M @ T(0, -.018, .005), emis=1, jit=0)
        buoy(m, T(s * 1.47, 1.55, 3.5) @ Rot(z=pi / 2)); buoy(m, T(s * 1.45, -2.55, 3.5) @ Rot(z=pi / 2 + s * .12))
        for y in (-2.75, -.55):
            for k in range(3): m.add(box(.1, .95, .03, .006, 1), 'wood', (.42, .25, .12), at=(s * (.42 + .125 * k), y, 3.5))
            for k in range(2): m.add(box(.025, .95, .1, .006, 1), 'wood', (.42, .25, .12), m=T(s * .33, y, 3.66 + .14 * k) @ Rot(y=-s * .12))
            for q in (-.36, .36): m.add(tube([(s * .33, y + q, 3.92), (s * .36, y + q, 3.47), (s * .7, y + q, 3.47), (s * .7, y + q, 3.09)], .016, 6), 'steel', DARKST); m.add(tube([(s * .36, y + q, 3.47), (s * .36, y + q, 3.09)], .016, 6), 'steel', DARKST)
    # wheelhouse
    wp = [(.82, .75), (.82, 2.0), (.5, 2.42), (-.5, 2.42), (-.82, 2.0), (-.82, .75)]; house(m, wp, 3.08, 4.82, 3.84, 4.62, (2, 1, 2, 1, 2, 0), hull_, CREAM, r, False, .09)
    M = face(0, .75, 0, '-y'); door(m, M @ T(.28, -.01, 3.1), .56, 1.5, accent); pane(m, M @ T(-.36, 0, 4.24), .44, .6, r, False); m.add(box(1.86, 1.95, .09, .035, 2), 'plain', accent, at=(0, 1.58, 4.87)); m.add(box(1.7, 1.8, .05, .02, 1), 'plain', CREAM, at=(0, 1.58, 4.94)); m.add(prism([(2.3, 4.84), (2.68, 4.77), (2.68, 4.8), (2.3, 4.9)], 1.2, .008, 1), 'plain', accent)
    m.add(ball(.085, 10, 7), 'plain', (.025, .013, .012), m=T(.2, 2.436, 4.28) @ S(.85, .1, 1.1), wear=0); m.add(surf(lambda u, v: ((.5 - u) * .4 * (1 - .75 * v ** 3), 2.437, 3.92 + .3 * v), 4, 5), 'plain', (.025, .013, .012), m=T(.2, 0, 0), wear=0)  # the skipper
    for s, c in ((-1, (1, .03, .02)), (1, (.03, 1, .25))): m.add(box(.12, .34, .22, .01, 1), 'plain', INK, at=(s * .9, 1.55, 4.7)); m.add(cyl(.055, .13, 10, .01), 'plain', c, at=(s * .97, 1.62, 4.635), emis=1, jit=0)  # port red, starboard green
    for s in (-1, 1): floodlight(m, (s * .55, 2.3, 5.08), (0, 1, -.18), .55)
    # mast with radar, horns, lamps and the strings of bulbs
    m.add(tube([(0, .98, 4.94), (0, .86, 6.05)], lambda t: .055 - .02 * t, 10), 'plain', CREAM); m.add(tube([(-.42, .9, 5.62), (.42, .9, 5.62)], .02, 6), 'plain', CREAM); m.add(cyl(.09, .12, 12, .02), 'plain', CREAM, at=(0, 1.12, 5.2)); m.add(box(.1, .3, .04, .01, 1), 'plain', CREAM, at=(0, 1.05, 5.19)); m.add(box(.86, .09, .09, .03, 2), 'plain', (.6, .6, .58), m=T(0, 1.12, 5.37) @ Rot(z=.5))
    beacon(m, 6.05, .05, (1, .9, .7), False, 0, .86); [m.add(lathe([(.02, 0), (.022, .2), (.05, .3), (.052, .305)], 10), 'steel', (.6, .46, .16), m=T(q, 1.5, 5.02) @ Rot(x=-pi / 2)) for q in (-.14, .14)]; [m.add(tube([(q, .7 + abs(q), 4.94), (q * 1.05, .62 + abs(q), 6.0 + q * .4)], .009, 5), 'plain', INK) for q in (-.7, .68)]
    for y in (3.35, -3.4):
        pts = curve((0, .88, 5.9), (0, y, 3.93), 14, .28); m.add(tube(pts, .008, 4), 'plain', INK)
        for k in range(1, 14): p = pts[k]; m.add(ball(.042, 7, 5), 'plain', (1, .66, .28) if k % 3 else glow, at=(p.x, p.y, p.z - .05), emis=1, jit=0)
        m.add(tube([(0, y, 3.09), (0, y, 3.96)], .02, 6), 'plain', CREAM)
    # funnel, vents, raft
    fx = -1.62; el = lambda z, k=1.0: [(.27 * k * math.cos(t), fx - .06 * (z - 3.08) + .42 * k * math.sin(t), z) for t in [2 * pi * j / 24 for j in range(24)]]; from lib import _strip as strip_
    for z0, z1, c, k in ((3.08, 3.95, hull_, 1), (3.95, 4.2, CREAM, 1), (4.2, 4.42, INK, 1), (4.42, 4.5, INK, 1.06)): m.add(strip_([el(z0, k), el(z1, k)], True, lambda a_, b_: (a_ * .09, b_ * .8), False, z1 > 4.4), 'plain', c, jit=0, rough=.7)
    for s in (-1, 1): m.add(torus(.13, .035, 18, 6), 'plain', sign, m=T(s * .272, fx - .05, 3.72) @ Rot(y=pi / 2), emis=.8, jit=0)
    m.add(tube([(0, fx - .08, 4.45), (0, fx - .1, 4.68), (0, fx - .22, 4.78)], .065, 10), 'steel', DARKST); m.add(torus(.3, .02, 22, 6), 'steel', STEEL, m=T(0, fx - .05, 3.95) @ S(.95, 1.42, 1))
    for x, y in ((.45, .35), (-.45, .35)): m.add(cyl(.06, .26, 10, 0), 'plain', CREAM, at=(x, y, 3.08)); m.add(lathe([(.13, 0), (.13, .04), (.08, .09), (0, .1)], 14), 'plain', accent, at=(x, y, 3.33))
    m.add(tube([(-.42, -.0, 3.32), (.42, -.0, 3.32)], .2, 16), 'plain', CREAM, rough=.6) if i != 1 else m.add(box(.8, .42, .4, .04, 2), 'plain', accent, at=(0, 0, 3.3))
    for q in (-.22, .22): m.add(tube([(q, .22 * math.sin(t), 3.32 + .212 * math.cos(t)) for t in [2 * pi * k / 14 for k in range(15)]], .012, 5, False), 'steel', IRON) if i != 1 else None
    grime(m, 0, .5, .4); waterline(m, .03); P.add(m, (1, .3), ao=1.0)
ferry(0, 'NIGHT OWL', (.012, .085, .1), (.62, .13, .02), CY, AM); ferry(1, 'LAST CALL', (.36, .035, .022), (.03, .08, .16), AM, CY); ferry(2, 'SLOW BOAT', (.018, .03, .1), (.68, .4, .03), MA, (1, .3, .62))
P.save()
